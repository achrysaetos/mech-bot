// node tools/scans/marks-test.mjs [id ...]   Pressing marks into the armour may not change its shape.
import assert from 'node:assert/strict'
import {compact,compile} from '../../src/mech/build.js'
import {sheet} from '../../src/render/marks-sheet.js'
import {crane} from '../../src/arsenal/index.js'
import {loadMech, mechIds} from '../mechs.mjs'

const ids=process.argv.slice(2)
for(const id of ids.length?ids:mechIds()){
  const mech=await loadMech(id),plain=compact({...mech,marks:false}),painted=compact(mech)
  const measure=({geometry:g})=>{
    const p=g.attributes.position.array,t=g.index.array;let area=0,volume=0
    for(let k=0;k<t.length;k+=3){
      const [a,b,c]=[0,1,2].map(j=>[0,1,2].map(i=>p[t[k+j]*3+i])),u=b.map((x,i)=>x-a[i]),v=c.map((x,i)=>x-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
      area+=Math.hypot(...n)/2;volume+=(n[0]*a[0]+n[1]*a[1]+n[2]*a[2])/6
    }
    return {area,volume}
  }
  const was=measure(plain),is=measure(painted)
  assert(Math.abs(was.area-is.area)<1e-5*was.area&&Math.abs(was.volume-is.volume)<1e-5*was.volume,id+' changes its shape under the marks')
  assert(painted.stats.triangles<plain.stats.triangles*1.02,id+' gets too many triangles from its marks')
  // With another gun in its hand the rest of it looks the same.
  const other=mech.refit?mech.refit([],{instead:crane.craneBreach}):mech
  const body=({marks})=>marks.filter(({piece:{part}})=>![mech,other].some(m=>m.hand?.guns[part.split(':')[0]])).map(m=>[m.piece.part,m.name,m.x.toFixed(3),m.y.toFixed(3)].join(' '))
  assert.deepEqual(body(compact(other)),body(painted),id+' gets other marks with another gun')
  assert(painted.marks.length>=20&&painted.marks.every(m=>sheet[m.name]),id+' has too few marks')
  // Pieces still say which triangles are theirs, for damage that tears them off.
  let next=0;for(const {indices:[from,count]} of painted.pieces){assert.equal(from,next);next+=count}
  assert.equal(next,painted.geometry.index.count)
  // The full model has bevels, so its plates differ a little. The emblem sits in the same place on both.
  const emblem=marks=>{const m=marks.find(m=>m.name==='emblem-'+id);assert(m,id+' has no room for its emblem');return [m.piece.part,...[0,1,2].map(i=>m.f.u[i]*m.x+m.f.v[i]*m.y+m.f.n[i]*m.f.d)]}
  const [part,...at]=emblem(painted.marks),[same,...there]=emblem(compile(mech,{audit:false,worn:true}).marks)
  if(part!==same||Math.hypot(...at.map((x,i)=>x-there[i]))>.05)console.log(`note ${id} wears its emblem on ${part} in a fight and on ${same} elsewhere: give it a new spot in EMBLEM.on, src/mech/marks.js`)
  console.log(`ok   ${id} carries ${painted.marks.length} marks for ${painted.stats.triangles-plain.stats.triangles} more triangles`)
}
