import type {Content} from '@/types/content';
export type VaultRect={x:number;y:number;width:number;height:number};
export const vaultIdentity=(item:Pick<Content,'id'|'content_type'|'match_session_id'>)=>item.match_session_id??`${item.content_type}:${item.id}`;
export const vaultStatus=(item:Content)=>item.match_session_id?(item.match_chosen?'Scelto':'Proposto'):!item.watched?'Da guardare':item.decision_kind==='watched_liked'?'Apprezzato':item.decision_kind==='watched_disliked'?'Non apprezzato':'Guardato · senza giudizio';
export const vaultSpring={stiffness:220,damping:24,mass:.85};
export const vaultSheetSpring={stiffness:240,damping:26,mass:.85};
export function visibleVaultRect(rect:VaultRect,viewport:VaultRect){return rect.width>0&&rect.height>0&&rect.y+rect.height>viewport.y&&rect.y<viewport.y+viewport.height&&rect.x+rect.width>viewport.x&&rect.x<viewport.x+viewport.width;}
export function clampVaultOffset(offset:number,contentHeight:number,viewportHeight:number){return Math.min(Math.max(0,offset),Math.max(0,contentHeight-viewportHeight));}
export function vaultSheetDismiss(dy:number,vy:number){return dy>=80||(dy>24&&vy>.8);}
export function vaultSheetFrame(progress:number,drag:number,reduced:boolean){
 'worklet';
 const p=Math.max(0,Math.min(1,progress));
 return {scale:reduced?1:1-.04*p,overlay:.30*p,radius:reduced?0:20*p,offset:reduced?0:(1-p)*700+Math.max(0,drag)};
}

export type VaultPlan={signature:string;changed:boolean;suppressed?:boolean;started:number;previous:Map<string,VaultRect>;oldIds:Set<string>;exits:{item:Content;rect:VaultRect}[]};
export type VaultMemory={owner:string;signature:string;ready:boolean;items:Content[];rects:Map<string,VaultRect>};
export function planVaultTransition(old:VaultMemory,items:Content[],owner:string,signature:string,ready:boolean,focused:boolean,viewport:VaultRect,offsets:Map<string,{x:number;y:number}>,now=Date.now()):VaultPlan{
 const sameOwner=old.owner===owner,previous=sameOwner?new Map([...old.rects].map(([id,rect])=>{const delta=offsets.get(id)??{x:0,y:0};return [id,{...rect,x:rect.x+delta.x,y:rect.y+delta.y}] as [string,VaultRect];})):new Map<string,VaultRect>(),ids=new Set(items.map(vaultIdentity));
 return {signature,changed:sameOwner&&old.ready&&ready&&focused&&!!old.signature&&old.signature!==signature,started:now,previous,oldIds:new Set(sameOwner?old.items.map(vaultIdentity):[]),exits:sameOwner?old.items.flatMap(item=>{const rect=previous.get(vaultIdentity(item));return rect&&!ids.has(vaultIdentity(item))&&visibleVaultRect(rect,viewport)?[{item,rect}]:[];}):[]};
}
