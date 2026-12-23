// What happened in each round. The crews choose from it, the chief talks about it, and the result shows it.
const STILL=1.2          // m/s below which a mech counts as standing
const hot=f=>!!f.venting||f.overheated

export class Ledger{
  constructor(battle){this.battle=battle;this.rounds=[]}
  get now(){return this.rounds.at(-1)}
  open(){
    const zero=()=>this.battle.fighters.map(()=>0)
    this.rounds.push({time:0,hits:[],shots:[],still:zero(),open:zero()})
  }
  // Seconds that each mech stood still, and that it spent with its guns down to cool.
  watch(dt){
    const {now,battle}=this
    now.time+=dt
    for(const f of battle.fighters){
      if(f.drive.vel.length()<STILL)now.still[f.id]+=dt
      if(hot(f))now.open[f.id]+=dt
    }
  }
  record(e){
    const {now,battle:{fighters}}=this
    if(e.type==='fire'){
      const f=fighters[e.who],foe=fighters.find(g=>g.team!==f.team&&g.alive)
      now.shots.push({who:e.who,weapon:e.weapon,shot:e.shot,landed:false,far:foe?foe.drive.pos.distanceTo(f.drive.pos):null})
    }else if(e.type==='hit'&&e.by!==e.who){
      const f=fighters[e.who]
      now.hits.push({who:e.who,by:e.by,weapon:e.weapon,zone:e.zone,side:e.side,damage:e.damage,still:f.drive.vel.length()<STILL,open:hot(f)})
      const shot=now.shots.findLast(s=>s.who===e.by&&(e.shot?s.shot===e.shot:s.weapon===e.weapon))
      if(shot)shot.landed=true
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
