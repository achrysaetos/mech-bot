// The part of src/speed/ that needs no browser: how the pacer answers to different graphics cards.
import assert from 'node:assert/strict'
import {pacer, GOAL, LATE, LEAST} from '../src/speed/pacer.js'
import {LEVELS} from '../src/speed/quality.js'
import {log} from '../src/speed/log.js'

const HZ60=1000/60
// A card that needs `pixels` ms for a full picture on top of `fixed` ms, and tells how long it took.
// `load(i)` is the share of that which picture `i` needs.
function play({fixed=3,pixels,screen=HZ60,tells=true,load=()=>1,pictures=3000}){
  let ms=0,told=[]
  const seen=[],p=pacer(tells?{time:draw=>draw(),answers:()=>told.splice(0)}:null)
  for(let i=0;i<pictures;i++){
    p.draw(()=>{ms=fixed+pixels*load(i)*p.scale**2;told.push(ms)})
    p.frame(Math.ceil(ms/screen-1e-9)*screen);seen.push({ms,scale:p.scale})
  }
  return {scale:p.scale,seen,last:seen.at(-1).ms,changes:seen.filter((s,i)=>i&&s.scale!==seen[i-1].scale).length}
}
assert.equal(play({pixels:9}).scale,1,'a fast card keeps every pixel')
const slow=play({pixels:18})
assert.ok(slow.last<LATE&&slow.last>GOAL-2.5,'a slow card ends near the goal, not at '+slow.last)
assert.ok(slow.seen.findIndex(s=>s.ms<HZ60)<90,'it is smooth within a second and a half')
assert.ok(slow.changes<=3,'the size does not hunt: '+slow.changes+' changes')
assert.equal(play({pixels:9,screen:1000/30}).scale,1,'a 30 Hz screen keeps every pixel')
assert.equal(play({pixels:200}).scale,LEAST,'there is a floor')
// Smoke fills the picture for ten seconds, then it clears.
const smoke=play({pixels:10,load:i=>i>600&&i<1200?1.9:1})
assert.ok(smoke.seen[1100].scale<.8&&smoke.scale>.9,'the picture is sharp again once the smoke has cleared')
assert.ok(smoke.changes<=8,'and gets there without hunting: '+smoke.changes+' changes')
assert.equal(play({pixels:9,load:i=>i%200?1:14}).scale,1,'a slow picture now and then changes nothing')
// Without the timer only late pictures tell.
assert.equal(play({fixed:4,pixels:10,tells:false}).scale,1)
const blind=play({fixed:4,pixels:24,tells:false}).scale
assert.ok(blind<.9&&blind>=LEAST,'a slow card draws fewer pixels')
const thirty=play({fixed:4,pixels:10,screen:1000/30,tells:false}).seen
assert.ok(thirty.filter(s=>s.scale===1).length>thirty.length*.85,'on a 30 Hz screen it tries in vain now and then, and goes back')

const names=Object.keys(LEVELS.medium).sort().join()
for(const [id,level] of Object.entries(LEVELS))assert.equal(Object.keys(level).sort().join(),names,id+' sets the same switches as medium')

const book=log()
for(let i=0;i<600;i++){if(i===300)book.event({type:'down'});book.frame(i===301?90:HZ60,4,i/60,1)}
const ran=book.read()
assert.equal(ran.pictures,600);assert.equal(ran.gap.middle,17);assert.equal(ran.late.length,1)
console.log('Speed: pacing, levels and the log checked')
