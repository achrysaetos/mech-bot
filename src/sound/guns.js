// What every gun sounds like: the shot, what the machine does between shots, and the charge before one.
// The mixer sets how loud each is, so a recipe only shapes the sound. Interface: README.md
import {white, brown, crackle, tone, fall, ring, plate, knock, fade, envelope, shape, drive, low, high, band, stack, echo, blast, jet, draw, between, glide, mix, silence, scatter} from './dsp.js'

const {exp,sin,PI,min,max,sqrt,pow}=Math

// ---- Parts that guns share ----
// Steel on steel inside a gun: a bolt, a breech, a clamp. Bigger is deeper and rings longer.
export function clack(rnd,{size=1,hard=.7,life=.09,dirt=.5}={}){
  const hit=knock(rnd,hard),seconds=.05+life*3
  const body=ring(seconds,plate(rnd,{low:620/size,life:life*2.2,count:16,bright:.8,dull:.45}),hit)
  return drive(stack([[body,0,1],[fade(fall(seconds,260/size,120/size,.01),.018*sqrt(size)),0,1.1],[fade(high(white(rnd,.03),2500),.004),0,dirt]],seconds),1.6)
}
// Two or three clacks in a row, as [time, size, level].
export const works=(rnd,hits,seconds)=>stack(hits.map(([at,size,level,life=.08])=>[clack(rnd,{size,life}),at,level]),seconds)
// Metal sliding on metal, or a shell going home.
export function slide(rnd,seconds,{from=900,to=1700,rough=60}={}){
  const x=band(white(rnd,seconds),t=>mix(from,to,t/seconds),1.4),grit=low(crackle(rnd,seconds,rough*8,2),2400)
  return shape(stack([[x,0,.8],[grit,0,2.4]],seconds),t=>sin(PI*min(1,t/seconds))**.6)
}
// Hydraulics: oil through a valve, with a groan under it.
export function ram(rnd,seconds,{pitch=90,hiss=.5}={}){
  const oil=band(white(rnd,seconds),t=>1500+500*sin(t*31),.9),groan=tone(seconds,t=>pitch*(1+.12*sin(t*9)+.2*t/seconds),[1,.6,.45,.3,.22,.14])
  return shape(stack([[oil,0,hiss],[drive(groan,2.4),0,.5]],seconds),t=>min(1,t/.04)*min(1,(seconds-t)/.07))
}
// A brass case or a shell casing that falls on the floor.
export function casing(rnd,size=1){
  const at=[0,.21,.33,.4,.44].map((t,i)=>t*sqrt(size)*between(rnd,.9,1.1))
  return stack(at.map((t,i)=>[ring(.7*sqrt(size),plate(rnd,{low:1250/size,life:.5*sqrt(size),count:12,ratio:1.7,bright:.9,dull:.3}),knock(rnd,.8)),t,pow(.62,i)]))
}
// Electricity that jumps: a buzz at `rate` strikes a second, each a snap of its own.
export function arcs(rnd,seconds,rate=110,top=9000){
  const x=silence(seconds)
  let at=0
  while(at<seconds){
    const k=Math.round(at*44100),n=Math.round(between(rnd,60,420)),level=between(rnd,.3,1)
    for(let i=0;i<n&&k+i<x.length;i++)x[k+i]+=(rnd()*2-1)*level*exp(-i/(n*.22))
    at+=between(rnd,.6,1.4)/rate
  }
  return low(high(x,700),top)
}

