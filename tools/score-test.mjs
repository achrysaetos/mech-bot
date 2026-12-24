// What plays when, without a page: real duels run through the score, and a mixer that only takes notes.
import assert from 'node:assert/strict'
import * as T from 'three'
import {order, recipes} from '../src/sound/bake.js'
import {Score, ALARMS} from '../src/sound/score.js'
import {Match} from '../src/arena/match.js'
import {Battle} from '../src/combat/battle.js'
import {sky} from '../src/arena/place/weather.js'
import {loadMech, mechIds} from './mechs.mjs'

// Kestrel wears its twin guns here, so that somebody fires a beam.
const crew=async names=>(await Promise.all(names.map(loadMech))).map(m=>m.id==='kestrel'?m.wear({shoulders:'guns'}):m)
const broken=[];console.error=(...x)=>broken.push(x.map(String).join(' '))
const calm=()=>({noises:[],weather:{rain:0,wind:[0,0],flash:0},crowd:{mood:.3}})
function desk(stock,match){
  const played=[],cuts=[],loops={},held=new Set(),note=(name,o)=>{
    // A small gun has nothing to do after its shot.
    if(!stock.has(name)&&/^gun\..*\.after$/.test(name))return null
    assert.ok(stock.has(name),'no sound called '+name)
    const v={name,o,phase:match?.phase,clock:match?.clock,time:match?.battle.time};played.push(v);return v
  }
  return {played,cuts,loops,held,stock,live:true,ear:{x:0,y:20,z:0},has:n=>stock.has(n),play:note,cut(v){cuts.push(v)},
    hold:name=>(assert.ok(stock.has(name),'no loop called '+name),held.add(name),{set(o){loops[name]=o.gain},end(){held.delete(name)}}),listen(){},tempo(){},resound(){},track(){},hush(){},duck(){},daze(){}}
}
const eye={camera:new T.PerspectiveCamera(),pace:1,watch:0}

// `stun` hits everybody who has wound up a gun for a quarter of a second, every other time. `hurt` leaves the first mech
// a fifth of its core, in a round that is over after ten seconds. So no test hangs on how one fight happens to go.
async function duel(names,{seed=7,seconds,hurt=false,stun=false}){
  const mechs=await crew(names),match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:.75}})),seed})
  if(hurt)Object.defineProperty(match,'player',{get:()=>0})
  const mixer=desk(new Map(Object.entries(recipes(order(mechs)))),match),score=new Score(mixer,eye,calm()),events=[],dropped=[],wound=new Map()
  let charges=0
  score.reset(match)
  while(match.phase!=='over'&&match.battle.time<seconds&&!(hurt&&match.phase==='fight'&&match.round===2)){
    for(let i=0;i<2;i++){
      for(const e of match.step()){
        score.event(e);events.push(e)
        if(e.type==='charge')wound.set(e.who+e.weapon,{...e,stop:stun&&++charges%2&&e.windup>.3})
        if(e.type==='fire')wound.delete(e.who+e.weapon)
      }
      for(const e of wound.values())if(e.stop&&match.battle.time-e.time>.25)match.battle.fighters[e.who].stun=.2
      for(const [key,e] of wound)if(match.battle.fighters[e.who].weapons[e.weapon]?.phase!=='windup'){dropped.push(e);wound.delete(key)}
      const f=match.battle.fighters[0],core=hurt&&f.alive&&Object.values(f.zones).find(z=>z.vital)
      if(core)core.hp=core.max*.2
      if(hurt&&match.phase==='fight'&&match.round===1&&match.battle.time>10)match.clock=Math.min(match.clock,1)
    }
    score.update(1/60,match,1/60)
  }
  return {...mixer,events,dropped}
}
const named=(list,name)=>list.filter(v=>v.name.startsWith(name))

const first=await duel(['kestrel','thunderhead'],{seconds:58})
assert.ok(named(first.played,'hit.sear').length,'beams never burn what they strike')
assert.deepEqual(named(first.played,'place.count').filter(v=>v.phase==='ready').map(v=>Math.ceil(v.clock-1e-6)),[3,2,1],'the opening countdown')
assert.ok(named(first.played,'hurt.breach').length,'no plate tears off in this duel')

const second=await duel(['longreach','thunderhead'],{seconds:50,stun:true})
assert.ok(second.dropped.length>2,'nobody winds up a gun')
assert.equal(named(second.cuts,'gun.').length,second.dropped.length,'charges that are stopped go on, or others are cut')

const third=await duel(['kestrel','thunderhead'],{seconds:60,hurt:true}),alarms=named(third.played,'pit.core').map(v=>v.phase)
assert.ok(alarms.includes('fight')&&!alarms.includes('break'),'the core alarm belongs to the fight, not to the break')
assert.ok(third.played.some(v=>v.phase==='break'),'this duel never gets to a break')
assert.ok(!named(third.played,'place.count').some(v=>v.phase==='bell'),'it counts down after the bell')

