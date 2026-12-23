// The outline of a part as a few of its real points, for everything that has to know where the steel
// ends: feet that roll, knees and guns that meet the floor. It needs no browser.
import {Vector3} from 'three'
import {ConvexHull} from 'three/addons/math/ConvexHull.js'
import {Forge} from './forge.js'

// Evenly spread directions. The furthest point in each of them stands for the hull.
const COUNT=64
export const compass=Array.from({length:COUNT},(_,i)=>{const y=1-(i+.5)*2/COUNT,r=Math.sqrt(1-y*y),a=i*2.39996;return [Math.cos(a)*r,y,Math.sin(a)*r]})
const known=new WeakMap()

function points(mech,name,rows,rays){
  const top=Array(rays.length).fill(-Infinity),pick=[],[x,y,z]=mech.joints[mech.parts[name].joint].at
  for(const {m} of rows)for(const v of m.verts)for(let k=0;k<rays.length;k++){
    const d=rays[k],h=v[0]*d[0]+v[1]*d[1]+v[2]*d[2]
    if(h>top[k]){top[k]=h;pick[k]=v}
  }
  return Float64Array.from([...new Set(pick)].flatMap(v=>[v[0]-x,v[1]-y,v[2]-z]))
}
// Points of one part as [x,y,z,x,y,z...] from its joint, in the rest pose. Drawn on first use.
function outline(mech,names,rays=compass){
  if(!known.has(mech))known.set(mech,{})
  const have=known.get(mech),missing=names.filter(n=>!have[n])
  if(missing.length){
    const f=new Forge({mech,lite:true,parts:[]})
    mech.build(f,missing)
    const rows=Object.groupBy(f.parts,p=>p.unit)
    for(const n of missing)have[n]=points(mech,n,rows[n]||[],rays)
  }
  return have
}
// {part:{joint,points}} for the whole mech.
const whole=new WeakMap()
export function hull(mech){
  if(!whole.has(mech)){
    const names=Object.keys(mech.parts),all=outline(mech,names)
    whole.set(mech,Object.fromEntries(names.map(n=>[n,{joint:mech.parts[n].joint,points:all[n]}])))
  }
  return whole.get(mech)
}

// Every corner of one part, for what the body puts its weight on.
const close=new WeakMap()
export function sole(mech,name){
  if(!close.has(mech))close.set(mech,{})
  const have=close.get(mech)
  if(!have[name]){
    const f=new Forge({mech,lite:false,parts:[]})
    mech.build(f,[name])
    const {joint}=mech.parts[name],at=new Vector3(...mech.joints[joint].at),corners=new Set()
    for(const face of new ConvexHull().setFromPoints(f.parts.filter(p=>p.unit===name).flatMap(p=>p.m.verts.map(v=>new Vector3(...v)))).faces){
      let e=face.edge
      do{corners.add(e.head().point);e=e.next}while(e!==face.edge)
    }
    have[name]={joint,points:Float64Array.from([...corners].flatMap(p=>p.sub(at).toArray()))}
  }
  return have[name]
}

// How a foot rolls on the floor. For each degree of pitch: how far the ankle rises and how far it
// comes forward while the sole rolls over its own edge without sliding. Positive pitch lifts the heel.
const FAR=80,DEG=Math.PI/180,rolls=new WeakMap()
// Directions down and round the sole, close enough to find every edge that it can stand on.
const under=Array.from({length:2*FAR+1},(_,i)=>{const a=(i-FAR)*DEG;return [-.25,0,.25].map(x=>[x,-Math.cos(a),Math.sin(a)])}).flat()
export function footing(mech,joint){
  if(!rolls.has(mech))rolls.set(mech,{})
  const table=rolls.get(mech)
  if(table[joint])return table[joint]
  const feet=Object.keys(mech.parts).filter(n=>mech.parts[n].joint===joint),rows=[]
  if(feet.length){
    const f=new Forge({mech,lite:false,parts:[]})
    mech.build(f,feet)
    for(const n of feet)rows.push(...points(mech,n,f.parts.filter(p=>p.unit===n),under))
  }else rows.push(0,-mech.joints[joint].at[1],0)
  // Toes with a hinge of their own stay flat behind it, so the hinge never comes lower than it stands.
  const at=mech.joints[joint].at,hinges=Object.values(mech.joints).filter(j=>j.parent===joint).map(j=>[j.at[1]-at[1],j.at[2]-at[2],j.at[1]])
  const low=a=>{
    const c=Math.cos(a),s=Math.sin(a);let y=Infinity,z=0,top=0
    for(let i=0;i<rows.length;i+=3){
      const h=rows[i+1]*c-rows[i+2]*s
      if(h<y){y=h;z=rows[i+2];top=rows[i+1]}
    }
    if(a>0)for(const [up,out,height] of hinges)if(up*c-out*s-height<y){y=up*c-out*s-height;z=out;top=up}
    return {rise:-y,z,top}
  }
  const rise=new Float64Array(2*FAR+1),fore=new Float64Array(2*FAR+1),flat=low(0).rise
  for(const way of [1,-1]){
    let ahead=0
    for(let i=0;i<=FAR;i++){
      const a=way*i*DEG,here=low(a)
      rise[FAR+way*i]=here.rise-flat;fore[FAR+way*i]=ahead
      // Turn about the point that touches the floor until the next degree.
      const b=a+way*DEG,at=(z,y,t)=>z*Math.cos(t)+y*Math.sin(t)
      const next=low((a+b)/2)
      ahead+=at(next.z,next.top,a)-at(next.z,next.top,b)
    }
  }
  const read=(list,a)=>{const u=Math.min(FAR-1e-6,Math.max(-FAR,a/DEG))+FAR,i=Math.floor(u);return list[i]+(list[i+1]-list[i])*(u-i)}
  // `level` is the height of the ankle over the lowest point of the flat foot.
  return table[joint]={level:flat,rise:a=>read(rise,a),fore:a=>read(fore,a)}
}
