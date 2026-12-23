// What a mech sounds like when it moves: its feet, joints, engine, thrusters and stance. Interface: README.md
import {RATE, white, pink, brown, tone, fall, ring, plate, knock, fade, shape, envelope, drive, low, high, band, stack, tape, loop, blast, between, mix, glide, scatter, clip, level, weave} from './dsp.js'
import {clack, tick} from './parts.js'

const {exp,sin,PI,min,max,sqrt,round}=Math,TAU=PI*2

// One character for each mech. `tons` sets the length and the weight of everything that hits the ground.
//   foot    recordings that make the footfall, as [name, speed, level]. `grit` is the concrete that breaks under it, `snap` how hard the edge is
//   after   what settles when the weight comes on, a function in SETTLE
//   engine  a function in ENGINES
//   servo   speed of the motors in the joints, and how much oil you hear with them
//   thrust  layers of the flame as [name, speed, level], and how much its turbine screams
export const CHARACTERS={
  kestrel:{tons:40,foot:{body:[['machine-tread',.74,1],['machine-slam',.86,.7]],grit:.3,snap:.8},after:'damper',engine:'turbine',servo:{speed:1.05,oil:.4},thrust:{flame:[['jet-launch',.84,.8],['jet-idle',1,.8]],scream:.15,turn:1}},
  thunderhead:{tons:60,foot:{body:[['machine-tread',.46,1],['machine-slam',.46,.8]],grit:.8,snap:.5},after:'chains',engine:'diesel',servo:{speed:.5,oil:1.3},thrust:{flame:[['jet-launch',.52,1],['jet-takeoff',.5,.7]],scream:.05,turn:.5}},
  broadside:{tons:54,foot:{body:[['metal-bang',.46,1],['machine-tread',.62,.7]],grit:.55,snap:.6},after:'magazines',engine:'turbo',servo:{speed:.68,oil:.9},thrust:{flame:[['jet-launch',.66,1],['jet-idle',.55,.4]],scream:.15,turn:.7}},
  longreach:{tons:34,foot:{body:[['machine-slam',.78,1],['metal-strikes',.5,.35]],grit:.2,snap:.7},after:'coils',engine:'electric',servo:{speed:1.3,oil:.12},thrust:{flame:[['jet-takeoff',.92,1],['jet-idle',.8,.5]],scream:.1,turn:1.2}},
  stiletto:{tons:28,foot:{body:[['metal-forge',.62,.8],['machine-slam',1.15,.8]],grit:.15,snap:1},after:'claws',engine:'scream',servo:{speed:1.7,oil:.1},thrust:{flame:[['jet-idle',1.12,1],['jet-takeoff',1.1,.6]],scream:.35,turn:1.45}}
}
// A mech without a character of its own takes the one that is nearest in weight, at a speed that fits its own.
export function characterOf(mech){
  if(CHARACTERS[mech.id])return CHARACTERS[mech.id]
  const tons=40*mech.chassis.mass,near=Object.values(CHARACTERS).reduce((a,b)=>Math.abs(b.tons-tons)<Math.abs(a.tons-tons)?b:a),k=sqrt(near.tons/tons)
  const at=layers=>layers.map(([name,speed,much])=>[name,speed*k,much])
  return {...near,tons,foot:{...near.foot,body:at(near.foot.body)},thrust:{...near.thrust,flame:at(near.thrust.flame)}}
}

