// Draws a duel through every pass, as a graphics card would, and switches each of them off and on.
// The other tests draw the plain picture that a page without a graphics card gets.
import {launch, pageURL} from './browser.mjs'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await launch(),faults=[]
try{
  const page=await browser.newPage({viewport:{width:640,height:360}})
  page.on('pageerror',e=>faults.push(e.stack));page.on('console',m=>{if(m.type()==='error'||/INVALID|Shader Error/.test(m.text()))faults.push(m.text().slice(0,1200))})
  await page.goto(pageURL('?verify&full#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.evaluate(()=>scansReady());await page.click('[data-arena]:visible')
  await page.waitForFunction(()=>window.arena?.match,null,{timeout:120000});await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  const seen=await page.evaluate(async()=>{
    arena.suspend(true)
    const canvas=document.querySelector('canvas'),small=new OffscreenCanvas(64,36).getContext('2d',{willReadFrequently:true})
    const look=()=>{
      small.drawImage(canvas,0,0,64,36)
      const {data}=small.getImageData(0,0,64,36),n=data.length/4
      let sum=0,square=0,black=0
      for(let i=0;i<data.length;i+=4){const l=(data[i]*.21+data[i+1]*.72+data[i+2]*.07)/255;sum+=l;square+=l*l;black+=l<.004}
      return {mean:sum/n,spread:Math.sqrt(square/n-(sum/n)**2),black:black/n}
    }
    for(let i=0;i<360;i++)arena.advance(1/60)
    const draw=n=>{while(n--)arena.paint(1);return look()}
    const {quality}=pipeline,normal={...quality},out={whole:draw(8)}
    for(const [key,value] of Object.entries({taa:false,ao:false,reflections:false,shafts:false,motionBlur:false,scale:.5,shadeTaps:5,shadowSize:1024,bloomLevels:4})){
      quality[key]=value;out[key]=draw(3);quality[key]=normal[key]
    }
    out.again=draw(4)
    return out
  })
  // The garage moves the middle of the view aside, to make room for its text. A still picture has to stay sharp there.
  const sharp=await page.evaluate(()=>{
    const canvas=document.querySelector('canvas'),{camera}=arena.eye,{quality}=pipeline,{scale}=quality,flat=new OffscreenCanvas(640,360).getContext('2d',{willReadFrequently:true})
    const edges=()=>{
      flat.drawImage(canvas,0,0,640,360)
      const {data}=flat.getImageData(0,0,640,360)
      let sum=0
      for(let i=4;i<data.length;i+=4)sum+=Math.abs(data[i+1]-data[i-3])
      return sum/data.length*4
    }
    const look=blur=>{quality.motionBlur=blur;for(let i=0;i<6;i++)arena.paint(1);return edges()}
    quality.scale=1;camera.setViewOffset(640,360,-300,20,640,360)
    const out={still:look(false),moving:look(true)}
    camera.clearViewOffset();quality.scale=scale
    return out
  })
  console.log('view aside   edges',sharp.still.toFixed(2),'with motion blur',sharp.moving.toFixed(2))
  assert(sharp.moving>sharp.still*.93,'a still picture smears when the view is moved aside')
  for(const [name,{mean,spread,black}] of Object.entries(seen)){
    console.log(name.padEnd(12),'light',mean.toFixed(3),'contrast',spread.toFixed(3),'black',(black*100).toFixed(1)+'%')
    assert(mean>.05&&mean<.75&&spread>.04&&black<.35,name+' draws no proper picture')
    assert(Math.abs(mean-seen.whole.mean)<.12,name+' changes the light of the whole picture')
  }
  mkdirSync('checks',{recursive:true});await page.screenshot({path:'checks/frame.png'})
  // A Mac allows 16 pictures in one shader. This browser allows more, so it would not complain.
  const crowded=await page.evaluate(()=>{
    const gl=document.querySelector('canvas').getContext('webgl2')
    return pipeline.frame.r.info.programs.map(({name,program:p})=>{
      const names=[];for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i--;){const u=gl.getActiveUniform(p,i);if(/sampler/i.test(Object.keys(WebGL2RenderingContext).find(k=>WebGL2RenderingContext[k]===u.type&&/SAMPLER/.test(k))??''))names.push(u.name)}
      return names.length>16?name+': '+names.join(' '):''
    }).filter(Boolean)
  })
  assert.deepEqual(crowded,[],'too many pictures in one shader')
  assert.deepEqual(faults,[])
  console.log('Every pass draws, on its own and together')
}finally{await browser.close()}
