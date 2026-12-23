// Puts guns on a right arm: the one a mech was built with, and any other it may pick up in a fight.
// Guns are drawn in the frame of the mech's `coupling`: the origin is the locking plate on the outer
// side of the forearm, +z the line of fire, +y up and -x outwards. Guide: src/arsenal/README.md
import {Vector3, Matrix4, Euler} from 'three'
import {frameOf, place, direct} from '../mech/blueprint.js'
import {palette} from '../mech/palette.js'
import {coupler, claw, CLAWS, OPEN} from './coupling.js'

const O=[0,0,0],AXES={x:[1,0,0],y:[0,1,0],z:[0,0,1]}
// Lamps burn in the colour of the mech that carries the gun. Everything else keeps the gun's own paint.
const LAMPS=['glow','signal','hot','glass']
const GUN='id name good cost family shots kick mass hp finishes weapon after muzzle tail tip chambers casing vents clasp joints parts signals heats slot aim jolt'.split(' ')
export const armOf=gun=>gun.jolt??Math.min(.24,.03+.03*Math.sqrt(gun.kick||0))

// The joints and parts of one gun, named after it, in the format of a biped blueprint.
// Without `feed` and `grip` the gun hangs in a rack.
export function mounted(gun,{joint,at,turn=O,feed,grip,fist=.4},lamps){
  const {id}=gun,frame=frameOf({at,turn}),own=name=>name?id+':'+name:joint
  const named=row=>Object.fromEntries(Object.entries(row).map(([signal,gain])=>[signal+'.'+id,gain]))
  const joints=Object.fromEntries(Object.entries(gun.joints||{}).map(([name,{at:p=O,parent,move={},turn:swing,spin}])=>{
    const [axis,by]=swing?Object.entries(swing)[0]:spin?[spin.axis,spin.by]:[],slide={x:{},y:{},z:{}}
    if(swing&&(spin||Object.keys(swing).length>1))throw Error('Gun '+id+': joint '+name+' can turn about one axis')
    for(const [axis,row] of Object.entries(move)){
      const way=direct(frame,AXES[axis])
      for(const [signal,gain] of Object.entries(named(row)))'xyz'.split('').forEach((k,i)=>slide[k][signal]=(slide[k][signal]||0)+gain*way[i])
    }
    return [own(name),{parent:own(parent),at:place(frame,p),move:slide,...axis&&{spin:{axis:direct(frame,AXES[axis]||axis),by:named(by)}}}]
  }))
  const paint=name=>LAMPS.includes(name)?lamps[name]:id+'/'+name
  const parts=Object.fromEntries(Object.entries(gun.parts).map(([name,{joint:on,draw,hit}])=>
    [name==='body'?id:own(name),{joint:own(on),at,turn,zone:id,hit,draw:f=>draw(f.with({paint}),feed?{feed,grip,fist}:null)}]))
  return {joints,parts}
}
// Signals that a gun works out itself from its own levels: {name:level=>number}, where level('raise') reads one.
export const senses=g=>Object.fromEntries(Object.entries(g.signals||{}).map(([name,read])=>[name+'.'+g.id,s=>read(level=>s[level+'.'+g.id]||0)]))
// Parts of a gun that glow as far as one of its own signals says.
export const glows=g=>Object.fromEntries(Object.entries(g.heats||{}).map(([part,signal])=>[part==='body'?g.id:g.id+':'+part,signal+'.'+g.id]))
export const paints=g=>Object.fromEntries(Object.entries({...palette,...g.finishes}).map(([name,row])=>[g.id+'/'+name,row]))
const muzzles=gun=>Array.isArray(gun.muzzle[0])?gun.muzzle:[gun.muzzle]
const mountsOf=gun=>muzzles(gun).map((_,i,all)=>all.length>1?gun.id+'.'+(i+1):gun.id)

// A blueprint with a `coupling` and a `gun` becomes one that biped() can build. `guns` are the others it may carry.
export function equip(spec){
  const {coupling,gun:home,guns=[],...rest}=spec,fail=message=>{throw Error('Mech '+spec.id+': '+message)}
  if(!home?.id)fail('a coupling needs a gun')
  for(const key of ['joint','at','feed','grip'])if(!coupling[key])fail('coupling needs '+key)
  const all=[home,...guns],slot=home.slot||'primary'
  for(const g of all)for(const key of Object.keys(g))if(!GUN.includes(key))fail('gun '+g.id+' has no '+key+'. It takes '+GUN.join(', '))
  const lamps={glow:rest.finishes?.glow?'glow':'signal',signal:'signal',hot:'hot',glass:'glass'}
  const out={...rest,finishes:{...rest.finishes},joints:{...rest.joints},parts:{...rest.parts},mounts:{...rest.mounts},weapons:{...rest.weapons},zones:{...rest.zones},arms:{...rest.arms},signals:{...rest.signals}}
  const {joint,at,turn=O,feed}=coupling,frame=frameOf({at,turn})
  out.parts.coupler={joint,at,turn,draw:f=>coupler(f,{feed})}
  CLAWS.forEach(([p,s],i)=>{
    out.joints['claw.'+i]={parent:joint,at:place(frame,p),spin:{axis:direct(frame,[0,0,s]),by:{'swap.open':OPEN}}}
    out.parts['claw.'+i]={joint:'claw.'+i,at:place(frame,p),turn,draw:f=>claw(f,s)}
  })
  for(const g of all){
    const {joints,parts}=mounted(g,coupling,lamps),mounts=mountsOf(g)
    Object.assign(out.joints,joints);Object.assign(out.parts,parts)
    Object.assign(out.finishes,paints(g));Object.assign(out.signals,senses(g))
    muzzles(g).forEach((p,i)=>out.mounts[mounts[i]]={part:g.tip?g.id+':'+g.tip:g.id,at:p})
    out.weapons[g.id]={...g.weapon,name:g.name,slot,family:g.family,impulse:g.kick,mass:g.mass??4,mount:mounts}
    out.zones[g.id]={hp:g.hp,sheds:true}
  }
  // The arm points with the mount of the gun that it holds. Battle and drive swap it by name. A weapon of the
  // mech itself that fires through that gun names the mount `gun`.
  const [mount]=mountsOf(home)
  for(const [id,w] of Object.entries(out.weapons))if(w.mount==='gun')out.weapons[id]={...w,mount}
  // Heat of parts of a gun that it does not hold.
  const heats=Object.assign({...rest.heats},...all.map(glows))
  out.heats=Object.fromEntries(Object.entries(heats).filter(([part])=>out.parts[part]||!part.includes(':')))
  const recoil=Object.fromEntries(all.map(g=>['recoil.'+g.id,-armOf(g)]))
  out.arms.R=[].concat(rest.arms?.R||[],()=>({shoulder:{aim:{mount,pitch:[-1.7,.5],yaw:[-.25,.4],rate:3.4,...home.aim},turn:{x:recoil}}}))
  const mountOf=Object.fromEntries(all.map(g=>[g.id,mountsOf(g)[0]]))
  return {...out,hand:{home:home.id,guns:Object.fromEntries(all.map(g=>[g.id,g])),mounts:mountOf,zone:'armR',joint,at:[...at],turn:[...turn]}}
}
// The turn of a coupling whose guns point from a to b in the rest pose, right side in model coordinates.
export function pointing(a,b){
  const z=new Vector3(...b).sub(new Vector3(...a)).normalize(),x=new Vector3(0,1,1).cross(z).normalize(),y=z.clone().cross(x)
  const {x:u,y:v,z:w}=new Euler().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z))
  return [u,v,w]
}
