// What happened in each round. The crews choose from it, the chief talks about it, and the result shows it.
const STILL=1.2          // m/s below which a mech counts as standing
// `why` is the reason of f.open: 'vent', 'heat', 'fallen', 'rising', 'thrown' or 'staggered'.
const state=f=>({still:f.drive.vel.length()<STILL,why:f.open?.why??null})

export class Ledger{
  constructor(battle){this.battle=battle;this.rounds=[]}
  get now(){return this.rounds.at(-1)}
  open(){
    const {fighters}=this.battle
    // How each mech stood before the tick, because a hit can knock over what stood until then.
    this.was=fighters.map(state)
    this.rounds.push({time:0,hits:[],shots:[],still:fighters.map(()=>0),hot:fighters.map(()=>0)})
  }
  // Call it after the events of the tick. Adds up the seconds that each mech stood still, and that its guns were down to cool.
  watch(dt){
    const {now,battle}=this
    now.time+=dt
    for(const f of battle.fighters){
      const {still,why}=this.was[f.id]=state(f)
      if(still)now.still[f.id]+=dt
      if(why==='vent'||why==='heat')now.hot[f.id]+=dt
    }
  }
  record(e){
    const {now,battle:{fighters}}=this
    if(e.type==='fire'){
      const f=fighters[e.who],foe=fighters.find(g=>g.team!==f.team&&g.alive)
      // Everything that one pull of the trigger of a gun with counted shots sends out is one shot, and so is every load of pellets.
      const ids=e.shots??[e.shot],pull=f.weapons[e.weapon].shots??null,last=now.shots.findLast(s=>s.who===e.who&&s.weapon===e.weapon)
      if(pull!==null&&last?.pull===pull)last.ids.push(...ids)
      else now.shots.push({who:e.who,weapon:e.weapon,ids,pull,landed:false,stopped:false,far:foe?foe.drive.pos.distanceTo(f.drive.pos):null})
    }else if(e.type==='hit'&&e.by!==e.who){
      now.hits.push({who:e.who,by:e.by,weapon:e.weapon,zone:e.zone,side:e.side,damage:e.damage,...this.was[e.who]})
      const shot=now.shots.findLast(s=>s.who===e.by&&(e.shot?s.ids.includes(e.shot):s.weapon===e.weapon))
      if(shot)shot.landed=true
    }else if(e.type==='intercept'){
      for(const id of [e.shot,...(e.also??[]).map(o=>o.shot)]){
        const shot=now.shots.findLast(s=>s.who===e.by&&s.ids.includes(id))
        if(shot)shot.stopped='interceptor'
      }
    }else if(e.type==='flak'){
      for(const o of e.shots){
        const shot=now.shots.findLast(s=>s.who===o.who&&s.ids.includes(o.shot))
        if(shot)shot.stopped='flak'
      }
    }
  }
  // Damage of the last round that one mech took, added up by a field of the hits.
  taken(who,by,round=this.now){
    const sum={}
    for(const h of round.hits)if(h.who===who)sum[h[by]]=(sum[h[by]]||0)+h.damage
    return sum
  }
  // What a pilot knows about the round: its rival, and the damage it took by weapon and by zone.
  seen(who){
    const {fighters}=this.battle,f=fighters[who]
    return {rival:fighters.find(g=>g.team!==f.team),taken:this.taken(who,'weapon'),parts:this.taken(who,'zone')}
  }
}
