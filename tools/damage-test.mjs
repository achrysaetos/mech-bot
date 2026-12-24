// Battle damage without a browser: whole fights with real bodies, repairs and saved damage.
//   node tools/damage-test.mjs [seed] [a,b] [luck]
// `luck` stands for all that the pictures leave to chance. A run prints its own, so that it can be repeated.
import assert from 'node:assert/strict'
import {Group, Vector3} from 'three'
import './assets.mjs'
import {Match} from '../src/arena/match.js'
import {MechView} from '../src/mech/view.js'
import {Shell} from '../src/damage/shell.js'
import {reach} from '../src/damage/survey.js'
import {loadMech} from './mechs.mjs'

const [seed='5',pair='kestrel,thunderhead',luck=Math.floor(Math.random()*1e9)]=process.argv.slice(2),clock=performance.now.bind(performance)
console.log('luck',luck)
// The same dice, and a clock that moves by itself: the cutting of metal stops when its time is up.
let dice=0,now=0
Math.random=()=>{dice=dice+0x6d2b79f5|0;let t=Math.imul(dice^dice>>>15,1|dice);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
performance.now=()=>now+=.7
const {Body}=await import('../src/arena/wreck.js'),{Gas,FLAME,PUFF}=await import('../src/arena/gas.js'),{effects,OIL}=await import('../src/arena/effects.js'),{Rows}=await import('../src/arena/particles.js')

const mechs=await Promise.all(pair.split(',').map(loadMech))
const same=(a,b,what)=>{for(let i=0;i<b.length;i++)if(a[i]!==b[i])assert.fail(what+' differs at '+i+': '+a[i]+' instead of '+b[i])}
function stage(match){
  const bursts={},root=new Group(),fires=[],keep=list=>{const x={x:0,y:0,z:0,power:0};list.push(x);return x},lamps=[],fx={match,lamp:()=>keep(lamps),gas:{hold:()=>keep(fires)},shimmer:{heat(...at){bursts.haze=(bursts.haze||0)+1;assert(at.every(Number.isFinite),'heat haze at no place')}},burst(kind,at){bursts[kind]=(bursts[kind]||0)+1;assert(Number.isFinite(at.x+at.y+at.z),kind+' at no place')},
    fluid(kind,at,v){bursts.fluid=(bursts.fluid||0)+1;assert(kind.drop&&Number.isFinite(at.x+at.y+at.z+v.x+v.y+v.z),'oil at no place')},spit(at,v){bursts.case=(bursts.case||0)+1;assert(Number.isFinite(at.x+at.y+at.z+v.x+v.y+v.z),'a case at no place')},
    ...Object.fromEntries(['light','spray','shards'].map(kind=>[kind,(...a)=>{bursts[kind]=(bursts[kind]||0)+1;assert(a.filter(n=>typeof n==='number').every(Number.isFinite),kind+' at no place')}]))}
  return {bursts,root,fires,lamps,bodies:match.battle.fighters.map(fighter=>{
    const view=new MechView(fighter.mech);root.add(view.root)
    return new Body(fighter,view,{lamp:null,root:new Group(),update(){}},fx)
  })}
}
const sound=body=>{
  body.work()
  const {hull,view,zones}=body,{shell,facts}=hull,{mech}=view
  if(!shell)return
  const total=view.names.length+view.spares.length,{index,position,bone,used}=shell
  for(let i=0;i<used;i++){const v=index[i];if(!Number.isFinite(position[v*3]+position[v*3+1]+position[v*3+2])||bone[v*4]>=total)assert.fail('bad vertex '+v)}
  for(let i=0;i<used;i+=3)if(index[i]!==index[i+1])assert(bone[index[i]*4]===bone[index[i+1]*4]&&bone[index[i]*4]===bone[index[i+2]*4],'a triangle hangs on two bones')
  // Nothing hangs in the air: neither pieces that lost what held them, nor what sat on a lost arm.
  const cut=facts.pieces.map(({id,part})=>+(shell.owned[id].gone||view.hidden.has(part)||view.loose.has(part)||shell.boneOf(id)>=view.names.length)),held=reach(facts.links,facts.roots,cut)
  const free=facts.pieces.filter(p=>!cut[p.id]&&!held[p.id])
  assert(free.reduce((sum,p)=>sum+p.area,0)<.6,mech.id+' has metal without support: '+[...new Set(free.map(p=>p.part))])
  for(const x of [...hull.ropes,...hull.swings])assert(!view.hidden.has(x.part)||x.stump!==undefined,'something hangs on '+x.part+', which is not there')
  // A piece that was cut through with its limb belongs to both ends.
  const here=x=>shell.boneOf(x.on)<view.names.length||hull.stumps.some(s=>s.part===x.part&&s.bone===shell.boneOf(x.on))
  for(const x of [...hull.ropes,...hull.leaks])if(x.on!==undefined)assert(!shell.owned[x.on].gone&&here(x),'a cable or a fire on metal that is gone: '+x.part)
  const off=new Set(Object.values(zones).filter(z=>z.gone&&z.parts.some(p=>p.name.startsWith('upperarm'))).flatMap(z=>z.parts.map(p=>mech.parts[p.name].joint)))
  for(const z of Object.values(zones))if(!z.gone)for(const p of body.shown(z))for(let j=mech.parts[p.name].joint;j;j=mech.joints[j].parent)assert(!off.has(j),z.name+' is there without its arm')
}
// The thinner bodies for far away are made again when the index changes, and must hear of every plate that comes loose.
{
  const {hang}=Shell.prototype
  Shell.prototype.hang=function(ids,bone){
    const {index}=this.geometry,{version}=index
    hang.call(this,ids,bone);assert(index.version>version,'a plate came loose, and the thinner bodies do not know')
  }
}
const whole=body=>{
  const {shell}=body.hull,{base}=shell
  same(shell.index,base.index.array,'index');same(shell.bone,base.attributes.skinIndex.array,'bone')
  assert.equal(shell.index.subarray(base.index.count).findIndex(n=>n),-1,'triangles left over after repairs')
  assert.equal(body.hull.free.length,body.view.spares.length,'bones still in use after repairs')
  assert.equal(shell.grafts.size,0,'cables left over after repairs')
  assert.equal(body.view.loose.size,0);assert.equal(body.pieces.length,0)
}

dice=+luck;now=0
const match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:.7}})),seed:+seed}),{bursts,fires,lamps,bodies}=stage(match)
const cost={event:[],update:[]},time=(list,f,what)=>{const t=clock();f();const ms=clock()-t;list.push([ms,what])}
let ticks=0,hits=0,real=0,over=0
while(over<120*8&&ticks++<120*400){
  for(const e of match.step()){
    time(cost.event,()=>{for(const b of bodies)b.event(e,match)},e.type+' '+(e.zone??'')+' '+(e.weapon??''))
    if(e.type==='hit'&&e.weapon&&match.battle.fighters[e.by]?.weapons[e.weapon]){
      hits++
      if(e.surface){real++;assert(e.surface.at.every(Number.isFinite)&&Math.abs(new Vector3(...e.surface.normal).length()-1)<1e-3)}
    }
  }
  if(ticks%2===0)time(cost.update,()=>{for(const b of bodies)b.update(1/60)},'')
  if(match.phase==='over')over++
}
const worst=l=>l.sort((a,b)=>b[0]-a[0]).slice(0,5).map(([ms,w])=>ms.toFixed(1)+' '+w).join(', '),mean=l=>(l.reduce((s,[ms])=>s+ms,0)/l.length).toFixed(2)
console.log('seed',seed,Math.round(match.battle.time)+' s,',hits,'hits,',real,'on real armour')
bodies.forEach((b,i)=>{
  sound(b)
  const {hull}=b,stages=[0,0,0,0,0];for(const p of hull.plates)stages[p.stage]++
  console.log(b.view.mech.id,JSON.stringify({plates:{whole:stages[0],bent:stages[1],holed:stages[2],hanging:stages[3],gone:stages[4]},marks:hull.scars.list.length,pieces:b.pieces.length,ropes:hull.ropes.length,bones:hull.free.length,
    lost:Object.values(b.zones).filter(z=>z.gone||z.lost).map(z=>z.name),room:hull.shell&&+(hull.shell.used/hull.shell.index.length).toFixed(2)}))
})
console.log('events: mean',mean(cost.event.filter(c=>c[0]>.05)),'ms, worst',worst(cost.event));console.log('updates: mean',mean(cost.update),'ms, worst',worst(cost.update));console.log('effects',JSON.stringify(bursts))
assert(real/hits>.9,'most hits must find the armour')
// Fires burn where the damage says so, at a size that fits a mech, and nowhere else.
const burning=fires.filter(f=>!f.over)
assert.equal(burning.length,bodies.reduce((n,b)=>n+b.hull.leaks.filter(l=>l.kind==='fire').length,0),'one flame for each burning wound')
for(const f of burning)assert(Number.isFinite(f.x+f.y+f.z)&&f.y>=0&&f.size>0&&f.size<6&&f.left>=0&&f.left<=1,'a flame at no place')
assert(fires.length>=3,'the loser burns')
assert.equal(lamps.filter(l=>l.power>0).length,bodies.reduce((n,b)=>n+Math.min(2,b.fires.size+!!b.ailing.glow),0),'the largest fires give light')

