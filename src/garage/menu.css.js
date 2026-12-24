// The look of the screens around the fight. One left edge for everything on a screen; keys and marks hang in
// the margin beside it. src/hud.css sets the sizes that the loading sign shares: --m --v --f --big --row.
export const css=`
body.inGarage>:is(header,footer,#readout,.shade,#restore){display:none!important}
body:has(>.gm[data-screen=result])>#arenaPad,body:has(>.gm[data-screen=result])>#arenaHud>:not(dialog,.ar-rack,.ar-restore){display:none!important}
.gm{--name:min(7vw,14.4vh);--col:clamp(340px,31vw,620px);--h:max(1.56em,24px);--dark:#07090a;position:fixed;inset:0;z-index:6;overflow:clip;pointer-events:none;font-size:var(--f);line-height:1.34}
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
.gm-said{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
.gm .key{height:1.6em;min-width:1.6em;margin:0;font-size:max(12px,.8em);line-height:1}
.gm[data-hand=touch] .key{display:none}
@media(min-width:560px){.gm[data-hand=keys]{--m:clamp(60px,4.8vw,104px)}}
@media(max-width:559px){.gm :is(.go .key,.gm-cap){display:none}}

.gm .go{position:relative;display:inline-block;color:var(--you);font-size:2.1em;line-height:1.1}
.gm .go .key,.gm-cap{position:absolute;color:var(--you)}
.gm .go .key{right:calc(100% + 1.1em);top:50%;transform:translateY(-50%);font-size:max(12px,.381em)}
.gm .go.second,.gm .go.second .key{color:var(--ink)}
.gm .way{position:relative;padding:.35em 0;margin:-.35em 0;white-space:nowrap}
.gm .way:after{content:"";position:absolute;left:0;right:0;bottom:.3em;height:1px;background:currentColor;transform:scaleX(0);transform-origin:0 0;transition:transform .26s var(--out)}
.gm .way .key{margin-right:.5em;vertical-align:.08em}
@media(hover:hover){.gm .way:hover:after,.gm .go:hover:after{transform:scaleX(1)}.gm .opt:not(:disabled):hover{color:var(--ink)}}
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
.gm-facts,.gm-group{display:grid;grid-template-columns:minmax(0,1.18fr) minmax(0,1fr) minmax(0,1fr);column-gap:1em}
.gm-facts div{display:flex;flex-direction:column-reverse}
.gm-facts dd{font-size:1.85em;line-height:1.05;font-weight:600}
.gm-facts dd small{font-size:max(13px,.47em);font-weight:500;margin-left:.3em}
.gm-facts .bar{position:relative;display:block;height:2px;margin:.3em 0 .25em;background:var(--ink3)}
.gm-facts .bar i{position:absolute;inset:0;background:var(--ink);transform-origin:0 0;transition:transform .42s var(--out)}
.gm-who{display:grid;gap:.6em}
.gm-group>.rule{grid-column:1/4}
.gm-group>h3{grid-column:1/4;margin:.4em 0 .1em}
.gm-group .rows{position:relative;align-self:start}
.gm-group .rows ul{display:grid;grid-auto-rows:var(--h)}
.gm-group .note{grid-column:2/4;display:grid;align-content:start;gap:.12em;padding-top:.14em;line-height:1.28}
.gm-group .note.small{padding-top:.2em}
.gm-group.wide .rows{grid-column:1/3}
.gm-group.wide .note{grid-column:3}
.gm-group.two .rows{--next:.5413}
.gm-group.two .rows ul{grid-template:repeat(4,var(--h))/minmax(0,1.18fr) minmax(0,1fr);grid-auto-flow:column;column-gap:1em}
.gm .opt{display:grid;align-items:center;width:100%;height:100%;color:var(--ink2);transition:color .2s;touch-action:pan-y;white-space:nowrap}
.gm .opt b{font-size:1.1em;font-weight:600;letter-spacing:.035em;text-transform:uppercase}
.gm-group.wide:not(.two) .opt{grid-template-columns:1.18fr 1fr;column-gap:1em}
.gm .opt:focus-visible{outline:1px solid var(--ink);outline-offset:2px;color:var(--ink)}
.gm .opt[aria-pressed=true] b{color:var(--you)}
.gm .foes .opt[aria-pressed=true] b{color:var(--foe)}
.gm .opt:disabled b{text-decoration:line-through;text-decoration-thickness:2px}
.gm .opt svg{display:inline-block;width:.62em;height:.62em;margin-left:.5em;stroke-width:3.4;stroke-linecap:butt;vertical-align:.02em}
.gm .mark{position:absolute;left:calc(-.62em - 3px);width:3px;background:var(--you)}
.gm .foes .mark{background:var(--foe)}
.gm .side>.gm-cap{position:absolute;right:calc(100% - var(--m) + 1.1em);top:0;transition:transform .26s var(--out),opacity .16s}
.gm .side>.gm-foot{display:flex;align-items:flex-end;justify-content:space-between;padding-top:1em}
.gm-foot .steps{display:flex;gap:1.6em}
.gm-foot .step:first-child{margin-right:-1.75em}
.gm-foot .chev{display:none}
.gm .more{position:absolute;left:calc(var(--m) + var(--col)/2 - 12px);bottom:calc(100% - 1em);width:24px;height:12px;opacity:0;transition:opacity .2s;pointer-events:none}
.gm .more.on{opacity:1}
.gm .go.idle{color:var(--ink2)}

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
  .gm-group.two .rows{grid-column:1/4;--next:.5}
  .gm-group.two .rows ul{grid-template-columns:1fr 1fr}
  .gm-group.two .note{grid-column:1/4;padding-top:.5em}
  .gm .side>.gm-foot{grid-row:4;align-items:center;padding-top:0}
  .gm .gm-result>.gm-foot{flex-direction:row;align-items:center}
  .gm-result .name{--name:min((100vw - 2*var(--m))/3.6,16vh)}
}
.gm .side>.top{display:none}
@media(max-aspect-ratio:1/1){.gm .side>.top{display:block}}
@media(max-height:480px){
  .gm{--name:min(8vw,17vh);--col:46vw}
  .gm-sheet{justify-content:flex-start;gap:1.2em}
  .gm .side>.gm-foot{padding-top:.7em}
  .gm-result .name{--name:min(12vw,24vh)}
  .gm-result .gm-sheet{gap:.8em}
  .gm .gm-result>.gm-foot{flex-direction:row;align-items:center}
}
.gm[data-hand=touch]{--h:44px}
.gm[data-hand=touch] .go{padding:.24em 0;margin:-.24em 0}
.gm[data-hand=touch] .plate>.go{margin-top:.3em}
.gm[data-hand=touch] .way{min-width:44px;padding:calc((44px - 1.34em)/2) 0;margin:calc((1.34em - 44px)/2) 0}
.gm[data-hand=touch] .steps .way:last-child{text-align:right}
.gm[data-hand=touch] .steps{gap:0;align-items:center}
.gm[data-hand=touch] .steps .step{width:52px;height:44px;margin:0;padding:0;display:grid;place-items:center}
.gm[data-hand=touch] .steps .step:after,.gm[data-hand=touch] .steps .step span{display:none}
.gm[data-hand=touch] .steps .chev{display:block;width:13px;height:26px}
`
