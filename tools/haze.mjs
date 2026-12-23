// node tools/haze.mjs [--fight=broadside,stiletto] [--seed=4] [--round=1] [--seconds=50] [--shots=12,20] [--name=now] [--drop=10]
// How much of the picture smoke and bent air take from a player. A computer pilot fights from the first seat, and
// the real raised camera looks on. Pictures at --shots go to checks/haze-<name>-<second>.png.
// With --drop the enemy drops its smoke at that second, which has to hide it.
import {mkdirSync} from 'node:fs'
import {launch, pageURL} from './browser.mjs'

const flag=(name,or)=>{const a=process.argv.find(a=>a.split('=')[0]==='--'+name);return a?a.split('=')[1]??true:or}
const ids=flag('fight','broadside,stiletto').split(','),shots=String(flag('shots','')).split(',').filter(Boolean).map(Number),name=flag('name','now')
const setup={ids,seed:+flag('seed',4),round:+flag('round',1),drop:+flag('drop',-1)},seconds=+flag('seconds',50),browser=await launch()
mkdirSync('checks',{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:shots.length?1600:640,height:shots.length?900:360}})
  page.on('pageerror',e=>{console.error(e.stack);process.exit(1)})
  await page.goto(pageURL('?verify#arena'))
  await page.waitForFunction(()=>window.arena?.match,null,{timeout:120000})
  await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.evaluate(async({ids,seed,round,drop})=>{
    await scansReady();arena.suspend(true)
    await arena.start({seed,entries:ids.map((id,i)=>({id,pilot:i?{skill:.9}:'player'}))});arena.suspend(true);arena.place.show(round)
    const {hands,eye,match}=arena,{battle}=match,[me,foe]=battle.fighters,{input}=hands,{camera}=eye,{fx}=arena.cast[0].body,{gas,shimmer}=fx
    // Who made each cloud: the event or the kind of burst during which it was added.
    const WIDTH=gas.rows.data.length/gas.most,tags=new Map(),{event,burst}=fx,{add}=gas
    let maker=''
    const as=(name,run)=>{const before=maker;maker=name;try{return run()}finally{maker=before}}
    fx.event=(e,m)=>as(e.type+(e.weapon===undefined?'':' '+(battle.fighters[e.type==='hit'?e.by:e.who]?.mech.weapons[e.weapon]?.kind??'')),()=>event(e,m))
    fx.burst=(kind,...rest)=>as('burst '+kind,()=>burst(kind,...rest))
    gas.add=(...a)=>{add.apply(gas,a);const {data,count}=gas.rows;tags.set(data[(count-1)*WIDTH+19],maker||'other')}
    if(hands.view!=='high')hands.look()
    const Pilot=match.pilots[1].constructor,pilot=new Pilot(match,0,{seed:seed*31,skill:.9}),V=camera.position.constructor
    hands.input=m=>{
      input(m)
      const {sight}=hands,want=Math.atan2(foe.drive.pos.x-me.drive.pos.x,foe.drive.pos.z-me.drive.pos.z),off=Math.atan2(Math.sin(want-sight.yaw),Math.cos(want-sight.yaw))
      if(Math.abs(off)>.25)sight.turn(Math.sign(off)*Math.min(.025,Math.abs(off)-.25),0)
      sight.carry?.(foe.centre)
      return me.alive?pilot.step():{}
    }
    const other=match.pilots[1],{step}=other
    other.step=()=>({...step.call(other),...drop>0&&{smoke:Math.abs(now-drop)<.2}})
    const W=32,H=18,to=new V(),bend=new V(),log={foe:[],me:[],smoke:[],bent:[],worst:[],hole:[],clouds:[],waves:[]},blame={}
    const spans=[];let now=0;window.log=log;window.blame=blame;window.spans=spans
    const look=()=>{
      camera.updateMatrixWorld();gas.draw(camera)
      const p=camera.position,e=camera.matrixWorld.elements,tv=Math.tan(camera.fov*Math.PI/360)
      log.foe.push(gas.hides(p,foe.centre,tv));if(log.foe.at(-1)>.3)spans.push(now);log.me.push(gas.hides(p,me.centre,tv));log.clouds.push(gas.geometry.instanceCount);log.waves.push(shimmer.rows.count)
      // Each cloud alone: what it takes from the rival, and how much of the screen it covers.
      const all=gas.rows,only={count:1,data:null}
      for(let k=0;k<all.count;k++){
        const i=k*WIDTH;only.data=all.data.subarray(i,i+WIDTH);gas.rows=only
        const h=gas.hides(p,foe.centre,tv),t=only.data[6]/only.data[7],far=Math.max(3,p.distanceTo(to.set(...only.data.subarray(0,3)))),b=blame[tags.get(all.data[i+19])]??=[0,0]
        b[0]+=h;b[1]+=t<0||t>.95?0:only.data[14]*(1-t)*Math.min(4,(only.data[8]*(1+only.data[21]*t)/far/tv)**2*.5)
      }
      gas.rows=all
      let lost=0,holes=0,bent=0,worst=0
      // As far as a wave can move the picture, in pixels of a screen 1080 high.
      const waves=[],d=shimmer.rows.data
      for(let k=0;k<shimmer.rows.count;k++){
        const i=k*10,t=d[i+4]/d[i+5];bend.set(d[i],d[i+1],d[i+2]).applyMatrix4(camera.matrixWorldInverse)
        if(bend.z>-1)continue
        waves.push([bend.x/-bend.z/tv,bend.y/-bend.z/tv,d[i+3]/-bend.z/tv,d[i+8]?0:1,t,shimmer.pull(d,i,-bend.z)/tv*1080])
      }
      for(let y=0;y<H;y++)for(let x=0;x<W;x++){
        const u=(x+.5)/W*2-1,v=(y+.5)/H*2-1,a=u*tv*16/9,b=v*tv,g=[0,1,2].map(k=>e[k]*a+e[4+k]*b-e[8+k]),far=Math.min(150,g[1]<-.01?-p.y/g[1]:150)
        const h=gas.hides(p,to.set(p.x+g[0]*far,p.y+g[1]*far,p.z+g[2]*far),tv);lost+=h;if(h>.5)holes++
        let px=0
        for(const [i,j,r,ring,t,most] of waves){
          const q=Math.hypot(u*16/9-i,v-j)/r
          if(ring?Math.abs(q-(.1+.83*(1-(1-t)**2)))<.05:q<.75)px=Math.max(px,ring?most*(1-t):most*(1-q*q)**2*(1-t))
        }
        if(px>2)bent++;worst=Math.max(worst,px)
      }
      log.smoke.push(lost/W/H);log.hole.push(holes/W/H);log.bent.push(bent/W/H);log.worst.push(worst)
    }
    window.go=s=>{for(let i=0;i<Math.round(s*30);i++){arena.advance(1/30);now+=1/30;if(match.phase==='fight'&&i%4===0)look()}}
    document.head.insertAdjacentHTML('beforeend','<style>header,footer{display:none!important}</style>')
  },setup)
  let now=0
  for(const t of [...shots,seconds].filter(t=>t<=seconds)){
    while(now<t-1e-6){const s=Math.min(5,t-now);await page.evaluate(s=>go(s),s);now+=s}
    if(!shots.includes(t))continue
    await page.evaluate(()=>{for(let i=0;i<5;i++){arena.advance(1/60);arena.paint()}})
    await page.screenshot({path:`checks/haze-${name}-${t}.png`,timeout:90000})
  }
  const {rows,blame,state,when}=await page.evaluate(()=>{
    const at=(a,k)=>[...a].sort((x,y)=>x-y)[Math.floor(k*(a.length-1))],mean=a=>a.reduce((x,y)=>x+y,0)/a.length,over=(a,n)=>a.filter(x=>x>n).length/a.length
    const row=a=>[mean(a),at(a,.9),at(a,1)].map(v=>+v.toFixed(3))
    return {when:spans.map(t=>t.toFixed(1)).join(' '),rows:{...Object.fromEntries(Object.entries(log).map(([k,a])=>[k,row(a)])),foeOver30:+over(log.foe,.3).toFixed(3),foeOver60:+over(log.foe,.6).toFixed(3),meOver60:+over(log.me,.6).toFixed(3)},blame:Object.entries(blame).sort((a,b)=>b[1][0]-a[1][0]).map(([k,v])=>k.padEnd(22)+v.map(x=>(x/log.foe.length*100).toFixed(1).padStart(7)).join('')),state:arena.match.phase+' '+log.foe.length+' looks'}
  })
  console.log(ids.join(' '),'round',setup.round,state,'(mean, worst tenth, worst)');for(const k in rows)console.log(k.padEnd(9),String(rows[k]))
  console.log('hidden at',when)
  console.log('made by'.padEnd(22)+'  rival screen');console.log(blame.join('\n'))
}finally{await browser.close()}