// ---- Shots ----
// A powder gun. `size` as in blast(), `metal` how much of the gun itself you hear, `crack` the shot breaking the sound barrier.
function cannon(rnd,{size,crack=1,punch=1,boom=1,metal=.3,low:deep=300,seconds,push,far=[]}){
  const shot=blast(rnd,{size:size*between(rnd,.94,1.06),crack,punch,boom,seconds,push})
  const gun=ring(.5,plate(rnd,{low:deep,life:.28,count:14,bright:.6}),knock(rnd,.6))
  return echo(stack([[shot],[gun,.002,metal]]),far)
}
// Magnets instead of powder: no roll, just a crack, a falling scream and the rails ringing.
function rail(rnd,{size,seconds,scream=5200}){
  const shot=blast(rnd,{size:size*.5,crack:2.2,punch:.9,boom:1.1,seconds,push:3})
  const tear=fade(high(tone(seconds,t=>scream*exp(-t/.09)+190,[1,.7,.5,.4,.3,.2]),160),.11)
  const rails=ring(seconds,plate(rnd,{low:410,life:1.5,count:20,ratio:2.6,bright:.85,dull:.35}),knock(rnd,.95))
  const spark=fade(arcs(rnd,.5,170),.12)
  return drive(stack([[shot,0,1.5],[tear,0,.42],[rails,.001,.16],[spark,.012,.5],[fade(fall(seconds,120,31,.07),.32),0,1.1]],seconds),1.7)
}
// A heavy energy gun: a slammed door of ions that slides down in pitch.
function bolt(rnd,{pitch=900,seconds=.55,weight=1}){
  const body=fade(tone(seconds,t=>pitch*exp(-t/.07)+92/weight,[1,.8,.55,.4,.3,.22,.15]),.085*weight+.02,.0015)
  const ion=fade(band(white(rnd,seconds),t=>4200*exp(-t/.06)+700,1.1),.07)
  return drive(stack([[body,0,.75],[ion,0,.9],[fade(arcs(rnd,.3,130),.06),.004,.5],[fade(fall(seconds,190,46,.03),.12*weight),0,1.2],[high(knock(rnd,.95),1800),0,1.1]],seconds),2.3)
}
// A rocket leaves its tube: a pop, then the motor tears away.
function launch(rnd,{size,seconds=.9,top=3600}){
  const pop=blast(rnd,{size:size*.7,crack:.5,punch:.9,boom:.5,seconds:min(seconds,.35)})
  const away=shape(jet(rnd,seconds,{top,deep:90/sqrt(size),rough:.8}),t=>min(1,t/.02)*exp(-t/(.19+.09*size)))
  const hiss=fade(high(white(rnd,seconds),3400),.16)
  return stack([[pop,0,.9],[low(away,t=>top*exp(-t/.4)+500),.008,1.1],[hiss,.004,.22]],seconds)
}
// A mortar tube: hollow, because the whole tube speaks.
function tube(rnd,{pitch=92,seconds=.8}){
  const p=pitch*between(rnd,.96,1.04)
  return drive(stack([
    [ring(seconds,[[p,.42,1],[p*2.02,.26,.6],[p*3.05,.17,.42],[p*4.1,.1,.25]],knock(rnd,.1)),0,2.4],
    [blast(rnd,{size:2.2,crack:.35,punch:.8,boom:.7,seconds:min(seconds,.6)}),0,.9],[fade(low(white(rnd,.3),1500),.06),0,.35]],seconds),1.8)
}

// ---- Charges ----
// It climbs until the shot goes. `strain` is how hard it is working at the end.
function climb(rnd,seconds,{from,to,strain=.4,buzz=0}){
  const u=t=>min(1,t/seconds),song=tone(seconds,t=>glide(from,to,u(t)**1.35),[1,.5,.34,.2,.14,.09])
  const second=tone(seconds,t=>glide(from,to,u(t)**1.35)*1.503,[.5,.2,.1]),air=band(white(rnd,seconds),t=>glide(from*2,to*2.4,u(t)),3)
  return shape(stack([[drive(song,1+strain*3),0,.5],[second,0,.3],[air,0,.5],[buzz?arcs(rnd,seconds,90):silence(.01),0,buzz]],seconds),t=>(.12+.88*u(t)**1.6)*min(1,t/.03)*min(1,(seconds-t)/.012))
}

