export type CatalogFilters={min_year?:number|null;max_year?:number|null;min_public_rating?:number|null};
export const catalogFilterFields=['min_year','max_year','min_public_rating'] as const;
export function catalogFilterValues({min_year,max_year,min_public_rating}:CatalogFilters):CatalogFilters{
 return {min_year,max_year,min_public_rating};
}
export function catalogFilterError(value:CatalogFilters){
 for(const key of ['min_year','max_year'] as const){const n=value[key];if(n!=null&&(!Number.isInteger(n)||n<1900||n>2100))return 'Gli anni devono essere tra 1900 e 2100.';}
 if(value.min_year!=null&&value.max_year!=null&&value.min_year>value.max_year)return 'L’anno minimo deve precedere quello massimo.';
 const n=value.min_public_rating;if(n!=null&&(!Number.isFinite(n)||n<0||n>10||!Number.isInteger(n*2)))return 'Il voto deve essere tra 0 e 10, a passi di 0,5.';
 return '';
}
export function catalogFilterOverrides(previous:string[]=[]){return [...new Set([...previous,...catalogFilterFields])];}
