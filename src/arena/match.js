// One fight from the countdown to the result. No browser: the page, the tests and the
// tournament all run the same match. The same seed and the same player input give the same fight.
//   ready     countdown, everyone holds still
//   fight     until one side is left or the clock runs out
//   bell      the end of a round: triggers are dead, shots in the air still count
//   break     both mechs stand in their corners, and each crew does one job, see crew.js
//   overtime  the ring closes and burns whatever stays outside it
//   over      the result stands, shots still land
// A duel has three rounds with a break after the first two. Damage carries over, and a knockout ends
// it at any time. The other modes fight one round.
import {Battle} from '../combat/battle.js'
import {TIMESTEP} from '../mech/drive.js'
import {grounds, stations} from './grounds.js'
import {Autopilot} from './autopilot.js'
import {outfit, supply} from './supply.js'
import {Crew, BREAK} from './crew.js'
import {Ledger} from './ledger.js'
import {prizeOf} from './prize.js'

export const RULES={
  countdown:3,
  limit:{duel:180,teams:150,brawl:180},     // length of a fight that has one round
  rounds:{duel:[60,60,Infinity]},           // length of each round. Only a duel can have more than one
  bell:2.5,
  patience:80,         // seconds that a round without a clock may last before the ring gets a clock of `warning`
  warning:10,
  toughness:{duel:4,teams:2.75,brawl:3.5},  // of the core
  parts:{duel:2.5,teams:2.75,brawl:3.5},    // and of the rest. In a duel arms and guns go first, so the crews have work
  closing:50,          // seconds for the ring to close completely
  burn:[.03,.004],     // share of the core lost per second outside the ring, and its growth per second
  count:10             // seconds that a mech without a working weapon has left
}
export const modeOf=teams=>teams.length===2?'duel':new Set(teams).size===teams.length?'brawl':'teams'
const CREDIT=12          // seconds that the last attacker is remembered, longer than the count
// What is left of the input once the horn has sounded.
const stand=({forward,side,steer,jump,boost,aim,target})=>({forward,side,steer,jump,boost,aim,target})

