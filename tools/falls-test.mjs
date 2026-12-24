// Every mech stumbles, kneels, falls each way, gets up and goes down for good, without a picture.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Drive} from '../src/mech/drive.js'
import {Figure, blank} from '../src/mech/figure.js'
import {hull} from '../src/mech/hull.js'
import {Motion} from '../src/mech/motion.js'
import {kneeling, measure} from '../src/mech/rise.js'
import {Battle} from '../src/combat/battle.js'
import {poiseOf} from '../src/mech/poise.js'
import {loadMech, mechIds} from './mechs.mjs'
import {wound} from './motion/wound.mjs'

const DT=1/120,v=new Vector3()
const named=(...a)=>a.join(' ')
// Runs one mech by itself and measures it. `act(drive,tick)` does what the case is about.
function play(mech,act,seconds,{input={}}={}){
  const drive=new Drive(mech),shapes=Object.values(hull(mech)),told=[],{reactions}=drive,hips=[]
  let fastest=0,lowest=0,last=null
  for(let i=0;i<seconds/DT;i++){
    act(drive,i);drive.step(input);drive.pose()
    for(const e of reactions.told.splice(0))told.push({...e,tick:i})
    const at=drive.locate('waist',mech.joints.waist.at)
    if(last)fastest=Math.max(fastest,at.distanceTo(last)/DT)
    hips.push(last=at)
    if(i%12||reactions.act?.kind==='fall')continue
    for(const {joint,points} of shapes){
      const {p,q}=drive.joints[joint]
      for(let k=0;k<points.length;k+=3)lowest=Math.min(lowest,v.set(points[k],points[k+1],points[k+2]).applyQuaternion(q).y+p.y)
    }
  }
  return {drive,told,hips,fastest,lowest,types:told.map(e=>e.type).filter(t=>t!=='thud')}
}
const mechs=await Promise.all(mechIds().map(loadMech)),HIT=30
const ways={back:{x:0,z:-1},front:{x:0,z:1},side:{x:1,z:.2}}
for(const mech of mechs){
  const tall=play(mech,()=>{},.5).hips.at(-1).y,once=ask=>(d,i)=>{if(i===HIT)d.stagger(ask)}
  const ends=(name,r)=>{
    assert.equal(r.drive.reactions.act,null,named(mech.id,name,'is on its feet at the end'))
    assert.equal(r.drive.fallen+r.drive.staggered,0,named(mech.id,name,'can move again'))
    assert(Math.abs(r.hips.at(-1).y-tall)<.35,named(mech.id,name,'stands as tall as before',r.hips.at(-1).y,tall))
    assert(r.fastest<24,named(mech.id,name,'never jumps',r.fastest))
    assert(r.lowest>-.45,named(mech.id,name,'stays out of the floor',r.lowest))
  }
  {
    const {figure,stand}=new Drive(mech).reactions,motion=new Motion(figure,{at:new Vector3(),yaw:0})
    motion.at(0,kneeling(measure(figure,stand))).sample(0)
    const knee=figure.lowest(['knee.R',...figure.between.filter(b=>b.to==='knee.R').map(b=>b.name)])
    assert(Math.abs(knee)<.05,named(mech.id,'kneels with its knee',knee.toFixed(2),'m from the floor'))
  }
  const step=play(mech,once({...ways.back,power:1.3}),5)
  ends('stumble',step);assert.deepEqual(step.types,['stagger'],named(mech.id,'only stumbles'))
  assert(step.hips.at(-1).z<-.4,named(mech.id,'is carried along by the push'))
  const knee=play(mech,once({...ways.back,power:2}),8)
  ends('knee',knee);assert.deepEqual(knee.types,['fall','stood'],named(mech.id,'goes to a knee and stands'))
  assert.equal(knee.told[0].kind,'knee');assert(Math.min(...knee.hips.map(h=>h.y))<tall*.75,named(mech.id,'kneels'))
  for(const [way,dir] of Object.entries(ways)){
    const flat=play(mech,once({...dir,power:3,down:true,flat:true}),13)
    ends('fall to the '+way,flat);assert.deepEqual(flat.types,['fall','rise','stood'],named(mech.id,'falls to the',way,'and gets up'))
    assert(Math.min(...flat.hips.map(h=>h.y))<tall*.62,named(mech.id,'lies on the ground'))
    assert(flat.told.some(e=>e.type==='thud'&&e.load>.1),named(mech.id,'hits the ground with weight'))
  }
  for(const [way,dir] of Object.entries(ways)){
    const dead=play(mech,(d,i)=>{if(i===HIT){d.hear({type:'down'});d.reactions.collapse({...dir,power:1.2})}},12)
    assert.equal(dead.types.at(-1),'settled',named(mech.id,'comes to rest when beaten from the',way))
    assert(!dead.types.includes('rise'),named(mech.id,'stays down'));assert.equal(dead.drive.fallen,Infinity)
    assert(dead.hips.at(-1).y<tall*.8,named(mech.id,'is down'));assert(dead.hips.at(-1).distanceTo(dead.hips.at(-120))<.01,named(mech.id,'lies still'))
  }
  // On two dead knees it stumbles from the pose that it is in: no leg snaps and the hips do not come up.
  {
    let last=null,most=0,rise=0,low=0
    play(mech,(d,i)=>{
      if(!i)wound(d,{'knee.L':1,'knee.R':1});if(i===4*HIT)d.stagger({...ways.back,power:1.3})
      const now=['hip.L','hip.R','knee.L','knee.R'].map(n=>d.joints[mech.joints[n].parent].q.clone().invert().multiply(d.joints[n].q)),{y}=d.joints.base.p
      if(i===4*HIT)low=y
      if(i>4*HIT&&i<5*HIT){now.forEach((q,k)=>{most=Math.max(most,q.angleTo(last[k])*180/Math.PI)});rise=Math.max(rise,y-low)}
      last=now
    },1.5)
    assert(most<20,named(mech.id,'no leg snaps into a stumble',most));assert(rise<.4,named(mech.id,'does not come up for it',rise))
  }
  // Getting up after a fall to the front or half to the side, no knee flips over its hip from one tick to the next.
  for(const turn of [30,60,-30,-45,-60,-75,-120]){
    const last={};let far=0
    play(mech,(d,i)=>{
      if(i===HIT)d.stagger({x:Math.sin(turn*Math.PI/180),z:Math.cos(turn*Math.PI/180),power:3,down:true,flat:true})
      const rises=i>HIT&&d.reactions.act?.kind!=='fall'
      for(const s of ['knee.L','knee.R']){const at=rises?d.locate(s,mech.joints[s].at):null;if(at&&last[s])far=Math.max(far,at.distanceTo(last[s]));last[s]=at}
    },13)
    assert(far<.9,named(mech.id,'flips a knee by',far.toFixed(1),'m in one tick after a fall at',turn,'degrees'))
  }
  const spared=play(mech,(d,i)=>{if(i===HIT){d.spared=true;d.hear({type:'down'});d.topple({...ways.front,style:'kneel'})}},14)
  assert(!spared.types.includes('settled')&&spared.hips.at(-1).y>tall*.3,named(mech.id,'waits on its knee for the finishing blow'))
}

