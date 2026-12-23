import siege from '../../arsenal/siege.js'
export default {...siege,slot:'hand',mass:6,shots:null,name:'Bazooka',text:'One rocket you can see coming. Hit the wall beside them and the blast does the rest. Hard enough to break walls.',good:'someone next to a wall, or landing',cost:'open ground, flak',
  weapon:{...siege.weapon,damage:120,splash:8,windup:.5,cooldown:4.5,heat:18,stun:0,armoured:false,blast:{length:12,angle:.42,damage:30}}}
