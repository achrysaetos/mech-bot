// Building blocks that guns, mechs and machines share: clacks, rams, casings, shots, launches, charges. Interface: README.md
import {RATE, white, brown, crackle, tone, fall, ring, plate, knock, fade, envelope, shape, drive, low, high, band, stack, echo, blast, jet, draw, between, glide, mix, silence, scatter, clip, level, weave, tape} from './dsp.js'

const {exp,sin,PI,min,max,sqrt,pow,floor,round}=Math,clamp=(n,lo=0,hi=1)=>max(lo,min(hi,n))

// ---- Recordings that hold several hits ----
// Where each hit starts, in seconds, and how long it lasts until the next one.
const HITS={
  'gun-bolt':[[.335,.13],[.795,.13],[.565,.12],[.735,.06]],
  'gun-pump':[[.045,.19],[.42,.27]],
  'metal-forge':[[0,.18],[.188,.18],[.376,.18],[.564,.18]],
  'metal-drop':[[0,.35]],
  'metal-gate':[[.3,1.2],[.57,1.2]],
  'gun-shells':[[.012,.2],[.22,.16],[.39,.21],[.685,.2],[.895,.17],[1.075,.2]]
}
// One of them, at a peak of 1, never quite the same twice.
export function hit(rnd,name,rate=1,long=9){
  const [from,till]=HITS[name][floor(rnd()*HITS[name].length)],x=level(clip(name,{from,to:from+min(long,till),rate:rate*between(rnd,.93,1.07)}))
  const n=min(x.length,300)
  for(let i=0;i<n;i++)x[x.length-1-i]*=i/n
  return x
}