// ---- Pieces of recordings ----
// One piece at a known peak. `time` lets it die sooner than it did in life.
const piece=(name,rate,{from=0,to,time=0,hold=0}={})=>{
  const x=clip(name,{rate,from,to})
  return level(time?fade(x,time,0,hold):x)
}
// The creaking gate has a moan, a rattle of its hinge and a long groan. As [from, to].
const CREAKS=[[0,.44],[.4,1.02],[.74,1.58],[1.95,2.9]]
const moan=(rnd,which,rate)=>{
  const [from,to]=CREAKS[which],x=piece('machine-creak',rate,{from:from+.03*rnd(),to}),long=x.length/RATE
  return shape(x,t=>min(1,t/.03)*min(1,(long-t)/.12))
}
// Oil under pressure: the ram of a digger, cut out anywhere.
const oil=(rnd,seconds,rate)=>{
  const from=rnd()*max(0,1.9-seconds*rate)
  return shape(piece('machine-ram',rate,{from,to:from+seconds*rate+.01}),t=>min(1,t/.05)*max(0,min(1,(seconds-t)/(seconds*.45))))
}
// Broken concrete under a sole.
const grit=(rnd,rate,time)=>piece('stone-crush',rate,{from:between(rnd,0,1.3),to:2.05,time})
// A recording of something that turns goes round by itself when it is cut after whole turns.
const round_=(x,turn,over=.09)=>{
  const n=round(turn*RATE),k=round(over*RATE),y=x.slice(0,n)
  for(let i=0;i<k&&n+i<x.length;i++)y[i]=mix(x[n+i],x[i],i/k)
  return y
}

// ---- Feet ----
// `force` is 1 for a step and about 2 for a landing.
function footfall(rnd,{tons,foot,after},force=1){
  const big=sqrt(tons/40),seconds=.95*big+.35*force,slow=1/(1+.13*(force-1)),deep=52/big
  const body=foot.body.map(([name,speed,much],i)=>[piece(name,speed*slow*between(rnd,.92,1.08),{from:.012*rnd(),time:.2*big*force,hold:.05*big}),i*between(rnd,.004,.03)*big,much*between(rnd,.8,1.1)])
  // The weight arrives: a thud that drops as the ground gives, and the slab that answers.
  const thud=fade(fall(.6*big*force,deep*3.6,deep*1.2,.03*big),.085*big*sqrt(force),.003)
  const slab=high(low(fade(pink(rnd,.5*big*force),.06*big*sqrt(force),.002),t=>420/big+2200*exp(-t/.03)),70)
  const edge=high(piece('metal-bang',between(rnd,.95,1.25)/sqrt(big),{time:.035*big}),900)
  const stones=grit(rnd,between(rnd,.7,.95)/sqrt(big),.13*big*force)
  return high(drive(stack([[high(stack(body),42),0,1.05],[thud,.002,.5*sqrt(force)],[slab,0,.6],[edge,0,.75*foot.snap],[stones,.02*big,.75*foot.grit*sqrt(force)],...SETTLE[after](rnd,big).map(([x,at,much])=>[x,at+.1*big*sqrt(force),much])],seconds),1.35),32)
}
// What moves on when the foot already stands. Layers of [take, start, level].
const SETTLE={
  // A shock absorber lets its air go, and a valve shuts.
  damper:(rnd,big)=>[[fade(high(piece('air-brake',between(rnd,1,1.25),{from:.1*rnd(),to:.7}),700),.07,.02,.05),.05,.26],[oil(rnd,.34,between(rnd,1,1.2)),.02,.2],[clack(rnd,{size:1.3*big,life:.05}),between(rnd,.2,.26),.12]],
  // Chains swing and the rams take the load.
  chains:(rnd,big)=>[[piece('metal-rattle',between(rnd,.5,.62),{from:.25*rnd(),time:.26}),.06,.34],[oil(rnd,.75,between(rnd,.5,.6)),.03,.36]],
  // Belts and boxes of shells jump in their racks.
  magazines:(rnd,big)=>[[piece('metal-rattle',between(rnd,.85,1.05),{from:.3*rnd(),time:.17}),.02,.44],[piece('metal-rattle',between(rnd,1.1,1.3),{from:.5+.3*rnd(),time:.07}),between(rnd,.2,.27),.2],[oil(rnd,.4,.8),.02,.18]],
  // One motor holds against the weight and lets go.
  coils:rnd=>[[fade(piece('machine-servo',t=>1.5-1.1*min(1,t/.4),{from:.8*rnd(),to:1.55}),.12,.03,.1),.03,.2],[ring(.9,plate(rnd,{low:310,life:.9,count:9,ratio:2.4,bright:.5}),knock(rnd,.6)),0,.05]],
  // The heel comes down after the claws.
  claws:rnd=>[[piece('metal-forge',between(rnd,1.05,1.3),{time:.05}),between(rnd,-.03,0),.45],[piece('metal-forge',between(rnd,1.4,1.7),{time:.03}),between(rnd,.03,.05),.25],[fade(piece('machine-servo',2.1,{from:rnd(),to:1.55}),.05,.01,.04),.05,.12]]
}

