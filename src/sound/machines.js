// What a mech sounds like when it moves: its feet, joints, engine, thrusters and stance. Interface: README.md
import {white, pink, brown, crackle, tone, fall, ring, plate, knock, fade, shape, drive, low, high, band, filter, stack, loop, blast, jet, between, mix, scatter, silence} from './dsp.js'
import {clack, ram, slide, tick} from './parts.js'

const {exp,sin,cos,PI,min,max,sqrt,abs,floor}=Math,TAU=PI*2

// One character for each mech. `tons` sets the pitch and the length of everything that hits the ground.
//   foot    how the foot meets the floor: grit (rubble under it), ring (how much its steel sings), snap (how hard)
//   after   what settles when the weight comes on: 'hiss' a damper, 'groan' hydraulics, 'rattle' chains and belts, 'tick' light joints
//   engine  'turbine', 'diesel', 'electric' or 'turbo', and its idle pitch
//   servo   pitch of the gears in the joints, and how much oil you hear with them
//   thrust  pitch of the thrusters: lower is bigger. `scream` is the whistle in them
export const CHARACTERS={
  kestrel:{tons:40,foot:{grit:.5,ring:.55,snap:.6},after:'hiss',engine:{kind:'turbine',pitch:58},servo:{pitch:340,oil:.35},thrust:{deep:62,top:2700,scream:.3}},
  thunderhead:{tons:60,foot:{grit:1,ring:.4,snap:.35},after:'groan',engine:{kind:'diesel',pitch:27},servo:{pitch:170,oil:.85},thrust:{deep:42,top:1900,scream:.08}},
  broadside:{tons:54,foot:{grit:.7,ring:.7,snap:.5},after:'rattle',engine:{kind:'turbo',pitch:36},servo:{pitch:215,oil:.6},thrust:{deep:48,top:2200,scream:.15}},
  longreach:{tons:34,foot:{grit:.35,ring:.5,snap:.75},after:'groan',engine:{kind:'electric',pitch:71},servo:{pitch:420,oil:.15},thrust:{deep:74,top:3400,scream:.35}},
  stiletto:{tons:28,foot:{grit:.25,ring:.75,snap:.95},after:'tick',engine:{kind:'turbine',pitch:96},servo:{pitch:560,oil:.1},thrust:{deep:90,top:4600,scream:.75}}
}
// A mech without a character of its own gets one from its weight.
export function characterOf(mech){
  if(CHARACTERS[mech.id])return CHARACTERS[mech.id]
  const tons=40*mech.chassis.mass,k=sqrt(40/tons)
  return {tons,foot:{grit:min(1,.5/k**2),ring:.55,snap:min(.95,.6*k)},after:tons>50?'groan':'hiss',engine:{kind:tons>50?'diesel':'turbine',pitch:58*k**2},servo:{pitch:340*k**2,oil:.35/k},thrust:{deep:62*k,top:2700*k,scream:.3*k}}
}

