import type {Content} from '@/types/content';
// Display bands only. Never changes ranking, readiness or the stored index.
export function compatibilityPresentation(item:Content){
 const index=item.affinity?.compatibility,value=index?.value;
 if(index?.version!=='compatibility-v2'||typeof value!=='number'||!Number.isFinite(value)||value<0||value>100)return undefined;
 const limited=index.sufficiency==='limited';
 const label=limited?'Affinità da capire':value>=80?'Affinità eccellente':value>=70?'Ottima affinità':value>=60?'Buona affinità':'Da esplorare';
 return {label,value,limited};
}
export function compatibilityDetails(item:Content,reason:string){
 const display=compatibilityPresentation(item);if(!display)return reason;
 return `${display.label}\nIndice GAAS: ${String(display.value).replace('.',',')}/100. Non è un voto del pubblico né una probabilità di gradimento.${display.limited?' Dati ancora limitati.':''}\n${reason}`;
}
