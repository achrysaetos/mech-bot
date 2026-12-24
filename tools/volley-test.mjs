// What flies must end where the battle says it ends, and leave nothing behind. No browser.
import assert from 'node:assert/strict'
import {existsSync, readFileSync} from 'node:fs'
import {Group, PerspectiveCamera} from 'three'
import {Match} from '../src/arena/match.js'
import {flight} from '../src/flight/flight.js'
import {ROUNDS, roundOf} from '../src/flight/rounds.js'
import {SMOKE} from '../src/flight/tubes.js'
import {MODELS} from '../src/flight/models.js'
import * as crane from '../src/arsenal/numbers.js'
import {loadMech, mechIds} from './mechs.mjs'

const mechs=await Promise.all(mechIds().map(loadMech)),camera=new PerspectiveCamera(50,1.6,.1,900)
camera.position.set(0,30,110);camera.lookAt(0,5,0);camera.updateMatrixWorld()
const glows=[],pipeline={glow:(at,color,power,radius)=>glows.push([...at.toArray(),power,radius])}
const pass=[],listed=readFileSync('src/arena/layers.js','utf8')
const check=(name,fn)=>{fn();pass.push(name)}

for(const [name,round] of Object.entries(ROUNDS))check('round '+name,()=>{
  for(const part of [round.body,round.sheds?.body])assert.ok(!part||MODELS[part],name+' needs the model '+part)
  // A layer of its own has to be there, and to be in the list of layers. That list only loads in a page.
  if(round.own||round.layer)assert.ok(existsSync('src/arena/fx/'+round.layer+'.js')&&listed.includes(`'./fx/${round.layer}.js'`)&&new RegExp(`^  ${round.layer},?$`,'m').test(listed),name+' needs the layer '+round.layer)
  assert.ok(round.tracer||round.motor||round.beam||round.layer,name+' would be invisible')
})
check('every weapon that names its round names one that exists',()=>{for(const s of [...mechs.flatMap(m=>Object.values(m.weapons)),...Object.values(crane).map(g=>g.weapon)])assert.ok(!s.round||ROUNDS[s.round],'no round is called '+s.round)})

// Whether this shot leaves smoke. A motor needs a moment before it does, and a muzzle against a wall leaves none.
const smoking=(match,shot,time)=>{const {smoke,motor}=roundOf(match.battle.fighters[shot.who].mech.weapons[shot.weapon]);return smoke&&time-shot.time>(motor?motor.lights+.02:0)}
const reaches=({rows,count},at)=>{
  for(let i=0;i<count*20;i+=20)for(const end of [i,i+4])if(rows[i+11]===SMOKE&&Math.hypot(rows[end]-at[0],rows[end+1]-at[1],rows[end+2]-at[2])<.02)return true
  return false
}
// A fight of all five, seen at `rate` pictures a second.
function fight(rate,seconds){
  const layer=flight({root:new Group(),pipeline}),match=new Match({entries:mechs.map(mech=>({mech,pilot:{skill:.7}})),seed:4})
  layer.reset(match)
  const fired=new Map(),most={tubes:0,trails:0};let spent=0,pictures=0,ended=0
  for(let tick=0;tick<120*seconds;tick++){
    const ends=[]
    for(const e of match.step()){
      if(e.type==='fire')for(const id of e.shots??[e.shot])fired.set(id,e)
      layer.event(e,match)
      if((e.type==='impact'||e.type==='fade')&&e.at[1]>.4&&fired.has(e.shot)&&smoking(match,fired.get(e.shot),e.time))ends.push(e.at)
      if(e.type==='impact'||e.type==='fade')ended++
    }
    if(ends.length){layer.update(0,match);layer.face(camera);for(const at of ends)assert.ok(reaches(layer.clouds,at),'a trail stops short of the impact at '+at)}
    if(tick%Math.round(120/rate))continue
    const t=performance.now();layer.update(1/rate,match);layer.face(camera);spent+=performance.now()-t;pictures++
    const {busy,clouds}=layer
    assert.equal(busy.shots,match.battle.shots.filter(s=>fired.has(s.id)).length,'a shot is missing or never went away')
    most.tubes=Math.max(most.tubes,clouds.count);most.trails=Math.max(most.trails,busy.trails)
    for(let i=0;i<clouds.count*20;i++)assert.ok(Number.isFinite(clouds.rows[i]),'a tube has no place')
  }
  return {match,layer,most,ended,ms:spent/pictures}
}
for(const rate of [60,12])check('a fight at '+rate+' pictures a second',()=>{
  const {match,layer,most,ended,ms}=fight(rate,45)
  assert.ok(ended>200,'only '+ended+' shots landed')
  assert.ok(most.tubes<layer.clouds.most,'the pool of tubes ran out')
  console.log(`${rate}/s: ${ended} shots landed, at most ${most.trails} trails and ${most.tubes} pieces of smoke, ${ms.toFixed(2)} ms a picture`)
  // Ten quiet seconds: every pool is empty again.
  match.battle.shots.length=0
  for(let i=0;i<600;i++){match.battle.time+=1/60;layer.update(1/60,match)}
  layer.face(camera)
  assert.deepEqual(layer.busy,{shots:0,trails:0,tubes:0})
})
check('glow',()=>{assert.ok(glows.length>1000);assert.ok(glows.every(g=>g.every(Number.isFinite)))})
console.log(pass.length+' checks passed')
