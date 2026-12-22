import {readdirSync, existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve, basename} from 'node:path'

const root=new URL('../',import.meta.url).pathname
const folder=dir=>existsSync(root+dir)?readdirSync(root+dir,{withFileTypes:true}).filter(e=>e.isDirectory()&&existsSync(root+dir+'/'+e.name+'/mech.js')).map(e=>e.name).sort():[]
export const mechIds=()=>folder('src/mechs')
export const fixtureIds=()=>folder('tools/fixtures')

export async function loadMech(id){
  const dir=['src/mechs/','tools/fixtures/'].map(d=>root+d+id).find(d=>existsSync(d+'/mech.js'))
  if(!dir)throw Error('No mech '+id+'. Known: '+mechIds().join(', '))
  const mech=(await import(pathToFileURL(resolve(dir,'mech.js')))).default
  if(mech.id!==basename(dir))throw Error('src/mechs/'+basename(dir)+'/mech.js has id '+mech.id)
  return mech
}
// `import {mechs} from 'mechs'` in browser code: every mech folder, Kestrel first.
export const mechsPlugin={name:'mechs',setup(build){
  build.onResolve({filter:/^mechs$/},()=>({path:'mechs',namespace:'mechs'}))
  build.onLoad({filter:/.*/,namespace:'mechs'},()=>{
    const ids=mechIds().sort((a,b)=>(b==='kestrel')-(a==='kestrel'))
    return {resolveDir:root,contents:ids.map((id,i)=>`import m${i} from './src/mechs/${id}/mech.js'`).join('\n')+`\nexport const mechs=[${ids.map((_,i)=>'m'+i)}]`}
  })
}}
// --mech=<id> from the command line, and the arguments that are left.
export function pick(argv=process.argv.slice(2)){
  const flag=argv.find(a=>a.startsWith('--mech='))
  return {id:flag?flag.slice(7):'kestrel',rest:argv.filter(a=>a!==flag)}
}
