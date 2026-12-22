// The mech format. One blueprint object holds every joint position, part name, tuning number
// and weapon mount of a mech. Field reference: src/mechs/README.md
import {Matrix4, Quaternion, Euler, Vector3} from 'three'
import {palette} from './palette.js'

export const SLOTS=['primary','secondary','special']
export const WEAPONS={
  shell:['damage','cooldown','speed','range'],
  beam:['damage','cooldown','range'],
  missile:['damage','cooldown','speed','range','homing'],
  melee:['damage','cooldown','reach','windup','active'],
  mine:['damage','cooldown','trigger','life'],
  ram:['damage','cooldown','min'],
  slam:['damage','cooldown','splash','windup','leap']
}
const CHASSIS=['legs','rolling','hover','custom']
// Numbers every mech can use in a gain table. src/mechs/README.md says what each one means.
export const SIGNALS=['time','move','boost','fly','air','lift','forward','strafe','steer','bank','surge','slew',
  'stride','thrust','swing','step','sway','pace','paceAbs','idle','load','land','jet','rollL','rollR','aiming','down']
const AXES=['x','y','z']

// Left and right copies of a table. s is +1 on the left (+X) and -1 on the right.
export const both=table=>({...table('R',-1),...table('L',1)})
// Weighted sum of gain tables: blend([lean,.97],[dip,.69])
export function blend(...terms){
  const sum={}
  for(const [table,k] of terms)for(const [signal,gain] of Object.entries(table))sum[signal]=(sum[signal]||0)+gain*k
  return sum
}
export const offset=(a,b)=>a.map((n,i)=>n+b[i])

// Part geometry is written once for the left side. A mirrored part flips it across local x.
function frameOf({at,turn=[0,0,0],scale=[1,1,1],mirror=false}){
  const local=new Matrix4().compose(new Vector3(),new Quaternion().setFromEuler(new Euler(...turn)),new Vector3(...scale))
  return new Matrix4().makeTranslation(...at).multiply(new Matrix4().makeScale(mirror?-1:1,1,1)).multiply(local)
}
const place=(frame,p)=>new Vector3(...p).applyMatrix4(frame).toArray()
const direct=(frame,d)=>new Vector3(...d).transformDirection(frame).toArray()

