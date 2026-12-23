// Times any pushed commit on a real Mac, from a blank page such as https://example.com/ in the browser of the Claude
// app, with the pane at 1920 x 950. In its console:
//   (0,eval)(await (await fetch('https://raw.githubusercontent.com/achrysaetos/mech-bot/<sha>/tools/speed/mac.js')).text())
//   queue([['free',probe],['base',()=>boot('<full sha>')],['three',three],['free2',probe]])
// Then read JSON.stringify(res) until res.stage is 'idle'. One queue at a time, one commit for each load of the page.
// probe gives about [4.5, 12, 15] ms on a free M1. A middle of 30 or more means that somebody plays: stop and wait.
// Weather: 1 clear, 2 storm, 3 night. The garage: bay(sha) and halls() in a page of its own.
// The Mac is up to a fifth slower once it is warm, so compare only what was timed in turns on one page.

// ---- the page: a clock for a hidden pane, and boot(sha), which runs any pushed commit ----
window.RAW='https://raw.githubusercontent.com/achrysaetos/mech-bot/';window.res={};window.stat={beats:0,blocked:0};window.log=[];
Object.defineProperty(document,'hidden',{get:()=>false,configurable:true});Object.defineProperty(document,'visibilityState',{get:()=>'visible',configurable:true});
{let id=0,on=false,beat=performance.now(),looked=0;const wait=new Map(),ch=new MessageChannel(),fences=[];const H=1000/60;
 ch.port1.onmessage=()=>{const now=performance.now(),gl=window.speed?.gl;
  if(now>=beat+H&&now-looked>.7){looked=now;
   if(gl)while(fences.length&&gl.getSyncParameter(fences[0],gl.SYNC_STATUS)===gl.SIGNALED)gl.deleteSync(fences.shift());
   if(!gl||fences.length<2){stat.beats++;beat+=H*Math.floor((now-beat)/H);const l=[...wait];wait.clear();for(const [,f] of l)f(beat);if(gl){fences.push(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0));gl.flush()}}else stat.blocked++}
  if(wait.size)ch.port2.postMessage(0);else on=false};
 window.requestAnimationFrame=f=>{wait.set(++id,f);if(!on){on=true;ch.port2.postMessage(0)}return id};window.cancelAnimationFrame=i=>wait.delete(i)}
window.boot=async(sha,test=sha)=>{try{res.boot=await (await (0,eval)(await (await fetch(RAW+test+'/tools/speed/boot.js')).text()))({raw:RAW+sha,test:RAW+test,ids:['kestrel','thunderhead','broadside','longreach','stiletto']});arena.suspend(true)}catch(e){res.err=e.stack}};
localStorage.removeItem('mech-bot quality');
window.nap=ms=>new Promise(ok=>setTimeout(ok,ms));
window.till=async(test,secs=42)=>{for(let i=0;i<secs&&!test();i++)await nap(1000)};
window.line=()=>[...document.querySelectorAll('output')].map(o=>o.textContent).find(t=>t.includes('pictures a second'));
window.play=async(weathers=[1,2,3],secs=20)=>{for(const n of weathers){await arena.start({entries:['kestrel','thunderhead'].map(id=>({id,pilot:{skill:.9}})),seed:7});arena.place.show(n);arena.suspend(false);arena.steady.show(true);for(let i=0;i<secs;i++){await nap(1000);if(i%2)log.push(n+': '+line().replace(/ {2,}/g,' '))}}arena.suspend(true);log.push('done')};

