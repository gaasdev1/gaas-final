// First read establishes a baseline: existing activity is never a new unlock.
export function achievementEvents(previous:string[]|null,current:string[]){
 const known=previous??[];
 return {known:[...new Set([...known,...current])],fresh:previous===null?[]:current.filter(id=>!known.includes(id))};
}
