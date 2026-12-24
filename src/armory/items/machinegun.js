// The heavy machine gun pours: it fires for as long as the trigger is held, with nothing to wind up and nothing to
// wait for. What limits it is its barrel. That glows bay by bay, and a glowing barrel throws its rounds wide.
import {MathUtils} from 'three'
import {clip} from '../../mech/clip.js'
import {smith} from '../../arsenal/gunsmith.js'
import {X, TIP, PITCH, ROUNDS, AXLE, HINGE, BAYS, body, lid, rise, sprocket, inlet, bay, muzzle, bolt} from './machinegun/model.js'

const {clamp}=MathUtils
export const BARREL={
  shot:.026,cool:.15,       // heat of a shot, and what the barrel loses in a second. It is red all along after six seconds
  steady:.35,wild:.022      // up to this much heat it shoots straight, and so many radians more at full heat
}
const PULL=16               // rounds a second that the feed can draw. A little faster than the gun fires, so that the belt jerks
export const loose=warm=>BARREL.wild*Math.max(0,(warm-BARREL.steady)/(1-BARREL.steady))**1.5

const rules=battle=>{
  const guns=battle.fighters.flatMap(f=>Object.values(f.weapons).filter(w=>w.spec.item==='machinegun').map(w=>Object.assign(w,{warm:0,pull:0,f})))
  return {
    before(dt){
      for(const w of guns){
        const {cues}=w.f.drive,pull=Math.min(w.pull,PULL*dt)
        w.warm=Math.max(0,w.warm-BARREL.cool*dt);cues['warm.'+w.id]=w.warm
        w.pull-=pull;cues['belt.'+w.id]=((cues['belt.'+w.id]||0)+pull)%1
      }
    },
    fired(f,w){if(guns.includes(w)){w.pull++;w.warm=Math.min(1,w.warm+BARREL.shot)}},
    spread:(radians,f,spec)=>spec.item==='machinegun'?radians+loose(f.weapons[spec.id].warm):radians
  }
}

// It leans into the stream for as long as it runs. A round that sticks: it turns the gun up, the cover flies open, it
// shakes the bad round out and throws the cover shut.
const handling={
  burn:clip({keys:[{t:0,base:{move:[0,-.16,.1],turn:[.03,0,0]},chest:[.035,-.03,0],neck:[-.04,.03,0]}]}),shake:.009,
  cycle:{open:[[.12,0],[.24,1],[.74,1],[.82,0]]},
  jam:clip({keys:[
    {t:0},{t:.07,ease:'out','elbow.R':{kick:[.1,0,0]},chest:[.03,-.04,0],neck:[.12,-.3,0]},
    {t:.28,ease:'soft','shoulder.R':{kick:[-.18,0,-.06]},'elbow.R':{kick:[-.2,0,.55]},base:{move:[.05,-.04,-.05]},chest:[-.05,-.07,.04],neck:[.18,-.42,0]},
    {t:.42,ease:'hit','shoulder.R':{kick:[-.06,0,-.06]},'elbow.R':{kick:[.06,0,.75]},base:{move:[-.02,-.2,.03]},chest:[.05,-.06,-.02],neck:[.18,-.42,0]},
    {t:.52,ease:'soft','shoulder.R':{kick:[-.16,0,-.06]},'elbow.R':{kick:[-.14,0,.6]},base:{move:[.03,-.06,-.03]},chest:[-.03,-.06,.03],neck:[.18,-.42,0]},
    {t:.62,ease:'hit','shoulder.R':{kick:[-.04,0,-.06]},'elbow.R':{kick:[.08,0,.75]},base:{move:[-.02,-.22,.03]},chest:[.05,-.06,-.02],neck:[.16,-.36,0]},
    {t:.82,ease:'hit','elbow.R':{kick:[-.22,0,-.05]},'shoulder.R':{kick:[-.08,0,0]},base:{move:[.03,.04,-.06]},chest:[-.06,.03,.03],neck:[.04,-.1,0]},{t:1}
  ]})
}

// How far each piece of the barrel glows: the first bay from a fifth of the full heat on, the muzzle last.
const glow=(from,most)=>level=>most*clamp((level('warm')-from)/(1-from),0,1)**.7
const slide={at:[X,0,0],move:{z:{recoil:-.07}}},bays=[0,1,2]
export default smith({
  id:'machinegun',name:'Heavy machine gun',text:'An endless belt that keeps them behind the wall. The barrel glows when it has had enough.',good:'parts without armor, bricks, light walls',cost:'fresh armor',
  family:'stream',mass:4,kick:.7,hp:150,
  weapon:{kind:'shell',round:'stream',damage:3.4,burst:5,gap:.08,cooldown:.08,speed:180,range:80,spread:.007,heat:5,radius:.1,kick:.065}
},{
  slot:'hand',shots:null,rules,handling,
  finishes:{'olive/light':[0x4a4d31,.3,.54],'drab/armor':[0x32352a,.34,.52]},
  muzzle:[X,0,TIP],tip:'muzzle',
  joints:{
    barrel:slide,lid:{at:HINGE,turn:{x:{open:1.15}}},bolt:{at:[X,0,0],move:{z:{recoil:-.34}}},
    rise:{at:[X,0,0],move:{y:{belt:PITCH}}},inlet:{at:[X,0,0],move:{x:{belt:PITCH}}},
    sprocket:{at:AXLE,turn:{z:{belt:-2*Math.PI/ROUNDS}}}
  },
  signals:{belt:level=>level('belt'),bay0:glow(.18,.74),bay1:glow(.36,.72),bay2:glow(.54,.68),end:glow(.72,.55)},
  heats:{bay0:'bay0',bay1:'bay1',bay2:'bay2',muzzle:'end'},
  parts:{
    lid:{joint:'lid',draw:lid},
    body:{draw:body,hit:[{box:[[X,.02,-.15],[.8,1.05,2.5]]},{box:[[X-.4,-.94,.05],[1,.8,1.35]]}]},
    rise:{joint:'rise',draw:rise},sprocket:{joint:'sprocket',draw:sprocket},inlet:{joint:'inlet',draw:inlet},
    bolt:{joint:'bolt',draw:bolt},
    ...Object.fromEntries(bays.map(i=>['bay'+i,{joint:'barrel',draw:bay(i)}])),
    muzzle:{joint:'barrel',draw:muzzle,hit:[{capsule:[[X,0,BAYS[0]],[X,0,TIP-.1]],r:.3}]}
  }
})
