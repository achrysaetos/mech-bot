// The arena itself: its machines, the weather, the crane, the crews, and the echo of the place. Interface: README.md
import {RATE, white, pink, brown, tone, fall, ring, plate, fade, shape, gain, drive, filter, mix, low, high, band, stack, echo, loop, between, scatter, silence, dice, clip, level, tape, shelf} from './dsp.js'

const {exp,sin,cos,PI,min,max,sqrt,round,floor}=Math,TAU=PI*2

// ---- Helpers ----
// Bring a steady layer to a known strength. level() does the same for a blow.
const even=(x,to=1)=>{let e=0;for(const v of x)e+=v*v;return gain(x,to/(sqrt(e/x.length)||1))}
// A steady loop out of a short recording: overlapping pieces, each from another place and at another speed.
// The last piece runs into the first. `rate` is one speed or two to choose between.
function bed(rnd,name,seconds,{rate=1,piece=.8}={}){
  const [a,b=a]=[rate].flat(),whole=shelf[name].length/RATE,n=round(seconds*RATE),many=max(2,round(seconds*2/piece)),out=new Float32Array(n)
  for(let k=0;k<many;k++){
    const speed=between(rnd,a,b),long=min(2*seconds/many,(whole-.01)/speed),from=rnd()*(whole-.01-long*speed),x=clip(name,{rate:speed,from,to:from+long*speed}),at=round(k*n/many)
    for(let i=0;i<x.length;i++)out[(at+i)%n]+=x[i]*sin(PI*i/x.length)
  }
  return even(out)
}
// The same for a hum: the pieces keep in step with its `pitch`, so nothing beats, and the end already runs into the start.
function hum(rnd,name,seconds,pitch,{rate=1,piece=.3}={}){
  const x=clip(name,{rate}),n=round(seconds*RATE),cycle=RATE/(pitch*rate),hop=round(cycle*round(piece*RATE/cycle)),out=new Float32Array(n),many=round(n/hop)
  for(let k=0;k<many;k++){
    const at=round(k*n/many/cycle)*cycle,from=round(floor(rnd()*(x.length-hop*2-2)/cycle)*cycle)
    for(let i=0;i<hop*2;i++)out[(round(at)+i)%n]+=x[from+i]*sin(PI*i/hop/2)**2
  }
  return even(out)
}
// Slow waves that fit into a loop of `s` seconds: 0 to 1, a few of them, never regular.
function swell(rnd,s,many=4){
  const w=Array.from({length:many},(_,k)=>[TAU*(k+1)/s,rnd()*TAU,between(rnd,.5,1)/(1+k*.35)]),all=w.reduce((a,[,,g])=>a+g,0)
  const curve=Float32Array.from({length:512},(_,i)=>min(1,max(0,.5+.75*w.reduce((a,[f,p,g])=>a+g*sin(f*i/512*s+p),0)/all)))
  return t=>{const u=(t/s%1)*512,i=floor(u);return mix(curve[i],curve[(i+1)%512],u-i)}
}
const ramp=(s,up,down)=>t=>min(1,t/up)*min(1,max(0,s-t)/down)
// A recorded blow, played slower the heavier it is, cut off softly after `to` seconds of the recording.
function blow(rnd,name,rate,{from=0,to=1.2,mute=0}={}){
  const r=rate*between(rnd,.95,1.05);let x=clip(name,{rate:r,from,to})
  const s=x.length/RATE
  if(mute)x=filter(x,'peak',mute*r,4,-26)
  return level(shape(x,t=>min(1,(s-t)/(s*.4))))
}
// The recording of the door waits .3 s before it falls shut.
const slam=(rnd,rate,to=1.7)=>blow(rnd,'metal-gate',rate,{from:.29,to})
// Two heavy pieces of steel. The hammer in the recording whistles at 3.9 kHz, which is taken out.
const hammer=(rnd,rate,to=.85)=>blow(rnd,'metal-hammer',rate,{to,mute:3907})
// The weight under a blow. `low` is where it settles.
const thud=(rnd,seconds,from=150,to=46)=>level(stack([[fade(fall(seconds,from,to,.05),seconds*.3,.002),0,1],[fade(low(white(rnd,seconds),420),seconds*.12,.001),0,1.4]],seconds))

