import {RATE, fall, fade, shape, drive, low, high, band, stack, tape, loop, crackle, scatter, clip, level, weave, mix, between} from '../dsp.js'
import {clack, hit, slide, ram, tube} from '../parts.js'
import {louder} from '../mixer.js'

const {min,max,exp,hypot,floor,ceil}=Math
const cut=(rnd,name,rate,from=0,to=Infinity)=>level(clip(name,{rate:rate*between(rnd,.95,1.05),from,to}))
// The one breath in this recording with which a fire catches.
const whoomp=(rnd,rate)=>high(cut(rnd,'fire-whoosh',rate,1.06),52)
// Flames never stand still: `hz` times a second they grow or shrink by chance, `depth` of the way down to nothing.
function flicker(rnd,x,hz,depth){
  const at=Array.from({length:ceil(x.length/RATE*hz)+2},()=>1-depth*rnd())
  return shape(x,t=>{const i=floor(t*hz),u=t*hz-i;return mix(at[i],at[i+1],u*u*(3-2*u))})
}
// Burning gel that is thrown: the roar of the flame, the pressure of the nozzle on top, and the fuel that tears on its way.
const roar=(rnd,s)=>high(stack([
  [flicker(rnd,level(low(weave(rnd,clip('jet-takeoff',{rate:.56}),s,.6),2600)),13,.6),0,1],
  [flicker(rnd,level(weave(rnd,clip('jet-launch',{rate:.8}),s,.7)),6,.4),0,.6],
  [flicker(rnd,level(low(weave(rnd,clip('steam-jet',{rate:.6}),s,.6),7000)),19,.7),0,.2],
  [level(band(crackle(rnd,s,70,2),1900,.7)),0,.3]],s),62)
// The fuel in the pipe runs out: slower, darker, and then only drips that burn.
const starve=(rnd,s)=>shape(low(tape(roar(rnd,s),t=>.35+.65*exp(-t/.3),s),t=>6000*exp(-t/.2)+300),t=>exp(-t/.22)*min(1,(s-t)/.2))
const burn={db:-1,loops:true,make:rnd=>loop(drive(roar(rnd,4.2),1.4),.5)}
// Fuel that lies and burns: no pressure any more, just a low flutter, and the spit of what boils in it.
const blaze={db:-9,loops:true,make:rnd=>{
  const s=4.6
  return loop(high(stack([[flicker(rnd,level(low(weave(rnd,clip('jet-takeoff',{rate:.36}),s,1),900)),7,.85),0,1],[level(band(crackle(rnd,s,16,2),1500,.6)),0,.7],[flicker(rnd,level(weave(rnd,clip('heat-sizzle',{rate:.62}),s,.6)),4,.9),0,.2]],s),70),.5)
}}
// It takes: the moment that armour begins to burn.
const alight={db:-6,takes:3,make:rnd=>stack([[fade(fall(.4,150,62,.05),.08,.006),0,.4],[fade(whoomp(rnd,1.7),.2,.01,.05),0,.8],[shape(roar(rnd,.8),t=>min(1,t/.05)*exp(-t/.18)),.01,.9],[fade(cut(rnd,'heat-sizzle',.85),.25,.01),.05,.35]],.85)}

