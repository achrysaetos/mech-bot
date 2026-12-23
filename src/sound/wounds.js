// What broken machinery sounds like: hits that go in, plates that tear off, pieces that fail, guns that jam, joints that grind.
// One heavy cause for each sound, short and dry. How bad it is comes from the level that score.js and moments.js give it.
import {white, pink, fall, ring, knock, fade, shape, drive, low, high, band, stack, loop, scatter, blast, between, clip, level, weave} from './dsp.js'
import {blow, one, piece, thud} from './impacts.js'
import {arcs, ram} from './parts.js'

const {exp,sin,min,PI}=Math
const about=(rnd,k)=>k*between(rnd,.93,1.07)
const short=(x,time,hold=0)=>fade(x,time,.001,hold)
const deaf=(x,top)=>level(low(x,top))
// Oil under two hundred bars finds a way out.
const spurt=(rnd,seconds,rate=1)=>shape(piece(rnd,'steam-burst',seconds,rate,{rise:.004,out:.05}),t=>exp(-t/(.42*seconds)))
// Steel that is hollow: the inside of a leg or a gun. And the edge of a plate or a pin that strikes.
const hull=(rnd,rate,time)=>short(blow('metal-bang',about(rnd,rate)),time)
const edge=(rnd,rate,time)=>short(one(rnd,'metal-strikes',about(rnd,rate)),time)
// A forged piece that drops into its place.
const pin=(rnd,rate,time)=>short(blow('metal-drop',about(rnd,rate)),time)
// The bolt of a gun as big as a car: pulled back, or run home.
const bolt=(rnd,rate,time,from=.4)=>short(blow('gun-pump',about(rnd,rate),{from,long:.35}),time)
// Dry steel on dry steel, and a frame that groans under its load. Never with a gliding pitch: that is a spring in a cartoon.
const grind=(rnd,seconds,rate=.5)=>piece(rnd,'metal-scrape',seconds,about(rnd,rate),{rise:.02,out:.4*seconds})
const groan=(rnd,seconds,rate=.5)=>piece(rnd,'machine-creak',seconds,about(rnd,rate),{rise:.03,out:.35*seconds,to:1.6})
const tearing=(rnd,seconds,rate=.5)=>piece(rnd,'metal-slide',seconds,about(rnd,rate),{rise:.01,out:.3*seconds,from:.35})

// ---- A shot that goes in ----
// No plate, so nothing rings. A dull blow in a hollow body, something in it crunches, oil spits, loose pieces fall about.
function gut(rnd,size){
  const s=.42+.5*size,k=size**-.28
  return drive(stack([
    [fade(deaf(blow('metal-bang',about(rnd,.6*k)),1100),.11*size**.3,.002),0,1],[short(deaf(blow('metal-smash',about(rnd,.6*k)),2300),.1),.018,.6],
    [shape(piece(rnd,'water-mud',.3+.12*size,about(rnd,.8*k),{rise:.006}),t=>exp(-t/.13)),.02,.7],[low(spurt(rnd,.2+.15*size,.6),4200),.04,.14],
    [shape(deaf(piece(rnd,'metal-rattle',.35+.3*size,about(rnd,.48*k)),3000),t=>exp(-t/(.12+.1*size))),.06,.32],[thud(size,120),0,.35]],s),1.7)
}

// ---- What a joint says when weight comes on it ----
// It has play: the leg drops into it and the pin strikes twice. Then dry steel grinds until the weight is off.
const knee=rnd=>drive(stack([[hull(rnd,.62,.05),0,.6],[edge(rnd,.55,.06),0,.4],...(gap=>[[hull(rnd,.5,.1),gap,.8],[edge(rnd,.42,.1),gap,.6]])(between(rnd,.08,.11)),
  [tearing(rnd,.7),.05,1.4],[grind(rnd,.6),.1,.8]],.8),1.5)
