// Hangs guns and gear on a mech. A gun is drawn in the frame of a hand's `coupling`: the origin is the locking
// plate on the outer side of the right forearm, +z the line of fire, +y up and -x outwards. The left hand is the
// mirror image of the right one. What goes on the shoulders, the back or the hip is drawn in the frame of its
// seat. Guides: src/arsenal/README.md and src/armory/README.md
import {Vector3, Matrix4, Euler, Quaternion} from 'three'
import {frameOf, place, direct} from '../mech/blueprint.js'
import {palette} from '../mech/palette.js'
import {coupler, claw, CLAWS, OPEN} from './coupling.js'

const O=[0,0,0],AXES={x:[1,0,0],y:[0,1,0],z:[0,0,1]}
// Lamps burn in the colour of the mech that carries the gun. Everything else keeps the gun's own paint.
const LAMPS=['glow','signal','hot','glass']
const GUN='id like name text good cost family shots kick mass hp finishes weapon after muzzle dir tail tip chambers casing vents clasp joints parts signals heats slot aim only built pair gear loads rules foresee pilot answers outfit handling side seats zone draft'.split(' ')
const YAW={R:[-.25,.4],L:[-.4,.25]}

// The gun in the left hand has the name of the same gun in the right one with an L behind it, so that a mech can
// hold two alike. No other id may end in a capital L or R.
export const inLeft=id=>id+'L'
export const inRight=id=>id.replace(/L$/,'')
// The gun as its file has it, from the table of a hand.
export const plain=gun=>gun?.of??gun
// The gun file behind a weapon of a mech that sits in a hand. Undefined for any other weapon.
export const gunOf=(mech,id)=>plain(mech.hands[mech.weapons[id]?.hand]?.guns[id])
// How a hand turns what it holds. The left one holds the mirror image, and its turn is that seen in a mirror too.
const bent=new Euler()
export function seatOf({turn,mirror},q=new Quaternion()){
  q.setFromEuler(bent.set(...turn))
  return mirror?q.set(q.x,-q.y,-q.z,q.w):q
}
// Yaw limits are written for the right arm, or for the left side of the body.
const across=([a,b])=>[-b,-a]

// The joints and parts of one gun, named after it, in the format of a biped blueprint. `name` is what its parts are
// called and `id` what its weapon, its zone and its signals are called. Without `feed` and `grip` it hangs in a rack.
// `fit` of a seat goes to the drawings of the item, for what differs from one seat to another.
export function mounted(gun,{joint,at,turn=O,scale=1,mirror=false,feed,grip,fist=.4,fit=null},lamps,{id=gun.id,name=id,mounts=[]}={}){
  const row={at,turn,...mirror&&{mirror},...scale!==1&&{scale:[scale,scale,scale]}},frame=frameOf(row),own=part=>part?name+':'+part:joint
  const named=table=>Object.fromEntries(Object.entries(table).map(([signal,gain])=>[signal.includes('.')?signal:signal+'.'+id,gain]))
  // `by` says which of its muzzles a joint points at the target, the first one when left out.
  const aimed=({by=0,...aim})=>({mount:mounts[by],...aim,...mirror&&aim.yaw&&{yaw:across(aim.yaw)}})
  // A turn seen in a mirror goes the other way round.
  const axle=axis=>direct(frame,axis).map(n=>mirror?-n:n)
  const joints=Object.fromEntries(Object.entries(gun.joints||{}).map(([part,{at:p=O,parent,move={},turn:swing,spin,aim,look,follow}])=>{
    const [axis,by]=swing?Object.entries(swing)[0]:spin?[spin.axis,spin.by]:[],slide={x:{},y:{},z:{}}
    if(swing&&(spin||Object.keys(swing).length>1))throw Error('Gun '+gun.id+': joint '+part+' can turn about one axis')
    for(const [axis,row] of Object.entries(move)){
      const way=direct(frame,AXES[axis])
      for(const [signal,gain] of Object.entries(named(row)))'xyz'.split('').forEach((k,i)=>slide[k][signal]=(slide[k][signal]||0)+gain*way[i]*scale)
    }
    return [own(part),{parent:own(parent),at:place(frame,p),move:slide,...axis&&{spin:{axis:axle(AXES[axis]||axis),by:named(by)}},
      ...aim&&{aim:aimed(aim)},...look&&{look:own(look)},...follow&&{follow:{...follow,joint:own(follow.joint)}}}]
  }))
  const paint=name=>LAMPS.includes(name)?lamps[name]:gun.id+'/'+name
  // Inside a drawing, f.joint('lift') is the gun's own joint of that name.
  const parts=Object.fromEntries(Object.entries(gun.parts||{}).map(([part,{joint:on,draw,hit}])=>
    [part==='body'?name:own(part),{joint:own(on),...row,zone:id,hit,draw:f=>draw(f.with({paint,prefix:name+':'}),feed?{feed,grip,fist,side:mirror?'L':'R'}:fit)}]))
  return {joints,parts}
}
// Signals that a gun works out itself from its own levels: {name:level=>number}, where level('raise') reads one.
export const senses=(g,id=g.id)=>Object.fromEntries(Object.entries(g.signals||{}).map(([name,read])=>[name+'.'+id,s=>read(level=>s[level+'.'+id]||0)]))
// Parts of a gun that glow as far as one of its own signals says.
export const glows=(g,id=g.id,name=id)=>Object.fromEntries(Object.entries(g.heats||{}).map(([part,signal])=>[part==='body'?name:name+':'+part,signal+'.'+id]))
export const paints=g=>Object.fromEntries(Object.entries({...palette,...g.finishes}).map(([name,row])=>[g.id+'/'+name,row]))
const muzzles=gun=>gun.muzzle?Array.isArray(gun.muzzle[0])?gun.muzzle:[gun.muzzle]:[]
// `tip` names the part that the muzzles are on, one for all of them or a list with one for each.
const tipOf=(g,i,name)=>{const tip=Array.isArray(g.tip)?g.tip[i]:g.tip;return tip?name+':'+tip:name}
const mountsOf=(gun,id=gun.id)=>muzzles(gun).map((_,i,all)=>all.length>1?id+'.'+(i+1):id)
// What the rules know about a gun on a trigger.
const weaponOf=(g,slot,mount,more)=>({...g.weapon,name:g.name,slot,...g.family&&{family:g.family},...g.kick!==undefined&&{impulse:g.kick},mass:g.mass??4,mount,item:g.id,like:g.like??g.id,...g.handling&&{handling:g.handling},...more})
const zoneOf=g=>({hp:g.hp,sheds:true,...g.zone})
const lampsOf=spec=>({glow:spec.finishes?.glow?'glow':'signal',signal:'signal',hot:'hot',glass:'glass'})
const known=(g,fail)=>{for(const key of Object.keys(g))if(!GUN.includes(key))fail((g.slot&&g.slot!=='hand'?'item ':'gun ')+g.id+' has no '+key+'. It takes '+GUN.join(', '))}
const TABLES=['finishes','joints','parts','mounts','weapons','zones','arms','signals','heats']
const copy=spec=>({...spec,...Object.fromEntries(TABLES.map(t=>[t,{...spec[t]}]))})

