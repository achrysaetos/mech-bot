// The body of one mech in a fight: its pose, the marks of battle, what breaks off it, and the wreck
// that stays. What happens to the armour itself is in src/damage/. Nothing here changes the rules.
//
//   event(e,match)   every event of the battle. A hit gets `surface`: the real spot on the armour, and a
//                    breach gets `fell`: how many plates are there to fall
//   mend(zone)       the crew has repaired a zone: everything back on, in bare primer
//   save(), load(d)  the damage as plain data
//   sweep(at,r)      clear the floor of wreckage
//   hold()           somebody else stages this death. fall({at,dir,power}) then lets it happen
//   dim(level)       lights: 1 is on, 0 is out
//   gun()            the gun in the right hand, which a winner can take: {id,at,turn,hide()}, or null
//   stand            the drive of a stand-in that poses the mech in place of its own, as in a break, or null
import * as T from 'three'
import {facing, OIL} from './effects.js'
import {FLAME} from './gas.js'
import {Ailing} from './ailing.js'
import {Hull, compass, outlined} from '../damage/hull.js'
import {LAMPS} from '../mech/search.js'
import {seatOf} from '../arsenal/carry.js'

const {random,min,max,hypot,sqrt,sin,cos,exp}=Math,{smoothstep}=T.MathUtils
const between=(a,b)=>a+random()*(b-a),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const GRAVITY=18,BOUNCE=.24,GRIP=.62
const FIRE=[1,.42,.13]
const SLACK=.32         // radians that a plate hangs askew by its last bolt
const PLATES=30         // loose plates of one mech that lie around at the same time

// The outermost points of a cloud. They stand for its hull.
function outline(points){
  const kept=new Set()
  for(const d of compass)kept.add(points.reduce((best,p)=>p.dot(d)>best.dot(d)?p:best))
  return [...kept]
}
// The outline of every part of a mech, and its zone. A part without a zone goes with the joint it
// hangs from.
const known=new WeakMap()
export function anatomy(view){
  const {mech}=view
  if(known.has(mech))return known.get(mech)
  const {position,skinIndex}=view.model.geometry.attributes,at=position.array,bone=skinIndex.array,all=view.names.map(()=>[])
  for(let i=0;i<position.count;i++)all[bone[i*4]].push(i)
  const zoneAt=joint=>{
    for(let j=joint;j;j=mech.joints[j].parent){
      const zone=Object.values(mech.zones).find(z=>z.parts.some(p=>mech.parts[p].joint===j))
      if(zone)return zone.name
    }
    return Object.values(mech.zones).find(z=>z.vital).name
  }
  const out=Object.fromEntries(view.names.map((name,i)=>[name,{...outlined(at,all[i],name),
    zone:Object.values(mech.zones).find(z=>z.parts.includes(name))?.name??zoneAt(mech.parts[name].joint)}]))
  known.set(mech,out)
  return out
}
// Split a list of parts into the clusters that hang together.
function clusters(parts){
  const rest=new Set(parts),out=[]
  for(const first of rest){
    const group=[first];rest.delete(first)
    for(const a of group)for(const b of rest)if(a.box.clone().expandByScalar(.12).intersectsBox(b.box)){group.push(b);rest.delete(b)}
    out.push(group)
  }
  return out
}

// The bolt that still holds such a plate is in an upper corner. The plate turns in its own plane, so that its middle sinks.
function slack({parts}){
  const box=parts.reduce((b,p)=>b.union(p.box),new T.Box3()),half=box.getSize(V()).multiplyScalar(.5),[flat,wide]=half.x<half.z?['x','z']:['z','x']
  const pivot=box.getCenter(V()),axis=V();pivot.y+=half.y*.8;pivot[wide]-=half[wide]*.7;axis[flat]=flat==='x'?1:-1
  return {pivot,axis,angle:0,speed:0}
}

const swung=new T.Quaternion(),arm=V(),speed=V(),push=V(),way=V(),world=V(),struck=V(),spun=new T.Quaternion(),frame=new T.Matrix4(),axes=new T.Matrix3(),inverse=new T.Matrix3(),flip=new T.Matrix3()
const contacts=Array.from({length:48},()=>({r:V(),n:V(),depth:0,back:0,load:0,give:0}))
const rate=(c,v,w)=>speed.crossVectors(w,c.r).add(v)

