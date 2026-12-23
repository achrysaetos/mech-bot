// Support systems and the gun swap: smoke, reactive bricks, the interceptor, the heat vents, and new guns on the arm.
import {pink, brown, crackle, fall, ring, plate, knock, fade, shape, drive, low, high, band, stack, loop, blast, between, clip, level, weave, tape, glide} from './dsp.js'
import {clack, ram} from './parts.js'

const {exp,min,max,sin,PI}=Math

// A piece of a recording at full level. No two takes have the same pitch.
const cut=(rnd,name,rate,from=0,to=Infinity)=>level(clip(name,{rate:rate*between(rnd,.95,1.05),from,to}))
// Steel of many tonnes in three layers: a shed door for the slam, a dropped forging for the bite, a gate for the body.
// `rate` .5 makes them three storeys high.
const slam=(rnd,rate,to)=>high(cut(rnd,'metal-shed',rate,0,to),110)
const bite=(rnd,rate)=>cut(rnd,'metal-drop',rate)
const body=(rnd,rate,to=1.7)=>cut(rnd,'metal-gate',rate,.315,to)
const thud=(from,to,time,seconds=.6)=>fade(fall(seconds,from,to,.03),time,.002)
// A motor whose speed you draw: 1 is as recorded, which is very fast.
const motor=(seconds,speed)=>level(tape(clip('motor-servo',{from:.42}),speed,seconds))
const swell=(x,seconds,rise,out)=>shape(x,t=>min(1,t/rise)*max(0,min(1,(seconds-t)/out)))
// Six teeth of a ratchet, as they lie in the recording.
const TEETH=[.012,.095,.215,.26,.335,.385]
const tooth=(rnd,k,rate)=>cut(rnd,'tool-ratchet',rate,TEETH[k],TEETH[k]+.04)

