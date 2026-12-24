// Do the rival pilots make a fight that a person can think about? Four answers, without a browser.
//   node tools/rivals.mjs [rounds] [--mechs=a,b] [--skill=.65] [--from=1, the first seed] [--players=plain,reader,wrong,masher,stander] [--stock]
// Every mech wears the loadout of its rival, or with --stock what the class comes with.
//   pace   how long a plan lasts, how often a rival changes course, and how its time is spent
//   tell   how often a watcher that sees only what a player sees names the plan
//   pay    how much better the same pilot does when it answers the plan of its rival,
//          and how much better than when it answers a plan that the rival does not have.
//          `gains` is what it deals minus what it takes while the rival holds that plan
//   mash   how often holding every button wins, and standing still behind the big guns
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {Match} from '../src/arena/match.js'
import {Autopilot} from '../src/arena/autopilot.js'
import {refuge} from '../src/arena/corners.js'
import {big} from '../src/arena/gunnery.js'
import {beside, hide} from '../src/arena/pilots/drills.js'
import {RIVALS} from '../src/arena/rivals.js'
import {wrap} from '../src/mech/drive.js'
import {mechIds, loadMech} from './mechs.mjs'

const {abs,atan2,hypot,min,max}=Math
const flags=Object.fromEntries(process.argv.slice(2).filter(a=>a.startsWith('--')).map(a=>a.slice(2).split('=')))
const QUICK={rounds:{duel:null},toughness:{duel:2.5}}   // one short round, so that many fights fit into a minute
const NOTICE=.5                          // seconds that a person needs to understand a plan
const WINDOW=1.2,EVERY=.4                // seconds that the watcher looks back, and between two looks

// What a person who has understood the plan does about it. The first seven answers were tried at random against every
// plan in 560 duels. These gave the most, or for a rare plan are a guess. src/arena/README.md says the same.
const DO={
  stay:{},                               // nothing special: fight on as before
  rush:{orders:s=>({band:[14,30],pace:s.heat>70?'walk':'run',care:.1,heat:88})},
  flank:{begin:(s,p)=>beside(p,s,p.side||1,max(28,s.d*.6)),orders:(s,p)=>({at:p.read.at,pace:'run',heat:85})},
  hide:{begin:(s,p)=>refuge(p,30),orders:(s,p)=>({...hide(p,s,p.read.at),heat:70})},
  steel:{begin:(s,p)=>refuge(p,30,o=>o.material==='steel'),orders:(s,p)=>({...hide(p,s,p.read.at),heat:70})},
  slip:{begin:s=>s.d,orders:(s,p)=>({band:[p.read.at-8,p.read.at+8],pace:s.heat>60?'walk':'run',side:.6*(p.side||1),heat:85})},
  back:{begin:s=>s.d,orders:(s,p)=>({band:[p.read.at+15,p.read.at+45],pace:s.heat>60?'walk':'run',care:.6,heat:85})},
  meet:{begin:(s,p)=>p.f.drive.pos.clone(),orders:(s,p)=>({at:p.read.at,pace:'still',brace:true,firm:true,main:w=>big(w.spec),heat:92})}
}
const COMMON={cover:'stay',corner:'meet',fetch:'meet',wall:'steel',veil:'stay',spend:'meet',last:'stay',
  outlast:'rush',duck:'stay',swat:'rush',cut:'stay',off:'stay',flush:'slip',hook:'hide',rush:'back',drop:'slip',trap:'slip'}
export const ANSWERS={
  thunderhead:{...COMMON,corner:'rush',dig:'stay',shell:'flank',move:'rush',shove:'slip'},
  kestrel:{...COMMON,open:'meet',trade:'stay',drive:'stay',punish:'meet',flank:'meet',hunt:'meet'},
  longreach:{...COMMON,stalk:'stay',nest:'hide',long:'hide',fend:'rush'},
  broadside:{...COMMON,advance:'meet',pin:'back',ripple:'stay',hold:'slip',spend:'slip'},
  stiletto:{...COMMON,open:'meet',circle:'meet',bait:'stay',dive:'meet',away:'meet',spend:'stay'}
}
class Reader extends Autopilot{
  brief(s){
    const book=ANSWERS[this.foe.mech.id],rival=this.match.pilots[this.foe.id],own=super.brief(s)
    if(!book||!rival?.plan||s.heat>88||this.f.swap||this.battle.time-rival.plan.since<NOTICE)return own
    if(this.read?.since!==rival.plan.since){
      const right=book[rival.plan.id],others=Object.keys(DO).filter(answer=>answer!==right)
      if(!right)throw Error(`nobody knows what beats ${rival.plan.id} of ${this.foe.mech.id}`)
      const answer=DO[this.wrong?others[Math.floor(this.random()*others.length)]:right]
      this.read={since:rival.plan.since,answer}
      this.read.at=answer.begin?.(s,this)
    }
    return this.read.answer.orders?.(s,this)??own
  }
}
// Stands braced in the open and fires its big guns, whatever happens.
class Stander extends Autopilot{
  brief(){return {at:this.f.drive.pos.clone(),pace:'still',brace:true,firm:true,main:w=>big(w.spec),heat:92}}
}
// Right, boost and every trigger, held down for the whole fight. The aim is that of a good pilot.
class Masher extends Autopilot{
  brief(){return {firm:true}}
  step(){return {...super.step(),forward:0,side:-1,boost:true,jump:false,primary:true,secondary:true,special:true}}
}
const PLAYERS={plain:Autopilot,reader:Reader,wrong:class extends Reader{wrong=true},masher:Masher,stander:Stander}

