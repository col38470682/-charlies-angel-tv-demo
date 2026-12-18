// Charlie's Angel TV — compact iPhone home feed, independent of Angel Shield.
// Append this file to the compiled Worker after the existing page wrappers.
// No database, auth, live, story, or navigation changes.
(function catvCompactHomeFeedV1(){
  if(typeof page!=='string'||page.includes('catv-compact-home-v1')) return;
  const css = `
@media(max-width:699px) and (orientation:portrait){
 body.tv-home .app{--feed-top-controls:env(safe-area-inset-top,0px);--feed-header-height:48px}
 body.tv-home .app>.masthead{grid-template-columns:minmax(44px,1fr) minmax(0,auto) minmax(44px,1fr);grid-template-rows:48px}
 body.tv-home .masthead>.brand{display:none}
 body.tv-home .masthead>#home-story-avatar{grid-area:1/2;justify-self:center;margin:0;max-width:100%;gap:.2rem}
 body.tv-home .masthead #home-story-avatar :is(.home-profile-avatar,.home-story-friends){width:44px;height:44px}
 body.tv-home .home-feed-video.catv-compact-player{--feed-player-clearance:0px!important}
 body.tv-home .catv-player-tools{position:absolute;top:var(--catv-tools-top,94px);inset-inline:0;display:flex;align-items:center;gap:.3rem;padding:0 .35rem;z-index:2;background:#10121d59;transition:opacity .18s;pointer-events:auto}
 body.tv-home .catv-player-tools[data-idle]{opacity:0;pointer-events:none}
 body.tv-home .catv-player-tools[data-idle]:focus-within{opacity:1;pointer-events:auto}
 body.tv-home .catv-player-tools button,.catv-progress button{display:grid;place-items:center;width:44px;height:44px;min-width:44px;padding:0;border:0;border-radius:8px;color:#fff;background:transparent;cursor:pointer}
 body.tv-home .catv-player-tools button:focus-visible,.catv-progress button:focus-visible{outline:2px solid #f5ca72}
 body.tv-home .catv-player-tools .catv-spacer{flex:1}
 body.tv-home .catv-progress{display:flex;align-items:center;gap:.4rem;padding:0 .65rem;min-height:44px;color:#fff;font:500 12px system-ui;font-variant-numeric:tabular-nums;pointer-events:auto;text-shadow:0 1px 4px #000}
 body.tv-home .catv-progress input{min-width:0;flex:1;width:100%;height:36px;margin:0;padding:0;accent-color:#f5ca72;background:transparent;cursor:pointer}
 body.tv-home .catv-progress button{width:40px;min-width:40px}
 body.tv-home .catv-progress time{white-space:nowrap;flex:none}
 body.tv-home .catv-progress+.home-feed-copy{padding-top:.15rem}
}
.catv-player-tools[hidden],.catv-progress[hidden],.catv-player-tools button[hidden]{display:none!important}
`;
  function install(){
    const mq=matchMedia('(max-width:699px) and (orientation:portrait)');
    const players=new WeakMap();
    const glyphs={play:'<path d="M8 5v14l11-7z"/>',pause:'<path d="M9 5v14M15 5v14"/>',expand:'<path d="M9 3H3v6M15 3h6v6M21 15v6h-6M3 15v6h6"/>',pip:'<rect x="2" y="4" width="20" height="16" rx="2"/><rect x="12" y="12" width="8" height="6" rx="1"/>',mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8q5 4 0 8m3-11q7 7 0 14"/>',more:'<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',captions:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 10h6m2 0h6M5 14h14"/>'};
    function button(name,label,fn){
      const b=document.createElement('button'); b.type='button';
      const set=(g,l)=>{if(b.dataset.icon===g&&b.getAttribute('aria-label')===l)return;b.dataset.icon=g;b.setAttribute('aria-label',l);b.title=l;b.innerHTML='<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+glyphs[g]+'</svg>'};
      set(name,label);b.setIcon=set;
      b.addEventListener('click',e=>{e.stopPropagation();fn()});
      return b;
    }
    const french=()=>!document.documentElement.lang||document.documentElement.lang.startsWith('fr');
    const t=(fr,en)=>french()?fr:en;
    const fmt=n=>{n=Math.max(0,Math.floor(Number.isFinite(n)?n:0));return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')};
    const safe=p=>{if(p&&typeof p.catch==='function')p.catch(()=>{})};
    function setup(video){
      const card=video.closest('.home-feed-card[data-feed-post].home-feed-video');
      const info=card?.querySelector('.home-feed-info');if(!card||!info)return null;
      const tools=document.createElement('div'); tools.className='catv-player-tools';tools.setAttribute('role','group');tools.setAttribute('aria-label',t('Commandes vidéo','Video controls'));tools.hidden=true;
      const progress=document.createElement('div');progress.className='catv-progress';progress.hidden=true;
      const elapsed=document.createElement('time'), remaining=document.createElement('time'), range=document.createElement('input');
      range.type='range';range.min='0';range.max='1000';range.step='1';range.value='0';range.setAttribute('aria-label',t('Progression de la lecture','Playback progress'));
      let timer, enabled=false, nativeFallback=false, wasActive=false;
      const initialControls=video.controls;
      const reveal=()=>{if(!enabled||nativeFallback)return;delete tools.dataset.idle;clearTimeout(timer);timer=setTimeout(()=>{tools.dataset.idle=''},3500)};
      const play=button('play',t('Lire','Play'),()=>{if(video.paused)safe(video.play());else video.pause();reveal()});
      const fullscreen=button('expand',t('Plein écran','Fullscreen'),()=>{try{if(video.webkitEnterFullscreen)video.webkitEnterFullscreen();else if(video.requestFullscreen)safe(video.requestFullscreen());else if(card.requestFullscreen)safe(card.requestFullscreen())}catch{}reveal()});
      const pip=button('pip',t('Image dans l’image','Picture in picture'),()=>{try{if(document.pictureInPictureElement)safe(document.exitPictureInPicture());else if(video.webkitSupportsPresentationMode?.('picture-in-picture'))video.webkitSetPresentationMode(video.webkitPresentationMode==='picture-in-picture'?'inline':'picture-in-picture');else if(video.requestPictureInPicture)safe(video.requestPictureInPicture())}catch{}reveal()});
      const mute=button('mute',t('Activer le son','Unmute'),()=>{const sound=video.closest('.soundtrack-player')?.querySelector('[data-play-soundtrack]');if(sound){const player=sound.closest('.soundtrack-player'),source=player.querySelector('.soundtrack-source');if(player.dataset.soundActive&&source){source.muted=!source.muted}else sound.click()}else video.muted=!video.muted;reveal();sync()});
      const spacer=document.createElement('span');spacer.className='catv-spacer';
      tools.append(play,fullscreen,pip,spacer,mute);
      const captions=button('captions',t('Sous-titres','Captions'),()=>{const tracks=[...video.textTracks].filter(x=>x.kind==='captions'||x.kind==='subtitles');const active=tracks.find(x=>x.mode==='showing');for(const track of tracks)track.mode='disabled';if(!active&&tracks[0])tracks[0].mode='showing';sync()});
      const more=button('more',t('Commandes natives (activer ou désactiver)','Native controls (toggle)'),()=>{nativeFallback=!nativeFallback;video.controls=nativeFallback;tools.hidden=nativeFallback;reveal()});
      progress.append(elapsed,range,remaining,captions,more);
      card.append(tools);info.prepend(progress);
      function sync(){
        const d=video.duration, valid=Number.isFinite(d)&&d>0;
        range.disabled=!valid;range.value=valid?String(Math.round(video.currentTime/d*1000)):'0';
        const a=fmt(video.currentTime),b='−'+fmt(valid?d-video.currentTime:0);if(elapsed.textContent!==a)elapsed.textContent=a;if(remaining.textContent!==b)remaining.textContent=b;
        range.setAttribute('aria-valuetext',elapsed.textContent+' / '+fmt(d));
        const sound=video.closest('.soundtrack-player');const muted=sound?(!sound.dataset.soundActive||sound.querySelector('.soundtrack-source')?.muted):video.muted;
        mute.setIcon(muted?'mute':'sound',muted?t('Activer le son','Unmute'):t('Couper le son','Mute'));
        play.setIcon(video.paused?'play':'pause',video.paused?t('Lire','Play'):t('Pause','Pause'));
        captions.hidden=![...video.textTracks].some(x=>x.kind==='captions'||x.kind==='subtitles');
        pip.hidden=!(video.webkitSupportsPresentationMode?.('picture-in-picture')||document.pictureInPictureEnabled&&video.requestPictureInPicture);
        fullscreen.hidden=!(video.webkitEnterFullscreen||video.requestFullscreen||card.requestFullscreen);
      }
      range.addEventListener('input',()=>{if(Number.isFinite(video.duration)&&video.duration>0)video.currentTime=Number(range.value)*video.duration/1000});
      for(const ev of ['timeupdate','loadedmetadata','durationchange','volumechange','play','pause','emptied']) video.addEventListener(ev,sync);
      video.textTracks?.addEventListener?.('addtrack',sync);
      video.addEventListener('pointerdown',reveal,{passive:true});
      video.addEventListener('click',()=>{if(enabled&&!nativeFallback)reveal()});
      tools.addEventListener('focusin',reveal);tools.addEventListener('pointerdown',reveal);
      function position(){
        if(!enabled)return;
        const header=document.querySelector('.app>.masthead'),toolbar=document.querySelector('.home-feed-toolbar');
        const r=card.getBoundingClientRect();const bottom=Math.max(header?.getBoundingClientRect().bottom||0,toolbar?.getBoundingClientRect().bottom||0);
        const feed=card.closest('.home-feed-scroll'); const bounds=feed?.getBoundingClientRect();
        if(bounds){const active=r.top<=bounds.top+bounds.height/2&&r.bottom>bounds.top+bounds.height/2;if(active&&!wasActive)reveal();wasActive=active;if(active)card.style.setProperty('--catv-tools-top',Math.max(0,bottom-r.top)+'px');}
      }
      const controller={apply(on){
        if(on!==enabled){enabled=on;nativeFallback=false;video.controls=on?false:initialControls;card.classList.toggle('catv-compact-player',on);tools.hidden=progress.hidden=!on;if(on)reveal();else{clearTimeout(timer);wasActive=false}}
        if(on){position();sync()}
      }};
      players.set(video,controller);return controller;
    }
    let frame=0;
    function refresh(){frame=0;const on=mq.matches&&document.body.classList.contains('tv-home');for(const video of document.querySelectorAll('.home-feed-card[data-feed-post] video[data-home-video]')){const c=players.get(video)||(on?setup(video):null);c?.apply(on)}}
    function schedule(){if(!frame)frame=requestAnimationFrame(refresh)}
    new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    mq.addEventListener?.('change',schedule);window.addEventListener('resize',schedule);document.addEventListener('scroll',schedule,true);
    schedule();
  }
  const script='('+install.toString()+')();';
  page=page.replace('</head>','<style id="catv-compact-home-v1">'+css+'</style></head>');
  page=page.replace('</body>',()=>'<script>'+script+'</script></body>');
})();