export const PLACE={
  // The ring that closes: a field that hums and spits.
  ring:{db:-19,loops:true,make:rnd=>{const s=4,w=swell(rnd,s);return stack([[shape(hum(rnd,'electric-mains',s,50,{rate:.8}),t=>.6+.6*w(t)),0,.8],[bed(rnd,'electric-weld',s,{rate:[.8,1],piece:1.3}),0,.6]],s)}},
  // --- the place at rest: big fans and air in a big room ---
  air:{db:-26,loops:true,wide:true,make:rnd=>stack([[bed(rnd,'air-fan',6,{rate:[.65,.85],piece:1.8}),0,1],[even(loop(low(brown(rnd,7),120),1)),0,.35],[even(loop(band(pink(rnd,7),900,.5),1)),0,.16]],6)},
  // The service hall at night: far fans, a drip, and now and then a sheet of metal that settles.
  hall:{db:-26,loops:true,wide:true,make:hall},
  // --- the weather ---
  wind:{db:-24,loops:true,wide:true,make:rnd=>{
    const s=6,w=swell(rnd,s,5),v=swell(rnd,s,3)
    return stack([[shape(bed(rnd,'wind-gust',s,{rate:[.7,1],piece:1.8}),t=>.4+.7*max(0,w(t))),0,1],[shape(bed(rnd,'wind-howl',s,{rate:[.55,.8],piece:1.7}),t=>max(.1,w(t))**1.3),0,.7],[shape(even(loop(band(pink(rnd,s+1),420,.5),1)),t=>.3+.8*max(0,v(t))),0,.45]],s)
  }},
  rain:{db:-22,loops:true,wide:true,make:rnd=>{
    const s=5,x=bed(rnd,'water-rain',s,{piece:1})
    return stack([[x,0,1],[even(low(bed(rnd,'water-rain',s,{rate:.4,piece:1.6}),1800)),0,1],[even(ring(s,plate(rnd,{low:310,life:.08,count:7,dull:.3}),x)),0,.3]],s)
  }},
  thunder:{db:-4,takes:3,wide:true,make:thunder},
  horn:{db:-20,takes:1,make:rnd=>{
    const x=low(clip('horn-ship',{rate:.72}),t=>1500-160*t)
    return shape(echo(x,[[.42,.3,700],[.9,.22,500],[1.45,.13,400]],4),t=>min(1,t/.22)*min(1,(4-t)/.8))
  }},
  // --- the crane ---
  crane:{db:-16,loops:true,make:rnd=>{const s=6;
    const x=stack([[bed(rnd,'machine-crane',s,{rate:[.85,1.05],piece:3}),0,1],[bed(rnd,'machine-hoist',s,{rate:.75,piece:1.5}),0,.55],[bed(rnd,'machine-gantry',s,{rate:.8,piece:2}),0,.4]],s)
    // Two axles over a joint in the rail.
    for(const [at,g] of [[1.1,1],[1.42,.7],[4.5,.8],[4.83,.55]])put(x,slam(rnd,.8,.8),at,g*2.2)
    return x
  }},
  winch:{db:-16,takes:1,make:rnd=>{
    const s=4,pull=scatter(rnd,s,3,{make:()=>level(clip('metal-chain',{rate:.46})),when:i=>.3+i*1.2,level:()=>between(rnd,.7,1)})
    return stack([[shape(bed(rnd,'machine-hoist',s,{rate:.85,piece:1.2}),ramp(s,.25,.12)),.05,.28],[pull,0,.5],[slam(rnd,1.1,.8),0,.5],[slam(rnd,.8,1),s-.15,.6]])
  }},
  setdown:{db:-3,takes:1,make:rnd=>stack([[hammer(rnd,.46),0,1],[slam(rnd,.5),0,.75],[thud(rnd,.6),0,.35],[hammer(rnd,.62,.6),.21,.5],[slam(rnd,.7,1),.21,.3],[blow(rnd,'metal-shutter',.6,{from:1.4,to:2.2}),.2,.2]])},
  lamp:{db:-14,takes:1,make:rnd=>stack([[high(level(clip('electric-lamp',{rate:.85})),70),0,1],[hammer(rnd,1.1,.3),0,.4],[fade(level(hum(rnd,'electric-mains',1.1,50)),.35,.03,.2),.03,.2]])},
  // --- the crews ---
  wrench:{db:-14,takes:3,make:(rnd,k)=>{const cut={from:[0,.24,.5][k]},rate=[.78,.68,.86][k];return stack([[level(clip('tool-wrench',{rate,...cut})),0,1],[level(low(clip('tool-wrench',{rate:rate*.5,...cut,to:cut.from+(1.38-cut.from)/2}),1100)),0,.7]])}},
  // The whole recording, the second time from the middle.
  weld:{db:-19,takes:2,make:(rnd,k)=>{const x=clip('electric-weld',{rate:[1,.92][k]}),from=round(x.length*[0,.52][k]);return drive(shape(stack([[x.slice(from)],[x.slice(0,from+1),(x.length-from)/RATE]]),ramp(x.length/RATE,.01,.04)),1.5)}},
  grind:{db:-19,takes:2,make:(rnd,k)=>{const x=clip('tool-grinder',{rate:[.82,.72][k],from:k*.14});return shape(x,ramp(x.length/RATE,.06,.15))}},
  hoist:{db:-15,takes:1,make:rnd=>stack([[shape(bed(rnd,'machine-hoist',1.6,{rate:1,piece:.8}),ramp(1.6,.08,.05)),0,.25],[level(clip('metal-chain',{rate:.7})),.1,.35],[level(clip('metal-chain',{rate:.65})),.85,.35],[slam(rnd,.95,1.1),1.55,.9],[hammer(rnd,.9),1.55,.4]])},
  stand:{db:-6,takes:1,make:rnd=>stack([[shape(bed(rnd,'machine-gantry',2,{rate:.8,piece:1.2}),ramp(2,.12,.08)),0,.25],[slam(rnd,.62),1.93,1],[hammer(rnd,.6),1.93,.5],[thud(rnd,.4),1.93,.35]])},
  // --- things that move once ---
  gate:{db:-5,takes:2,make:(rnd,k)=>{
    const s=3
    return stack([[slam(rnd,.9,1),0,.3],[shape(level(clip('metal-shutter',{rate:[.72,.64][k]})),t=>min(1,t/.25)*(.7+.3*t/s)*min(1,max(0,s+.1-t)/.15)),.05,.9],[shape(bed(rnd,'machine-crane',s,{rate:.6,piece:1.5}),ramp(s,.3,.1)),.1,.14],
      [slam(rnd,.45),s,1],[hammer(rnd,.4),s,.5],[thud(rnd,.7,130,38),s,.35]])
  }},
  // The same doors for an entrance: Thunderhead's take 1.5 s, and Stiletto's spring open in .42 s.
  door:{db:-2,takes:1,make:rnd=>{
    const s=1.5
    return stack([[slam(rnd,.66,1.2),0,.7],[level(clip('steam-burst',{rate:.55})),.02,.35],[shape(even(bed(rnd,'metal-shutter',s,{rate:.55,piece:1.2})),ramp(s,.12,.08)),.04,.22],[shape(bed(rnd,'machine-crane',s,{rate:.55,piece:1.1}),ramp(s,.1,.08)),.04,.2],
      [slam(rnd,.4),s,1],[hammer(rnd,.36),s,.6],[thud(rnd,.8,120,34),s,.5]])
  }},
  spring:{db:-4,takes:1,make:rnd=>{
    const s=.42
    return stack([[hammer(rnd,.95,.3),0,.5],[level(clip('steam-burst',{rate:1.1})),0,.5],[shape(even(bed(rnd,'metal-shutter',s,{rate:1.35,piece:.4})),ramp(s,.03,.02)),.01,.25],[slam(rnd,.72),s,1],[hammer(rnd,.62),s,.6],[slam(rnd,.95,.8),s+.07,.35]])
  }},
  // The platform under Broadside. The last blow is its own landing.
  lift:{db:-7,takes:1,make:rnd=>{
    const s=2.7,up=ramp(s,.2,.25)
    return stack([[slam(rnd,.6,1),0,.6],[shape(bed(rnd,'machine-gantry',s,{rate:.7,piece:1.4}),up),.03,.25],[shape(bed(rnd,'machine-hoist',s,{rate:.62,piece:1.2}),up),.03,.2],[shape(even(low(bed(rnd,'metal-shutter',s,{rate:.45,piece:1.2}),1200)),up),.03,.14]])
  }},
  cover:{db:-8,takes:2,make:(rnd,k)=>{
    const s=[2.1,2.4][k]
    return stack([[slam(rnd,.75,1.2),0,.4],[shape(bed(rnd,'machine-gantry',s,{rate:[.62,.54][k],piece:1.4}),ramp(s,.15,.1)),.04,.26],[shape(even(low(bed(rnd,'metal-shutter',s,{rate:.4,piece:1.2}),900)),ramp(s,.3,.1)),.04,.2],
      [slam(rnd,.52),s,.9],[hammer(rnd,.45),s,.4],[thud(rnd,.5,140,42),s,.35]])
  }},
  // The mains and the fans run down, and the pressure goes out of the pipes.
  hush:{db:-9,takes:1,wide:true,make:rnd=>{
    const s=3.6,down=t=>1.15*exp(-t/1.5)+.12
    return shape(stack([[level(low(clip('air-brake',{rate:.52}),t=>240+1500*exp(-t/1.1))),0,1],[level(tape(clip('air-fan'),down,2.9)),0,1],[level(low(tape(clip('electric-mains'),t=>down(t)*.5,2.6),1400)),0,.3]],s),t=>min(1,t/.3)*exp(-t/2)*min(1,(s-t)/1.3))
  }},
  // --- machines that never stop ---
  vent:{db:-19,loops:true,make:rnd=>{
    const s=4,w=swell(rnd,s,4)
    return stack([[shape(bed(rnd,'steam-vent',s,{rate:[.75,.95],piece:.9}),t=>.45+.7*max(0,w(t))),0,1],[shape(even(low(bed(rnd,'air-brake',s,{rate:.7,piece:1.2}),2500)),t=>.6+.5*w(t)),0,.6]],s)
  }},
  core:{db:-16,loops:true,make:rnd=>{
    const s=6,beat=t=>.4+.6*(.5-.5*cos(TAU*t*4/s))**2
    return stack([[shape(bed(rnd,'air-fan',s,{rate:.5,piece:2}),beat),0,1],[shape(even(loop(low(hum(rnd,'electric-mains',s+.5,50,{rate:.5}),700),.5)),t=>.4+.6*beat(t)),0,.5],[shape(tone(s,t=>40,[.5,1,.7,.5,.3,.2,.12]),beat),0,.5]],s)
  }},
  screen:{db:-20,loops:true,make:rnd=>{const s=4;return stack([[high(hum(rnd,'electric-mains',s,50),80),0,1],[bed(rnd,'electric-weld',s,{rate:1.2,piece:1.2}),0,.12]],s)}},
  flag:{db:-18,loops:true,make:flag},
  pump:{db:-17,loops:true,make:pump},
  // The camera ship, 120 m away. After 3.3295 s of the recording the blades stand the same way again.
  heli:{db:-2,loops:true,make:()=>{
    const rate=.85,over=.15/rate
    return loop(clip('machine-helicopter',{rate}).slice(0,Math.round((3.3295/rate+over)*RATE)),over)
  }}
}

