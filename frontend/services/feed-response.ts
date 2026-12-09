import type {DiscoveryIntent} from './discovery';
export function mergePage<T extends {id:string}>(current:T[],incoming:T[]) {const seen=new Set(current.map(item=>item.id));return [...current,...incoming.filter(item=>!seen.has(item.id)&&(seen.add(item.id),true))];}

export function sameHardCriteria(a:Partial<DiscoveryIntent>,b:Partial<DiscoveryIntent>){
  const normalize=(value:Partial<DiscoveryIntent>)=>({category:value.category,genres:[...(value.genres??[])].sort(),exclude:[...(value.exclude_genres??[])].sort(),
    minutes:value.max_minutes??null,minYear:value.min_year??null,maxYear:value.max_year??null,minPublicRating:value.min_public_rating??null,catalogOverrides:[...(value.catalog_filter_overrides??[])].sort(),languages:[...(value.languages??[])].sort(),
    platforms:value.platform_required?[...(value.platform_ids??[])].sort():[],required:!!value.platform_required,
    modes:value.platform_required?[...(value.availability_modes??[])].sort():[],excluded:[...(value.excluded_content_ids??[])].sort(),rejected:[...(value.rejected_proposal_ids??[])].sort(),overrides:[...(value.override_blocked_genres??[])].sort()});
  return JSON.stringify(normalize(a))===JSON.stringify(normalize(b));
}

export async function acceptFeedResponse<T extends {revision:number;items:{id:string}[];next_offset:number|null}>(
  request:Promise<T>,scope:number,current:()=>{scope:number;active:boolean},revision:number,offset:number,apply:(page:T)=>void
) {
  const valid=()=>{const now=current();return now.active&&now.scope===scope;};
  let page:T;
  try{page=await request;}catch(error){if(!valid())return false;throw error;}
  if(!valid())return false;
  if(page.revision!==revision||!Array.isArray(page.items)||page.items.some(item=>!item.id)||
    (page.next_offset!==null&&(!Number.isInteger(page.next_offset)||page.next_offset<=offset)))throw new Error('Invalid or obsolete Feed response');
  apply(page);return true;
}
