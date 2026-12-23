// The camera of the arena: it stays low, keeps the fight in the picture, hands over to a guest and takes
// over again, and feels a blast when the sound of it arrives.
import {launch, pageURL} from './browser.mjs'
import {Tremor} from '../src/arena/tremor.js'

let bad=0
const check=(name,ok,seen)=>{console.log(ok?'ok  ':'BAD ',name,ok?'':JSON.stringify(seen));if(!ok)bad++}

const felt=(d,how)=>{
  const t=new Tremor(),eye={x:0,y:2,z:0}
  t.strike(eye,[d,2,0],how)
  let first=null,most=0
  for(let i=0;i<240;i++){const {x,y,z}=t.step(1/60,0),far=Math.hypot(x,y,z);most=Math.max(most,far);if(first===null&&far>1e-4)first=i/60}
  return {first,most,end:Math.hypot(...t.at)}
}
const near=felt(17,{knock:.3,reach:30}),far=felt(102,{knock:.3,reach:90}),floor=felt(17,{knock:.3,reach:30,floor:true})
check('a blast 102 m away is felt .3 s later',Math.abs(far.first-.3)<.03&&near.first<.08&&floor.first===0,{near,far,floor})
check('it throws the camera less than half a metre and lets it come to rest',near.most>.1&&near.most<.5&&near.end<.01,near)

