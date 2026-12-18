// Angel TV — transparent homepage Live shortcut, isolated visual patch.
(function installAngelLiveTransparent(){
  if(typeof page!=='string'||page.includes('id="catv-live-transparent-v1"'))return;
  const original='<circle cx="24" cy="14.5" r="6" fill="#da0035"/><circle cx="24" cy="14.5" r="2.4" fill="#fff"/>';
  const replacement='<circle cx="24" cy="14.5" r="4.2" fill="none" stroke="#da0035" stroke-width="3.6"/>';
  // Scope the red donut replacement to its unique homepage Live svg.
  const icon=/<svg class="home-live-icon"[^>]*>[\s\S]*?<\/svg>/g;
  const matches=page.match(icon)||[];
  if(matches.length!==1||!matches[0].includes(original)||!page.includes('</head>'))throw Error('Live shortcut baseline not found');
  page=page.replace(icon,svg=>svg.replace(original,replacement));
  page=page.replace('</head>',()=>`<style id="catv-live-transparent-v1">
    .home-feed-toolbar #open-live,
    body.tv-home .home-feed-toolbar #open-live,
    .home-feed-toolbar #open-live .home-live-icon,
    body.tv-home .home-feed-toolbar #open-live .home-live-icon {
      background:transparent !important;
      background-image:none !important;
    }
    /* The existing circular border, dimensions, hit area, red waves and animations are unchanged. */
  </style></head>`);
})();