// Some parts that tumble as one rigid body, with the outline of their real geometry against the
// floor and the cover.
export class Piece{
  // Each part is what anatomy() or outlined() returns. Parts of the mech are released from the view. One
  // that hangs on a node of its own already brings it along as `node`.
  constructor(view,parts){
    this.parts=parts;this.pos=V();this.q=new T.Quaternion();this.v=V();this.w=V()
    this.mass=parts.reduce((sum,p)=>sum+p.mass,0);this.age=0;this.still=0;this.asleep=false;this.quiet=0;this.look=random()*.12
    const points=[]
    this.nodes=parts.map(p=>{
      const node=p.node??view.release(p.name).node
      node.updateMatrix()
      this.pos.addScaledVector(p.mid.clone().applyMatrix4(node.matrix),p.mass/this.mass)
      points.push(...p.points.map(v=>v.clone().applyMatrix4(node.matrix)))
      return {node,part:p,at:node.position.clone(),turn:node.quaternion.clone()}
    })
    for(const n of this.nodes)n.at.sub(this.pos)
    this.points=outline(points.map(v=>v.sub(this.pos)))
    this.reach=max(...this.points.map(v=>v.length()))
    // Resistance to turning, as if the weight sat on the outline.
    const e=this.lag=new T.Matrix3(),sum=Array(9).fill(0),count=this.points.length
    for(const {x,y,z} of this.points)[y*y+z*z,-x*y,-x*z,-x*y,x*x+z*z,-y*z,-x*z,-y*z,x*x+y*y].forEach((n,i)=>sum[i]+=n*.5/count)
    for(const i of [0,4,8])sum[i]+=.03*this.reach**2
    e.fromArray(sum).invert()
    // The sides it can lie flat on: the outline is close to the centre of mass there.
    const tall=compass.map(d=>max(...this.points.map(p=>p.dot(d)))),low=min(...tall)
    this.flats=compass.filter((_,i)=>tall[i]<low*1.2+.05)
    this.hearths=[0,1,2,3].map(()=>this.points[Math.floor(random()*this.points.length)].clone().multiplyScalar(between(.25,.75)))
  }
  // One step of motion. Returns the hardest knock of this step in m/s, and leaves its place in `struck`.
  step(dt,solids,limit){
    const {pos,q,v,w}=this
    v.y-=GRAVITY*dt;pos.addScaledVector(v,dt)
    spun.set(w.x*dt*.5,w.y*dt*.5,w.z*dt*.5,0).multiply(q);q.set(q.x+spun.x,q.y+spun.y,q.z+spun.z,q.w+spun.w).normalize()
    axes.setFromMatrix4(frame.makeRotationFromQuaternion(q))
    inverse.copy(axes).multiply(this.lag).multiply(flip.copy(axes).transpose())
    const near=solids.filter(s=>facing(pos,s,way)<this.reach),edge=hypot(pos.x,pos.z)>limit-this.reach
    let n=0,sunk=0,knock=0,pressed=0
    const touch=depth=>{
      const c=contacts[n]
      c.r.copy(arm);c.n.copy(way);c.depth=depth;c.load=0
      const into=-rate(c,v,w).dot(way)
      if(into>knock){knock=into;struck.copy(pos).add(arm)}
      c.back=into>1.6?into*BOUNCE:0
      push.crossVectors(arm,way).applyMatrix3(inverse).cross(arm)
      c.give=1/(1+push.dot(way));n++
    }
    for(const point of this.points){
      arm.copy(point).applyMatrix3(axes)
      const x=pos.x+arm.x,y=pos.y+arm.y,z=pos.z+arm.z
      if(y<0&&n<contacts.length){way.set(0,1,0);sunk=max(sunk,-y);touch(-y)}
      if(edge&&n<contacts.length){
        const d=hypot(x,z)
        if(d>limit){way.set(-x/d,0,-z/d);touch(d-limit)}
      }
      for(const s of near){
        if(n===contacts.length)break
        const d=facing(world.set(x,y,z),s,way)
        if(d<0)touch(-d)
      }
    }
    if(!n){this.still=0;return 0}
    if(this.age<6)this.lean(dt)
    for(let k=0;k<7;k++)for(let i=0;i<n;i++){
      const c=contacts[i],more=max(-c.load,(c.back-rate(c,v,w).dot(c.n))*c.give)
      c.load+=more;this.shove(c.r,push.copy(c.n).multiplyScalar(more))
      rate(c,v,w).addScaledVector(c.n,-speed.dot(c.n))
      const slip=speed.length()
      if(slip>1e-4)this.shove(c.r,push.copy(speed).multiplyScalar(-min(slip*c.give,GRIP*c.load*.5)/slip))
    }
    pos.y+=min(max(0,sunk-.008)*.6,dt*4)
    for(let i=0;i<n;i++)if(contacts[i].n.y<.9&&contacts[i].depth>pressed){pressed=contacts[i].depth;way.copy(contacts[i].n)}
    if(pressed)pos.addScaledVector(way,max(0,pressed-.02)*.25)
    w.multiplyScalar(exp(-2.6*dt))
    this.still=v.lengthSq()+w.lengthSq()*this.reach*this.reach*.2<.16?this.still+dt:0
    if((this.look-=dt)<=0){this.look=.12;if(this.probe(near))this.still=0}
    if(this.still>.45){this.asleep=true;this.leans=near.length>0;v.set(0,0,0);w.set(0,0,0)}
    return knock
  }
  // The cover that it came to rest on may have broken since.
  rouse(terrain){
    if(this.asleep&&this.leans&&terrain!==this.terrain){this.asleep=false;this.still=0}
    this.terrain=terrain
  }
  // The outline is coarse. Now and then add the vertices that really are the lowest and the deepest in
  // cover in this pose, so that wreckage lies on its surface and not in the floor or in a wall.
  probe(near){
    const {pos,q,points,nodes}=this,down=world.set(0,-1,0).applyQuaternion(spun.copy(q).invert()),count=points.length
    const add=({part,at,turn},i)=>points.push(V().fromArray(part.at,i*3).applyQuaternion(turn).add(at))
    let far=max(...points.map(p=>p.dot(down)))+.02,found=null,pick=0
    for(const n of nodes){
      const {at:xyz,all}=n.part,{x,y,z}=push.copy(down).applyQuaternion(spun.copy(n.turn).invert()),base=n.at.dot(down)
      for(const i of all){
        const h=base+xyz[i*3]*x+xyz[i*3+1]*y+xyz[i*3+2]*z
        if(h>far){far=h;found=n;pick=i}
      }
    }
    if(found)add(found,pick)
    for(const s of near){
      let deep=min(0,...points.map(p=>facing(world.copy(p).applyQuaternion(q).add(pos),s,way)))-.05
      found=null
      for(const n of nodes){
        spun.copy(q).multiply(n.turn);push.copy(n.at).applyQuaternion(q).add(pos)
        if(facing(world.copy(n.part.mid).applyQuaternion(spun).add(push),s,way)>n.part.reach)continue
        for(const i of n.part.all){
          const d=facing(world.fromArray(n.part.at,i*3).applyQuaternion(spun).add(push),s,way)
          if(d<deep){deep=d;found=n;pick=i}
        }
      }
      if(found)add(found,pick)
    }
    return points.length>count
  }
  // Wreckage that comes down on an edge or stands on end tips over.
  lean(dt){
    let best=2
    for(const d of this.flats){
      push.copy(d).applyMatrix3(axes)
      if(push.y<best){best=push.y;way.set(push.z,0,-push.x)}
    }
    if(best>-.97)this.w.addScaledVector(way,dt*46/this.reach/max(.3,way.length()))
  }
  shove(r,by){
    this.v.add(by);this.w.add(way.crossVectors(r,by).applyMatrix3(inverse))
  }
  place(){
    for(const {node,at,turn} of this.nodes){node.position.copy(at).applyQuaternion(this.q).add(this.pos);node.quaternion.copy(this.q).multiply(turn)}
  }
  // One of the few places where the piece burns, most often on its upper side.
  spot(out){
    for(let i=0;i<3;i++){
      out.copy(this.hearths[Math.floor(random()*4)]).applyQuaternion(this.q)
      if(out.y>-.1)break
    }
    out.x+=between(-.3,.3);out.z+=between(-.3,.3)
    out.add(this.pos);out.y=max(.15,out.y)
    return out
  }
}

