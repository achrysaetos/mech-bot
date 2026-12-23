import {model} from './plasma/model.js'

export default model({
  id:'plasma',slot:'hand',name:'Plasma cannon',
  text:'A slow glowing ball that splashes and softens armor for your other guns.',
  good:'armor, the shield',cost:'a sidestep',
  family:'explosive',shots:null,mass:5.5,kick:8,hp:150,
  weapon:{kind:'shell',damage:40,cooldown:1.8,windup:.55,recover:.08,speed:70,range:100,splash:4,heat:18,radius:.5,kick:.45},
  after:{load:[[0,0],[.05,.66],[.5,.56],[2.6,0]],case:[[0,0],[.75,0],[1.15,1.04],[1.25,1]]}
})
