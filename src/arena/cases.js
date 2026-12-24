// The big empty cases of a gun. Each sits in the chamber that it was fired from until the gun's `case` signal rises, then
// flies out, bounces and rolls, and lies on the floor for a while. A gun says in `casing` which `part` its chambers are in, how
// to `draw` a case, how `long` it is, how `wide` its rim is from the middle, and which `way` it is thrown. Without a `way`
// it leaves backwards, out of a gun that breaks open.
import * as T from 'three'
import {caseView} from '../arsenal/view.js'
import {seatOf} from '../arsenal/carry.js'

const {random,min,max,hypot,abs,exp}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),between=(a,b)=>a+random()*(b-a)
const MOST=12,LIE=14,GRAVITY=18  // how many lie about at once, and for how many seconds
const OUT=.07                   // seconds in which it slides out of the chamber
const NEXT=.03                  // seconds between the cases of two barrels
const flat=V(),mid=V(),spin=new T.Quaternion(),axis=V(),AHEAD=V(0,0,1),ONE=V(1,1,1),rest=new T.Matrix4()

export function cases({group,fx,pipeline}){
  const free=[];let out=[]
  function take(gun){
    const i=free.findIndex(c=>c.casing===gun.casing)
    if(i>=0)return free.splice(i,1)[0]
    const view=caseView(gun);pipeline.adopt(view);group.add(view.root)
    return {casing:gun.casing,view,root:view.root}
  }
  const drop=c=>{c.root.visible=false;free.push(c)}
  // The part of the gun that the chambers are in, as a frame in the world.
  const seat=c=>{
    const {view,part,at,hand}=c.from,node=view.node(part)
    // The gun is drawn on the arm in its rest pose.
    rest.compose(mid.fromArray(hand.at),seatOf(hand,spin),ONE)
    view.root.updateMatrixWorld();node.updateMatrix()
    c.root.matrixWorld.copy(view.root.matrixWorld).multiply(node.matrix).multiply(rest).decompose(c.root.position,c.root.quaternion,mid)
    c.root.position.add(mid.set(hand.mirror?-at[0]:at[0],at[1],at[2]).applyQuaternion(c.root.quaternion))
  }
  // Rolls and bounces on both of its ends, as a stick with a round rim.
  function tumble(c,dt){
    const {long,wide}=c.casing
    c.v.y-=GRAVITY*dt
    c.root.position.addScaledVector(c.v,dt)
    const speed=c.w.length()
    if(speed>1e-3)c.root.quaternion.premultiply(spin.setFromAxisAngle(axis.copy(c.w).divideScalar(speed),speed*dt))
    axis.copy(AHEAD).applyQuaternion(c.root.quaternion)
    const base=c.root.position.y,mouth=base+axis.y*long,low=min(base,mouth)-wide*Math.sqrt(max(0,1-axis.y**2))
    if(low>=0)return
    c.root.position.y-=low
    const hit=-c.v.y
    if(hit>1.2){
      if(hit>3&&fx)fx.burst('sparks',mid.copy(c.root.position).setY(.1),{size:min(1,hit*.09)})
      c.v.y=hit*.34;c.v.x*=.72;c.v.z*=.72
      // It lands on one end, which throws the other end down.
      const side=flat.set(axis.z,0,-axis.x),k=side.length()||1
      c.w.multiplyScalar(.55).addScaledVector(side.divideScalar(k),(base<mouth?1:-1)*hit*.55)
    }else{
      c.v.y=max(0,c.v.y)
      // At rest it lies on its side and rolls out.
      const side=flat.set(axis.z,0,-axis.x),k=side.length()||1;side.divideScalar(k)
      c.root.quaternion.premultiply(spin.setFromAxisAngle(side,axis.y*min(1,dt*9)))
      const roll=c.v.dot(side),slow=exp(-dt*1.1);c.v.x=side.x*roll*slow;c.v.z=side.z*roll*slow
      c.w.copy(axis).setY(0).normalize().multiplyScalar(-roll/wide)
    }
  }
  return {
    // Chamber `i` of this weapon is spent.
    spend(gun,view,weapon,i,drive,hand){
      if(out.some(c=>c.from?.view===view&&c.from.weapon===weapon&&c.i===i))return
      if(out.length>=MOST)drop(out.shift())
      const c=take(gun);c.root.visible=true
      out.push(Object.assign(c,{from:{view,weapon,part:weapon+':'+gun.casing.part,at:gun.chambers[i],drive,hand},free:false,wait:i*NEXT,age:0,v:V(),w:V(),i}))
    },
    update(dt){
      for(const c of [...out]){
        if(c.from){
          seat(c)
          const {drive,hand,weapon}=c.from,{long,way}=c.casing
          c.free||=drive.cues['case.'+weapon]>0
          if(!c.free)continue
          c.wait-=dt
          axis.copy(AHEAD).applyQuaternion(c.root.quaternion)
          const slide=way?0:OUT,side=flat.set(axis.z,0,-axis.x).normalize()
          if(c.wait<0&&slide)c.root.position.addScaledVector(axis,max(c.wait/slide,-1)*long*.91)
          if(c.wait>-slide)continue
          if(way)c.v.set(hand.mirror?-way[0]:way[0],way[1],way[2]).applyQuaternion(c.root.quaternion).multiplyScalar(between(8,10)).add(drive.vel)
          else{c.v.copy(axis).multiplyScalar(-between(7.5,9.5)).add(drive.vel).addScaledVector(side,(c.i?1:-1)*between(.3,1.1));c.v.y+=between(1.5,3)}
          c.w.copy(side).multiplyScalar(-between(5,9)).add(mid.randomDirection().multiplyScalar(1.6))
          fx.burst('steam',c.root.position,{size:.42,v:mid.copy(c.v).multiplyScalar(.3)})
          c.from=null
          continue
        }
        c.age+=dt
        const steps=Math.ceil(dt*120)
        if(c.age<LIE)for(let i=0;i<steps;i++)tumble(c,dt/steps)
        else c.root.position.y-=dt*.7
        if(c.age>LIE+1){drop(c);out=out.filter(o=>o!==c)}
      }
    },
    // As many as can ever lie about are built behind the loading screen, not in the fight.
    reset(guns){
      for(const c of out)drop(c)
      out=[]
      for(const gun of new Map([...guns].filter(g=>g.casing).map(g=>[g.casing,g])).values())for(const c of Array.from({length:MOST},()=>take(gun)))drop(c)
    }
  }
}
