// The harpoon and its winch. What it does once and what goes on for a while, and `winch`, which the score calls for
// every mech in every picture. The rules are in src/combat/cable.js.
import {tone, fall, crackle, knock, fade, shape, drive, low, high, band, stack, scatter, between, clip, level, weave, tape, loop, plate, ring} from '../dsp.js'
import {clack, hit, slide, casing, cannon, report} from '../parts.js'

const {exp,min,max,abs,PI,sin}=Math
const part=(name,rate,from=0,to)=>level(clip(name,{rate,from,to}))
// A steel rope that is struck: a low string whose tone drops as it lets go, and the crack that runs along it.
const string=(rnd,{seconds=1.1,from=150,to=74,life=.28}={})=>stack([
  [fade(drive(tone(seconds,t=>to+(from-to)*exp(-t/.09)+2.5*sin(t*38),[1,.7,.85,.4,.5,.3,.22,.18,.1]),1.6),life,.002),0,.9],
  [fade(fall(seconds*.6,1900,520,.03),.05,.001),0,.35],[fade(high(part('metal-screech',.55,.1),300),.16,.004),.01,.3]],seconds)

export const harpoon={
  harpoon:{
    // Gas throws a third of a tonne of steel out of the barrel: more shove than crack, and the drum screams behind it.
    shot:{db:2,takes:4,make:rnd=>stack([
      [cannon(rnd,{size:2.6,crack:.55,punch:1.5,boom:.7,metal:.6,low:150,seconds:.9,push:2.6}),0,.85],[report(rnd,'blast-mortar',{rate:.8,time:.22,hold:.03}),0,.7],
      [part('steam-burst',.8,0,.5),.01,.35],[hit(rnd,'metal-forge',.62),.012,.55],[fade(high(part('metal-slide',1.7,.05,.6),500),.2,.01),.02,.4]],1.2)},
    more:{
      // The drum runs out: a rattle of steel rope over a wheel that is too fast to count.
      run:{db:-7,loops:true,make:rnd=>loop(stack([
        [level(weave(rnd,clip('gun-chain',{rate:1.9}),2.2,.3)),0,.7],[level(high(weave(rnd,clip('metal-slide',{rate:1.5}),2.2,.4),350)),0,.6],[level(band(weave(rnd,clip('tool-grinder',{rate:.8}),2.2,.6),900,.6)),0,.3]],2.2),.25)},
      // It hauls: a gear motor under load, the pawl on the ratchet wheel, and a rope that groans.
      haul:{db:-3,loops:true,make:rnd=>{
        const s=3,beat=.125
        return loop(drive(stack([
          [level(weave(rnd,clip('machine-crane',{rate:.8}),s,1.1)),0,.8],[level(weave(rnd,clip('machine-hoist',{rate:.62}),s,.9)),0,.7],[tone(s,t=>57+2*sin(2*PI*t*4),[1,.75,.5,.6,.2,.3]),0,.16],
          [scatter(rnd,s,s/beat|0,{make:()=>level(fade(hit(rnd,'gun-bolt',.78),.035)),when:i=>i*beat,level:()=>between(rnd,.7,1)}),0,.95],
          [level(low(weave(rnd,clip('metal-creak',{rate:.5}),s,.9),3200)),0,.6]],s),1.7),.3)}},
      // The point goes through plate, and four flukes spring open behind it.
      hook:{db:4,takes:3,make:rnd=>stack([
        [level(knock(rnd,.8)),0,.7],[part('metal-smash',.72,0,.7),0,.8],[hit(rnd,'metal-forge',.5),.004,.9],[fade(fall(.4,210,52,.03),.09,.001),0,.9],
        [clack(rnd,{size:2.4,life:.14}),.075,.9],[clack(rnd,{size:1.8,life:.1}),.1,.6],[fade(ring(.9,plate(rnd,{low:140,life:.7})),.3),.004,.35]],1.1)},
      // All the slack is gone at once.
      taut:{db:3,takes:3,make:rnd=>stack([[string(rnd,{from:190,to:92}),0,.8],[fade(high(string(rnd,{from:560,to:370,life:.2}),300),.3),.003,.5],[clack(rnd,{size:3.4,life:.18}),0,.6],[fade(high(part('machine-creak',.8,.4,2.2),250),.5,.04),.05,.8]],1.7)},
      // A few strands of it part.
      fray:{db:-3,takes:5,make:rnd=>stack([[fade(part('whip-crack',between(rnd,1.25,1.6)),.05),0,.6],[string(rnd,{seconds:.4,from:520,to:360,life:.07}),.004,.7],[scatter(rnd,.12,4,{make:()=>level(fade(crackle(rnd,.02,2000),.006)),level:()=>between(rnd,.4,1)}),.02,.35]],.5)},
      // All of it does. The ends whip away and the drum spins free.
      snap:{db:6,takes:3,make:rnd=>stack([
        [part('whip-crack',.8),0,1.3],[part('whip-crack',.5),.03,1],[high(string(rnd,{seconds:1.3,from:420,to:96,life:.3}),90),0,.6],[report(rnd,'blast-shotgun',{rate:.95,time:.07,hold:.02}),0,.45],
        [shape(high(tape(clip('air-whizz'),t=>1.5-.7*min(1,t/.35),.5),300),t=>min(1,t/.05)*exp(-t/.14)),.06,.5],[part('metal-chain',.7),.28,.4],[level(shape(clip('motor-spindown',{rate:1.3}),t=>min(1,t/.05)*exp(-t/.5))),.05,.35]],1.8)},
      // The flukes fold and it falls out.
      free:{db:-5,takes:3,make:rnd=>stack([[clack(rnd,{size:1.7,life:.1}),0,.9],[slide(rnd,.2,{from:1200,to:700}),.05,.5],[part('metal-chain',.85),.12,.45]],.8)},
      // It runs into the muzzle and is locked there.
      home:{db:-1,takes:3,make:rnd=>stack([[clack(rnd,{size:3.6,life:.2}),0,1],[hit(rnd,'metal-forge',.7),.01,.6],[clack(rnd,{size:1.8,life:.09}),.16,.6]],.9)},
      // After a cut: the arm runs out with the next one, swings it over, seats it and goes back. The seconds are those of RIG.
      rig:{db:-6,takes:1,make:rnd=>{
        const s=6.2,at=share=>share*s,push=(seconds,rate)=>level(shape(weave(rnd,clip('machine-ram',{rate}),seconds,.8),t=>min(1,t/.06)*min(1,(seconds-t)/.08)))
        return stack([[clack(rnd,{size:2,life:.1}),at(.15),.6],[push(at(.2),.9),at(.16),.5],[push(at(.13),.7),at(.37),.65],[slide(rnd,at(.16),{from:700,to:1100}),at(.52),.5],
          [clack(rnd,{size:4,life:.24}),at(.68),1.1],[casing(rnd,2.2),at(.7),.15],[push(at(.12),1),at(.72),.45],[clack(rnd,{size:2.6,life:.14}),at(.985),.8]],s+.4)}}
    }
  }
}
// The drum and the motor, for as long as they turn. `run` starts, moves and ends a loop, see score.js.
export function winch({f,spool},run,own,dt){
  let out=0,pull=0,at
  for(const w of Object.values(f.weapons))if(w.spec.item==='harpoon'){
    const was=spool.get(w.id)??w.spool,speed=dt>0?abs(w.spool-was)*.66/dt:0
    spool.set(w.id,w.spool)
    if(!w.line&&speed<.5)continue
    at=w.line?.from.toArray();out=max(out,speed);pull=max(pull,w.line?.phase==='haul'?w.line.taut:0)
  }
  const near=own?3:0
  // It labours the more, the slower the other end comes.
  run('drum','gun.harpoon.run',out>3?near-14+14*min(1,out/60):-60,.55+.75*min(1,out/90),{time:.03,...at&&{at}})
  run('winch','gun.harpoon.haul',pull>.05?near-9+9*pull:-60,.72+.5*min(1,out/14),{time:.05,...at&&{at}})
}
