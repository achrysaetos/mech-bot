// The look of the arena interface: the folded corners, split rails and numerals of src/hud.css.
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
.ar-shade{position:absolute;inset:0;background:linear-gradient(180deg,#091421a8,transparent 20%,transparent 76%,#060d1699),radial-gradient(ellipse 78% 83% at center,transparent 52%,#00102452)}
.ar-heading{font:${HEADING};text-transform:uppercase;letter-spacing:.02em;white-space:nowrap}
.ar-mark{font:italic 700 19px/1 var(--text);letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.ar-you{font:600 10px/1 var(--digits);text-transform:uppercase;color:#101820;background:var(--accent);padding:3px 5px 2px;transform:skewX(-12deg)}
[data-side=a],[data-tone=a]{--side:var(--ice)}
[data-side=b],[data-tone=b]{--side:var(--accent)}
.ar-bar{display:block;position:relative;height:5px;background:var(--dim);overflow:hidden}
.ar-bar b{position:absolute;inset:0;transform-origin:left;background:var(--fill,var(--ice))}
.ar-bar[data-tone=a],.ar-bar[data-tone=b]{--fill:var(--side)}
.ar-bar[data-tone=fair]{--fill:var(--ochre)}
.ar-bar[data-tone=poor],.ar-bar[data-tone=over]{--fill:var(--red)}
.ar-bar[data-tone=warm]{--fill:var(--ochre)}
.ar-bar[data-tone=load]{--fill:#dfe6e6}

.ar-logo{position:absolute;left:max(var(--edge),env(safe-area-inset-left));top:var(--top);height:51px;display:flex;align-items:center;gap:13px;font:italic 900 clamp(21px,1.8vw,32px)/1 Arial,sans-serif;text-transform:uppercase;letter-spacing:.035em;filter:drop-shadow(0 2px 7px #08101980);z-index:2}
.ar-logo svg{width:48px;height:40px;stroke:none;fill:currentColor}
.ar-logo span{transform:scaleX(1.08);transform-origin:left}
.ar-rack{position:absolute;right:max(var(--edge),env(safe-area-inset-right));top:var(--top);display:flex;align-items:center;gap:2px;padding:5px;background:var(--plate);border:1px solid var(--line);clip-path:${cut(13)};z-index:3}
.ar-new{padding:0 12px 0 10px}
[data-mode=duel] :is(.ar-new,.ar-leave) span{display:none}
.ar-sep{height:18px;width:1px;margin:0 5px;background:var(--line)}
.ar-toggle svg:nth-child(2),.ar-halted .ar-toggle svg:first-child{display:none}
.ar-halted .ar-toggle svg:nth-child(2){display:block}
.ar-halted .ar-toggle{color:var(--accent)}
.ar-leave{background:#e7e6db;color:#17202a;clip-path:${cut(10)};padding:0 16px}
.ar-restore{position:absolute;right:var(--edge);top:var(--top);background:var(--plate);opacity:.6}

.ar-top{position:absolute;left:50%;top:0;transform:translateX(-50%);display:flex;align-items:flex-start;justify-content:center;z-index:2}
.ar-clock{position:relative;display:flex;align-items:center;justify-content:center;gap:12px;min-width:196px;height:calc(var(--top) + 55px);padding:calc(var(--top) - 12px) 34px 6px;text-align:center;background:linear-gradient(180deg,#0b1218f2,#141d25e8);clip-path:polygon(0 0,100% 0,calc(100% - 24px) 100%,24px 100%)}
.ar-clock:after{content:"";position:absolute;left:26px;right:26px;bottom:0;height:2px;background:linear-gradient(90deg,transparent,#c7d6dc80 20% 80%,transparent)}
.ar-time{display:block;font:italic 700 36px/1 var(--text);letter-spacing:-.03em;font-variant-numeric:tabular-nums}
.ar-left{display:block;min-height:16px;margin-top:2px;color:#d3dce1;font-variant-numeric:tabular-nums;white-space:nowrap}
.ar-final .ar-time{color:var(--ochre)}
.ar-late .ar-time{font:${HEADING};font-size:22px;letter-spacing:.03em;line-height:32px;color:var(--red);text-transform:uppercase}
.ar-late .ar-clock:after{background:linear-gradient(90deg,transparent,var(--red) 20% 80%,transparent)}
.ar-hoop{display:none;position:relative;width:38px;height:38px;flex-shrink:0;border:1px solid #ffffff52;border-radius:50%;background:#ff684b45}
.ar-hoop b{position:absolute;inset:0;border-radius:50%;background:#121b22;box-shadow:0 0 0 2px var(--red)}
.ar-late .ar-hoop{display:block}
#arenaHud .ar-reopen{display:none;position:absolute;left:50%;top:calc(var(--top) + 66px);transform:translateX(-50%);height:36px;padding:0 18px;background:var(--plate);border:1px solid var(--line);clip-path:${cut(9)};z-index:2}
#arenaHud.ar-over .ar-reopen{display:flex}

.ar-table{position:absolute;left:max(var(--edge),env(safe-area-inset-left));top:calc(var(--top) + 66px);width:238px;height:calc(var(--rows)*var(--pitch));z-index:2}
#arenaHud .ar-row,.ar-side{position:absolute;left:0;top:0;width:100%;transform:translateY(calc(var(--i,0)*var(--pitch)));transition:transform .5s cubic-bezier(.3,.8,.2,1),opacity .3s,background-color .12s}
#arenaHud .ar-row{display:grid;grid-template-columns:39px minmax(0,1fr) auto auto;align-items:center;gap:6px;height:calc(var(--pitch) - 3px);padding:0 11px 6px 0;text-align:left;font:600 13px/1 var(--text);background-image:linear-gradient(90deg,#111920f5 60%,#111920c4);clip-path:${cut(7)}}
.ar-row .ar-mark{justify-self:end;font-size:17px;padding-right:3px}
.ar-row .ar-bar{position:absolute;left:45px;right:11px;bottom:4px;height:3px}
.ar-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;line-height:1.3}
.ar-kos{font:italic 700 14px/1 var(--text);font-variant-numeric:tabular-nums}
.ar-kos:not(:empty):before{content:"";display:inline-block;width:6px;height:6px;margin:0 6px 2px 0;background:var(--red);transform:rotate(45deg)}
#arenaHud .ar-row[aria-pressed=true]{z-index:1;color:#17202a;background-image:linear-gradient(90deg,#f5f3eb,#e7e6dbf2)}
.ar-row[aria-pressed=true] .ar-bar{background:#17202a;outline:1px solid #17202a}
#arenaHud .ar-row.ar-dead{opacity:.5}
.ar-row.ar-dead .ar-name{text-decoration:line-through}
.ar-row.ar-dead .ar-bar{display:none}
.ar-row:before{content:"";position:absolute;left:0;top:7px;bottom:0;width:4px;background:var(--side,var(--paint))}
.ar-side{display:flex;align-items:center;justify-content:space-between;height:calc(var(--pitch)*.85);padding:0 11px 3px 4px;color:var(--side);font-weight:700;background:linear-gradient(90deg,#0d151be0,#0d151b66)}
.ar-side span:last-child{color:#d3dce1;font-weight:500}

[data-mode=duel] .ar-table,#arenaHud:not([data-mode=duel]) .ar-corner-bar{display:none}
#arenaHud .ar-corner-bar{flex-direction:column;align-items:stretch;gap:5px;width:clamp(200px,50vw - var(--edge) - 373px,480px);height:auto;margin-top:calc(var(--top) - 7px);padding:4px 10px 6px;transform:none}
.ar-corner-bar .ar-who{display:flex;align-items:baseline;gap:9px;font:italic 700 18px/1.15 var(--text);text-shadow:0 2px 6px #07111b;min-width:0}
.ar-who strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ar-corner-bar .ar-mark{font-size:25px;color:var(--side)}
.ar-corner-bar:last-child .ar-who{flex-direction:row-reverse}
.ar-lane{position:relative;height:17px;transform:skewX(-16deg);background:#0c141bd9;border:1px solid #c7d6dc66}
.ar-corner-bar:last-child .ar-lane,.ar-corner-bar:last-child .ar-heat{transform:skewX(16deg)}
.ar-lane .ar-bar{position:absolute;inset:2px;height:auto;background:none}
.ar-lane .ar-life b{background:linear-gradient(180deg,#ffffff5e,transparent 45%,#00000030),var(--fill)}
.ar-ghost{--fill:#f5f3ebc9}
.ar-ghost b{transition:transform .5s .4s}
.ar-corner-bar:first-child .ar-bar b{transform-origin:right}
.ar-corner-bar>.ar-heat{height:4px;width:46%;transform:skewX(-16deg);align-self:flex-end}
.ar-corner-bar:last-child>.ar-heat{align-self:flex-start}
.ar-corner-bar.ar-dead{opacity:.55}
#arenaHud .ar-corner-bar[aria-pressed=true] .ar-lane{border-color:var(--ink)}

.ar-tags{position:absolute;inset:0;contain:strict}
.ar-tag{position:absolute;left:0;top:0;width:0;height:0;will-change:transform;opacity:0;transition:opacity .18s}
.ar-tag>div{position:absolute;left:0;bottom:0;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:3px;min-width:58px;padding:0 2px;font:600 13px/1.1 var(--text);white-space:nowrap;text-shadow:0 0 3px #04090e,0 1px 3px #04090e,0 0 9px #04090e}
.ar-tag .ar-bar{width:58px;height:5px;background:#0a1118c9;outline:1px solid #0a1118c9}
.ar-tag>div:after{content:"";width:8px;height:4px;margin-top:-2px;background:#f5f3ebd9;clip-path:polygon(0 0,100% 0,50% 100%)}
.ar-tag em{position:absolute;left:100%;bottom:3px;display:flex}
.ar-tag em svg{display:none;width:15px;height:15px;stroke-width:2.4;filter:drop-shadow(0 0 2px #04090e)}
.ar-tag .ar-hot{color:var(--accent)}
.ar-tag .ar-dazed{color:#ffe08a}
.ar-tag.ar-hot .ar-hot,.ar-tag.ar-dazed .ar-dazed{display:block}
.ar-tag[data-side] span{color:color-mix(in srgb,var(--side) 45%,#fff)}
.ar-tag.ar-watched span{color:#14202a;background:#f0eee4;padding:2px 6px 1px;text-shadow:none}

.ar-lock>*{will-change:transform}
.ar-edge{position:absolute;left:0;top:0;width:0;height:0}
.ar-edge:before{content:"";position:absolute;left:0;top:0;width:20px;height:20px;border:solid var(--red);border-width:3px 0 0 3px;filter:drop-shadow(0 0 2px #0a1118)}
.ar-arrow{position:absolute;left:-12px;top:-12px;width:24px;height:24px;background:var(--red);clip-path:polygon(20% 0,100% 50%,20% 100%,45% 50%);display:none}
.ar-lock.ar-away .ar-arrow{display:block}
.ar-lock.ar-away .ar-edge{display:none}
.ar-sight{position:absolute;left:0;top:0;width:0;height:0;display:flex;justify-content:center;align-items:flex-end;gap:8px;white-space:nowrap;text-shadow:0 0 3px #04090e,0 1px 4px #04090e}
.ar-sight strong{font:italic 700 16px/1 var(--text);padding-bottom:9px}
.ar-sight span{font:600 14px/1 var(--text);color:#ffd9ce;padding-bottom:10px;font-variant-numeric:tabular-nums}
.ar-sight .ar-bar{position:absolute;bottom:0;left:-55px;width:110px;height:5px;background:#0a1118d9;outline:1px solid #0a1118d9}

.ar-detail{position:absolute;left:50%;bottom:var(--foot);transform:translateX(-50%);display:flex;align-items:center;gap:20px;padding:11px 20px 11px 14px;background:linear-gradient(135deg,#19242cf2,#0f151ce8 90%);border:1px solid #7d8e998c;clip-path:${cut(17)};z-index:2}
.ar-body{width:96px;height:100px;display:flex}
.ar-figure{width:100%;height:100%;overflow:visible}
.ar-body path{fill:var(--ice);stroke:#0e161d;stroke-width:1.4px;vector-effect:non-scaling-stroke;transition:fill .25s}
.ar-body path[data-level=fair]{fill:var(--ochre)}
.ar-body path[data-level=poor]{fill:var(--red)}
.ar-body path[data-level=away]{fill:#9ee8e226;stroke:var(--ice)}
.ar-body path[data-level=lost]{fill:#26333d;stroke:#4c5c68;stroke-dasharray:2 3}
.ar-body path[data-hit="1"]{animation:arHit .34s}
.ar-body path[data-hit="2"]{animation:arHitAgain .34s}
/* Whoever plays looks at the mech behind the panel, so it is smaller then. */
.ar-playing .ar-detail{gap:14px;padding:8px 16px 8px 12px}
.ar-playing .ar-body{width:76px;height:80px}
.ar-playing .ar-facts{gap:7px;width:222px}
@keyframes arHit{0%{fill:#fff}}
@keyframes arHitAgain{0%{fill:#fff}}
.ar-facts{display:flex;flex-direction:column;gap:9px;width:236px}
.ar-title{display:flex;align-items:center;gap:9px;min-width:0}
.ar-title strong{font:italic 700 19px/1.1 var(--text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ar-title .ar-mark{font-size:25px;color:var(--side,var(--accent))}
.ar-gauge{display:grid;grid-template-columns:34px 1fr 78px;align-items:center;gap:8px;height:16px}
.ar-gauge small{font-size:12px;color:var(--muted)}
.ar-gauge .ar-bar{height:8px;transform:skewX(-18deg);mask:repeating-linear-gradient(90deg,#000 0 7px,transparent 7px 9px)}
.ar-num{font:italic 700 16px/1 var(--text);font-variant-numeric:tabular-nums}
.ar-state{font-weight:700;color:var(--ochre);white-space:nowrap}
.ar-hot .ar-state{color:var(--red);animation:arBlink .5s steps(2) infinite}
.ar-dead .ar-state{color:var(--red)}
@keyframes arBlink{50%{opacity:.35}}
.ar-guns{display:flex;flex-direction:column;justify-content:center;gap:10px;width:236px;min-height:96px;padding-left:20px;border-left:1px solid var(--line)}
.ar-gun{display:grid;grid-template-columns:minmax(0,1fr) 70px;align-items:center;gap:10px;line-height:1.2}
.ar-gun span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ar-gun .ar-bar{height:6px;transform:skewX(-18deg)}
.ar-gun.ar-gone{color:#8b979e}
.ar-gun.ar-gone span{text-decoration:line-through}
.ar-gun.ar-gone .ar-bar{height:15px;background:none;transform:none;overflow:visible}
.ar-gun.ar-gone .ar-bar:after{content:"Destroyed";color:var(--red);font:600 12px/15px var(--text)}
.ar-hot .ar-gun:not(.ar-gone) .ar-bar{opacity:.4}

.ar-feed{position:absolute;right:max(var(--edge),env(safe-area-inset-right));top:calc(var(--top) + 66px);display:flex;flex-direction:column;align-items:flex-end;gap:4px;max-width:min(360px,46vw)}
.ar-line{display:flex;align-items:center;flex-wrap:wrap;padding:5px 11px 5px 13px;font-size:13px;color:#d6dfe3;background:linear-gradient(270deg,#111920f0,#111920cc);border-right:2px solid var(--red);animation:arSlide .28s cubic-bezier(.2,.8,.2,1);transition:opacity .3s,transform .3s;white-space:pre-wrap}
.ar-line b{color:var(--side,var(--ink));font-weight:700}
.ar-line svg{width:15px;height:15px;margin-right:7px;color:var(--accent)}
.ar-line.ar-gone{opacity:0;transform:translateX(14px)}
.ar-line[data-kind=lost]{border-color:var(--ochre);color:#ffdc9e}
.ar-line[data-kind=broke]{border-color:var(--ice)}
@keyframes arSlide{0%{opacity:0;transform:translateX(26px)}}
.ar-by{display:inline-block;width:7px;height:10px;margin:0 9px;background:var(--red);clip-path:polygon(0 0,100% 50%,0 100%);vertical-align:-1px}

.ar-stage{position:absolute;left:0;right:0;top:27%;display:flex;justify-content:center;z-index:1}
.ar-call{position:relative;display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;padding:16px 0 15px;font-size:min(var(--size,78px),calc(82vw/(var(--n,6)*.86)));text-align:center;transition:opacity .22s,transform .22s}
#arenaHud .ar-call .ar-heading{font-size:min(var(--size,78px),calc(82vw/(var(--n,6)*.86)));letter-spacing:.01em;text-shadow:0 3px 18px #050b12b0;animation:arStamp .26s cubic-bezier(.2,.9,.3,1)}
.ar-call:before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent 8%,#0b1219b5 32% 68%,transparent 92%);z-index:-1;animation:arBand .22s ease-out}
.ar-call>span{display:flex;align-items:center;font:600 18px/1.2 var(--text);color:#dfe6e8;white-space:pre}
.ar-call>span:empty{display:none}
.ar-call>span b{font-weight:700;color:var(--side,var(--ink))}
.ar-call.ar-gone{opacity:0;transform:scale(1.04)}
.ar-call[data-kind=count]{--size:132px}
.ar-call[data-kind=count]:before{opacity:.75}
.ar-call[data-kind=fight]{--size:120px}
.ar-call[data-kind=fight] .ar-heading,.ar-call[data-kind=alarm] .ar-heading{color:var(--red)}
.ar-call[data-kind=down]{--size:54px;padding:12px 0;margin-top:-9vh}
@keyframes arStamp{0%{opacity:0;transform:scale(1.5)}}
@keyframes arBand{0%{transform:scaleX(.3);opacity:0}}
.ar-paused{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:18px;font-size:min(72px,13vw);background:#0a121a80;z-index:1}
.ar-resting .ar-paused{display:flex}
.ar-resting .ar-stage{display:none}
.ar-paused .ar-heading{text-shadow:0 3px 18px #050b12b0}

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
 .ar-new span,.ar-leave span{display:none}
 .ar-new{padding:0 10px}
 .ar-list{grid-template-columns:repeat(3,minmax(0,1fr))}
 #arenaHud .ar-pick{grid-template-columns:94px minmax(0,1fr)}
 [data-mode=duel] .ar-top{display:grid;grid-template:auto auto/1fr 1fr;justify-items:center;gap:8px 18px;width:min(900px,calc(100vw - 2*var(--edge)))}
 [data-mode=duel] .ar-clock{grid-area:1/1/2/3}
 #arenaHud .ar-corner-bar{grid-row:2;width:100%;margin-top:0;padding:4px 6px}
 [data-mode=duel] .ar-feed,#arenaHud[data-mode=duel] .ar-reopen{top:calc(var(--top) + 138px)}
 .ar-playing .ar-detail{bottom:calc(var(--foot) + 146px)}
}
@media(min-width:800px) and (max-width:1180px){
 .ar-playing .ar-detail{left:calc(var(--edge) + 146px);right:calc(var(--edge) + 316px);bottom:var(--foot);transform:none;max-width:340px;margin:0 auto;padding:8px 12px}
 .ar-playing .ar-facts{flex:1;min-width:0}
}
@media(max-width:799px) and (max-height:560px){
 .ar-playing .ar-detail{left:max(var(--edge),env(safe-area-inset-left));top:76px;bottom:auto;transform:none}
 #arenaHud[data-mode=duel].ar-playing .ar-detail{display:none}
}
@media(max-width:860px){
 .ar-table{width:206px}
 .ar-detail{gap:16px;padding-right:16px}
 .ar-facts{width:212px}
 .ar-guns{width:190px;padding-left:16px}
 .ar-setup{width:calc(100vw - 24px);height:min(1000px,calc(100dvh - 24px))}
 .ar-tools,.ar-list,.ar-setup .ar-foot{padding-left:20px;padding-right:20px}
 .ar-head{padding-left:22px;padding-right:12px}
 .ar-setup .ar-foot{gap:10px}
 .ar-label{display:none}
 .ar-choice+.ar-label{margin:0}
}
@media(max-width:700px){
 #arenaHud{--pitch:26px;--foot:max(17px,env(safe-area-inset-bottom))}
 .ar-logo{display:none}
 .ar-rack{padding:3px;gap:0}
 #arenaHud .ar-rack button{height:34px;min-width:36px;padding:0 9px}
 .ar-sep{margin:0 3px}
 .ar-top{left:max(var(--edge),env(safe-area-inset-left));transform:none}
 .ar-clock{height:auto;min-width:0;margin-top:max(13px,env(safe-area-inset-top));padding:4px 14px 5px 12px;gap:9px;text-align:left;clip-path:${cut(9)};background:var(--plate)}
 .ar-clock:after{display:none}
 .ar-rack{top:max(13px,env(safe-area-inset-top))}
 .ar-time{font-size:23px}
 .ar-late .ar-time{font-size:17px;line-height:23px}
 .ar-left{margin:0;min-height:0;font-size:12px}
 .ar-left:empty{display:none}
 .ar-hoop{width:30px;height:30px}
 .ar-table,.ar-feed{top:calc(max(13px,env(safe-area-inset-top)) + 58px)}
 #arenaHud .ar-reopen{top:calc(max(13px,env(safe-area-inset-top)) + 100px)}
 .ar-table{width:136px}
 #arenaHud .ar-row{grid-template-columns:27px minmax(0,1fr) auto;gap:4px;padding:0 7px 5px 0;font-size:12px}
 .ar-row .ar-mark{font-size:14px;padding-right:1px}
 .ar-row .ar-bar{left:31px;right:7px;bottom:3px}
 .ar-row .ar-you,#arenaHud .ar-row.ar-dead{display:none}
 .ar-kos{font-size:12px}
 .ar-kos:not(:empty):before{width:5px;height:5px;margin-right:4px}
 .ar-feed{max-width:calc(100vw - 2*var(--edge) - 146px)}
 .ar-line{font-size:12px;padding:4px 8px}
 .ar-by{margin:0 6px}
 [data-mode=duel] .ar-top{width:calc(100vw - 2*var(--edge));justify-items:start}
 [data-mode=duel] .ar-feed,#arenaHud[data-mode=duel] .ar-reopen{top:calc(max(13px,env(safe-area-inset-top)) + 122px);max-width:none}
 .ar-corner-bar .ar-who{font-size:15px;gap:6px}
 .ar-corner-bar .ar-mark{font-size:19px}
 .ar-lane{height:13px}
 .ar-detail{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;width:min(400px,calc(100vw - 2*var(--edge)));padding:9px 14px 11px 10px}
 .ar-body{width:70px;height:74px}
 .ar-facts{width:auto;gap:7px}
 .ar-title strong{font-size:16px}
 .ar-title .ar-mark{font-size:20px}
 .ar-guns{grid-column:1/-1;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:7px 14px;width:auto;min-height:0;padding:8px 0 0;border:0;border-top:1px solid var(--line);font-size:12px}
 .ar-guns:has(:nth-child(4)){grid:auto-flow/1fr 1fr}
 .ar-gun{grid-template-columns:minmax(0,1fr);gap:3px}
 .ar-gun .ar-bar{height:4px;transform:none}
 .ar-gun.ar-gone .ar-bar{display:none}
 .ar-playing .ar-detail{width:min(290px,calc(100vw - 2*var(--edge)));padding:7px 12px 8px 10px}
 .ar-playing .ar-body{width:58px;height:62px}
 .ar-playing .ar-facts{gap:4px}
 .ar-stage{top:max(36%,calc(var(--rows)*var(--pitch) + 88px))}
 .ar-call>span{font-size:15px}
 .ar-call[data-kind=count]{--size:104px}
 .ar-call[data-kind=down]{--size:38px;margin-top:0}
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
@media(max-width:400px){
 #arenaHud .ar-hoop{display:none}
}
@media(max-height:560px){
 #arenaHud{--pitch:24px;--top:9px;--foot:9px}
 .ar-table,.ar-feed{top:66px}
 .ar-playing .ar-table{display:none}
 .ar-logo{height:44px;font-size:18px}
 .ar-clock{height:58px;padding:2px 30px 4px}
 .ar-time{font-size:26px}
 .ar-body{width:62px;height:62px}
 #arenaHud:not(.ar-playing) .ar-detail{left:auto;right:max(var(--edge),env(safe-area-inset-right));transform:none}
 .ar-detail{padding-top:7px;padding-bottom:7px}
 .ar-playing .ar-body{width:58px;height:62px}
 .ar-facts{gap:4px}
 .ar-guns{min-height:0;gap:5px}
 #arenaHud .ar-stage{top:20%}
 .ar-call{--size:54px;padding:8px 0}
 .ar-call[data-kind]{--size:54px}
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
 #arenaHud .ar-leave:hover{color:#111b21;background:#ff986a}
 #arenaHud .ar-go:not(:disabled):hover{color:#101820;background:#ff8a62}
 #arenaHud .ar-row:hover{background-image:linear-gradient(90deg,#33424df5,#26333cc0);color:var(--ink)}
 #arenaHud .ar-row[aria-pressed=true]:hover{background-image:linear-gradient(90deg,#fff,#eeede2);color:#17202a}
 #arenaHud .ar-pick:hover{opacity:1;color:var(--ink);background:#2c3c48c9}
 #arenaHud .ar-flip:hover{color:#101820;background:#fff}
 #arenaHud .ar-corner-bar:hover{background:none;color:var(--ink)}
 #arenaHud .ar-corner-bar:hover .ar-lane{border-color:var(--ink)}
}
`
