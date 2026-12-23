// Its turret is drawn by src/mech/support.js and its rules are in src/combat/support.js.
import {family, catchable} from '../../combat/family.js'
// How far away a shot is, in metres, when a pilot thinks of it.
const NEAR=60
export default {id:'interceptor',name:'Anti-missile gun',slot:'hip',mass:1.5,text:'Press it and it shoots rockets and grenades out of the air, until it’s empty.',good:'rockets, grenades, mortar',cost:'bullets, heavy cannon, lasers',
  gear:{full:8,runs:true},answers:s=>family(s)==='explosive',
  pilot:({f,battle},s)=>!s.on&&battle.shots.some(o=>!o.spent&&battle.fighters[o.who].team!==f.team&&catchable(o.spec)&&o.at.distanceTo(f.drive.pos)<NEAR&&o.vel.dot(f.drive.pos.clone().sub(o.at))>0),
  outfit:(spec,{seat})=>({...spec,support:{...spec.support,interceptor:seat}})}