// ---- The guns ----
// shot: every round. after: once, when the last round of a pull has gone, and before the next pull.
// charge: from the trigger to the shot. db: how loud next to a 38 point rifle at 0.
export const GUNS={
  // Kestrel 07. A tank gun with a rifle's manners: one clean crack, then the bolt.
  pike:{
    shot:{db:0,takes:4,make:rnd=>cannon(rnd,{size:2.6,crack:1.25,metal:.34,low:330,seconds:1.5,far:[[.052,.22,3800],[.097,.12,2200]]})},
    after:{db:-15,takes:2,make:rnd=>works(rnd,[[.16,1.5,.8],[.24,1.1,.5],[.44,1.3,.7],[.52,1.8,1,.12]],.95)}
  },
  guns:{shot:{db:-4,takes:4,make:rnd=>bolt(rnd,{pitch:1150,weight:1,seconds:.6})},after:{db:-24,takes:2,make:rnd=>stack([[fade(tone(.7,t=>1900*exp(-t/.5)+300,[1,.3]),.25),.05,.4],[clack(rnd,{size:.8}),.3,.5]])}},
  rack:{shot:{db:-4,takes:4,make:rnd=>launch(rnd,{size:1.1})},after:{db:-20,takes:1,make:rnd=>stack([[ram(rnd,.5,{pitch:140}),.7,.5],[clack(rnd,{size:1.4}),1.25,1]])}},
  // Thunderhead 60. The ground jumps, the barrel slides back over the shoulder, and somebody inside is loading.
  howitzer:{
    charge:{db:-9,takes:1,seconds:.6,make:(rnd,_,seconds=.6)=>stack([[climb(rnd,seconds,{from:120,to:330,strain:.8}),0,1],[ram(rnd,seconds,{pitch:62}),0,.7],[clack(rnd,{size:3,life:.2}),0,.9]],seconds)},
    shot:{db:8,takes:3,make:rnd=>cannon(rnd,{size:7,crack:1.1,punch:1.2,boom:1.7,metal:.4,low:120,seconds:3,push:2.8,far:[[.07,.25,2000],[.16,.2,1300],[.31,.14,800]]})},
    after:{db:-9,takes:2,make:rnd=>stack([[ram(rnd,.55,{pitch:58,hiss:.7}),.12,.7],[clack(rnd,{size:3.4,life:.25}),.72,1],[casing(rnd,4),.95,.6],[slide(rnd,.4,{from:500,to:900}),2.1,.5],[clack(rnd,{size:3,life:.2}),2.5,.8],[clack(rnd,{size:4,life:.3}),2.78,1.1]])}
  },
  autocannon:{shot:{db:-3,takes:5,make:rnd=>cannon(rnd,{size:1.35,crack:1,punch:1.15,boom:.7,metal:.5,low:260,seconds:.7,push:2.8})},after:{db:-20,takes:2,make:rnd=>stack([[casing(rnd,1.8),.12,.7],[clack(rnd,{size:1.8}),.2,.8]])}},
  hullgun:{shot:{db:-12,takes:5,make:rnd=>cannon(rnd,{size:.5,punch:1,boom:.3,metal:.5,low:620,seconds:.26})}},
  mortars:{shot:{db:-1,takes:4,make:rnd=>tube(rnd,{pitch:84})},after:{db:-17,takes:1,make:rnd=>stack([[ram(rnd,.8,{pitch:80}),.4,.5],[clack(rnd,{size:2.6,life:.2}),1.3,1]])}},
  // Longreach 44. You hear it think, then the air splits.
  rail:{
    charge:{db:-9,takes:1,seconds:.6,make:(rnd,_,seconds=.6)=>climb(rnd,seconds,{from:210,to:2300,strain:.5,buzz:.35})},
    shot:{db:7,takes:3,make:rnd=>rail(rnd,{size:4,seconds:2.4})},
    after:{db:-17,takes:2,make:rnd=>stack([[fade(high(white(rnd,1.5),2600),.5,.05),.1,.5],[tick(rnd,2.2),.3,.8],[clack(rnd,{size:1.6,life:.2}),1.2,.7]])}
  },
  overcharge:{
    charge:{db:-5,takes:1,seconds:1.4,make:(rnd,_,seconds=1.4)=>stack([[climb(rnd,seconds,{from:130,to:3100,strain:.9,buzz:.6}),0,1],[climb(rnd,seconds,{from:44,to:120,strain:1}),0,.8]],seconds)},
    shot:{db:10,takes:2,make:rnd=>rail(rnd,{size:6.5,seconds:3.2,scream:7000})},
    after:{db:-13,takes:1,make:rnd=>stack([[fade(high(white(rnd,2.6),1900),.9,.1),.1,.6],[tick(rnd,3.4),.3,1],[clack(rnd,{size:2.2,life:.25}),1.7,.8]])}
  },
  wrist:{shot:{db:-12,takes:5,make:rnd=>cannon(rnd,{size:.6,crack:1.2,punch:.9,boom:.3,metal:.35,low:900,seconds:.24})}},
  // Broadside 12. Ten rounds that run into one long tear, over a motor that has to spin up first.
  rotary:{
    charge:{db:-12,takes:1,seconds:.3,make:(rnd,_,seconds=.3)=>stack([[climb(rnd,seconds,{from:90,to:520,strain:.6}),0,1],[clack(rnd,{size:1.6}),0,.7]],seconds)},
    shot:{db:-6,takes:6,make:rnd=>cannon(rnd,{size:.95,crack:.9,punch:1.25,boom:.45,metal:.3,low:420,seconds:.34,push:3})},
    after:{db:-15,takes:2,make:rnd=>stack([[fade(tone(.9,t=>500*exp(-t/.4)+60,[1,.6,.4,.3]),.3),0,.4],[scatter(rnd,.8,14,{make:()=>casing(rnd,.8),when:i=>i*.045,level:()=>between(rnd,.2,.6)}),.05,.5]])}
  },
  rockets:{shot:{db:-4,takes:5,make:rnd=>launch(rnd,{size:1.3,top:3000})},after:{db:-20,takes:1,make:rnd=>stack([[ram(rnd,.6,{pitch:110}),.5,.5],[clack(rnd,{size:2}),1.2,1]])}},
  ripple:{charge:{db:-11,takes:1,seconds:.5,make:(rnd,_,seconds=.5)=>stack([[ram(rnd,seconds,{pitch:100}),0,.8],[clack(rnd,{size:2.4,life:.2}),seconds-.16,1]],seconds)},shot:{db:-3,takes:5,make:rnd=>launch(rnd,{size:1.5,top:2800})}},
  // Stiletto 05. Small, dry and quick.
  smg:{shot:{db:-8,takes:6,make:rnd=>cannon(rnd,{size:.7,crack:1.15,punch:1,boom:.35,metal:.45,low:760,seconds:.26,push:2.6})}},
  micro:{shot:{db:-9,takes:5,make:rnd=>launch(rnd,{size:.55,seconds:.6,top:5200})}},
  swarm:{shot:{db:-10,takes:6,make:rnd=>launch(rnd,{size:.42,seconds:.5,top:6000})}},
  // The three guns that the crane brings.
  breach:{
    shot:{db:6,takes:3,make:rnd=>{
      const one=()=>cannon(rnd,{size:4.4,crack:1.2,punch:1.5,boom:1.1,metal:.35,low:210,seconds:1.7,push:3.4})
      return stack([[one(),0,1],[one(),.034,.9],[fade(low(crackle(rnd,.5,1400,2),5200),.12),.02,.7]])
    }},
    after:{db:-9,takes:2,make:rnd=>stack([[clack(rnd,{size:2.8,life:.22}),.28,1],[casing(rnd,2.6),.62,.7],[casing(rnd,2.8),.7,.6],[slide(rnd,.26),1.05,.5],[clack(rnd,{size:2}),1.28,.7],[slide(rnd,.26),1.42,.5],[clack(rnd,{size:2}),1.64,.7],[clack(rnd,{size:3.2,life:.26}),1.95,1.2]])}
  },
  cutter:{
    charge:{db:-9,takes:1,seconds:.8,make:(rnd,_,seconds=.8)=>climb(rnd,seconds,{from:300,to:4200,strain:.3,buzz:.2})},
    shot:{db:-2,takes:2,make:rnd=>bolt(rnd,{pitch:3200,weight:1.4,seconds:.8})},
    after:{db:-11,takes:1,make:rnd=>stack([[fade(high(white(rnd,2),1700),.6,.08),0,1],[tick(rnd,2.4),.4,.8]])}
  },
  siege:{
    charge:{db:-6,takes:1,seconds:1,make:(rnd,_,seconds=1)=>stack([[climb(rnd,seconds,{from:240,to:1500,strain:.5}),0,1],[climb(rnd,seconds,{from:60,to:140,strain:1}),0,.8]],seconds)},
    shot:{db:11,takes:1,make:rnd=>stack([[cannon(rnd,{size:9,crack:.9,punch:1.3,boom:1.8,metal:.3,low:90,seconds:3.4,push:3}),0,1],[shape(jet(rnd,3,{top:2200,deep:40,rough:1}),t=>min(1,t/.05)*exp(-t/.9)),.03,.8]])}
  }
}
// Hot metal that cools: ticks, at first many, then few.
export function tick(rnd,seconds){
  return scatter(rnd,seconds,Math.round(seconds*7),{make:()=>ring(.05,[[between(rnd,2400,5200),.03,1],[between(rnd,5200,8800),.018,.6]],knock(rnd,.9)),when:()=>seconds*rnd()**1.7,level:()=>between(rnd,.15,1)})
}