// ---- Parts that guns share ----
// Steel on steel inside a gun: a bolt, a breech, a clamp. Bigger is deeper and rings longer: .3 a switch, 1 a rifle bolt, 3 a howitzer's breech, 6 the clamp of a dock crane.
export function clack(rnd,{size=1,hard=.7,life=.09,dirt=.5}={}){
  const big=clamp((size-.9)/2.4),k=sqrt(size),seconds=.07+life*3.4,dies=(x,time)=>shape(x,t=>exp(-max(0,t-.02)/time))
  const layers=[[dies(hit(rnd,size<1.6||rnd()<.5?'gun-bolt':'gun-pump',1.12/size**.42),.04+life),0,mix(1,.3+.5*dirt,big)]]
  if(size>.7){
    layers.push([dies(hit(rnd,'metal-forge',1.05/k),.05+life*1.1),.002,mix(.25,1,big)])
    layers.push([fade(fall(seconds,230/k,104/k,.012*k),.024*k,.002),0,mix(.12,.4,big)])
  }
  // It lands first and locks a moment later.
  if(size<=1.9)layers.push([dies(hit(rnd,'gun-bolt',1/size**.35),.03+life*.7),between(rnd,.026,.044)*k,.45])
  else{
    layers.push([dies(high(hit(rnd,'metal-gate',1.6/k),70),.08+life*1.5),.004,.8*big])
    layers.push([dies(hit(rnd,'metal-drop',1.1/k),.05+life*.8),.03*k*between(rnd,.8,1.2),.4+.5*dirt])
  }
  const x=drive(low(stack(layers,seconds),glide(2600,15000,hard)),mix(2.6,1.5,big)),n=min(x.length,1200)
  for(let i=0;i<n;i++)x[x.length-1-i]*=i/n
  return x
}
// Two or three clacks in a row, as [time, size, level].
export const works=(rnd,hits,seconds)=>stack(hits.map(([at,size,level,life=.08])=>[clack(rnd,{size,life}),at,level]),seconds)
// A piece of a recording that goes on for a while, from any place in it. Short ones are woven longer.
const stretch=(rnd,name,seconds,{rate=1,from=0,to=Infinity}={})=>{
  const x=clip(name,{from,to}),need=seconds*(typeof rate==='function'?max(rate(0),rate(seconds/2),rate(seconds)):rate)+.05,spare=x.length/RATE-need,at=round(max(0,spare)*rnd()*RATE)
  return level(tape(spare>0?x.slice(at,at+round(need*RATE)):weave(rnd,x,need,min(1.1,x.length/RATE*.85)),rate,seconds))
}
// Metal sliding on metal, or a shell going home.
export function slide(rnd,seconds,{from=900,to=1700,rough=60}={}){
  const pace=f=>clamp((f/1100)**.55,.4,1.35),u=t=>min(1,t/seconds),grit=low(crackle(rnd,seconds,rough*4,2),2400)
  return shape(stack([[stretch(rnd,'metal-slide',seconds,{rate:t=>mix(pace(from),pace(to),u(t))}),0,.55],[grit,0,.5]],seconds),t=>sin(PI*u(t))**.5)
}
// Hydraulics: oil through a valve, a pump that works, and steel that groans under the load.
export function ram(rnd,seconds,{pitch=90,hiss=.5}={}){
  const k=clamp(pitch/120,.45,1.3),u=t=>t/seconds
  const pump=stretch(rnd,'machine-gantry',seconds,{rate:t=>k*(1.1-.12*u(t)),from:.2,to:1.5}),groan=stretch(rnd,'metal-slide',seconds,{rate:t=>k*(.85-.1*u(t))})
  return shape(stack([[pump,0,.3],[groan,0,.75],[band(white(rnd,seconds),t=>2300+700*sin(t*23),.7),0,.16*hiss]],seconds),t=>min(1,t/.04)*min(1,(seconds-t)/.07))
}
// A brass case or a shell casing that falls on the floor. Size 1 is a 30 mm case, 4 one as big as a barrel.
export function casing(rnd,size=1){
  const k=sqrt(size),rate=.62/size**.62,big=clamp((size-1.4)/2)
  const at=[0,.21,.33,.4,.44].map(t=>t*k*between(rnd,.9,1.1))
  return stack(at.flatMap((t,i)=>{
    const g=pow(.62,i),bell=ring(.8*k,plate(rnd,{low:760/size,life:.42*k,count:9,ratio:1.7,bright:.55,dull:.4}),knock(rnd,.45))
    return [[hit(rnd,'gun-shells',rate),t,.8*g],[level(bell),t,.2*g],...big?[[hit(rnd,'metal-drop',.9/k),t,.7*big*g]]:[]]
  }))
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
// A real shot as one layer, at a peak of 1. It dies to a third in `time` after `hold`.
export function report(rnd,name,{rate=1,time=.5,hold=.08,from=0,top=0}={}){
  const x=fade(clip(name,{from,rate:rate*between(rnd,.94,1.06)}),time,.001,hold)
  return level(top?low(x,top):x)
}
// A powder gun. `size` as in blast(), `metal` how much of the gun itself you hear, `crack` the shot breaking the sound barrier.
export function cannon(rnd,{size,crack=1,punch=1,boom=1,metal=.3,low:deep=300,seconds,push,far=[]}){
  const shot=blast(rnd,{size:size*between(rnd,.94,1.06),crack,punch,boom,seconds,push})
  const gun=ring(.5,plate(rnd,{low:deep,life:.28,count:14,bright:.6}),knock(rnd,.6))
  return echo(stack([[shot],[gun,.002,metal]]),far)
}
// Magnets instead of powder: no roll, just a crack, a falling scream and the rails ringing.
export function rail(rnd,{size,seconds,scream=5200}){
  const shot=blast(rnd,{size:size*.5,crack:2.2,punch:.9,boom:1.1,seconds,push:3})
  const tear=fade(high(tone(seconds,t=>scream*exp(-t/.09)+190,[1,.7,.5,.4,.3,.2]),160),.11)
  const rails=ring(seconds,plate(rnd,{low:410,life:1.5,count:20,ratio:2.6,bright:.85,dull:.35}),knock(rnd,.95))
  const spark=fade(arcs(rnd,.5,170),.12)
  return drive(stack([[shot,0,1.5],[tear,0,.42],[rails,.001,.16],[spark,.012,.5],[fade(fall(seconds,120,31,.07),.32),0,1.1]],seconds),1.7)
}
// A heavy energy gun: a slammed door of ions that slides down in pitch.
export function bolt(rnd,{pitch=900,seconds=.55,weight=1}){
  const body=fade(tone(seconds,t=>pitch*exp(-t/.07)+92/weight,[1,.8,.55,.4,.3,.22,.15]),.085*weight+.02,.0015)
  const ion=fade(band(white(rnd,seconds),t=>4200*exp(-t/.06)+700,1.1),.07)
  return drive(stack([[body,0,.75],[ion,0,.9],[fade(arcs(rnd,.3,130),.06),.004,.5],[fade(fall(seconds,190,46,.03),.12*weight),0,1.2],[high(knock(rnd,.95),1800),0,1.1]],seconds),2.3)
}
// A rocket leaves its tube: a cough of powder that rolls away, and a motor that tears off with it.
export function launch(rnd,{size,seconds=.9,top=3600}){
  const k=size**.3,dies=.3+.09*size,motor=level(clip('rocket-woosh',{from:between(rnd,.12,.24),rate:.51/k*between(rnd,.92,1.1)}))
  const x=stack([
    [report(rnd,'blast-field',{rate:.72/k,time:.14+.15*size,hold:.03,top:top*.62,from:.03}),0,.8],
    [shape(motor,t=>min(1,t/.03)*exp(-max(0,t-.2)/dies)),.02,1],
    [fade(low(jet(rnd,min(seconds,.7),{top:top*.5,deep:90/sqrt(size),rough:.9}),top*.4),.1+.06*size,.02),.01,.22]],seconds),n=round(.12*RATE)
  for(let i=0;i<n;i++)x[x.length-1-i]*=i/n
  return x
}
// A mortar tube: hollow, because the whole tube speaks.
export function tube(rnd,{pitch=92,seconds=.8}){
  const p=pitch*between(rnd,.96,1.04),k=pitch/88
  return drive(stack([
    [ring(seconds,[[p,.34,1],[p*2.02,.22,.6],[p*3.05,.15,.42],[p*4.1,.09,.25]],knock(rnd,.1)),0,1.1],
    [report(rnd,'blast-mortar',{rate:.78*k,time:.2,hold:.05}),0,1],[report(rnd,'blast-field',{rate:.8*k,time:.24,from:.03,top:2600}),.01,.4],
    [blast(rnd,{size:2.2,crack:.35,punch:.8,boom:.5,seconds:min(seconds,.5)}),0,.4]],seconds),1.4)
}

// ---- Charges ----
// It climbs until the shot goes. `strain` is how hard it is working at the end.
export function climb(rnd,seconds,{from,to,strain=.4,buzz=0}){
  const u=t=>min(1,t/seconds),song=tone(seconds,t=>glide(from,to,u(t)**1.35),[1,.5,.34,.2,.14,.09])
  const second=tone(seconds,t=>glide(from,to,u(t)**1.35)*1.503,[.5,.2,.1]),air=band(white(rnd,seconds),t=>glide(from*2,to*2.4,u(t)),3)
  return shape(stack([[drive(song,1+strain*3),0,.5],[second,0,.3],[air,0,.5],[buzz?arcs(rnd,seconds,90):silence(.01),0,buzz]],seconds),t=>(.12+.88*u(t)**1.6)*min(1,t/.03)*min(1,(seconds-t)/.012))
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
