import type {Content} from '@/types/content';
// Refresh metadata now, preserve the browsing positions until an explicit
// refresh/navigation. Removed recommendations become unavailable, never valid
// merely because their old poster is still under the user's finger.
export function stableForYou(previous:Content[],incoming:Content[]){
 const byId=new Map(incoming.map(item=>[item.id,item]));
 return {items:previous.map(item=>byId.get(item.id)??item),unavailable:previous.filter(item=>!byId.has(item.id)).map(item=>item.id),changed:previous.map(i=>i.id).join('|')!==incoming.map(i=>i.id).join('|')};
}
