// The mech format. One blueprint object holds every joint position, part name, tuning number
// and weapon mount of a mech. Field reference: src/mechs/README.md
import {Matrix4, Quaternion, Euler, Vector3} from 'three'
import {palette} from './palette.js'
import {INPUTS} from '../armory/slots.js'
import {START, KINDS} from './brace.js'
import {KINDS as MACHINES, SIDES, worksOf, platesOf} from './works.js'

// The inputs that fire a weapon.
export const SLOTS=INPUTS.map(i=>i.id)
export const WEAPONS={
  shell:['damage','cooldown','speed','range'],
  beam:['damage','cooldown','range'],
  missile:['damage','cooldown','speed','range','homing'],
  melee:['damage','cooldown','reach','windup','active'],
  mine:['damage','cooldown','trigger','life'],
  ram:['damage','cooldown','min'],
  // Damage that the rules of an item deal by themselves, such as a charge or a drone. No trigger fires it.
  gear:['damage'],
  slam:['damage','cooldown','splash','windup','leap']
}
// Numbers every mech can use in a gain table. src/mechs/README.md says what each one means.
export const SIGNALS=['time','move','boost','fly','air','lift','forward','strafe','steer','bank','surge','slew',
  'stride','thrust','swing','step','sway','pace','paceAbs','idle','load','land','jet','aiming','down',
  'brace','bite','kickX','kickZ','tread','carve','drift','rise','apex','veer','haul','slide','vent','heat','guard.yaw','guard.pitch','guard.recoil','smoke.recoil',
  'swap','swap.open','swap.reach','swap.drop','swap.lock','swap.wake','bare']
// What a weapon tells the joints, each followed by a dot and its id.
export const LEVELS=['recoil','strike','raise','spun','burn','spent','used','open','case','load','reload','lift','tray','ram','jam']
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
export function frameOf({at,turn=[0,0,0],scale=[1,1,1],mirror=false}){
  const local=new Matrix4().compose(new Vector3(),new Quaternion().setFromEuler(new Euler(...turn)),new Vector3(...scale))
  return new Matrix4().makeTranslation(...at).multiply(new Matrix4().makeScale(mirror?-1:1,1,1)).multiply(local)
}
export const place=(frame,p)=>new Vector3(...p).applyMatrix4(frame).toArray()
export const direct=(frame,d)=>new Vector3(...d).transformDirection(frame).toArray()

