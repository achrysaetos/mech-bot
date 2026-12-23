// How steadily a mech holds its guns. `f.spread` is the radius in radians of the circle that its
// next shot falls in, on top of the gun's own scatter. Running, flying, firing and being hit open it.
import {MathUtils} from 'three'

const {damp}=MathUtils
export const AIM={
  stand:.002,walk:.005,turn:.004,boost:.028,air:.024,
  kick:.02,           // for a shot that kicks as hard as the mech can take
  hit:.0004,          // per point of damage
  most:.06,open:12,close:3   // widest circle, and how fast it opens and closes, per second
}
const GUIDED=['missile','mine','slam','melee']

export const steadiness=battle=>{
  for(const f of battle.fighters)Object.assign(f,{sway:AIM.stand,jolt:0,spread:AIM.stand})
  return {
    before(dt){
      for(const f of battle.fighters){
        const {drive,mech:{chassis:c}}=f,{vel,boost,fly,angular}=drive
        const want=AIM.stand+(AIM.walk*Math.min(1,vel.length()/c.walk)*(1-boost)+AIM.boost*boost*(1-(c.steady??0))+AIM.air*fly+AIM.turn*Math.min(1,Math.abs(angular)/c.turn))*f.strain.sway
        f.sway=damp(f.sway,want,want>f.sway?AIM.open:AIM.close,dt)
        f.jolt=damp(f.jolt,0,AIM.close,dt)
        f.spread=Math.min(AIM.most,f.sway+f.jolt)*f.given('spread')
      }
    },
    spread:(radians,f,spec)=>GUIDED.includes(spec.kind)?radians:radians+f.spread+(spec.wide??0),
    after(){
      for(const e of battle.events){
        const f=battle.fighters[e.who]
        if(e.type==='hit'&&e.by!==e.who)f.jolt+=AIM.hit*e.damage
        if(e.type==='recoil')f.jolt+=AIM.kick*Math.min(1.5,e.share)
      }
    }
  }
}
