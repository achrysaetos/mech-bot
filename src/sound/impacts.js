// What happens at the other end: armour that is hit, ground that is hit, explosions, and parts that come off.
import {white, brown, tone, fall, fade, shape, envelope, drive, low, high, band, stack, tape, loop, echo, blast, jet, between, scatter, clip, level, weave, count, filter} from './dsp.js'

const {exp,sin,PI,abs,min,max,sqrt,floor,round}=Math

// ---- Cuts from the recordings ----
// Some recordings hold several blows. These are the moments when they start.
const BLOWS={'metal-strikes':[0,.57,1.2,1.77],'metal-drum':[0,.53,1.06,1.62]}
// Where the passes are in a recording of arrows, from and to.
const PASS=[[.06,.24],[.5,.7],[.88,1.06],[1.11,1.3]]
// One blow, from the moment it lands. `long` is how much of the original to keep, `rate` below 1 makes it bigger.
export function blow(name,rate=1,{from=0,long=9}={}){
  const x=level(clip(name,{rate,from,to:from+long})),n=min(x.length,count(.25))
  let i=0
  while(abs(x[i])<.15)i++
  for(let k=0;k<n;k++)x[x.length-1-k]*=k/n
  return x.slice(max(0,i-40))
}
export const one=(rnd,name,rate,long=.5)=>{const at=BLOWS[name];return blow(name,rate,{from:at[floor(rnd()*at.length)],long})}
// Any stretch of a recording that goes on for a while, soft at both ends.
export function piece(rnd,name,seconds,rate=1,{rise=.03,out=.2,from=0,to=9}={}){
  const x=clip(name,{from,to}),long=min(x.length/44100,seconds*rate),at=rnd()*(x.length/44100-long),y=level(tape(x.slice(round(at*44100),round((at+long)*44100)),rate)),s=y.length/44100
  return shape(y,t=>min(1,t/rise,(s-t)/out))
}
export const thud=(size,from=170)=>fade(fall(.3+.25*size,from/sqrt(size),46,.03*sqrt(size)),.07*size+.02,.001)

// ---- Steel ----
// Splinters that rain off the plate after the blow: the same hammer, small and quick.
const spall=(rnd,seconds,many,{from=.04,pitch=1.6}={})=>scatter(rnd,seconds,many,{make:()=>one(rnd,'metal-strikes',pitch*between(rnd,.7,1.9),.22),when:()=>from+(seconds-from)*rnd()**1.7,level:t=>rnd()**2*(1-.6*t/seconds)})
// A great hammer on steel. It has one clear note of its own, which armour does not, so most of that goes.
const hammer=rate=>filter(blow('metal-hammer',rate),'peak',3908*rate,5,-15)
// A shell on armour. `size` 1 is a tank shell. Hammers for the edge, a steel tank for the body, a hall for the hull behind it.
// Few layers: more of them blur into the noise of a gun.
function armour(rnd,size,{hull=.35}={}){
  const s=.35+.8*size,at=k=>k*size**-.35*between(rnd,.86,1.16)
  return drive(stack([
    [hammer(at(.58)),0,between(rnd,.7,1)],[one(rnd,'metal-strikes',at(.6)),0,between(rnd,.7,1)],[blow('metal-drop',at(.6)),between(rnd,0,.012),between(rnd,.4,.9)],[blow('metal-anvil',at(between(rnd,.36,.6))),0,.12],
    [one(rnd,'metal-drum',at(.47)),.002,.8],[blow('metal-gate',at(.7),{from:.28}),.005,hull],[thud(size),0,.25],[spall(rnd,s,round(3+6*size)),0,.35]],s),1.2)
}
// Light rounds skip off: a hard tick on the plate and, now and then, a whine that falls away.
function ping(rnd,sings){
  const f=between(rnd,1500,3400),s=sings?.55:.35,at=k=>k*between(rnd,.8,1.3)
  const spin=fade(tone(s,t=>f*(1-.55*t/s)*(1+.012*sin(t*2*PI*between(rnd,34,38))),[1,.35,.2]),.17,.01)
  return stack([[hammer(at(1.25)),0,1],[one(rnd,'metal-strikes',at(1.2),.45),0,between(rnd,.3,.9)],[blow('metal-drop',at(1.3)),0,between(rnd,.2,.8)],[spin,.004,sings?.12:0]],s+.05)
}

