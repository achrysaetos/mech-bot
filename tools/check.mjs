// npm run check -- <id> [--fast] [--wear=left:plasma,back:drones]   What a mech must pass before a pull request,
// as its class comes or with these items on. --fast skips the mesh audits.
import {spawn} from 'node:child_process'
import {Vector3, Quaternion, Box3, Ray, Triangle} from 'three'
import {compile, compact} from '../src/mech/build.js'
import {Battle} from '../src/combat/battle.js'
import {cast} from '../src/combat/shapes.js'
import {carrying, crane} from '../src/arsenal/index.js'
import {Drive} from '../src/mech/drive.js'
import {drill, hulls} from './gait.mjs'
import {read} from '../src/armory/loadout.js'
import {loadMech, pick} from './mechs.mjs'

const {rest,id:flagged,wear}=pick(),fast=rest.includes('--fast'),id=rest.find(a=>!a.startsWith('--'))||flagged
// With all that it can carry. Bare, a mech stays within 135,000 in a fight and 47,000 in a crowd.
const FULL=700000,FIGHT=180000,CROWD=62000
let failed=0
const say=(ok,what,detail='')=>{if(!ok)failed++;console.log((ok?'ok   ':'FAIL ')+what+(detail!==''?': '+detail:''))}
const pct=n=>Math.round(n*100)+'%',m=n=>n.toFixed(2)+' m'
const worst=table=>Object.entries(table).sort((a,b)=>b[1]-a[1])[0]||['none',0]

const audits=fast?[]:['','--merged'].map(mode=>new Promise(done=>{
  const child=spawn(process.execPath,['--max-old-space-size=5000','tools/audit.mjs','--mech='+id,wear&&'--wear='+wear,mode].filter(Boolean))
  let text='';for(const out of [child.stdout,child.stderr])out.on('data',d=>text+=d)
  child.on('close',code=>done({mode,code,text}))
}))

const mech=(await loadMech(id)).wear(read(wear)),{root,stats}=compile(mech,{audit:false}),light=compact(mech),far=compact(mech,'crowd')
const [width,height,depth]=stats.size
console.log(mech.name+' is '+[width,height,depth].map(m).join(' x ')+' with '+stats.parts+' pieces')
// What it wears may stand up behind the head or not, and other shoulders than its own may be lower.
const over=stats.max[1]/mech.height-1
say(over<=.12&&(over>=-.12||!!wear),'height matches the geometry',m(stats.max[1])+' built, '+m(mech.height)+' in the blueprint')
say(Math.abs(stats.min[1])<.02,'stands on the floor at rest',m(stats.min[1]))
say(stats.triangles<=FULL,'full detail within '+FULL,stats.triangles+' triangles')
say(light.stats.triangles<=FIGHT,'fight version within '+FIGHT,light.stats.triangles+' triangles')
say(far.stats.triangles<=CROWD,'crowd version within '+CROWD,far.stats.triangles+' triangles')

const results=drill(mech,hulls(root)),low={},gaps={}
for(const o of Object.values(results)){
  for(const [k,y] of Object.entries(o.low))low[k]=Math.max(low[k]??-Infinity,-y)
  // The links of a belt run along their path. They keep no fixed distance to anything.
  for(const [k,d] of Object.entries(o.gaps))if(!mech.joints[k]?.chain)gaps[k]=Math.max(gaps[k]||0,d)
}
const most=key=>Math.max(...Object.values(results).map(o=>o[key]))
const [deepest,sink]=worst(low),[loose,gap]=worst(gaps)
say(sink<=.02,'nothing sinks into the floor',deepest+' '+m(Math.max(0,sink)))
say(most('slip')<.001,'planted feet stay still',m(most('slip')))
say(most('err')<.001,'legs reach their feet',m(most('err'))+' short')
say(gap<.01,'joints stay together',gap<.01?m(gap):loose+' moves '+m(gap)+' from its parent. Give it `move` if it is a slide')