const browser=await launch()
try{
  const page=await browser.newPage({viewport:{width:640,height:360}})
  page.on('pageerror',e=>{console.error(e.stack);bad++})
  await page.goto(pageURL('?verify#arena'))
  await page.waitForFunction(()=>window.arena?.match,null,{timeout:120000})
  await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  const seen=await page.evaluate(async()=>{
    const {arena}=window,{eye}=arena,{camera}=eye,high=[],shown=[],kinds={},run=s=>{for(let i=0;i<s*30;i++)arena.advance(1/30)}
    arena.suspend(true)
    for(const seed of [3,4]){
      await arena.start({seed,entries:['kestrel','thunderhead'].map(id=>({id,pilot:{skill:.9}}))})
      arena.suspend(true);run(4)
      for(let i=0;i<50;i++){
        run(1);camera.updateMatrixWorld();camera.updateProjectionMatrix()
        if(arena.match.phase!=='fight')break
        high.push(camera.position.y);kinds[eye.kind]=(kinds[eye.kind]||0)+1
        shown.push(arena.match.battle.fighters.some(f=>{const p=f.centre.clone().project(camera);return p.z<1&&Math.abs(p.x)<1&&Math.abs(p.y)<1}))
      }
    }
    high.sort((a,b)=>a-b)
    let ask={at:[10,5,60],to:[0,5,0],fov:30,pace:.4,roll:4,cut:true,focus:[0,0,0],span:40}
    eye.guest(()=>ask);arena.advance(1/60)
    const {x,y,z}=camera.position,visit={at:Math.hypot(x-10,y-5,z-60),fov:camera.fov,pace:eye.pace,cut:eye.cut,kind:eye.kind,span:eye.span,roll:camera.rotation.z}
    ask=null;arena.advance(1/60)
    const after={kind:eye.kind,cut:eye.cut}

    // A mech falls while a guest has the camera.
    ask={at:[10,5,60],to:[0,5,0]};arena.advance(1/60)
    eye.event({type:'down',who:1,by:0,at:[0,2,0]});ask=null;arena.advance(1/60)

    const duel=async(...pilots)=>{await arena.start({seed:3,entries:['kestrel','thunderhead'].map((id,i)=>({id,pilot:pilots[i]}))});arena.suspend(true)}
    // A drag in the countdown.
    const canvas=document.querySelector('canvas'),hand=(type,x)=>canvas.dispatchEvent(new PointerEvent(type,{pointerId:7,clientX:x,clientY:200})),drag=[]
    canvas.setPointerCapture=()=>{}
    await duel({skill:.9},{skill:.9});eye.enable(true);arena.advance(1/60);hand('pointerdown',200)
    for(let i=0;i<10;i++){hand('pointermove',220+i*4);arena.advance(1/60);if(eye.kind==='free')drag.push(eye.cut)}
    hand('pointerup',260)
    // A name to follow, for those who watch.
    run(4);eye.follow(1);run(1)
    const chosen=[eye.followed,eye.watch]
    // The same name for a pilot, who then wins with the last blow.
    await duel('player',{skill:.1});run(5);eye.follow(1);arena.advance(1/60)
    // Up to the high view in one move.
    const {frame,sight}=arena.hands,{height}=arena.match.battle.fighters[0].mech
    arena.hands.frame=(ratio,wide)=>sight.rig={view:'high',reach:height*2.5+wide*2,aside:0,rise:height*.86,over:height*.9,fov:42,tilt:-.52,wall:28}
    const way=[camera.position.y];let rush=0
    for(let i=0;i<60;i++){sight.pitch=-.52;arena.advance(1/60);const {y}=camera.position;rush=Math.max(rush,Math.abs(y-way.at(-1)));way.push(y)}
    const lift={rush,from:way[0],to:way.at(-1),early:way[6]};arena.hands.frame=frame;run(1)
    const pilot=[eye.kind,eye.watch],{battle}=arena.match,[me,foe]=battle.fighters
    // The rival stands in the clear, away from the shoulder of the own mech.
    const {eye:lens}=arena.hands.sight,yaw=arena.hands.sight.yaw-.1
    me.drive.pos.set(-14,0,-32);run(.1);foe.station({at:[lens.x+Math.sin(yaw)*44,lens.z+Math.cos(yaw)*44],yaw:yaw+Math.PI});run(.3)
    const step=battle.step,point=foe.centre.clone(),dir=point.clone().sub(me.centre).normalize()
    battle.step=function(...a){
      step.apply(this,a);this.step=step
      this.damage(me,foe,Object.values(foe.zones).find(z=>z.vital).name,1e5,'test',point,dir)
      return this.events
    }
    const from=camera.position.clone()
    let leap=0,first=null
    for(let i=0;i<30;i++){arena.advance(1/60);if(eye.kind==='down')first??=eye.cut;if(!eye.cut)leap=Math.max(leap,camera.position.distanceTo(from));from.copy(camera.position)}
    return {lift,height,drag,chosen,pilot,leap,first,last:eye.kind,count:high.length,middle:high[high.length>>1],top:high.at(-1),shown:shown.filter(Boolean).length/shown.length,kinds,visit,after}
  })
  console.log(JSON.stringify(seen.kinds))
  check('half the time the camera is no higher than a mech',seen.count>40&&seen.middle<13,seen)
  check('a fighter is in the picture nearly always',seen.shown>.95,seen.shown)
  const {visit:v,after}=seen
  check('a guest gets the camera',v.at<.6&&Math.abs(v.fov-30)<.01&&v.pace===.4&&v.cut&&v.kind==='guest'&&v.span===40&&v.roll>.03,v)
  check('and gives it back with a cut',after.kind!=='guest'&&after.cut,after)
  check('a drag in the countdown takes the camera and keeps it',seen.drag.length>8&&!seen.drag.some(Boolean),seen.drag)
  check('a name can be followed',seen.chosen.every(id=>id===1),seen.chosen)
  check('but a pilot keeps the view of the own mech',seen.pilot[0]==='chase'&&seen.pilot[1]===0,seen.pilot)
  const {lift}=seen
  check('the view goes up to the crane in one smooth move',lift.to>seen.height*1.8&&lift.early<seen.height&&lift.rush<2.5,lift)
  check('at the last blow the camera swings away from the shoulder without a leap',seen.first===false&&seen.leap<2,[seen.first,seen.leap])
}finally{await browser.close()}
process.exit(bad?1:0)