export class Body{
  constructor(fighter,view,wake,fx){
    Object.assign(this,{fighter,view,wake,fx,pieces:[],glow:new Map(),fires:new Map(),lamps:[fx.lamp(FIRE),fx.lamp(FIRE)],death:null,stand:null,held:false,jobs:[],leaving:new Set(),lights:1,posed:-1,at:V(),spare:V()})
    this.parts=anatomy(view)
    this.scale=sqrt(fighter.mech.height/13.5)
    this.zones=Object.fromEntries(Object.keys(fighter.mech.zones).map(name=>[name,{name,char:0,parts:Object.values(this.parts).filter(p=>p.zone===name)}]))
    this.hull=new Hull({mech:fighter.mech,view,zones:this.zones,drop:(...a)=>this.scatter(...a),reclaim:()=>this.clear(this.pieces.find(p=>p.plate&&p.asleep))})
    // Now, behind the loading screen, and not at the first shot.
    this.hull.ready()
    this.ailing=new Ailing(this)
    this.hands(true)
    this.lenses=(LAMPS[fighter.mech.id]?.lamps??[]).map(({part,at})=>({part,piece:this.hull.skin.closest(this.hull.ids(part),V(...at))?.piece}))
    // A thruster lamp that comes and goes changes the number of lights, and that rebuilds every shader.
    wake.lamp?.removeFromParent()
  }
  // The hand shows the gun that it holds. One that comes from a rack or from the crew is another gun than
  // the last one, and a whole one.
  hands(first=false){
    const {fighter:{hand,mech,stowed},view,zones}=this
    if(!hand)return
    for(const id of Object.keys(mech.hand.guns)){
      const zone=zones[id],gun=hand.gun?.id===id?hand.gun:null,away=stowed.has(id)
      if(gun&&gun!==zone.gun){if(!first)this.mend(id,0);zone.gun=gun}
      if(zone.stowed===away)continue
      zone.stowed=away
      for(const {name} of zone.parts)if(!view.loose.has(name)&&!this.leaving.has(name)){view.hide(name,away);view.cut(name)}
    }
  }
  get core(){return Object.values(this.zones).find(z=>this.fighter.mech.zones[z.name].vital)}
  // The pose of this very tick, for what happens in it.
  pose(){
    const tick=this.fx.match?.battle.tick??-2
    if(this.posed===tick)return
    this.posed=tick;this.view.apply(this.fighter.drive);this.hang()
  }
  // A plate that is bolted on in one piece hangs askew by its last bolts before it goes.
  hang(dt=0){
    const {view,fighter:{mech,away}}=this
    for(const zone of Object.values(this.zones)){
      const loose=mech.zones[zone.name].bolted&&!zone.gone&&!away.has(zone.name)?smoothstep(this.worn(zone.name),.55,.9):0
      if(!loose){zone.slack=null;continue}
      const s=zone.slack??=slack(zone),node=view.node(zone.parts[0].name)
      s.speed+=dt*((SLACK*loose-s.angle)*38-s.speed*2.6);s.angle=min(.5,s.angle+dt*s.speed)
      const at=this.at.copy(s.pivot).applyQuaternion(node.quaternion).add(node.position),turn=swung.setFromAxisAngle(way.copy(s.axis).applyQuaternion(node.quaternion),s.angle)
      for(const {name} of zone.parts){const n=view.node(name);n.position.sub(at).applyQuaternion(turn).add(at);n.quaternion.premultiply(turn)}
    }
  }
  event(e,match=this.fx.match){
    const {fighter,view,hull}=this
    // Between two rounds the corners are swept.
    if(e.type==='phase'&&e.phase==='break')for(const f of match.battle.fighters)this.sweep(f.drive.pos,f.mech.chassis.radius)
    // Cover rises or sinks, or a gun rack comes or goes: wreckage that lay on it falls, and what is inside goes.
    if(e.type==='restage')this.stir(match.battle.solids)
    if(e.type==='rack'&&(e.stage==='down'||e.stage==='lift'))this.stir(match.battle.solids,e.at)
    if(e.who!==fighter.id)return
    if(e.type==='hit'){
      const zone=this.zones[e.zone],{hp,max:full}=fighter.zones[e.zone],spec=match?.battle.fighters[e.by]?.weapons[e.weapon]?.spec
      this.light(zone.parts,e)
      const char=.22*(1-hp/full)
      if(char>zone.char+.03){zone.char=char;view.mark({char},zone.parts.map(p=>p.name))}
      // The ring and the count hurt a mech without touching it, and a pool of fire only blackens it.
      if(!spec||this.zones[e.struck].gone)return
      this.pose()
      e.surface=hull.hit(e,spec,side=>this.worn(e.zone,side))
      if(zone.slack)zone.slack.speed+=min(1.6,e.damage*.02)
    }else if(e.type==='zone'){
      const zone=this.zones[e.zone]
      if(fighter.mech.zones[e.zone].vital||zone.gone)return
      if(e.sheds)this.shed(zone,{...e,dir:e.dir?V().fromArray(e.dir):null})
      else this.wreck(zone)
    }else if(e.type==='crew'){
      if(e.stage!=='done')return
      for(const zone of e.back??[])this.mend(zone)
      // Full boxes come from the store, clean and whole.
      if(e.job==='rearm')for(const s of fighter.support)if(!s.lost&&this.zones[s.zone])this.mend(s.zone,0)
    }
    else if(e.type==='breach'){this.pose();e.fell=hull.breach(e)}
    else if(e.type==='thud'){this.pose();hull.thud(e)}
    else if(e.type==='down'&&!this.held)this.fall({by:e.by})
    else if(e.type==='step'||e.type==='land')for(const {slack} of Object.values(this.zones))if(slack)slack.speed+=e.type==='land'?1.6:.7
    this.ailing.hear(e)
  }
  // How much of the armour on one side of a zone is gone, from 0 to 1. A zone without plate has only its own strength.
  worn(name,side){
    const {plate,whole,hp,max:full,lost}=this.fighter.zones[name]
    return lost?1:!plate?1-hp/full:whole[side]?1-plate[side]/whole[side]:side in plate?1:0
  }
  // A hit lights up the plates around it.
  light(parts,e){
    const {glow,view,spare}=this,{root}=view,power=min(.09,.02+e.damage/500)
    for(const {name,box} of parts){
      const node=view.node(name)
      spare.fromArray(e.at).sub(root.position).applyQuaternion(spun.copy(root.quaternion).invert()).sub(node.position).applyQuaternion(spun.copy(node.quaternion).invert())
      const level=power*exp(-.9*box.distanceToPoint(spare)**2)
      if(level>(glow.get(name)??.01))glow.set(name,level)
    }
  }
  // The way that a blow from this attacker throws things: away from it, or else backwards.
  away(by,out){
    const {drive}=this.fighter,from=by===null||by===undefined?null:this.fx.match?.battle.fighters[by]
    if(from&&from!==this.fighter)out.copy(drive.pos).sub(from.drive.pos).setY(0)
    if(out.lengthSq()<.01)out.set(-sin(drive.yaw),0,-cos(drive.yaw))
    return out.normalize()
  }
  // The parts of a zone that are really there. Support systems that are left behind or used up are not.
  shown(zone){return zone.parts.filter(p=>!this.view.hidden.has(p.name)&&!this.view.loose.has(p.name))}
  // A limb that no longer works and stays on: most of its armour goes, and it burns.
  wreck(zone){
    zone.lost=true;zone.char=.35;this.pose()
    this.view.mark({char:.35},zone.parts.map(p=>p.name))
    this.hull.strip(zone.name,.75);this.glows()
  }
  // Other zones that sit on an arm: a shield or a gun, also one that is put away.
  carried(arm){
    if(!arm.parts.some(p=>p.name.startsWith('upperarm')))return []
    const {mech}=this.fighter,own=new Set(arm.parts.map(p=>mech.parts[p.name].joint)),hangs=j=>!!j&&(own.has(j)||hangs(mech.joints[j].parent))
    return Object.values(this.zones).filter(z=>!z.gone&&z!==arm&&z!==this.core&&z.parts.some(p=>hangs(mech.parts[p.name].joint)))
  }
  // A lost zone breaks off. An arm takes along what it carries, tears through between shoulder and elbow and
  // leaves a stump, and its shoulder armour goes its own way. All that cutting is spread over a few pictures.
  shed(zone,{by=null,power=1,dir=null,vel=null}={}){
    const {view,hull}=this,off=[zone,...this.carried(zone)],parts=off.flatMap(z=>this.shown(z)),names=parts.map(p=>p.name),away=dir?V().copy(dir):this.away(by,V())
    if(!parts.length)return
    this.pose();view.mark({char:.3,flash:0},names)
    for(const z of off)z.gone=true
    this.glows()
    for(const name of names)this.glow.delete(name)
    for(const name of names)this.leaving.add(name)
    this.jobs.push(this.part(parts,{away,power,vel}))
  }
  *part(parts,{away,power,vel}){
    const {fighter:{drive},scale,hull}=this,names=parts.map(p=>p.name)
    hull.settle(names)
    const arm=names.find(n=>n.startsWith('upperarm')),pad=arm?parts.filter(p=>p.name.startsWith('pauldron')):[]
    if(arm)yield* hull.sever(arm);else hull.unplug(names)
    yield
    const groups=(arm?[pad,...clusters(parts.filter(p=>!pad.includes(p)))].filter(g=>g.length):clusters(parts)),shapes=new Map()
    for(const {name} of parts){shapes.set(name,hull.outline(name));yield}
    this.pose()
    for(const name of names)this.leaving.delete(name)
    for(const group of groups){
      const piece=this.release(group.map(({name})=>shapes.get(name))),out=piece.pos.clone().sub(drive.pos).setY(0)
      if(out.lengthSq()>.01)out.normalize()
      piece.v.copy(drive.vel).multiplyScalar(.8).addScaledVector(away,between(3,5.5)*scale*power).addScaledVector(out,between(1.6,3.4)*scale*power);piece.v.y=between(3,5.5)*scale*power
      // What was in the air goes on the way that it flew.
      if(vel)piece.v.fromArray(vel).addScaledVector(away,between(2,4)*power)
      piece.w.set(between(-1,1),between(-1,1),between(-1,1)).normalize().multiplyScalar(between(2.5,4.6)/sqrt(max(1,piece.reach)))
      piece.smoke=between(5,9)
    }
  }
  // Go on with what is being cut, for so many milliseconds. True when nothing is left.
  work(limit=Infinity){
    const start=performance.now(),{jobs}=this
    while(jobs.length){
      if(jobs[0].next().done)jobs.shift()
      if(performance.now()-start>limit)break
    }
    return !jobs.length
  }
  release(shapes){
    const {view}=this,piece=new Piece(view,shapes)
    // Loose parts leave the sphere that the camera culls the whole mech by.
    view.model.frustumCulled=false
    this.pieces.push(piece)
    return piece
  }
  // A plate has come off.
  scatter(outline,{normal,dir,power,plate,part}){
    const {view,fighter:{drive},scale}=this,{root}=view
    root.updateWorldMatrix(true,true)
    root.parent.attach(outline.node)
    view.model.frustumCulled=false
    const piece=new Piece(view,[outline]),light=min(1.5,max(.7,(1.2/piece.mass)**.16))
    piece.plate=true;piece.id=plate
    piece.v.copy(view.loose.has(part)?this.spare.set(0,0,0):drive.vel).multiplyScalar(.8).addScaledVector(normal,between(2,4.6)*power*scale*light)
    if(dir)piece.v.addScaledVector(dir,-between(.4,1.8)*power)
    piece.v.y+=between(.8,3.4)*power*scale
    piece.w.set(between(-1,1),between(-1,1),between(-1,1)).normalize().multiplyScalar(between(3,8)/sqrt(max(.6,piece.reach)))
    this.pieces.push(piece)
    const plates=this.pieces.filter(p=>p.plate)
    if(plates.length>PLATES)this.clear(plates.find(p=>p.asleep))
  }
  // Take a piece of wreckage out of the world.
  clear(piece){
    if(!piece)return
    piece.gone=true;this.pieces=this.pieces.filter(p=>p!==piece)
    for(const {node} of piece.nodes)piece.plate?this.hull.give(node):this.view.hide(node.name)
  }
  stir(solids,near=null){
    for(const p of [...this.pieces]){
      if(near&&hypot(p.pos.x-near[0],p.pos.z-near[1])>6+p.reach)continue
      if(solids.some(s=>facing(p.pos,s,way)<-.3))this.clear(p)
      else{p.asleep=false;p.still=0}
    }
  }
  sweep(at,radius){for(const p of [...this.pieces])if(hypot(p.pos.x-at.x,p.pos.z-at.z)<radius+p.reach*.5)this.clear(p)}
  // World position of the middle of a part that is still on the mech.
  where(part,out){
    const {view}=this,node=view.node(part),{root}=view
    out.copy(view.centres[part]).applyQuaternion(node.quaternion).add(node.position)
    return node.parent===root?out.applyQuaternion(root.quaternion).add(root.position):out
  }
  // ---- Repairs ----
  mend(name,primer){
    const {view,hull}=this,zone=this.zones[name],names=zone.parts.map(p=>p.name),mine=new Set(names)
    // Metal that still waits to be cut belongs to the old part.
    this.work();hull.work()
    for(const p of [...this.pieces])if(p.plate?mine.has(hull.plates[p.id].part):p.parts.some(q=>mine.has(q.name)))this.clear(p)
    for(const n of names){if(view.loose.has(n))view.retrieve(n);else if(zone.away)view.hide(n,false);if(zone.stowed)view.hide(n)}
    hull.mend(names,{primer})
    const {hand,strain}=this.fighter
    // The crew hangs the new part on before the rules know of it. Until they do, nothing in it is broken.
    Object.assign(zone,{gone:false,lost:false,away:false,char:0,lit:1,mended:strain,gun:hand?.gun?.id===name?hand.gun:null})
    this.ailing.stale=true
  }
  save(){this.work();return {hull:this.hull.save(),zones:Object.values(this.zones).map(({name,gone,lost,char})=>({name,gone:!!gone,lost:!!lost,char}))}}
  load({hull,zones}){
    this.hull.load(hull)
    for(const {name,gone,lost,char} of zones){
      const zone=this.zones[name],names=zone.parts.map(p=>p.name)
      Object.assign(zone,{gone,lost,char,away:gone})
      this.view.mark({char},names)
      if(gone)for(const n of names)this.view.hide(n)
    }
    this.hull.unseen();this.glows();this.ailing.stale=true
  }
  // ---- The end ----
  hold(){
    this.held=true
    if(this.death&&!this.death.blown){this.death=null;this.dim(1)}
  }
  dim(level){this.lights=level;this.glows()}
  // Lamps and eyes give what the reactor behind them still has to give. In steps, for every change goes to the graphics card.
  glows(){
    for(const z of Object.values(this.zones)){
      const lit=z.gone||z.lost?0:Math.round(this.lights*this.ailing.power*(z.name==='head'?this.ailing.sight:1)*24)/24
      if(lit!==(z.lit??1)){z.lit=lit;this.hull.dim(z.parts.map(p=>p.name),1-lit)}
    }
  }
  gun(){
    const {view,fighter:{hand,drive,mech}}=this,{R}=mech.hands,id=mech.hand===R?hand?.gun?.id:R?.home
    if(!id||this.zones[id]?.gone||this.zones[R.zone].gone)return null
    const {joint,at}=R
    return {id,at:drive.locate(joint,at),turn:new T.Quaternion().setFromAxisAngle(V(0,1,0),drive.yaw).multiply(drive.joints[joint].q).multiply(seatOf(R)),
      hide:()=>{for(const p of mech.zones[id].parts)view.hide(p)}}
  }
  // The core gives out: a last flicker, a blast from the chest, and then a wreck that burns.
  fall({at=null,dir=null,power=1,by=null}={}){
    if(this.death)return
    this.held=false
    this.death={t:0,power,dir:dir?V().copy(dir).normalize():this.away(by,V()),at,wait:at?0:between(.3,.55),next:.08,blown:false,cooking:[between(.8,1.4),between(2,3),between(4,6),between(8,12)]}
  }
  blast(){
    const {death,fx,hull,fighter,view,scale,core}=this,{dir,power}=death,{mech}=fighter,zones=Object.values(this.zones).filter(z=>!z.gone&&!z.stowed)
    death.blown=true;this.pose()
    const chest=core.parts.find(p=>p.name==='chest')??core.parts.reduce((a,b)=>b.mass>a.mass?b:a),at=this.at
    death.at?at.copy(death.at):this.where(chest.name,at)
    fx.burst('boom',at,{size:1.4+mech.height*.32*power})
    // One arm goes first, because cutting it cannot wait, but not the one that holds a gun the winner may take.
    const prize=this.fx.match?.prize?mech.hands.R?.zone:null,arms=zones.filter(z=>z.name!==prize&&z.parts.some(p=>p.name.startsWith('upperarm')))
    if(arms.length>1||arms.length&&random()<.5)this.shed(arms[Math.floor(random()*arms.length)],{dir,power:1.25*power})
    hull.strip(core.name,.55,{power:1.5*power});hull.open(chest.name,1.4*power)
    for(const z of zones)if(!z.gone&&z!==core&&random()<.6)hull.strip(z.name,.3,{power})
    for(const z of zones)if(!z.gone){z.char=max(z.char,z===core?.72:.46);view.mark({char:z.char},z.parts.map(p=>p.name))}
    hull.burn(chest.name,3,scale)
  }
  die(dt){
    const {death,fx,at,fighter:{mech}}=this,t=death.t+=dt
    // Lights stutter and go out.
    const level=t>1.1?0:random()<.5?max(0,1-t*1.1)*random():0
    if(level!==this.lights&&(t<=1.1||this.lights))this.dim(level)
    if(!death.blown){
      if((death.next-=dt)<=0){
        death.next=between(.07,.16);const list=this.shown(this.core)
        if(list.length)this.where(list[Math.floor(random()*list.length)].name,at)
        fx.burst('pop',at,{size:(.8+mech.height*.05)*between(.7,1.2)})
      }
      if(t>death.wait)this.blast()
    }else if(death.cooking.length&&t>death.cooking[0]){
      death.cooking.shift()
      const fire=this.hull.leaks.filter(l=>l.kind==='fire')
      if(fire.length)fx.burst('pop',this.hull.spot(fire[Math.floor(random()*fire.length)],at),{size:1.3*this.scale})
    }
  }
  // Shadows, flames and searchlights go along with the drive that poses the body.
  trail(drive){this.wake.update(drive,{shine:i=>this.shine(this.lenses[i]),burn:i=>this.ailing.burn(i)})}
  // A searchlight goes out with its arm, and with the plate that it is bolted to.
  shine({part,piece}){
    const {view,hull}=this,zone=this.zones[this.parts[part].zone]
    return view.loose.has(part)||!hull.ids(part).includes(piece)?0:zone.lit??1
  }
  update(dt){
    const {fighter,view,hull}=this,clock=this.fx.match?.battle.time??0,drive=this.stand??fighter.drive
    this.hands();view.apply(drive);this.hang(dt);this.trail(drive);this.posed=-1
    for(const zone of Object.values(this.zones))if(fighter.away.has(zone.name)&&!zone.gone)this.carry(zone,dt);else zone.held=null
    if(this.death)this.die(dt)
    if(hull.seat())this.ailing.stale=true
    // An arm that comes off goes before the smaller cuts.
    hull.update(dt,clock,drive,this.work(4)?3:0)
    this.ailing.update(dt);this.glows();this.suffer(dt)
    for(const piece of [...this.pieces])this.move(piece,dt)
  }
  // A thrown zone flies with its shot. It spins about its thinnest side, edge first, until it is caught.
  carry(zone,dt){
    const {fighter,view,at}=this,{root}=view,shot=this.fx.match.battle.shots.find(s=>s.who===fighter.id&&s.spec.throws===zone.name)
    if(!zone.held){
      const box=zone.parts.reduce((b,p)=>b.union(p.box),new T.Box3()),size=box.getSize(V()).toArray(),thin=size.indexOf(min(...size))
      zone.held={at:V(),turn:0,flat:new T.Quaternion().setFromUnitVectors(V(+(thin===0),+(thin===1),+(thin===2)),V(.28,.96,0).normalize())}
    }
    const {held}=zone,nodes=zone.parts.map(p=>view.node(p.name)),mass=zone.parts.reduce((sum,p)=>sum+p.mass,0),middle=V()
    if(shot)held.at.copy(shot.at)
    held.turn+=dt*17
    zone.parts.forEach((p,i)=>middle.addScaledVector(at.copy(view.centres[p.name]).applyQuaternion(nodes[i].quaternion).add(nodes[i].position),p.mass/mass))
    const home=root.quaternion.clone().invert(),swing=home.clone().multiply(spun.setFromAxisAngle(way.set(0,1,0),held.turn)).multiply(held.flat).multiply(nodes[0].quaternion.clone().invert())
    at.copy(held.at).sub(root.position).applyQuaternion(home)
    for(const n of nodes){n.position.sub(middle).applyQuaternion(swing).add(at);n.quaternion.premultiply(swing)}
  }
  // Hit flashes, and what comes out of the wounds that a blow left: oil, sparks and fire. What the machinery does is in ailing.js.
  chance(perSecond,dt){return random()<perSecond*dt}
  suffer(dt){
    const {fighter,view,fx,at,spare,glow,hull,scale}=this
    for(const [name,level] of glow){
      const left=level*exp(-dt*15),out=left<.006
      out?glow.delete(name):glow.set(name,left)
      view.mark({flash:out?0:left},[name])
    }
    this.blaze(dt)
    if(!dt)return
    const {vel}=fighter.drive
    for(const l of hull.leaks){
      if(l.kind==='spark'){
        // Shorted cables spit in fits.
        if((l.fit=(l.fit??0)-dt)<-between(.4,1.6))l.fit=between(.08,.3)
        if(l.fit>0&&this.chance(16,dt))fx.burst('sparks',hull.spot(l,at),{size:.35+.5*l.level,v:hull.way(l,spare).multiplyScalar(.5)})
      }else if(l.kind==='oil'){
        // The pump still runs, and pushes the oil of a lost limb out of the stump in beats.
        const push=min(1,l.left/9)*max(0,sin(l.left*6.5))
        fx.fluid(OIL,hull.spot(l,at),hull.way(l,spare).addScaledVector(vel,.08),130*push*dt,2+5*push,{wide:.22,width:.075*scale})
      }else if(l.kind==='fire'){
        const lit=l.level*min(1,l.left/6)
        if(this.chance(1.7*lit,dt)){hull.spot(l,at).y+=(.9+1.2*l.level)*scale;fx.burst('smoke',at,{size:(.7+1.1*l.level)*scale,v:vel})}
        if(this.chance(1.4*lit,dt))fx.burst('ember',hull.spot(l,at),{size:.5*l.level*scale})
        // The air bends over a fire that stands still, not behind one that runs.
        if(vel.lengthSq()<1&&this.chance(.8*lit,dt)){const size=(1.2+1.9*l.level)*scale;hull.spot(l,at);fx.shimmer.heat(at.x,at.y+size*.9,at.z,size*.8,1.2,.8,1.6)}
      }
    }
  }
  // A fire stays on its wound, wherever the mech carries it, and lights the metal around it.
  blaze(dt){
    const {fx,hull,fires,scale,at,spare}=this,lit=[]
    for(const [leak,fire] of fires)if(!hull.leaks.includes(leak)){fire.over=true;fires.delete(leak)}
    for(const leak of hull.leaks){
      if(leak.kind!=='fire')continue
      if(!fires.has(leak))fires.set(leak,Object.assign(fx.gas.hold(FLAME,{opacity:.92,turn:0}),{age:random()*9,lit:0}))
      const fire=fires.get(leak);fire.age+=dt;fire.lit+=dt
      const left=min(1,fire.lit*2.5,leak.left/3),size=(1.2+1.9*leak.level)*scale*(.5+.5*left)
      hull.spot(leak,at,0).addScaledVector(hull.way(leak,spare),.05*size)
      Object.assign(fire,{x:at.x,y:max(0,at.y-.12*size),z:at.z,size,left})
      lit.push(fire)
    }
    if(this.ailing.glow)lit.push(this.ailing.glow)
    // Every light costs time in every pixel, so only the two largest fires get one. An open reactor counts as a fire.
    lit.sort((a,b)=>b.size*b.left-a.size*a.left)
    this.lamps.forEach((lamp,i)=>{
      const f=lit[i]
      if(!f){lamp.power=0;return}
      const flicker=.72+.2*sin(f.age*13)*sin(f.age*7.7)+.08*sin(f.age*31)
      Object.assign(lamp,{x:f.x,y:f.y+f.size*.45,z:f.z,power:1.1*f.size**2*f.left*flicker,reach:3.5*f.size})
    })
  }
  move(piece,dt){
    const {fx,at,spare}=this,{battle}=fx.match
    piece.age+=dt;piece.quiet-=dt;piece.rouse(battle.terrain)
    if(!piece.asleep){
      const steps=Math.ceil(dt*110)
      for(let i=0;i<steps&&!piece.asleep;i++){
        const knock=piece.step(dt/steps,battle.solids,battle.arena.radius)
        if(knock<2.6||piece.quiet>0)continue
        piece.quiet=.14
        const hard=min(2.4,knock/7)*min(1.6,sqrt(piece.reach/2))
        fx.burst('sparks',at.copy(struck),{size:hard*1.5,v:spare.copy(piece.v).multiplyScalar(.06).setY(.5)})
        if(struck.y<.5)fx.burst('dust',at,{size:hard*1.5})
      }
      if(piece.smoke&&this.chance(piece.age<3?20:0,dt))fx.burst('trail',piece.spot(at),{size:min(1.4,.3+piece.reach*.17),v:piece.v})
      piece.place()
    }else if(piece.age<piece.smoke&&this.chance(2,dt))fx.burst('smoke',piece.spot(at),{size:min(1,.3+piece.reach*.14)})
  }
  dispose(){this.jobs=[];for(const x of [...this.fires.values(),...this.lamps])x.over=true;this.fires.clear();this.hull.dispose()}
}
