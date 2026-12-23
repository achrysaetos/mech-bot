import { compile } from '../src/mech/build.js'
import { read } from '../src/armory/loadout.js'
import { loadMech, pick } from './mechs.mjs'
import { auditGeometry, auditSupport } from '../geometry-quality-kit/geometry-audit.js'
import { writeFileSync, mkdirSync } from 'node:fs'

const {id,wear}=pick(),named=!process.argv.includes('--merged')
const {root}=compile((await loadMech(id)).wear(read(wear)),{named})
root.updateMatrixWorld(true)
const report=auditGeometry(root,{top:10000,overlapArea:.0001,planeDistance:.00022,clashDepth:.14})
const file=(id==='kestrel'?'':id+'-')+(named?'named':'merged')
mkdirSync('checks',{recursive:true})
writeFileSync('checks/'+file+'.json',JSON.stringify(report,null,2))
const module=p=>p.split('/')[1]
const connections=Object.create(null)
for(const {a,b} of report.clash){
  const pair=[module(a),module(b)].sort()
  if(pair[0]===pair[1]) continue
  const edge=pair.join(' / ')
  connections[edge]=(connections[edge]||0)+1
}
writeFileSync('checks/'+file+'-connections.json',JSON.stringify(connections,null,2))
console.log(file,{triangles:report.triangles,truncated:report.truncated,coplanar:report.zfight.length,defects:report.defects.length,crossings:report.clash.length})
if(report.truncated||report.zfight.length||report.defects.length||report.noMaterial.length)process.exitCode=1
if(named&&!process.argv.includes('--fast')){
 const support=auditSupport(root,{groundHeight:()=>0,contactTol:.023,supportCellSize:.099,groundTol:.002})
 writeFileSync('checks/'+file.replace('named','support')+'.json',JSON.stringify(support,null,2))
 console.log(JSON.stringify(support).slice(0,400))
 if(support.summary.unsupported)process.exitCode=1
}
