import {clip} from '../../mech/clip.js'
import {O} from '../../mech/forge.js'
import {boom, barrel, front, FRONT, MUZZLES} from '../../mechs/kestrel/shoulderguns.js'
import {PAINT} from '../../arsenal/gunsmith.js'
import {stand} from './shoulder/stand.js'
import {barrels, signals} from './shoulder/barrels.js'

// At rest the barrels look up. Kestrel holds them in a fork of its own, on every other class they bring a stand.
const UP=.52,HIGH=1.02,seat=(at,scale)=>({at:at.map((n,i)=>i===1?n+HIGH*scale:n),turn:[-UP,0,0],scale})
// Nobody can reach them when they jam. They tip up, the barrels are drawn back once, and all of it is thrown forward.
const boomed=(...kick)=>({'guns:boom':{kick}}),pulled=[[.3,0],[.58,1],[.66,1],[.72,0]]
const handling={cycle:{shot0:pulled,shot1:pulled},jam:clip({keys:[
  {t:0},{t:.07,ease:'out',...boomed(.07,0,0),neck:[-.05,-.15,0]},
  {t:.34,ease:'soft',...boomed(-.5,0,.1),chest:[-.04,-.04,0],neck:[-.16,-.3,0]},{t:.64,...boomed(-.54,0,.1),chest:[-.06,-.04,0],neck:[-.16,-.3,0]},
  {t:.84,ease:'hit',...boomed(.08,0,0),base:{move:[0,-.1,.06]},chest:[.08,0,0],neck:[-.04,-.1,0]},{t:1}
]})}
const both=make=>Object.fromEntries([-1,1].flatMap((side,i)=>make(side,i)))
export default {id:'guns',handling,rules:barrels('guns',{back:.42}),name:'Twin guns',slot:'shoulders',mass:3,hp:120,text:'Two quick shots, the instant you press.',good:'whoever peeks',cost:'armor',
  weapon:{kind:'beam',damage:19,cooldown:1.1,burst:2,gap:.12,range:85,heat:15},
  seats:{broadside:seat([1.8,9.72,-1.6],1),longreach:seat([1.5,10.6,-1.7],.85),stiletto:seat([1.3,9.9,-1.3],.75)},
  finishes:{'cast/frame':PAINT['cast/frame'],'steel/mid':PAINT['steel/mid']},
  muzzle:MUZZLES,tip:['front0','front1'],
  joints:{boom:{at:O,aim:{pitch:[-.2,1.1],yaw:[-.16,.16],rate:1.8}},...both((_,i)=>[['tube'+i,{parent:'boom',at:MUZZLES[i],move:{z:{['back'+i]:-.42}}}],['front'+i,{parent:'tube'+i,at:[0,MUZZLES[i][1],FRONT]}]])},
  signals:signals(2),
  parts:{
    body:{joint:'boom',draw:boom,hit:[{box:[[0,0,.1],[1.4,1.5,2.9]]},{box:[[0,0,2.9],[.6,1.2,2.9]]}]},
    ...both((side,i)=>[['tube'+i,{joint:'tube'+i,draw:f=>barrel(f,side)}],['front'+i,{joint:'front'+i,draw:f=>front(f,side)}]]),
    stand:{draw:f=>stand(f.at(O,[UP,0,0]).at([0,-HIGH,0]),{y:HIGH,wide:.73,r:.27})}
  },
  outfit(spec,{mech}){
    if(mech.id!=='kestrel')return spec
    const {'guns:stand':_,...parts}=spec.parts
    return {...spec,parts}
  }}