// ---- Joints ----
// Motors under load, with the oil that moves them. It goes round; the mixer changes speed and level with the joints.
function servo(rnd,{servo:{speed,oil:much}}){
  const s=3.2,motor=high(weave(rnd,clip('machine-servo',{rate:speed}),s,.55),120),oily=weave(rnd,clip('machine-ram',{rate:.55+.35*speed}),s,.6)
  return loop(drive(stack([[level(motor),0,1],[level(oily),0,much]],s),1.2),.3)
}

// ---- Engines ----
const ENGINES={
  // The turbine of a fighter that idles behind armour, on the hum of its shaft.
  turbine(rnd){
    const s=4.4,blow=weave(rnd,low(clip('jet-idle',{rate:.62}),2600),s,.7),shaft=tone(s,round(58*4)/4,[1,.5,.6,.2,.3,.1,.16,.08])
    return loop(stack([[level(blow),0,1],[shaft,0,.13],[high(low(brown(rnd,s),170),45),0,.5]],s),.4)
  },
  // A ship's diesel: every stroke is heard, over the big slow one that carries the hull.
  diesel(){
    const turn=2*1.8918,rate=1.7995/turn,ship=level(round_(clip('engine-ship'),turn/2)),bus=level(round_(clip('engine-bus',{rate}),turn))
    return stack([[bus,0,.8],[ship,0,.8],[ship,turn/2,.8]])
  },
  // A truck's diesel with a compressor on it that whistles.
  turbo(rnd){
    const rate=.95,turn=2.1527/rate,x=round_(clip('engine-truck',{rate}),turn),whistle=level(round_(weave(rnd,band(clip('jet-idle',{rate:.8}),2300,3),turn+.1,.5),turn))
    return stack([[level(x),0,1],[whistle,0,.1]])
  },
  // Coils that hum against each other, and the discharge that never quite stops.
  electric(rnd){
    const s=4,at=(f,k,by)=>tone(s,f+k/s,by)
    const hum=drive(stack([[at(100,0,[1,.75,.2,.5,.12,.3,.08,.16]),0,.5],[at(100,1,[.6,.5,.15,.35]),0,.5],[at(50,0,[1]),0,.4]]),1.6)
    return stack([[hum,0,.35],[level(round_(weave(rnd,clip('electric-mains',{rate:.7}),s+.1,.4),s)),0,.3],[level(round_(weave(rnd,clip('machine-servo',{rate:.8}),s+.1,.8),s)),0,.4]])
  },
  // Small, fast and never at rest.
  scream(rnd){
    const s=4.4,blow=weave(rnd,clip('jet-idle',{rate:1.08}),s,.7),whine=weave(rnd,band(clip('jet-idle',{rate:1.7}),4700,4),s,.6)
    return loop(stack([[level(low(blow,7000)),0,1],[level(whine),0,.25],[tone(s,96,[1,.5,.4,.2]),0,.08]],s),.4)
  }
}