// A strike: torn air first, then the roll that comes back from clouds and towers. The last take is far away.
function thunder(rnd,k){
  const take=k>>1,s=[6,7,6.5][take]
  if(take===2)return shape(low(stack([[level(clip('thunder-roll',{rate:.62})),0,1],[level(low(clip('thunder-near',{rate:.55}),500)),1.4,.7]],s),700),ramp(s,.5,2))
  const tear=scatter(rnd,.5,[16,26][take],{make:()=>high(fade(white(rnd,.05),between(rnd,.002,.012)),900),when:i=>i?.34*rnd()**1.6:0,level:t=>exp(-t/.16)*between(rnd,.3,1)})
  return shape(stack([[level(tear),0,.3],[level(high(clip('thunder-near',{rate:[.95,.8][take]}),60)),.02,1],[level(clip('thunder-roll',{rate:[.9,.75][take]})),[.9,.5][take],.7]],s),ramp(s,.001,2.2))
}
function hall(rnd,k,_,both){
  const s=6.5,x=stack([[bed(rnd,'air-fan',s,{rate:[.45,.6],piece:2.2}),0,1],[even(loop(band(pink(rnd,s+1),700,.6),1)),0,.12]],s)
  const drip=(at,g,f)=>put(x,echo(fade(tone(.12,t=>f*(1+t*9),[1,.2]),.012,.001),[[.09,.5,3000],[.21,.35,2200],[.37,.22,1600],[.6,.12,1200]]),at,g*(k?1:.6))
  drip(1.4,1,900);drip(4.1,.7,1130);drip(4.32,.4,1300)
  put(x,low(slam(dice(9),.55),600),2.6,k?.3:.5)
  return x
}
// Lay a sound into a loop. What hangs over the end goes on at the start.
function put(x,y,at,g){const from=round(at*RATE);for(let i=0;i<y.length;i++)x[(from+i)%x.length]+=y[i]*g}
// Cloth that fills and snaps. The snaps come in bursts, with the gusts.
function flag(rnd){
  const s=5,x=bed(rnd,'cloth-flag',s,{rate:[.6,.85],piece:1.8}),w=swell(rnd,s,5)
  for(let t=0,g;t<s;t+=between(rnd,.16,.34)/(.4+.8*g)){
    g=max(0,w(t))
    put(x,high(level(clip(rnd()<.55?'cloth-snap':'cloth-flap',{rate:between(rnd,.5,.85)})),70),t,(1+3*g)*between(rnd,.5,1))
  }
  return x
}
// Two strokes in a loop: it sucks, it gulps, a valve falls shut.
function pump(rnd){
  const s=4,x=gain(bed(rnd,'machine-hoist',s,{rate:.55,piece:1.2}),.25)
  for(const at of [0,2]){
    put(x,shape(bed(rnd,'water-mud',1.7,{rate:.8,piece:1.4}),t=>sin(PI*min(1,t/1.7))**.5),at+.15,1)
    put(x,slam(rnd,1.3,.5),at,.3)
  }
  return x
}

