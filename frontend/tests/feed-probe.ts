// Explicit opt-in diagnostic, bounded real authenticated reads; no decisions.
type Client={get(path:string,options:any):Promise<any>};
const completed=new Set<string>();
export async function runFeedProbe(client:Client,category:string,revision:number,account:string,current:()=>boolean){
 const key=account+':'+category;if(completed.has(key))return;completed.add(key);
 const elapsed:number[]=[];const phases:Record<string,number[]>={};let unique=new Set<string>();
 for(let i=0;i<20;i++){
  if(!current())return;const before=performance.now();const response=await client.get('/discovery/feed',{params:{revision,offset:0,limit:20}});if(!current())return;
  elapsed.push(performance.now()-before);
  for(const metric of String(response.headers?.['server-timing']??'').split(',')){const found=/^([a-z_]+);dur=([\d.]+)/.exec(metric);if(found)(phases[found[1]]??=[]).push(Number(found[2]));}
 }
 let offset:number|null=0;let pages=0;
 while(offset!==null&&pages<5){if(!current())return;const response=await client.get('/discovery/feed',{params:{revision,offset,limit:20}});if(!current())return;response.data.items.forEach((card:{id:string})=>unique.add(card.id));offset=response.data.next_offset;pages++;}
 const stats=(values:number[])=>{const sorted=[...values].sort((a,b)=>a-b);return{n:sorted.length,p50_ms:Math.round(sorted[Math.floor(sorted.length/2)]),p95_ms:Math.round(sorted[Math.ceil(sorted.length*.95)-1])};};
 console.info('GAAS_BENCH '+JSON.stringify({category,mode:__DEV__?'development':'production',concurrency:1,feed:stats(elapsed),phases:Object.fromEntries(Object.entries(phases).map(([name,values])=>[name,stats(values)])),unique_cards_read:unique.size,pages}));
}
