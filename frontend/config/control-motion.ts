// Web Pressables outside the shared native motion primitive get the same brief
// tactile response. Independent `scale` preserves existing transform animations.
export const controlMotionCSS=`
[role="button"],[role="tab"]{min-width:44px!important;min-height:44px!important;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
[role="button"]:not([data-gaas-motion]),[role="tab"]:not([data-gaas-motion]){transition:scale 110ms cubic-bezier(.2,.8,.2,1),filter 110ms ease}
[role="button"]:not([aria-disabled="true"]):not([data-gaas-motion]):active,[role="tab"]:not([aria-disabled="true"]):not([data-gaas-motion]):active{scale:.97;filter:brightness(1.12)}
[role="button"][aria-disabled="true"]{cursor:default}
@media(prefers-reduced-motion:reduce){[role="button"],[role="tab"]{scale:1!important;transition:none!important}}
`;
