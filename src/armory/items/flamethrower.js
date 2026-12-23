import {gun} from '../draft.js'
import {BURN, fire} from '../../combat/fire.js'
const FUEL=.2
export default gun({id:'flamethrower',name:'Flamethrower',text:'Thirty meters of burning fuel. It sticks, overheats their guns and leaves the floor on fire.',good:'corners, hot guns, the shield',cost:'distance',
  family:'stream',mass:4.5,kick:0,hp:140,rules:fire,
  weapon:{kind:'shell',round:'fuel',damage:BURN*FUEL,fuel:FUEL,floor:[.8,5],tank:{lasts:5,fills:3.5,least:.6},burst:4,gap:.05,cooldown:.05,speed:46,drop:16,range:38,radius:.3,spread:.012,heat:3.2,gimbal:.3,push:0,kick:.1}},{length:3.6,bore:.16})