// Silhouettes from three sides, as sets of 8 cm cells.
const CELL=.08,views={front:[0,1],side:[2,1],top:[0,2]}
const box=new Box3(new Vector3(...stats.min),new Vector3(...stats.max)).expandByScalar(2),origin=box.min.toArray(),span=box.getSize(new Vector3()).toArray().map(n=>Math.ceil(n/CELL))
const blank=()=>Object.fromEntries(Object.entries(views).map(([k,[u,v]])=>[k,new Uint8Array(span[u]*span[v])]))
function paint(g,mask){
  const p=g.attributes.position.array,index=g.index?.array||g.index
  for(const [k,[u,v]] of Object.entries(views)){
    const map=mask[k],w=span[u]
    for(let i=0;i<index.length;i+=3){
      const [a,b,c]=[0,1,2].map(n=>[(p[index[i+n]*3+u]-origin[u])/CELL-.5,(p[index[i+n]*3+v]-origin[v])/CELL-.5])
      const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
      if(!area)continue
      for(let y=Math.ceil(Math.min(a[1],b[1],c[1]));y<=Math.max(a[1],b[1],c[1]);y++)for(let x=Math.ceil(Math.min(a[0],b[0],c[0]));x<=Math.max(a[0],b[0],c[0]);x++){
        const s=((b[0]-x)*(c[1]-y)-(b[1]-y)*(c[0]-x))/area,t=((c[0]-x)*(a[1]-y)-(c[1]-y)*(a[0]-x))/area
        if(s>=0&&t>=0&&s+t<=1)map[y*w+x]=1
      }
    }
  }
}
// Fire a shot through every cell.
function shoot(hit,mask){
  const volumes=hit.map(v=>v.shape==='box'?{...v,at:new Vector3(...v.at),turn:new Quaternion(...v.turn)}:{...v,a:new Vector3(...v.a),b:new Vector3(...v.b)})
  for(const [k,[u,v]] of Object.entries(views)){
    const axis=3-u-v,from=[],step=[0,0,0]
    from[axis]=origin[axis];step[axis]=span[axis]*CELL
    const at=new Vector3(),go=new Vector3(...step)
    for(let y=0;y<span[v];y++)for(let x=0;x<span[u];x++){
      from[u]=origin[u]+(x+.5)*CELL;from[v]=origin[v]+(y+.5)*CELL;at.fromArray(from)
      if(volumes.some(o=>cast(at,go,o)<=1))mask[k][y*span[u]+x]=1
    }
  }
}
const count=(a,b)=>{let n=0;for(let i=0;i<a.length;i++)n+=a[i]&&b[i];return n}
const body=blank(),lite=blank(),crowd=blank()
for(const part of root.children)for(const {geometry} of part.children)paint(geometry,body)
paint(light.geometry,lite);paint(far.geometry,crowd)
for(const k in views){
  for(const [name,mask] of [['fight',lite],['crowd',crowd]]){
    const both=count(body[k],mask[k]),all=count(body[k],body[k])+count(mask[k],mask[k])-both
    say(both/all>=.93,name+' version has the same outline from the '+k,pct(both/all))
  }
}
if(mech.hit.length){
  const mask=blank();shoot(mech.hit,mask)
  for(const k in views){
    const both=count(body[k],mask[k]),covered=both/count(body[k],body[k]),empty=1-both/count(mask[k],mask[k])
    say(covered>=.8&&empty<=.3,'hit volumes match the body from the '+k,pct(covered)+' covered, '+pct(empty)+' empty space')
  }
}

