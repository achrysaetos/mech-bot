// Two flyers that leave the back, take one side each of what you aim at, and come home to load.
import {smith} from '../../arsenal/gunsmith.js'
import {joints, parts, hitch, mouth} from './drones/model.js'
import {drones} from '../../combat/drones.js'

const own=['lift','free','fold','turn','kick'].flatMap(k=>[k+0,k+1]).concat(['tilt0a','tilt0b','tilt1a','tilt1b'])
// What belongs to a drone and not to the rack. It is a zone of its own, so that one can be shot down without the other.
const flies=/^drones:(?:hull|barrel|beam|duct|rotor)([01])/
export default smith({
  id:'drones',name:'Attack drones',slot:'back',mass:2.5,hp:80,family:'stream',
  text:'Two small flyers that shoot what you aim at.',good:'snipers, slow mechs',cost:'flak, machine guns',
  gear:{full:2,runs:true,zones:['drone0','drone1']},
  // The rounds of both drones for one trip: two drums, and the time until they can go again. How they fly is in
  // src/combat/drones.js.
  weapon:{kind:'gear',round:'drone',damage:1.8,speed:260,range:110,radius:.07,spread:.011,burst:120,gap:.1,cooldown:17},
  rules:drones
},{
  joints,parts,
  // Thunderhead's back is full of shells and breeches, so its rack hangs from the hips and leans out from under them.
  seats:{thunderhead:{joint:'waist',at:[0,4.8,-2.2],turn:[-.42,0,0],scale:.95}},
  signals:Object.fromEntries(own.map(name=>[name,level=>level(name)])),
  outfit(spec,{mech}){
    const all=Object.fromEntries(Object.entries(spec.parts).map(([name,part])=>[name,flies.test(name)?{...part,zone:'drone'+flies.exec(name)[1]}:part]))
    if(mech.id==='thunderhead')all['drones:hitch']={joint:'waist',at:[0,0,0],zone:'drones',draw:f=>hitch(f.with({paint:name=>'drones/'+name}))}
    const zone={hp:26,sheds:true}
    return {...spec,parts:all,zones:{...spec.zones,drone0:zone,drone1:zone},mounts:{...spec.mounts,'drones.1':mouth(0),'drones.2':mouth(1)}}
  },
  finishes:{light:[0x8d8f8a,.26,.53],'orange/light':[0xa4501c,.2,.57],'optic/glass':[0x0a1420,.6,.06]}
})