export class Match{
  // entries: [{mech, team?, name?, pilot?, fit?, support?, call?, loan?}]. `fit` is what it wears, see ../armory/README.md, and brings its own support. `call` is the gun that this pilot asks the crane for, see supply.js. pilot is 'player' or Autopilot options such as {skill:.7}.
  constructor({entries,ground=grounds[0],seed=1,rules={}}){
    const teams=entries.map((e,i)=>e.team??i),mode=modeOf(teams)
    this.rules={...RULES,...rules};this.mode=mode;this.ground=ground;this.seed=seed;this.entries=entries
    // Shuffle who starts where, or the same neighbours would meet first in every brawl.
    let s=seed>>>0
    const random=()=>(s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296
    for(let i=0;i<4;i++)random()
    const order=entries.map((_,i)=>i)
    for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
    const places=stations(ground,order.map(i=>teams[i])),place=[]
    order.forEach((who,k)=>place[who]=places[k])
    const mechs=outfit(entries)
    this.corners=place
    this.lengths=mode==='duel'&&this.rules.rounds.duel||[this.rules.limit[mode]]
    this.battle=new Battle({seed,arena:{radius:ground.radius,solids:ground.solids,wall:ground.wall},toughness:this.rules.toughness[mode],parts:this.rules.parts[mode],
      fighters:entries.map((e,i)=>({mech:mechs[i],name:e.name,support:e.fit?mechs[i].fit?.support:e.support,team:teams[i],...place[i]}))})
    this.pilots=this.battle.fighters.map((f,i)=>entries[i].pilot==='player'?null:new Autopilot(this,i,{seed:seed*31+i,...entries[i].pilot}))
    this.supply=supply(this)
    this.phase='ready';this.clock=this.rules.countdown;this.ring=ground.radius;this.winner=undefined
    this.round=1;this.fought=0;this.crew=null;this.prize=null;this.ledger=new Ledger(this.battle)
    this.tally=this.battle.fighters.map(()=>({dealt:0,downs:0,fired:0,landed:0,downAt:null,place:null,last:null,unarmed:0}))
    this.fallen=[];this.landed=new Set();this.salvos=new Map()
  }
  get player(){return this.pilots.indexOf(null)}
  // Still standing first, by remaining core. Then the others, last to fall first.
  get standings(){
    const {fighters}=this.battle
    return [...fighters.filter(f=>f.alive).sort((a,b)=>b.health-a.health).map(f=>f.id),...this.fallen.toReversed()]
  }
  get rounds(){return this.lengths.length}
  hold(phase,clock=0){this.phase=phase;this.clock=clock;this.events.push({type:'phase',phase,round:this.round,time:this.battle.time})}
  // The job that a pilot wants from its crew, by the id of one of crew.corners[who].jobs.
  choose(who,id){return !!this.crew?.choose(who,id)}
  // Advance one tick. `player` is the input of the human pilot, in the vocabulary of the battle.
  step(player={}){
    const dt=TIMESTEP,{battle,rules}=this,live=this.phase==='fight'||this.phase==='overtime',late=this.phase==='bell'
    const inputs=this.pilots.map((p,i)=>{
      if(!live&&!late)return {}
      const input=p?battle.fighters[i].alive?p.step():{}:player
      return late?stand(input):input
    })
    if(live)this.supply.step()
    this.events=battle.step(inputs)
    for(const p of this.pilots)if(p?.news){battle.emit('plan',{who:p.id,...p.news});p.news=null}
    if(live){
      this.fought+=dt
      // The battle has looked for a winner already, before the rules strike.
      if(!battle.ended){
        if(this.phase==='overtime')this.squeeze(dt)
        this.count(dt)
        const standing=new Set(battle.fighters.filter(f=>f.alive).map(f=>f.team))
        if(standing.size<=1){battle.ended=true;battle.emit('end',{team:[...standing][0]??null})}
      }
    }
    this.crew?.step(dt)
    for(const e of this.events)this.record(e)
    if(live||late)this.ledger.watch(dt)
    if(battle.ended&&(live||late)){
      this.winner=this.events.find(e=>e.type==='end')?.team??null
      this.standings.forEach((id,i)=>this.tally[id].place=i+1)
      if(this.mode==='duel'&&this.winner!==null)this.prize=prizeOf(battle.fighters.find(f=>f.team!==this.winner))
      this.hold('over')
    }else if(this.phase==='over')this.clock+=dt
    else this.tick(dt)
    return this.events
  }
  // The clock of a phase, and what comes after it.
  tick(dt){
    const {rules,round,lengths,battle}=this
    this.clock-=dt
    if(this.phase==='fight'&&this.clock===Infinity&&(this.drag-=dt)<=0)this.clock=rules.warning
    if(this.crew?.settled&&this.crew.corners.every(c=>c.ready))this.clock=Math.min(this.clock,BREAK.last)
    if(this.clock>0)return
    if(this.phase==='ready')this.fight()
    else if(this.phase==='fight'&&round<this.rounds){for(const f of battle.fighters)f.cease();this.hold('bell',rules.bell)}
    else if(this.phase==='fight')this.hold('overtime',rules.closing)
    else if(this.phase==='bell')this.recess()
    else if(this.phase==='break')this.fight()
  }
  fight(){
    this.crew=null;this.ledger.open();this.drag=this.rules.patience
    this.hold('fight',this.lengths[this.round-1])
  }
  // From here on `round` is the coming round.
  recess(){
    this.round++
    const {battle,ground}=this,stage=ground.stages?.[this.round-1]
    battle.fighters.forEach(battle.settle)
    battle.racks.forEach(battle.lift)
    battle.fighters.forEach(battle.rehang)
    battle.clear();battle.clouds.length=0
    if(stage)battle.restage(stage.solids)
    for(const f of battle.fighters){
      f.station(this.corners[f.id]);this.tally[f.id].unarmed=0
      this.pilots[f.id]?.regroup()
    }
    this.crew=new Crew(this)
    this.hold('break',BREAK.length)
  }
  // A mech that cannot fight any more is counted out, so a match never ends in a chase.
  count(dt){
    const {battle}=this
    for(const f of battle.fighters){
      const pilot=this.pilots[f.id],armed=pilot?pilot.kit.length:Object.values(f.weapons).some(w=>!w.disabled),mine=this.tally[f.id]
      // The clock stands still while its crew is bringing its gun, and while it takes one.
      const helped=f.swap||f.hand&&battle.racks.some(r=>r.gun===f.hand.own&&(r.phase==='called'||r.phase==='falling'))
      mine.unarmed=armed?0:mine.unarmed+(helped?0:dt)
      if(f.alive&&mine.unarmed>=this.rules.count)this.finish(f,'count',Infinity)
    }
  }
  // Damage from the rules of the match.
  finish(f,cause,amount){
    const {battle}=this,core=Object.values(f.zones).find(z=>z.vital)
    battle.damage(f,f,core.name,Math.min(amount,core.hp*10),cause,f.centre,f.drive.pos.clone().setY(0).normalize().negate())
  }
  squeeze(dt){
    const {battle,rules}=this,gone=rules.closing-Math.max(0,this.clock)
    this.ring=this.ground.radius*Math.max(0,1-gone/rules.closing)
    this.pulse=(this.pulse??0)-dt
    if(this.pulse>0)return
    this.pulse+=.5
    const share=(rules.burn[0]+rules.burn[1]*gone)*.5
    for(const f of battle.fighters){
      const {pos}=f.drive
      if(!f.alive||Math.hypot(pos.x,pos.z)<=this.ring)continue
      this.finish(f,'ring',Object.values(f.zones).find(z=>z.vital).max*share)
    }
  }
  record(e){
    const {tally}=this,by=tally[e.by],own=e.by===e.who
    this.ledger.record(e)
    if(e.type==='fire'||e.type==='swing'){
      tally[e.who].fired++
      // A load of pellets is one shot.
      for(const id of e.shots??[])this.salvos.set(id,e.shot)
      return
    }
    if(e.type==='hit'){
      tally[e.who].blow=e.weapon
      if(own)return
      by.dealt+=e.damage;tally[e.who].last={by:e.by,time:e.time}
      // A pool that burns was not aimed.
      const key=this.salvos.get(e.shot)??e.shot??e.by+e.weapon+e.time
      if(e.field===undefined&&!this.landed.has(key)){this.landed.add(key);by.landed++}
    }else if(e.type==='down'){
      const mine=tally[e.who],{last}=mine
      // The ring only finishes what an enemy started, so a recent attacker still gets the credit.
      const credit=own?last&&e.time-last.time<CREDIT?last.by:null:e.by
      if(own)Object.assign(e,{by:credit,ring:mine.blow==='ring',unarmed:mine.blow==='count',buried:['tower','slab','rack'].includes(mine.blow)})
      mine.downAt=e.time;this.fallen.push(e.who)
      if(credit!==null)tally[credit].downs++
    }
  }
}
