// Durations only: never subtract a server timestamp from the client clock.
export function operationIdFromPayload(route:unknown,data:unknown):string|undefined{
 if(!['/swipes','/swipes/consumption','/discovery/chat'].includes(String(route)))return;
 try{const body=typeof data==='string'?JSON.parse(data):data as {request_id?:unknown};const id=body?.request_id;return typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id)?id:undefined;}catch{return;}
}
export function serverTiming(header:unknown):Record<string,number>{
 const result:Record<string,number>={};
 if(typeof header!=='string')return result;
 const names:Record<string,string>={app:'server_ms',db:'query_ms',db_acquire:'acquire_ms',db_connect:'connect_ms',catalog:'catalog_ms',serialization:'serialization_ms',ranking:'ranking_ms',readiness:'readiness_ms',persist:'persist_ms',auth:'auth_ms',db_commit:'commit_ms',receipt_insert:'receipt_ms',account_lock:'account_lock_ms',session_lock:'session_lock_ms'};
 for(const part of header.split(',')){
  const match=part.trim().match(/^([a-z_]+);dur=(\d+(?:\.\d+)?)$/);
  if(match&&names[match[1]]){const duration=Number(match[2]);if(Number.isFinite(duration))result[names[match[1]]]=duration;}
 }
 return result;
}