// The raised camera rides on the place of a mech, and gear has poses of its own. Neither jumps when a blow comes in the middle of
// a step, nor when the next one comes while the walk takes over again.
for(const mech of mechs)for(const tick of [120,140])for(const [name,ask,seconds,most] of [['a stumble',{power:1.3},2,.02],['a fall',{power:3,down:true,flat:true},.7,.08]]){
  const gear=Object.values(mech.joints).filter(j=>j.parent&&!j.chain&&!j.follow&&!/^(waist|chest|neck|(shoulder|elbow|wrist|hip|knee|ankle)\.[LR])$/.test(j.name))
  const last={},was={};let leap=0,turn=0,again=false
  play(mech,(d,i)=>{
    const {act}=d.reactions,pos=d.pos.clone(),step=pos.clone().sub(last.pos??pos)
    if(i===tick)d.stagger({...ways.back,...ask})
    if(!again&&act?.t>.5&&act.w<.5){again=true;d.stagger({...ways.side,power:1.3})}
    if(i>tick)leap=Math.max(leap,step.distanceTo(last.step))
    for(const {name,parent} of gear){
      const q=d.joints[parent].q.clone().invert().multiply(d.joints[name].q),far=last[name]?q.angleTo(last[name])*180/Math.PI:0
      if(i>tick)turn=Math.max(turn,Math.abs(far-was[name]));last[name]=q;was[name]=far
    }
    Object.assign(last,{pos,step})
  },tick*DT+seconds,{input:{forward:1}})
  assert(again===(name==='a stumble'),named(mech.id,'takes a second blow in',name))
  assert(leap<most,named(mech.id,'leaps to another place in',name,leap.toFixed(3),'m in one tick'))
  assert(turn<9,named(mech.id,'drops the pose of its gear in',name,turn.toFixed(1),'degrees in one tick'))
}

