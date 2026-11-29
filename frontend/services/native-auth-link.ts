// Volatile inbox only: a warm native deep link must not reuse the launch URL.
let pending:{url:string;at:number}|undefined;
export function receiveNativeAuthLink(url:string,now=Date.now()){
 try{const link=new URL(url);if(link.protocol!=='gaas:'||link.hostname!=='auth'||link.pathname!=='/callback')return;pending={url,at:now};}catch{}
}
export function takeNativeAuthLink(now=Date.now()){const value=pending;pending=undefined;return value&&now>=value.at&&now-value.at<=120000?value.url:undefined;}
