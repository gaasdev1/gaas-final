"""Process-local, bounded aggregate reasons. No actor, content or conversation data."""
import json,logging
from collections import Counter
REASONS=frozenset({'no_candidates','insufficient_decisions','insufficient_interests','insufficient_candidate_support','unsupported_leader','unstable_result'})
AXES=frozenset({'duration','genres','language','year','interests'})
_counts=Counter();_evaluations=0

def observe(progress,*,committed=False,replay=False):
    global _evaluations
    if progress.get('policy_version') not in ('candidate-support-v1','candidate-support-v2','compatibility-v2-support'):return
    source='committed' if committed and not replay else 'replay' if replay else 'read'
    reasons=set(progress.get('missing_reasons',[]))&REASONS
    for reason in reasons or {'ready' if progress.get('ready') else 'other'}:_counts[source+':'+reason]+=1
    axis=progress.get('question_axis')
    if axis in AXES:_counts[source+':question:'+axis]+=1
    _evaluations+=1
    if _evaluations%50==0:logging.getLogger('uvicorn.error').info('GAAS_READINESS_AGGREGATE %s',json.dumps(snapshot(),sort_keys=True))

def snapshot():return {'evaluations':_evaluations,'counts':dict(_counts),'scope':'single-process'}