// ---- Feet ----
// `force` is 1 for a step and about 2 for a landing.
function footfall(rnd,{tons,foot,after},force=1){
  const big=sqrt(tons/40),seconds=.85*big+.5*force,deep=46/big
  // The weight arrives: a thud that drops as the ground gives.
  const thud=fade(fall(seconds,deep*4.4,deep*1.15,.03*big),.1*big*sqrt(force),.002)
  const slab=high(low(fade(pink(rnd,seconds),.09*big*sqrt(force),.002),t=>300/big+1700*exp(-t/.05)),45)
  // The sole is a steel plate, struck all over at once and damped by the ground.
  const sole=ring(seconds,plate(rnd,{low:128/big*between(rnd,.96,1.04),life:.34*big*(.5+foot.ring),count:26,bright:.55+.3*foot.snap,dull:.62}),knock(rnd,.25+.6*foot.snap))
  const slap=low(fade(high(white(rnd,.12),500),.012*big),2600+4200*foot.snap)
  // Grit and broken concrete crushed under it, thrown out for a moment.
  const crush=fade(band(crackle(rnd,seconds,t=>5200*exp(-t/.05)+260*exp(-t/.25),2.4),between(rnd,900,1500),.6),.16*big,.004)
  const stones=scatter(rnd,seconds,Math.round((5+16*foot.grit)*force),{make:()=>fade(band(white(rnd,.03),between(rnd,900,3800),2),.004),when:()=>.05+.5*seconds*rnd()**1.6,level:()=>.5*rnd()**2})
  return high(drive(stack([[thud,0,1.5*force],[slab,0,2.4*force],[sole,.001,.9*(.4+foot.ring)],[slap,0,1.1*foot.snap],[crush,.003,4*foot.grit],[stones,0,2*foot.grit],[settle(rnd,after,big),.09*big,1.3]],seconds),1.9,.1),30)
}
function settle(rnd,kind,big){
  if(kind==='hiss')return stack([[shape(band(white(rnd,.42),t=>3600-3200*t,.8),t=>min(1,t/.05)*exp(-t/.11)),0,.3],[clack(rnd,{size:1.7*big}),.02,.18]])
  if(kind==='groan')return stack([[ram(rnd,.5*big,{pitch:88/big,hiss:.35}),0,.32],[clack(rnd,{size:2.6*big,life:.16}),.05,.28]])
  if(kind==='rattle')return stack([[scatter(rnd,.5,13,{make:()=>clack(rnd,{size:between(rnd,.5,1.1),life:.04}),when:()=>.45*rnd()**1.5,level:()=>between(rnd,.1,.5)}),0,.4],[clack(rnd,{size:2.2*big,life:.14}),.03,.3]])
  return stack([[clack(rnd,{size:.7,life:.05,hard:.9}),0,.35],[clack(rnd,{size:.5,life:.04,hard:.9}),.055,.22]])
}

// ---- Joints ----
// Gears under load, with the oil that moves them. It goes round; the mixer changes speed and level with the joints.
function servo(rnd,{servo:{pitch,oil},tons}){
  const seconds=2.25,turns=n=>Math.round(n*(seconds-.25))/(seconds-.25)
  const mesh=turns(pitch),shaft=turns(pitch/17)
  const gears=tone(seconds,mesh,[1,.62,.34,.4,.16,.2,.09,.07]),second=tone(seconds,turns(pitch*1.63),[.4,.2,.16])
  for(let i=0;i<gears.length;i++){const t=i/44100;gears[i]=(gears[i]+second[i])*(1+.35*sin(TAU*shaft*t)+.12*sin(TAU*shaft*3*t))}
  const flow=band(pink(rnd,seconds),1500,.7),whine=band(white(rnd,seconds),mesh*4.2,9)
  return loop(drive(stack([[gears,0,.55],[whine,0,.7],[flow,0,1.8*oil],[low(brown(rnd,seconds),200),0,1.2*oil]],seconds),1.8))
}

// ---- Engines ----
const ENGINES={
  // A smooth shaft with a whistle on top.
  turbine(rnd,p,s){
    const hum=tone(s,p,[1,.5,.6,.2,.3,.1,.16,.08]),blades=tone(s,p*23,[.3,.1]),air=band(pink(rnd,s),p*19,1.1)
    return stack([[hum,0,.6],[blades,0,.1],[air,0,1.3],[high(low(brown(rnd,s),190),45),0,1.5]],s)
  },
  // Big slow cylinders. Every stroke is a little different.
  diesel(rnd,p,s){
    const x=silence(s),strokes=Math.round(p*s/1.5)*1.5
    for(let i=0;i<strokes*2;i++){
      const at=i*s/(strokes*2),y=stack([[fade(fall(.13,150,52,.012),.028,.001),0,1],[fade(low(white(rnd,.05),2600),.009),0,.9]]),from=Math.round(at*44100),g=between(rnd,.7,1)*(i%4===0?1.25:1)
      for(let k=0;k<y.length;k++)x[(from+k)%x.length]+=y[k]*g
    }
    return stack([[high(drive(x,2.6),34),0,.9],[high(low(brown(rnd,s),140),40),0,1.4],[band(pink(rnd,s),620,.6),0,1]],s)
  },
  turbo(rnd,p,s){
    return stack([[ENGINES.diesel(rnd,p,s),0,.85],[tone(s,p*61,[.5,.12]),0,.075],[band(pink(rnd,s),p*61,3),0,.7]],s)
  },
  // Coils and a slow beat between two of them.
  electric(rnd,p,s){
    const beat=1/s
    return stack([[tone(s,p,[.8,.15,.5,.1,.3,.05,.2]),0,.5],[tone(s,p+beat,[.6,.1,.4]),0,.4],[tone(s,p*8+beat*3,[.4,.2]),0,.13],[tone(s,p*8,[.4,.2]),0,.13],[high(low(brown(rnd,s),170),45),0,.9]],s)
  }
}
function engine(rnd,{engine:{kind,pitch}}){
  const s=4,p=Math.round(pitch*(s-.5))/(s-.5)
  return loop(drive(ENGINES[kind](rnd,p,s),1.3),.5)
}