// A hand that wants to touch the floor keeps its place when the whole arm is gone.
for(const mech of mechs){
  const figure=new Figure(mech),pose=blank()
  figure.outline(new Set(['armL']));pose.hand.L.plant=1;figure.settle(pose)
  assert(Number.isFinite(figure.world['elbow.L'].p.length()),mech.id+' loses the place of its left arm')
}

// A wall that it falls against does not keep it from getting up.
for(const mech of mechs){
  const drive=new Drive(mech),told=[]
  drive.world={...drive.world,solids:[{shape:'box',x:0,z:7,yaw:0,half:[7,0,1],height:9,r:0}]}
  for(let i=0;i<8/DT;i++){
    if(i===30)drive.stagger({x:0,z:1,power:3,down:true,flat:true})
    drive.step({});drive.pose()
    for(const e of drive.reactions.told.splice(0))told.push({...e,t:i*DT})
  }
  assert(told.find(e=>e.type==='rise')?.t<5,mech.id+' hangs on a wall')
}

// The bad leg is the one that folds. In a stumble the body comes down on its side before the good foot catches
// it, and in a fall to one knee it is the bad knee that hits the floor.
const ruin=(d,s)=>wound(d,{['knee.'+s]:1,['hip.'+s]:1,['ankle.'+s]:1},['leg'+s]),across={L:'R',R:'L'}
for(const mech of mechs)for(const bad of ['L','R'])for(const [name,joint,power] of [['a stumble','hip.',1.3],['a fall to one knee','knee.',2]]){
  let lower=0
  play(mech,(d,i)=>{
    if(!i)wound(d,{['knee.'+bad]:.8})
    if(i===HIT)d.stagger({x:0,z:-1,power})
    if(i>HIT)lower=Math.max(lower,d.joints[joint+across[bad]].p.y-d.joints[joint+bad].p.y)
  },1.5)
  assert(lower>(power>1.75?1.2:.25),named(mech.id,'in',name,'folds its bad leg',bad,'only',lower.toFixed(2),'m'))
}

// A dead leg is dragged. What it tells about the floor adds up to the way that its foot went.
for(const mech of mechs){
  // One that hops holds it up instead.
  const hops=poiseOf(mech).limp.drag<0
  const limp=play(mech,(d,i)=>{if(!i)ruin(d,'R')},5,{input:{forward:1}}),marks=limp.told.filter(e=>e.type==='scrape'),far=marks.reduce((n,{at,from})=>n+Math.hypot(at[0]-from[0],at[2]-from[2]),0)
  assert(!!marks.length===!hops&&marks.every(e=>e.leg==='R'),mech.id+' drags its dead leg, and only that')
  if(!hops)assert(Math.abs(far/limp.drive.pos.z-1)<.3,named(mech.id,'scrapes',far.toFixed(1),'m on a way of',limp.drive.pos.z.toFixed(1)))
  assert(limp.lowest>-.06,named(mech.id,'limps through the floor',limp.lowest.toFixed(3)))
  assert(!play(mech,()=>{},2,{input:{forward:1}}).told.length,mech.id+' has whole legs and scrapes nothing')
  // Moved to another place in the middle of a step, as after the last blow, it scrapes nothing on the way.
  const cut=play(mech,(d,i)=>{if(!i)ruin(d,'R');if(i>240&&(hops||d.reactions.dragging)&&d.pos.x<20)d.place({at:[30,0]})},4,{input:{forward:1}})
  assert(cut.drive.pos.x>20&&cut.told.every(({at,from})=>Math.hypot(at[0]-from[0],at[2]-from[2])<2),mech.id+' scrapes over the whole floor when it is moved')
  // Nearly beaten and with a target ahead, nothing that hangs from it strikes the floor and throws it up:
  // its hips change their speed no harder than in a healthy walk.
  const jerk=act=>{const hips=play(mech,act,8,{input:{forward:1,aim:[0,8,200]}}).hips.slice(240);return Math.max(...hips.slice(2).map((h,i)=>Math.abs(h.y-2*hips[i+1].y+hips[i].y)/DT))}
  const whole=jerk(()=>{})
  for(const leg of ['L','R']){
    const limping=jerk((d,i)=>{if(!i)ruin(d,leg);d.worn=1})
    assert(limping<1.5*whole+.5,named(mech.id,'hops on its dead leg',leg,limping.toFixed(1),'m/s in a tick, walking',whole.toFixed(1)))
  }
}

