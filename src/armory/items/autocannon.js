// The autocannon hammers: four heavy shells, each with its own blow, and then a wait. It reaches across the whole
// arena, but the arm turns slowly under it.
import {MathUtils} from 'three'
import {clip} from '../../mech/clip.js'
import autocannon from '../../mechs/thunderhead/autocannon.js'

const {smoothstep}=MathUtils
const NAMES=['upper','lower']       // the barrels, in the order of its muzzles
const HIT=.03,HOLD=.075,HOME=.34     // seconds after a shot: the barrel is back, starts to come forward, stands again
const slam=t=>t<HIT?t/HIT:1-smoothstep(t,HOLD,HOME)
const TURN=10                       // notches a second that the drum can turn

const rules=battle=>{
  const guns=battle.fighters.flatMap(f=>Object.values(f.weapons).filter(w=>w.spec.item==='autocannon').map(w=>({f,w,shot:NAMES.map(()=>-9),owed:0})))
  return {
    before(dt){
      for(const g of guns){
        const {cues}=g.f.drive,{id}=g.w,step=Math.min(g.owed,TURN*dt)
        NAMES.forEach((name,i)=>cues[name+'.'+id]=slam(battle.time-g.shot[i]))
        g.owed-=step;cues['notch.'+id]=((cues['notch.'+id]||0)+step)%1
      }
    },
    fired(f,w){
      const g=guns.find(g=>g.w===w)
      if(g){g.shot[(w.turn-1)%NAMES.length]=battle.time;g.owed++}
    }
  }
}
// It swings the gun out and slams the drum against its own hip.
const handling={jam:clip({keys:[
  {t:0},{t:.07,ease:'out','elbow.R':{kick:[.14,0,0]},chest:[.03,-.04,0],neck:[.15,-.35,0]},
  {t:.3,ease:'soft','shoulder.R':{kick:[0,0,-.26]},'elbow.R':{kick:[.5,-.12,0]},base:{move:[.1,-.05,0]},chest:[.02,-.06,.07],neck:[.22,-.45,0]},
  {t:.5,ease:'hit','shoulder.R':{kick:[0,0,.3]},'elbow.R':{kick:[.6,.12,0]},base:{move:[-.2,-.24,.02]},chest:[.07,-.02,-.1],neck:[.2,-.35,0]},
  {t:.6,ease:'out','shoulder.R':{kick:[0,0,.1]},'elbow.R':{kick:[.5,0,0]},base:{move:[-.08,-.1,0]},chest:[.02,-.03,-.03],neck:[.2,-.4,0]},
  {t:.92,ease:'soft','elbow.R':{kick:[-.05,0,0]}},{t:1}
]})}
export default {...autocannon,slot:'hand',rules,handling,text:'Four heavy shells, one barrel after the other, walked onto the target from across the arena.',good:'any distance, worn armor',cost:'anybody who gets close'}