// ---- Thrusters ----
function burner(rnd,{thrust:{deep,top,scream}}){
  const s=3.4,whistle=band(white(rnd,s),top*1.35,14)
  return loop(stack([[jet(rnd,s,{top,deep,rough:.75}),0,1],[whistle,0,2.2*scream],[high(low(brown(rnd,s),deep*2.6),40),0,1.2]],s),.4)
}
// Fuel meets flame: a cough, a thump, and it stands.
function ignite(rnd,c){
  const {deep,top}=c.thrust,s=.9
  const whoof=shape(low(jet(rnd,s,{top:top*1.5,deep,rough:1}),t=>top*(.3+1.6*exp(-t/.16))),t=>min(1,t/.03)*exp(-max(0,t-.04)/.2))
  return stack([[whoof,0,1.2],[blast(rnd,{size:3.4*sqrt(c.tons/40),crack:.15,punch:.8,boom:.8,seconds:s}),.02,.7]],s)
}
const cut=(rnd,c)=>shape(low(jet(rnd,.7,{top:c.thrust.top,deep:c.thrust.deep,rough:.5}),t=>c.thrust.top*exp(-t/.13)+200),t=>exp(-t/.13))

// ---- Falling, breaking down ----
// A whole machine goes over: one great blow, then everything on it follows.
function collapse(rnd,c){
  const big=sqrt(c.tons/40),s=4.2
  const groan=shape(drive(tone(1.5,t=>mix(150,46,min(1,t/1.2))/big*(1+.05*sin(t*43)),[1,.7,.55,.5,.4,.3,.24,.2,.16]),3),t=>min(1,t/.15)*min(1,(1.5-t)/.3))
  const wreck=scatter(rnd,2.4,26,{make:()=>ring(.9,plate(rnd,{low:between(rnd,90,520),life:between(rnd,.2,.7),count:14,bright:.75}),knock(rnd,rnd())),when:()=>2.2*rnd()**1.7,level:()=>between(rnd,.12,.7)})
  return stack([[band(groan,420,.5),0,.7],[footfall(rnd,{...c,foot:{grit:1,ring:1,snap:.6}},2.6),.95,1.5],[wreck,1,.9],[footfall(rnd,{...c,foot:{grit:1,ring:.8,snap:.4}},1.6),1.5,.7],[slide(rnd,.9,{from:700,to:300,rough:160}),1.15,.5]],s)
}
// The engine dies: every pitch in it sinks.
const winddown=(rnd,c)=>{
  const p=c.engine.pitch,s=2.6
  return shape(stack([[drive(tone(s,t=>p*3*exp(-t/.9)+12,[1,.7,.5,.4,.3,.2,.15]),1.6),0,.6],[tone(s,t=>p*20*exp(-t/.7)+20,[.3,.1]),0,.2],[band(pink(rnd,s),t=>2200*exp(-t/.7)+80,1.2),0,.9]],s),t=>min(1,t/.02)*max(0,1-t/s)**1.3)
}
// And comes back: relays, a pump, a rising note that settles.
const powerup=(rnd,c)=>{
  const p=c.engine.pitch,s=1.5
  return stack([[clack(rnd,{size:1.1}),0,.6],[clack(rnd,{size:.9}),.11,.5],[shape(stack([[tone(s,t=>p*(1+5*(1-exp(-t/.35))),[1,.5,.4,.2,.2]),0,.5],[band(pink(rnd,s),t=>400+2600*(1-exp(-t/.4)),1.4),0,.8]],s),t=>min(1,t/.2)*min(1,(s-t)/.7)),.1,.8]],s)
}

