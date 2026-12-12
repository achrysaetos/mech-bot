import { compile } from '../src/model.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { writeFileSync,readFileSync,existsSync,mkdirSync } from 'node:fs'
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'

mkdirSync('checks',{recursive:true})
globalThis.FileReader=class{
  readAsArrayBuffer(blob){blob.arrayBuffer().then(r=>{this.result=r;this.onloadend()})}
}
if(!process.argv.includes('--view')){
  const {root,stats}=compile()
  console.log(stats)
  const data=await new GLTFExporter().parseAsync(root,{binary:true,trs:true})
  writeFileSync('Kestrel-07.glb',Buffer.from(data))
  writeFileSync('checks/mesh.json',JSON.stringify(stats,null,2))
}
if(existsSync('src/viewer.js')){
  const bundle=await build({entryPoints:['src/viewer.js'],write:false,minify:true,bundle:true,format:'iife',target:'es2022'})
  const model=gzipSync(readFileSync('Kestrel-07.glb'),{level:6}).toString('base64')
  const html=readFileSync('src/page.html','utf8').replace('/* HUD */',()=>readFileSync('src/hud.css','utf8')).replace('</head>',()=> '<!-- Three.js\n'+readFileSync('node_modules/three/LICENSE','utf8')+'\n-->\n</head>').replace('<!--DATA-->',()=>model)
    .replace('<!--CODE-->',()=>bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
  writeFileSync('index.html',html)
  mkdirSync('docs',{recursive:true})
  writeFileSync('docs/index.html',html)
  writeFileSync('docs/.nojekyll','')
  console.log('Viewer',Math.round(html.length/1024),'KiB')
}
