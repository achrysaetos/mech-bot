// The look of the screens around the fight. One left edge for everything on a screen; keys and marks hang in
// the margin beside it. src/hud.css sets the sizes that the loading sign shares: --m --v --f --big --row.
export const css=`
body.inGarage>:is(header,footer,#readout,.shade,#restore){display:none!important}
body:has(>.gm[data-screen=result])>#arenaPad,body:has(>.gm[data-screen=result])>#arenaHud>:not(dialog,.ar-rack,.ar-restore){display:none!important}
.gm{--name:min(7vw,14.4vh);--col:clamp(340px,31vw,620px);--dark:#07090a;position:fixed;inset:0;z-index:6;overflow:clip;pointer-events:none;font-size:var(--f);line-height:1.34}
.gm button{pointer-events:auto}
.gm button:disabled{cursor:default}
.gm>section{position:absolute;inset:0}
.gm .gone{pointer-events:none}
.gm .st{font-family:"Barlow Stencil","Barlow Condensed",sans-serif;font-weight:400;font-kerning:none;letter-spacing:.02em;text-transform:uppercase;white-space:pre}
.gm .name{position:relative;width:max-content;margin-left:-.04em;font-size:var(--name);line-height:.8;transform-origin:0 100%}
.gm .name>span{display:block}
.gm .name>.was{position:absolute;left:0;top:0}
.gm :is(.name,h1) b{display:inline-block;font-weight:inherit}
.gm h1>span{display:block;transform:none;overflow:visible;padding:0}
.gm .soft{color:var(--ink2)}
.gm p{text-wrap:pretty}
.gm .big{font-size:1.25em;line-height:1.25}
.gm .small{font-size:max(13px,.87em)}
.gm .rule{display:block;height:1px;background:var(--ink3);transform-origin:0 0}
.gm .wash{position:absolute;background:var(--dark);opacity:max(var(--need,0),var(--least,0));transition:opacity .5s linear}
body.inGarage:has(>.gm[data-screen=fit]) canvas{cursor:grab}
body.inGarage:has(>.gm[data-screen=fit]) canvas:active{cursor:grabbing}
.gm-said{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.gm .key{height:1.6em;min-width:1.6em;margin:0;font-size:max(12px,.8em);line-height:1}
.gm[data-hand=touch] .key{display:none}
@media(min-width:560px){.gm[data-hand=keys]{--m:clamp(60px,4.8vw,104px)}}
@media(max-width:559px){.gm .go .key{display:none}}

.gm .go{position:relative;display:inline-block;color:var(--you);font-size:2.1em;line-height:1.1}
.gm .go .key{position:absolute;color:var(--you)}
.gm .go .key{right:calc(100% + 1.1em);top:50%;transform:translateY(-50%);font-size:max(12px,.381em)}
.gm .go:disabled{color:var(--ink3)}
.gm .go:disabled .key{opacity:.4}
.gm .go.second,.gm .go.second .key{color:var(--ink)}
.gm .way{position:relative;padding:.35em 0;margin:-.35em 0;white-space:nowrap}
.gm .way:after{content:"";position:absolute;left:0;right:0;bottom:.3em;height:1px;background:currentColor;transform:scaleX(0);transform-origin:0 0;transition:transform .26s var(--out)}
.gm .way .key{margin-right:.5em;vertical-align:.08em}
@media(hover:hover){.gm .way:hover:after,.gm .go:hover:after{transform:scaleX(1)}}
.gm .go:after{content:"";position:absolute;left:0;right:0;bottom:-.04em;height:2px;background:currentColor;transform:scaleX(0);transform-origin:0 0;transition:transform .26s var(--out)}

.gm-title{display:flex;flex-direction:column;justify-content:flex-end;padding:0 var(--m) var(--v)}
.gm-title .all{position:absolute;inset:0;cursor:default}
.gm .all:focus-visible{outline-offset:-6px}
.gm-title>:not(.all,.wash){position:relative;pointer-events:none}
.gm-title .wash{left:0;right:0;bottom:0;height:calc(var(--row) + var(--v) + 1px)}
.gm-title .gm-foot{display:grid;grid-template-columns:1fr 1fr 1fr;align-items:start}
.gm-title .ways{display:flex;gap:2em;justify-content:flex-end}

.gm-walk .dot{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;background:var(--ink);transition:background .2s}
.gm-walk .dot.on{background:var(--you)}
.gm-walk .hint,.gm .plate{position:absolute;left:var(--m);bottom:var(--v)}
.gm-walk .hint{display:flex;flex-wrap:wrap;gap:.5em 2.2em;margin:0}
.gm-walk .hint span{display:inline-flex;gap:.25em;align-items:center}
.gm-walk .hint .key:last-of-type{margin-right:.45em}
.gm .plate{width:var(--col)}
.gm .plate>.big{margin:.95em 0 .2em}
.gm .plate>.go{margin-top:.55em}
.gm .plate .wash{inset:-7em -14em calc(-1*var(--v)) calc(-1*var(--m));z-index:-1;mask:linear-gradient(90deg,#000 calc(100% - 15em),#000a calc(100% - 9em),#0000),linear-gradient(0deg,#000 calc(100% - 7em),#000a calc(100% - 4em),#0000);mask-composite:intersect}
.gm .plate{isolation:isolate}

.gm .side{display:grid;grid-template:auto minmax(0,1fr) auto/minmax(0,1fr);width:calc(var(--m) + var(--col));padding:var(--v) 0 var(--v) var(--m)}
.gm .side>*{position:relative}
.gm .side>.wash{position:absolute;inset:0 -11em 0 0;mask:linear-gradient(90deg,#000 calc(100% - 11em),#000a calc(100% - 7em),#0000)}
.gm-sheet{overflow:hidden auto;scrollbar-width:none;margin:0 0 0 calc(-1*var(--m));padding:.85em 3px 3px var(--m);pointer-events:auto;overscroll-behavior:contain;touch-action:pan-y;display:flex;flex-direction:column;justify-content:space-between;gap:.75em}
.gm-sheet::-webkit-scrollbar{display:none}
.gm .sign{display:inline-block;width:.68em;height:.57em;margin-right:.4em;stroke:none;fill:currentColor;vertical-align:.04em}
.gm .signs{display:grid;grid-template-columns:repeat(2,.8em);column-gap:.3em;justify-items:center}
.gm .signs .sign{margin:0;opacity:0}
.gm .signs .on{opacity:1}
.gm-fit .side{--col:clamp(300px,27vw,520px);position:absolute;top:0;bottom:0;left:0;grid-template-rows:auto auto minmax(0,1fr) auto}
.gm-fit .name{--name:min(6.1vw,14.4vh)}
.gm-top{display:grid;gap:.75em;padding-top:.85em}
.gm-top>p{min-height:2.68em}
.gm-load .figures{display:flex;gap:1.8em;align-items:baseline;font-size:1.85em;line-height:1;font-weight:600}
.gm-load small{font-size:max(13px,.52em);font-weight:500;white-space:pre}
.gm-load .bar{position:relative;display:flex;height:6px;margin:.5em 0 .2em;width:100%}
.gm-load .bar:before{content:"";position:absolute;left:0;width:var(--limit);bottom:0;height:1px;background:var(--ink3)}
.gm-load .bit{flex:none;box-sizing:border-box;border-right:2px solid #0000;background:var(--ink) padding-box;transition:width .3s var(--out),background-color .2s}
.gm-load .bit:first-child{background-color:var(--ink2)}
.gm-load .bit.open{background-color:var(--you)}
.gm-load .past{position:absolute;top:0;bottom:0;background:var(--foe);transition:width .3s var(--out)}
.gm-load .limit{position:absolute;left:var(--limit);top:-5px;bottom:-5px;width:2px;background:var(--ink)}
.gm-load .small{height:1.34em;color:var(--foe)}
.gm-load.over .figures span:first-child{color:var(--foe)}
.gm-fit .gm-sheet{justify-content:flex-start;padding-top:.35em}
.gm-fit li{position:relative}
.gm-rows{--h:clamp(28px,4.9vh,46px)}
.gm-rows .apart{margin-top:.55em;padding-top:.55em}
.gm-rows .apart:before{content:"";position:absolute;left:0;right:0;top:0;height:1px;background:var(--ink3)}
.gm-fit :is(.row,.opt){position:relative;display:grid;align-items:center;column-gap:.8em;width:100%;height:var(--h);color:var(--ink);white-space:nowrap;touch-action:pan-y}
.gm-fit .row{grid-template-columns:5.6em minmax(0,1fr) auto 2.6em}
.gm-fit .row.foes{grid-template-columns:5.6em minmax(0,1fr) auto auto}
.gm-fit .opt{grid-template-columns:minmax(0,1fr) auto 2.6em}
.gm-fit :is(.row,.opt) b{font-size:1.2em;font-weight:600;letter-spacing:.035em;text-transform:uppercase;transition:color .16s}
.gm-fit .none b{color:var(--ink2)}
.gm-fit .mass{text-align:right;color:var(--ink2)}
.gm-fit .foes .opt{grid-template-columns:minmax(0,1fr) auto 7em}
.gm-fit .heavy .mass{color:var(--foe)}
.gm-fit .opt b{color:var(--ink2)}
.gm-fit :is(.row,.opt):before{content:"";position:absolute;left:calc(-.62em - 3px);top:18%;bottom:18%;width:3px;background:var(--you);transform:scaleY(0);transition:transform .26s var(--out)}
.gm-fit .row[aria-expanded=true]:before,.gm-fit .opt[aria-pressed=true]:before{transform:none}
.gm-fit .row[aria-expanded=true] b,.gm-fit .opt[aria-pressed=true] b{color:var(--you)}
.gm-fit .row.foes b,.gm-fit .foes .opt[aria-pressed=true] b{color:var(--foe)}
.gm-fit .row.foes:before,.gm-fit .foes .opt:before{background:var(--foe)}
.gm-fit :is(.row,.opt):focus-visible{outline:0;box-shadow:none}
.gm-fit :is(.row,.opt):focus-visible:before{transform:none;background:var(--ink)}
.gm-fit .opt[aria-pressed=false]:focus-visible b{color:var(--ink)}
@media(hover:hover){.gm-fit .opt:hover b,.gm-fit .none:hover b{color:var(--ink)}.gm-fit .opt[aria-pressed=true]:hover b{color:var(--you)}.gm-fit .foes .opt[aria-pressed=true]:hover b{color:var(--foe)}}
.gm-fit .opt b svg{display:inline-block;width:.62em;height:.62em;margin-left:.5em;stroke-width:3.4;stroke-linecap:butt;vertical-align:.02em}
.gm-pick{--col:clamp(290px,25vw,480px);--h:clamp(24px,3.7vh,36px);position:absolute;right:0;top:0;bottom:0;width:calc(var(--col) + var(--m));box-sizing:border-box;padding:calc(var(--v) + 2.6em) var(--m) var(--v) 0;display:grid;grid-template-rows:auto fit-content(54%) minmax(0,1fr);pointer-events:auto}
.gm-fit:not(.open) .gm-pick{visibility:hidden}
.gm-pick>*{position:relative}
.gm-pick>.wash{position:absolute;inset:0 0 0 -8em;mask:linear-gradient(270deg,#000 calc(100% - 11em),#000a calc(100% - 7em),#0000)}
.gm-head h3{font-size:2.1em;line-height:1}
.gm-head p{margin:.35em 0 .55em}
.gm-head .sign:nth-of-type(n+2){margin-left:1.1em}
.gm-head .back{display:none}
.gm-list{overflow:hidden auto;scrollbar-width:none;margin-left:-1em;padding-left:1em;overscroll-behavior:contain}
.gm-list::-webkit-scrollbar{display:none}
.gm-about{margin-top:.8em;padding-top:.7em;border-top:1px solid var(--ink3)}
.gm-about :is(h4,h5){margin:0}
.gm-about h4{font-size:1.2em;font-weight:600;letter-spacing:.035em;text-transform:uppercase}
.gm-about p{margin-top:.2em}
.gm-about .lists{display:grid;grid-template-columns:1fr 1fr;column-gap:1.2em;margin-top:.7em}
.gm-about h5{margin-bottom:.15em;font-weight:500}
.gm-about li{line-height:1.25;padding:.1em 0;color:var(--ink2)}
.gm-about li.you{color:var(--you)}
.gm-about li.foe{color:var(--foe)}
.gm-about .use{margin-top:.8em}
.gm-about .use .key{margin-left:.2em;color:var(--ink)}
.gm[data-hand=touch] .gm-about .use{display:none}
.gm-fit.small .gm-pick{position:static;width:auto;grid-area:3/1;padding:0;--col:100%;grid-template-rows:auto minmax(0,1fr)}
.gm-fit.small .gm-pick>.wash{display:none}
.gm-fit.small.open .gm-sheet{visibility:hidden}
.gm-fit.small .gm-sheet{grid-area:3/1}
.gm-fit.small .gm-head{display:grid;grid-template-columns:auto 1fr;align-items:center;column-gap:.9em;padding:.35em 0}
.gm-fit.small .gm-head h3{font-size:1.6em}
.gm-fit.small .gm-head p{grid-column:1/3;margin:.1em 0 0}
.gm-fit.small .back{display:grid;place-items:center;width:44px;height:44px;margin:-.4em 0 -.4em -16px}
.gm-fit.small .back svg{width:12px;height:24px}
.gm-fit.small .gm-about{margin:0;padding:.1em 0 .9em;border:0}
.gm-fit.small .gm-about :is(h4,h5){margin:0}
.gm-about h4{display:none}
.gm-fit.small .gm-foot{grid-row:4}
.gm .side>.gm-foot{display:flex;align-items:flex-end;justify-content:space-between;padding-top:1em}
.gm-foot .steps{display:flex;gap:1.6em}
.gm-foot .step:first-child{margin-right:-1.75em}
.gm-foot .chev{display:none}
.gm .more{position:absolute;left:calc(var(--m) + var(--col)*.4);bottom:calc(100% - 1em);width:24px;height:12px;opacity:0;transition:opacity .2s;pointer-events:none}
.gm .more.on{opacity:1}
.gm-fit:has(.row:focus-visible,.opt:focus-visible,.way:focus-visible,.back:focus-visible) .go{color:var(--ink2)}
.gm-fit:has(.row:focus-visible,.opt:focus-visible,.way:focus-visible,.back:focus-visible) .go .key{opacity:0}

.gm-result .name{--name:min(11.4vw,24vh)}
.gm-result .gm-sheet{justify-content:flex-start;gap:1.3em}
.gm-table{display:grid;grid-template-columns:1.18fr 1fr 1fr;column-gap:1em;align-items:baseline}
.gm-table .rule{grid-column:1/4;margin:.42em 0 .5em}
.gm-table .num{font-size:1.85em;line-height:1.05;font-weight:600}
.gm-table .share{position:relative;display:block;height:2px;margin:.25em 0 .55em;background:currentColor;transform-origin:0 0}
.gm-gain .st{font-size:2.1em;line-height:1;margin:.12em 0 .3em -.03em}
.gm .gm-result>.gm-foot{flex-direction:column;align-items:flex-start;gap:.3em}

@media(max-aspect-ratio:1/1){
  .gm{--name:min((100vw - 2*var(--m))/6.6,10vh);--col:calc(100vw - 2*var(--m))}
  .gm .plate .wash{right:calc(-1*var(--m));mask:linear-gradient(0deg,#000 calc(100% - 7em),#000a calc(100% - 4em),#0000)}
  .gm-title .gm-foot{grid-template-columns:1fr;align-content:space-between}
  .gm-title .ways{justify-content:flex-start}
  .gm .side{width:auto;padding-right:var(--m);grid-template-rows:auto 1fr minmax(0,calc(50dvh - var(--v) - 4.2em)) 4.2em}
  .gm .side>.wash{inset:calc(50% - 5em) 0 0;--least:.62;mask:linear-gradient(0deg,#000 calc(100% - 5em),#0000)}
  .gm .side>.top{--least:0;mask:linear-gradient(#000 70%,#0000);inset:0 0 auto;height:calc(var(--v)*2 + var(--name)*.8)}
  .gm .side>.gm-sheet{grid-row:3;margin-right:calc(-1*var(--m));padding-right:var(--m);justify-content:flex-start;gap:1.3em}
  .gm .side>.gm-foot{grid-row:4;align-items:center;padding-top:0}
  .gm-fit .name{--name:min((100vw - 2*var(--m) - 36px)/6.6,10vh)}
  .gm-fit .side{right:0;--col:calc(100vw - 2*var(--m));grid-template-rows:auto minmax(0,1fr) auto minmax(0,calc(50dvh - var(--v) - 6em)) 4.2em}
  .gm-fit .gm-top{grid-row:3}
  .gm-fit .gm-top>p{display:none}
  .gm-fit.small :is(.gm-pick,.side>.gm-sheet){grid-row:4}
  .gm-fit.small .side>.gm-foot{grid-row:5}
  .gm .gm-result>.gm-foot{flex-direction:row;align-items:center}
  .gm-result .name{--name:min((100vw - 2*var(--m))/3.6,16vh)}
}
.gm .side>.top{display:none}
@media(max-aspect-ratio:1/1){.gm .side>.top{display:block}}
@media(max-height:480px){
  .gm-fit .name{--name:min(6.4vw,14vh)}
  .gm-fit .gm-top{padding-top:.6em}
  .gm-fit .gm-top>p,.gm-fit.small .gm-head p{display:none}
  .gm{--name:min(8vw,17vh);--col:46vw}
  .gm-sheet{justify-content:flex-start;gap:1.2em}
  .gm .side>.gm-foot{padding-top:.7em}
  .gm-result .name{--name:min(12vw,24vh)}
  .gm-result .gm-sheet{gap:.8em}
  .gm .gm-result>.gm-foot{flex-direction:row;align-items:center}
}
.gm[data-hand=touch] :is(.gm-rows,.gm-pick){--h:44px}
.gm[data-hand=touch] .go{padding:.24em 0;margin:-.24em 0}
.gm[data-hand=touch] .plate>.go{margin-top:.3em}
.gm[data-hand=touch] .way{min-width:44px;padding:calc((44px - 1.34em)/2) 0;margin:calc((1.34em - 44px)/2) 0}
.gm[data-hand=touch] .steps .way:last-child{text-align:right}
.gm[data-hand=touch] .steps{gap:0;align-items:center}
.gm[data-hand=touch] .steps .step{width:52px;height:44px;margin:0;padding:0;display:grid;place-items:center}
.gm[data-hand=touch] .steps .step:after,.gm[data-hand=touch] .steps .step span{display:none}
.gm[data-hand=touch] .steps .chev{display:block;width:13px;height:26px}
`
