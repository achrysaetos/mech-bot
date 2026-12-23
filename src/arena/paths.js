// Ways round the scenery for one size of mech: the corners of every solid, and the shortest
// walk between any two places. It starts afresh when the scenery changes.
import {Vector3} from 'three'
import {cast} from '../combat/shapes.js'

const {PI,hypot,cos,sin,max,min}=Math
const MARGIN=1.1

// How far a point on the floor is from the sides of a solid: the larger of the two for a box.
let across=0,ahead=0
function room(s,x,z){
  const dx=x-s.x,dz=z-s.z
  if(s.shape!=='box'){across=hypot(dx,dz)-s.r;ahead=-Infinity;return across}
  const c=cos(s.yaw),n=sin(s.yaw)
  across=Math.abs(dx*c-dz*n)-s.half[0];ahead=Math.abs(dx*n+dz*c)-s.half[2]
  return max(across,ahead)
}
// Metres from a point on the floor to the foot of a solid. Negative inside.
export function clearance(s,x,z){
  const near=room(s,x,z)
  return near>0?hypot(max(across,0),max(ahead,0)):near
}

class Paths{
  constructor(solids,radius,limit){
    Object.assign(this,{solids,radius})
    const wide=radius+MARGIN
    this.nodes=solids.flatMap(s=>{
      if(s.shape!=='box'){
        const r=(s.r+wide)/cos(PI/8)
        return Array.from({length:8},(_,i)=>new Vector3(s.x+sin(i*PI/4)*r,1,s.z+cos(i*PI/4)*r))
      }
      const c=cos(s.yaw),n=sin(s.yaw),u=s.half[0]+wide,v=s.half[2]+wide
      return [[u,v],[u,-v],[-u,v],[-u,-v]].map(([a,b])=>new Vector3(s.x+a*c+b*n,1,s.z-a*n+b*c))
    }).filter(p=>hypot(p.x,p.z)<limit-radius&&solids.every(s=>clearance(s,p.x,p.z)>radius+.3))
    this.limit=limit;this.lanes=[]
  }
  // Where a pilot might take a stand: at those corners, or on the open floor between them.
  get places(){
    if(this.stands)return this.stands
    const {nodes,solids,radius,limit}=this,all=this.stands=[...nodes]
    for(let r=12;r<limit-radius-3;r+=11)for(let i=0,n=Math.round(r*PI*2/13);i<n;i++){
      const x=sin(i/n*PI*2)*r,z=cos(i/n*PI*2)*r
      if(solids.every(s=>clearance(s,x,z)>radius+1))all.push(new Vector3(x,1,z))
    }
    return all
  }
  // Metres from one corner straight to each of the others.
  lane(i){
    const {nodes,lanes}=this,from=nodes[i]
    return lanes[i]??=Float64Array.from(nodes,(p,j)=>lanes[j]?lanes[j][i]:this.open(from,p)?from.distanceTo(p):Infinity)
  }
  // Can this mech walk straight from a to b? An end that touches a wall does not count as blocked, and
  // a place inside a solid, such as a gun rack, counts as reached at its side.
  open(a,b){
    const from=new Vector3(a.x,1,a.z),step=new Vector3(b.x-a.x,0,b.z-a.z),{solids,radius}=this,{x:u,z:w}=step,long=u*u+w*w||1
    for(const s of solids){
      // Most of them are nowhere near the line, and this is asked thousands of times for each new map.
      const p=s.x-a.x,q=s.z-a.z,t=max(0,min(1,(p*u+q*w)/long)),slack=radius+.3,far=s.half?hypot(s.half[0]+slack,s.half[2]+slack):s.r+slack
      if((p-u*t)**2+(q-w*t)**2>far*far)continue
      const near=min(room(s,a.x,a.z),room(s,b.x,b.z)),wide=min(radius+.2,max(0,near-.05))
      if(near<0)continue
      if(cast(from,step,s,wide,1)<1)return false
    }
    return true
  }
  // The next corner on the shortest way from a to b, and the length of that way. The search goes from b
  // to a, and corners that lead away from a are never looked at. That keeps a new map cheap in a fight.
  next(a,b){
    if(this.open(a,b))return {at:b,length:hypot(b.x-a.x,b.z-a.z)}
    const {nodes}=this,done=new Set(),rest=nodes.map(p=>hypot(p.x-a.x,p.z-a.z)),long=nodes.map(p=>this.open(b,p)?hypot(p.x-b.x,p.z-b.z):Infinity)
    for(;;){
      let i=-1,length=Infinity
      nodes.forEach((_,j)=>{if(!done.has(j)&&long[j]+rest[j]<length){length=long[j]+rest[j];i=j}})
      if(i<0)return {at:b,length}
      if(this.open(a,nodes[i]))return {at:nodes[i],length}
      done.add(i)
      this.lane(i).forEach((d,j)=>{if(long[i]+d<long[j])long[j]=long[i]+d})
    }
  }
}

// Mechs of about the same size share one map, and so do all fights between the same solids.
const RENEW=1.5                          // seconds between two new maps while cover is falling apart
const maps=new Map(),latest=new WeakMap()
export function pathsIn(battle,radius){
  const {solids,terrain,time}=battle,size=Math.ceil(radius)
  let now=latest.get(battle)
  if(!now||now.solids!==solids||now.count!==solids.length||now.terrain!==terrain&&time-now.time>RENEW){
    now={solids,terrain,time,count:solids.length,key:battle.arena.radius+solids.map(s=>[s.x,s.z,s.yaw,s.r??s.half].join()).join(';')}
    latest.set(battle,now)
  }
  const key=size+'|'+now.key
  if(!maps.has(key)){
    if(maps.size>24)maps.delete(maps.keys().next().value)
    // Copies, because cover changes its boxes when it breaks. A hole in a wall is no way through for a mech.
    maps.set(key,new Paths(solids.map(s=>({...s,boxes:null})),size,battle.arena.radius))
  }
  return maps.get(key)
}
