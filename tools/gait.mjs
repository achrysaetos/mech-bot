import { Drive, TIMESTEP, DEMO, sequence } from '../src/drive.js'
import { readFileSync,writeFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

import assert from 'node:assert/strict'
const {scene}=await new GLTFLoader().parseAsync(new Uint8Array(readFileSync('Kestrel-07.glb')).buffer,'')
const drive=new Drive(scene)
const tests={
 demo:sequence,
 walk:t=>({forward:t<1.55?1:t<3?-1:0,steer:t>4&&t<6?1:0}),
 strafe:t=>({side:t<1.5?1:t<3?-1:0,steer:t>1&&t<4?-1:0}),
 burst:t=>({boost:t<1||t>2&&t<3,forward:t<1.1?1:t<3?-1:0,jump:t>1&&t<1.3}),
 orbit:t=>({forward:1,steer:1,side:1,jump:t>4&&t<4.2}),
 sprint:t=>({forward:1,boost:true}),
}
const results={}
for(const [name,sample] of Object.entries(tests)){
 drive.reset()
 const min={},max={}
 let err=0,extent=0,alt=0,last=[],slip=0
 for(let j=0;j<=120*DEMO;j++){
   if(j){drive.step(sample((j-1)/120));drive.pose()}
   scene.updateMatrixWorld(true)
   extent=Math.max(extent,drive.pos.length())
   alt=Math.max(alt,drive.altitude)
   for(const [i,l] of drive.legs.entries()){
     err=Math.max(err,l.error)
     const planted=drive.boost<.0001&&drive.altitude<.001&&l.sole.y<1e-7&&drive.fly<.0001
     let cur=l.ankle.clone().applyQuaternion(scene.quaternion).add(drive.pos).setY(0)
     if(planted&&last[i])slip=Math.max(slip,cur.distanceTo(last[i]))
     last[i]=planted?cur:null
   }
   if(j%4!==0)continue
   for(const part of scene.children[0].children){
     const code=part.name.slice(0,2)
     let ymin=100
     if(!['06','14','15','10','09','05'].includes(code)) continue
     for(const m of part.children){
       const p=m.geometry.attributes.position.array,e=m.matrixWorld.elements
       for(let i=0;i<p.length;i+=3)ymin=Math.min(ymin,e[1]*p[i]+e[5]*p[i+1]+e[9]*p[i+2]+e[13])
     }
     if(!(code in min)||min[code]>ymin)min[code]=+ymin.toFixed(5)
     max[code]=Math.max(max[code]??-Infinity,+ymin.toFixed(3))
   }
 }
 results[name]={steps:drive.steps,extent:+extent.toFixed(3),alt:+alt.toFixed(3),slip:+slip.toFixed(6),err:+err.toFixed(7),min,max,delta:drive.pos.toArray().map(x=>+x.toFixed(4)),rotation:+drive.yaw.toFixed(6)}
}
writeFileSync('checks/kinematics.json',JSON.stringify(results,null,2))
for(const [test,o] of Object.entries(results))console.log(test,o.steps,o.extent,o.slip,o.err,o.min['06'],o.min['14'],o.min['15'],o.delta)

for(const [name,o] of Object.entries(results)){
  assert.ok(o.err<.001 && o.slip<.001,name+' linkage or stance')
  assert.ok(Object.values(o.min).every(h=>h>=-.001),name+' ground contact')
  assert.ok(o.extent<=79.001,name+' perimeter')
}
assert.ok(results.demo.alt>2.8&&results.demo.steps>=8)
assert.ok(Math.hypot(...results.demo.delta)<.001)
