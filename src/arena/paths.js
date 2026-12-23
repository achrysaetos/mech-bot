// Ways round the scenery for one size of mech: the corners of every solid, and the shortest
// walk between any two of them, worked out once for the whole cover. What has broken since only opens the
// straight way.
import {Vector3} from 'three'
import {cast, solid} from '../combat/shapes.js'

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
    const {nodes}=this,n=nodes.length
    this.far=nodes.map((a,i)=>Float64Array.from(nodes,(b,j)=>i===j?0:this.open(a,b)?a.distanceTo(b):Infinity))
    for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++){
      const d=this.far[i][k]+this.far[k][j]
      if(d<this.far[i][j])this.far[i][j]=d
    }
  }
  // Can this mech walk straight from a to b? An end that touches a wall does not count as blocked.
  open(a,b){
    const from=new Vector3(a.x,1,a.z),step=new Vector3(b.x-a.x,0,b.z-a.z),{solids,radius}=this
    for(const s of solids){
      const wide=min(radius+.2,max(0,min(room(s,a.x,a.z),room(s,b.x,b.z))-.05))
      if(cast(from,step,s,wide,1)<1)return false
    }
    return true
  }
  // The next corner on the shortest way from a to b, and the length of that way.
  next(a,b){
    const straight=hypot(b.x-a.x,b.z-a.z)
    if(this.open(a,b))return {at:b,length:straight}
    const {nodes,far}=this,out=[],home=[]
    nodes.forEach((p,i)=>{
      if(this.open(a,p))out.push([i,hypot(p.x-a.x,p.z-a.z)])
      if(this.open(b,p))home.push([i,hypot(p.x-b.x,p.z-b.z)])
    })
    let best={at:b,length:Infinity}
    for(const [i,d] of out)for(const [j,e] of home)if(d+far[i][j]+e<best.length)best={at:nodes[i],length:d+far[i][j]+e}
    return best
  }
}

// Mechs of about the same size share one map, and so do all matches on the same ground. The solids are
// those of this battle, because its cover breaks.
const maps=new WeakMap()
export function pathsIn(ground,solids,radius){
  const size=Math.ceil(radius)
  if(!maps.has(ground))maps.set(ground,new Map())
  const known=maps.get(ground)
  if(!known.has(size))known.set(size,new Paths(ground.solids.map(solid),size,ground.radius))
  return Object.assign(Object.create(known.get(size)),{solids})
}
