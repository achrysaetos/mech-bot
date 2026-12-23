// The part of src/speed/ that needs no browser: how the pacer answers to different graphics cards.
import assert from 'node:assert/strict'
import {pacer, GOAL} from '../src/speed/pacer.js'
import {LEVELS, cost} from '../src/speed/quality.js'
import {log} from '../src/speed/log.js'

const HZ60=1000/60,FLOOR=.6/.7
// A machine that needs `full` ms of its graphics card for a whole picture and `page` ms for the page. `load(i)` is
// how much heavier picture `i` is. The screen shows a picture at its next beat, and up to two may wait.
function play({full,page=4,screen=HZ60,load=()=>1,pictures=6000,floor=FLOOR}){
  const seen=[],p=pacer()
  p.set(1,floor)
  let now=0,card=0,shown=0
  for(let i=0;i<pictures;i++){
    const ms=full*load(i)*cost(p.scale)
    card=Math.max(card,now+page)+ms
    now=Math.max(now+page,card-screen)
    const beat=Math.max(shown+screen,Math.ceil(now/screen-1e-6)*screen),gap=beat-shown
    now=shown=beat
    p.frame(gap);seen.push({ms,gap,scale:p.scale})
  }
  const late=seen.slice(-1500).filter(s=>s.gap>screen*1.5).length/1500
  return {scale:p.scale,seen,late,changes:seen.filter((s,i)=>i&&s.scale!==seen[i-1].scale).length}
}
assert.equal(cost(1),1,'the cost is a share of the whole picture')
const calm=play({full:15.5})
assert.ok(calm.scale===1&&!calm.changes,'a card that keeps up draws every pixel, however busy it is')
const slow=play({full:18.4})
assert.ok(slow.scale<1&&slow.scale>=FLOOR&&slow.late<.05,'a card that is a little too slow draws fewer: '+slow.scale+', late '+slow.late)
assert.ok(slow.seen.findIndex(s=>s.scale<1)<120,'and starts within two seconds')
assert.ok(slow.changes<=14,'the size does not hunt: '+slow.changes+' changes in 100 s')
assert.equal(Math.min(...play({full:60}).seen.map(s=>s.scale)),FLOOR,'there is a floor')
// Smoke fills the picture for ten seconds, then it clears.
const smoke=play({full:14,load:i=>i>600&&i<1200?1.45:1,pictures:3000})
assert.ok(smoke.seen[1100].scale<.93&&smoke.scale===1,'every pixel is back once the smoke has cleared: '+smoke.scale)
assert.equal(play({full:14,load:i=>i%200?1:8}).changes,0,'a slow picture now and then changes nothing')
// Fewer pixels do not help against a slow page or a slow screen, so they come back.
for(const [what,machine] of Object.entries({'a slow page':{full:8,page:24},'a 30 Hz screen':{full:14,screen:1000/30},'a 120 Hz screen':{full:14,screen:1000/120}})){
  const {seen}=play(machine),whole=seen.filter(s=>s.scale===1).length/seen.length
  assert.ok(whole>.9,what+' keeps every pixel for '+whole+' of the time')
}

const names=Object.keys(LEVELS.medium).sort().join()
for(const [id,level] of Object.entries(LEVELS))assert.equal(Object.keys(level).sort().join(),names,id+' sets the same switches as medium')

const book=log()
for(let i=0;i<600;i++){if(i===300)book.event({type:'down'});book.frame(i===301?90:HZ60,4,i/60,1)}
const ran=book.read()
assert.equal(ran.pictures,600);assert.equal(ran.gap.middle,17);assert.equal(ran.late.length,1)
console.log('Speed: pacing, levels and the log checked')
