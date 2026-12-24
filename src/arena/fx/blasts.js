// The fire of the two big guns that a hand can carry. All their gas is out within a few hundredths of a second, so the
// tongue is there in full before the eye can follow it. The usual ball of fire and its light are in effects.js.
import {JET} from '../gas.js'

const POWDER=[.46,.45,.44],between=(a,b)=>a+Math.random()*(b-a)
// `vents` are metres from the muzzle back to the openings of the brake.
const BLASTS={
  pike:{size:6.4,life:.24,vents:[.25,.52],wide:3.6},
  breach:{size:5.4,life:.2,vents:[.3],wide:2.6}
}
export const blasts=({fx})=>{
  let fighters=[]
  return {
    reset(match){fighters=match.battle.fighters},
    event(e){
      const blast=e.type==='fire'&&BLASTS[fighters[e.who].mech.weapons[e.weapon]?.item]
      if(!blast)return
      const [x,y,z]=e.at,[a,b,d]=e.dir,level=Math.hypot(a,d)||1,i=d/level,j=-a/level
      fx.gas.add(JET,x,y,z,a*9,b*9,d*9,{size:blast.size*between(.9,1.1),life:blast.life,color:POWDER,burn:2.4,glare:11,way:[a,b,d],opacity:.75,drag:4})
      for(const back of blast.vents)for(const k of [-1,1])
        fx.gas.add(JET,x-a*back,y-b*back,z-d*back,i*k*4,.3,j*k*4,{size:blast.wide*between(.85,1.15),life:blast.life*.8,color:POWDER,burn:2,glare:9,way:[i*k-a*.3,.06,j*k-d*.3],opacity:.7,drag:4})
    }
  }
}
