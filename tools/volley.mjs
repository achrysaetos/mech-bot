// Pictures of a weapon in flight, on a fixed lane of the real arena, at the full quality of the page.
//   npm run page && node tools/volley.mjs "<mech> <weapon> <view> <seconds,seconds>" ["..."] [--range=50] [--size=1280x720] [--slow] [--out=checks/volley] [--lane=24] [--cost]
//        [--wear=shoulders:mortars,back:drones] what the mech carries, and [--aim=x,y,z] where it fires instead of at the rival. --plain draws the picture
//        that a machine without a graphics card gets, in a tenth of the time, to look at motion
//        [--foe=broadside] the rival, [--against=shoulders:rockets] what it carries, and [--reply=jump,primary] the buttons that
//        it holds down, from [--late=.4] seconds before the first shot
// view: side, chase, incoming, muzzle, gun, back, round, wake, or cam:x,y,z,tx,ty,tz,fov. The seconds count from the
// first shot. `hold` as a fifth word keeps the trigger down. `--slow` shows the slow motion of a knockout.
// A mech wears what stands behind its name: "thunderhead+right:cutter+left:plasma cutter side .5 hold".
// A gun in the left hand has the name of its weapon with an L behind it.
import {mkdirSync, writeFileSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'
import {read} from '../src/armory/loadout.js'

const words=process.argv.slice(2),jobs=words.filter(a=>!a.startsWith('--')),flags=Object.fromEntries(words.filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('=')))
const {out='checks/volley'}=flags,range=+(flags.range??50),Z=+(flags.lane??24),slow='slow' in flags?.25:1,[W,H]=(flags.size??'1280x720').split('x').map(Number),worn=read(flags.wear),point=flags.aim?.split(',').map(Number),reply=Object.fromEntries((flags.reply?.split(',')??[]).map(k=>[k,true]))
if(!jobs.length)throw Error('Say what to fire, for example "kestrel rack side .35,1"')

