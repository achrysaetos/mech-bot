// Motion in the garage as a strip of pictures, and the numbers behind it. Run `npm run page` first.
//   node tools/berth-strip.mjs --mech=kestrel --play=wake            off, wake, down, idle, watch, launch
//     --mech=all --play=off                                        the dead poses side by side, from the front and the side
//     --cam=fit|near|look  --at=x,z,yaw,pitch  --from=0 --to=5 --fps=8  --cols=6  --gamma=2.2  --film (an mp4 as well)
//   node tools/berth-strip.mjs --numbers [--mech=kestrel]            sliding feet, jumps in speed, top speed, floor, arms in the body
import {execFileSync} from 'node:child_process'
import {mkdirSync, rmSync, writeFileSync} from 'node:fs'
import {Quaternion, Vector3} from 'three'
import {launch, pageURL} from './browser.mjs'
import {loadMech, mechIds} from './mechs.mjs'
import {contact, touching, world} from './motion/measure.mjs'
import {hull} from '../src/mech/hull.js'
import {TIMESTEP} from '../src/mech/drive.js'
import {BERTHS, beside} from '../src/garage/plan.js'
import {life} from '../src/garage/life.js'

const opt=(k,d)=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3)??d,flag=k=>process.argv.includes('--'+k)
const LINE=mechIds().sort((a,b)=>(b==='kestrel')-(a==='kestrel')),out='checks/berth'
mkdirSync(out,{recursive:true})
if(flag('numbers'))for(const id of opt('mech')?[opt('mech')]:LINE)await numbers(id)
else await strip()

async function strip(){
  const id=opt('mech','kestrel'),play=opt('play','wake'),i=LINE.indexOf(id),cam=opt('cam',play==='launch'?'launch':['wake','idle'].includes(play)?'fit':'near')
  const from=+opt('from','0'),to=+opt('to',{off:2,wake:6,down:4,idle:16,watch:8,launch:4.6}[play]),fps=+opt('fps',{idle:2,off:2,watch:3}[play]??6),cols=id==='all'?LINE.length:+opt('cols','6')
  const [width,height]=opt('size',id==='all'?'760x900':'900x640').split('x').map(Number),dir=`${out}/frames-${id}-${play}`
  rmSync(dir,{recursive:true,force:true});mkdirSync(dir,{recursive:true})
  const browser=await launch(),events=[],shot=(k,url)=>writeFileSync(`${dir}/${String(k).padStart(3,'0')}.jpg`,Buffer.from(url.split(',')[1],'base64'))
  try{
    const page=await browser.newPage({viewport:{width,height}})
    page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
    await page.goto(pageURL('?verify'))
    await page.waitForFunction(()=>window.garage?.state?.().built===5||document.body.dataset.error,null,{timeout:240000})
    await page.evaluate(([i,play,cam,at,skip])=>{
      garage.suspend(true);window.log=[];window.now=0
      addEventListener('garage',({detail:d})=>{if(['step','ui','near','fit','launch','lamp'].includes(d.type))return;log.push([now,d])})
      window.go=(s,d=1/60)=>{for(let n=Math.round(s/d);n--;){now+=d;garage.advance(d)}}
      const left=i%2===0,z=-4-20*(i>>1),key=code=>garage.screens.key({code})
      const spot={near:{at:[left?-2.5:2.5,z+2],yaw:left?-1.72:1.72,pitch:.42},close:{at:[left?-9:9,z+1],yaw:left?-1.72:1.72,pitch:.75}}[cam]??{at:at.slice(0,2),yaw:at[2],pitch:at[3]}
      const stand=()=>{garage.screens.show('walk',{});garage.pose('walk',spot)}
      if(play==='off'||play==='watch')stand()
      else{
        if(play!=='wake'){garage.pose('fit',{mech:i});go(skip)}
        if(play==='wake')garage.pose('fit',{mech:i})
        if(play==='down')key('Escape')
        if(play==='launch')key('Enter')
        if(cam!=='fit'&&cam!=='launch')stand()
      }
      now=0
    },[i,play,cam,opt('at','0,0,0,0').split(',').map(Number),+opt('skip','9')])
    if(id==='all'){
      for(const side of [0,1])for(const k of LINE.keys()){
        const s=k%2?1:-1,z=-4-20*(k>>1),spot=side?{at:[s*8,z+9.5],yaw:s*2.55,pitch:.4}:{at:[s*3,z+1],yaw:s*1.62,pitch:.42}
        shot(side*LINE.length+k,await page.evaluate(spot=>{garage.pose('walk',spot);garage.paint();return document.querySelector('canvas').toDataURL('image/jpeg',.92)},spot))
      }
    }
    if(from)await page.evaluate(s=>go(s),from)
    if(id!=='all')for(let k=0;k<=(to-from)*fps;k++){
      const url=await page.evaluate(([k,d])=>{if(k)go(d,d/Math.ceil(d*60));garage.paint();return document.querySelector('canvas').toDataURL('image/jpeg',.92)},[k,1/fps])
      shot(k,url)
    }
    events.push(...await page.evaluate(()=>log))
  }finally{await browser.close()}
  const crop=cam==='fit'?'crop=iw*.6:ih:iw*.38:0,':'',light=`lutrgb=r='255*pow(val/255,1/${opt('gamma','2')})':g='255*pow(val/255,1/${opt('gamma','2')})':b='255*pow(val/255,1/${opt('gamma','2')})',`
  const time=`drawtext=text='%{eif\\:t*100+${from*100}\\:d}':x=8:y=8:fontsize=26:fontcolor=white:box=1:boxcolor=black@.5,`
  const rows=id==='all'?2:Math.ceil((Math.floor((to-from)*fps)+1)/cols),file=`${out}/${id}-${play}${cam==='fit'||cam==='launch'?'':'-'+cam}.jpg`
  const ff=(...a)=>execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(fps),'-i',dir+'/%03d.jpg',...a])
  ff('-vf',`${crop}${light}${time}scale=${Math.floor(1900/cols)}:-2,tile=${cols}x${rows}:padding=3`,'-frames:v','1','-q:v','3',file)
  if(flag('film'))ff('-vf',light+'scale=trunc(iw/2)*2:trunc(ih/2)*2','-pix_fmt','yuv420p',file.replace('.jpg','.mp4'))
  console.log(file);for(const [t,{type,mech,...e}] of events)console.log(t.toFixed(2),type,JSON.stringify(e))
}