// Mounts sit on the geometry and look outwards.
const tri=new Triangle(),spot=new Vector3(),ray=new Ray(),away=new Vector3()
const triangles=function*(part){for(const {geometry:g} of part.children)for(let i=0;i<g.index.count;i+=3){tri.setFromAttributeAndIndices(g.attributes.position,g.index.array[i],g.index.array[i+1],g.index.array[i+2]);yield tri}}
// Some guns are shut until they fire. They count as they stand when they are open.
const opens=w=>mech.items.some(i=>i.id===w.id&&'open.'+w.id in mech.signals),drive=new Drive(mech)
for(const [mount,shut] of new Map(Object.values(mech.weapons).flatMap(w=>w.mounts.map(m=>[mech.mounts[m],opens(w)&&w.id])))){
  drive.reset();if(shut)drive.cues['open.'+shut]=1
  drive.pose()
  const {at,dir}=shut?drive.muzzle(mount.name):{at:new Vector3(...mount.at),dir:new Vector3(...mount.dir)}
  let near=Infinity,block=''
  ray.set(at.clone().addScaledVector(dir,.1),dir)
  for(const part of root.children)for(const t of triangles(part)){
    if(shut)for(const p of [t.a,t.b,t.c])drive.locate(mech.parts[part.name].joint,p.toArray(),p)
    // The barrels of a gun that comes off are a part of their own, such as rotaryR:barrels.
    if(part.name===mount.part||part.name.startsWith(mount.part+':'))near=Math.min(near,t.closestPointToPoint(at,spot).distanceTo(at))
    if(!block&&ray.intersectTriangle(t.a,t.b,t.c,false,away)&&away.distanceTo(at)<4)block=part.name+' '+m(away.distanceTo(at))+' ahead'
  }
  say(near<.4&&!block,'mount '+mount.name+' is on '+mount.part+' with a clear line',block||m(near)+' away')
}

// The hand that changes guns can hold any gun of the crane in place of its own.
if(mech.refit){
  const failed=Object.keys(crane).flatMap(gun=>{try{new Drive(carrying(mech,gun)).step({});return []}catch(e){return gun+': '+e.message}})
  say(!failed.length,'the hand that changes guns takes every crane gun',failed.join('. '))
}

// Every weapon, one at a time, against a Kestrel that stands still. The rounds of gear hang on no trigger, so its button is
// pressed: once for what flies off on its own, and again and again for the rest.
const dummy=await loadMech('kestrel'),TIME=20,button=w=>w.slot??mech.items.find(i=>i.id===w.id)?.trigger
for(const w of Object.values(mech.weapons)){
  const touch=mech.chassis.radius+dummy.chassis.radius
  // What sits on the back may move the mech, and gets a fresh start every five seconds.
  const gear=w.kind==='gear',flies=gear&&!!w.range,moves=gear&&!flies&&w.place==='back',every=flies?Infinity:moves?600:120
  const far=['melee','slam'].includes(w.kind)?touch+.3:moves?Math.max(touch,(w.splash||0)*.6):gear&&!flies?25:w.kind==='mine'?w.trigger:w.kind==='ram'?30:Math.min(40,w.range*.6)
  const battle=new Battle({seed:3,toughness:1e4,fighters:[{mech,at:[0,0]},{mech:dummy,at:[0,far],yaw:Math.PI}]}),[me,foe]=battle.fighters
  let damage=0,first=null,faded=0
  for(let i=0;i<120*TIME;i++){
    const charge=w.kind==='ram'
    if(w.kind==='mine')foe.drive.pos.set(0,0,i%600<240?30:0)
    else if(!charge)foe.drive.pos.set(0,0,far)
    if(!charge&&!moves)me.drive.pos.set(0,0,0)
    else if(i%600===0){me.drive.reset();foe.drive.reset({at:[0,far]})}
    me.heat=0
    for(const e of battle.step([{aim:foe.centre.toArray(),target:1,[button(w)]:!gear||i%every<12,brace:!!w.stance,forward:+charge,boost:charge}])){
      if(e.type==='fade')faded++
      if(e.weapon!==w.id)continue
      if(e.type==='hit'){damage+=e.damage;first??=e.time}
    }
  }
  say(damage>0,w.name||w.id,first===null?faded?'runs out of range on the way':'never hits':Math.round(damage/TIME)+' damage a second at '+Math.round(far)+' m, first hit after '+first.toFixed(1)+' s')
}
for(const {mode,code,text} of await Promise.all(audits))say(code===0,mode?'merged mesh audit':'mesh and support audit',code===0?'clean':text.trim())
process.exitCode=failed?1:0
console.log(failed?failed+' checks failed':'All checks passed')