// ---- Thrusters ----
function flame(rnd,{thrust:{flame,scream,turn}},s){
  const x=stack(flame.map(([name,rate,much])=>[level(weave(rnd,clip(name,{rate}),s,.8)),0,much]),s)
  const whistle=high(weave(rnd,clip('jet-idle',{rate:turn}),s,.5),1500*turn)
  return stack([[x,0,1],[level(whistle),0,scream],[high(low(brown(rnd,s),130),38),0,.3]],s)
}
const burner=(rnd,c)=>loop(drive(flame(rnd,c,4.5),1.2),.5)
// Fuel meets flame: it catches, swells, and stands. No bang, or it would be a gun.
function ignite(rnd,c){
  const s=1.4,big=sqrt(c.tons/40),x=low(flame(rnd,c,s),t=>700+9000*min(1,t/.16)*exp(-max(0,t-.2)/.5))
  const swell=shape(x,t=>min(1,t/.13)**2*min(1,(s-t)/.95)**1.4)
  return stack([[piece('fire-whoosh',between(rnd,.82,.95)/big),0,1],[level(swell),.02,.75],[fade(high(piece('air-brake',.8/big,{to:.5}),900),.09,.03,.03),0,.16]],s)
}
// It starves: the flame gets slower and darker, and the turbine behind it runs down.
const cut=(rnd,c)=>{
  const s=1.3,x=low(tape(flame(rnd,c,s),t=>.25+.8*exp(-t/.4),s),t=>7000*exp(-t/.22)+200),spin=high(tape(clip('jet-idle',{rate:c.thrust.turn}),t=>.35+.65*exp(-t/.5),s),700)
  return stack([[shape(x,t=>min(1,t/.05)*exp(-t/.24)),0,1],[level(shape(spin,t=>min(1,t/.12)*max(0,1-t/s)**2)),0,.3],[fade(high(piece('air-brake',1.1,{from:.1}),800),.16,.08),.12,.14]],s)
}

// ---- Falling, breaking down ----
// A whole machine goes over: it groans, hits, and everything on it follows.
function collapse(rnd,c){
  const big=sqrt(c.tons/40),s=4.4,k=1/sqrt(big),all={...c,foot:{...c.foot,grit:1,snap:.7}}
  return high(drive(stack([
    [moan(rnd,1,.42*k),0,.5],[moan(rnd,0,.34*k),.1,.35],[footfall(rnd,all,2.6),.95,1.25],[piece('metal-strikes',.42*k,{time:.7}),.96,.6],[piece('machine-tread',.34*k),.97,.7],
    [piece('stone-fall',.8,{to:2.6,time:.9,hold:.4}),1.05,.6],[footfall(rnd,all,1.6),1.52,.7],[piece('metal-rattle',.45*k,{time:.6}),1.6,.5],[moan(rnd,3,.5*k),2.1,.35],[piece('metal-drum',.5*k,{from:.5,to:1.1,time:.3}),between(rnd,2.3,2.5),.22]],s),1.3),30)
}
// The engine dies: it runs slower and slower until it stands, and the weight sinks into the joints.
const winddown=(rnd,c)=>{
  const s=3.6,x=ENGINES[c.engine](rnd),long=stack([[x],[x,x.length/RATE]]),big=sqrt(c.tons/40)
  const run=shape(low(tape(long,t=>exp(-t/1.5)+.06,3.1),t=>6000*exp(-t/1.1)+260),t=>min(1,t/.12)*max(0,1-t/3.1))
  return stack([[level(run),0,1],[level(shape(clip('motor-spindown',{rate:.68/big}),t=>min(1,t/.3)*max(0,1-t/2.9))),0,.5],[oil(rnd,1.3,.5/big),1.5,.35],[moan(rnd,1,.5/big),1.9,.35],[piece('machine-tread',.6/big,{time:.2}),2.8,.3]],s)
}
// And comes back: relays, a cough, a rising note that settles.
const powerup=(rnd,c)=>{
  const s=2,x=ENGINES[c.engine](rnd),long=stack([[x],[x,x.length/RATE]])
  const run=shape(low(tape(long,t=>.22+.88*min(1,t/1.1)**1.4,s-.15),t=>500+6000*min(1,t/1)),t=>min(1,t/.25)*min(1,(s-.15-t)/.6))
  return stack([[piece('electric-lamp',.75),0,.6],[clack(rnd,{size:1.3}),.12,.4],[level(run),.15,1]],s)
}

