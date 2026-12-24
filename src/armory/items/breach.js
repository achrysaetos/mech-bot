import {shotgun} from '../../arsenal/breach.js'
import {breach} from '../../arsenal/numbers.js'
import {CARRIED} from '../../mech/carried.js'
import {clip} from '../../mech/clip.js'

// The trigger fires one barrel, and the other one too if it is still held GAP later. Each barrel costs half the heat and half
// the wait. LOAD is how long the gun takes to break open, load and shut, see `after` in src/arsenal/numbers.js. That
// happens at the end of the wait, so that the gun is ready the moment it snaps shut.
const COOLDOWN=3.8,GAP=.16,LOAD=1.3,OPENS=1-LOAD/COOLDOWN
// The shot loses its punch in the air: all of it up to 16 metres, a third at 38.
const NEAR=16,FAR=38,LEFT=.33
const {reload,...common}=CARRIED.breach
const handling={...common,climb:.1,reload:clip({keys:[
  {t:0},
  // Both barrels: the arm swings the long gun back down, and the pilot looks at it.
  {t:.22,ease:'soft','elbow.R':{kick:[.05,0,0]},base:{move:[0,-.14,-.06]},chest:[.03,-.04,-.02],neck:[.08,-.14,0]},{t:OPENS-.04,ease:'soft',chest:[0,-.03,0],neck:[.1,-.2,0]},
  // The same moves as with the crane's gun, in the time that is left.
  ...reload.keys.filter(k=>k.t>.13&&k.t<.8).map(k=>({...k,t:Math.min(1,OPENS+k.t*1.7/COOLDOWN)}))
]})}

// `empty1` and `empty2` say which barrels are waiting for a shell. The model reads them for its lamps and its loader.
const rules=battle=>{
  const guns=battle.fighters.flatMap(f=>Object.values(f.weapons).filter(w=>w.spec.item==='breach'&&w.spec.row).map(w=>({f,w,busy:false}))),empty=(f,w,barrel,level)=>{f.drive.cues[`empty${barrel}.${w.id}`]=level}
  const load=(f,w)=>{for(const barrel of [1,2])empty(f,w,barrel,0)}
  return {
    blow(amount,{by,spec,at}){
      if(!guns.some(g=>g.w.spec===spec))return amount
      const far=Math.hypot(at.x-by.drive.pos.x,at.z-by.drive.pos.z)
      return amount*(1-(1-LEFT)*Math.min(1,Math.max(0,far-NEAR)/(FAR-NEAR)))
    },
    fired(f,w){
      const g=guns.find(g=>g.w===w)
      if(!g)return
      // With the trigger held, the next shot comes in the same tick in which the gun is ready.
      if(!g.busy)load(f,w)
      empty(f,w,(w.turn-1)%2+1,1)
    },
    after(){
      for(const g of guns){
        const {f,w}=g
        if(g.busy&&w.phase==='ready'&&w.clock)w.at=battle.time+w.clock-LOAD
        if(w.phase==='ready'&&!w.clock)load(f,w)
        g.busy=w.phase==='firing'
      }
    }
  }
}
export default {...shotgun({...breach,shots:null,kick:26,mass:6,name:'Shotgun',
  weapon:{...breach.weapon,row:1,gap:GAP,cooldown:COOLDOWN,damage:22,spread:.14,push:.11,heat:24,range:50}}),
  slot:'hand',rules,handling,text:'Two giant barrels. Tap for one, hold for both. Takes an arm off at 15 meters, and both at once throw all but the heaviest mechs back.',good:'whoever rushes you, corners',cost:'distance, and your footing'}
