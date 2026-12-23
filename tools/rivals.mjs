// Do the rival pilots make a fight that a person can think about? Four answers, without a browser.
//   node tools/rivals.mjs [rounds] [--mechs=a,b] [--skill=.65] [--players=plain,reader,wrong,masher]
//   pace   how long a plan lasts, how often a rival changes course, and how its time is spent
//   tell   how often a watcher that sees only what a player sees names the plan
//   pay    how much better the same pilot does when it answers the plan of its rival,
//          and how much better than when it answers a plan that the rival does not have
//   mash   how often holding every button wins
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Match} from '../src/arena/match.js'
import {Autopilot} from '../src/arena/autopilot.js'
import {beside, light, shelter} from '../src/arena/pilots/drills.js'
import {wrap} from '../src/mech/drive.js'
import {mechIds, loadMech} from './mechs.mjs'

const {abs,atan2,hypot,min,max}=Math
const flags=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('=')))
const QUICK={rounds:{duel:null},toughness:{duel:2.5}}   // one short round, so that many fights fit into a minute
const NOTICE=.5                          // seconds that a person needs to understand a plan
const WINDOW=1.2,EVERY=.4                // seconds that the watcher looks back, and between two looks

// What a person who has understood the plan does about it. src/arena/README.md tells the player the same.
const chase={band:[14,30],pace:'run',care:.1,heat:95},away=(near,far)=>({band:[near,far],pace:'run',care:.6,heat:85})
const flank={begin:(s,p)=>beside(p,s,p.side||1,32),orders:(s,p)=>({at:p.read.at,pace:'run',heat:90})}
const hide={begin:(s,p)=>shelter(p,30),orders:(s,p)=>({at:p.read.at,pace:'run',show:-1,heat:60})}
const run=orders=>({orders:()=>orders}),slip=(near,far)=>({orders:(s,p)=>({band:[near,far],pace:'run',side:.6*p.side,heat:75})})
const rush=run(chase)
const COMMON={cover:rush,corner:flank,fetch:rush,wall:flank,veil:slip(35,60),
  spend:{orders:(s,p)=>p.foe.hand?.gun?.id==='breach'?away(45,90):{band:[25,60],pace:'run',side:.7*p.side,heat:75}}}
export const ANSWERS={
  thunderhead:{...COMMON,dig:flank,shell:flank,move:run({...chase,band:[25,45]}),shove:rush,last:slip(45,75)},
  kestrel:{...COMMON,trade:slip(20,40),drive:hide,punish:hide,flank:{orders:(s,p)=>({band:[25,45],pace:'run',side:-.5*p.foe.side,care:.1,heat:97})},hunt:run({band:[25,45],pace:'still',heat:90}),last:run(away(45,80))},
  longreach:{...COMMON,stalk:rush,nest:flank,long:hide,fend:rush,last:slip(50,80)},
  broadside:{...COMMON,advance:run(away(50,80)),pin:slip(48,75),ripple:hide,hold:run({band:[55,95],pace:'walk',heat:80}),last:run(away(48,80))},
  stiletto:{...COMMON,circle:{orders:(s,p)=>({band:[24,45],pace:'walk',side:-.4,heat:85})},bait:{orders:()=>({band:[30,50],pace:'walk',fire:light,heat:60})},
    dive:run({band:[25,45],pace:'run',care:.1,heat:97}),away:run({...chase,band:[20,35]}),last:run({...away(30,50),heat:95})}
}
class Reader extends Autopilot{
  brief(s){
    const book=ANSWERS[this.foe.mech.id],rival=this.match.pilots[this.foe.id],own=super.brief(s)
    if(!book||!rival?.plan||s.heat>80||this.battle.time-rival.plan.since<NOTICE)return own
    if(this.read?.since!==rival.plan.since){
      const right=book[rival.plan.id],others=Object.values(book).filter(answer=>answer!==right)
      if(!right)throw Error(`nobody knows what beats ${rival.plan.id} of ${this.foe.mech.id}`)
      const answer=this.wrong?others[Math.floor(this.random()*others.length)]:right
      this.read={since:rival.plan.since,answer,at:answer.begin?.(s,this)}
    }
    return this.read.answer.orders(s,this)
  }
}
// Right, boost and every trigger, held down for the whole fight. The aim is that of a good pilot.
class Masher extends Autopilot{
  brief(){return {firm:true}}
  step(){return {...super.step(),forward:0,side:-1,boost:true,jump:false,primary:true,secondary:true,special:true}}
}
const PLAYERS={plain:Autopilot,reader:Reader,wrong:class extends Reader{wrong=true},masher:Masher}

