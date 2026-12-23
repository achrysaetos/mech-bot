import {gun} from '../draft.js'
export default gun({id:'grenades',name:'Grenade launcher',text:'Bounces a grenade over the wall or round the corner.',good:'whoever sits in cover',cost:'open ground, runners',
  family:'explosive',mass:4,kick:6,hp:140,weapon:{kind:'shell',damage:34,cooldown:1.5,speed:48,drop:24,range:90,splash:6,heat:12,spread:.01,radius:.25,kick:.3}},{length:3.2,bore:.26})
