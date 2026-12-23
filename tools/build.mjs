import {writeFileSync, readFileSync, readdirSync, existsSync, mkdirSync} from 'node:fs'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {resolve} from 'node:path'
import {build} from 'esbuild'
import {compile} from '../src/mech/build.js'
import {loadMech, mechIds, mechsPlugin, pick} from './mechs.mjs'

// node tools/build.mjs            the page, and Kestrel-07.glb
// node tools/build.mjs --view     the page only
// node tools/build.mjs --page     index.html only, which Git ignores: for looking at your work
// node tools/build.mjs --mech=id  one mech as checks/<id>.glb
const {id,rest}=pick(),only=process.argv.some(a=>a.startsWith('--mech='))
mkdirSync('checks',{recursive:true})
globalThis.FileReader=class{
  readAsArrayBuffer(blob){blob.arrayBuffer().then(r=>{this.result=r;this.onloadend()})}
}
const trial=rest.includes('--page')
if(only||!trial&&!rest.includes('--view')){
  const {root,stats}=compile(await loadMech(id))
  console.log(stats)
  // three.js drops dots from the node names of a file it loads.
  root.traverse(o=>{o.name=o.name.replace('.','_')})
  const data=await new GLTFExporter().parseAsync(root,{binary:true,trs:true})
  writeFileSync(only?'checks/'+id+'.glb':'Kestrel-07.glb',Buffer.from(data))
  writeFileSync('checks/mesh.json',JSON.stringify(stats,null,2))
}
if(!only){
  // A blueprint that is refused would stop the page for every mech.
  await Promise.all(mechIds().map(loadMech))
  // The arena is optional. Without src/arena/arena.js the page has no Arena button.
  const arena={name:'arena',setup(b){
    b.onResolve({filter:/^arena$/},()=>existsSync('src/arena/arena.js')?{path:process.cwd()+'/src/arena/arena.js'}:{path:'none',namespace:'arena'})
    b.onLoad({filter:/.*/,namespace:'arena'},()=>({contents:'export const createArena=null'}))
  }}
  // `import code from 'worker:./file.js'` gives a whole worker as text, so that the page stays one file.
  const worker={name:'worker',setup(b){
    b.onResolve({filter:/^worker:/},({path,resolveDir})=>({path:resolve(resolveDir,path.slice(7)),namespace:'worker'}))
    b.onLoad({filter:/.*/,namespace:'worker'},async({path})=>{
      const {outputFiles,metafile}=await build({entryPoints:[path],write:false,minify:true,bundle:true,format:'iife',target:'es2022',metafile:true})
      return {contents:outputFiles[0].text,loader:'text',watchFiles:Object.keys(metafile.inputs).map(f=>resolve(f))}
    })
  }}
  // `import {clips} from 'clips'`: every recording of src/sound/clips by name, as base64.
  const clips={name:'clips',setup(b){
    const dir='src/sound/clips/'
    b.onResolve({filter:/^clips$/},()=>({path:'clips',namespace:'clips'}))
    b.onLoad({filter:/.*/,namespace:'clips'},()=>({contents:'export const clips='+JSON.stringify(Object.fromEntries(readdirSync(dir).filter(f=>f.endsWith('.mp3')).map(f=>[f.slice(0,-4),readFileSync(dir+f,'base64')])))}))
  }}
  const bundle=await build({entryPoints:['src/viewer.js'],write:false,minify:true,bundle:true,format:'iife',target:'es2022',loader:{'.avif':'binary','.woff2':'dataurl'},plugins:[mechsPlugin,arena,worker,clips]})
  const html=readFileSync('src/page.html','utf8').replace('/* HUD */',()=>readFileSync('src/hud.css','utf8')).replace('</head>',()=> '<!-- Three.js\n'+readFileSync('node_modules/three/LICENSE','utf8')+'\n\nBarlow Condensed\n'+readFileSync('src/ui/barlow-condensed-LICENSE.txt','utf8').replaceAll('--','==')+'\n-->\n</head>')
    .replace('<!--CODE-->',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
  writeFileSync('index.html',html)
  if(!trial){
    mkdirSync('docs',{recursive:true})
    writeFileSync('docs/index.html',html)
    writeFileSync('docs/.nojekyll','')
  }
  console.log('Page',Math.round(html.length/1024),'KiB')
}