// The echo of the arena: the first walls you hear, then a wash that loses its treble as it dies.
// Two sides, as [left, right]. `radius` in metres sets when the walls answer.
export function room({radius=80,seconds=3.4,seed=5}={}){
  return [0,1].map(side=>{
    const rnd=dice(seed+side*977),x=silence(seconds)
    for(let i=0;i<x.length;i++){
      const t=i/RATE,on=min(1,t/(radius/340*.5))
      x[i]=(rnd()*2-1)*on*(.55*exp(-t/.22)+.45*exp(-t/(seconds*.22)))
    }
    const wash=low(high(x,95),t=>900+6200*exp(-t/.5),.6)
    // Walls, stands and roof answer one after the other, each a little later on one side.
    const taps=scatter(rnd,seconds,26,{make:()=>low(fade(white(rnd,.03),.006),between(rnd,900,4200)),when:i=>radius/343*between(rnd,.25,2.4)*(i<8?1:1.6),level:t=>1.5*exp(-t/.5)*between(rnd,.3,1)})
    const y=stack([[wash,0,.5],[taps,0,.55]],seconds)
    let e=0
    for(const v of y)e+=v*v
    const k=1/sqrt(e)
    for(let i=0;i<y.length;i++)y[i]*=k
    return y
  })
}
