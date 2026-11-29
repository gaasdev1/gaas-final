// Fit the whole portrait inside the measured card area, after fixed chrome.
// Large text remains in document flow and may scroll; actions never overlap it.
export function posterWidthForHeight(height?:number){
 return height===undefined||!Number.isFinite(height)?416:Math.max(160,Math.min(416,(height-8)*2/3));
}
// Cover crops require enough pixels for the expanded source, not just the box width.
export function coverSourceWidth(width:number,height:number,aspect:number){
 return Math.max(width,height*aspect);
}