const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width:W,height:H}})
  page.on('pageerror',e=>{console.error(e.stack);process.exitCode=1})
  page.on('console',m=>{const text=m.text();if(['error','warning'].includes(m.type())&&!text.includes('GL Driver'))console.error(text.slice(0,2500))})
  // The page draws less on a software renderer. These pictures must show what a graphics card gets.
  if(!('plain' in flags))await page.addInitScript(()=>{
    for(const C of [WebGLRenderingContext,WebGL2RenderingContext]){
      const get=C.prototype.getParameter
      C.prototype.getParameter=function(p){return p===37446?'volley':get.call(this,p)}
    }
  })
  await page.goto(pageURL('?verify#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.click('[data-arena]:visible');await page.waitForFunction(()=>window.arena?.match,null,{timeout:120000});await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.evaluate(()=>{arena.suspend(true);arena.steady.hold('high')})
  mkdirSync(out,{recursive:true})
  for(const job of jobs){
    const [name,weapon,view='side',seconds='.05,.2,.6',hold]=job.split(' '),[mech,...wear]=name.split('+'),loadout=wear.length?Object.fromEntries(wear.map(w=>w.split(':'))):worn,foe=flags.foe??(mech==='kestrel'?'thunderhead':'kestrel')
    await page.evaluate(async({mech,foe,call,loadout,against})=>{await arena.start({entries:[{id:mech,call,loadout},{id:foe,loadout:against}],seed:5});arena.suspend(true)},{mech,foe,call:weapon,loadout,against:read(flags.against)})
    await page.evaluate(q=>{
      for(const id of ['arenaHud','arenaPad'])document.getElementById(id)?.style.setProperty('visibility','hidden')
      const {match}=arena,[me,foe]=match.battle.fighters;q.weapon=me.mech.hand?.takes[q.weapon]??q.weapon
      const spec=me.mech.weapons[q.weapon],stage=window.stage={fired:null}
      if(!spec)throw Error('no weapon '+q.weapon+': '+Object.keys(me.mech.weapons))
      me.drive.pos.set(-q.range/2,0,q.Z);me.drive.yaw=Math.PI/2
      foe.drive.pos.set(q.range/2,0,q.Z);foe.drive.yaw=-Math.PI/2
      let armed=false,taking=false,since=0
      match.pilots[1].step=()=>armed?{aim:me.centre.toArray(),target:0,...q.reply}:{}
      match.pilots[0].step=()=>{
        // Two weapons can share a trigger. Only the one in the picture may fire.
        for(const w of Object.values(me.weapons))if(w.id!==q.weapon)w.clock=9
        return {aim:q.point??foe.centre.toArray(),target:1,swap:taking,[spec.slot]:armed&&match.battle.time>since+q.late&&(q.hold||stage.fired===null)}
      }
      const step=match.step.bind(match)
      match.step=i=>{const events=step(i);for(const e of events)if(e.who===0&&['fire','beam'].includes(e.type)&&stage.fired===null)stage.fired=match.battle.time;return events}
      while(match.phase==='ready')arena.advance(1/30)
      // A gun of the crane is taken from a rack first.
      const {battle}=match
      if(me.mech.hand?.guns[q.weapon]&&me.hand.gun?.id!==q.weapon){
        battle.racks.push(battle.rack({gun:q.weapon,at:[-q.range/2+1.5,q.Z+4.5]}));taking=true
        for(let i=0;i<300&&me.hand.gun?.id!==q.weapon||me.swap;i++)arena.advance(1/30)
        if(me.hand.gun?.id!==q.weapon)throw Error('did not take the '+q.weapon)
        taking=false;battle.racks.splice(0)
      }
      for(let i=0;i<60;i++)arena.advance(1/30)
      armed=true;since=match.battle.time
      for(let i=0;i<400&&stage.fired===null;i++)arena.advance(1/240)
    },{weapon,range,Z,hold:!!hold,point,reply,late:+(flags.late??0)})
    for(const [i,t] of seconds.split(',').map(Number).entries()){
      const shot=await page.evaluate(q=>{
        const {match,eye}=arena,{stage}=window,c=eye.camera,{Z}=q,mid=[0,8,Z],a=q.range/2,want=stage.fired+q.t
        // Whole pictures at 60 a second, so that everything that depends on the frame looks as in the game.
        while(match.battle.time<want-1e-6)arena.advance(Math.min(1/60,Math.max(1/480,(want-match.battle.time)/q.slow)))
        const p=match.battle.shots.find(s=>s.who===0)?.at.toArray()
        // Beside the gun, on its own side of the body: from ahead of the elbow, and from behind it.
        const me=match.battle.fighters[0],side=me.weapons[q.weapon].spec.hand==='L'?-1:1,{x,y,z}=me.drive.muzzle(me.weapons[q.weapon].spec.mounts[0]).at,out=(ahead,up,wide)=>[x+ahead,y+up,z+side*wide]
        const views={
          gun:[out(.5,1.8,7.5),out(-3,-.1,0),44],back:[out(-10.5,3.2,5.5),out(-2.2,-.2,0),44],
          side:[[0,9,Z+Math.max(26,q.range*.55)],mid,46],
          chase:[[-a-14,11.5,Z+5.5],[a,6,Z],45],
          incoming:[[a-6,8,Z+7],[-a,9,Z],40],
          muzzle:[[-a+9,9,Z+13],[-a+6,8.4,Z],44],
          round:p&&[[p[0]+2.6,p[1]+.7,p[2]+4.6],[p[0]-1.6,p[1],p[2]],40],
          wake:p&&[[p[0]-26,p[1]+3,p[2]+13],[p[0]-6,p[1],p[2]],42]
        }
        const cam=q.view.startsWith('cam:')&&q.view.slice(4).split(',').map(Number),[from,to,fov]=cam?[cam.slice(0,3),cam.slice(3,6),cam[6]??45]:views[q.view]??views.side
        c.position.set(...from);c.up.set(0,1,0);c.fov=fov;c.lookAt(...to);c.layers.enable(1)
        let cost=''
        if(q.cost){
          // Milliseconds with and without what flies. Only the difference between two runs on one machine means something.
          const gl=document.querySelector('canvas').getContext('webgl2'),group=arena.place.root.parent.getObjectByName('flight'),time=on=>{group.visible=on;const t=performance.now();for(let i=0;i<3;i++)arena.paint();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));return (performance.now()-t)/3}
          time(true);const off=time(false),on=time(true);cost=` with ${on.toFixed(0)} without ${off.toFixed(0)} ms`
        }
        // The edges settle over a few pictures.
        for(let i=0;i<(q.plain?2:10);i++)arena.paint()
        return {cost,jpg:document.querySelector('canvas').toDataURL('image/jpeg',.93),time:match.battle.time-stage.fired,shots:match.battle.shots.length}
      },{t,view,range,Z,slow,weapon,cost:'cost' in flags,plain:'plain' in flags})
      const file=`${out}/${mech}-${weapon}-${view.split(':')[0]}${slow<1?'-slow':''}-${i}.jpg`
      writeFileSync(file,Buffer.from(shot.jpg.split(',')[1],'base64'))
      console.log(file,'t='+shot.time.toFixed(3),'shots='+shot.shots+shot.cost)
    }
  }
}finally{await browser.close()}
