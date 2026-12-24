// What one sees of the remote charges: on their way, biting into whatever they meet, and blinking there until they go
// off. The rules are in src/armory/items/charges/rules.js.
import * as T from 'three'
import {Flares} from '../particles.js'
import {STEEL, STONE} from '../effects.js'
import {air} from '../../render/layers.js'
import {gunView} from '../../arsenal/view.js'
import {smith} from '../../arsenal/gunsmith.js'
import {CLAW, SPOKES, casing, talon, model} from '../../armory/items/charges/model.js'

const {random,min,sin,exp,floor}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion()
const MOST=8                             // charges that are out at once
const RED=new T.Color(1,.1,.05)
const LAMP=[0,0,.36],SPIN=11             // the lamp of a charge in its own frame, and rad/s in flight
const SPREAD=.8,SNAP=.05                 // radians that the claws stand open in flight, and seconds in which they shut
const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1)

const each=(n,f)=>Object.fromEntries(Array.from({length:n},(_,i)=>f(i)).flat())
// All of them are one mesh. Its body is a bolt that nobody sees.
const loose=smith({id:'loosecharge',name:'Loose charges'},{muzzle:[0,0,0],finishes:model.finishes,joints:{},parts:{
  body:{draw:f=>f.disk('dark',[0,0,0],'y',.2,.2,.01,6)},
  ...each(MOST,i=>[['c'+i,{draw:casing}],...SPOKES.map((_,k)=>['c'+i+'.'+k,{draw:talon}])])
}})

export const charges=({root,fx,pipeline})=>{
  const group=new T.Group(),flares=new Flares(24),{view}=gunView(loose)
  group.name='charges';root.add(group);pipeline.adopt(view);group.add(view.root,air(flares.sheet.mesh));view.model.frustumCulled=false
  const names=i=>['c'+i,...SPOKES.map((_,k)=>'c'+i+'.'+k)].map(n=>loose.id+':'+n)
  const show=(list,on)=>{for(const n of list)view.hide(n,!on)}
  view.hide(loose.id)
  show([...Array(MOST).keys()].flatMap(names),false)
  const p=V(),q=V(),n=V(),turn=Q(),spin=Q(),spoke=Q()
  let cast=[],battle=null,out=new Map(),free=[...Array(MOST).keys()]

  const sizeOf=who=>{const part=cast[who]?.fighter.mech.parts['charges'];return part?V().setFromMatrixScale(part.base).x:1}
  function take(key,who){
    const slot=free.pop()
    if(slot===undefined)return null
    const c={slot,at:V(),q:Q(),angle:random()*6,age:0,shut:0,size:sizeOf(who),hold:null}
    out.set(key,c);show(names(slot),true)
    return c
  }
  function drop(key){const c=out.get(key);if(!c)return;show(names(c.slot),false);free.push(c.slot);out.delete(key)}
  const rename=(from,to)=>{const c=out.get(from);if(c){out.delete(from);out.set(to,c)}return c}
  // Put one charge with its claws where it belongs.
  function pose(c){
    const [body,...claws]=names(c.slot).map(n=>view.node(n)),open=SPREAD*(1-min(1,c.shut/SNAP))+(c.shut&&c.shut<.22?.12*sin(c.shut*60)*exp(-c.shut*14):0)
    body.position.copy(c.at);body.quaternion.copy(c.q);body.scale.setScalar(c.size)
    claws.forEach((node,k)=>{
      spoke.setFromAxisAngle(Z,SPOKES[k])
      node.position.fromArray(CLAW).multiplyScalar(c.size).applyQuaternion(spoke).applyQuaternion(c.q).add(c.at)
      node.quaternion.copy(c.q).multiply(spoke).multiply(spin.setFromAxisAngle(Y,-open));node.scale.setScalar(c.size)
    })
  }
  const face=(c,way)=>c.q.setFromUnitVectors(Z,way).multiply(turn.setFromAxisAngle(Z,c.angle))
  function fly(world){
    const seen=new Set()
    for(const s of battle.shots){
      if(!s.spec.sticky||s.spent)continue
      const key='s'+s.id,c=out.get(key)??take(key,s.who)
      if(!c)continue
      seen.add(key);c.age+=world;c.angle+=SPIN*world;c.shut=0;c.lamp=1;c.at.copy(s.at)
      // Foot first, spinning like a shell, with a little wobble.
      n.copy(s.vel).negate().normalize();face(c,n);c.q.premultiply(turn.setFromAxisAngle(X,.12*sin(c.age*17)))
      pose(c)
    }
    for(const f of battle.fields){
      if(f.kind!=='charge'||f.spent)continue
      const key='f'+f.id,c=out.get(key)??take(key,f.who)
      if(!c)continue
      seen.add(key);c.age+=world;c.shut+=world
      // On a mech it holds on to the armour that one sees, which is not quite where the rules say.
      const body=f.on&&cast[f.on.who]?.body
      if(c.hold&&body){body.hull.out(c.hold.part,c.hold.at,c.at);body.hull.out(c.hold.part,c.hold.normal,n,false)}
      else{c.at.copy(f.at);n.copy(f.out)}
      face(c,n);pose(c)
      c.lamp=f.fuse?1.6:f.arm?+(floor(c.age*14)%2===0):c.age%1.1<.16?1.25:.1
    }
    for(const key of [...out.keys()])if(!seen.has(key))drop(key)
  }

  const events={
    throw(e){
      const [x,y,z]=e.at,[a,b,c]=e.dir
      take('s'+e.shot,e.who)
      // The pawl drops into the next notch.
      fx.spray(x-a*.5,y-.4,z-c*.5,a,b,c,5,6,.014,{wide:.8,life:.4})
    },
    stick(e){
      const c=rename('s'+e.shot,'f'+e.field)??take('f'+e.field,e.who),[x,y,z]=e.at,[a,b,d]=e.dir,steel=e.on||e.material==='steel'
      if(c&&e.on){
        const {hull}=cast[e.on.who].body,found=hull.find(e.on.zone,p.fromArray(e.at),q.fromArray(e.dir).negate())
        if(found){
          c.hold={part:found.part,at:found.at.clone(),normal:found.normal.clone().normalize()}
          if(hull.out(found.part,c.hold.normal,n,false).dot(q)>0)c.hold.normal.negate()
        }
      }
      fx.spray(x,y,z,a,b,d,steel?14:5,8,.018,{wide:1.1,life:.5})
      if(!steel){fx.shards(STONE,x,y,z,a,b+.2,d,4,4,.12);fx.burst('puff',p.set(x+a*.3,y+b*.3,z+d*.3),{size:.5})}
    },
    slip(e){rename('f'+e.field,'s'+e.shot)},
    // Torn casing in front of the fire, along the way that it looked.
    blast(e){const [x,y,z]=e.at,[a,b,c]=e.dir;fx.shards(STEEL,x+a,y+b,z+c,a,b+.1,c,7,17,.24,.6);fx.spray(x+a*.5,y+b*.5,z+c*.5,a,b,c,30,34,.05,{wide:.7,life:1.1})}
  }
  return {
    reset(match,all){
      cast=all;battle=match.battle
      for(const key of [...out.keys()])drop(key)
    },
    event(e){if(battle)events[e.type]?.(e)},
    update(world){
      if(!battle)return
      fly(world)
    },
    face(){
      flares.begin()
      for(const c of out.values())if(c.lamp>.05){p.fromArray(LAMP).multiplyScalar(c.size).applyQuaternion(c.q).add(c.at);flares.now(p.x,p.y,p.z,.3+.12*c.lamp,RED,5*c.lamp)}
      flares.end()
    }
  }
}