// The cockpit says when a big gun is loaded again. Drones are none, and they fire all the time.
{
  const mechs=(await crew(['kestrel','thunderhead'])).map((m,i)=>i?m:m.wear({back:'drones'})),battle=new Battle({fighters:[{mech:mechs[0],at:[0,-20]},{mech:mechs[1],at:[0,20],yaw:Math.PI}]}),events=[]
  const match={battle,player:0,phase:'fight',clock:60,round:1,rounds:1,entries:[]},mixer=desk(new Map(Object.entries(recipes(order(mechs)))),match),score=new Score(mixer,eye,calm())
  score.reset(match)
  for(let i=0;i<120*9;i++){for(const e of battle.step([{aim:battle.fighters[1].centre.toArray(),target:1,back:i===60},{}])){score.event(e);events.push(e)}if(i%2)score.update(1/60,match,1/60)}
  assert.ok(events.filter(e=>e.type==='fire'&&e.weapon==='drones').length>10,'the drones never fire');assert.equal(named(mixer.played,'pit.ready').length,0,'the drones say that a gun is loaded')
}

// The stages that the scenes tell, see build/scenes.md. The stands are quiet from the knee to the last blow.
{
  const mechs=await crew(['kestrel','thunderhead']),match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:.75}})),seed:7})
  const mixer=desk(new Map(Object.entries(recipes(order(mechs)))),match),score=new Score(mixer,eye,calm()),quiet=[]
  for(const f of match.battle.fighters)f.drive.spared=true
  score.reset(match)
  const stages={entrance:['dark','arrive','gate','land','ready','end'],break:['down','dock','up'],finish:['fatal','kneel','aim','fire','blow','end'],trophy:['drop','grip','lock','raise','stand','end'],victory:['start']}
  for(const scene in stages)for(const stage of stages[scene]){
    const before=mixer.played.length
    score.event({type:'scene',scene,stage,who:0,at:[0,0,0],time:0});score.update(1/60,match,1/60)
    if(score.held)quiet.push(stage)
    if(scene==='entrance'&&stage!=='end')assert.ok(!named(mixer.played,'place.count').length,'it counts down during an entrance')
    if(!/end|fatal|aim|fire|grip/.test(stage))assert.ok(mixer.played.length>before,scene+' '+stage+' is silent')
  }
  assert.deepEqual(quiet,['kneel','aim','fire'])
  const before=mixer.played.length
  score.event({type:'down',who:1,at:[0,0,0],time:0});score.update(1/60,match,1/60)
  assert.ok(!named(mixer.played.slice(before),'hit.reactor').length,'the loser blows up before the finishing blow')
}

