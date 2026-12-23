import {writeFileSync, mkdirSync, rmSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {launch, pageURL} from './browser.mjs'

// Films cover that breaks, in the real arena of the last `npm run page`. Pictures land in checks/play/.
//   node tools/cover-play.mjs tower wall     these plays. `list` prints them all
//   --frames=12     pictures in the strip      --size=960x540    --video    an mp4 as well, 30 pictures a second
//   --from=2 --to=4  only this part of it      --clear  without fire, smoke and dust
//   --at=1.2,2.5    big single pictures at these seconds instead, --size=1600x900
// shots: [seconds, weapon, from, to]. The gunner is fighter 0 or 1, by whose weapon it is.
const every=(from,to,gap,f)=>Array.from({length:Math.ceil((to-from)/gap)},(_,i)=>f(from+i*gap,i))
const PLAYS={
  // The big wall in the south: a rifle opens a hole, howitzers take the foot away and the top comes down.
  wall:{seconds:6,eye:[-17,7,-44],look:[1,4,-66],fov:46,shots:[...every(.3,2.2,.24,(t,i)=>[t,'rail',[-8,9,-20],[-4+(i%3)*1.6,3+(i%2)*1.6,-63.5]]),...every(2.4,4.4,.33,(t,i)=>[t,'howitzer',[6,9,-20],[3+(i%3)*2.4,1.2,-63.5]])]},
  tower:{seconds:7,eye:[-14,6,46],look:[10,7,68],fov:52,shots:every(.3,2.6,.3,(t,i)=>[t,'howitzer',[2,9,40],[11+(i%3)*2,1.4+(i%2)*1.2,66.5]])}
}
Object.assign(PLAYS,{
  // Marks on what never breaks, and on the floor.
  marks:{seconds:4,eye:[34,9,40],look:[50,6,56],fov:55,shots:[...every(.1,2,.2,(t,i)=>[t,i%3?'rail':'howitzer',[20,8,20],[46+(i%4)*2.5,3+(i*5)%9,50.6]]),...every(.2,2.2,.2,(t,i)=>[t,i%2?'howitzer':'rail',[30,20,30],[30+(i*7)%12,0,48+(i*5)%9]])]},
  edge:{seconds:4,eye:[96,7,30],look:[118,7,34],fov:55,shots:every(.1,3,.2,(t,i)=>[t,i%3===1?'howitzer':'rail',[60,8,20],[122,2+(i*7)%12,24+(i*5)%22]])},
  // The same close up: a floor that took four howitzers and a dozen rifle shots, and a plate of the wall.
  floor:{seconds:3,eye:[-7,6,-37],look:[4,0,-28],fov:50,shots:[...every(.1,.5,.1,(t,i)=>[t,'howitzer',[4,30,-50],[2+(i%2)*5,0,-31+i*2.4]]),...every(.5,1.7,.1,(t,i)=>[t,'rail',[4,30,-50],[(i*7)%11,0,-33+(i*5)%9]])]},
  plate:{seconds:3,eye:[108,6,30],look:[123,5,33],fov:48,shots:[...every(.1,1.4,.1,(t,i)=>[t,'rail',[60,8,20],[122,2+(i*3)%7,28+(i*5)%11]]),[1.5,'howitzer',[60,8,20],[122,5,34]]]},
  silo:{seconds:1,eye:[30,4,34],look:[50,13,56],fov:60,shots:[]},
  // Mechs that run into cover: a light one through a barrier, a heavy one into a wall.
  ram:{seconds:4,mechs:'stiletto,thunderhead',eye:[-22,5,-58],look:[-29,4,-44],fov:52,shots:[],stand:[[0,-29,-14,Math.PI],[1,60,60,0]],drive:[[.3,4,0,{forward:1,boost:true}]]},
  charge:{seconds:5,mechs:'thunderhead,stiletto',eye:[-13,5,-56],look:[2,5,-64],fov:55,shots:[],stand:[[0,3,-30,Math.PI],[1,60,60,0]],drive:[[.2,5,0,{forward:1,boost:true}]]},
  // The same wall from the other side: it bursts, and the mech comes through with the sun behind it.
  through:{seconds:6,mechs:'thunderhead,stiletto',eye:[7,2.6,-40],look:[0,6.5,-66],fov:50,shots:[],stand:[[0,1,-102,0],[1,-80,60,0]],drive:[[.2,6,0,{forward:1,boost:true}]]},
  // The next round: old cover goes down, new cover comes up.
  restage:{seconds:8,eye:[2,6,-28],look:[14,5,-60],fov:62,shots:[],stages:[[.3,1]]},
  above:{...PLAYS.wall,eye:[-6,26,-44],look:[2,0,-62]}
})
const args=process.argv.slice(2),flags=Object.fromEntries(args.filter(a=>a.startsWith('--')).map(a=>{const [k,v='1']=a.slice(2).split('=');return [k,v]}))
const names=args.filter(a=>!a.startsWith('--')),big=flags.at?.split(',').map(Number)
if(names[0]==='list'){console.log(Object.keys(PLAYS).join(' '));process.exit()}
const [width,height]=(flags.size||(big?'1600x900':'960x540')).split('x').map(Number),browser=await launch()
mkdirSync('checks/play',{recursive:true})
async function film(name){
  const play=PLAYS[name],page=await browser.newPage({viewport:{width,height}}),fps=30
  page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>m.type()==='error'&&console.error(m.text().slice(0,3000)))
  await page.goto(pageURL('?verify#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:180000})
  await page.click('[data-arena]:visible');await page.waitForFunction(()=>window.arena?.match,null,{timeout:180000});await page.waitForSelector('body.ready',{state:'attached',timeout:180000})
  await page.evaluate(async([play,mechs])=>{
    arena.suspend(true)
    await arena.start({entries:mechs.map(id=>({id,pilot:{skill:.1}})),seed:5});arena.suspend(true)
    await scansReady()
    const {battle}=arena.match,V=battle.fighters[0].drive.pos.constructor,shots=[...play.shots].sort((a,b)=>a[0]-b[0]),start=battle.time
    arena.match.clock=99
    // Only a play that moves mechs lets the fight begin.
    if(play.drive){arena.match.events=[];arena.match.fight()}
    const {pilots}=arena.match,now=()=>battle.time-start
    for(const [who,x,z,yaw] of play.stand||[]){battle.fighters[who].drive.reset({at:[x,z],yaw});pilots[who].step=()=>(play.drive||[]).find(([a,b,w])=>w===who&&now()>=a&&now()<b)?.[3]??{}}
    const stages=[...play.stages||[]]
    battle.systems.push({before(){
      if(stages.length&&now()>=stages[0][0])battle.restage(arena.match.ground.stages[stages.shift()[1]].solids)
      while(shots.length&&battle.time-start>=shots[0][0]){
        const [,weapon,from,to]=shots.shift(),f=battle.fighters.find(f=>Object.keys(f.mech.weapons).some(w=>w.includes(weapon))),spec=Object.values(f.mech.weapons).find(w=>w.id.includes(weapon))
        const a=new V(...from),step=new V(...to).sub(a).multiplyScalar(4),hit=battle.trace(a,step,.1,f)
        if(hit.t<=1)battle.land(f,spec,hit,a.clone().addScaledVector(step,hit.t),step.clone().normalize(),{shot:900+shots.length})
      }
    }})
    window.snap=(k)=>{
      const {camera}=arena.eye;camera.position.set(...play.eye);camera.fov=play.fov;camera.lookAt(...play.look);camera.updateProjectionMatrix();camera.updateMatrixWorld()
      document.body.classList.add('clean');if(play.clear)arena.place.root.parent.children[1].visible=false
      for(let i=0;i<k;i++)arena.paint(1)
      return document.querySelector('canvas').toDataURL('image/jpeg',.93)
    }
  },[{...play,clear:!!flags.clear},(flags.mechs||play.mechs||'thunderhead,longreach').split(',')])
  const run=(...a)=>execFileSync('ffmpeg',['-loglevel','error','-y',...a]),dir='checks/play/'+name,save=(file,data)=>writeFileSync(file,Buffer.from(data.split(',')[1],'base64'))
  if(big){
    let t=0
    for(const at of big){
      const steps=Math.round((at-t)*fps);t=at
      await page.evaluate(n=>{for(let i=0;i<n;i++)arena.advance(1/30)},steps)
      save(`${dir}-${at}.jpg`,await page.evaluate(()=>snap(14)));console.log(`${dir}-${at}.jpg`)
    }
  }else{
    const from=+(flags.from||0),length=+(flags.to||play.seconds)-from,count=flags.video?Math.round(length*fps):+(flags.frames||12),gap=length*fps/count
    await page.evaluate(n=>{for(let i=0;i<n;i++)arena.advance(1/30)},Math.round(from*fps))
    rmSync(dir,{recursive:true,force:true});mkdirSync(dir,{recursive:true})
    for(let i=0;i<count;i++)save(`${dir}/${String(i).padStart(4,'0')}.jpg`,await page.evaluate(([n,k])=>{for(let i=0;i<n;i++)arena.advance(1/30);return snap(k)},[Math.round(gap),flags.video?1:4]))
    run('-i',`${dir}/%04d.jpg`,'-vf',`select='not(mod(n\\,${Math.max(1,Math.floor(count/12))}))',scale=640:-1,tile=3x4`,'-frames:v','1','-q:v','3',dir+'.jpg');console.log(dir+'.jpg')
    if(flags.video){run('-framerate',''+fps,'-i',`${dir}/%04d.jpg`,'-c:v','libx264','-pix_fmt','yuv420p','-crf','19','-preset','fast','-movflags','+faststart',dir+'.mp4');console.log(dir+'.mp4')}
  }
  await page.close()
}
try{await Promise.all((names.length?names:Object.keys(PLAYS)).map(film))}finally{await browser.close()}
