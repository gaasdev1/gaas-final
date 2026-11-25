import manifest from '../../backend/app/config/genres.json';
type Concept={id:string;label_it:string;aliases:string[];keys:string[]};
export type GenreOption={key:string;label:string;aliases:string[];categories?:string[]};
const folded=(value:string)=>value.trim().toLowerCase().replace(/\s+/g,' ');
const definitions=manifest.genres as Concept[];
const lookup=new Map(definitions.flatMap(entry=>[entry.id,...entry.aliases].map(alias=>[folded(alias),entry] as const)));
export const genreId=(value:string)=>lookup.get(folded(value))?.id??folded(value);
export const genreKeys=(value:string)=>lookup.get(folded(value))?.keys??[folded(value)];
export const genreLabel=(value:string)=>lookup.get(folded(value))?.label_it??value;
export function uniqueGenres(values:string[]){const seen=new Set<string>();return values.filter(value=>{const key=genreId(value);if(seen.has(key))return false;seen.add(key);return true;});}
export const genreSelected=(values:string[],key:string)=>values.some(value=>genreId(value)===genreId(key));
export const toggleGenre=(values:string[],key:string)=>genreSelected(values,key)?values.filter(value=>genreId(value)!==genreId(key)):[...values,genreId(key)];
export const genresOverlap=(a:string[],b:string[])=>a.some(x=>b.some(y=>genreKeys(x).some(key=>genreKeys(y).includes(key))));
export function genreOptions(vocabulary:{genres:string[];genre_options?:GenreOption[]},retained:string[]=[],categories?:string[]){
 const metadata=new Map(vocabulary.genre_options?.map(entry=>[entry.key,entry]));
 return uniqueGenres([...vocabulary.genres,...retained]).map(value=>({key:genreId(value),label:genreLabel(value),aliases:metadata.get(genreId(value))?.aliases??[value],categories:metadata.get(genreId(value))?.categories})).filter(entry=>!categories?.length||!entry.categories?.length||entry.categories.some(c=>categories.includes(c))||genreSelected(retained,entry.key)).sort((a,b)=>a.label.localeCompare(b.label,'it'));
}