function play({pick:[me,rival],seed,player},mechs,skill){
  const wear=id=>'stock' in flags?undefined:RIVALS.find(r=>r.mech===id)?.loadout
  const match=new Match({entries:[me,rival].map(id=>({mech:mechs[id],loadout:wear(id),pilot:{skill}})),seed,rules:QUICK}),{battle}=match
  if(player!=='plain')match.pilots[0]=new PLAYERS[player](match,0,{skill,seed:seed*31})
  const foe=match.pilots[1],[a,b]=battle.fighters,past=[],looks=[],plans=[],courses=[],fired={},gain={}
  let ticks=0,way=null,view=null
  while(match.phase!=='over'&&ticks++<120*420){
    // The step with the last hit ends the fight, and it still counts.
    const live=match.phase==='fight'||match.phase==='overtime',events=match.step()
    if(!live)continue
    for(const e of events)if(e.who===1){if(e.type==='plan')plans.push([e.plan,e.time]);if(e.type==='fire')fired[e.weapon]=battle.time}
    // What the player deals and takes, for as long as it can know the plan.
    if(foe.plan&&battle.time-foe.plan.since>NOTICE){
      const g=gain[foe.plan.id]??=[0,0]
      g[0]+=1/120
      for(const e of events)if(e.type==='hit'&&e.by!=null&&e.by!==e.who)g[1]+=e.who?e.damage:-e.damage
    }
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
  return {won:match.winner===0,seconds:battle.time,looks,gain,courses:courses.length,plans:plans.map(([id,t],i)=>[id,(plans[i+1]?.[1]??battle.time)-t])}
}
if(!isMainThread){
  const mechs=Object.fromEntries(await Promise.all(workerData.ids.map(async id=>[id,await loadMech(id)])))
  parentPort.on('message',job=>parentPort.postMessage({...job,...play(job,mechs,workerData.skill)}))
}else if(process.argv[1]===import.meta.filename){
  const rounds=+(process.argv.slice(2).find(a=>!a.startsWith('--'))??12),skill=+(flags.skill??.65)
  const ids=flags.mechs?.split(',')??mechIds(),jobs=[],results=[]
  for(const player of flags.players?.split(',')??Object.keys(PLAYERS))for(const me of ids)for(const rival of ids)if(me!==rival)
    for(let r=0;r<rounds;r++)jobs.push({player,pick:[me,rival],seed:+(flags.from??1)+r+ids.indexOf(me)*97+ids.indexOf(rival)*1009})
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
      'plain wins':wins('plain'),'reader wins':wins('reader'),'wrong wins':wins('wrong'),'masher wins':wins('masher'),'stander wins':wins('stander')}
    const pay=(player,plan)=>{const [t,sum]=met.filter(r=>r.player===player&&r.gain[plan]).reduce(([t,sum],r)=>[t+r.gain[plan][0],sum+r.gain[plan][1]],[0,0]);return +(sum/t).toFixed(1)}
    plans[id]=Object.fromEntries(Object.keys(often).sort().map(plan=>[plan,{'time, %':percent(lengths.filter(([p])=>p===plan).reduce((all,[,t])=>all+t,0)/sum),'lasts, s':+mean(lengths.filter(([p])=>p===plan),([,t])=>t).toFixed(1),'named, %':percent((right[plan]||0)/(asks[plan]||1)),'plain gains, hp/s':pay('plain',plan),'reader gains, hp/s':pay('reader',plan)}]))
  }
  console.log(`${results.length} duels at skill ${skill}. Each rival is in a row, and the wins are those of the player against it.`)
  console.table(table)
  console.log('How often the row beats the column, %')
  console.table(Object.fromEntries(ids.map(a=>[a,Object.fromEntries(ids.map(b=>[b,a===b?'':percent(mean(results.filter(r=>r.player==='plain'&&r.pick.includes(a)&&r.pick.includes(b)),r=>+(r.won===(r.pick[0]===a))))]))])))
  for(const id of ids){console.log(id);console.table(plans[id])}
}