// Saved damage comes back on another body in the same shape.
for(const [i,b] of bodies.entries()){
  const text=JSON.stringify(b.save()),other=stage(new Match({entries:mechs.map(mech=>({mech})),seed:+seed})).bodies[i]
  other.load(JSON.parse(text));sound(other)
  const off=body=>new Set([...body.hull.plates.filter(p=>p.stage>3).flatMap(p=>p.pieces),...body.hull.log.flatMap(l=>l.also??[])]),gone=body=>{const plates=off(body);return body.hull.shell.owned.map((o,id)=>o.gone&&!plates.has(id)?id:-1).filter(id=>id>=0).join()},stages=body=>body.hull.plates.map(p=>Math.min(p.stage,2)+(p.stage>3)).join('')
  assert.equal(gone(other),gone(b));assert.equal(stages(other),stages(b))
  assert.equal(JSON.stringify(other.save().hull.marks.length),JSON.stringify(b.save().hull.marks.length))
  console.log(mechs[i].id,'saves',Math.round(text.length/1024)+' KiB')
  for(const z of Object.keys(other.zones))other.mend(z)
  other.update(1/60);whole(other)
}
// A new part is clean, however black its neighbours are.
for(const {hull,view} of bodies){
  const {scars}=hull,part=hull.index.head??0,box=hull.facts.byPart[view.names[part]][0].box,at=box.getCenter(new Vector3()).toArray()
  const [x,y,z]=at.map((n,i)=>Math.floor((n-scars.low.getComponent(i))/scars.fs[i])),soot=k=>scars.field.image.data[(x+scars.fd[0]*(y+scars.fd[1]*z))*4+k]
  scars.add({part,at,r:1,wide:2,soot:1,strip:1,mark:false});assert(soot(0)>50)
  hull.mend([view.names[part]]);assert(soot(0)>50&&soot(2)===0,'a new part starts clean')
  scars.add({part,at,r:1,wide:2,soot:1,strip:1,mark:false});assert(soot(2)>50,'and gets dirty again')
}
// A gun that was shot off and comes back is in the hand again.
for(const b of bodies){
  const {fighter}=b,id=fighter.hand?.home
  if(!id||!fighter.alive)continue
  const right=fighter.mech.hand===fighter.mech.hands.R;b.mend(fighter.mech.hand.zone);b.event({type:'zone',who:fighter.id,by:null,zone:id,sheds:true,at:[0,5,0]},match);assert.equal(right?b.gun():null,null);assert(b.zones[id].gone)
  fighter.hand.gun=null;match.battle.rearm(fighter);b.update(1/60)
  assert((!right||b.gun())&&b.shown(b.zones[id]).length===b.zones[id].parts.length,'the new gun is there')
}
// What burned on an arm before it came off burns on at its own end of the cut, and what the arm carries goes with it.
for(const b of bodies)for(const side of ['L','R']){
  const {hull,zones,fighter:{hand}}=b,part='upperarm.'+side,up=new Vector3(0,1,0),arm=zones['arm'+side]
  for(const z of Object.keys(zones))b.mend(z)
  hull.leaks=[]
  for(const id of hull.ids(part).slice(0,12))hull.leak(part,hull.facts.pieces[id].box.getCenter(new Vector3()),up,'oil',.5,{on:id})
  b.event({type:'zone',who:b.fighter.id,by:null,zone:arm.name,sheds:true,at:[0,5,0]},match);b.update(1/60);b.work()
  assert(arm.gone&&hull.leaks.some(l=>l.rides));sound(b)
}
for(const b of bodies){for(const z of Object.keys(b.zones))b.mend(z);whole(b);sound(b)}
// The rules and the steel say the same: a side that is broken open loses its plates, and only that side. What is
// behind it shows how it is, and a mended mech shows nothing of all that.
{
  const match=new Match({entries:mechs.map(mech=>({mech})),seed:+seed}),{battle}=match,{bodies}=stage(match),run=(b,s)=>{for(let i=0;i<s*60;i++)b.update(1/60)}
  for(const [i,b] of bodies.entries()){
    const {fighter:f,hull,ailing}=b,{core}=b,rules=f.zones[core.name],own=core.plates.filter(p=>!p.inner&&!/barrel|tube/.test(p.part)),on=side=>own.filter(p=>p.side===side&&p.stage<3)
    b.update(1/60)
    const before=Object.fromEntries(['front','side','rear','top'].map(s=>[s,on(s).length])),at=f.drive.locate(f.works.reactor.spec.joint,f.works.reactor.spec.at),dir=f.drive.heading('base',[0,0,-1])
    at.addScaledVector(dir,-3);rules.plate.front=0
    b.event({type:'breach',who:f.id,by:1-i,zone:core.name,side:'front',at:at.toArray(),dir:dir.toArray()},match);run(b,5)
    assert(before.front&&on('front').every(p=>!p.thin&&p.stage===2),'the plates in front are gone, or blown open where they carry the mech')
    // A plate that lay on one of these went with it.
    for(const s of ['side','rear','top'])assert(on(s).length>=before[s]*.5,'the plates on the other sides are still there: '+s)
    assert(hull.scars.list.every(w=>!w.sore),'machinery that is sound shows nothing')
    f.wound(Object.fromEntries(Object.keys(f.works).map(id=>[id,1])));battle.step(1/120);run(b,3)
    const works=Object.values(f.works).filter(w=>!f.stowed.has(w.zone))
    assert.equal(ailing.sores.size,works.length,'every broken piece shows');assert(works.every(w=>ailing.sores.get(w.id).leak),'at a place on the mech')
    assert(ailing.sores.get('reactor').open&&ailing.power<.8&&b.fires.size===1,'a dead reactor burns in the open chest, and the lamps are low')
    // The hole stays where it is while its side is open, however thin the other plates get.
    for(const z of Object.values(f.zones))for(const s in z.plate)if(z.plate[s]>0)z.plate[s]=1
    ailing.stale=true;run(b,1);const {side,open}=ailing.sores.get('reactor');assert(open&&side==='front','the hole in front of the reactor closes, and opens again at the '+side)
    assert(ailing.sight<.8||ailing.sight>=0);assert(works.filter(w=>/hip|knee|ankle/.test(w.spec.kind)).every(w=>hull.ropes.includes(ailing.sores.get(w.id).hose)),'burst hoses hang from the legs')
    for(const {runs,oil,k} of [...ailing.sores.values()].filter(s=>/hip|knee|ankle/.test(s.kind)))assert(runs.length&&oil>k&&runs.every(w=>w.sore),'oil runs down from an open joint')
    sound(b)
    for(const z of Object.keys(f.zones)){f.mend(z,1);b.mend(z)}
    battle.step(1/120);b.update(1/60);b.update(1/60)
    assert.equal(ailing.sores.size,0);assert.equal(ailing.power,1);assert.equal(hull.leaks.length,0);assert(Object.values(b.zones).every(z=>(z.lit??1)===1),'the lamps are on again')
    assert(hull.plates.every(p=>p.stage===0)&&hull.scars.list.every(w=>!w.sore));b.pieces.slice().forEach(p=>b.clear(p));whole(b)
  }
}
// A side without plates of its own is torn open too: most heads have one.
for(const b of bodies){
  const {fighter:f,hull}=b,bare=['front','side','rear','top'].filter(side=>f.zones.head.plate?.[side]!==undefined&&!b.zones.head.plates.some(p=>p.side===side&&!p.inner))
  for(const side of bare){
    const e={type:'breach',who:f.id,by:1-f.id,zone:'head',side,at:f.middle.toArray(),dir:[0,0,-1]},torn=()=>hull.scars.list.filter(w=>w.kind===3).length,before=torn()
    b.event(e,match);hull.work();assert(e.fell===0&&torn()>before,'the head of '+f.mech.id+' is open and looks whole: '+side)
  }
  b.mend('head')
}
// Nothing stays in the arena when the match is over.
const root=bodies[0].view.root.parent
for(const b of bodies){b.dispose();b.view.dispose()}
assert.equal(root.children.length,0,'left in the arena');assert([...fires,...lamps].every(f=>f.over),'something still burns')
// However thick the smoke, a fire that is held keeps burning until it is told to stop.
{
  const gas=new Gas(20),smoke=n=>{for(let i=0;i<n;i++)gas.add(PUFF,0,1,0,0,0,0)},burning=()=>{let n=0;for(let k=0;k<gas.rows.count;k++)if(gas.rows.data[k*(gas.rows.data.length/20)+24])n++;return n}
  smoke(9);const a=gas.hold(FLAME),b=gas.hold(FLAME);smoke(95);gas.step(.1);assert.equal(burning(),2,'smoke puts out a fire')
  a.over=true;gas.step(.1);smoke(45);assert.equal(burning(),1);b.over=true;gas.step(.1);assert.equal(burning()+gas.held.size,0)
}
// However much runs out, a puddle lies there until it has dried, and sparks find room between the drops.
{
  const fx=effects({software:false,pipeline:{flash(){}},weather:{wet:0}}),next=Rows.prototype.next;let lost=0
  Rows.prototype.next=function(){if(this.count===this.most)lost++;return next.call(this)}
  const match={battle:{fighters:[]}},at=new Vector3(),v=new Vector3(0,.2,0)
  for(let i=0;i<60*20;i++){at.set(Math.random()*60,3,Math.random()*60);fx.fluid(OIL,at,v,60,6);fx.update(1/60,match)}
  Rows.prototype.next=next;assert.equal(lost,0,'oil or puddles vanish at once')
}
console.log('damage ok')