export function defineMech(spec){
  const fail=message=>{throw Error('Mech '+(spec.id||'?')+': '+message)}
  const need=(ok,message)=>{if(!ok)fail(message)}
  const point=(p,what)=>need(Array.isArray(p)&&p.length===3&&p.every(Number.isFinite),what+' needs three numbers')
  const known=(table,name,what)=>{need(Object.hasOwn(table,name),what+' names '+name+', which is not defined');return table[name]}
  need(/^[a-z][a-z0-9-]*$/.test(spec.id||''),'id must be lower case letters, digits and hyphens')
  need(spec.name,'name is missing')
  need(typeof spec.build==='function','build(forge) is missing')
  need(spec.height>0,'height in metres is missing')

  const weapons={}
  for(const [id,w] of Object.entries(spec.weapons||{})){
    need(Object.hasOwn(WEAPONS,w.kind),'weapon '+id+' has unknown kind '+w.kind)
    need(w.kind==='ram'||SLOTS.includes(w.slot),'weapon '+id+' needs a slot: '+SLOTS.join(', '))
    for(const key of WEAPONS[w.kind])need(w[key]>0,'weapon '+id+' needs '+key)
    const mounts=['ram','slam'].includes(w.kind)&&!w.mount?[]:[].concat(w.mount)
    if(w.throws)known(spec.zones||{},w.throws,'weapon '+id)
    if(w.leaves)for(const key of w.leaves.mine?['trigger','life','damage']:['radius','time','dps'])need(w.leaves[key]>0,'weapon '+id+' leaves needs '+key)
    mounts.forEach(m=>known(spec.mounts||{},m,'weapon '+id))
    weapons[id]={windup:0,burst:1,gap:.1,spread:0,heat:0,splash:0,shove:0,radius:.18,drop:0,gimbal:.12,kick:.3,recover:.3,arm:1,stun:0,slow:null,leaves:null,pick:'turns',returns:!!w.throws,throws:null,...w,id,mounts}
  }
  const signals=spec.signals||{}
  const allowed=new Set([...SIGNALS,...Object.keys(signals),...(spec.chassis?.signals||[]),...Object.keys(weapons).flatMap(id=>['recoil.'+id,'strike.'+id,'raise.'+id])])
  function gains(table,what){
    return Object.entries(table||{}).flatMap(([axis,row])=>{
      const i=AXES.indexOf(axis)
      need(i>=0,what+' has axis '+axis+', expected x, y or z')
      return Object.entries(row).map(([signal,gain])=>{
        need(allowed.has(signal),what+' uses unknown signal '+signal)
        need(Number.isFinite(gain),what+' gain for '+signal+' is not a number')
        return [i,signal,gain]
      })
    })
  }

  const joints={}
  for(const [name,j] of Object.entries(spec.joints||{})){
    point(j.at,'joint '+name)
    if(j.parent)known(spec.joints,j.parent,'joint '+name)
    if(j.follow)known(spec.joints,j.follow.joint,'joint '+name)
    if(j.look)known(spec.joints,j.look,'joint '+name)
    if(j.aim)known(spec.mounts||{},j.aim.mount,'joint '+name)
    joints[name]={name,at:j.at,parent:j.parent||null,follow:j.follow||null,look:j.look||null,path:j.path||null,
      aim:j.aim?{yaw:[0,0],pitch:[0,0],rate:3,...j.aim}:null,
      turn:gains(j.turn,'joint '+name+' turn'),move:gains(j.move,'joint '+name+' move')}
  }
  const roots=Object.values(joints).filter(j=>!j.parent)
  need(roots.length===1,'exactly one joint must have no parent, found '+(roots.map(j=>j.name).join(', ')||'none'))
  const order=[],state={}
  function visit(name){
    need(state[name]!=='open','joint '+name+' depends on itself')
    if(state[name])return
    state[name]='open'
    const j=joints[name]
    if(j.parent)visit(j.parent)
    if(j.follow)visit(j.follow.joint)
    // Looking needs only where the other joint sits, so two joints can look at each other.
    if(j.look&&joints[j.look].parent)visit(joints[j.look].parent)
    state[name]='done';order.push(name)
  }
  Object.keys(joints).forEach(visit)

  const parts={}
  for(const [name,p] of Object.entries(spec.parts||{})){
    const joint=known(joints,p.joint,'part '+name)
    if(p.at)point(p.at,'part '+name)
    const base=frameOf({...p,at:p.at||joint.at}),fit=p.fit||null
    parts[name]={name,joint:p.joint,base,fit,frame:fit?fit.matrix.clone().multiply(base):base}
  }
  need(Object.keys(parts).length,'parts is empty')

  const mounts={}
  for(const [name,m] of Object.entries(spec.mounts||{})){
    const part=known(parts,m.part,'mount '+name)
    point(m.at,'mount '+name)
    mounts[name]={name,part:m.part,joint:part.joint,at:place(part.frame,m.at),dir:direct(part.frame,m.dir||[0,0,1]),
      arc:Object.values(weapons).find(w=>w.drop&&w.mounts.includes(name))||null}
  }
  const jets=(spec.jets||[]).map((j,i)=>{
    const part=known(parts,j.part,'jet '+i)
    return {joint:part.joint,at:place(part.frame,j.at),dir:direct(part.frame,j.dir||[0,0,-1]),radius:j.radius||.3,length:j.length||4}
  })

  const zones={},owner={}
  for(const [name,z] of Object.entries(spec.zones||{})){
    need(z.hp>0,'zone '+name+' needs hp')
    for(const w of z.weapons||[])known(weapons,w,'zone '+name)
    for(const p of z.parts||[]){
      known(parts,p,'zone '+name)
      need(!owner[p],'part '+p+' is in zones '+owner[p]+' and '+name)
      owner[p]=name
    }
    zones[name]={name,hp:z.hp,armor:{front:1,side:1,rear:1,top:1,...z.armor},vital:!!z.vital,sheds:!!z.sheds,parts:z.parts||[],weapons:z.weapons||[],lost:z.lost||{}}
  }
  const hit=(spec.hit||[]).map((v,i)=>{
    const what='hit volume '+i,part=known(parts,v.part,what)
    known(zones,v.zone,what)
    if(v.capsule){
      const [a,b]=v.capsule
      point(a,what);point(b,what);need(v.r>0,what+' needs r')
      return {shape:'capsule',zone:v.zone,joint:part.joint,part:v.part,a:place(part.frame,a),b:place(part.frame,b),r:v.r}
    }
    need(v.box,what+' needs capsule or box')
    const [centre,size]=v.box
    point(centre,what);point(size,what)
    const turn=new Quaternion(),grow=new Vector3(),frame=part.frame.clone()
    if(part.frame.determinant()<0)frame.scale(new Vector3(-1,1,1))
    frame.decompose(new Vector3(),turn,grow)
    if(v.turn)turn.multiply(new Quaternion().setFromEuler(new Euler(...v.turn)))
    return {shape:'box',zone:v.zone,joint:part.joint,part:v.part,at:place(part.frame,centre),turn:turn.toArray(),
      half:size.map((n,k)=>n*.5*Math.abs(grow.getComponent(k)))}
  })
  for(const w of Object.values(weapons))for(const m of w.mounts){
    const zone=owner[mounts[m].part]
    if(zone&&zones[zone].sheds)need(zones[zone].weapons.includes(w.id),'zone '+zone+' sheds the part that weapon '+w.id+' fires from. List the weapon in its weapons')
  }
  for(const name of Object.keys(zones))need(hit.some(v=>v.zone===name),'zone '+name+' has no hit volume')
  if(hit.length)need(Object.values(zones).some(z=>z.vital),'at least one zone must be vital')

  const c=spec.chassis||{}
  if(c.kind==='custom')need(typeof c.mover==='function','a custom chassis needs chassis.mover, a class')
  need(CHASSIS.includes(c.kind),'chassis.kind must be one of '+CHASSIS.join(', '))
  need(c.walk>0,'chassis.walk (m/s) is missing')
  need(c.radius>0,'chassis.radius (m) is missing')
  const chassis={boost:c.walk,strafe:c.kind==='rolling'?0:.7,boostStrafe:c.strafe??(c.kind==='rolling'?0:.7),turn:1.4,grip:11,accel:9,boostAccel:8.4,full:.68*c.walk,hover:0,mass:1,gravity:18,cruise:0,climb:0,...c,
    jump:c.jump?{speed:10.5,windup:.155,...c.jump}:null}
  if(c.legs){
    const legs=(c.legs||[]).map((leg,i)=>{
      const chain=leg.joints||[]
      need(chain.length===3||chain.length===4,'leg '+leg.id+' needs three or four joints: hip, knee, (hock,) ankle')
      chain.forEach(n=>known(joints,n,'leg '+leg.id))
      for(let k=1;k<chain.length;k++)need(joints[chain[k]].parent===chain[k-1],'leg '+leg.id+': the parent of '+chain[k]+' must be '+chain[k-1])
      chain.forEach((n,k)=>need(!joints[n].aim&&!joints[n].turn.length&&(!k||!joints[n].move.length),'joint '+n+' is placed by leg '+leg.id+'. Animate the foot with trail instead of turn, move or aim'))
      const [h,k,e]=chain.map(n=>new Vector3(...joints[n].at)),line=e.clone().sub(h).normalize()
      const level=v=>v.addScaledVector(line,-v.dot(line)),knee=level(k.clone().sub(h)),straight=knee.length()<.01*e.distanceTo(h)
      need(straight===!!leg.bend,straight?'leg '+leg.id+' is straight at rest: add bend, the direction its knee points':'leg '+leg.id+' is bent at rest, which already sets where its knee points. Remove bend')
      const bend=leg.bend?level(new Vector3(...leg.bend)):knee
      const trail=leg.trail||{}
      return {id:leg.id||fail('leg '+i+' needs an id'),joints:chain,bend:bend.normalize().toArray(),hinge:leg.hinge??true,sole:leg.sole||[0,-joints[chain.at(-1)].at[1],0],
        trail:gains({x:trail.x||{},y:trail.y||{},z:trail.z||{}},'leg '+leg.id+' trail'),tilt:gains({x:trail.tilt||{}},'leg '+leg.id+' tilt')}
    })
    // Gait defaults were tuned on Kestrel, whose legs are 5.22 m long. Scale them to the shortest leg here.
    const size=Math.min(...legs.map(l=>l.joints.slice(1).reduce((sum,n,k)=>sum+new Vector3(...joints[n].at).distanceTo(new Vector3(...joints[l.joints[k]].at)),0)))/5.22
    const groups=c.gait?.groups||legs.map(l=>[l.id])
    need(groups.flat().length===legs.length&&legs.every(l=>groups.flat().includes(l.id)),'gait.groups must list every leg once')
    chassis.legs=legs
    chassis.gait={time:.394*Math.sqrt(size),settle:.283*Math.sqrt(size),lift:.115*size,arch:.59*size,lead:.48,reach:.59/size,toe:.125,slack:.075*size,glide:1.5,...c.gait,groups}
  }
  const {range}=spec.pilot||{}
  if(spec.pilot)need(range?.length===2&&range[0]>=0&&range[1]>range[0],'pilot.range needs [near,far] in metres')
  if(chassis.jump||chassis.hover||chassis.cruise)need(roots[0].move.some(([axis,signal])=>axis===1&&signal==='lift'),'the root joint needs move:{y:{lift:1}}, or the body stays down when the mech jumps, hovers or flies')
  if(c.kind==='legs')need(chassis.legs?.length,'a legs chassis needs chassis.legs')
  if(c.kind==='rolling')chassis.track=c.track||fail('a rolling chassis needs chassis.track, the distance between the left and right wheels')

  return Object.freeze({id:spec.id,name:spec.name,mark:spec.mark||spec.name.slice(0,2).toUpperCase(),blurb:spec.blurb||'',
    height:spec.height,finishes:{...palette,...spec.finishes},joints,order,root:roots[0].name,parts,build:spec.build,chassis,signals,
    mounts,weapons,jets,zones,hit,cooling:spec.cooling||20,shots:spec.shots||null,lamp:spec.lamp||null,pilot:spec.pilot||null})
}
