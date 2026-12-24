// npm run item -- plasma [kestrel,stiletto] [--slow]   One item of the armory, on every mech and in every slot that takes it:
// what the shared check says about each, and what the item itself still lacks. --slow adds the mesh audits.
import {execFile} from 'node:child_process'
import {availableParallelism} from 'node:os'
import {ITEMS} from '../src/armory/index.js'
import {SLOTS} from '../src/armory/slots.js'
import {fits, tidy, weigh} from '../src/armory/loadout.js'
import {compact, compile} from '../src/mech/build.js'
import {mechIds, loadMech} from './mechs.mjs'

const args=process.argv.slice(2),slow=args.includes('--slow'),[id,only]=args.filter(a=>!a.startsWith('--')),item=ITEMS[id]
if(!item)throw Error('There is no item '+id+'. Known: '+Object.keys(ITEMS).join(', '))
const FULL=80000,FIGHT=20000,CROWD=6000
let failed=0
const say=(ok,text)=>{if(!ok)failed++;console.log((ok?'ok   ':'FAIL ')+text)}
say(!item.draft,'it has a model of its own'+(item.draft?', not the stand-in from draft.js':''))
say(['name','text','good','cost'].every(k=>item[k])&&item.mass>0,'the garage can tell what it does, what it is good and bad against, and its weight')

const jobs=[]
for(const mech of await Promise.all((only?.split(',')??mechIds()).map(loadMech)))for(const slot of SLOTS)if(fits(mech,slot,item)){
  const loadout={[slot]:id},{tonnes,limit,over}=weigh(mech,loadout),other=SLOTS.find(s=>s!==slot&&tidy(mech,{})[s]===id)
  jobs.push({mech,slot,wear:slot+':'+id})
  if(over)console.log(`     ${mech.id} has to leave something else at home for it: ${tonnes} of ${limit} t`)
  if(other)continue
  // Its own triangles: the mech with it, less the mech with an empty slot. A right hand is never empty.
  if(slot==='right')continue
  const bare=mech.wear({...loadout,[slot]:null}),worn=mech.wear(loadout)
  const count=(m,detail)=>detail?compact(m,detail).stats.triangles:compile(m,{audit:false}).stats.triangles
  const [full,fight,crowd]=[null,'fight','crowd'].map(d=>count(worn,d)-count(bare,d))
  say(full<=FULL&&fight<=FIGHT&&crowd<=CROWD,`${mech.id} ${slot}: ${full} triangles in full, ${fight} in a fight, ${crowd} far away, of ${FULL}, ${FIGHT} and ${CROWD}`)
}
const next=async()=>{
  for(let job;job=jobs.shift();){
    const {mech,wear}=job,out=await new Promise(done=>execFile(process.execPath,['tools/check.mjs',mech.id,'--wear='+wear,...slow?[]:['--fast']],{maxBuffer:1e8},(e,text,errors)=>done(text+(e&&!text.includes('checks failed')?errors:''))))
    const bad=out.split('\n').filter(l=>/^FAIL|Error/.test(l))
    say(!bad.length,mech.id+' --wear='+wear+(bad.length?'\n       '+bad.join('\n       '):''))
  }
}
await Promise.all(Array.from({length:Math.min(4,availableParallelism())},next))
process.exitCode=failed?1:0