function play({pick:[me,rival],seed,player},mechs,skill){
  const match=new Match({entries:[{mech:mechs[me],pilot:{skill}},{mech:mechs[rival],pilot:{skill}}],seed,rules:QUICK}),{battle}=match
  if(player!=='plain')match.pilots[0]=new PLAYERS[player](match,0,{skill,seed:seed*31})
  const foe=match.pilots[1],[a,b]=battle.fighters,past=[],looks=[],plans=[],courses=[],fired={}
  let ticks=0,way=null,view=null
  while(match.phase!=='over'&&ticks++<120*420){
    const events=match.step()
    if(match.phase!=='fight'&&match.phase!=='overtime')continue
    for(const e of events)if(e.who===1){if(e.type==='plan')plans.push([e.plan,e.time]);if(e.type==='fire')fired[e.weapon]=battle.time}
    if(ticks%12)continue
    const {pos,vel,yaw}=b.drive,to=atan2(a.drive.pos.x-pos.x,a.drive.pos.z-pos.z),speed=vel.length(),go=atan2(vel.x,vel.z)
    if(speed>1.5){if(way!==null&&abs(wrap(go-way))>.7){courses.push(battle.time);way=go}way??=go}else way=null
    // Behind cover it stays in mind as it was. The guns can be heard.
    const line=foe.sees(foe.eye(pos),a.centre)
    if(line||!view)view={speed:speed/b.mech.chassis.walk,near:speed*Math.cos(go-to)/b.mech.chassis.walk,across:speed*Math.sin(go-to)/b.mech.chassis.walk,off:abs(wrap(yaw-to)),
      d:hypot(a.drive.pos.x-pos.x,a.drive.pos.z-pos.z)/20,brace:b.braceState?.level??0,
      vent:b.venting||b.overheated?1:0,smoke:battle.clouds?.some(c=>c.who===1&&c.left>6)?1:0,gun:foe.borrowed?1:0,arm:b.swap||foe.bare?1:0,rack:min(3,...(battle.racks||[]).filter(r=>r.phase==='ready').map(r=>hypot(r.at[0]-pos.x,r.at[1]-pos.z)/20))}
    past.push({...view,t:battle.time,line:line?1:0,fire:Object.fromEntries(Object.keys(b.weapons).map(id=>[id,battle.time-fired[id]<1?1:0]))})
    while(past[0].t<battle.time-WINDOW)past.shift()
    if(ticks%(EVERY*120)===0&&foe.plan&&battle.time-foe.plan.since>NOTICE&&past.length>8){
      const mean=f=>past.reduce((sum,x)=>sum+f(x),0)/past.length
      looks.push({plan:foe.plan.id,seen:[mean(x=>x.speed),mean(x=>x.near),mean(x=>x.across),mean(x=>x.off),past.at(-1).d,mean(x=>x.line),mean(x=>x.brace)*2,past.at(-1).vent,past.at(-1).smoke,past.at(-1).gun*2,past.at(-1).arm*2,past.at(-1).rack,...Object.keys(past[0].fire).map(k=>mean(x=>x.fire[k])*1.5)]})
    }
  }
  return {won:match.winner===0,seconds:battle.time,looks,courses:courses.length,plans:plans.map(([id,t],i)=>[id,(plans[i+1]?.[1]??battle.time)-t])}
}
if(!isMainThread){
  const mechs=Object.fromEntries(await Promise.all(workerData.ids.map(async id=>[id,await loadMech(id)])))
  parentPort.on('message',job=>parentPort.postMessage({...job,...play(job,mechs,workerData.skill)}))
}else if(process.argv[1]===import.meta.filename){
  const rounds=+(process.argv.slice(2).find(a=>!a.startsWith('--'))??12),skill=+(flags.skill??.65)
  const ids=flags.mechs?.split(',')??mechIds(),jobs=[],results=[]
  for(const player of flags.players?.split(',')??Object.keys(PLAYERS))for(const me of ids)for(const rival of ids)if(me!==rival)
    for(let r=0;r<rounds;r++)jobs.push({player,pick:[me,rival],seed:1+r+ids.indexOf(me)*97+ids.indexOf(rival)*1009})
  await Promise.all(Array.from({length:min(availableParallelism(),jobs.length)},()=>new Promise((done,fail)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{ids,skill}})
    const next=()=>jobs.length?worker.postMessage(jobs.pop()):worker.terminate().then(done)
    worker.on('message',m=>{results.push(m);next()});worker.on('error',fail);next()
  })))
  const mean=(list,f)=>list.length?list.reduce((sum,x)=>sum+f(x),0)/list.length:NaN,percent=n=>Math.round(n*100)
  const table={},plans={}
  for(const id of ids){
    const met=results.filter(r=>r.pick[1]===id),plain=met.filter(r=>r.player==='plain'),wins=player=>percent(mean(met.filter(r=>r.player===player),r=>+r.won))
    const lengths=plain.flatMap(r=>r.plans),sum=lengths.reduce((all,[,t])=>all+t,0)
    // The watcher learns from the even fights and is asked about the odd ones: the seven most
    // similar moments vote, and a plan counts the same however often it is used.
    const known=plain.filter(r=>r.seed%2===0).flatMap(r=>r.looks),asked=plain.filter(r=>r.seed%2).flatMap(r=>r.looks).filter((_,i)=>i%3===0)
    const often={};for(const k of known)often[k.plan]=(often[k.plan]||0)+1
    const right={},asks={}
    for(const q of asked){
      const near=known.map(k=>[k.seen.reduce((all,n,i)=>all+(n-q.seen[i])**2,0),k.plan]).sort((a,b)=>a[0]-b[0]).slice(0,7),votes={}
      for(const [,plan] of near)votes[plan]=(votes[plan]||0)+1/often[plan]
      const said=Object.entries(votes).sort((a,b)=>b[1]-a[1])[0]?.[0]
      asks[q.plan]=(asks[q.plan]||0)+1;right[q.plan]=(right[q.plan]||0)+(said===q.plan)
    }
    const all=results.filter(r=>r.player==='plain'&&r.pick.includes(id))
    table[id]={'wins, %':percent(mean(all,r=>+(r.won===(r.pick[0]===id)))),'plan, s':+mean(lengths,([,t])=>t).toFixed(1),'turns/s':+(mean(plain,r=>r.courses)/mean(plain,r=>r.seconds)).toFixed(2),
      'named, %':percent(mean(Object.keys(asks),plan=>right[plan]/asks[plan])),'by luck, %':percent(1/Object.keys(often).length),
      'plain wins':wins('plain'),'reader wins':wins('reader'),'wrong wins':wins('wrong'),'masher wins':wins('masher')}
    plans[id]=Object.fromEntries(Object.keys(often).sort().map(plan=>[plan,{'time, %':percent(lengths.filter(([p])=>p===plan).reduce((all,[,t])=>all+t,0)/sum),'lasts, s':+mean(lengths.filter(([p])=>p===plan),([,t])=>t).toFixed(1),'named, %':percent((right[plan]||0)/(asks[plan]||1))}]))
  }
  console.log(`${results.length} duels at skill ${skill}. Each rival is in a row, and the wins are those of the player against it.`)
  console.table(table)
  console.log('How often the row beats the column, %')
  console.table(Object.fromEntries(ids.map(a=>[a,Object.fromEntries(ids.map(b=>[b,a===b?'':percent(mean(results.filter(r=>r.player==='plain'&&r.pick.includes(a)&&r.pick.includes(b)),r=>+(r.won===(r.pick[0]===a))))]))])))
  for(const id of ids){console.log(id);console.table(plans[id])}
}
