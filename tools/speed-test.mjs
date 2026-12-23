// The part of src/speed/ that needs no browser: how the pacer answers to different graphics cards.
import assert from 'node:assert/strict'
import {pacer, GOAL, LATE} from '../src/speed/pacer.js'
import {LEVELS, WAYS} from '../src/speed/quality.js'
import {log} from '../src/speed/log.js'

const HZ60=1000/60
// A card that needs `full` ms for a whole picture, and tells how long it took. `load(i)` is how much
// heavier picture `i` is.
function play(way,{full,screen=HZ60,tells=true,load=()=>1,pictures=3000}){
  let ms=0,told=[]
  const seen=[],p=pacer(tells?{time:draw=>draw(),answers:()=>told.splice(0)}:null,way)
  for(let i=0;i<pictures;i++){
    p.draw(()=>{ms=full*load(i)*way.cost(p.scale);told.push(ms)})
    p.frame(Math.ceil(ms/screen-1e-9)*screen);seen.push({ms,scale:p.scale})
  }
  return {scale:p.scale,seen,last:seen.at(-1).ms,changes:seen.filter((s,i)=>i&&s.scale!==seen[i-1].scale).length}
}
for(const [id,way] of Object.entries(WAYS)){
  const say=text=>id+': '+text
  assert.equal(way.cost(1),1,say('the cost is a share of the whole picture'))
  assert.equal(play(way,{full:12}).scale,1,say('a fast card keeps every pixel'))
  const slow=play(way,{full:21})
  assert.ok(slow.last<LATE&&slow.last>GOAL-2.5,say('a slow card ends near the goal, not at '+slow.last))
  assert.ok(slow.seen.findIndex(s=>s.ms<HZ60)<90,say('it is smooth within a second and a half'))
  assert.ok(slow.changes<=4,say('the size does not hunt: '+slow.changes+' changes'))
  assert.equal(play(way,{full:12,screen:1000/30}).scale,1,say('a 30 Hz screen keeps every pixel'))
  assert.equal(play(way,{full:200}).scale,way.least,say('there is a floor'))
  // Smoke fills the picture for ten seconds, then it clears.
  const smoke=play(way,{full:12.4,load:i=>i>600&&i<1200?1.7:1})
  assert.ok(smoke.seen[1100].scale<.8&&smoke.scale>.85,say('the picture is sharp again once the smoke has cleared: '+smoke.scale))
  assert.ok(smoke.changes<=10,say('and gets there without hunting: '+smoke.changes+' changes'))
  assert.equal(play(way,{full:12,load:i=>i%200?1:10}).scale,1,say('a slow picture now and then changes nothing'))
  // Without the timer only late pictures tell.
  assert.equal(play(way,{full:14,tells:false}).scale,1)
  const blind=play(way,{full:28,tells:false})
  assert.ok(blind.scale<.9&&blind.scale>=way.least,say('a slow card draws fewer pixels'))
  const thirty=play(way,{full:14,screen:1000/30,tells:false}).seen
  assert.ok(thirty.filter(s=>s.scale===1).length>thirty.length*.85,say('on a 30 Hz screen it tries in vain now and then, and goes back'))
}

const names=Object.keys(LEVELS.medium).sort().join()
for(const [id,level] of Object.entries(LEVELS))assert.equal(Object.keys(level).sort().join(),names,id+' sets the same switches as medium')

const book=log()
for(let i=0;i<600;i++){if(i===300)book.event({type:'down'});book.frame(i===301?90:HZ60,4,i/60,1)}
const ran=book.read()
assert.equal(ran.pictures,600);assert.equal(ran.gap.middle,17);assert.equal(ran.late.length,1)
console.log('Speed: pacing, levels and the log checked')
