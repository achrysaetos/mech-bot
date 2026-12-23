import { readFileSync,writeFileSync } from 'node:fs'
import { AnimationClip, AnimationMixer, VectorKeyframeTrack, QuaternionKeyframeTrack, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { Drive, TIMESTEP } from '../src/mech/drive.js'
import { sequence, DEMO } from '../src/mech/demo.js'
import { MechView } from '../src/mech/view.js'
import mech from '../src/mechs/kestrel/mech.js'
import assert from 'node:assert/strict'

globalThis.FileReader=class{
  readAsArrayBuffer(blob){blob.arrayBuffer().then(r=>{this.result=r;this.onloadend()})}
}
const load=async name=>(new GLTFLoader()).parseAsync(new Uint8Array(readFileSync(name)).buffer,'')
const root=(await load('Kestrel-07.glb')).scene
root.name='Kestrel_Travel'
const controller=new Drive(mech)
const nodes=[root,...root.children[0].children]
// The file's own nodes stand in for the parts of a view, so that apply() poses them.
const names=Object.keys(mech.parts),puppet={mech,names,loose:new Set(),root,nodes:names.map(n=>root.getObjectByName(n.replace('.','_')))}
const keys=nodes.map(node=>({node,positions:[],rotations:[]}))
const count=DEMO/TIMESTEP,times=[],points=[]
function advance(i){
  controller.step(sequence(i*TIMESTEP))
}
for(let i=0;i<count;i++)advance(i)
for(let i=0;i<=count;i++){
  if(i>0)advance(i-1)
  if(i%2!==0)continue
  controller.pose();MechView.prototype.apply.call(puppet,controller)
  root.updateMatrixWorld(true)
  times.push(i*TIMESTEP)
  points.push(nodes.map(n=>n.localToWorld(new Vector3(1,3.87,.207))))
  for(const {node,positions,rotations} of keys){
    positions.push(...node.position.toArray())
    rotations.push(...node.quaternion.toArray())
  }
}
const tracks=[]
for(const {node,positions,rotations} of keys){
  tracks.push(new VectorKeyframeTrack(node.name+'.position',times,positions))
  tracks.push(new QuaternionKeyframeTrack(node.name+'.quaternion',times,rotations))
  node.position.set(0,0,0);node.quaternion.identity()
}
const animation=new AnimationClip('Flight_deck',DEMO,tracks)
assert.ok(animation.validate())
const bytes=await new GLTFExporter().parseAsync(root,{binary:true,trs:true,animations:[animation]})
const file='Kestrel-07-Motion.glb'
writeFileSync(file,Buffer.from(bytes))
const playback=await load(file)
assert.equal(playback.animations.length,1)
assert.equal(playback.animations[0].duration,DEMO)
const player=new AnimationMixer(playback.scene)
player.clipAction(playback.animations[0]).play()
let error=0
const targets=nodes.map(node=>playback.scene.getObjectByName(node.name))
for(let i=0;i<times.length;i++){
  player.setTime(times[i]);playback.scene.updateMatrixWorld(true)
  for(let k=0;k<targets.length;k++){
    const p=targets[k].localToWorld(new Vector3(1,3.87,.207))
    error=Math.max(error,points[i][k].distanceTo(p))
  }
}
console.log({tracks:tracks.length,duration:DEMO,samples:times.length,worstPositionErrorMeters:error})
assert.ok(error<.001)