// A whole visit without a browser. Prints the worst of each fault and when it happened.
async function numbers(id){
  const mech=await loadMech(id),i=LINE.indexOf(id),view={mech,names:Object.keys(mech.parts),materials:[],apply(){}},me=life(view,BERTHS[i]),{drive}=me
  const parts=Object.values(hull(mech)).map((h,k)=>({...h,name:Object.keys(hull(mech))[k]})),body=mech.hit.filter(v=>!/^arm|^gun|^pod|^rack|^wing|^rifle|^shield|^spade/.test(v.zone)&&!/^(ankle|elbow|wrist)/.test(v.joint))
  const arms=parts.filter(p=>/^(elbow|wrist|mortars|spindle)/.test(p.joint)),q=new Quaternion(),p=new Vector3(),a=new Vector3(),b=new Vector3()
  // How deep the points of the arms are inside the hit volumes of the body.
  function deep(){
    let worst={by:0}
    for(const {name,joint,points} of arms){
      const j=drive.joints[joint]
      for(let k=0;k<points.length;k+=3){
        p.fromArray(points,k).applyQuaternion(j.q).add(j.p)
        for(const v of body){
          const o=drive.joints[v.joint],at=mech.joints[v.joint].at;a.copy(p).sub(o.p).applyQuaternion(q.copy(o.q).invert())
          let by
          if(v.shape==='box'){b.fromArray(v.at);a.sub(b.set(b.x-at[0],b.y-at[1],b.z-at[2])).applyQuaternion(q.fromArray(v.turn).invert());by=Math.min(...v.half.map((h,n)=>h-Math.abs(a.getComponent(n))))}
          else{
            const s=new Vector3(...v.a.map((n,m)=>n-at[m])),e=new Vector3(...v.b.map((n,m)=>n-at[m])).sub(s),t=Math.max(0,Math.min(1,a.clone().sub(s).dot(e)/(e.lengthSq()||1)));by=v.r-a.distanceTo(s.addScaledVector(e,t))
          }
          if(by>worst.by)worst={by,what:name+' in '+v.zone}
        }
      }
    }
    return worst
  }
  const old={},feet={},worst={slide:{by:0},push:{by:0},turn:{by:0},fast:{by:0},low:{by:Infinity},deep:{by:0}},note=(k,by,what,t)=>{if(by>worst[k].by)worst[k]={by,what,t}}
  const walk=(side,ahead)=>beside(BERTHS[i],side,1.72,ahead),script=[
    ['off',3,()=>me.home()],['watch',7,()=>me.watch(walk(-2,6))],['alone',3,()=>me.watch(null)],['wake',9,()=>me.wake(true)],['stand',45],['follow',6,t=>me.watch(walk(8*Math.sin(t),9))],
    ['down',5,()=>{me.watch(null);me.wake(false)}],['again',1.2,()=>me.wake(true)],['back',2,()=>me.wake(false)],['launch',4.6,()=>{me.home();me.wake(true)},()=>me.launch()]]
  for(const [what,seconds,start,late] of script){
    for(const k in worst)worst[k]={by:k==='low'?Infinity:0}
    start?.(0);for(const l of drive.legs)feet[l.id]=null
    if(what==='off'||what==='launch')for(const k in old)delete old[k]
    if(late){for(let t=0;t<8;t+=TIMESTEP)me.update(TIMESTEP);late()}
    const events=[]
    for(let n=0;n<seconds/TIMESTEP;n++){
      const t=n*TIMESTEP
      if(what==='follow')start(t)
      events.push(...me.update(TIMESTEP+1e-9))
      for(const l of drive.legs){
        // Standing in the berth the ankle must not move at all.
        const dead=!drive.walker.active&&drive.walker.rest===0&&drive.vel.length()<.01
        if(!dead&&!touching(drive,l)){feet[l.id]=null;continue}
        const point=contact(drive,l),f=feet[l.id]
        if(f)note('slide',world(drive,l,f.point).sub(f.at).setY(0).length()*1000,'foot.'+l.id,t)
        feet[l.id]={point,at:world(drive,l,point)}
      }
      for(const [name,j] of Object.entries(drive.joints)){
        const o=old[name]
        if(!o){old[name]={q:j.q.clone(),p:j.p.clone(),v:new Vector3(),w:0,n:0};continue}
        const w=2*Math.acos(Math.min(1,Math.abs(j.q.dot(o.q))))/TIMESTEP,v=a.copy(j.p).sub(o.p).divideScalar(TIMESTEP)
        if(o.n++>1){if(!mech.joints[name].spin)note('turn',Math.abs(w-o.w)/TIMESTEP,name,t);note('push',v.distanceTo(o.v),name,t);note('fast',v.length(),name,t)}
        o.w=w;o.v.copy(v);o.p.copy(j.p);o.q.copy(j.q)
      }
      if(n%6)continue
      for(const {name,joint,points} of parts){
        const j=drive.joints[joint];p.set(0,1,0).applyQuaternion(q.copy(j.q).invert())
        for(let k=0;k<points.length;k+=3){const y=points[k]*p.x+points[k+1]*p.y+points[k+2]*p.z+j.p.y;if(y<worst.low.by)worst.low={by:y,what:name,t}}
      }
      const d=deep();if(d.by>worst.deep.by)worst.deep={...d,t}
    }
    const say=(k,d,unit)=>`${k} ${worst[k].by.toFixed(d)}${unit}${worst[k].what?` (${worst[k].what} ${worst[k].t.toFixed(2)})`:''}`
    console.log(id.padEnd(11),what.padEnd(7),[say('slide',1,'mm'),say('push',2,'m/s'),say('turn',0,'rad/s2'),say('fast',1,'m/s'),say('low',2,'m'),say('deep',2,'m')].join('  '),events.filter(e=>e.type==='step').length+' steps')
  }
  console.log(id.padEnd(11),'ends at',drive.pos.toArray().map(n=>n.toFixed(1)).join(' '),'yaw',(drive.yaw*57.3).toFixed(0))
}
