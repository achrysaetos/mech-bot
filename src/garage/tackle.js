// The hooks that bring gear to a mech and take it away: ropes that run up into the roof, a block and its hook. Each
// follows one load of fitted.js. When that is home, the hook lets go and runs up.
import {Group, Matrix4, Quaternion, Vector3} from 'three'
import {cast, gear, put} from './works.js'
import {block, rope} from './wall.js'
import {HALL} from './plan.js'

const MOST=6,ROOF=HALL.height-2,ABOVE=.12
export function tackle(parent){
  const root=new Group(),steel=gear(),hidden=new Matrix4().makeScale(0,0,0),m=new Matrix4(),still=new Quaternion(),one=new Vector3(1,1,1),spot=new Vector3()
  const heads=put(root,cast(block),Array(MOST).fill(hidden),{material:steel}),falls=put(root,cast(rope),Array(MOST*2).fill(hidden),{material:steel}),lines=Array.from({length:MOST},()=>null)
  root.name='tackle';for(const o of [heads,falls]){o.userData.still=false;o.frustumCulled=false}
  parent.add(root)
  let shown=true
  return {update(dt,loads){
    for(const {load,at} of loads){
      let i=lines.findIndex(l=>l?.load===load)
      if(i<0)i=lines.indexOf(null)
      if(i<0)continue
      lines[i]={load,at:at.clone(),pace:0}
    }
    const busy=lines.some(Boolean)
    if(!busy&&!shown)return
    shown=busy
    lines.forEach((l,i)=>{
      if(l&&!loads.some(o=>o.load===l.load)){l.pace+=26*dt;l.at.y+=l.pace*dt;if(l.at.y>ROOF-1)lines[i]=l=null}
      heads.setMatrixAt(i,l?m.compose(spot.copy(l.at).setY(l.at.y+ABOVE),still,one):hidden)
      for(const k of [0,1])falls.setMatrixAt(i*2+k,l&&l.at.y<ROOF-1.2?m.compose(spot.set(l.at.x+(k?.075:-.075),l.at.y+ABOVE+1.1,l.at.z),still,new Vector3(1,ROOF-l.at.y-ABOVE-1.1,1)):hidden)
    })
    heads.instanceMatrix.needsUpdate=falls.instanceMatrix.needsUpdate=true
  }}
}
