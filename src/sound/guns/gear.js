// What hangs at the hip: smoke, remote charges and the anti-missile gun.
import {pink, band, stack, fade, shape, ring, knock, clip, level, weave, high, blast, between, tone, plate, glide} from '../dsp.js'
import {clack} from '../parts.js'
import {cut, bite, slam, thud, motor, swell, tooth} from '../support.js'

const {exp,min,max}=Math
const ROUNDS=6,BEAT=.026                                // the burst of the anti-missile gun, as in arena/support.js

export const gear={
  // The wheel clicks round, an arm whips out, and nine hundred kilos leave it.
  charges:{shot:{db:-8,takes:3,make:rnd=>stack([[tooth(rnd,1,.6),0,.7],[tooth(rnd,3,.55),.035,.8],[cut(rnd,'gun-pump',.7,.52),.05,.8],[bite(rnd,.9),.055,.6],
    [swell(motor(.3,t=>glide(.6,.25,min(1,t/.3))),.3,.02,.1),0,.35],[fade(level(band(pink(rnd,.5),700,.8)),.09,.03),.06,.4],[cut(rnd,'air-whizz',.7,.05,.5),.08,.35]],.8)}}
}

export const GEAR={
  // A canister leaves its pot, bursts, and breathes out.
  smoke:{db:-7,takes:3,make:rnd=>stack([
    [fade(cut(rnd,'blast-field',1.25,.02,.5),.09),0,.75],[ring(.4,[[190,.12,1],[385,.08,.5]],knock(rnd,.2)),0,.4],
    [cut(rnd,'steam-burst',.8),.2,1],[fade(cut(rnd,'metal-bang',1.3,0,.3),.05),.2,.4],[thud(140,60,.07,.3),.2,.4],
    [shape(level(weave(rnd,clip('steam-vent',{rate:.55,from:.3,to:.95}),2.4)),t=>min(1,t/.25)*exp(-t/.8)),.25,.6],
    [shape(level(band(pink(rnd,2.4),500,.6)),t=>min(1,t/.1)*exp(-t/.5)),.22,.35]])},

  // ---- Anti-missile gun ----
  // Six cracks so close together that they are nearly one ripping sound, then the belt settles.
  intercept:{db:-4,takes:5,make:rnd=>stack([
    ...Array.from({length:ROUNDS},(_,i)=>[blast(rnd,{size:.55,crack:1.8,punch:.9,boom:.25,seconds:.24}),i*BEAT*between(rnd,.94,1.06),1-.05*i]),
    [cut(rnd,'gun-chain',1.35,.1),.02,.45],[fade(cut(rnd,'gun-pump',1.5,.52),.05),ROUNDS*BEAT+.03,.35]],.6)},
  // It looks up: a drill of a motor, there and stopped, and a pin that drops in.
  guard:{db:-20,takes:2,make:rnd=>{const v=between(rnd,.62,.74);return stack([[swell(level(high(clip('motor-servo',{rate:v,from:.13,to:.42}),300)),.29/v,.02,.03),0,.8],[tooth(rnd,4,.8),.28/v,.7],[clack(rnd,{size:.7}),.28/v,.3]])}},

  // ---- Remote charges ----
  // Three claws shut one after the other, and the armour under them answers.
  stick:{db:-5,takes:3,make:rnd=>{const b=between(rnd,.03,.045);return stack([[bite(rnd,.75),0,1],[slam(rnd,.9,.4),0,.5],[tooth(rnd,0,.5),b,.9],[bite(rnd,1.15),b,.5],[tooth(rnd,2,.55),b*2,.9],[bite(rnd,1.25),b*2,.45],
    [level(ring(.8,plate(rnd,{low:210,life:.6,count:7,bright:.7}),knock(rnd,.6))),0,.25],[thud(130,60,.06,.3),0,.4]])}},
  // It can be set off now: a relay closes and the lamp hums on.
  armed:{db:-20,takes:2,make:rnd=>stack([[tooth(rnd,5,1.1),0,.9],[shape(tone(.09,1180,[1,.2]),t=>min(1,t/.004)*min(1,max(0,.09-t)/.01)),.01,.35],[cut(rnd,'electric-lamp',1.5,.07,.3),.02,.5]])},
  // The button in the cockpit.
  trigger:{db:-15,takes:2,make:rnd=>stack([[tooth(rnd,0,.85),0,1],[clack(rnd,{size:.8}),.004,.8],[tooth(rnd,4,.7),.075,.6]])},
  // It has lost its hold.
  slip:{db:-14,takes:2,make:rnd=>stack([[cut(rnd,'metal-scrape',1.2,.1,.35),0,.5],[bite(rnd,1.3),.02,.7]])}
}
