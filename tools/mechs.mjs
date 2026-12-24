import {readdirSync, existsSync} from 'node:fs'
import {pathToFileURL, fileURLToPath} from 'node:url'
import {resolve, basename} from 'node:path'

const root=fileURLToPath(new URL('../',import.meta.url))
const folder=dir=>existsSync(root+dir)?readdirSync(root+dir,{withFileTypes:true}).filter(e=>e.isDirectory()&&existsSync(root+dir+'/'+e.name+'/mech.js')).map(e=>e.name).sort():[]
export const mechIds=()=>folder('src/mechs')

export async function loadMech(id){
  const dir=root+'src/mechs/'+id
  if(!existsSync(dir+'/mech.js'))throw Error('No mech '+id+'. Known: '+mechIds().join(', '))
  const mech=(await import(pathToFileURL(resolve(dir,'mech.js')))).default
  if(mech.id!==basename(dir))throw Error('src/mechs/'+basename(dir)+'/mech.js has id '+mech.id)
  return mech
}
// `import {mechs} from 'mechs'` in browser code: every mech folder, Kestrel first.
export const mechsPlugin={name:'mechs',setup(build){
  build.onResolve({filter:/^mechs$/},()=>({path:'mechs',namespace:'mechs'}))
  build.onLoad({filter:/.*/,namespace:'mechs'},()=>{
    const ids=mechIds().sort((a,b)=>(b==='kestrel')-(a==='kestrel'))
    if(!ids.length)throw Error('No mechs in '+root+'src/mechs')
    return {resolveDir:root,contents:ids.map((id,i)=>`import m${i} from './src/mechs/${id}/mech.js'`).join('\n')+`\nexport const mechs=[${ids.map((_,i)=>'m'+i)}]`}
  })
}}
// --mech=<id>, --gun=<id>, --wear=left:plasma,back:none and --prop=<name> from the command line, and the arguments that are left.
export function pick(argv=process.argv.slice(2)){
  const flag=name=>argv.find(a=>a.startsWith(name)),mech=flag('--mech='),gun=flag('--gun='),prop=flag('--prop='),wear=flag('--wear=')
  return {id:mech?mech.slice(7):'kestrel',gun:gun?.slice(6),prop:prop?.slice(7),wear:wear?.slice(7),rest:argv.filter(a=>![mech,gun,prop,wear].includes(a))}
}
