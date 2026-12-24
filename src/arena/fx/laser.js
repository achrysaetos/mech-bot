// The two ends of a laser, and the smoke on its way. The line itself is a beam in src/flight/.
// The lens lights up while the gun opens. Where the light lands, steel melts: the longer it stays on one part, the
// bigger the white spot and the more metal runs off. Smoke on its way lights up, and what lights up is lost to the target.
import {Vector3} from 'three'
import {haze} from '../../combat/support.js'
import {Tubes, LIGHT, BEAM} from '../../flight/tubes.js'
import {air} from '../../render/layers.js'
import {some, between} from '../particles.js'
import {PUFF} from '../gas.js'

const {max,min,exp,random,sin}=Math
const LIGHTS=[.62,.76,1],MOLTEN=[1,.62,.26],SOOT=[.07,.066,.062]
const LASTS=.15,PIECES=7     // seconds without a new pulse until it is off, and in how many pieces it looks for smoke
const FINS=1.7,HISS=1        // metres from the lens back to the fins, and seconds that they blow off heat after a burn
const at=new Vector3(),to=new Vector3(),near=new Vector3()

export const laser=({root,fx,pipeline})=>{
  const tubes=new Tubes(120);root.add(air(tubes.mesh))
  let beams=new Map(),guns=[],battle=null,now=0
  const own=(e,match)=>match.battle.fighters[e]?.mech.weapons
  const spot=(v,w,[r,g,b],power,heat)=>tubes.put(v.x,v.y-w*.8,v.z,w,v.x,v.y+w*.8,v.z,w,r,g,b,LIGHT,power,power,heat,0,0,0,0,0)
  return {
    reset(match){
      beams.clear();tubes.clear();battle=match?.battle;now=battle?.time??0
      guns=(battle?.fighters??[]).flatMap(f=>Object.values(f.weapons).filter(w=>w.spec.round==='cutter').map(w=>({f,w})))
    },
    event(e,match){
      if(e.type==='beam'&&own(e.who,match)?.[e.weapon]?.round==='cutter'){
        const key=e.who+e.weapon,b=beams.get(key)??beams.set(key,{to:new Vector3(),out:new Vector3(0,1,0),way:null}).get(key)
        b.fighter=match.battle.fighters[e.who];b.mount=own(e.who,match)[e.weapon].mounts[0]
        b.time=e.time;b.bite=e.heat??0;b.to.fromArray(e.to);b.out.fromArray(e.from).sub(b.to);b.far=b.out.length();b.out.normalize();b.lands=false
        b.aim=b.out.clone().negate();b.way??=b.aim.clone()
      }
      const b=(e.type==='hit'||e.type==='impact')&&beams.get((e.type==='hit'?e.by:e.who)+e.weapon)
      if(!b||e.time-b.time>LASTS)return
      b.lands=true
      if(e.surface)b.out.fromArray(e.surface.normal)
    },
    update(dt,match){
      now=match.battle.time
      // The fins hiss once the beam is off, and never while it burns: steam there would hide what you aim at.
      for(const g of guns){
        const {f,w}=g,on=beams.has(f.id+w.id)
        g.hiss=on?HISS*(w.warm??.5):max(0,(g.hiss??0)-dt)
        if(on||!g.hiss||!dt||!f.alive||!some(dt*13))continue
        const {at:from,dir}=f.drive.muzzle(w.spec.mounts[0]),k=random()<.5?-1:1
        from.addScaledVector(dir,-FINS)
        fx.burst('steam',from.set(from.x-dir.z*k*.5,from.y+.35,from.z+dir.x*k*.5),{size:.32,v:{x:-dir.z*k*2.6,y:2.2,z:dir.x*k*2.6}})
      }
      for(const [key,b] of beams){
        if(now-b.time>LASTS){beams.delete(key);continue}
        // The spot rides on the end of the line that src/flight/flight.js draws, also between two pulses.
        b.to.copy(b.fighter.drive.muzzle(b.mount).at).addScaledVector(b.way.lerp(b.aim,1-exp(-22*dt)).normalize(),b.far)
        if(!b.lands||!dt)continue
        const {x,y,z}=b.to,{x:i,y:j,z:k}=b.out,left=exp(-haze(battle.clouds??[],b.fighter.drive.muzzle(b.mount).at,b.to)/3)
        // Sparks fly off at once. Metal runs only once the beam has bitten in, and then it falls in heavy drops.
        fx.spray(x+i*.1,y+j*.1,z+k*.1,i,j+.25,k,dt*46*left,13,.024,{wide:.75,life:.8})
        fx.spray(x+i*.1,y+j*.1,z+k*.1,i*.6,j*.3,k*.6,dt*(4+44*b.bite)*left,3.4,.06,{wide:.55,heat:.86,life:1.7})
        if(some(dt*(1+3*b.bite)*left))fx.gas.add(PUFF,x+i*.4,y+.3,z+k*.4,i*.8,1.6,k*.8,{size:between(.35,.6),life:between(.7,1.1),color:SOOT,opacity:.3,burn:0,rise:1.3,swell:.9,turn:random()*6})
      }
    },
    face(camera){
      tubes.count=0
      // The light in the lens comes up as the petals open.
      for(const {f,w} of guns){
        const {cues}=f.drive,raise=w.phase==='windup'?cues['raise.'+w.id]||0:0,on=beams.has(f.id+w.id)
        if(!on&&raise<.05||f.zones[f.mech.mounts[w.spec.mounts[0]]?.zone]?.lost)continue
        f.drive.locate(f.mech.mounts[w.spec.mounts[0]].joint,f.mech.mounts[w.spec.mounts[0]].at,at)
        const k=on?1:raise**2
        spot(at,.05+.06*k,LIGHTS,20*k,1);pipeline?.glow(at,LIGHTS,16*k,8)
      }
      for(const b of beams.values()){
        const {at:from}=b.fighter.drive.muzzle(b.mount);at.copy(from)
        let lost=0
        if(battle.clouds?.length)for(let i=1;i<=PIECES;i++){
          near.copy(at);at.lerpVectors(from,b.to,i/PIECES)
          const here=haze(battle.clouds,near,at)
          if(here>.05){
            const power=2.2*exp(-lost/3)*min(1,here/2)
            tubes.put(near.x,near.y,near.z,.26,at.x,at.y,at.z,.26,...LIGHTS,BEAM,power,power*exp(-here/3),0,0,0,0,0,.2)
          }
          lost+=here
        }
        if(!b.lands)continue
        const left=exp(-lost/3),beat=.85+.15*sin(now*61)*sin(now*23),k=left*beat
        to.copy(b.to).addScaledVector(b.out,.06)
        spot(to,.09+.13*b.bite,MOLTEN,(16+30*b.bite)*k,1);spot(to,.3+.35*b.bite,MOLTEN,(1.2+1.6*b.bite)*k,.2)
        pipeline?.glow(to.addScaledVector(b.out,.6),MOLTEN,(50+150*b.bite)*k,9+4*b.bite)
      }
      tubes.end(camera)
    }
  }
}
