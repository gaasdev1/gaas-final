export const vaultCategories=[
 {key:'movie',label:'Film'},
 {key:'tv',label:'Serie TV'},
 {key:'anime',label:'Anime'},
 {key:'manga',label:'Manga'},
 {key:'book',label:'Libri'},
 {key:'game',label:'Videogiochi'}
] as const;

export type VaultCategory=typeof vaultCategories[number]['key'];

export function vaultCategory(type:string):VaultCategory|undefined{
 if(type==='series')return 'tv';
 return vaultCategories.find(category=>category.key===type)?.key;
}