// The rules. Two mechs, and blows of a given weight on one of them.
const {kestrel,thunderhead}=Object.fromEntries(mechs.map(m=>[m.id,m]))
function fight(each,{seconds=4,seed=3,mech=kestrel}={}){
  const battle=new Battle({seed,toughness:20,fighters:[{mech:thunderhead},{mech,at:[0,60],yaw:Math.PI}]}),events=[]
  for(let i=0;i<seconds/DT;i++){each(battle,i);for(const e of battle.step([{},{primary:true}]))events.push({...e,tick:i})}
  return {battle,events,of:type=>events.filter(e=>e.type===type&&e.who===1)}
}
// A shell with `share` of what the mech can take.
const blow=(battle,share,zone='core',amount=1)=>{
  const [f,e]=battle.fighters,cap=e.kick?.now??36*e.mech.chassis.mass
  battle.blows.push([f,{id:'test',kind:'shell',damage:amount,push:share*cap/amount},{who:1,zone},e.centre.clone(),new Vector3(0,0,1),{}])
}
const at=(tick,...a)=>(battle,i)=>{if(i===tick)blow(battle,...a)}
{
  const light=fight(at(60,.7))
  assert.equal(light.of('stagger').length+light.of('fall').length,0,'one light shell only rocks the body')
  const twice=fight((b,i)=>{if(i===60||i===78)blow(b,.7)})
  assert.equal(twice.of('stagger').length,1,'two light shells close together make it stumble')
  const apart=fight((b,i)=>{if(i===60||i===300)blow(b,.7)})
  assert.equal(apart.of('stagger').length,0,'two light shells far apart do not')
  assert.equal(fight(at(60,2)).of('fall')[0]?.kind,'knee','a heavy shell puts it on a knee')
  const flat=fight(at(60,4),{seconds:9}),[down]=flat.of('fall')
  assert.equal(down?.kind,'flat','a huge one throws it on the ground')
  const up=flat.of('stood')[0]?.tick
  assert(up>down.tick+240,'and it takes its time to get up')
  assert(!flat.of('fire').some(e=>e.tick>down.tick+2&&e.tick<flat.of('rise')[0].tick),'nothing fires from the ground')
  const again=fight((b,i)=>{if(i===60||i===60+8*120)blow(b,4)},{seconds:11})
  assert.equal(again.of('fall').length,1,'it is not thrown down again as soon as it stands')
  const leg=fight(at(60,.1,'legL',1e5))
  assert.equal(leg.of('fall')[0]?.kind,'knee','a leg that is shot through gives way')
  assert.equal(leg.battle.fighters[1].drive.strain.lame.L,1,'and it limps from then on')
  const last=fight(at(60,1,'core',1e5),{seconds:9})
  assert(last.of('fall')[0]?.final,'a beaten mech falls for good');assert.equal(last.of('settled').length,1);assert.equal(last.of('rise').length,0)
  const story=r=>JSON.stringify(r.events)
  assert.equal(story(fight(at(60,4),{seconds:9})),story(flat),'the same fight falls the same way')
}
console.log(`Hits and falls: ${mechs.length} mechs stumble, kneel, fall, get up and go down for good`)