export const fire={
  flamethrower:{
    // The valve opens, the pilot flame takes it, and it catches with a thump of air.
    shot:{db:-2,takes:4,make:rnd=>{
      const s=.95
      return drive(stack([[clack(rnd,{size:1.7,life:.07}),0,.45],[fade(cut(rnd,'steam-burst',1.1,0,.4),.06),.01,.35],[fade(fall(s,140,55,.05),.1,.004),.04,.5],
        [whoomp(rnd,1.2),.03,.8],[shape(roar(rnd,s),t=>min(1,t/.07)*min(1,(s-t)/.5)),.04,1.1]],s),1.4)
    }},
    after:{db:-7,takes:3,make:rnd=>stack([[starve(rnd,1),0,1],[clack(rnd,{size:1.9,life:.09}),.07,.5],[fade(high(cut(rnd,'steam-vent',.8),900),.22,.02),.1,.28]],1.5)},
    burn,blaze,alight
  },
  // A drum of fuel: gas pushes it out, so it coughs instead of cracking. Then the crane fetches the next one, on the clock of the model in items/napalm.js.
  napalm:{
    shot:{db:1,takes:3,make:rnd=>drive(stack([[tube(rnd,{pitch:58,seconds:1.2}),0,.9],[fade(cut(rnd,'steam-burst',.52),.3,.004,.05),.004,.75],[hit(rnd,'metal-gate',.6),.02,.35],
      [shape(roar(rnd,.9),t=>min(1,t/.1)*exp(-t/.25)*min(1,(.9-t)/.1)),.1,.6]],1.5),1.3)},
    after:{db:-12,takes:2,make:rnd=>{
      const work=(seconds,pitch)=>ram(rnd,seconds,{pitch,hiss:.4}),turn=shape(level(weave(rnd,clip('machine-crane',{rate:.8}),1.5,.7)),t=>min(1,t/.1,(1.5-t)/.12))
      return stack([[work(1.5,96),.7,.6],[clack(rnd,{size:2,life:.1}),2.18,.6],[turn,2.24,.5],[clack(rnd,{size:1.7,life:.08}),3.72,.55],[work(1.25,72),3.8,.5],
        [clack(rnd,{size:1.5,life:.07}),5.5,.6],[slide(rnd,.14,{from:900,to:500}),5.52,.4],[level(hit(rnd,'metal-drop',.55)),5.6,.7],[fade(clip('metal-drum',{rate:.62,from:.53,to:1}),.22),5.6,.8],[clack(rnd,{size:3.2,life:.2}),5.64,.8]],6.6)
    }},
    // The drum splits, and all of it catches at once: a wall of air that swells and rolls, not a bang. Then it rains down and burns where it falls.
    land:{db:3,takes:3,make:rnd=>{
      const s=2.8,body=low(roar(rnd,s),t=>600+9000*min(1,t/.07)*exp(-max(0,t-.15)/.5))
      return drive(stack([[hit(rnd,'metal-gate',.62),0,.4],[fade(cut(rnd,'blast-field',.62),.4,.002,.06),0,1],[fade(fall(1.2,110,46,.08),.24,.006),0,.55],
        [shape(body,t=>min(1,t/.06)*exp(-max(0,t-.25)/.6)*min(1,(s-t)/.4)),.01,1.4],[whoomp(rnd,.8),.03,.7],
        [scatter(rnd,1.6,26,{make:()=>fade(cut(rnd,'heat-sizzle',between(rnd,.9,1.6),between(rnd,0,.5),1),between(rnd,.03,.08),.004),when:()=>.3+1.2*rnd(),level:()=>between(rnd,.15,.6)}),0,.5]],s),1.5,.1)
    }},
    blaze,alight
  }
}
// What burns is heard for as long as it burns: the floor from its nearest flame, and every machine from its chest.
export function flames(score){
  const {mixer,match:{battle}}=score,name=['gun.napalm.blaze','gun.flamethrower.blaze'].find(n=>mixer.has(n))
  if(!name)return
  let near=1/0,much=0,at
  for(const p of battle.fields)if(p.kind==='fire'&&!p.spent){
    const d=hypot(p.at.x-mixer.ear.x,p.at.z-mixer.ear.z)
    much+=p.radius*min(1,p.left);if(d<near){near=d;at=[p.at.x,.6,p.at.z]}
  }
  score.bed(name,much?louder(min(1,much/12)):-60,.85,{key:'blaze',at,time:.15})
  for(const {f} of score.actors)score.bed(name,f.burning>0?louder(min(1,.3+f.burning/4))+(score.own(f.id)?2:0):-60,1.12,{key:'blaze'+f.id,at:score.chest(f),time:.12})
}
