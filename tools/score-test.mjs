// What plays when, without a page: real duels run through the score, and a mixer that only takes notes.
import assert from 'node:assert/strict'
import * as T from 'three'
import {order, recipes} from '../src/sound/bake.js'
import {Score} from '../src/sound/score.js'
import {Match} from '../src/arena/match.js'
import {sky} from '../src/arena/place/weather.js'
import {loadMech, mechIds} from './mechs.mjs'

const broken=[];console.error=(...x)=>broken.push(x.map(String).join(' '))
const calm=()=>({noises:[],weather:{rain:0,wind:[0,0],flash:0},crowd:{mood:.3}})
function desk(stock,match){
  const played=[],cuts=[],note=(name,o)=>{
    // A small gun has nothing to do after its shot.
    if(!stock.has(name)&&/^gun\..*\.after$/.test(name))return null
    assert.ok(stock.has(name),'no sound called '+name)
    const v={name,o,phase:match?.phase,clock:match?.clock,time:match?.battle.time};played.push(v);return v
  }
  return {played,cuts,stock,live:true,ear:{x:0,y:20,z:0},has:n=>stock.has(n),play:note,cut(v){cuts.push(v)},
    hold:name=>(assert.ok(stock.has(name),'no loop called '+name),{set(){},end(){}}),listen(){},tempo(){},resound(){},track(){},hush(){},duck(){},daze(){}}
}
const eye={camera:new T.PerspectiveCamera(),pace:1,watch:0}

// `stun` hits everybody who has wound up a gun for a quarter of a second, every other time. `hurt` leaves the first mech
// a fifth of its core, in a round that is over after ten seconds. So no test hangs on how one fight happens to go.
async function duel(names,{seed=7,seconds,hurt=false,stun=false}){
  const mechs=await Promise.all(names.map(loadMech)),match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:.75}})),seed})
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
assert.ok(first.events.some(e=>e.type==='impact'&&e.material==='steel'),'no shot tells that it met steel')

const second=await duel(['longreach','thunderhead'],{seconds:50,stun:true})
assert.ok(second.dropped.length>2,'nobody winds up a gun')
assert.equal(named(second.cuts,'gun.').length,second.dropped.length,'charges that are stopped go on, or others are cut')

const third=await duel(['kestrel','thunderhead'],{seconds:60,hurt:true}),alarms=named(third.played,'pit.core').map(v=>v.phase)
assert.ok(alarms.includes('fight')&&!alarms.includes('break'),'the core alarm belongs to the fight, not to the break')
assert.ok(third.played.some(v=>v.phase==='break'),'this duel never gets to a break')
assert.ok(!named(third.played,'place.count').some(v=>v.phase==='bell'),'it counts down after the bell')

// The stages that the scenes tell, see build/scenes.md. The stands are quiet from the knee to the last blow.
{
  const mechs=await Promise.all(['kestrel','thunderhead'].map(loadMech)),match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:.75}})),seed:7})
  const mixer=desk(new Map(Object.entries(recipes(order(mechs)))),match),score=new Score(mixer,eye,calm()),quiet=[]
  for(const f of match.battle.fighters)f.drive.spared=true
  score.reset(match)
  const stages={entrance:['dark','arrive','gate','land','ready','end'],break:['down','dock','up'],finish:['fatal','kneel','aim','fire','blow','end'],trophy:['drop','grip','lock','raise','end'],victory:['start']}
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
console.log('Beams, charges, countdowns, alarms and thunder OK')