// ---- Stances ----
const STANCES={
  // Two spades bite into the floor, hips drop, everything locks.
  dig:(rnd,c)=>{
    const second=between(rnd,.11,.17),spade=at=>[[piece('metal-bang',between(rnd,.55,.68),{time:.22}),at,.8],[piece('stone-smash',between(rnd,.5,.7),{time:.4}),at+.01,1],[piece('metal-drop',between(rnd,.4,.5)),at,.4]]
    return stack([...spade(0),...spade(second),[footfall(rnd,{...c,foot:{...c.foot,grit:1.2,snap:.6}},1.5),.02,.8],[grit(rnd,.6,.4),.1,.5],[oil(rnd,1.3,.5),.2,.5],[piece('metal-gate',between(rnd,.6,.7),{from:.2,time:.2}),between(rnd,.42,.5),.6]])
  },
  // A knee on the floor and a rifle that locks to the shoulder.
  kneel:(rnd,c)=>stack([[footfall(rnd,c,1.2),0,1],[clack(rnd,{size:1.5}),.2,.5],[clack(rnd,{size:1.1}),.29,.6]]),
  lean:(rnd,c)=>stack([[oil(rnd,.8,.7),0,.7],[piece('metal-bang',.7,{time:.12}),.14,.8]]),
  slide:rnd=>piece('metal-scrape',between(rnd,.6,.75),{time:.4,hold:.3}),
  trade:(rnd,c)=>stack([[footfall(rnd,c,.8),0,.8],[piece('metal-bang',.6,{time:.15}),.12,.7]])
}
// The spades come out again: rubble, rams and a last knock.
const STAND=(rnd,c)=>{
  const big=sqrt(c.tons/40)
  return stack([[oil(rnd,1.2,.62/big),0,.9],[grit(rnd,.7,.25),.03,.6],[moan(rnd,1,.55/big),.1,.45],[piece('metal-bang',.62/big,{time:.12}),.62,.7],[piece('metal-rattle',.6/big,{from:.3,time:.2}),.66,.35]])
}
// Steel dragged over concrete, going round for as long as it slides.
const scrape=(rnd,c)=>{
  const s=4,k=1/sqrt(c.tons/40),go=(name,rate,long)=>level(weave(rnd,clip(name,{rate}),s,long))
  return loop(drive(stack([[go('metal-scrape',.48*k,1.3),0,1],[go('stone-crush',.55*k,1.1),0,.5],[level(weave(rnd,moan(rnd,3,.5*k),s,1.2)),0,.3]],s),1.2),.4)
}

// All sounds of one mech, by name. See bank.js for how they are used.
export function machine(mech){
  const c=characterOf(mech),heavy=8*Math.log10(c.tons/40),k=sqrt(40/c.tons)
  return {
    step:{db:-3+heavy*1.4,takes:5,make:rnd=>footfall(rnd,c)},
    land:{db:1+heavy,takes:2,make:rnd=>footfall(rnd,c,2)},
    jump:{db:-3+heavy,takes:2,make:rnd=>stack([[ignite(rnd,c),.03,1],[oil(rnd,.4,1.1*k),0,.5],[piece('metal-bang',.8*k,{time:.08}),0,.4]])},
    ignite:{db:-4+heavy*.6,takes:2,make:rnd=>ignite(rnd,c)},
    cut:{db:-14,takes:1,make:rnd=>cut(rnd,c)},
    servo:{db:-15,loops:true,make:rnd=>servo(rnd,c)},
    engine:{db:-14+heavy,loops:true,make:rnd=>ENGINES[c.engine](rnd)},
    thrust:{db:-5+heavy*.6,loops:true,make:rnd=>burner(rnd,c)},
    scrape:{db:-15,loops:true,make:rnd=>scrape(rnd,c)},
    fall:{db:4+heavy,takes:1,make:rnd=>collapse(rnd,c)},
    dead:{db:-9,takes:1,make:rnd=>winddown(rnd,c)},
    wake:{db:-13,takes:1,make:rnd=>powerup(rnd,c)},
    creak:{db:-15,takes:3,make:(rnd,take)=>stack([[moan(rnd,[1,3,2][take%3],between(rnd,.48,.58)*k),0,1],[oil(rnd,between(rnd,.4,.7),.7*k),between(rnd,0,.1),.45]])},
    cool:{db:-24,takes:2,make:rnd=>tick(rnd,2.6)},
    set:{db:-1+heavy,takes:2,make:rnd=>(STANCES[mech.brace?.kind]||STANCES.lean)(rnd,c)},
    stand:{db:-10+heavy,takes:1,make:rnd=>STAND(rnd,c)}
  }
}
