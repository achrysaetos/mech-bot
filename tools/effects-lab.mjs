// node tools/effects-lab.mjs blast,muzzle,wall,floor,hit,step,tower [--at=.02,.06,.15,.3,.6,1.2,2.2,4] [--w=640] [--h=420]
// The scene `gun` fires a real gun from its own barrels: --mech=broadside --gun=rotaryL.
// One effect at a time in the real arena, as a strip of moments in checks/effect-<name>.png.
import {mkdirSync, writeFileSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'

const flag=(name,or)=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1]??or
const names=(process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]:'blast,muzzle,wall,floor,hit,step,tower').split(',')
const at=flag('at','.02,.06,.15,.3,.6,1.2,2.2,4').split(',').map(Number),W=+flag('w',640),H=+flag('h',420)
const browser=await launch()
mkdirSync('checks',{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:W,height:H}})
  page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>['error','warning'].includes(m.type())&&console.error(m.text().slice(0,3000)))
  await page.goto(pageURL('?verify#arena'))
  await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.evaluate(async second=>{
    await scansReady();arena.suspend(true)
    await arena.start({seed:7,entries:['kestrel',second].map(id=>({id,pilot:{skill:.9}}))})
    arena.suspend(true)
    for(let i=0;i<60;i++)arena.advance(1/60)
    window.fx=arena.cast[0].body.fx
  },flag('mech','thunderhead'))
  for(const name of names){
    const url=await page.evaluate(({name,at,W,H,gun})=>{
      const {match,cast,eye}=arena,{fighters}=match.battle,[a,b]=fighters,{camera}=eye
      const canvas=document.querySelector('canvas'),cols=Math.min(4,at.length),sheet=Object.assign(document.createElement('canvas'),{width:W*cols,height:H*Math.ceil(at.length/cols)}),c=sheet.getContext('2d')
      const near=['muzzle','howitzer','autocannon','rockets','hit','light','step','land','vent'].includes(name)
      const mid=near?a.drive.pos:{x:0,z:-14},yaw=near?a.drive.yaw:Math.PI,f=[Math.sin(yaw),Math.cos(yaw)],s=[f[1],-f[0]]
      const spot=(x,y,z)=>[mid.x+s[0]*x+f[0]*z,y,mid.z+s[1]*x+f[1]*z]
      const look=(from,to,fov)=>{camera.position.set(...from);camera.lookAt(...to);camera.fov=fov;camera.updateMatrixWorld()}
      const big=b.mech.weapons,fire=(who,weapon,at,dir)=>fx.event({type:'fire',who,weapon,mount:Object.keys(fighters[who].mech.mounts)[0],shot:1,at,dir,time:match.battle.time+Math.random()},match)
      const scenes={
        gun(){
          const spec=b.mech.weapons[gun],mount=[spec.mount].flat()[0],{at,dir}=b.drive.muzzle(mount),d=b.mech.height
          camera.position.copy(at).addScaledVector(dir,d*.25);camera.position.x+=dir.z*d*.75;camera.position.z-=dir.x*d*.75
          camera.lookAt(at.clone().addScaledVector(dir,d*.2));camera.fov=42;camera.updateMatrixWorld()
          let wait=0,left=spec.burst||1
          tick=()=>{if(left>0&&(wait-=1/60)<=0){left--;wait+=spec.gap||1;const {at,dir}=b.drive.muzzle(mount);fx.event({type:'fire',who:1,weapon:gun,mount,shot:left,at:at.toArray(),dir:dir.toArray(),time:match.battle.time},match)}}
        },
        chips(){look(spot(0,1.1,3),spot(0,.5,6),40);fx.shards(0,...spot(-.8,1.4,6),0,.4,0,40,1.4,1.1,0,60);fx.shards(1,...spot(.9,1.4,6),0,.4,0,30,1.4,.9,0,60)},
        blast(){look(spot(-26,3,22),spot(0,6,22),46);fx.event({type:'impact',who:1,weapon:'howitzerR',shot:991,at:spot(6,.2,22),splash:7,struck:null,time:0},match)},
        muzzle(){look(spot(-15,7,6),spot(0,8.5,9),52);fire(0,'pike',spot(0,8.5,4),[f[0],0,f[1]])},
        howitzer(){look(spot(-20,5,10),spot(0,9,10),52);fire(1,'howitzerR',spot(0,9,4),[f[0],.06,f[1]])},
        autocannon(){look(spot(-13,6,8),spot(0,8,8),50);let i=0;tick=()=>{if(i++%6===0&&i<60)fire(1,'autocannon',spot(0,8,4),[f[0],0,f[1]])}},
        rockets(){look(spot(-20,5,2),spot(0,9,2),52);let i=0;tick=()=>{if(i++%5===0&&i<30)fire(0,'rack',spot(0,10,3),[f[0],.1,f[1]])}},
        wall(){look(spot(-12,3.5,12),spot(0,4,22),50);fx.event({type:'impact',who:0,weapon:'pike',shot:992,at:spot(0,4,22),normal:[-f[0]*.7-s[0]*.7,0,-f[1]*.7-s[1]*.7],splash:0,struck:null,time:0},match)},
        steel(){look(spot(-12,3.5,12),spot(0,4,22),50);fx.event({type:'impact',who:0,weapon:'pike',shot:992,at:spot(0,4,22),material:'steel',normal:[-f[0]*.7-s[0]*.7,0,-f[1]*.7-s[1]*.7],splash:0,struck:null,time:0},match)},
        floor(){look(spot(-12,3,14),spot(0,2,22),50);fx.event({type:'impact',who:0,weapon:'pike',shot:993,at:spot(0,.05,22),splash:0,struck:null,time:0},match)},
        hit(){look(spot(-9,8,9),spot(0,8.6,1),50);fx.event({type:'hit',who:0,by:1,weapon:'howitzerR',shot:994,at:spot(-1,9,1.7),damage:60,time:0},match)},
        light(){look(spot(-9,8,9),spot(0,8.6,1),50);fx.event({type:'hit',who:0,by:1,weapon:'autocannon',shot:995,at:spot(-1,9,1.7),damage:9,time:0},match)},
        step(){look(spot(-9,1.6,9),spot(0,3.5,1),55);fx.event({type:'step',who:1,at:spot(-2,0,2),time:0},match)},
        land(){look(spot(-16,2.6,14),spot(0,5,1),55);fx.event({type:'land',who:1,at:spot(0,0,0),time:0},match)},
        vent(){look(spot(-13,8,-14),spot(0,8,0),50);fx.event({type:'vent',who:0,open:true,time:0},match)},
        crumble(){look(spot(-12,3.5,12),spot(0,4,22),50);fx.event({type:'crumble',who:0,count:3,size:2,material:'concrete',at:spot(0,4,22),dir:[-f[0],0,-f[1]],time:0},match)},
        tower(){look(spot(-44,4,10),spot(0,8,30),58);fx.event({type:'crash',tower:true,count:20,size:5,at:spot(6,1,42),to:[spot(-6,0,28)[0],spot(-6,0,28)[2]],time:0},match)},
        burn(){look(spot(-12,3,14),spot(0,4,22),50);const v=camera.position.clone().set(...spot(0,1,22));tick=()=>{if(Math.random()<.4)fx.burst('flame',v,{size:1.6});if(Math.random()<.08)fx.burst('smoke',v,{size:1.6});if(Math.random()<.1)fx.burst('ember',v,{size:.6})}}
      }
      let tick=()=>{}
      fx.update(9,match);for(let i=0;i<20;i++)fx.update(1,match)
      scenes[name]()
      const from=camera.position.clone(),turn=camera.quaternion.clone()
      let now=0
      at.forEach((t,i)=>{
        while(now<t-1e-6){const d=Math.min(1/60,t-now);tick();arena.advance(d);now+=d}
        camera.position.copy(from);camera.quaternion.copy(turn)
        for(let k=0;k<4;k++)arena.paint()
        c.drawImage(canvas,i%cols*W,Math.floor(i/cols)*H,W,H)
      })
      return sheet.toDataURL('image/png')
    },{gun:flag('gun','autocannon'),name,at,W,H})
    writeFileSync(`checks/effect-${name}.png`,Buffer.from(url.split(',')[1],'base64'));console.log(name)
  }
}finally{await browser.close()}
