// node tools/faces.mjs [mortars flak ...]   Faulty pieces, and faces that lie on each other, in every item of the
// armory or in those named, each on its own. Two minutes for all. `npm run item -- <id> --slow` also looks at the mech
// that carries it, but stops at the first faulty piece.
import {compile} from '../src/mech/build.js'
import {ITEMS} from '../src/armory/index.js'
import {gunMech} from '../src/arsenal/view.js'
import {auditGeometry} from '../geometry-quality-kit/geometry-audit.js'

const only=process.argv.slice(2),name=path=>path.split('/').pop()
for(const id of only)if(!ITEMS[id])throw Error('No item '+id+'. There are '+Object.keys(ITEMS).join(', '))
for(const [id,item] of Object.entries(ITEMS)){
  if(!item.parts||only.length&&!only.includes(id))continue
  const mech=gunMech(item),faults=[]
  try{compile(mech,{named:true})}catch(e){faults.push(...e.message.split('\n').slice(1))}
  const {root}=compile(mech,{named:true,audit:false});root.updateMatrixWorld(true)
  const {zfight}=auditGeometry(root,{top:10000,overlapArea:.0001,planeDistance:.00022,clashDepth:.14})
  for(const {a,b,areaCm2,at} of zfight)faults.push(`${name(a)} lies on ${name(b)} at [${at}], ${areaCm2} cm²`)
  console.log((faults.length?'FAIL ':'ok   ')+id);for(const f of faults)console.log('     '+f)
  if(faults.length)process.exitCode=1
}