// Armour and machinery, see src/combat/wear.js. The person sits in the first mech.
{
  const mechs=await crew(['kestrel','thunderhead']),match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:.75}})),seed:7}),{battle}=match
  Object.defineProperty(match,'player',{get:()=>0})
  const mixer=desk(new Map(Object.entries(recipes(order(mechs)))),match),score=new Score(mixer,eye,calm()),[me,foe]=battle.fighters
  // What is played for these events, with the clock of the score in `at`.
  const hear=(events,seconds=1/60)=>{
    const from=mixer.played.length
    for(const e of events)score.event({time:battle.time,at:[0,6,0],...e})
    for(let t=0;t<seconds;t+=1/60){const n=mixer.played.length;score.update(1/60,match,1/60);for(const v of mixer.played.slice(n))v.at=score.clock+(v.o?.when||0)}
    return mixer.played.slice(from)
  },names=(events,seconds)=>hear(events,seconds).map(v=>v.name),one=(list,name)=>list.find(v=>v.name===name)
  const wound=(f,works)=>{f.wound(works);battle.step()}
  while(match.phase!=='fight')match.step()
  score.reset(match);hear([],.1)

  // Plate rings, open machinery does not.
  const zone=foe.works.reactor.zone,hit={type:'hit',who:1,by:0,weapon:'guns',struck:zone,zone,side:'front',damage:14}
  assert.ok(names([hit]).includes('hit.hit'),'a shot on armour');foe.zones[zone].plate.front=0
  const bare=names([hit]);assert.ok(bare.includes('hurt.gut')&&!bare.includes('hit.hit'),'a shot that goes in');foe.mend(zone,1)
  assert.ok(names([hit]).includes('hit.hit'),'armour that the crew put back')

  // A shot that meets steel says so, and it is heard.
  const steel=new Battle({fighters:[{mech:mechs[0],at:[0,-30]},{mech:mechs[1],at:[0,60]}],arena:{solids:[{at:[0,0],size:[60,20,4],material:'steel'}]}}),met=[]
  for(let i=0;i<360;i++)met.push(...steel.step([{aim:[0,7,0],primary:i>120,secondary:i>120}]).filter(e=>e.type==='impact'&&e.who===0))
  assert.ok(met.length&&met.every(e=>e.material==='steel'),'no shot tells that it met steel');assert.ok(names(met.slice(0,1)).some(n=>n==='hit.ping'||n==='hit.hit'),'a shot at steel makes no sound')

  // A plate lands after it has torn off, and later from higher up.
  const lands=y=>{const l=hear([{type:'breach',who:1,by:0,zone,side:'front',dir:[0,0,-1],at:[0,y,0]}]);return one(l,'hurt.plate').at-one(l,'hurt.breach').at}
  assert.ok(lands(4)>.4&&lands(12)>lands(4)+.3,'plates hang in the air or fall like stones')
  assert.ok(!names([{type:'breach',who:1,by:0,zone:'head',side:'front',at:[0,9,0],fell:0}],2).includes('hurt.plate'),'a plate lands that never fell')

  // Wear alone makes no sound, whatever fails does.
  for(const f of [me,foe])for(const w of Object.values(f.works))for(const stage of [1,2,3]){
    const l=names([{type:'fail',who:f.id,by:1-f.id,work:w.id,kind:w.spec.kind,zone:w.zone,stage}]).filter(n=>n.startsWith('hurt.')&&n!=='hurt.grate')
    assert.equal(l.length,stage>1?1:0,`${w.id} at stage ${stage}: ${l}`)
  }

  // A jammed gun is struck while it is stuck, and runs home when it is free. A gun that is shot off falls silent.
  for(const lost of [false,true]){
    me.weapons.pike.disabled=false
    const from=mixer.cuts.length,l=hear([{type:'jam',who:0,weapon:'pike',seconds:1.6}]),knocks=named(l,'hurt.knock'),began=one(l,'hurt.jam').at
    assert.ok(knocks.length&&knocks.every(v=>v.at>began&&v.at<began+1.6),'nobody works on the jammed gun')
    me.weapons.pike.disabled=lost
    assert.equal(names([{type:'cleared',who:0,weapon:'pike'}]).includes('hurt.clear'),!lost)
    assert.equal(mixer.cuts.length-from,lost?knocks.length:0,'knocks on a gun that has gone')
  }
  me.weapons.pike.disabled=false
  assert.ok(names([{type:'misfire',who:0,weapon:'guns'}]).includes('hurt.dud'));assert.ok(names([{type:'stutter',who:0,seconds:.5}]).includes('hurt.choke'))
  assert.ok(names([{type:'buckle',who:0,leg:'L',power:1.2}]).includes('hurt.buckle'))

  // A worn knee is heard when weight comes on its leg, and the mech spares it. After the crew it is quiet.
  const step=leg=>hear([{type:'step',who:0,leg}]),level=l=>one(l,'kestrel.step').o.gain
  assert.ok(!named(step('L'),'hurt.').length,'a sound leg grinds')
  wound(me,{'knee.L':.4});const some=one(step('L'),'hurt.knee').o.gain
  wound(me,{'knee.L':.8});assert.ok(one(step('L'),'hurt.knee').o.gain>some+3,'more wear is not louder')
  assert.ok(!named(step('R'),'hurt.').length&&level(step('R'))>level(step('L'))+3,'no limp in the steps')
  wound(me,{'knee.L':1});assert.ok(one(step('L'),'hurt.post'),'a dead leg still sounds like a knee')
  me.mend(me.works['knee.L'].zone,1);battle.step();assert.ok(!named(step('L'),'hurt.').length,'the crew left a grinding knee')

  // A worn turret grates for as long as it turns, and groans when it comes loose.
  const o=foe.drive.offsets[foe.works['motor.gun.R'].spec.turns]
  wound(foe,{'motor.gun.R':1});o.vy=1;o.stuck=true;hear([],.2);assert.ok(mixer.loops['hurt.grate']>-12,'a worn turret turns in silence')
  o.stuck=false;assert.ok(names([]).includes('hurt.loose'),'it comes loose in silence')
  o.vy=o.vp=0;hear([]);assert.ok(mixer.loops['hurt.grate']<-34,'it grates and stands still')

  // One alarm at a time: the next one waits, or cuts the last one off.
  const cut=mixer.cuts.length;for(const z of Object.values(me.zones))if(z.vital)z.hp=z.max*.1
  const storm=[]
  for(let i=0;i<40;i++)storm.push(...hear([[{type:'overheat',who:0}],[{type:'cooled',who:0}],[{type:'fail',who:0,by:1,work:'gyro',kind:'gyro',stage:2+i%2}]][i%3],.21+i%4*.13))
  const spoken=storm.filter(v=>v.name.slice(4) in ALARMS)
  assert.ok(new Set(spoken.map(v=>v.name)).size>2,'too few alarms to talk over each other')
  spoken.forEach((v,i)=>{const next=spoken[i+1];if(next&&next.at<v.at+ALARMS[v.name.slice(4)][1]-.02)assert.ok(mixer.cuts.indexOf(v)>=cut,`${next.name} talks over ${v.name}`)})
}