// ---- whether the graphics card is free ----
window.probe=async()=>{const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('webgl2'),sh=(t,s)=>{const o=g.createShader(t);g.shaderSource(o,s);g.compileShader(o);return o},p=g.createProgram();
g.attachShader(p,sh(g.VERTEX_SHADER,'#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}'));g.attachShader(p,sh(g.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;uniform float k;out vec4 o;void main(){vec3 v=vec3(gl_FragCoord.xy*.01,k);for(int i=0;i<60;i++)v=fract(sin(v.yzx*1.7+v)*43.7);o=vec4(v,1);}'));
g.linkProgram(p);g.useProgram(p);const px=new Uint8Array(4),l=[];const go=()=>{g.drawArrays(g.TRIANGLES,0,3);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px)};for(let i=0;i<5;i++)go();for(let i=0;i<20;i++){const t=performance.now();go();l.push(performance.now()-t);await new Promise(ok=>setTimeout(ok,40))}
g.getExtension('WEBGL_lose_context').loseContext();l.sort((a,b)=>a-b);return [l[0],l[10],l[19]].map(x=>+x.toFixed(1))}

// ---- turns(): variants one after the other and over again, px(pixels,scale) ----
window.med=l=>[...l].sort((a,b)=>a-b)[l.length>>1];window.r2=n=>+n.toFixed(2);
window.at=async(n,secs=19,who=['kestrel','thunderhead'],seed=7)=>{await speed.begin(who,seed);arena.place.show(n);speed.skip(secs);speed.cost(12)};
window.turns=(sets,n=9,times=3)=>{const all=sets.map(()=>[]);for(let i=0;i<n;i++)sets.forEach(([,f],k)=>{f();speed.cost(2);all[k].push(speed.cost(times))});return Object.fromEntries(sets.map(([name],k)=>[name,r2(med(all[k]))]))};
window.px=(p,s)=>()=>{const q=speed.pipeline.quality;q.pixels=p;q.scale=s};
window.base=async()=>{const o={};for(const n of [1,2,3]){await at(n);const p=arena.place.root;o[n]=turns([['2.2@.67',()=>{p.visible=true;px(2.2e6,.67)()}],['1.5@.6',()=>{p.visible=true;px(1.5e6,.6)()}],['no place 2.2',()=>{px(2.2e6,.67)();p.visible=false}]],5,3);p.visible=true;await nap(20)}return o}

// ---- queue(jobs), and three(): the three kinds of weather at three sizes of the picture ----
window.queue=async jobs=>{for(const [name,f] of jobs){res.stage=name;try{res[name]=(await f())??'ok'}catch(e){res[name]=e.stack}}res.stage='idle'};
window.three=async(ns=[2,1,3])=>{const o={};for(const n of ns){await sat('high',n);o[n]={...turns([['most',px(2.2e6,.67)],['mid',px(2.2e6,.57)],['least',px(1.5e6,.6)]],7,3),tri:Math.round(speed.r.info.render.triangles/1e3)};await nap(10)}return o}

// ---- parting(names,weather): what one part of the picture costs ----
window.parting=async(only,n=2)=>{const f=await (0,eval)(await (await fetch(RAW+(window.partsAt||'e21ef6d92182831e538de84bed3973bc5882005e')+'/tools/speed/parts.js')).text());await sat('high',n);px(2.2e6,.57)();return f({times:6,only})};
window.photo=()=>{const r=speed.r,gl=speed.gl,l=[];for(let i=0;i<4;i++){speed.finish();const t=performance.now();arena.place.develop(r);speed.finish();l.push(r2(performance.now()-t))}return l}

// ---- a player who plays alone, and sat(view,weather) ----
window.sit=async(view='high',seed=7,who=['kestrel','thunderhead'])=>{const h=arena.hands;h.own??=h.input;h.input=h.own;try{localStorage.setItem('mech-bot.view',view)}catch{}
arena.steady.hold?.();await arena.start({entries:[{id:who[0],pilot:'player'},{id:who[1],pilot:{skill:.9}}],seed});arena.suspend(true);if(h.view!==view)h.look(view);
const m=arena.match,me=new (m.pilots[1].constructor)(m,0,{seed:seed*31,skill:.9});let round=m.round;
h.input=mm=>{const own=h.own(mm);if(mm!==m)return own;if(mm.round!==round){round=mm.round;me.regroup()}if(!('forward' in own)||!mm.battle.fighters[0].alive)return own;const s=h.sight;if(s?.tend)s.tend(1/60);else if(s&&!s.lock)s.next?.();return me.step()};return [h.view,m.player]};
window.sat=async(view,n,secs=19,seed=7)=>{const v=await sit(view,seed);arena.place.show(n);speed.skip(secs);speed.cost(12);return v};
window.sights=async(ns=[1,2],secs=19)=>{const o={};for(const n of ns)for(const v of ['high','shoulder']){const got=await sat(v,n,secs);o[n+' '+v]={got,...turns([['2.2@.67',px(2.2e6,.67)],['floor',px(1.5e6,.6)]],5,3),count:{...speed.r.info.render}};await nap(10)}for(const n of ns){await at(n,secs);o[n+' tv']={...turns([['2.2@.67',px(2.2e6,.67)],['floor',px(1.5e6,.6)]],5,3)}}return o}

// ---- the late pictures of a whole fight ----
window.hitch=async(seed=7,who=['kestrel','thunderhead'],secs=75)=>{await speed.begin(who,seed);arena.place.show(1);speed.skip(.2);const own=arena.steady.event;let evs=[];arena.steady.event=e=>{evs.push(e.type+(e.zone?':'+e.zone:''));own(e)};
const out=[],A=[],P=[],marks=[];let after=0;for(let i=0;i<secs*60&&after<620;i++){evs=[];const t0=performance.now();arena.advance(1/60);const t1=performance.now();arena.paint();const t2=performance.now();const T=arena.match.battle.time;
A.push(t1-t0);P.push(t2-t1);if(t2-t0>9)out.push([r2(T),r2(t1-t0),r2(t2-t1),[...new Set(evs)].join(' ').slice(0,90)]);
for(const e of evs)if(/^(wreck|down|lost|gone|off|break|destroyed|zone)/.test(e))marks.push([r2(T),e]);
if(arena.match.battle.fighters.some(f=>!f.alive))after++;if(i%3===2)speed.finish();if(i%30===29)await nap(0)}
arena.steady.event=own;const part=(l,a,b)=>r2(med(l.slice(a,b))),top=l=>r2([...l].sort((x,y)=>y-x)[Math.floor(l.length*.01)]);
return {frames:A.length,ended:after,first10:[part(A,0,600),part(P,0,600),top(A.slice(0,600)),top(P.slice(0,600))],all:[part(A),part(P),top(A),top(P)],last10:after?[part(A,-after),part(P,-after),top(A.slice(-after)),top(P.slice(-after))]:0,slow:out.length,worst:out.sort((a,b)=>b[1]+b[2]-a[1]-a[2]).slice(0,22).sort((a,b)=>a[0]-b[0]),marks}}

// ---- the line of the speed display while a fight runs, in log ----
window.ride=async(view,n,secs=60,seed=7)=>{log.length=0;await sit(view,seed);arena.place.show(n);arena.steady.show(true);arena.suspend(false);for(let i=0;i<secs;i++){await nap(1000);if(i%2)log.push(arena.match.battle.time.toFixed(0)+': '+line()?.replace(/ {2,}/g,' ').replace('pictures a second','fps').replace('screen 3840 x 1900 ',''))}arena.suspend(true);log.push('done')}

// ---- an arm comes off, and a mech is destroyed ----
window.limb=async(who=['kestrel','thunderhead'],arm='armR',seed=7,hit=1)=>{const out={who,arm,seed};await speed.begin(who,seed);arena.place.show(1);speed.skip(6);
const b=arena.match.battle,[a,c]=[b.fighters[1-hit],b.fighters[hit]],blow=(z,n)=>{const d=c.centre.clone().sub(a.centre).normalize();b.damage(a,c,z,n,Object.keys(a.weapons)[0],c.centre.clone(),d)};
const inf=speed.r.info,made=()=>[inf.programs.length,inf.memory.geometries,inf.memory.textures];
const film=(n,first)=>{const l=[];for(let i=0;i<n;i++){const m0=made(),t0=performance.now();if(!i)first?.();arena.advance(1/60);const t1=performance.now();arena.paint();const t2=performance.now();const m=made().map((x,k)=>x-m0[k]);l.push([t1-t0,t2-t1,m.some(x=>x)?m.join('/'):'']);if(i%3===2)speed.finish()}return l};
const say=l=>{const s=l.map(x=>x[0]+x[1]);return {move:r2(med(l.map(x=>x[0]))),paint:r2(med(l.map(x=>x[1]))),worst:l.map((x,i)=>[i,r2(x[0]),r2(x[1]),x[2]]).sort((x,y)=>y[1]+y[2]-x[1]-x[2]).slice(0,5).sort((x,y)=>x[0]-y[0]),over16:s.filter(v=>v>16).length}};
out.before=say(film(120));out.card=[r2(speed.cost(4))];out.arm=say(film(120,()=>blow(arm,1e5)));out.lost=c.zones[arm]?.lost;const v=Object.values(c.zones).find(z=>z.vital).name;
out.card.push(r2(speed.cost(4)));const f=film(300,()=>blow(v,1e6));out.card.push(r2(speed.cost(4)));out.dead=!c.alive;out.wreck=say(f);const g=film(300);out.late=say(g);out.card.push(r2(speed.cost(4)));return out}

// ---- the crews come out for the first time ----
window.rise=async(from=64.5,secs=3.5)=>{await speed.begin(['kestrel','thunderhead'],7);arena.place.show(2);px(2.2e6,.57)();speed.skip(from);for(let i=0;i<20;i++)arena.paint();speed.finish();const l=[],i=speed.r.info;for(let k=0;k<secs*60;k++){i.autoReset=false;i.reset();const t0=performance.now();arena.advance(1/60);const t1=performance.now();arena.paint();speed.finish();const t2=performance.now();l.push([r2(arena.match.battle.time),r2(t1-t0),r2(t2-t1),i.render.calls,Math.round(i.render.triangles/1e3)]);i.autoReset=true;if(k%20===19)await nap(0)}
const g=l.map(x=>x[2]).sort((a,b)=>a-b);return {median:g[g.length>>1],p90:g[Math.floor(g.length*.9)],most:l.slice().sort((a,b)=>b[2]-a[2]).slice(0,14).sort((a,b)=>a[0]-b[0]),step:l.slice().sort((a,b)=>b[1]-a[1]).slice(0,5)}}

// ---- which call makes a picture late ----
window.spy=async(from=64.5,secs=2.5)=>{await speed.begin(['kestrel','thunderhead'],7);arena.place.show(2);px(2.2e6,.57)();speed.skip(from);for(let i=0;i<20;i++)arena.paint();speed.finish();
let bag={};const undo=[],wrap=(o,name,keys)=>{for(const k of keys){const f=o?.[k];if(typeof f!=='function')continue;const own=Object.hasOwn(o,k);o[k]=function(...a){const t=performance.now();try{return f.apply(this,a)}finally{bag[name+'.'+k]=(bag[name+'.'+k]??0)+performance.now()-t}};undo.push(()=>own?o[k]=f:delete o[k])}};
wrap(arena.match,'match',['step','recess']);wrap(arena.match.battle,'battle',['step']);wrap(arena.match.crew,'crew',Object.getOwnPropertyNames(Object.getPrototypeOf(arena.match.crew??{})).filter(k=>k!=='constructor'));wrap(arena.scenes.crews,'crews',['event','update','said']);wrap(arena.scenes,'scenes',['event','update','step']);wrap(arena.place,'place',['update','gate']);wrap(arena.eye,'eye',['update','event','guest','follow']);wrap(arena.thin,'thin',['prepare','reset']);
arena.cast.forEach((c,i)=>{wrap(c.body,'body'+i,['event','update','dim']);wrap(c.view,'view'+i,['cut'])});
wrap(speed.gl,'gl',['texSubImage2D','texSubImage3D','texImage2D','bufferData','bufferSubData','readPixels','getSyncParameter','clientWaitSync','fenceSync','finish','compileShader','linkProgram','getProgramParameter','getShaderParameter','getError','generateMipmap']);
wrap(CanvasRenderingContext2D.prototype,'2d',['getImageData','putImageData','drawImage','fillText','measureText']);wrap(AudioContext.prototype,'audio',['createBuffer','createBufferSource','createConvolver']);wrap(BaseAudioContext.prototype,'audio',['createBuffer','createBufferSource','createGain']);wrap(AudioBuffer.prototype,'audio',['copyToChannel','getChannelData']);wrap(Element.prototype,'dom',['getBoundingClientRect','replaceChildren','append']);
const out=[];for(let k=0;k<secs*60;k++){bag={};const n=speed.r.info.programs.length,t0=performance.now();arena.advance(1/60);const t1=performance.now(),a=bag;bag={};arena.paint();speed.finish();const t2=performance.now(),sift=b=>Object.entries(b).filter(x=>x[1]>1.5).map(([k,v])=>k+' '+r2(v)).join(', ');if(t1-t0>25||t2-t1>60)out.push([r2(arena.match.battle.time),arena.match.phase,r2(t1-t0),sift(a),r2(t2-t1),sift(bag),speed.r.info.programs.length-n]);if(k%20===19)await nap(0)}
undo.reverse().forEach(f=>f());return out}

// ---- bay(sha): the garage of a commit ----
window.bay=async sha=>{try{const code=await (await fetch(RAW+'63662800354ef130ea048029de63420d97261c44/tools/speed/boot.js')).text();
const run=(0,eval)(code.replace("!(window.arena?.match&&document.body.classList.contains('ready'))","!(window.garage?.state instanceof Function&&garage.state().built)"));res.boot=await run({raw:RAW+sha,ids:['kestrel','thunderhead','broadside','longreach','stiletto'],hash:'#garage'});garage.suspend(true)}catch(e){res.err=e.stack}};
window.gcost=(n=3)=>{garage.paint();speed.finish();const t=performance.now();for(let i=0;i<n;i++)garage.paint();speed.finish();return (performance.now()-t)/n};
window.gturns=(sets,n=5,times=3)=>{const all=sets.map(()=>[]);for(let i=0;i<n;i++)sets.forEach(([,f],k)=>{f();gcost(2);all[k].push(gcost(times))});return Object.fromEntries(sets.map(([name],k)=>[name,r2(med(all[k]))]))}

// ---- halls(): five places in the garage ----
window.halls=async()=>{window.speed.cost=gcost;const S=[['2.2@.67',px(2.2e6,.67)],['mid',px(2.2e6,.57)],['1.5@.6',px(1.5e6,.6)]],o={};
const spots={title:()=>garage.pose('title'),walkA:()=>garage.pose('walk',{at:[2.6,17],yaw:Math.PI,pitch:.12}),walkB:()=>garage.pose('walk',{at:[0,-14],yaw:0,pitch:.12}),fit:()=>garage.pose('fit',{mech:0}),launch:()=>garage.pose('launch')};
for(const k in spots){spots[k]();for(let i=0;i<20;i++)garage.advance(1/60);o[k]=gturns(S,3,3);const i=parts.r.info;i.autoReset=false;i.reset();garage.paint();o[k].tri=[i.render.calls,Math.round(i.render.triangles/1e3)];i.autoReset=true;await nap(20)}
const frames=[];parts.pipeline.frame.scene.traverse(o=>{if(o.isMesh&&o.visible&&/berth|frame|gantry|crane|rack/i.test(o.name+' '+(o.parent?.name??'')))frames.push(o)});o.names=[...new Set(frames.map(o=>o.name||o.parent.name))].slice(0,12);
if(frames.length){spots.title();for(let i=0;i<20;i++)garage.advance(1/60);o.berths=gturns([['with',()=>{px(2.2e6,.57)();frames.forEach(o=>o.visible=true)}],['without',()=>frames.forEach(o=>o.visible=false)]],5,3)}return o}

// ---- the player in the air with the thrusters burning ----
window.leap=async(n=2,view='high')=>{const v=await sat(view,n),h=arena.hands,own=h.input;let high=0,at=null;
h.input=m=>({...own(m),jump:true,boost:true,forward:1,brace:false});
for(let i=0;i<90;i++){arena.advance(1/60);const d=arena.match.battle.fighters[0].drive;if(d.altitude>high)high=d.altitude;if(d.altitude>1.5&&d.boost>.5){at={i,altitude:r2(d.altitude),boost:r2(d.boost)};break}}
for(let i=0;i<8;i++){arena.advance(1/120);arena.paint()}
const o={v,at,high:r2(high),...turns([['most',px(2.2e6,.67)],['mid',px(2.2e6,.57)],['least',px(1.5e6,.6)]],7,3)};h.input=own;return o};
