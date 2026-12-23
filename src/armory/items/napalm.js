import {box} from '../draft.js'
import {fire} from '../../combat/fire.js'
export default box({id:'napalm',name:'Napalm launcher',slot:'shoulders',mass:4,hp:120,kick:4,text:'Lays a pool of fire that closes a path for eight seconds.',good:'campers, narrow lanes',cost:'leap jets, open ground',rules:fire,
  weapon:{kind:'shell',round:'napalm',damage:14,cooldown:10,speed:60,drop:45,range:140,splash:3,heat:20,lob:true,radius:.3,spread:.01,spills:{count:18,speed:7,fuel:.5,floor:[8,8]}}},{w:.9,h:1,d:1.4,bore:.24})
