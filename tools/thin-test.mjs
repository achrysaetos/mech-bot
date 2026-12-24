// The thinner bodies of the mechs, without a browser: that they look like the full ones, and what is drawn of a mech
// that is hurt.
import assert from 'node:assert/strict'
import {Matrix4, PerspectiveCamera, Vector3} from 'three'
import {compact} from '../src/mech/build.js'
import {FAR} from '../src/mech/worn.js'
import {STEPS} from '../src/speed/carve.js'
import {thinner} from '../src/speed/thin.js'

const ids=process.argv.slice(2).length?process.argv.slice(2):['kestrel','thunderhead'],thin=thinner()
await thin.ready
for(const id of ids){
  const {default:mech}=await import(`../src/mechs/${id}/mech.js`),base=compact(mech,'fight'),{geometry,pieces}=base
  const before={index:geometry.index.array.slice(),position:geometry.attributes.position.array.slice(),normal:geometry.attributes.normal.array.slice()},count=before.position.length/3
  const model={geometry},view={model,mech,base,detail:'fight',root:{matrixWorld:new Matrix4()},loose:new Set(),hidden:new Set(),flying:[]}
  let skin=null
  thin.prepare(view);thin.reset([{view,skin:()=>skin}])
  const {position:{array:P},normal:{array:N},rim:{array:R},mark:{array:M}}=geometry.attributes
  assert.deepEqual([geometry.index.array,P.slice(0,count*3),N.slice(0,count*3)],[before.index,before.position,before.normal],id+': the full body stays as it was')

  // What is drawn from so far away that an error of `error` metres is a little wider than a pixel.
  const camera=new PerspectiveCamera(40,2,.1,9999),rows=1000
  camera.updateProjectionMatrix()
  const drawn=error=>{
    camera.position.set(0,mech.height/2,mech.height/2+error*1.1*camera.projectionMatrix.elements[5]*rows/2);camera.updateMatrixWorld()
    return thin.during(camera,rows,()=>{const {index,drawRange:{start,count}}=model.geometry;return index.array.slice(start,Math.min(index.count,start+count))})
  }
  assert.equal(drawn(STEPS[0].error*.85).length,before.index.length,id+': the full body is drawn while it is near')
  const painted=list=>{let n=0;for(let i=0;i<list.length;i+=3)if(M[list[i]*4+2]&&M[list[i+1]*4+2]&&M[list[i+2]*4+2])n++;return n}
  const at=i=>[P[i*3],P[i*3+1],P[i*3+2]],less=(a,b)=>a.map((n,k)=>n-b[k]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const owner=new Int32Array(P.length/3).fill(-1)
  pieces.forEach(({vertices:[from,n]},p)=>owner.fill(p,from,from+n))
  STEPS.forEach(({error},level)=>{
    const list=drawn(error),share=list.length/before.index.length,name=id+' at '+error+' m'
    assert.ok(share<[.7,.6,.45][level],name+': far fewer triangles: '+share)
    assert.equal(painted(list),painted(before.index),name+': every painted sign is there')
    let dark=0,torn=0
    for(let i=0;i<list.length;i+=3){
      const t=[list[i],list[i+1],list[i+2]],[a,b,c]=t.map(at),n=cross(less(b,a),less(c,a)),size=Math.hypot(...n)
      if(size<1e-7)continue
      if(t.some(v=>!(dot(n,[N[v*3],N[v*3+1],N[v*3+2]])/size/127>.5)))dark++
      // A distance to an edge can't change faster than the place that it is measured from.
      for(let e=0;e<4;e++)for(const [u,v] of [[0,1],[1,2],[2,0]]){
        const x=R[t[u]*4+e],y=R[t[v]*4+e]
        if(x<65535&&y<65535&&Math.abs(x-y)*FAR/65535>Math.hypot(...less(at(t[u]),at(t[v])))+.002)torn++
      }
    }
    assert.equal(dark,0,name+': every side is lit from where it faces')
    assert.equal(torn,0,name+': worn paint keeps to the edges')
    console.log(name+':',Math.round(share*100)+'% of the triangles')
  })

  // A part that flies on its own may be next to the camera while its mech is far away.
  view.flying=['drone'];view.centres={drone:new Vector3(0,mech.height/2,mech.height/2+STEPS[0].error*1.1*camera.projectionMatrix.elements[5]*rows/2-2)};view.node=()=>view.root
  assert.equal(drawn(STEPS[0].error).length,before.index.length,id+': whatever flies close by is drawn in full')
  view.flying=[]
  // A dented piece is drawn from its own triangles, one that is gone not at all, and all others stay thin.
  const [dented,lost]=pieces.map((p,i)=>i).filter(i=>pieces[i].indices[1]>300)
  skin={index:before.index,geometry:{index:{version:1}},owned:pieces.map(({indices},i)=>({indices:[indices],changed:i===dented||i===lost,gone:i===lost}))}
  const whole=i=>before.index.slice(pieces[i].indices[0],pieces[i].indices[0]+pieces[i].indices[1]),of=(list,i)=>list.filter(v=>v>=pieces[i].vertices[0]&&v<pieces[i].vertices[0]+pieces[i].vertices[1])
  const hurt=drawn(STEPS[0].error)
  assert.deepEqual(of(hurt,dented),whole(dented),id+': a dent shows');assert.equal(of(hurt,lost).length,0,id+': what broke off is gone')
  assert.ok(hurt.length<before.index.length*.72,id+': the rest stays thin')
  assert.equal(model.geometry,geometry,id+': the full body is back after each picture')
  // A torn cable hangs from it. Its corners lie past those of the mech.
  const cable=[0,1,2,0,2,3].map(i=>i+count)
  skin={...skin,index:new Uint32Array([...before.index,...cable]),geometry:{index:{version:2}},grafts:new Set([{indices:[[before.index.length,cable.length]]}])}
  assert.deepEqual([...drawn(STEPS[0].error).slice(-cable.length)],cable,id+': a torn cable shows from far away too')
  // An arm lies on the floor next to the camera, and the mech stands far away.
  const arm=Object.keys(mech.parts)[0],far=mech.height+STEPS[1].error*1.1*camera.projectionMatrix.elements[5]*rows/2
  skin=null;Object.assign(view,{centres:{[arm]:new Vector3(0,mech.height/2,far)},node:()=>view.root})
  assert.ok(drawn(STEPS[1].error).length<before.index.length)
  view.loose.add(arm);assert.equal(drawn(STEPS[1].error).length,before.index.length,id+': an arm that lies close is drawn in full')
}
