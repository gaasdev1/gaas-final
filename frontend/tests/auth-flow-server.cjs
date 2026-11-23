// Isolated auth UI fixtures. No upstream requests, real email or database.
const http = require('node:http');
const A='00000000-0000-4000-8000-000000000001', B='00000000-0000-4000-8000-000000000002';
const users = new Map([[A,{id:A,username:'TEST ACCOUNT A',onboarding_completed:true,confirmed:true}], [B,{id:B,username:'TEST ACCOUNT B',onboarding_completed:false,confirmed:false}]]);
const sessions=new Map(); let serial=0, profileError=false, holdTaste=false, pending=[]; const requests=[];
function reply(res,status,data){if(res.destroyed||res.writableEnded)return;res.writeHead(status,{'Content-Type':'application/json','Access-Control-Allow-Origin':'*'});res.end(JSON.stringify(data));}
function session(id){const n=++serial;const data={access_token:`TEST_ONLY_${n}`,refresh_token:`TEST_ONLY_REFRESH_${n}`,user_id:id,expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600};sessions.set(data.access_token,{...data,valid:true,refreshValid:true});return data;}
http.createServer(async(req,res)=>{
 res.setHeader('Access-Control-Allow-Origin','*');res.setHeader('Access-Control-Allow-Headers','Content-Type,Authorization');res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
 if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
 const url=new URL(req.url,'http://localhost:18001');let raw='';for await(const chunk of req)raw+=chunk;const body=raw?JSON.parse(raw):{};
 const token=(req.headers.authorization||'').replace(/^Bearer /,'');const entry=sessions.get(token);const account=entry?.user_id;
 if(url.pathname==='/__test/control'){
  if(body.confirmB)users.get(B).confirmed=true;
  if('profileError'in body)profileError=body.profileError;
  if('holdTaste'in body)holdTaste=body.holdTaste;
  if(body.release){const old=pending;pending=[];for(const response of old)reply(response,200,{preferred_genres:{ACCOUNT_A_ONLY:1},category_weights:{movie:1}});}
  if(body.expireAccess)for(const s of sessions.values())s.valid=false;
  if(body.expireRefresh)for(const s of sessions.values())s.refreshValid=false;
  return reply(res,200,{ok:true});
 }
 if(url.pathname==='/__test/state')return reply(res,200,{requests,accountBCompleted:users.get(B).onboarding_completed,held:pending.length});
 requests.push({path:url.pathname,method:req.method,account:account===A?'A':account===B?'B':null});
 if(url.pathname==='/auth/login'){
  if(body.password!=='TEST_ONLY_PASSWORD')return reply(res,400,{detail:{code:'invalid_credentials'}});
  const id=body.email==='existing@example.com'?A:body.email==='new@example.com'?B:null;
  if(!id)return reply(res,400,{detail:{code:'invalid_credentials'}});
  if(!users.get(id).confirmed)return reply(res,400,{detail:{code:'email_not_confirmed'}});
  return reply(res,200,session(id));
 }
 if(url.pathname==='/auth/register')return reply(res,200,{requires_email_confirmation:true,session:null,message:'Synthetic confirmation required'});
 if(url.pathname==='/auth/refresh'){
  const prior=[...sessions.values()].find(s=>s.refresh_token===body.refresh_token);
  if(!prior?.refreshValid)return reply(res,400,{detail:{code:'refresh_token_not_found'}});
  prior.refreshValid=false;return reply(res,200,session(prior.user_id));
 }
 if(url.pathname==='/auth/logout'){if(entry){entry.valid=false;entry.refreshValid=false;}res.writeHead(204);return res.end();}
 if(!entry?.valid)return reply(res,401,{detail:{code:'invalid_session'}});
 if(url.pathname==='/profile')return profileError?reply(res,503,{detail:{code:'synthetic_unavailable'}}):reply(res,200,{...users.get(account),email:account===A?'existing@example.com':'new@example.com'});
 if(url.pathname==='/profile/taste'){
  if(holdTaste&&account===A){pending.push(res);return;}
  return reply(res,200,{preferred_genres:{[account===A?'ACCOUNT_A_ONLY':'ACCOUNT_B_ONLY']:1},category_weights:{movie:1}});
 }
 if(url.pathname==='/onboarding'){users.get(account).onboarding_completed=true;return reply(res,200,{ok:true});}
 if(url.pathname==='/sessions')return reply(res,200,{id:'00000000-0000-4000-8000-000000000099',category:body.category,decision_count:0,target_decisions:10,status:'ACTIVE'});
 if(url.pathname==='/feed')return reply(res,200,[{id:'00000000-0000-4000-8000-000000000010',content_type:url.searchParams.get('category')||'movie',title:'SPRINT TEST FILM',source:'test-only',external_id:'fixture',description:'Synthetic isolated test',genres:[],tags:[],moods:[],image_url:null,rating:1,popularity:1}]);
 if(url.pathname==='/search')return reply(res,200,{results:[]});
 if(url.pathname==='/favorites')return reply(res,200,[]);
 return reply(res,404,{detail:{code:'fixture_not_found'}});
}).listen(18001,'127.0.0.1',()=>console.log('Auth fixture only: http://localhost:18001'));
