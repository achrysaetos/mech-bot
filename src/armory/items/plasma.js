import {gun} from '../draft.js'
export default gun({id:'plasma',name:'Plasma cannon',text:'A slow glowing ball that splashes and softens armor for your other guns.',good:'armor, the shield',cost:'a sidestep',
  family:'explosive',mass:5.5,kick:8,hp:150,weapon:{kind:'shell',damage:40,cooldown:1.8,windup:.25,speed:70,range:100,splash:4,heat:18,radius:.5,kick:.5}},{length:3.8,bore:.24})
