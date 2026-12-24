// What the rules of the rocket pods, the guided missiles and the swarm share: who wears one, which tubes are empty,
// and how far it has got with loading. Cues are levels from 0 to 1 that the joints of the item read, 0 at rest.
const {min,max,abs}=Math

export const to=(x,goal,step)=>x<goal?min(goal,x+step):max(goal,x-step)
// A record for every mech in the fight that wears the item. cue('gone3',1) sets what level('gone3') reads.
export const worn=(battle,id,more)=>battle.fighters.filter(f=>f.weapons[id]).map(f=>({
  f,w:f.weapons[id],first:0,spent:0,stuck:new Set(),wait:0,cue:(name,x)=>{f.drive.cues[name+'.'+id]=x},...more()
}))
// Hooks that count the tubes of a salvo: `first` is the turn of its first one, `spent` how many have had theirs. The
// rocket of a worn launcher can stay in its tube (`misfire`). The number of that tube is in `stuck` until the next salvo.
export const counting=(battle,all)=>({
  fires(yes,f,w){
    const b=all.find(b=>b.w===w)
    if(b&&w.left===w.spec.burst){b.first=w.turn-1;b.spent=0;b.stuck.clear()}
    if(b)b.spent++
    return yes
  },
  after(){for(const e of battle.events)if(e.type==='misfire')all.find(b=>b.f.id===e.who&&b.w.id===e.weapon)?.stuck.add(+/\d+$/.exec(e.mount)[0])}
})
// Call it each tick. The share of the wait for the next salvo that has passed, or null while one is on its way.
export function loading(b){
  const {phase,clock}=b.w
  if(phase!=='ready')return b.wait=0,null
  b.wait=max(b.wait,clock)
  return b.wait?1-clock/b.wait:1
}
// Something heavy that a ram throws from one stop to the other: it speeds up all the way and bounces once.
// Gives true in the tick in which it hits the stop.
export function slam(r,goal,dt,push=120){
  r.v+=(goal>.5?push:-push)*dt;r.x+=r.v*dt
  if(r.x>0&&r.x<1)return false
  r.x=r.x<=0?0:1
  const hard=abs(r.v)>4
  r.v=hard?-.24*r.v:0
  return hard
}