// The machines on the back: each act has its sound, and the engines and the core run for as long as they burn.
for(const [back,act,sound,loop,level] of [['leapjets',{type:'leap'},'jets.leap','jets.roar','burn'],['sidejets',{type:'kick',way:1},'jets.kick'],['overdrive',{type:'overdrive',on:true},'jets.spool','jets.whine','wild']]){
  const [mech,foe]=await crew(['stiletto','thunderhead']),mechs=[mech.wear({back}),foe],match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:.5}})),seed:7}),{battle}=match,s=battle.fighters[0].system(back)
  const mixer=desk(new Map(Object.entries(recipes(order(mechs)))),match),score=new Score(mixer,eye,calm()),hear=events=>{
    const from=mixer.played.length
    for(const e of events)score.event({time:battle.time,who:0,at:[0,6,0],...e})
    score.update(1/60,match,1/60)
    return mixer.played.slice(from).map(v=>v.name)
  }
  while(match.phase!=='fight')match.step()
  score.reset(match);hear([]);assert.ok(hear([act]).includes(sound),back+' is silent')
  if(back==='leapjets')assert.ok(hear([{type:'touchdown',power:1}]).includes('jets.touchdown'),'it lands in silence')
  if(!loop)continue
  s[level]=1;hear([]);assert.ok(mixer.loops[loop]>-12,loop);s[level]=0;hear([]);assert.ok(mixer.loops[loop]<-34,loop+' never stops')
}

// Two hands that burn at once are two sounds, and each stops with its own gun.
{
  const [mech]=await crew(['thunderhead']),mechs=[mech.wear({right:'flamethrower',left:'cutter'}),mech],match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:.5}})),seed:7}),{battle}=match
  const mixer=desk(new Map(Object.entries(recipes(order(mechs)))),match),score=new Score(mixer,eye,calm()),burns=()=>[...mixer.held].filter(n=>n.endsWith('.burn')).sort()
  // Both fire twelve times a second for half a second, then only the flamethrower, then neither.
  const burn=(guns,seconds)=>{
    const from=mixer.played.length
    for(let t=0;t<seconds;t+=1/12){for(const weapon of guns)score.event({type:'fire',who:0,weapon,time:battle.time,at:[0,6,0]});for(let i=0;i<10;i++)battle.step();for(let i=0;i<5;i++)score.update(1/60,match,1/60)}
    return mixer.played.slice(from).map(v=>v.name).filter(n=>/cutter|flamethrower/.test(n))
  }
  while(match.phase!=='fight')match.step()
  score.reset(match)
  assert.deepEqual(burn(['flamethrower','cutterL'],.5).sort(),['gun.cutter.shot','gun.flamethrower.shot'],'each starts once');assert.deepEqual(burns(),['gun.cutter.burn','gun.flamethrower.burn'])
  assert.deepEqual(burn(['flamethrower'],.5),['gun.cutter.after'],'the laser is off');assert.deepEqual(burns(),['gun.flamethrower.burn'])
  assert.deepEqual(burn([],.5),['gun.flamethrower.after'],'the flame is off');assert.deepEqual(burns(),[])
  burn(['flamethrower','cutterL'],.2);score.stop();assert.deepEqual(burns(),[],'a fight that ends goes silent')
}

// The first visit to the garage has no fight to take sounds from.
{
  const all=recipes(order([]))
  for(const id of mechIds())for(const what of ['step','creak','wake','dead'])assert.ok(all[id+'.'+what],`no ${id}.${what} in the garage`)
}

// Every strike over the sea is one thunder, at any frame rate and in slow motion.
for(const [fps,pace] of [[30,1],[60,1],[120,1],[60,.25]]){
  const place=calm(),mixer=desk(new Map(Object.entries(recipes(order([]))))),score=new Score(mixer,eye,place),air=sky({root:new T.Group(),far:new T.Group(),software:true})
  let strikes=0,dark=9
  air.go(2,17)
  for(let i=0;i<120*fps;i++){
    air.update(pace/fps,1/fps);place.weather=air.weather;score.scenery(1/fps)
    if(air.weather.flash>.12){if(dark>2)strikes++;dark=0}else dark+=1/fps
  }
  assert.ok(strikes>2,'no storm to listen to');assert.equal(named(mixer.played,'place.thunder').length,strikes,`thunder at ${fps} pictures a second, pace ${pace}`)
}
assert.deepEqual(broken,[],'moments that failed')
console.log('Beams, charges, countdowns, alarms, broken machinery and thunder OK')