// A blueprint with a `coupling` becomes one that biped() can build. `gun` is what the right hand holds. `left` is what the
// left hand holds: null for an empty hand, and undefined for an arm that can't hold a gun. `guns` is what else the mech
// may pick up in a fight, and `trades` the hand that does it, 'R' or 'L'. `triggers` says which button fires each hand.
export function equip(spec){
  const {coupling,gun:home,guns=[],left,trades='R',triggers={},...rest}=spec,fail=message=>{throw Error('Mech '+spec.id+': '+message)}
  if(!home?.id)fail('a coupling needs a gun')
  for(const key of ['joint','at','feed','grip'])if(!coupling[key])fail('coupling needs '+key)
  const all=[home,left,...guns],lamps=lampsOf(rest),out=copy(rest),{at:[x,...yz],turn=O}=coupling
  for(const g of all)if(g)known(g,fail)
  const right={...coupling,turn},other={...right,joint:coupling.joint.replace(/R$/,'L'),at:[-x,...yz],mirror:true}
  const hold=(side,seat,home,slot)=>{
    const frame=frameOf(seat),{joint,at,turn,mirror,feed}=seat,s=side==='L'?'L':'',open=side===trades,takes={}
    out.parts['coupler'+s]={joint,at,turn,...mirror&&{mirror},draw:f=>coupler(f,{feed})}
    CLAWS.forEach(([p,k],i)=>{
      const name='claw'+s+'.'+i
      out.joints[name]={parent:joint,at:place(frame,p),...open&&{spin:{axis:direct(frame,[0,0,k]).map(n=>mirror?-n:n),by:{'swap.open':OPEN}}}}
      out.parts[name]={joint:name,at:place(frame,p),turn,...mirror&&{mirror},draw:f=>claw(f,k)}
    })
    const table={},mounts={}
    for(const g of [home,...open?guns:[]].filter(Boolean)){
      const id=side==='L'?inLeft(g.id):g.id,own=mountsOf(g,id),{joints,parts}=mounted(g,seat,lamps,{id,mounts:own})
      Object.assign(out.joints,joints);Object.assign(out.parts,parts)
      Object.assign(out.finishes,paints(g));Object.assign(out.signals,senses(g,id));Object.assign(out.heats,glows(g,id))
      muzzles(g).forEach((p,i)=>out.mounts[own[i]]={part:tipOf(g,i,id),at:p,...g.dir&&{dir:g.dir}})
      out.weapons[id]=weaponOf(g,g.slot&&g.slot!=='hand'?g.slot:slot,own,{hand:side,place:side==='L'?'left':'right'})
      out.zones[id]=zoneOf(g);table[id]=side==='L'?{...g,id,of:g}:g;mounts[id]=own[0];takes[g.id]=id
    }
    // The arm points with the mount of the gun that it holds. Battle and drive swap it by name. A hand that starts empty
    // points with the place where the muzzle of a gun would be.
    const main=home?mounts[takes[home.id]]:open?'palm.'+side:null
    if(!home&&open)out.mounts[main]={part:'coupler'+s,at:[-.75,0,4]}
    if(main){
      const aim={pitch:[-1.7,.5],rate:3.4,...home?.aim,...mirror&&coupling.left},yaw=home?.aim?.yaw
      out.arms[side]=[].concat(rest.arms?.[side]||[],()=>({shoulder:{aim:{...aim,mount:main,yaw:yaw?mirror?across(yaw):yaw:YAW[side]}}}))
    }
    return {side,home:home?takes[home.id]:null,guns:table,takes,mounts,main,zone:'arm'+side,joint,at:[...at],turn:[...turn],...mirror&&{mirror}}
  }
  const R=hold('R',right,home,triggers.right||'primary'),L=left===undefined?null:hold('L',other,left,triggers.left||'secondary')
  // A weapon of the mech itself that fires through the gun it was built with names the mount `gun`.
  for(const [id,w] of Object.entries(out.weapons))if(w.mount==='gun')out.weapons[id]={...w,mount:R.main}
  // Heat of parts of a gun that it does not hold.
  out.heats=Object.fromEntries(Object.entries(out.heats).filter(([part])=>out.parts[part]||!part.includes(':')))
  return {...out,hands:{R,L},hand:trades==='L'?L:R,other:trades==='L'?R:L}
}

