// One fight from the countdown to the result. No browser: the page, the tests and the
// tournament all run the same match. The same seed and the same player input give the same fight.
//   ready     countdown, everyone holds still
//   fight     until one side is left or the clock runs out
//   overtime  the ring closes and burns whatever stays outside it
//   over      the result stands, shots still land
import {Battle} from '../combat/battle.js'
import {TIMESTEP} from '../mech/drive.js'
import {grounds, stations} from './grounds.js'
import {Autopilot} from './autopilot.js'
import {outfit, supply} from './supply.js'

export const RULES={
  countdown:3,
  limit:{duel:100,teams:150,brawl:180},
  toughness:{duel:2.5,teams:2.75,brawl:3.5},
  closing:50,          // seconds for the ring to close completely
  burn:[.03,.004],     // share of the core lost per second outside the ring, and its growth per second
  count:10             // seconds that a mech without a working weapon has left
}
export const modeOf=teams=>teams.length===2?'duel':new Set(teams).size===teams.length?'brawl':'teams'
const CREDIT=12          // seconds that the last attacker is remembered, longer than the count

export class Match{
  // entries: [{mech, team?, name?, pilot?, call?}]. `call` is the gun that this pilot asks the crane for. pilot is 'player' or Autopilot options such as {skill:.7}.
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
    this.battle=new Battle({seed,arena:{radius:ground.radius,solids:ground.solids,wall:ground.wall},toughness:this.rules.toughness[mode],
      fighters:entries.map((e,i)=>({mech:mechs[i],name:e.name,support:e.support,team:teams[i],...place[i]}))})
    this.pilots=this.battle.fighters.map((f,i)=>entries[i].pilot==='player'?null:new Autopilot(this,i,{seed:seed*31+i,...entries[i].pilot}))
    this.supply=supply(this)
    this.phase='ready';this.clock=this.rules.countdown;this.ring=ground.radius;this.winner=undefined
    this.tally=this.battle.fighters.map(()=>({dealt:0,downs:0,fired:0,landed:0,downAt:null,place:null,last:null,unarmed:0}))
    this.fallen=[];this.landed=new Set()
  }
  get player(){return this.pilots.indexOf(null)}
  // Still standing first, by remaining core. Then the others, last to fall first.
  get standings(){
    const {fighters}=this.battle
    return [...fighters.filter(f=>f.alive).sort((a,b)=>b.health-a.health).map(f=>f.id),...this.fallen.toReversed()]
  }
  hold(phase,clock=0){this.phase=phase;this.clock=clock;this.events.push({type:'phase',phase,time:this.battle.time})}
  // Advance one tick. `player` is the input of the human pilot, in the vocabulary of the battle.
  step(player={}){
    const dt=TIMESTEP,{battle,rules}=this,live=this.phase==='fight'||this.phase==='overtime'
    const inputs=this.pilots.map((p,i)=>!live?{}:p?battle.fighters[i].alive?p.step():{}:player)
    if(live)this.supply.step()
    this.events=battle.step(inputs)
    // The battle has looked for a winner already, before the rules strike.
    if(live&&!battle.ended){
      if(this.phase==='overtime')this.squeeze(dt)
      this.count(dt)
      const standing=new Set(battle.fighters.filter(f=>f.alive).map(f=>f.team))
      if(standing.size<=1){battle.ended=true;battle.emit('end',{team:[...standing][0]??null})}
    }
    for(const e of this.events)this.record(e)
    if(live&&battle.ended){
      this.winner=this.events.find(e=>e.type==='end')?.team??null
      this.standings.forEach((id,i)=>this.tally[id].place=i+1)
      this.hold('over')
    }else if(this.phase==='over')this.clock+=dt
    else if((this.clock-=dt)<=0){
      if(this.phase==='ready')this.hold('fight',rules.limit[this.mode])
      else if(this.phase==='fight')this.hold('overtime',rules.closing)
    }
    return this.events
  }
  // A mech that cannot fight any more is counted out, so a match never ends in a chase.
  count(dt){
    const {battle}=this
    for(const f of battle.fighters){
      const pilot=this.pilots[f.id],armed=pilot?pilot.kit.length:Object.values(f.weapons).some(w=>!w.disabled),mine=this.tally[f.id]
      mine.unarmed=armed?0:mine.unarmed+dt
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
    if(e.type==='fire'||e.type==='swing'){tally[e.who].fired++;return}
    if(e.type==='hit'){
      if(own)return
      by.dealt+=e.damage;tally[e.who].last={by:e.by,time:e.time}
      // A pool that burns was not aimed.
      const key=e.shot??e.by+e.weapon+e.time
      if(e.field===undefined&&!this.landed.has(key)){this.landed.add(key);by.landed++}
    }else if(e.type==='down'){
      const mine=tally[e.who],{last}=mine
      // The ring only finishes what an enemy started, so a recent attacker still gets the credit.
      const credit=own?last&&e.time-last.time<CREDIT?last.by:null:e.by
      if(own){e.by=credit;e.ring=mine.unarmed<this.rules.count;e.unarmed=!e.ring}
      mine.downAt=e.time;this.fallen.push(e.who)
      if(credit!==null)tally[credit].downs++
    }
  }
}
