import {chromium} from 'playwright'
import {existsSync,writeFileSync,readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const trial=process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'
const layers=['main-albedo','main-clay','main-base','main-ao','main-paint','main-roughness','main-normal','main-wire','main-pregrade','main-final','alt-final','seed','front-clay','side-clay','back-clay','left-clay','top-clay','bottom-clay','near-final','far-final']
const card=key=>'<figure><img src="'+key+'.png"><figcaption>'+key+'</figcaption></figure>'
const html='<!doctype html><meta charset="utf-8"><title>Kestrel 07 — Inspection</title><style>body{background:#14161a;color:#ccc;font:12px monospace;display:grid;grid-template-columns:repeat(5,1fr);gap:8px}figure{margin:0}img{width:100%;display:block}figcaption{padding:6px 1px}</style>'+layers.map(card).join('')
writeFileSync('checks/passes.html',html)
const browser=await chromium.launch({executablePath:existsSync(trial)?trial:undefined})
try{
 const p=await browser.newPage({viewport:{width:1200,height:600}})
 await p.goto(pathToFileURL(process.cwd()+'/checks/passes.html').href)
 await p.screenshot({path:'checks/passes.png',fullPage:true})
 const metrics=await p.evaluate(async frames=>{
   const c=document.createElement('canvas'),ctx=c.getContext('2d',{willReadFrequently:true})
   const load=async (key)=>{
     const img=new Image()
     img.src=frames[key];await img.decode()
     c.width=img.width;c.height=img.height
     ctx.drawImage(img,0,0)
     return ctx.getImageData(0,0,c.width,c.height).data
   }
   const diffs=[]
   let a=await load('pan0-final')
   for(let j=1;j<=5;j++){
     const b=await load('pan'+j+'-final')
     let error=0,high=0
     for(let i=0;i<a.length;i+=4){
       let delta=Math.abs(a[i]-b[i])*.2126+Math.abs(a[i+1]-b[i+1])*.7152+Math.abs(a[i+2]-b[i+2])*.0722
       error+=delta;high+=Number(delta>30)
     }
     diffs.push({meanAbsoluteChannelChange:+(error*4/a.length).toFixed(4),above30Percent:+(high*400/a.length).toFixed(4)})
     a=b
   }
   return {screenStep:.3,width:c.width,height:c.height,diffs}
 },Object.fromEntries(Array.from({length:6},(_,j)=>['pan'+j+'-final','data:image/png;base64,'+readFileSync('checks/pan'+j+'-final.png','base64')])))
 writeFileSync('checks/subpixel.json',JSON.stringify(metrics,null,2));console.log(metrics)
}finally{await browser.close()}
