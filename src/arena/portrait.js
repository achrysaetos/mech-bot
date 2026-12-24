// A gun or a piece of gear as a drawing of its real model, for the list at the edge of the picture. A long gun is
// seen from its outer side with the muzzle to the left. Everything else is turned towards us, so that its tubes show.
import {Vector3, Matrix4, MathUtils} from 'three'
import {zonesOf} from '../combat/support.js'
import {modelOf, look, lines, soften, paint, FINE} from './engrave.js'

const {ceil,max,min,hypot,sin,cos}=Math,{clamp}=MathUtils
const INK=[236,232,221],EDGE=[7,9,10]
const SPECK=.05                                   // metres: what is smaller leaves no line
const TURNED=[.62,.3]                             // radians that a box is turned to us, and seen from above
const LONG=2.2                                    // a gun is as many times as long as it is high, or it counts as a box
const UP=new Vector3(0,1,0)

// The parts of a mech that belong to a weapon or to a piece of gear, by its id. A pair is drawn once.
export function partsOf(mech,id){
  const zone=mech.zones[id]??Object.values(mech.zones).find(z=>!z.vital&&z.weapons.includes(id)),w=mech.weapons[id]
  // Without a zone of its own it sits in the body, and only its muzzles are known.
  const all=zone?[...new Set([...zone.parts,...zonesOf(mech,id).flatMap(z=>mech.zones[z].parts)])]:w?[...new Set(w.mounts.map(m=>mech.mounts[m].part))]:[]
  const left=all.filter(p=>!/(\.R\b|R$)/.test(p))
  return zone&&left.length<all.length&&left.length?left:all
}
const wayOf=(mech,id)=>{
  const mount=mech.mounts[mech.weapons[id]?.mounts[0]]
  return mount?.dir?new Vector3(...mount.dir).normalize():new Vector3(0,0,1)
}

// {w,h,full,ghost}: two pictures of the same size, `scale` pixels a metre. `full` is drawn in light ink and `ghost` is
// only its lines, for what is not there or not ready. Null for something that has no parts.
const drawn=new WeakMap()
export function portrait(mech,id,scale){
  const kept=drawn.get(mech)??drawn.set(mech,new Map()).get(mech),key=id+'@'+scale
  if(!kept.has(key))kept.set(key,draw(mech,id,scale))
  return kept.get(key)
}
function draw(mech,id,scale){
  const base=modelOf(mech),own=new Set(partsOf(mech,id)),pieces=base?.pieces.filter(p=>own.has(p.part))
  if(!pieces?.length)return null
  const {geometry}=base,{array:at}=geometry.attributes.position,{array:way,itemSize:step}=geometry.attributes.normal,source=geometry.index.array
  const total=pieces.reduce((n,p)=>n+p.indices[1],0),index=new Uint32Array(total),flat=new Float32Array(total*3),turn=new Int8Array(total*3)
  const fore=wayOf(mech,id),middle=new Vector3(),p=new Vector3(),basis=new Matrix4()
  let n=0
  for(const {indices:[from,count]} of pieces)for(let i=from;i<from+count;i++){middle.add(p.fromArray(at,source[i]*3));n++}
  middle.divideScalar(n||1)
  // Seen from its outer side. On the right that is a mirror image, so the triangles have to be read backwards.
  const view=(yaw,pitch)=>{
    const x=fore.clone().negate(),y=UP.clone().addScaledVector(x,-UP.dot(x)).normalize(),z=x.clone().cross(y),outer=middle.x>-.05?1:-1
    if(z.x*outer<0)z.negate()
    const side=x.clone().multiplyScalar(cos(yaw)).addScaledVector(z,sin(yaw)),near=z.clone().multiplyScalar(cos(yaw)).addScaledVector(x,-sin(yaw))
    const high=y.clone().multiplyScalar(cos(pitch)).addScaledVector(near,-sin(pitch)),to=near.multiplyScalar(cos(pitch)).addScaledVector(y,sin(pitch))
    basis.makeBasis(side,high,to).transpose()
    const back=basis.determinant()<0,lo=[1e9,1e9],hi=[-1e9,-1e9],list=[]
    let k=0
    for(const {indices:[from,count]} of pieces){
      const start=k,a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9]
      for(let i=0;i<count;i++,k++){
        const v=source[from+(back?i-i%3+[0,2,1][i%3]:i)]
        p.fromArray(at,v*3).applyMatrix4(basis);p.toArray(flat,k*3)
        for(const [c,q] of [p.x,p.y,p.z].entries()){a[c]=min(a[c],q);b[c]=max(b[c],q)}
        p.set(way[v*step],way[v*step+1],way[v*step+2]).applyMatrix4(basis);turn[k*3]=p.x;turn[k*3+1]=p.y;turn[k*3+2]=p.z
        index[k]=k
      }
      if(hypot(b[0]-a[0],b[1]-a[1])<SPECK)continue
      list.push({indices:[start,count]})
      for(const c of [0,1]){lo[c]=min(lo[c],a[c]);hi[c]=max(hi[c],b[c])}
    }
    return {list,lo,hi,long:hi[0]-lo[0],high:hi[1]-lo[1]}
  }
  let v=view(0,0)
  if(v.long<v.high*LONG)v=view(...TURNED)
  const {list,lo,hi}=v,pad=2,w=ceil((hi[0]-lo[0])*scale)+2*pad,h=ceil((hi[1]-lo[1])*scale)+2*pad,W=w*FINE,H=h*FINE
  const s=look({attributes:{position:{array:flat},normal:{array:turn,itemSize:3}}},index,list,scale*FINE,[lo[0]-pad/scale,hi[1]+pad/scale],W,H),e=lines(s)
  const solid=soften(W,H,k=>s.id[k]?1:0),line=soften(W,H,k=>e[k]),light=soften(W,H,k=>s.id[k]?clamp(.82+(s.face[k*2]*-.0016+s.face[k*2+1]*.0026),.5,1):0)
  const halo=k=>{const x=k%w;return max(solid[k],x?solid[k-1]:0,x<w-1?solid[k+1]:0,solid[k-w]??0,solid[k+w]??0)}
  const put=(d,i,u,alpha)=>{for(let c=0;c<3;c++)d[i+c]=INK[c]+(EDGE[c]-INK[c])*u;d[i+3]=alpha*255}
  return {w,h,
    full:paint(w,h,(k,d,i)=>{const cover=halo(k);if(cover)put(d,i,max(1-solid[k],line[k]*.8,1-light[k]*.94),solid[k]>.5?1:cover*.6)}),
    ghost:paint(w,h,(k,d,i)=>{const cover=halo(k);if(cover)put(d,i,1-max(line[k]*.62,solid[k]*.1),max(line[k]*.8*solid[k],cover*.42))})}
}
