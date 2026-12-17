import type {DiscoveryIntent} from './discovery';

export const availabilityModes=['flatrate','free','ads','rent','buy'] as const;
export const actionGuideKey=(owner:string)=>'gaas_actions_v1:'+owner;

export function platformFilter(ids:string[],modes:readonly string[]){
 return {platform_ids:ids,platform_required:ids.length>0,availability_modes:ids.length?[...modes]:[...availabilityModes]};
}

export function filterDraft(intent:DiscoveryIntent):DiscoveryIntent{
 // Legacy soft selections are profile hints, not filters applied in this editor.
 return intent.platform_required?intent:{...intent,...platformFilter([],availabilityModes)};
}

export function tonightIntent(category:DiscoveryIntent['category'],withoutTastes=false):DiscoveryIntent{
 return {
  category,personalization:withoutTastes?'explore':'usual',moods:[],genres:[],exclude_genres:[],
  ...platformFilter([],availabilityModes),max_minutes:null,min_year:null,max_year:null,min_public_rating:null,
  catalog_filter_overrides:['min_year','max_year','min_public_rating'],languages:[],popularity:'any',excluded_content_ids:[],
 };
}
