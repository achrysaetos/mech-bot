// A gun on its own: in a rack, on the floor, on a wall of the garage. It is drawn in the frame of its
// coupling: the origin on the locking plate, +z the line of fire, +y up.
import {MechView} from '../mech/view.js'
import {Drive} from '../mech/drive.js'
import {defineMech} from '../mech/blueprint.js'
import {palette} from '../mech/palette.js'
import {inLeft, inRight, mounted, paints, senses, glows} from './carry.js'
import {gunNamed} from './index.js'

const O=[0,0,0],made={right:new WeakMap(),left:new WeakMap()}
// Nobody holds it, so its lamps burn in the colour of the arena.
const LAMPS={glow:'signal',signal:'signal',hot:'hot',glass:'glass'}
export const ARENA={signal:[0xd98a1c,.11,.235,0xff9a12,2.6],hot:[0xffd9a0,.07,.21,0xffa324,5]}

// A blueprint that is nothing but the gun. For a left hand it is the mirror image.
export function gunMech(gun,left=false){
  const known=made[left?'left':'right'],m=gun.muzzle,ends=Array.isArray(m?.[0])?m.length:1
  if(!known.has(gun))known.set(gun,blueprint(gun,mounted(gun,{joint:'plate',at:O,mirror:left},LAMPS,{mounts:Array(ends).fill(gun.id)})))
  return known.get(gun)
}
// What a gun throws out after a shot, base at the origin, along +z.
const cases=new WeakMap()
export function caseView(gun){
  if(!cases.has(gun))cases.set(gun,blueprint(gun,mounted({...gun,joints:{},parts:{body:{draw:gun.casing.draw}}},{joint:'plate',at:O},LAMPS)))
  return new MechView(cases.get(gun))
}
function blueprint(gun,{joints,parts}){
  const {id}=gun
  return defineMech({id:'gun-'+id.toLowerCase(),name:gun.name,height:3,finishes:{...palette,...ARENA,...paints(gun)},
    joints:{plate:{at:O},...joints},parts,signals:senses(gun),heats:Object.fromEntries(Object.entries(glows(gun)).filter(([part])=>parts[part])),mounts:{[id]:{part:id,at:[gun.muzzle??O].flat(2).slice(0,3)}},
    // Its frame is that of its plate, so dust that climbs from the floor would cover all of it.
    weather:{dust:.25},
    // Its only use is that the joints know the signals of the gun.
    weapons:{[id]:{kind:'beam',slot:'primary',mount:id,damage:1,range:1,cooldown:1}},
    zones:{core:{hp:1,vital:true}},hit:[{zone:'core',part:id,box:[O,[1,1,1]]}],chassis:{walk:1,radius:1},
    shots:{main:[-62,14,4.6,[-.7,0,1],8],front:[-20,10,4,[-.7,0,1],6],back:[-150,16,4,[-.7,0,1],6],upper:[70,14,4.6,[-.7,0,1],8],head:[-40,14,2.2,[-.7,0,3.4],3],legs:[-90,4,2.6,[-.7,0,0],4]},
    build(f){for(const [name,{draw}] of Object.entries(parts))draw(f.part(name))}})
}
// {id,gun,left,root,view,materials,pose(levels),dispose()}. Give `view` to pipeline.adopt(). `levels` are the signals of
// the gun without its name, such as {used:3,open:1}. 'craneBreachL' is the gun as a left hand holds it.
export function gunView(id,mechs=[],{detail='fight'}={}){
  const gun=typeof id==='string'?gunNamed(id,mechs):id,left=typeof id==='string'&&inRight(id)!==id,mech=gunMech(gun,left),view=new MechView(mech,{detail}),drive=new Drive(mech)
  const pose=(levels={})=>{
    for(const [signal,level] of Object.entries(levels))drive.cues[signal+'.'+gun.id]=level
    drive.pose();view.apply(drive,{world:false})
  }
  pose()
  return {id:left?inLeft(gun.id):gun.id,gun,left,view,root:view.root,materials:view.materials,pose,dispose:()=>view.dispose()}
}