export function defineMech(spec){
  const fail=message=>{throw Error('Mech '+(spec.id||'?')+': '+message)}
  const need=(ok,message)=>{if(!ok)fail(message)}
  const point=(p,what)=>need(Array.isArray(p)&&p.length===3&&p.every(Number.isFinite),what+' needs three numbers')
  const known=(table,name,what)=>{need(Object.hasOwn(table,name),what+' names '+name+', which is not defined');return table[name]}
  need(/^[a-z][a-z0-9-]*$/.test(spec.id||''),'id must be lower case letters, digits and hyphens')
  need(spec.name,'name is missing')
  need(spec.height>0,'height in metres is missing')

  const weapons={}
  for(const [id,w] of Object.entries(spec.weapons||{})){
    need(Object.hasOwn(WEAPONS,w.kind),'weapon '+id+' has unknown kind '+w.kind)
    need(['ram','gear'].includes(w.kind)||SLOTS.includes(w.slot),'weapon '+id+' needs a slot: '+SLOTS.join(', '))
    for(const key of WEAPONS[w.kind])need(w[key]>0,'weapon '+id+' needs '+key)
    const mounts=['ram','slam','gear'].includes(w.kind)&&!w.mount?[]:[].concat(w.mount)
    if(w.throws)known(spec.zones||{},w.throws,'weapon '+id)
    if(w.leaves)for(const key of w.leaves.mine?['trigger','life','damage']:['radius','time','dps'])need(w.leaves[key]>0,'weapon '+id+' leaves needs '+key)
    mounts.forEach(m=>known(spec.mounts||{},m,'weapon '+id))
    weapons[id]={windup:0,burst:1,gap:.1,spread:0,heat:0,splash:0,shove:0,radius:.18,drop:0,gimbal:.12,kick:.3,impulse:(w.damage||0)*(w.kind==='shell'?.3:w.kind==='missile'?.02:0),brace:0,recover:.3,arm:1,stun:0,slow:null,pick:'turns',returns:!!w.throws,throws:null,
      ...w.kind==='mine'&&{splash:w.trigger+3},...w,id,mounts,leaves:w.leaves?.mine?{arm:1,splash:w.leaves.trigger+3,...w.leaves}:w.leaves||null}
    const {returns,burst}=weapons[id]
    if(returns)need(['shell','missile'].includes(w.kind)&&burst===1,'weapon '+id+' comes back, so it must be a shell or a missile with a burst of 1')
  }
  const signals=spec.signals||{}
  for(const name of Object.keys(signals))need(!SIGNALS.includes(name),'signal '+name+' is already the name of a number every mech has')
  const allowed=new Set([...SIGNALS,...Object.keys(signals),...[...Object.keys(weapons),...(spec.items||[]).map(i=>i.id)].flatMap(id=>LEVELS.map(level=>level+'.'+id))])
  const levels=(row,what)=>Object.entries(row||{}).map(([signal,gain])=>{
    need(allowed.has(signal),what+' uses unknown signal '+signal)
    need(Number.isFinite(gain),what+' gain for '+signal+' is not a number')
    return [signal,gain]
  })
  function gains(table,what){
    return Object.entries(table||{}).flatMap(([axis,row])=>{
      const i=AXES.indexOf(axis)
      need(i>=0,what+' has axis '+axis+', expected x, y or z')
      return levels(row,what).map(row=>[i,...row])
    })
  }

  const joints={}
  for(const [name,j] of Object.entries(spec.joints||{})){
    point(j.at,'joint '+name)
    if(j.parent)known(spec.joints,j.parent,'joint '+name)
    if(j.follow)known(spec.joints,j.follow.joint,'joint '+name)
    if(j.look)known(spec.joints,j.look,'joint '+name)
    if(j.aim)known(spec.mounts||{},j.aim.mount,'joint '+name)
    if(j.follow||j.look)need(!j.turn&&!j.aim&&!j.spin,'joint '+name+' follows another joint, so it cannot turn, aim or spin by itself')
    if(j.spin)point(j.spin.axis,'joint '+name+' spin')
    joints[name]={name,at:j.at,parent:j.parent||null,chain:j.chain||null,follow:j.follow||null,look:j.look||null,
      aim:j.aim?{yaw:[0,0],pitch:[0,0],rate:3,...j.aim}:null,
      spin:j.spin?{axis:new Vector3(...j.spin.axis).normalize().toArray(),by:levels(j.spin.by,'joint '+name+' spin')}:null,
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
    zones[name]={name,hp:z.hp,armor:{front:1,side:1,rear:1,top:1,...z.armor},vital:!!z.vital,sheds:!!z.sheds,over:z.over||0,on:z.on||null,bolted:!!z.bolted,plate:z.plate,parts:z.parts||[],weapons:[...new Set([...z.weapons||[],...Object.values(weapons).filter(w=>w.throws===name).map(w=>w.id)])],lost:z.lost||{}}
  }
  // Where steam and hot air leave the body, and the zone that takes the place with it when it falls off.
  const vents=(spec.vents||[]).map((v,i)=>{
    const part=known(parts,v.part,'vent '+i),zone=owner[v.part]
    return {joint:part.joint,at:place(part.frame,v.at),dir:direct(part.frame,v.dir||[0,0,-1]),zone:zones[zone]?.sheds?zone:null}
  })
  const hit=(spec.hit||[]).map((v,i)=>{
    const what='hit volume '+i,part=known(parts,v.part,what)
    known(zones,v.zone,what)
    if(v.capsule){
      const [a,b]=v.capsule
      point(a,what);point(b,what);need(v.r>0,what+' needs r')
      return {shape:'capsule',zone:v.zone,part:v.part,joint:part.joint,a:place(part.frame,a),b:place(part.frame,b),r:v.r}
    }
    need(v.box,what+' needs capsule or box')
    const [centre,size]=v.box
    point(centre,what);point(size,what)
    const turn=new Quaternion(),grow=new Vector3(),frame=part.frame.clone()
    if(part.frame.determinant()<0)frame.scale(new Vector3(-1,1,1))
    frame.decompose(new Vector3(),turn,grow)
    if(v.turn){
      const own=new Quaternion().setFromEuler(new Euler(...v.turn))
      if(part.frame.determinant()<0)own.set(own.x,-own.y,-own.z,own.w)
      turn.multiply(own)
    }
    return {shape:'box',zone:v.zone,part:v.part,joint:part.joint,at:place(part.frame,centre),turn:turn.toArray(),
      half:size.map((n,k)=>n*.5*Math.abs(grow.getComponent(k)))}
  })
  for(const w of Object.values(weapons))for(const m of w.mounts){
    const zone=owner[mounts[m].part]
    if(zone&&zones[zone].sheds)need(zones[zone].weapons.includes(w.id),'zone '+zone+' sheds the part that weapon '+w.id+' fires from. List the weapon in its weapons')
  }
  for(const name of Object.keys(zones))need(hit.some(v=>v.zone===name),'zone '+name+' has no hit volume')
  need(Object.values(zones).some(z=>z.vital),'at least one zone must be vital')

  const c=spec.chassis||{}
  need(c.walk>0,'chassis.walk (m/s) is missing')
  need(c.radius>0,'chassis.radius (m) is missing')
  const chassis={...c,...c.legs&&{gait:{rest:0,stamp:2,...c.gait}}}
  if(c.legs){
    chassis.legs=c.legs.map(({id,joints:chain,sole,trail:{tilt,...slide}={}})=>{
      chain.forEach((n,k)=>{
        known(joints,n,'leg '+id)
        need(!k||joints[n].parent===chain[k-1],'leg '+id+': the parent of '+n+' must be '+chain[k-1])
        need(!joints[n].aim&&!joints[n].turn.length&&(!k||!joints[n].move.length),'joint '+n+' is placed by leg '+id+'. Animate the foot with chassis.trail instead of turn, move or aim')
      })
      const [h,k,a]=chain.map(n=>new Vector3(...joints[n].at)),bones=h.distanceTo(k)+k.distanceTo(a)
      need(bones>1.002*h.distanceTo(a),'leg '+id+' is straight at rest. Move the knee off the line from hip to ankle, to the side it bends')
      return {id,joints:chain,sole,trail:gains(slide,'leg '+id+' trail'),tilt:gains({x:tilt},'leg '+id+' tilt')}
    })
  }
  // Machinery that a blueprint adds sits on a part or on a joint. Rows that only change a usual one need neither.
  const own=Object.fromEntries(Object.entries(spec.works||{}).map(([id,w])=>{
    if(!w)return [id,null]
    const {part,...rest}=w,what='works '+id
    need(!w.kind||Object.hasOwn(MACHINES,w.kind),what+' has unknown kind '+w.kind+'. It takes '+Object.keys(MACHINES).join(', '))
    if(w.zone)known(zones,w.zone,what)
    if(part){const p=known(parts,part,what);point(w.at,what);Object.assign(rest,{joint:p.joint,at:place(p.frame,w.at),zone:w.zone??owner[part]})}
    else if(w.joint){known(joints,w.joint,what);point(w.at,what)}
    return [id,rest]
  }))
  const works=worksOf({joints,parts,mounts,jets,weapons,zones,owner,hit,chassis,hand:spec.hand},own)
  for(const [id,w] of Object.entries(works)){need(w.kind&&w.joint&&w.zone,'works '+id+' needs kind, zone and a part or a joint');need(w.load>=0,'works '+id+' load is not a number')}
  for(const z of Object.values(zones)){
    if(z.plate)for(const key of Object.keys(z.plate))need(SIDES.includes(key)&&z.plate[key]>=0,'zone '+z.name+' plate has no '+key+', or it is not a number')
    z.plate=platesOf(z,Object.values(works).filter(w=>w.zone===z.name))
  }
  const heats=Object.entries(spec.heats||{})
  for(const [part,signal] of heats){known(parts,part,'heats');need(allowed.has(signal),'heats of '+part+' uses unknown signal '+signal)}
  let brace=null
  if(spec.brace){
    const b=spec.brace,dash=b.start==='dash',FIELDS=['name','kind','start','in','out','speed','turn','stop','limit','feet','bite','gives','carried','move','slot','rests'],FOOT=['at','yaw','heel','knee','first'],GIVES=['cooldown','spread','windup','heat','swap'],FACTORS=['in','out','limit','off']
    const words=(table,known,what)=>{for(const key of Object.keys(table||{}))need(known.includes(key),what+' has no '+key+'. It takes '+known.join(', '))}
    const numbers=(table,keys,what)=>{for(const key of keys)need(table[key]===undefined||Number.isFinite(table[key]),what+' '+key+' is not a number')}
    const only=(table,known,what)=>{words(table,known,what);numbers(table||{},known,what)}
    words(b,FIELDS,'brace');numbers(b,['speed','turn','stop','limit'],'brace')
    need(b.name,'brace.name is missing');need(KINDS.includes(b.kind),'brace.kind must be one of '+KINDS.join(', '))
    need(!b.start||START.includes(b.start),'brace.start must be one of '+START.join(', '))
    need(b.in>0&&b.out>0,'brace needs in and out, in seconds')
    need(!b.bite||b.bite.length===2&&b.bite.every(n=>n>0),'brace.bite needs [seconds down, seconds up]')
    need(!dash||b.speed!==0,'brace.speed 0 locks the feet, which a stance on thrusters cannot do')
    need(!b.move||typeof b.move==='function','brace.move is not a function')
    need(!b.slot||SLOTS.includes(b.slot),'brace.slot must be one of '+SLOTS.join(', '))
    only(b.gives,GIVES,'brace.gives')
    for(const [zone,row] of Object.entries(b.carried||{})){known(zones,zone,'brace.carried');only(row,FACTORS,'brace.carried.'+zone)}
    for(const [id,foot] of Object.entries(b.feet||{})){need(chassis.legs?.some(l=>l.id===id),'brace.feet names '+id+', which is not a leg');point(foot.at,'brace.feet.'+id);words(foot,FOOT,'brace.feet.'+id);numbers(foot,['yaw','heel','knee'],'brace.feet.'+id)}
    brace={start:'hold',speed:+dash,turn:+dash,stop:1,limit:1,bite:null,feet:null,move:null,slot:null,...b,gives:b.gives||{},carried:b.carried||{}}
  }
  const manner=spec.manner||{}
  for(const table of [...Object.values(manner.poses||{}),...(manner.habits||[]).map(h=>h.turn||{})])for(const [name,at] of Object.entries(table)){known(joints,name,'manner');for(const p of Array.isArray(at)?[at]:Object.values(at))point(p,'manner '+name)}
  for(const h of manner.habits||[])need(h.hold>0,'every habit in manner needs hold, in seconds')
  for(const part of [spec.handling?.knee||[]].flat())known(parts,part,'handling.knee')
  const {support}=spec
  if(support){
    for(const id of support.fits)need(id==='bricks'?zones.brick0:zones[id]?.sheds,'support '+id+' needs its zone')
    if(support.fits.includes('interceptor'))known(mounts,'interceptor','support')
  }
  const {range}=spec.pilot||{}
  if(spec.pilot)need(range?.length===2&&range[0]>=0&&range[1]>range[0],'pilot.range needs [near,far] in metres')

  return Object.freeze({id:spec.id,name:spec.name,mark:spec.mark||spec.name.slice(0,2).toUpperCase(),blurb:spec.blurb||'',
    height:spec.height,scale:spec.height/13.4887,finishes:{...palette,...spec.finishes},joints,order,root:roots[0].name,parts,build:spec.build,chassis,signals,
    mounts,weapons,jets,vents,zones,works,hit,heats,brace,manner,cooling:spec.cooling||20,shots:spec.shots||null,lamp:spec.lamp||null,pilot:spec.pilot||null,support:support||null,
    hand:spec.hand||null,left:spec.left||null,swap:spec.swap||null,refit:spec.refit||null,wear:spec.wear||null,armory:spec.armory||null,loadout:spec.loadout||null,items:spec.items||[],handling:spec.handling||null,weather:spec.weather||{},marks:spec.marks??{},chains:spec.chains||[]})
}
