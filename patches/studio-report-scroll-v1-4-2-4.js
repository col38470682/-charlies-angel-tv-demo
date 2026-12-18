
;(()=> {
 const id='catv-report-scroll-v1424';
 const css=`<style id="${id}">
#live-session-activity-dialog.angel-live-report-v13[open]{
 position:fixed;inset:0;inset-block-start:max(.5rem,env(safe-area-inset-top));inset-block-end:max(.5rem,env(safe-area-inset-bottom));margin:auto;
 box-sizing:border-box;width:min(42rem,calc(100% - 1rem));max-width:calc(100% - 1rem);
 height:min(48rem,calc(100vh - 1.5rem));height:min(48rem,calc(100dvh - max(.5rem,env(safe-area-inset-top)) - max(.5rem,env(safe-area-inset-bottom))));
 max-height:calc(100% - 1rem);min-height:0;padding:clamp(.5rem,2vw,1rem);
 display:flex;flex-direction:column;gap:.4rem;overflow:hidden;touch-action:pan-y;
}
#live-session-activity-dialog.angel-live-report-v13[open]>:not([data-report-content]){flex:0 0 auto;min-width:0}
#live-session-activity-dialog.angel-live-report-v13[open]>form{display:flex;justify-content:flex-end;margin:0}
#live-session-activity-dialog.angel-live-report-v13[open]>h2{margin:0;font-size:clamp(1rem,4vw,1.45rem)}
#live-session-activity-dialog.angel-live-report-v13[open]>.live-controls{display:flex;flex-wrap:wrap;gap:.25rem;margin:0;padding:0}
#live-session-activity-dialog.angel-live-report-v13[open]>[data-report-content]{
 flex:1 1 0;min-height:0;min-width:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain;
 -webkit-overflow-scrolling:touch;touch-action:pan-y;scrollbar-width:thin;scrollbar-color:#b89655 #171a2b;scrollbar-gutter:stable;
 padding-inline-end:.35rem;box-sizing:border-box;
}
#live-session-activity-dialog.angel-live-report-v13 [data-report-content]::-webkit-scrollbar{width:7px}
#live-session-activity-dialog.angel-live-report-v13 [data-report-content]::-webkit-scrollbar-thumb{background:#b89655;border-radius:8px}
#live-session-activity-dialog.angel-live-report-v13 [data-report-content] .live-controls{display:flex;flex-wrap:wrap;gap:.25rem}
#live-session-activity-dialog.angel-live-report-v13 [data-report-content] button{max-width:100%;white-space:normal;overflow-wrap:anywhere}
#live-session-activity-dialog.angel-live-report-v13 .angel-report-grid{grid-template-columns:repeat(2,minmax(0,1fr))}
#live-session-activity-dialog.angel-live-report-v13 .angel-report-metric{min-width:0;overflow-wrap:anywhere}
@media(max-width:350px){#live-session-activity-dialog.angel-live-report-v13 .angel-report-grid{grid-template-columns:1fr}}
@media(max-height:260px){
 #live-session-activity-dialog.angel-live-report-v13[open]{display:block;overflow-y:auto;overscroll-behavior-y:contain;-webkit-overflow-scrolling:touch}
 #live-session-activity-dialog.angel-live-report-v13[open]>form{position:sticky;top:0;z-index:2;background:inherit}
 #live-session-activity-dialog.angel-live-report-v13[open]>[data-report-content]{overflow:visible}
}
</style>`;
 const old='data-report-content aria-live="polite"';
 const next='data-report-content tabindex="0" role="region" aria-label="Contenu du bilan" aria-live="polite"';
 function replaceExactly(s,a,b){if(s.split(a).length!==2)throw Error('Report-scroll anchor mismatch: '+a);return s.replace(a,()=>b)}
 if(!page.includes(id)){
   page=replaceExactly(page,old,next);
   page=replaceExactly(page,'</head>',css+'</head>');
 }
 if(!remoteStudioPage.includes(id)){
   remoteStudioScript=replaceExactly(remoteStudioScript,old,next);
   remoteStudioPage=replaceExactly(remoteStudioPage,'</style>','</style>'+css);
 }
})();
