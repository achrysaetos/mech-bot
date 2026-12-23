// The ways round the cover, against a slow search that looks at every corner.
import assert from 'node:assert/strict'
import {grounds} from '../src/arena/grounds.js'
import {solid} from '../src/combat/shapes.js'
import {pathsIn} from '../src/arena/paths.js'

let seed=1,ways=0,shut=0
const random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
const {hypot,sin,cos,sqrt,PI}=Math,apart=(p,q)=>hypot(p.x-q.x,p.z-q.z)
for(const {radius,solids} of grounds[0].stages)for(const wide of [3,5]){
  const paths=pathsIn({solids:solids.map(solid),terrain:0,time:0,arena:{radius}},wide),{nodes}=paths
  const straight=(p,q)=>paths.open(p,q)?apart(p,q):Infinity,lanes=nodes.map(p=>nodes.map(q=>straight(p,q)))
  const place=()=>{const turn=random()*PI*2,r=sqrt(random())*(radius-wide);return {x:sin(turn)*r,z:cos(turn)*r}}
  for(let i=0;i<60;i++){
    const a=place(),b=place(),{at,length}=paths.next(a,b),long=nodes.map(p=>straight(p,b))
    for(let better=true;better;){
      better=false
      nodes.forEach((_,k)=>lanes[k].forEach((d,j)=>{if(d+long[j]<long[k]-1e-9){long[k]=d+long[j];better=true}}))
    }
    const least=Math.min(straight(a,b),...nodes.map((p,k)=>straight(a,p)+long[k]))
    assert.ok(length===least||Math.abs(length-least)<1e-6,`the way is ${length} m, the shortest ${least} m`)
    if(length===Infinity){assert.equal(at,b);shut++;continue}
    assert.ok(paths.open(a,at),'the next corner is not in the open')
    if(at!==b)ways++
  }
}
assert.ok(ways>150,'most ways lead round something: '+ways)
console.log(`Ways round the cover: ${ways} round a corner are the shortest, ${shut} are shut`)
