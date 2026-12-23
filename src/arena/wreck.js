// The body of one mech: its pose, the marks of battle, the parts that break off, and its fall.
import * as T from 'three'
import {facing} from './effects.js'

const {random,min,max,hypot,sqrt,sin,cos,exp}=Math
const between=(a,b)=>a+random()*(b-a),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const GRAVITY=18,BOUNCE=.24,GRIP=.62,LYING=25

// The outermost points of a cloud in evenly spread directions. They stand for its hull.
const compass=Array.from({length:44},(_,i)=>{const y=1-(i+.5)/22,r=sqrt(1-y*y),a=i*2.39996;return V(cos(a)*r,y,sin(a)*r)})
function outline(points){
  const kept=new Set()
  for(const d of compass)kept.add(points.reduce((best,p)=>p.dot(d)>best.dot(d)?p:best))
  return [...kept]
}
// What the wreckage needs to know about a mech: the outline of every part, which parts touch in the
// rest pose, and the zone of every part. A part without a zone goes with the joint it hangs from.
const known=new Map()
export function anatomy(view){
  const {mech}=view
  if(known.has(mech))return known.get(mech)
  const {position,skinIndex}=view.model.geometry.attributes,at=position.array,bone=skinIndex.array
  const parts=view.names.map(name=>({name,box:new T.Box3(),far:compass.map(()=>-Infinity),pick:compass.map(()=>0),all:[]}))
  for(let i=0;i<position.count;i++){
    const x=at[i*3],y=at[i*3+1],z=at[i*3+2],{box,far,pick,all}=parts[bone[i*4]]
    all.push(i)
    box.min.set(min(box.min.x,x),min(box.min.y,y),min(box.min.z,z));box.max.set(max(box.max.x,x),max(box.max.y,y),max(box.max.z,z))
    for(let k=0;k<compass.length;k++){
      const d=compass[k],h=x*d.x+y*d.y+z*d.z
      if(h>far[k]){far[k]=h;pick[k]=i}
    }
  }
  const zoneAt=joint=>{
    for(let j=joint;j;j=mech.joints[j].parent){
      const zone=Object.values(mech.zones).find(z=>z.parts.some(p=>mech.parts[p].joint===j))
      if(zone)return zone.name
    }
    return Object.values(mech.zones).find(z=>z.vital).name
  }
  const out=Object.fromEntries(parts.map(({name,box,pick,all})=>{
    const size=box.getSize(V()).addScalar(.05)
    return [name,{name,box,mid:box.getCenter(V()),reach:size.length()/2,at,all:Uint32Array.from(all),points:[...new Set(pick)].map(i=>V().fromBufferAttribute(position,i)),mass:size.x*size.y*size.z,
      zone:Object.values(mech.zones).find(z=>z.parts.includes(name))?.name??zoneAt(mech.parts[name].joint)}]
  }))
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

const arm=V(),speed=V(),push=V(),way=V(),world=V(),struck=V(),spun=new T.Quaternion(),frame=new T.Matrix4(),axes=new T.Matrix3(),inverse=new T.Matrix3(),flip=new T.Matrix3()
const contacts=Array.from({length:48},()=>({r:V(),n:V(),depth:0,back:0,load:0,give:0}))
const rate=(c,v,w)=>speed.crossVectors(w,c.r).add(v)

// Some parts that tumble as one rigid body, with the outline of their real geometry against the
// floor and the cover.
export class Piece{
  constructor(view,parts){
    this.parts=parts;this.pos=V();this.q=new T.Quaternion();this.v=V();this.w=V()
    this.mass=parts.reduce((sum,p)=>sum+p.mass,0);this.age=0;this.still=0;this.asleep=false;this.quiet=0;this.look=random()*.12
    const points=[]
    this.nodes=parts.map(p=>{
      const {node,centre}=view.release(p.name)
      node.updateMatrix()
      this.pos.addScaledVector(centre.applyMatrix4(node.matrix),p.mass/this.mass)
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
    Object.assign(this,{fighter,view,wake,fx,pieces:[],glow:new Map(),dying:null,fallen:0,at:V(),spare:V()})
    this.parts=anatomy(view)
    this.scale=sqrt(fighter.mech.height/13.5)
    this.zones=Object.fromEntries(Object.keys(fighter.mech.zones).map(name=>[name,{name,char:0,parts:Object.values(this.parts).filter(p=>p.zone===name)}]))
    // A thruster lamp that comes and goes changes the number of lights, and that rebuilds every shader.
    wake.lamp?.removeFromParent()
  }
  event(e){
    const {fighter,view}=this
    if(e.who!==fighter.id||this.fallen)return
    if(e.type==='hit'){
      const zone=this.zones[e.zone],{hp,max:full}=fighter.zones[e.zone]
      this.light(zone.parts,e)
      const char=.45*(1-hp/full)
      if(char>zone.char+.015){zone.char=char;view.mark({char},zone.parts.map(p=>p.name))}
    }else if(e.type==='zone'){
      const zone=this.zones[e.zone]
      if(fighter.mech.zones[e.zone].vital)return
      if(e.sheds)this.shed(zone,e)
      else{zone.lost=true;zone.char=.9;view.mark({char:.9},zone.parts.map(p=>p.name))}
    }else if(e.type==='crew'){if(e.stage==='done')for(const zone of new Set([e.zone,e.gun]))if(zone)this.mend(zone)}
    else if(e.type==='down')this.dying={t:0,length:.5+.02*fighter.mech.height,next:0,away:this.away(e,V())}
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
  // The way that a blow from this event throws things: away from the attacker, or else backwards.
  away(e,out){
    const {drive}=this.fighter,by=e.by===null||e.by===undefined?null:this.fx.match?.battle.fighters[e.by]
    if(by&&by!==this.fighter)out.copy(drive.pos).sub(by.drive.pos).setY(0)
    if(out.lengthSq()<.01)out.set(-sin(drive.yaw),0,-cos(drive.yaw))
    return out.normalize()
  }
  // A lost zone breaks off in the pose of this very tick.
  shed(zone,e){
    const {view,fighter,scale}=this,{drive}=fighter,names=zone.parts.map(p=>p.name),away=this.away(e,V())
    view.apply(drive);view.mark({char:1,flash:0},names);zone.gone=true
    for(const name of names)this.glow.delete(name)
    for(const group of clusters(this.shown(zone))){
      const piece=this.release(group),out=piece.pos.clone().sub(drive.pos).setY(0)
      if(out.lengthSq()>.01)out.normalize()
      piece.v.copy(drive.vel).multiplyScalar(.8).addScaledVector(away,between(4,6.5)*scale).addScaledVector(out,between(2,4)*scale);piece.v.y=between(4.5,7)*scale
      piece.w.set(between(-1,1),between(-1,1),between(-1,1)).normalize().multiplyScalar(between(3.5,6)/sqrt(max(1,piece.reach)))
      piece.smoke=between(9,14);piece.brief=true
    }
  }
  // The parts of a zone that are really there. Support systems that are left behind or used up are not.
  shown(zone){return zone.parts.filter(p=>!this.view.hidden.has(p.name))}
  release(group){
    const piece=new Piece(this.view,group)
    // Loose parts leave the sphere that the camera culls the whole mech by.
    this.view.model.frustumCulled=false
    this.pieces.push(piece)
    return piece
  }
  // The crew has put a part back on.
  mend(name){
    const zone=this.zones[name],names=zone.parts.map(p=>p.name)
    if(zone.gone){
      this.pieces=this.pieces.filter(piece=>!piece.parts.some(p=>names.includes(p.name)))
      for(const part of names)this.view.retrieve(part)
    }
    Object.assign(zone,{gone:false,lost:false,char:0})
    this.view.mark({char:0,flash:0},names);this.hull?.mend(names)
  }
  // The machine comes apart: the core slumps, everything else is thrown clear of it.
  burst(){
    const {fighter,fighter:{mech,drive},fx,scale,zones,view,dying}=this,middle=V(),heavy=[]
    const parts=Object.values(zones).filter(z=>!z.gone&&!fighter.stowed.has(z.name))
    let mass=0
    for(const z of parts)for(const p of this.shown(z)){this.where(p.name,this.at);middle.addScaledVector(this.at,p.mass);mass+=p.mass}
    middle.divideScalar(mass)
    this.fallen=1e-6;this.wake.root.visible=false
    view.mark({char:1,flash:0},parts.flatMap(z=>z.parts.map(p=>p.name)))
    fx.burst('boom',middle,{size:2+mech.height*.4})
    for(const z of parts)for(const group of clusters(this.shown(z))){
      const piece=this.release(group),core=mech.zones[z.name].vital,out=piece.pos.clone().sub(middle),high=out.y/mech.height
      out.setY(0)
      const side=out.length()/(mech.chassis.radius||1)
      if(side<.12)out.set(between(-1,1),0,between(-1,1))
      out.normalize()
      const light=min(1.7,max(.75,(mass*.12/piece.mass)**.22))*scale
      piece.v.copy(drive.vel).multiplyScalar(.7).addScaledVector(dying.away,core?1.6:between(1,3.2))
      if(core){
        piece.v.addScaledVector(out,min(1,side)*2.2);piece.v.y=between(2.4,4)*scale
        // Topple away from the last blow.
        piece.w.set(dying.away.z,0,-dying.away.x).multiplyScalar(between(.7,1.3)).add(this.spare.set(between(-.4,.4),between(-.7,.7),between(-.4,.4)))
      }else{
        piece.v.addScaledVector(out,between(5.5,9.5)*light);piece.v.y=(between(4,7.5)+max(0,high)*8)*light
        piece.w.set(between(-1,1),between(-.6,.6),between(-1,1)).normalize().multiplyScalar(between(3,6)/sqrt(max(1,piece.reach)))
      }
      piece.core=core;piece.smoke=between(8,16)
      heavy.push(piece)
    }
    // The core and the two heaviest other pieces keep burning.
    heavy.sort((a,b)=>b.core-a.core||b.mass-a.mass).slice(0,heavy.filter(p=>p.core).length+2).forEach(p=>p.fire=p.core?1:.55)
    this.cooking=[between(.7,1.2),between(1.6,2.6),between(3,4.6)]
  }
  // World position of the middle of a part that is still on the mech.
  where(part,out){
    const {view}=this,node=view.node(part),{root}=view
    return out.copy(view.centres[part]).applyQuaternion(node.quaternion).add(node.position).applyQuaternion(root.quaternion).add(root.position)
  }
  update(dt){
    const {fighter,view,wake}=this
    if(!this.fallen){
      view.apply(fighter.drive);wake.update(fighter.drive)
      for(const zone of Object.values(this.zones))if(fighter.away.has(zone.name))this.carry(zone,dt);else zone.held=null
      if(this.dying)this.die(dt);else this.suffer(dt)
    }else this.burn(dt)
    for(const piece of this.pieces)this.move(piece,dt)
    if(this.pieces.some(p=>p.gone))this.pieces=this.pieces.filter(p=>!p.gone)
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
  chance(perSecond,dt){return random()<perSecond*dt}
  // Hit flashes, the smoke of dead parts, and the trail of a badly damaged mech.
  suffer(dt){
    const {fighter,view,fx,at,spare,glow}=this
    for(const [name,level] of glow){
      const left=level*exp(-dt*15),out=left<.006
      out?glow.delete(name):glow.set(name,left)
      view.mark({flash:out?0:left},[name])
    }
    for(const zone of Object.values(this.zones)){
      if(zone.lost&&this.chance(3,dt)){
        this.where(zone.parts[Math.floor(random()*zone.parts.length)].name,at)
        fx.burst('smoke',at,{size:.55*this.scale})
        if(random()<.12)fx.burst('sparks',at,{size:.7,v:spare.set(0,.4,0)})
      }
    }
    const hurt=1-fighter.health/.35
    if(hurt<=0)return
    const core=Object.values(this.zones).find(z=>fighter.zones[z.name].vital)
    if(!this.chance(4+7*hurt,dt))return
    this.where(core.parts[Math.floor(random()*core.parts.length)].name,at).y+=.8*this.scale
    fx.burst(random()<.5?'smoke':'trail',at,{size:(.65+.5*hurt)*this.scale,v:fighter.drive.vel})
    if(random()<.12)fx.burst('sparks',at,{size:1,v:spare.set(between(-1,1),.6,between(-1,1))})
    if(hurt>.5&&random()<.3)fx.burst('flame',at,{size:.9*this.scale,v:fighter.drive.vel})
  }
  // The last moment on its feet: it goes black, sags, and blasts run along the body.
  die(dt){
    const {dying,view,fx,at,fighter:{mech}}=this,zones=Object.values(this.zones).filter(z=>!z.gone&&!this.fighter.stowed.has(z.name)),parts=zones.flatMap(z=>z.parts)
    dying.t+=dt
    const t=min(1,dying.t/dying.length)
    for(const z of zones)view.mark({char:max(z.char,.45+.5*t),flash:0},z.parts.map(p=>p.name))
    // Char alone leaves pale paint clean.
    view.materials[0].color.setScalar(1-.6*t)
    const lean=t*t*.1
    view.root.quaternion.premultiply(spun.setFromAxisAngle(way.set(dying.away.z,0,-dying.away.x),lean))
    view.root.updateMatrixWorld()
    while(dying.next<=dying.t&&t<1){
      dying.next+=dying.length/between(5,7.5)
      this.where(parts[Math.floor(random()*parts.length)].name,at)
      fx.burst('pop',at,{size:(1.1+mech.height*.07)*between(.7,1.3)})
    }
    if(t===1)this.burst()
  }
  burn(dt){
    const {fx,at,cooking}=this
    this.fallen+=dt
    if(cooking.length&&this.fallen>cooking[0]){
      cooking.shift()
      const hot=this.pieces.filter(p=>p.fire)
      if(hot.length)fx.burst('pop',hot[Math.floor(random()*hot.length)].spot(at),{size:1.3*this.scale})
    }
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
      if(this.chance(piece.age<4?22:0,dt))fx.burst('trail',piece.spot(at),{size:min(1.5,.4+piece.reach*.17),v:piece.v})
      piece.place()
    }
    const lit=piece.fire?.32+.68*exp(-this.fallen/8):0,wide=min(2.6,.5+piece.reach*.3)
    if(piece.asleep){
      if(piece.fire||piece.age<piece.smoke)if(this.chance(piece.fire?1.2+2.6*lit:2.2,dt))fx.burst('smoke',piece.spot(at),{size:wide*(piece.fire?.62:.4)})
      if(!piece.scorched&&!piece.brief){piece.scorched=true;fx.burst('scorch',at.copy(piece.pos),{size:piece.reach*between(.95,1.2)})}
    }
    if(lit){
      // Fire stands up on wreckage that lies, and is torn off along the way of a piece in the air.
      if(this.chance(26*lit,dt))fx.burst(piece.v.lengthSq()>6?'streamer':'flame',piece.spot(at),{size:wide*between(.5,.95)*(.5+.5*lit),v:piece.v})
      if(this.chance(3.5*lit,dt))fx.burst('ember',piece.spot(at),{size:piece.reach*.3})
      if(this.chance(6,dt)&&piece.pos.y<piece.reach*1.4)fx.burst('sheen',piece.pos,{size:(piece.reach*1.4+1.5)*(.5+.5*lit)})
    }
    if(piece.brief&&piece.age>LYING){
      piece.pos.y-=dt*max(.35,piece.reach*.3);piece.place()
      if(piece.pos.y<-piece.reach){for(const {node} of piece.nodes)node.scale.setScalar(0);piece.gone=true}
    }
  }
}
