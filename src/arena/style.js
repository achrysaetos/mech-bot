// The look of the arena interface. The dialogs still have the folded corners of src/hud.css.
const cut=n=>`polygon(${n}px 0,100% 0,100% calc(100% - ${n}px),calc(100% - ${n}px) 100%,0 100%,0 ${n}px)`
const TOP='max(clamp(20px,3.65vh,48px),env(safe-area-inset-top))',FOOT='max(clamp(21px,4.65vh,56px),env(safe-area-inset-bottom))'
const HEADING='italic 900 1em/1 Arial,sans-serif'

export const css=`
body:has(>#arenaHud.ar-on)>:is(header,footer,#readout,.shade,#restore){display:none!important}
#arenaHud{--ink:#f5f3eb;--muted:#adb9bf;--line:#c7d6dc4a;--plate:#111920ec;--red:#ff684b;--accent:#ff8964;--ice:#9ee8e2;--ochre:#efb65c;--dim:#e8f2fb30;
  --top:${TOP};--foot:${FOOT};--pitch:31px;position:fixed;inset:0;z-index:4;overflow:hidden;pointer-events:none;color:var(--ink);color-scheme:dark;font:500 13px/1.25 var(--text)}
#arenaHud:not(.ar-on),#arenaHud.ar-clean>:not(.ar-restore),#arenaHud:not(.ar-clean)>.ar-restore{display:none}
#arenaHud button{pointer-events:auto}
#arenaHud button[aria-pressed=true]{color:inherit}
#arenaHud :is(p,h2,table){margin:0}
.ar-heading{font:${HEADING};text-transform:uppercase;letter-spacing:.02em;white-space:nowrap}
.ar-mark{font:italic 700 19px/1 var(--text);letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.ar-you{font:600 10px/1 var(--digits);text-transform:uppercase;color:#101820;background:var(--accent);padding:3px 5px 2px;transform:skewX(-12deg)}
[data-side=a],[data-tone=a]{--side:var(--ice)}
[data-side=b],[data-tone=b]{--side:var(--accent)}
.ar-bar{display:block;position:relative;height:5px;background:var(--dim);overflow:hidden}
.ar-bar b{position:absolute;inset:0;transform-origin:left;background:var(--fill)}

/* Everything over the fight is flat ink straight on the picture, as in src/ui/look.js. */
.ar-rack{position:absolute;right:max(18px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));display:flex;gap:2px;z-index:3}
#arenaHud .ar-rack button{background:none;clip-path:none;padding:0 9px;height:36px;color:#ece8ddb3;filter:drop-shadow(0 1px 3px #07090a)}
#arenaHud .ar-rack button:hover{color:#ece8dd}
.ar-toggle svg:nth-child(2),.ar-resting .ar-toggle svg:first-child{display:none}
.ar-resting .ar-toggle svg:nth-child(2){display:block}
#arenaHud .ar-rack .ar-menu{gap:7px;color:#ece8dd;background:#07090ab0}
#arenaHud.ar-touch .ar-rack :is(.ar-menu,.ar-hide){width:42px;height:42px}
#arenaHud :is(.ar-menu,.ar-way) kbd{padding:2px 5px;border:1px solid #ece8dd99;border-radius:0;background:none;color:inherit;font:600 12px/1 "Barlow Condensed",Arial Narrow,sans-serif}
.ar-touch :is(.ar-menu,.ar-way) kbd{display:none}
/* Someone who plays has no free mouse, so only the menu button stays, for its key. */
body:has(>#arenaHud.ar-playing:not(.ar-halted)) #sound{visibility:hidden}
:is(body:is(.scene,:has(>.gm[data-screen=result]))>#arenaHud,#arenaHud:is(.ar-playing,.ar-touch)):not(.ar-resting) .ar-rack>:not(.ar-menu),.ar-resting .ar-rack>:not(.ar-menu,.ar-hide){display:none}
.ar-touch .ar-rack{top:calc(max(14px,env(safe-area-inset-top)) + 40px);right:auto;left:max(6px,env(safe-area-inset-left));flex-direction:row-reverse}
/* A scene, the crew's screen and the result lie over the display. The menu and its button come first even there. */
body:is(.scene,.crew-break,:has(>.gm[data-screen=result]))>#arenaHud{z-index:7}
body>#arenaHud.ar-resting{z-index:8}
body:has(>#arenaHud.ar-resting)>#scene>*{visibility:hidden}
body:has(>.gm[data-screen=result]) .ar-paused{background:#07090ae0;pointer-events:auto}
body:is(.scene,.crew-break,:has(>.gm[data-screen=result]))>.ar-touch .ar-rack{top:max(8px,env(safe-area-inset-top));left:auto;right:max(6px,env(safe-area-inset-right));flex-direction:row}
@media(max-width:700px){#arenaHud:not(.ar-touch) .ar-rack{top:calc(max(14px,env(safe-area-inset-top)) + 48px);right:max(5px,env(safe-area-inset-right))}}
.ar-restore{position:absolute;right:max(18px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));opacity:.6}
#arenaHud .ar-reopen{display:none;position:absolute;left:50%;top:140px;transform:translateX(-50%);height:40px;padding:0 20px;font:600 18px/1 "Barlow Condensed",Arial Narrow,sans-serif;color:#07090a;background:#ece8dd;clip-path:none;z-index:2}
#arenaHud.ar-over:not(.ar-resting) .ar-reopen{display:flex}

.ar-table{position:absolute;left:max(var(--edge),env(safe-area-inset-left));top:calc(var(--top) + 30px);width:220px;height:calc(var(--rows)*var(--pitch));z-index:2;font-family:"Barlow Condensed",Arial Narrow,sans-serif}
#arenaHud .ar-row,.ar-side{position:absolute;left:0;top:0;width:100%;transform:translateY(calc(var(--i,0)*var(--pitch)));transition:transform .5s cubic-bezier(.3,.8,.2,1),opacity .3s}
#arenaHud .ar-row{display:grid;grid-template-columns:30px minmax(0,1fr) auto auto;align-items:center;gap:6px;height:calc(var(--pitch) - 3px);padding:0 0 5px;text-align:left;font:500 17px/1 "Barlow Condensed",Arial Narrow,sans-serif;background:none;clip-path:none;text-shadow:0 0 2px #07090a,0 1px 4px #07090a}
.ar-row .ar-mark{font:500 15px/1 "Barlow Condensed",Arial Narrow,sans-serif;letter-spacing:0;color:#ece8ddb3}
.ar-state{font-weight:500;color:#ece8ddb3}
.ar-row .ar-state{font-size:15px}
.ar-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.3}
.ar-kos{font:600 15px/1 "Barlow Condensed",Arial Narrow,sans-serif;font-variant-numeric:tabular-nums;color:#ff5b3a}
#arenaHud .ar-row[aria-pressed=true]{color:#f0a63c}
.ar-row[aria-pressed=true] .ar-mark{color:inherit}
#arenaHud .ar-row.ar-dead{opacity:.45}
.ar-row.ar-dead .ar-name{text-decoration:line-through}
.ar-side{display:flex;align-items:center;justify-content:space-between;height:calc(var(--pitch)*.85);color:var(--side);font:600 17px/1 "Barlow Condensed",Arial Narrow,sans-serif;text-transform:uppercase;letter-spacing:.04em;text-shadow:0 1px 4px #07090a}
.ar-side span:last-child{color:#ece8ddb3;font-weight:500;text-transform:none;letter-spacing:0}
[data-mode=duel] .ar-table{display:none}
.ar-table{transition:opacity .16s}.ar-table.ar-under{opacity:.2}
.ar-table :is(.ar-row,.ar-side){--side:#ece8dd}
.ar-table [data-side=a]{--side:#f0a63c}.ar-table [data-side=b]{--side:#ff5b3a}

.ar-tags{position:absolute;inset:0;contain:strict}
.ar-tag{position:absolute;left:0;top:0;width:0;height:0;will-change:transform;opacity:0;transition:opacity .18s}
.ar-tag>div{position:absolute;left:0;bottom:0;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:3px;min-width:58px;font:600 16px/1.1 "Barlow Condensed",Arial Narrow,sans-serif;text-transform:uppercase;letter-spacing:.03em;white-space:nowrap;text-shadow:0 0 3px #07090a,0 1px 3px #07090a}
.ar-tag .ar-state{font-size:15px;text-transform:none;letter-spacing:0}.ar-tag .ar-state:empty{display:none}
.ar-tag em{position:absolute;left:100%;bottom:3px;display:flex}
.ar-tag em svg{display:none;width:15px;height:15px;stroke-width:2.4;filter:drop-shadow(0 0 2px #07090a)}
.ar-tag .ar-hot{color:#ff5b3a}
.ar-tag.ar-hot .ar-hot,.ar-tag.ar-dazed .ar-dazed{display:block}
.ar-tag.ar-watched span{color:#f0a63c}

.ar-title{display:flex;align-items:center;gap:9px;min-width:0}
.ar-title strong{font:italic 700 19px/1.1 var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ar-title .ar-mark{font-size:25px;color:var(--side,var(--accent))}

.ar-feed{position:absolute;right:max(26px,env(safe-area-inset-right));top:calc(var(--top) + 40px);display:flex;flex-direction:column;align-items:flex-end;gap:3px;max-width:min(360px,46vw);font:500 17px/1.25 "Barlow Condensed",Arial Narrow,sans-serif;text-shadow:0 0 2px #07090a,0 1px 4px #07090a}
[data-mode=duel] .ar-feed{display:none}
/* Beside the figure of the enemy in sight. A finger needs the place of the standings for the own one. */
.ar-playing .ar-feed{right:calc(max(26px,env(safe-area-inset-right)) + min(170px,20vw))}
.ar-playing.ar-touch .ar-table{display:none}
.ar-line{display:flex;align-items:center;flex-wrap:wrap;color:#ece8ddb3;transition:opacity .16s}
.ar-line b{color:#ece8dd;font-weight:600}
.ar-line b[data-tone=a]{color:#f0a63c}.ar-line b[data-tone=b]{color:#ff5b3a}
.ar-line svg{width:15px;height:15px;margin-right:7px}
.ar-line.ar-gone{opacity:0}
.ar-by{display:inline-block;width:14px;height:1px;margin:0 8px;background:#ff5b3a}

.ar-stage{position:absolute;left:0;right:0;top:25%;display:flex;justify-content:center;z-index:1}
.ar-call{display:flex;flex-direction:column;align-items:center;gap:6px;width:100%;text-align:center;transition:opacity .16s;text-shadow:0 0 3px #07090a80,0 2px 16px #07090aa6}
#arenaHud .ar-call .ar-heading{font:600 min(var(--size,96px),calc(92vw/(var(--n,6)*.5)))/.86 "Barlow Condensed",Arial Narrow,sans-serif;letter-spacing:0;animation:arIn .16s ease-out}
.ar-call>span{display:flex;align-items:center;font:500 22px/1.2 "Barlow Condensed",Arial Narrow,sans-serif;color:#ece8dd;white-space:pre}
.ar-call>span:empty{display:none}
.ar-call>span b{font-weight:600;color:inherit}
.ar-call>span b[data-tone=a]{color:#f0a63c}.ar-call>span b[data-tone=b]{color:#ff5b3a}
.ar-call.ar-gone{opacity:0}
.ar-call[data-kind=count]{--size:150px}
.ar-call[data-kind=alarm] .ar-heading{color:#ff5b3a}
.ar-call[data-kind=down]{--size:64px}
@keyframes arIn{0%{opacity:0;transform:translateY(8px)}}
.ar-paused{position:absolute;inset:0;width:auto;max-width:none;height:auto;max-height:none;margin:0;padding:0;border:0;outline:0;box-shadow:none;color:inherit;background:#07090aa6;flex-direction:column;align-items:center;justify-content:center;gap:22px;z-index:1}
.ar-paused[open]{display:flex}
.ar-resting .ar-stage{display:none}
.ar-paused .ar-heading{font:600 96px/.86 "Barlow Condensed",Arial Narrow,sans-serif;letter-spacing:0}
#arenaHud .ar-way{justify-content:space-between;width:260px;height:44px;padding:0;font:500 20px/1 "Barlow Condensed",Arial Narrow,sans-serif;color:#ece8dd;clip-path:none}
#arenaHud .ar-way:not(:last-child){border-bottom:1px solid #ece8dd3d}
#arenaHud:not(.ar-playing) .ar-view{display:none}
#arenaHud .ar-paused .ar-go{width:260px;height:46px;padding:0 24px;font:600 20px/1 "Barlow Condensed",Arial Narrow,sans-serif;color:#07090a;background:#f0a63c;clip-path:none}

.ar-go{height:44px;padding:0 26px 0 20px;font:700 15px var(--text);background:#f46345;color:#101820;clip-path:${cut(11)}}
.ar-go:disabled{background:#3a464f;color:#8e9aa1;cursor:default}
.ar-plain{height:44px;padding:0 16px;background:#33434d;clip-path:${cut(11)}}
.ar-card{width:auto;max-width:none;max-height:none;margin:auto;outline:0;padding:1px;border:0;color:var(--ink);background:linear-gradient(134deg,#acb7bdb0,#51616e 40%,#778893b0);clip-path:${cut(22)};pointer-events:auto;overflow:hidden;font:500 13px/1.3 var(--text)}
.ar-card::backdrop{background:#050b14a8;backdrop-filter:blur(5px)}
.ar-sheet{display:flex;flex-direction:column;max-height:inherit;background:linear-gradient(135deg,#1b2730,#10171e 85%);clip-path:${cut(21.6)}}
.ar-head{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:20px 20px 0 30px;font-size:28px}
.ar-close svg{width:21px;height:21px}
.ar-foot{display:flex;align-items:center;flex-wrap:wrap;gap:12px}
.ar-choice{display:flex;align-items:center;gap:2px;min-width:0;padding:3px;background:#0a1117c7;clip-path:${cut(9)}}
.ar-label{color:var(--muted)}
.ar-choice+.ar-label{margin-left:12px}
.ar-choice label{position:relative;cursor:pointer}
.ar-choice input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer}
.ar-choice span{display:flex;align-items:center;justify-content:center;height:34px;padding:0 15px;font-weight:600;white-space:nowrap;transition:background-color .12s,color .12s}
.ar-choice input:checked+span{background:var(--ink);color:#17202a;clip-path:${cut(6)}}
.ar-choice input:focus-visible+span{outline:2px solid var(--accent);outline-offset:-3px}

.ar-setup{width:min(1180px,calc(100vw - 40px));height:min(810px,calc(100dvh - 40px))}
.ar-setup .ar-sheet{height:100%}
.ar-tools{display:flex;align-items:center;gap:16px;padding:16px 30px 14px;min-height:74px}
.ar-about{flex:1;color:#c3d0d6;font-size:14px}
.ar-pool,.ar-pair{display:flex;align-items:center;gap:4px}
.ar-count{font:italic 700 17px/1 var(--text);font-variant-numeric:tabular-nums;margin-right:8px;white-space:nowrap}
.ar-link{height:34px;padding:0 11px;white-space:nowrap;color:#cfdade}
.ar-link svg{width:17px;height:17px}
.ar-setup[data-mode=duel] .ar-pool,.ar-setup:not([data-mode=duel]) .ar-pair,.ar-setup:not([data-mode=teams]) .ar-link:has(svg){display:none}
.ar-pair em{padding:0 6px;color:var(--muted);font-style:normal}
#arenaHud .ar-corner{justify-content:flex-start;width:176px;height:42px;padding:0 12px;background:#0a1117c7;border-left:3px solid var(--side);overflow:hidden;white-space:nowrap}
.ar-corner .ar-mark{color:var(--side)}
#arenaHud .ar-corner[aria-pressed=true]{color:var(--ink);background:#2c3a45;box-shadow:inset 0 0 0 1px var(--side)}
.ar-list{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:minmax(max-content,1fr);gap:8px;padding:2px 30px 14px;scrollbar-width:thin;scrollbar-color:#5b6b76 transparent}
.ar-mech{position:relative;display:grid}
.ar-mech:not([data-side=a],[data-side=b]){--side:var(--ice)}
#arenaHud .ar-pick{display:grid;grid-template:auto 1fr auto/112px minmax(0,1fr);align-items:stretch;gap:3px 10px;width:100%;height:100%;min-width:0;padding:9px 10px 10px 0;text-align:left;background:#0b1218b8;border:1px solid #c7d6dc26;clip-path:${cut(11)};transform:none;touch-action:auto;opacity:.62;transition:opacity .15s,background-color .15s}
#arenaHud .ar-chosen .ar-pick{opacity:1;background:#22303ab8;border-color:color-mix(in srgb,var(--side) 60%,transparent)}
.ar-art{grid-row:1/-1;position:relative;margin:-9px 0 -10px;background:radial-gradient(ellipse 58% 8% at 50% 96%,#04080ce6,transparent),radial-gradient(ellipse 62% 58% at 48% 55%,#5d7484b8,transparent)}
.ar-art img{position:absolute;left:-11%;bottom:3%;width:114%;height:95%;object-fit:contain;object-position:50% 100%;transform-origin:50% 100%;filter:brightness(1.25)}
.ar-sheet img[src=""]{visibility:hidden}
.ar-pick .ar-title{padding-right:36px;min-height:25px;gap:7px}
.ar-pick .ar-title strong{font-size:15px}
.ar-pick .ar-title .ar-mark{position:absolute;left:11px;top:9px;font-size:20px;color:var(--accent)}
.ar-setup:not([data-mode=brawl]) .ar-pick .ar-mark{color:var(--muted)}
.ar-setup:not([data-mode=brawl]) .ar-chosen .ar-pick .ar-mark{color:var(--side)}
.ar-blurb{font:400 12px/1.35 var(--text);color:#bccad1;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:5;overflow:hidden;align-self:start}
.ar-meters{display:grid;gap:3px}
.ar-meter{display:grid;grid-template-columns:58px 1fr;align-items:center;gap:7px}
.ar-meter small{font-size:11px;line-height:1.15;color:var(--muted)}
.ar-meter .ar-bar{height:5px;transform:skewX(-18deg);--fill:#dfe6e6;mask:repeating-linear-gradient(90deg,#000 0 6px,transparent 6px 8px)}
.ar-badge{position:absolute;right:9px;top:8px;display:flex;align-items:center;gap:4px;pointer-events:none;color:var(--ice);font:700 11px/1 var(--text)}
.ar-badge svg{width:18px;height:18px;stroke-width:2.4}
.ar-badge b{display:grid;place-items:center;width:22px;height:20px;color:#101820;background:var(--side);font:italic 700 14px/1 var(--text)}
.ar-mech>.ar-you{position:absolute;left:10px;bottom:10px;pointer-events:none}
#arenaHud .ar-flip{display:none;position:absolute;right:6px;top:6px;min-width:38px;height:28px;padding:0;color:#101820;background:var(--side);font:italic 700 15px/1 var(--text);clip-path:${cut(6)}}
#arenaHud [data-mode=teams] .ar-chosen .ar-flip{display:flex}
.ar-setup .ar-foot{padding:14px 30px 20px;border-top:1px solid var(--line)}
.ar-ride{position:relative;display:flex;align-items:center;gap:8px;height:40px;padding:0 10px;background:#0a1117c7;clip-path:${cut(9)}}
.ar-ride span{min-width:76px;font-weight:600;white-space:nowrap}
.ar-ride select{position:absolute;inset:0;width:100%;height:100%;opacity:0}
.ar-ride select option{background:#15202a;color:#f3f3ea}
.ar-ride svg:last-of-type{width:14px}
.ar-ride:focus-within{outline:2px solid var(--accent);outline-offset:-3px}
.ar-note{flex:1;text-align:right;color:var(--ochre)}
.ar-setup .ar-go{margin-left:auto}
#arenaHud .ar-keys{order:9;width:100%;display:flex;flex-wrap:wrap;gap:6px 20px;font-size:13px;line-height:1.5;color:#c3d0d6}
.ar-keys kbd{margin-right:3px;border:1px solid #becdd543}

.ar-result{width:min(720px,calc(100vw - 24px));max-height:calc(100dvh - 32px)}
.ar-result::backdrop{background:#050b1470;backdrop-filter:none}
.ar-winner{display:flex;align-items:center;gap:18px;min-width:0;--side:var(--accent)}
.ar-winner .ar-mark{font-size:62px;color:var(--side)}
.ar-winner img{width:112px;height:128px;margin:-8px 0 -14px -10px;object-fit:contain;object-position:50% 100%;filter:brightness(1.25)}
.ar-winner .ar-heading{font-size:min(40px,8.4vw);padding:2px 0 4px;white-space:normal}
.ar-winner p{font:500 15px/1.3 var(--text);color:#c3d0d6}
.ar-scroll{min-height:0;overflow:auto;margin:14px 30px 0;scrollbar-width:thin;scrollbar-color:#5b6b76 transparent}
.ar-result table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
.ar-result th,.ar-result td{height:29px;padding:0 10px;text-align:right;font-weight:500;white-space:nowrap;border-top:1px solid #c7d6dc21}
.ar-result thead th{height:26px;border:0;font-size:12px;color:var(--muted);position:sticky;top:0;background:#17222a;z-index:1}
.ar-result abbr{text-decoration:none}
.ar-result :is(th,td):first-child{width:34px;color:var(--muted);text-align:center;padding:0}
#arenaHud .ar-result .ar-who{text-align:left;font-weight:600}
.ar-result .ar-who .ar-mark{display:inline-block;width:38px;font-size:16px;color:var(--side,var(--muted))}
.ar-result .ar-you{margin-left:8px;display:inline-block}
.ar-dealt{position:relative;width:26%}
.ar-dealt i{position:absolute;left:10px;right:62px;top:9px;bottom:9px;background:#5e707c80;transform-origin:left}
.ar-dealt span{position:relative}
.ar-won>*{background:#f5f3eb14}
.ar-won .ar-who{color:#fff}
.ar-result .ar-foot{padding:16px 30px 22px}

@media(max-height:820px){
 .ar-setup{height:calc(100dvh - 20px)}
 .ar-blurb{-webkit-line-clamp:4}
 .ar-head{padding-top:14px}
 .ar-tools{min-height:62px;padding-top:8px;padding-bottom:10px}
 #arenaHud .ar-pick{padding-top:7px;padding-bottom:7px;row-gap:1px}
 .ar-art{margin:-7px 0}
 .ar-meters{gap:1px}
 .ar-setup .ar-foot{padding-top:12px;padding-bottom:16px}
}
@media(max-width:1180px){
 .ar-list{grid-template-columns:repeat(3,minmax(0,1fr))}
 #arenaHud .ar-pick{grid-template-columns:94px minmax(0,1fr)}
}
@media(max-width:860px){
 .ar-table{width:206px}
 .ar-setup{width:calc(100vw - 24px);height:min(1000px,calc(100dvh - 24px))}
 .ar-tools,.ar-list,.ar-setup .ar-foot{padding-left:20px;padding-right:20px}
 .ar-head{padding-left:22px;padding-right:12px}
 .ar-setup .ar-foot{gap:10px}
 .ar-label{display:none}
 .ar-choice+.ar-label{margin:0}
}
@media(max-width:700px){
 #arenaHud{--pitch:26px;--foot:max(17px,env(safe-area-inset-bottom))}
 .ar-table,.ar-feed{top:calc(max(13px,env(safe-area-inset-top)) + 58px)}
 #arenaHud .ar-reopen{top:calc(max(13px,env(safe-area-inset-top)) + 100px)}
 .ar-table{width:136px}
 #arenaHud .ar-row{grid-template-columns:26px minmax(0,1fr) auto;gap:4px;font-size:15px}
 #arenaHud .ar-row.ar-dead{display:none}
 .ar-feed{max-width:calc(100vw - 2*var(--edge) - 146px)}
 .ar-title strong{font-size:16px}
 .ar-title .ar-mark{font-size:20px}
 .ar-stage{top:max(36%,calc(var(--rows)*var(--pitch) + 88px))}
 .ar-call[data-kind=count]{--size:104px}
 .ar-call[data-kind=down]{--size:46px}
 .ar-setup{width:100vw;height:100dvh;clip-path:none;padding:0}
 .ar-setup .ar-sheet{clip-path:none}
 .ar-setup::backdrop{backdrop-filter:none}
 .ar-head{padding:14px 10px 0 16px;font-size:22px}
 .ar-tools{flex-wrap:wrap;gap:10px;padding:10px 16px;min-height:0}
 .ar-tools .ar-choice,.ar-foot .ar-choice{flex:1}
 .ar-choice label{flex:1}
 .ar-choice span{padding:0 8px}
 .ar-about{order:3;flex:1 1 100%;font-size:13px}
 .ar-pool,.ar-pair{order:4;width:100%}
 .ar-pool .ar-link:last-child{margin-left:auto}
 .ar-pair .ar-corner{flex:1;width:0}
 .ar-list{grid-template-columns:minmax(0,1fr);grid-auto-rows:auto;padding:2px 16px 12px;gap:6px}
 .ar-pick .ar-title .ar-mark{position:static;font-size:18px}
 #arenaHud .ar-pick{grid-template:auto auto auto/90px minmax(0,1fr);gap:3px 10px;padding:8px 10px 9px 0}
 .ar-art{margin:-8px 0 -9px}
 .ar-blurb{-webkit-line-clamp:2}
 .ar-meters{grid-template-columns:repeat(3,1fr);gap:9px;margin-top:3px}
 .ar-meter{grid-template-columns:1fr;gap:2px}
 .ar-setup .ar-foot{padding:11px 16px max(14px,env(safe-area-inset-bottom));gap:8px 10px}
 .ar-setup .ar-choice{flex:1 1 100%}
 .ar-ride{flex:1}
 .ar-ride span{flex:1}
 #arenaHud .ar-keys{display:none}
 .ar-note{flex:1 1 100%;text-align:left}
 .ar-note:empty{display:none}
 .ar-setup .ar-go{flex:1}
 .ar-winner{gap:12px}
 .ar-winner .ar-heading{font-size:min(40px,6.4vw)}
 .ar-winner img{width:76px;height:92px;margin:-4px 0 -8px -8px}
 .ar-winner img+.ar-mark{display:none}
 .ar-winner .ar-mark{font-size:42px}
 .ar-winner p{font-size:13px}
 .ar-scroll{margin:10px 12px 0}
 .ar-result th,.ar-result td{padding:0 5px;font-size:12px}
 .ar-result :is(th,td):first-child{width:22px}
 .ar-result .ar-who .ar-mark{width:27px;font-size:14px}
 .ar-dealt{width:auto}
 .ar-dealt i{display:none}
 .ar-result .ar-foot{padding:14px 16px 18px;gap:8px}
 .ar-result .ar-foot button{flex:1 1 40%;padding:0 10px}
}
@media(max-height:560px){
 #arenaHud{--pitch:24px;--top:9px;--foot:9px}
 .ar-table,.ar-feed{top:66px}
 #arenaHud .ar-stage{top:20%}
 .ar-call[data-kind]{--size:64px}
 .ar-paused{gap:10px}
 .ar-paused .ar-heading{font-size:54px}
 .ar-setup{width:100vw;height:100dvh}
 .ar-tools{min-height:0;padding-top:4px;padding-bottom:8px}
 .ar-setup .ar-foot{padding-top:7px;padding-bottom:9px}
 #arenaHud .ar-keys,.ar-winner img{display:none}
 .ar-result .ar-head{padding-top:9px}
 .ar-winner .ar-mark{font-size:34px}
 .ar-winner .ar-heading{font-size:24px}
 .ar-winner p{font-size:13px}
 .ar-scroll{margin-top:4px}
 .ar-result .ar-foot{padding-top:9px;padding-bottom:12px}
}

@media(hover:hover){
 #arenaHud .ar-go:not(:disabled):hover{color:#101820;background:#ff8a62}
 #arenaHud .ar-way:hover{color:#f0a63c;background:none}
 #arenaHud .ar-pick:hover{opacity:1;color:var(--ink);background:#2c3c48c9}
 #arenaHud .ar-flip:hover{color:#101820;background:#fff}
}
`