// A round that skips off thick plate and is gone: a scrape, and a whine that falls as it tumbles away.
function skip(rnd){
  const f=between(rnd,1900,3100),s=.62,w=between(rnd,26,44),down=between(rnd,.5,.72)
  const spin=shape(tone(s,t=>f*(1-down*t/s)*(1+.03*sin(t*2*PI*w)),[1,.3,.34,.12]),t=>min(1,t/.012)*exp(-t/.17)*(.72+.28*sin(t*2*PI*w)))
  return stack([[blow('metal-drop',between(rnd,1.5,1.9),{long:.12}),0,.7],[fade(blow('metal-scrape',between(rnd,1.7,2.2),{from:.1,long:.3}),.05),0,.5],[spin,.006,.34]],s+.02)
}

// ---- Stone ----
// Concrete and grit: a dull blow and a rain of crumbs.
function rubble(rnd,size){
  const s=.45+.8*size,at=k=>k*size**-.35*between(rnd,.88,1.12)
  return drive(stack([
    [blow('stone-smash',at(.75)),0,1],[thud(size,150),0,.7],[piece(rnd,'stone-crush',min(s,1.4),at(.8)),.01,.6],
    [shape(piece(rnd,'stone-fall',s-.05,at(.9)),t=>exp(-t/(.5*s))),.05,.8]],s),1.4)
}
// Dirt takes the blow without a sound of its own and spits.
const dirt=rnd=>stack([[thud(.35,190),0,.3],[shape(piece(rnd,'stone-crush',.6,between(rnd,.9,1.4),{rise:.003}),t=>exp(-t/.13)),0,1],[blow('stone-smash',between(rnd,1.1,1.5),{long:.25}),0,.4],
  [shape(piece(rnd,'stone-fall',.65,between(rnd,1.1,1.7)),t=>exp(-t/.3)),.03,.8]],.69)

// ---- Fire ----
// An explosion of `metres`: a blow, a fireball that breathes in and out, air that rolls away, and everything it threw coming down again.
function explosion(rnd,metres,colour='fire'){
  const size=1.6+metres*1.15,s=.9+metres*.32,big=sqrt(metres/4)
  const ball=shape(low(brown(rnd,.35*s),t=>260+1500*exp(-t/(.05*metres+.05))),t=>min(1,t/.02)*exp(-t/(.07*metres+.08)))
  const x=[[blast(rnd,{size,crack:1,punch:1.15,boom:1.3,seconds:.75*s,push:3}),0,1],[ball,.01,4],
    [blow('stone-smash',between(rnd,.5,.65)/big),0,.7],
    [envelope(piece(rnd,'thunder-near',s,between(rnd,.7,.9)/big,{out:.5*s,to:.8+s}),[[0,0],[.12*s,.5],[.4*s,1]]),0,.8],
    [envelope(piece(rnd,'stone-fall',s*.85,between(rnd,.7,.95)),[[0,0],[.25*s,1],[.8*s,.4]]),.1*s,.8],
    [spall(rnd,s,round(2+metres*1.5),{from:.2*s,pitch:1}),0,.35]]
  if(colour!=='fire')x.push([shape(piece(rnd,'electric-weld',.9,between(rnd,.55,.9)),t=>exp(-t/.4)),.01,1.2],[fade(tone(.6,t=>1800*exp(-t/.12)+90,[1,.6,.4,.3]),.13),0,.2])
  return shape(drive(echo(stack(x,s),[[.061,.2,1800],[.13,.13,1000]],s),1.7,.1),t=>min(1,(s-t)/(.45*s)))
}

// ---- Steel that gives ----
// Steel dragged over steel, thick or thin. It catches and slips on the way.
function drag(rnd,name,seconds,rate,{bend=.15}={}){
  const w=between(rnd,5,8),p=rnd()*6,x=clip(name)
  return level(shape(tape(x,t=>rate*(1+bend*sin(t*w+p)),min(seconds,.85*x.length/44100/rate)),(s=>t=>(.7+.3*sin(t*w*3.1+p))*min(1,t/.025,(s-t)/.12))(min(seconds,.85*x.length/44100/rate))))
}
// Metal torn in two: a blow, a shriek as the last of it holds on, and the part hits the floor.
function tear(rnd,size){
  const s=1.45+size,lands=.6+.55*size,big=sqrt(size),at=k=>k/big*between(rnd,.9,1.1)
  return drive(stack([[armour(rnd,size),0,.45],
    [drag(rnd,'metal-scrape',lands+.15,at(.8)),.02,1],[drag(rnd,'metal-scrape',lands+.15,at(.45)),.02,.8],[drag(rnd,'metal-screech',lands+.15,at(.52)),.03,1.3],[drag(rnd,'metal-creak',lands,at(.3)),.05,.5],
    [armour(rnd,.9*size),lands,.5],[one(rnd,'metal-drum',at(.6)),lands+.24*big,.4],[one(rnd,'metal-strikes',at(.7)),lands+.27*big,.3],[one(rnd,'metal-strikes',at(.85)),lands+.41*big,.2]],s),1.5)
}
// Heat on steel: it spits and hisses.
const sear=rnd=>stack([[shape(piece(rnd,'heat-sizzle',.68,between(rnd,.7,1.05),{rise:.004}),t=>exp(-t/.4)),0,1],[shape(piece(rnd,'heat-sizzle',.6,between(rnd,1.1,1.5),{rise:.004}),t=>exp(-t/.2)),0,.7],[shape(piece(rnd,'electric-weld',.4,between(rnd,.8,1.2),{rise:.004}),t=>exp(-t/.09)),0,.5]],.69)