// Hang one item from its seat, {joint,at,turn,scale}, written for the left side of the body. `side` 'R' puts it on the
// other one. An item with `pair` stands on both. `slot` is the button that fires it or sets it off.
export function hang(spec,g,seat,slot){
  const fail=message=>{throw Error('Mech '+spec.id+': '+message)},out=copy(spec),lamps=lampsOf(spec),{id}=g
  known(g,fail)
  const {joint,at:[x,...yz]=fail('there is no place for '+id),side=g.side||'L',...pose}=seat,fires=[]
  for(const s of g.pair?['L','R']:[side]){
    const mirror=s==='R',name=g.pair?id+'.'+s:id
    const own=muzzles(g).map((_,i,all)=>g.pair?id+'.'+s+(i+1):all.length>1?id+'.'+(i+1):id)
    const on={...pose,joint:joint.replace(/\.[LR]$/,'.'+s),at:[mirror?-x:x,...yz],mirror}
    const {joints,parts}=mounted(g,on,lamps,{id,name,mounts:own})
    Object.assign(out.joints,joints);Object.assign(out.parts,parts);Object.assign(out.heats,glows(g,id,name))
    muzzles(g).forEach((p,i)=>out.mounts[own[i]]={part:tipOf(g,i,name),at:p,...g.dir&&{dir:g.dir}})
    fires.push(own)
  }
  Object.assign(out.finishes,paints(g));Object.assign(out.signals,senses(g))
  // Launchers on both shoulders empty from the outside in, one side after the other.
  const [l,r=[]]=fires,mount=r.length?l.flatMap((m,i)=>[m,r[r.length-1-i]]):l
  // The rounds of gear hang on no trigger. The button belongs to its system.
  if(g.weapon)out.weapons[id]=weaponOf(g,g.weapon.kind==='gear'?undefined:slot,seat.mounts??mount,{place:g.slot})
  if(Object.keys(g.parts||{}).length)out.zones[id]=zoneOf(g)
  // The parts that go one by one as it is used up, last one first. src/mech/support.js hides them.
  if(g.gear&&g.parts)out.support={...out.support,loads:{...out.support?.loads,[id]:(g.loads||[]).map(n=>id+':'+n)}}
  return out
}
// The turn of a coupling whose guns point from a to b in the rest pose, right side in model coordinates.
export function pointing(a,b){
  const z=new Vector3(...b).sub(new Vector3(...a)).normalize(),x=new Vector3(0,1,1).cross(z).normalize(),y=z.clone().cross(x)
  const {x:u,y:v,z:w}=new Euler().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z))
  return [u,v,w]
}
