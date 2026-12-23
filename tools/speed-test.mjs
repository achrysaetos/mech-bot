// The part of src/speed/ that needs no browser: how the pacer answers to different graphics cards.
import assert from 'node:assert/strict'
import {pacer, fit, GOAL, STILL} from '../src/speed/pacer.js'
import {LEVELS, cost} from '../src/speed/quality.js'
import {log} from '../src/speed/log.js'

const HZ60=1000/60,{steps}=LEVELS.medium,LAST=steps.length-1
// A machine that needs `full` ms of its graphics card for a whole picture and `page` ms for the page. `load(i)` is
// how much heavier picture `i` is. The screen shows a picture at its next beat, and up to two may wait.
function play({full,page=4,screen=HZ60,load=()=>1,pictures=6000}){
  const seen=[],p=pacer()
  p.set(steps)
  let now=0,card=0,shown=0
  for(let i=0;i<pictures;i++){
    const ms=full*load(i)*cost(p.step)/cost(steps[0])
    card=Math.max(card,now+page)+ms
    now=Math.max(now+page,card-screen)
    const beat=Math.max(shown+screen,Math.ceil(now/screen-1e-6)*screen),gap=beat-shown
    now=shown=beat
    p.frame(gap);seen.push({ms,gap,at:p.at})
  }
  const late=seen.slice(-1500).filter(s=>s.gap>screen*1.5).length/1500
  return {at:p.at,seen,late,changes:seen.filter((s,i)=>i&&s.at!==seen[i-1].at).length}
}
const calm=play({full:16.5})
assert.ok(calm.at===0&&!calm.changes,'a card that keeps up draws every pixel, however busy it is')
for(const full of [17.5,18.5,20]){
  const slow=play({full})
  assert.ok(slow.at>0&&slow.late<.05,full+' ms: a card that is too slow draws fewer pixels: step '+slow.at+', late '+slow.late)
  assert.ok(slow.seen.findIndex(s=>s.at>0)<120,full+' ms: and starts within two seconds')
  assert.ok(slow.changes<=14,full+' ms: the size does not hunt: '+slow.changes+' changes in 100 s')
}
assert.ok(play({full:60}).at===LAST,'there is a floor')
// Smoke fills the picture for ten seconds, then it clears.
const smoke=play({full:14,load:i=>i>600&&i<1200?1.45:1,pictures:3600})
assert.ok(smoke.seen[1100].at>0&&smoke.at===0,'every pixel is back once the smoke has cleared: '+smoke.at)
assert.equal(play({full:14,load:i=>i%200?1:8}).changes,0,'a slow picture now and then changes nothing')
// Fewer pixels do not help against a slow page or a slow screen, so they come back.
for(const [what,machine] of Object.entries({'a slow page':{full:8,page:24},'a 30 Hz screen':{full:14,screen:1000/30},'a 120 Hz screen':{full:14,screen:1000/120}})){
  const {seen}=play(machine),whole=seen.filter(s=>s.at===0).length/seen.length
  assert.ok(whole>.9,what+' keeps every pixel for '+whole+' of the time')
}
// A step up that comes late is taken back at once, and the next try comes later.
{
  const p=pacer(),until=(gap,test)=>{let n=0;for(;!test()&&n<9999;n++)p.frame(gap);return n}
  p.set(steps);until(25,()=>p.at===LAST)
  const waits=[]
  for(let i=0;i<3;i++){waits.push(until(HZ60,()=>p.at<LAST));assert.ok(until(20,()=>p.at===LAST)<60,'a step up that is too much lasts less than a second')}
  assert.ok(waits[1]>waits[0]*1.5&&waits[2]>waits[1]*1.5,'each failed try doubles the wait: '+waits)
}
// A picture that hardly moves stays for the same number of beats every time, on every screen.
for(const hz of [60,75,90,100,120,144,165,240])for(const wait of STILL){
  const beats=[-.5,0,.5].map(off=>{let n=1;while(n*1000/hz+off<wait)n++;return n}),gap=beats[1]*1000/hz
  assert.ok(beats.every(n=>n===beats[1]),hz+' Hz, '+wait+' ms: the beats change: '+beats)
  assert.ok(gap<=40.1,hz+' Hz, '+wait+' ms: only '+1000/gap+' pictures a second')
}
assert.equal(fit(steps,0,24.8,STILL[1]),0,'the title of the garage keeps every pixel on an M1')
assert.ok(fit(steps,0,50,STILL[1])>0,'a slower machine draws fewer')
for(const [id,{steps}] of Object.entries(LEVELS))assert.ok(steps.every((s,i)=>!i||cost(s)<cost(steps[i-1])*.99),id+' gets faster with every step')

const names=Object.keys(LEVELS.medium).sort().join()
for(const [id,level] of Object.entries(LEVELS))assert.equal(Object.keys(level).sort().join(),names,id+' sets the same switches as medium')

const book=log()
for(let i=0;i<600;i++){if(i===300)book.event({type:'down'});book.frame(i===301?90:HZ60,4,i/60,0)}
const ran=book.read()
assert.equal(ran.pictures,600);assert.equal(ran.gap.middle,17);assert.equal(ran.late.length,1)
console.log('Speed: pacing, levels and the log checked')