export const IMPACTS={
  ping:{db:-19,takes:7,make:(rnd,i)=>ping(rnd,i%3===0)},
  skip:{db:-15,takes:6,make:rnd=>skip(rnd)},
  hit:{db:-10,takes:5,make:rnd=>armour(rnd,.55)},
  clang:{db:-3,takes:4,make:rnd=>armour(rnd,1.05)},
  crush:{db:6,takes:3,make:rnd=>stack([[armour(rnd,1.9,{hull:.45}),0,1],[blow('stone-smash',between(rnd,.55,.7)),.05,.5],[one(rnd,'metal-drum',between(rnd,.36,.42)),between(rnd,.12,.17),.4]])},
  // The shield is one great plate held away from the body, so it rings like a gong.
  shield:{db:0,takes:3,make:rnd=>{
    const at=k=>k*between(rnd,.9,1.1)
    return drive(stack([[blow('metal-anvil',at(.3)),0,.8],[blow('metal-anvil',at(.2)),0,.6],[one(rnd,'metal-strikes',at(.42)),0,.9],[hammer(at(.55)),0,.4],[blow('metal-gate',at(.5),{from:.28}),.004,.4],[one(rnd,'metal-drum',at(.4)),0,.4],[thud(1),0,.2]],1.9),1.2)
  }},
  sear:{db:-7,takes:4,make:rnd=>sear(rnd)},
  dirt:{db:-16,takes:5,make:rnd=>dirt(rnd)},
  rubble:{db:-6,takes:4,make:rnd=>rubble(rnd,1)},
  bang:{db:-3,takes:5,make:rnd=>explosion(rnd,1.8)},
  burst:{db:2,takes:4,make:rnd=>explosion(rnd,4)},
  boom:{db:7,takes:3,make:rnd=>explosion(rnd,7.5)},
  plasma:{db:4,takes:3,make:rnd=>explosion(rnd,4.5,'plasma')},
  // Blocks of a wall break out and fall.
  crumble:{db:1,takes:4,make:rnd=>{
    const at=k=>k*between(rnd,.85,1.15)
    return drive(stack([[blow('stone-smash',at(.55)),0,1],[piece(rnd,'stone-crush',1.6,at(.55),{out:.6}),.02,.9],[piece(rnd,'stone-fall',1.6,at(.75),{out:.5}),.12,.9],
      [scatter(rnd,1.8,5,{make:()=>low(blow('stone-smash',between(rnd,.6,1)),2500),when:()=>.18+1.1*rnd(),level:()=>between(rnd,.2,.6)}),0,.8],[fade(low(brown(rnd,1.8),160),.4,.02),.03,1.5]],1.85),1.5)
  }},
  // A tower leans: concrete that grinds, steel inside it that gives, all slowly getting faster.
  topple:{db:0,takes:2,make:rnd=>{
    const s=2.5,u=t=>min(1,t/s),at=k=>k*between(rnd,.92,1.08)
    return drive(stack([[drag(rnd,'metal-creak',2.4,at(.35)),0,1],[drag(rnd,'metal-creak',2.4,at(.26)),between(rnd,.3,.6),.9],[drag(rnd,'metal-creak',1.2,at(.5)),1.2,.7],[drag(rnd,'metal-screech',1.3,at(.45)),1.15,.4],
      [shape(piece(rnd,'stone-fall',s,.8,{out:.05}),t=>.25+.75*u(t)),0,.7],[shape(piece(rnd,'stone-crush',s,.7,{out:.05}),t=>.1+.6*u(t)**2),0,.8],[shape(low(brown(rnd,s),130),t=>.2+u(t)**2),0,.5],
      [one(rnd,'metal-drum',at(.4)),0,.4],[one(rnd,'metal-drum',at(.45)),at(.8),.35],[one(rnd,'metal-drum',at(.5)),at(1.6),.45]],s),1.3)
  }},
  // And comes down: nothing in the game but a reactor is bigger.
  crash:{db:11,takes:2,make:rnd=>{
    const s=4.6,at=k=>k*between(rnd,.9,1.1)
    return drive(stack([[blast(rnd,{size:8,crack:.35,punch:1.3,boom:1.6,seconds:3,push:3}),0,.8],[blow('stone-smash',at(.4)),0,1.2],[drag(rnd,'metal-scrape',2,at(.5)),.1,.4],[blow('stone-smash',at(.5)),.2,1],[blow('metal-bang',at(.4)),.31,.8],
      [piece(rnd,'stone-crush',3,at(.6),{out:1.6}),.05,1],[piece(rnd,'stone-fall',4,at(.7),{out:2}),.25,1.2],[piece(rnd,'thunder-near',s,.7,{out:3,to:3}),0,.9],[one(rnd,'metal-drum',at(.45)),between(rnd,.7,1),.6],
      [scatter(rnd,s,12,{make:()=>blow('stone-smash',between(rnd,.5,1.1)),when:()=>.3+3.4*rnd()**1.6,level:t=>between(rnd,.15,.6)*(1-t/6)}),0,1]],s),1.6)
  }},
  tear:{db:5,takes:3,make:rnd=>tear(rnd,1)},
  snap:{db:-3,takes:3,make:rnd=>tear(rnd,.45)},
  // The reactor goes: a breath in, then all of it at once, and the wreck rains down.
  reactor:{db:13,takes:1,make:rnd=>{
    const suck=shape(band(white(rnd,.45),t=>300+5200*(t/.45)**2,1.2),t=>(t/.45)**3),s=6
    return drive(stack([[suck,0,.4],[explosion(rnd,12),.45,1.3],[hammer(.34),.45,.6],[one(rnd,'metal-drum',.3),.45,.7],[blow('stone-smash',.36),.47,.8],[explosion(rnd,5),.95,.5],[explosion(rnd,3.4),1.32,.35],
      [piece(rnd,'thunder-near',5.4,.62,{rise:.3,out:3}),.55,1],[piece(rnd,'stone-fall',4.4,.66,{rise:.8,out:1.5}),1.2,1.1],[scatter(rnd,s,8,{make:()=>rnd()<.5?one(rnd,'metal-drum',between(rnd,.4,.8)):blow('stone-smash',between(rnd,.5,.9)),when:()=>1.6+3.4*rnd(),level:()=>between(rnd,.15,.5)}),0,1]],s),1.2)
  }},
  // A shot that goes past your head: a snap, then the air closes behind it.
  whizz:{db:-15,takes:5,make:(rnd,i)=>{
    const x=level(clip('air-whizz',{from:PASS[i%4][0],to:PASS[i%4][1],rate:between(rnd,.45,.62)})),n=x.length/44100
    return stack([[fade(high(white(rnd,.02),3200),.0022),.02,.25],[shape(x,t=>min(1,t/.012,(n-t)/.1)),0,1]])
  }},
  // A small shell that bursts in the air: all edge, no ground.
  flak:{db:-6,takes:4,make:rnd=>stack([[blast(rnd,{size:1.5,crack:1.1,punch:1,boom:1,seconds:.7}),0,1],[piece(rnd,'thunder-near',.75,between(rnd,1.1,1.5),{rise:.004,out:.5,to:1.4}),.01,.9],[spall(rnd,.7,8,{pitch:1.8}),0,.3]],.8)}
}
// Shots in flight, going round.
export const FLIGHT={
  motor:{db:-10,loops:true,make:rnd=>loop(stack([[weave(rnd,level(clip('jet-pass')),3,.6),0,1],[weave(rnd,level(clip('rocket-woosh')),3,.4),0,.6],[jet(rnd,3,{top:2200,deep:110,rough:.9}),0,.25]]),.5)},
  shell:{db:-13,loops:true,make:rnd=>loop(stack([[weave(rnd,level(clip('jet-pass',{rate:1.2})),3,.5),0,.6],[band(white(rnd,3),t=>1050+90*sin(t*4),14),0,1.4],[band(white(rnd,3),t=>1590+120*sin(t*4+1),16),0,.6]]),.5)}
}