export const SUPPORT={
  // A canister leaves its tube, bursts, and breathes out.
  smoke:{db:-7,takes:3,make:rnd=>stack([
    [fade(cut(rnd,'blast-field',1.25,.02,.5),.09),0,.75],[ring(.4,[[190,.12,1],[385,.08,.5]],knock(rnd,.2)),0,.4],
    [cut(rnd,'steam-burst',.8),.4,1],[fade(cut(rnd,'metal-bang',1.3,0,.3),.05),.4,.4],[thud(140,60,.07,.3),.4,.4],
    [shape(level(weave(rnd,clip('steam-vent',{rate:.55,from:.3,to:.95}),2.4)),t=>min(1,t/.25)*exp(-t/.8)),.45,.6],
    [shape(level(band(pink(rnd,2.4),500,.6)),t=>min(1,t/.1)*exp(-t/.5)),.42,.35]])},
  // Explosive bolted to armour: no roll and no tail, only a slap.
  brick:{db:7,takes:3,make:rnd=>drive(stack([[blast(rnd,{size:2.4,crack:2,punch:1.5,boom:.5,seconds:.7,push:4}),0,1.2],[bite(rnd,.6),0,.7],[fade(cut(rnd,'metal-smash',.62,.01,.5),.2),.002,.5],[fade(slam(rnd,.7),.3),.01,.7]]),1.6)},
  // The little turret: a crack so short that it is nearly a click.
  intercept:{db:-6,takes:5,make:(rnd,k=0)=>stack([[blast(rnd,{size:.6,crack:1.8,punch:.8,boom:.3,seconds:.3}),0,1],[cut(rnd,'gun-chain',1.35,k%4*.1),0,.5],[fade(cut(rnd,'gun-pump',1.5,.52),.05),.05,.3]],.36)},
  // It looks up: a drill of a motor, there and stopped, and a pin that drops in.
  guard:{db:-20,takes:2,make:rnd=>{const v=between(rnd,.62,.74);return stack([[swell(level(high(clip('motor-servo',{rate:v,from:.13,to:.42}),300)),.29/v,.02,.03),0,.8],[tooth(rnd,4,.8),.28/v,.7],[clack(rnd,{size:.7}),.28/v,.3]])}},
  // Panels slam open and the heat comes out. The roar after it goes round until they shut.
  open:{db:-7,takes:3,make:rnd=>{const t=between(rnd,.055,.08);return stack([[bite(rnd,.75),0,.8],[slam(rnd,.8,.6),0,.35],[bite(rnd,.9),t,.6],[slam(rnd,1,.5),t*2,.3],[thud(150,58,.07,.4),0,.4],
    [shape(level(weave(rnd,clip('steam-jet',{rate:.6}),2.2)),t=>min(1,t/.015)*exp(-t/.55)),.04,1],[cut(rnd,'steam-burst',.6),.04,.6],[fade(level(band(pink(rnd,1.6),420,.5)),.4,.03),.05,.4]])}},
  shut:{db:-12,takes:2,make:rnd=>stack([[swell(cut(rnd,'steam-burst',.7,.1,.4),.19,.01,.1),0,.4],[slam(rnd,.7),.17,.8],[bite(rnd,.6),.17,1],[slam(rnd,.85,.5),.215,.5],[bite(rnd,.7),.225,.6],[thud(130,58,.08,.4),.17,.35]])},
  // Boiling pressure through a slot. The roar low down makes it tonnes and not a kettle.
  steam:{db:-11,loops:true,make:rnd=>loop(stack([[level(weave(rnd,clip('steam-jet',{rate:.7}),4.5,.8)),0,.6],[level(weave(rnd,clip('steam-jet',{rate:.42}),4.5,.9)),0,.5],[level(weave(rnd,clip('steam-vent',{rate:.5,from:.35,to:.95}),4.5,.7)),0,.6],[level(band(pink(rnd,4.5),450,.5)),0,.55]],4.5),.5)},

  // --- the swap ---
  // The lock springs, seven tonnes slide out of the claws and are gone.
  drop:{db:-7,takes:2,make:rnd=>stack([[cut(rnd,'gun-pump',.62,.36,.75),0,.6],[bite(rnd,.75),0,.5],[swell(cut(rnd,'metal-slide',.8,.55,.8),.31,.04,.08),.02,.45],
    [slam(rnd,.5),.27,.6],[bite(rnd,.45),.27,1],[cut(rnd,'metal-hammer',.45),.27,.3],[body(rnd,.7),.27,.2],[bite(rnd,.6),.39,.6],[thud(120,50,.12),.27,.3]],1.6)},
  // The arm goes out: a big motor runs up, holds and brakes, with oil behind it.
  reach:{db:-15,takes:2,make:rnd=>{const v=between(rnd,.26,.31),run=t=>v*(.35+.65*sin(PI*min(1,t/.66))**.6);return stack([[swell(motor(.68,run),.68,.03,.06),0,.6],[swell(cut(rnd,'machine-gantry',.8,.3,1),.68,.05,.1),0,.8],[ram(rnd,.68,{pitch:70,hiss:.25}),0,.1],[bite(rnd,.7),.61,.45]],.95)}},
  // The locking ring turns tooth by tooth and runs home.
  turn:{db:-13,takes:2,make:rnd=>stack([...TEETH.map((_,i)=>[stack([[tooth(rnd,i,.5)],[bite(rnd,.9),0,.5]]),i*.066,.5+.07*i]),[bite(rnd,.55),.425,1],[slam(rnd,.8,.5),.425,.4]])},
  // The clack that both pilots learn to listen for: four claws, one blow, and the arm rings.
  claws:{db:2,takes:3,make:rnd=>{
    const [b,c,d]=[between(rnd,.018,.028),between(rnd,.04,.05),between(rnd,.075,.095)]
    return stack([[bite(rnd,.5),0,1],[slam(rnd,.6),0,.6],[slam(rnd,.8),b,.6],[cut(rnd,'metal-forge',.45,.195,.38),c,1],[slam(rnd,.7),d-.015,.5],[bite(rnd,.6),d,.6],
      [body(rnd,.75),0,.15],[thud(150,58,.12),0,.25],[cut(rnd,'metal-hammer',.5),0,.42],[high(bite(rnd,.8),2500),0,.5],[level(ring(1.9,plate(rnd,{low:150,life:1.9,count:9,bright:.9,dull:.35}),bite(rnd,.6))),0,.2],
      [cut(rnd,'gun-pump',.45,.36),.26,.35]])}},
  // First round home, then the gun lights up.
  prime:{db:-8,takes:2,make:rnd=>stack([[swell(cut(rnd,'metal-slide',1.1,.6,.88),.25,.05,.03),.02,.3],[cut(rnd,'gun-pump',.55,.4,.52),.05,.4],[cut(rnd,'gun-pump',.5,.525),.27,.9],[bite(rnd,.65),.272,.9],[slam(rnd,.7,.8),.275,.5],[thud(130,58,.09),.27,.4],
    [cut(rnd,'electric-lamp',.9,.07),.5,.6],[swell(level(high(tape(clip('electric-mains'),1,.8),300)),.8,.02,.7),.52,.22],[swell(motor(1,t=>glide(.1,.42,min(1,t/.7))),1,.25,.45),.42,.22]])},
  // Thrown away: unlocked, then seven tonnes of gun on concrete, twice.
  toss:{db:-8,takes:2,make:rnd=>stack([[cut(rnd,'gun-pump',.65,.52),0,.35],[bite(rnd,.8),.02,.35],[slam(rnd,.42),.75,.6],[bite(rnd,.38),.75,1],[body(rnd,.6),.75,.45],[cut(rnd,'metal-hammer',.4),.75,.3],[thud(110,44,.17,.8),.75,.45],[fade(cut(rnd,'stone-smash',.6),.16),.76,.45],
    [slam(rnd,.55),1.02,.35],[bite(rnd,.5),1.02,.6],[fade(cut(rnd,'metal-slide',.6,.6,1.1),.3,.06),1.06,.3]],2.6)},
  // What comes out of the back of a siege tube.
  backblast:{db:4,takes:2,make:rnd=>shape(stack([[level(band(pink(rnd,1.6),700,.4)),0,.8],[level(low(brown(rnd,1.6),220)),0,.6],[cut(rnd,'blast-field',.55,.02),0,.9],[level(crackle(rnd,1.6,700,2)),0,.25]],1.6),t=>min(1,t/.008)*exp(-t/.4))}
}