// ---- Stances ----
const STANCES={
  // Two spades bite into the floor, hips drop, everything locks.
  dig:(rnd,c)=>stack([[footfall(rnd,{...c,foot:{grit:1.2,ring:.8,snap:.7}},1.8),0,1],[slide(rnd,.3,{from:1600,to:500,rough:220}),0,.8],[clack(rnd,{size:3.6,life:.3}),.12,.9],[ram(rnd,.6,{pitch:54}),.1,.5]]),
  // A knee on the floor and a rifle that locks to the shoulder.
  kneel:(rnd,c)=>stack([[footfall(rnd,{...c,foot:{grit:.6,ring:.8,snap:.6}},1.2),0,1],[clack(rnd,{size:1.5}),.2,.7],[clack(rnd,{size:1.1}),.29,.8]]),
  lean:(rnd,c)=>stack([[ram(rnd,.7,{pitch:74}),0,.8],[clack(rnd,{size:2.6,life:.2}),.12,.7]]),
  slide:(rnd,c)=>slide(rnd,.8,{from:1500,to:600,rough:200}),
  trade:(rnd,c)=>stack([[footfall(rnd,c,.8),0,.6],[ring(1,plate(rnd,{low:150,life:.6,count:18}),knock(rnd,.5)),.12,.6]])
}
const STAND=(rnd,c)=>stack([[ram(rnd,.8,{pitch:66,hiss:.6}),0,.8],[clack(rnd,{size:2.2,life:.15}),.08,.6],[slide(rnd,.35,{from:500,to:1300,rough:120}),.05,.4]])
// Steel dragged over concrete, going round for as long as it slides.
const scrape=rnd=>{
  const s=2.3
  return loop(drive(stack([[band(white(rnd,s),2100,.8),0,.5],[band(crackle(rnd,s,900,2),1400,.7),0,3],[filter(tone(s,t=>830+60*sin(t*TAU*4/2.05),[1,.4,.5,.2]),'band',1700,1),0,.12]],s),1.5))
}

// All sounds of one mech, by name. See bank.js for how they are used.
export function machine(mech){
  const c=characterOf(mech),heavy=8*Math.log10(c.tons/40)
  return {
    step:{db:-3+heavy*1.4,takes:5,make:rnd=>footfall(rnd,c)},
    land:{db:1+heavy,takes:2,make:rnd=>footfall(rnd,c,2)},
    jump:{db:-3+heavy,takes:2,make:rnd=>stack([[ignite(rnd,c),.03,1],[ram(rnd,.3,{pitch:110}),0,.4]])},
    ignite:{db:-4+heavy*.6,takes:2,make:rnd=>ignite(rnd,c)},
    cut:{db:-14,takes:1,make:rnd=>cut(rnd,c)},
    servo:{db:-15,loops:true,make:rnd=>servo(rnd,c)},
    engine:{db:-14+heavy,loops:true,make:rnd=>engine(rnd,c)},
    thrust:{db:-5+heavy*.6,loops:true,make:rnd=>burner(rnd,c)},
    scrape:{db:-15,loops:true,make:scrape},
    fall:{db:4+heavy,takes:1,make:rnd=>collapse(rnd,c)},
    dead:{db:-9,takes:1,make:rnd=>winddown(rnd,c)},
    wake:{db:-13,takes:1,make:rnd=>powerup(rnd,c)},
    creak:{db:-15,takes:3,make:rnd=>stack([[ram(rnd,between(rnd,.35,.7),{pitch:between(rnd,60,100)*sqrt(40/c.tons),hiss:.25}),0,1],[clack(rnd,{size:2}),between(rnd,.1,.3),.5]])},
    cool:{db:-24,takes:2,make:rnd=>tick(rnd,2.6)},
    set:{db:-1+heavy,takes:2,make:rnd=>(STANCES[mech.brace?.kind]||STANCES.lean)(rnd,c)},
    stand:{db:-10+heavy,takes:1,make:rnd=>STAND(rnd,c)}
  }
}
