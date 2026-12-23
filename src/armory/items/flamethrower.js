import {gun} from '../draft.js'
export default gun({id:'flamethrower',name:'Flamethrower',text:'Thirty meters of burning fuel. It sticks, overheats their guns and leaves the floor on fire.',good:'corners, hot guns, the shield',cost:'distance',
  family:'stream',mass:4.5,kick:0,hp:140,weapon:{kind:'shell',damage:3,burst:10,gap:.06,cooldown:.1,speed:60,range:30,spread:.06,heat:7,radius:.5,kick:.1}},{length:3.6,bore:.16})