// The hum of a beam that stays on, going round for ever.
export function burn(rnd,seconds=2){
  const x=stack([[drive(tone(seconds,t=>118*(1+.004*sin(t*2*PI*5/seconds)),[1,.8,.7,.6,.5,.4,.34,.3,.26,.2]),2),0,.5],[arcs(rnd,seconds,118),0,.6],[band(white(rnd,seconds),3400,.8),0,.35],[tone(seconds,2310,[.5,.2]),0,.12]],seconds)
  return x
}

// ---- Guns nobody has written a recipe for ----
// The blueprint says enough: kind, damage, rate of fire and speed.
export function guess(spec){
  const heft=min(2.4,max(.32,sqrt(spec.damage/38))),db=min(9,-3+12*Math.log10(heft/.9+.12)),quick=spec.burst>1&&spec.gap<.1
  if(spec.kind==='beam')return {shot:{db:db-1,takes:4,make:rnd=>bolt(rnd,{pitch:1500/heft,weight:heft,seconds:.4+.3*heft})}}
  if(spec.kind==='missile')return {shot:{db:db-1,takes:5,make:rnd=>launch(rnd,{size:.3+1.5*heft*heft,seconds:.5+.4*heft,top:5000/sqrt(heft)})}}
  if(spec.kind==='shell'&&spec.lob)return {shot:{db,takes:4,make:rnd=>tube(rnd,{pitch:96/sqrt(heft)})}}
  if(spec.kind==='shell'&&spec.speed>=240)return {charge:spec.windup?{db:-9,takes:1,seconds:spec.windup,make:(rnd,_,s=spec.windup)=>climb(rnd,s,{from:200,to:2200,buzz:.3})}:null,shot:{db:db+2,takes:3,make:rnd=>rail(rnd,{size:3.4*heft,seconds:1+heft})}}
  return {
    charge:spec.windup?{db:-10,takes:1,seconds:spec.windup,make:(rnd,_,s=spec.windup)=>climb(rnd,s,{from:110,to:420,strain:.7})}:null,
    shot:{db,takes:quick?6:4,make:rnd=>cannon(rnd,{size:2.4*heft*heft+.15,metal:.35,low:320/heft,seconds:quick?.3:.4+.7*heft})},
    after:spec.cooldown>.7&&!quick?{db:-16,takes:2,make:rnd=>works(rnd,[[.18,1.4*heft,.8],[.32,1.7*heft,1,.12]],.8)}:null
  }
}
