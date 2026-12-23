import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {launch} from '../browser.mjs'

// node tools/scans/marks.mjs <folder with @fontsource packages>
// Draws the painted marks into checks/scans/marks-<0..3>.png and writes src/render/marks-sheet.js. Then run pack.py marks.
// The fonts are only needed here: npm i --prefix <folder> @fontsource/{big-shoulders-stencil,saira-stencil-one,barlow-condensed,share-tech-mono,permanent-marker}
const from=process.argv[2]+'/node_modules/@fontsource/',out=process.env.SCANS||'checks/scans'
const face=(name,file,weight)=>`@font-face{font-family:'${name}';font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(`${from}${file}-latin-${weight}-normal.woff2`).toString('base64')})}`
const css=[['Big Shoulders Stencil','big-shoulders-stencil/files/big-shoulders-stencil',800],['Big Shoulders Stencil','big-shoulders-stencil/files/big-shoulders-stencil',900],
  ...[500,600,700].map(w=>['Barlow Condensed','barlow-condensed/files/barlow-condensed',w]),['Share Tech Mono','share-tech-mono/files/share-tech-mono',400],
  ['Permanent Marker','permanent-marker/files/permanent-marker',400],['Saira Stencil One','saira-stencil-one/files/saira-stencil-one',400]].map(f=>face(...f)).join('\n')
mkdirSync(out,{recursive:true})
const browser=await launch()
try{
  const page=await browser.newPage();page.on('pageerror',e=>console.error(e))
  await page.setContent(`<style>${css}</style>`);await page.addScriptTag({content:readFileSync('tools/scans/marks.js','utf8')})
  const {where,sheets}=await page.evaluate(()=>window.draw())
  sheets.forEach((s,i)=>writeFileSync(`${out}/marks-${i}.png`,Buffer.from(s.split(',')[1],'base64')))
  writeFileSync('src/render/marks-sheet.js','// Written by tools/scans/marks.mjs. Where each painted mark lies on the MARKS layer: [channel, x, y, width, height]\n// in pixels of 1024, from the top left.\nexport const sheet={\n'+Object.entries(where).map(([n,v])=>`  '${n}':[${v.map(a=>+a.toFixed(2))}]`).join(',\n')+'\n}\n')
  console.log(Object.keys(where).length,'marks')
}finally{await browser.close()}
