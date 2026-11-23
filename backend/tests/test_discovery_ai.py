import json,unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock,patch
from fastapi import HTTPException
from app.discovery.ai import converse,model_configuration
from app.discovery.contracts import DiscoveryIntent
from app.config.settings import get_settings


def tool_reply(name,arguments):
    return SimpleNamespace(choices=[SimpleNamespace(finish_reason='tool_calls',message=SimpleNamespace(refusal=None,content=None,tool_calls=[SimpleNamespace(function=SimpleNamespace(name='gaas_'+name,arguments=json.dumps(arguments)))]))],usage=None)


class DiscoveryAITests(unittest.IsolatedAsyncioTestCase):
    def settings(self,provider='openai'):
        return get_settings().model_copy(update={'llm_provider':provider,'openai_api_key':'TEST_ONLY_OPENAI','gemini_api_key':'TEST_ONLY_GEMINI'})

    async def test_real_client_contract_is_bounded_redacted_and_never_sends_a_catalog(self):
        response=SimpleNamespace(choices=[SimpleNamespace(finish_reason='stop',message=SimpleNamespace(refusal=None,content=json.dumps({'operation':'inform','assistant_message':'Dato non disponibile.','intent':None,'preference_proposal':None})))],usage=SimpleNamespace(prompt_tokens=100,completion_tokens=20))
        create=AsyncMock(return_value=response);client=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)),close=AsyncMock())
        with patch('app.discovery.ai.get_settings',return_value=self.settings()),patch('app.discovery.ai.AsyncOpenAI',return_value=client) as factory:
            op,usage=await converse('Scrivi a private@example.com, Bearer TEST_ONLY_ACCESS',[],DiscoveryIntent().model_dump(mode='json'),{'platform_ids':[]},{'genres':['Commedia'],'platforms':[]},None,[])
        self.assertEqual(op.operation,'inform');self.assertEqual(usage['output_tokens'],20)
        factory.assert_called_once();self.assertEqual(factory.call_args.kwargs['max_retries'],0)
        sent=str(create.call_args.kwargs['messages']);self.assertNotIn('private@example.com',sent);self.assertNotIn('TEST_ONLY_ACCESS',sent)
        self.assertLessEqual(create.call_args.kwargs['max_tokens'],800);create.assert_awaited_once();client.close.assert_awaited_once()

    async def test_amazon_channels_cannot_crowd_out_explicit_netflix_and_prime_context(self):
        response=tool_reply('clarify',{'assistant_message':'Quale durata?'})
        create=AsyncMock(return_value=response)
        client=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)),close=AsyncMock())
        platforms=[{'id':str(i),'name':f'Channel {i} Amazon Channel'} for i in range(30)]+[{'id':'P','name':'Amazon Prime Video'},{'id':'N','name':'Netflix'}]
        with patch('app.discovery.ai.get_settings',return_value=self.settings('gemini')),patch('app.discovery.ai.AsyncOpenAI',return_value=client):
            await converse('Solo Netflix oppure Amazon Prime Video',[],DiscoveryIntent().model_dump(mode='json'),{'platform_ids':[]},{'genres':[],'platforms':platforms},None,[])
        context=json.loads(create.call_args.kwargs['messages'][1]['content'].split(': ',1)[1])
        names={p['name'] for p in context['vocabulary']['platforms']}
        self.assertEqual(names,{'Netflix','Amazon Prime Video'})

    async def test_invalid_model_reply_is_an_error_without_a_local_ai_fallback(self):
        response=SimpleNamespace(choices=[SimpleNamespace(finish_reason='stop',message=SimpleNamespace(refusal=None,content='{"operation":"inform","sql":"DELETE FROM content"}'))],usage=None)
        client=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=AsyncMock(return_value=response))),close=AsyncMock())
        with patch('app.discovery.ai.get_settings',return_value=self.settings()),patch('app.discovery.ai.AsyncOpenAI',return_value=client):
            with self.assertRaises(HTTPException) as error:await converse('TEST ONLY',[],DiscoveryIntent().model_dump(),{'platform_ids':[]},{'genres':[],'platforms':[]},None,[])
        self.assertEqual(error.exception.status_code,502)

    def test_provider_keys_are_never_sent_to_the_other_service(self):
        key,model,url=model_configuration(self.settings('Gemini'))
        self.assertEqual(key,'TEST_ONLY_GEMINI');self.assertTrue(url.startswith('https://generativelanguage.googleapis.com/'))
        key,model,url=model_configuration(self.settings('openai'));self.assertEqual(key,'TEST_ONLY_OPENAI');self.assertIsNone(url)

    async def test_final_reply_cannot_request_another_lookup_and_gemini_receives_the_schema(self):
        value={'operation':'lookup','assistant_message':'Cerco ancora','lookup':{'action':'titles','query':'TEST ONLY'}}
        response=tool_reply('lookup',{'assistant_message':'Cerco ancora','lookup':{'action':'titles','query':'TEST ONLY'}})
        create=AsyncMock(return_value=response);client=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)),close=AsyncMock())
        with patch('app.discovery.ai.get_settings',return_value=self.settings('gemini')),patch('app.discovery.ai.AsyncOpenAI',return_value=client):
            with self.assertRaises(HTTPException) as error:await converse('TEST ONLY',[],DiscoveryIntent().model_dump(mode='json'),{'platform_ids':[]},{'genres':[],'platforms':[]},None,[],{},False)
        self.assertEqual(error.exception.status_code,502);create.assert_awaited_once()
        self.assertEqual(create.call_args.kwargs['tool_choice'],'required')
        self.assertNotIn('gaas_lookup',[t['function']['name'] for t in create.call_args.kwargs['tools']])

    def test_provider_schema_is_smaller_but_backend_value_validation_remains_strict(self):
        from app.discovery.ai import provider_schema
        from app.discovery.contracts import ChatOperation
        from pydantic import ValidationError
        schema=provider_schema();encoded=json.dumps(schema)
        self.assertNotIn('"maxItems"',encoded);self.assertNotIn('"format"',encoded)
        self.assertEqual(set(schema['required']),set(schema['properties']))
        self.assertNotIn('intent',schema['$defs']['CatalogLookup']['properties'])
        with self.assertRaises(ValidationError):ChatOperation.model_validate({'operation':'update_intent','assistant_message':'TEST','intent':{'max_minutes':9999}})

    async def test_upstream_schema_rejection_is_distinct_from_service_unavailability(self):
        import httpx
        from openai import BadRequestError
        failure=BadRequestError('TEST_ONLY_SCHEMA',response=httpx.Response(400,request=httpx.Request('POST','https://example.com/test')),body={'error':{'message':'schema too complex'}})
        client=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=AsyncMock(side_effect=failure))),close=AsyncMock())
        with patch('app.discovery.ai.get_settings',return_value=self.settings('gemini')),patch('app.discovery.ai.AsyncOpenAI',return_value=client):
            with self.assertRaises(HTTPException) as error:await converse('TEST ONLY',[],DiscoveryIntent().model_dump(mode='json'),{'platform_ids':[]},{'genres':[],'platforms':[]},None,[])
        self.assertEqual(error.exception.status_code,502);self.assertEqual(error.exception.detail['code'],'ai_request_invalid')

    async def test_unlisted_multiple_or_cross_operation_tool_payloads_are_rejected(self):
        unknown=tool_reply('arbitrary_sql',{'assistant_message':'TEST'})
        multiple=tool_reply('inform',{'assistant_message':'TEST'})
        multiple.choices[0].message.tool_calls*=2
        mixed=tool_reply('more',{'assistant_message':'TEST','intent':DiscoveryIntent().model_dump(mode='json')})
        for response in (unknown,multiple,mixed):
            with self.subTest(response=response.choices[0].message.tool_calls[0].function.name):
                client=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=AsyncMock(return_value=response))),close=AsyncMock())
                with patch('app.discovery.ai.get_settings',return_value=self.settings('gemini')),patch('app.discovery.ai.AsyncOpenAI',return_value=client):
                    with self.assertRaises(HTTPException) as error:await converse('TEST ONLY',[],DiscoveryIntent().model_dump(mode='json'),{'platform_ids':[]},{'genres':[],'platforms':[]},None,[])
                self.assertEqual(error.exception.status_code,502)

    async def test_transport_failure_is_not_reported_as_a_model_timeout(self):
        import httpx
        from openai import APIConnectionError,APITimeoutError
        request=httpx.Request('POST','https://example.com/test')
        for failure,expected in [(APIConnectionError(request=request),'ai_transport_error'),(APITimeoutError(request),'ai_timeout')]:
            client=SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=AsyncMock(side_effect=failure))),close=AsyncMock())
            with patch('app.discovery.ai.get_settings',return_value=self.settings('gemini')),patch('app.discovery.ai.AsyncOpenAI',return_value=client):
                with self.assertRaises(HTTPException) as error:await converse('TEST ONLY',[],DiscoveryIntent().model_dump(mode='json'),{'platform_ids':[]},{'genres':[],'platforms':[]},None,[])
            self.assertEqual(error.exception.detail['code'],expected);client.chat.completions.create.assert_awaited_once()
