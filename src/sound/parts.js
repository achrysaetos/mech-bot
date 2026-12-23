// Building blocks that guns, mechs and machines share: clacks, rams, casings, shots, launches, charges. Interface: README.md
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
// A rocket leaves its tube: a pop, then the motor tears away.
export function launch(rnd,{size,seconds=.9,top=3600}){
  const pop=blast(rnd,{size:size*.7,crack:.5,punch:.9,boom:.5,seconds:min(seconds,.35)})
  const away=shape(jet(rnd,seconds,{top,deep:90/sqrt(size),rough:.8}),t=>min(1,t/.02)*exp(-t/(.19+.09*size)))
  const hiss=fade(high(white(rnd,seconds),3400),.16)
  return stack([[pop,0,.9],[low(away,t=>top*exp(-t/.4)+500),.008,1.1],[hiss,.004,.22]],seconds)
}
// A mortar tube: hollow, because the whole tube speaks.
export function tube(rnd,{pitch=92,seconds=.8}){
  const p=pitch*between(rnd,.96,1.04)
  return drive(stack([
    [ring(seconds,[[p,.42,1],[p*2.02,.26,.6],[p*3.05,.17,.42],[p*4.1,.1,.25]],knock(rnd,.1)),0,2.4],
    [blast(rnd,{size:2.2,crack:.35,punch:.8,boom:.7,seconds:min(seconds,.6)}),0,.9],[fade(low(white(rnd,.3),1500),.06),0,.35]],seconds),1.8)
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
