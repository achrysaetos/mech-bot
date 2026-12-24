// A twin gun that shoots rockets and grenades out of the air. The rules are in src/combat/support.js.
import {smith} from '../../arsenal/gunsmith.js'
import {family, catchable} from '../../combat/family.js'
import {model} from './interceptor/model.js'
// How far away a shot is, in metres, when a pilot thinks of it.
const NEAR=60
export default smith({id:'interceptor',name:'Anti-missile gun',slot:'hip',mass:1.5,hp:70,text:'Press it and it shoots rockets and grenades out of the air, until it’s empty.',good:'rockets, grenades, mortar',cost:'bullets, heavy cannon, lasers',
  gear:{full:8,runs:true},loads:[...Array(8)].map((_,i)=>'clip'+i),answers:s=>family(s)==='explosive',
  pilot:({f,battle},s)=>!s.on&&battle.shots.some(o=>!o.spent&&battle.fighters[o.who].team!==f.team&&catchable(o.spec)&&o.at.distanceTo(f.drive.pos)<NEAR&&o.vel.dot(f.drive.pos.clone().sub(o.at))>0),
  // On top of the body, where it sees over the head and nothing stands in the way of its barrels.
  seats:{
    kestrel:{joint:'chest',at:[0,9,-1.45],scale:1.08},thunderhead:{joint:'pauldron.R',side:'R',at:[3.37,9.11,-.04],scale:1.2},
    longreach:{joint:'chest',at:[2.12,10.15,-1.2],fit:{post:.4,arm:1.1}},broadside:{joint:'chest',at:[0,11.2,-.95],fit:{post:1.65}},
    stiletto:{joint:'chest',at:[0,9.75,-.45],scale:.8,fit:{post:.6}}
  }},model)