// The biggest bearing of the body: it only moans, deep and slow.
const hip=rnd=>drive(stack([[groan(rnd,.95,.42),0,1],[tearing(rnd,.8,.42),.05,.5],[hull(rnd,.45,.12),.03,.7]],1),1.4)
// A small one, close to the floor: it squeals under the foot.
const ankle=rnd=>stack([[edge(rnd,.75,.05),0,.8],[hull(rnd,.85,.05),.01,.7],[piece(rnd,'metal-screech',.4,about(rnd,.42),{rise:.03,out:.25}),.03,.7],[tearing(rnd,.35,.7),.03,.6]],.5)
// Nothing holds any more. The leg is a post with loose steel on it.
const post=rnd=>drive(stack([[hull(rnd,.44,.16),0,1],[edge(rnd,.42,.14),0,.8],[short(blow('metal-shed',about(rnd,.45)),.1),.03,.5],[short(blow('metal-chain',about(rnd,.5)),.12),.09,.3],
  [hull(rnd,.56,.08),between(rnd,.15,.2),.7],[grind(rnd,.45,.42),.06,.6],[thud(.9,120),0,.4]],.85),1.6)

export const WOUNDS={
  // ---- Shots: into open machinery, by what they weigh ----
  nick:{db:-17,takes:5,make:rnd=>gut(rnd,.35)},
  gut:{db:-8,takes:4,make:rnd=>gut(rnd,.8)},
  maul:{db:1,takes:3,make:rnd=>gut(rnd,1.8)},

  // ---- Armour that goes ----
  // Bolts let go one after the other, and what they held tears off the hull.
  breach:{db:3,takes:3,make:rnd=>drive(stack([[hull(rnd,.5,.14),0,.7],[edge(rnd,.7,.06),0,.8],[edge(rnd,.8,.05),between(rnd,.07,.1),.7],[edge(rnd,.75,.06),between(rnd,.17,.22),.9],
    [tearing(rnd,.8,.55),.02,1],[tearing(rnd,.7,.38),.05,.8],[piece(rnd,'metal-screech',.6,about(rnd,.42),{rise:.02,out:.3}),.04,.45],[grind(rnd,.7,.42),.06,.5],[short(blow('metal-gate',about(rnd,.55),{from:.28}),.3),.24,.5]],1.1),1.6)},
  // Tonnes of plate on concrete: flat, then twice more on its edge.
  plate:{db:-1,takes:3,make:rnd=>{
    const next=between(rnd,.26,.34),slab=k=>stack([[short(blow('metal-shed',about(rnd,.5*k)),.12),0,.8],[edge(rnd,.45*k,.2),0,1],[short(blow('metal-gate',about(rnd,.6*k),{from:.28}),.3),.004,.6]])
    return drive(stack([[slab(1),0,1],[short(blow('stone-smash',about(rnd,.62)),.2),0,.6],[thud(1.6,110),0,.4],[slab(1.25),next,.45],[slab(1.4),next*1.55,.25]],1.5),1.4)
  }},

  // ---- Pieces that fail ----
  // A line bursts, and the joint behind it has no more oil.
  burst:{db:-3,takes:3,make:rnd=>stack([[short(blow('whip-crack',about(rnd,.6)),.03),0,.6],[hull(rnd,.7,.08),0,.8],[low(spurt(rnd,.85,.7),8000),.008,1],[shape(piece(rnd,'steam-vent',.8,about(rnd,.6),{rise:.01}),t=>exp(-t/.28)),.02,.7],[shape(piece(rnd,'water-mud',.5,about(rnd,1.2),{rise:.004}),t=>exp(-t/.16)),.03,.4]],.9)},
  // It grinds, and stands.
  seize:{db:-1,takes:2,make:rnd=>{
    const s=.46,cut=x=>shape(x,t=>min(1,(s-t)/.015))
    return drive(stack([[cut(piece(rnd,'metal-scrape',s,about(rnd,.48),{out:.01})),0,.8],[cut(piece(rnd,'metal-slide',s,about(rnd,.5),{out:.01,from:.3})),0,1],[hull(rnd,.42,.16),s-.01,1.2],[edge(rnd,.42,.16),s-.01,1],[thud(1,130),s-.01,.4],[groan(rnd,.55,.5),s+.06,.5]],1.1),1.6)
  }},
  // The tube of a gun splits: a hammer on a pipe, and the pipe is no longer clean.
  barrel:{db:0,takes:2,make:rnd=>drive(stack([[short(blow('metal-hammer',about(rnd,.4)),.16),0,.8],[short(blow('metal-hammer',about(rnd,.31)),.22),.004,.6],[hull(rnd,.6,.2),0,1],[edge(rnd,.5,.2),.002,1],[short(blow('whip-crack',about(rnd,.7)),.05),0,.6],[tearing(rnd,.4,.6),.05,.45],[thud(.9),0,.3]],1),1.6)},
  // The core splits and the coolant boils off.
  radiator:{db:-5,takes:2,make:rnd=>stack([[hull(rnd,.8,.09),0,1],[short(blow('metal-smash',about(rnd,.8)),.08),.01,.4],[shape(level(weave(rnd,clip('steam-jet',{rate:.55}),1.8)),t=>min(1,t/.02)*exp(-t/.6)),.03,.8],
    [spurt(rnd,1.2,.5),.02,.8],[shape(level(band(pink(rnd,1.7),520,.6)),t=>min(1,t/.03)*exp(-t/.4)),.03,.4]],1.8)},
  // The wheel jumps its bearing and beats itself to a stop, each blow later than the last.
  gyro:{db:-6,takes:1,make:rnd=>drive(stack([[shape(piece(rnd,'metal-screech',1.2,.42),t=>exp(-t/.4)),0,.7],
    ...[0,.13,.28,.46,.69,1].map((t,i)=>[stack([[edge(rnd,.55-.03*i,.1)],[pin(rnd,.55-.03*i,.09)]]),t,1-.08*i])],1.35),1.5)},
  // Glass as thick as a hand: it cracks dull, and the splinters come after.
  glass:{db:-9,takes:2,make:rnd=>{
    const shard=()=>{const f=between(rnd,2300,7600);return ring(.22,[[f,between(rnd,.06,.2),1],[f*between(rnd,1.4,1.7),.08,.6],[f*between(rnd,2.2,2.7),.05,.4]],knock(rnd,.95))}
    return stack([[hull(rnd,1.2,.04),0,.8],[short(high(white(rnd,.12),1700),.014),0,.6],[short(high(white(rnd,.12),2300),.02),.045,.4],
      [level(scatter(rnd,1.1,46,{make:shard,when:()=>.01+rnd()**2.4*.8,level:t=>between(rnd,.2,1)*exp(-t/.3)})),0,.6]],1.1)
  }},
  // A blade comes loose in the nozzle, goes round and is spat out, and the flame goes with it.
  nozzle:{db:0,takes:2,make:rnd=>drive(stack([[short(blow('metal-smash',about(rnd,.5)),.2),0,.8],[thud(1,140),0,.5],...[0,.08,.17,.25].map((t,i)=>[edge(rnd,.5+.08*i,.06),t,.9-.1*i]),
    [piece(rnd,'metal-screech',.7,about(rnd,.45),{rise:.02,out:.5}),.03,.8],[shape(level(clip('jet-launch',{rate:.6,from:.2,to:1})),t=>exp(-t/.25)),0,1]],1.15),1.5)},
  // It misses two strokes: the hull drops, and what turns in it nearly stands before it catches again.
  reactor:{db:1,takes:2,make:rnd=>{
    const miss=(at,much)=>[[fade(fall(.6,88,34,.05),.13,.002),at,.8*much],[hull(rnd,.36,.16),at,much],[short(deaf(blow('metal-gate',.42,{from:.28}),1600),.28),at,.6*much]]
    const run=shape(piece(rnd,'engine-truck',1.6,.6,{rise:.02,out:.4}),t=>exp(-t/.13)+.8*exp(-(((t-.42)/.1)**2))+.7*min(1,(t/1.1)**4))
    return drive(stack([...miss(0,1),...miss(between(rnd,.38,.44),.75),[run,0,1],[short(arcs(rnd,.5,70),.2),.02,.25]],1.7),1.5)
  }},

  // ---- Guns ----
  // The bolt runs into a round that lies across the breech. The trigger still clicks.
  jam:{db:-2,takes:2,make:rnd=>stack([[pin(rnd,.5,.12),0,1],[edge(rnd,.45,.1),0,.8],[bolt(rnd,.42,.1),0,.6],[pin(rnd,.65,.06),.07,.8],[hull(rnd,.5,.08),.07,.7],[bolt(rnd,.95,.03),.27,.4],[bolt(rnd,.95,.03),.42,.35]],.55)},
  // The arm swings the gun against something hard, .34 s in, and what is loose in it jumps.
  knock:{db:-5,takes:3,make:rnd=>stack([[ram(rnd,.34,{pitch:78,hiss:.6}),0,.3],[hull(rnd,.45,.1),.34,1],[edge(rnd,.5,.09),.34,.8],[bolt(rnd,.5,.1,0),.35,.7],[tearing(rnd,.25,.6),.36,.3]],.75)},
  // The round flies out and the bolt runs home.
  clear:{db:-3,takes:2,make:rnd=>stack([[bolt(rnd,.52,.1,0),0,.5],[pin(rnd,.5,.14),.2,1],[edge(rnd,.5,.12),.2,.8],[bolt(rnd,.42,.12),.2,.5]],.75)},
  // The igniter of a rocket that stays in its tube.
  dud:{db:-13,takes:4,make:rnd=>stack([[shape(piece(rnd,'heat-sizzle',.26,about(rnd,.9),{rise:.01,out:.03}),t=>exp(-t/.14)),0,1],[bolt(rnd,.8,.03),.2,.7]],.36)},

  // ---- Thrusters ----
  // Two backfires and a turbine that gasps, and no flame.
  choke:{db:0,takes:2,make:rnd=>{
    const pop=size=>low(blast(rnd,{size,crack:.3,punch:1,boom:1.2,seconds:.4}),3800),next=between(rnd,.13,.17)
    return stack([[pop(2.2),0,1],[pop(1.7),next,.75],[shape(level(clip('jet-launch',{rate:.6})),t=>exp(-t/.12)),0,.6],[shape(level(clip('motor-spindown',{rate:.5,from:.3,to:.8})),t=>min(1,t/.05)*exp(-t/.3)),.05,.6],[shape(piece(rnd,'air-fan',.6,.5),t=>sin(PI*min(1,t/.6))),.1,.4]],.8)
  }},

  // ---- Joints ----
  knee:{db:1,takes:4,make:knee},
  hip:{db:-1,takes:3,make:hip},
  ankle:{db:-3,takes:3,make:ankle},
  post:{db:0,takes:4,make:post},
  // The knee folds: steel groans down until something catches it.
  buckle:{db:3,takes:2,make:rnd=>{
    const s=.6
    return drive(stack([[hull(rnd,.55,.09),0,.7],[groan(rnd,s+.1,.45),.02,1],[tearing(rnd,s+.1,.42),.02,.9],[grind(rnd,s,.4),.03,.45],[low(spurt(rnd,.5,.6),4000),.03,.2],
      [hull(rnd,.36,.22),s,1.2],[edge(rnd,.38,.22),s,1],[short(blow('metal-shed',about(rnd,.4)),.14),s+.01,.5],[thud(1.7,105),s,.5]],1.4),1.6)
  }},
  // A drive that stuck lets go of the arm.
  loose:{db:-3,takes:3,make:rnd=>stack([[tearing(rnd,.3,.45),0,.6],[groan(rnd,.3,.55),0,.8],[edge(rnd,.55,.09),.22,1],[hull(rnd,.55,.09),.225,.8]],.6)},
  // A bearing that has run dry, going round. Each turn it catches at the same place.
  grate:{db:-4,loops:true,make:rnd=>{
    const s=2.6,turn=.65,x=stack([[level(weave(rnd,clip('metal-scrape',{rate:.46}),s,.7)),0,.5],[level(weave(rnd,clip('metal-slide',{rate:.45,from:.3}),s,.8)),0,.8],[level(weave(rnd,clip('machine-creak',{rate:.55,to:1.6}),s,.8)),0,.7]],s)
    return loop(stack([[shape(x,t=>.7+.3*sin(2*PI*t/turn)),0,1],...[0,1,2,3].flatMap(i=>[[edge(rnd,.6,.05),i*turn+.02,.6],[hull(rnd,.7,.04),i*turn+.12,.3]])],s),.3)
  }}
}
