// What the crew chief says in a break: one thing that is true of the last round and that a pilot can use.
// No browser. It reads the ledger and changes nothing.
import {partName, plain} from './names.js'

const SHARES=[[1/4,'a quarter'],[1/3,'a third'],[1/2,'half'],[2/3,'two thirds'],[3/4,'three quarters'],[1,'nearly all']]
const share=n=>SHARES.reduce((a,b)=>Math.abs(b[0]-n)<Math.abs(a[0]-n)?b:a)[1]
const sum=(list,by=h=>h.damage)=>list.reduce((n,x)=>n+by(x),0)
const plural=(name,n)=>n>1&&!/s$/.test(name)?name+'s':name
const many=name=>/s$/.test(name)
const whys=(...names)=>({hits,taken})=>sum(hits.filter(h=>names.includes(h.why)))/taken

// Habits that cost a pilot armour. `of` is the share of the damage that came through it, and `fix` what to do instead.
const HABITS={
  vent:{of:whys('vent'),weight:1.5,text:'while you were venting',fix:'Vent behind cover.'},
  heat:{of:whys('heat'),weight:1.4,text:'while you were overheated',fix:'Stop firing a moment sooner.'},
  down:{of:whys('fallen'),weight:1.4,text:'while you were on the ground'},
  leave:{of:whys('rising'),weight:1.3,text:'while you were getting out of your stance',fix:'Leave it behind cover.'},
  reel:{of:whys('staggered'),weight:1.2,text:'while you were stumbling'},
  // Only its own gun throws a mech back: a shot on the ground that is over its limit.
  kick:{of:whys('thrown'),weight:1.2,text:'while the kick of your own gun had you off balance',
    fix:({me:{mech:{brace}}})=>brace?.start==='hold'&&brace.limit>1?'Take your stance before you fire it.':'Fire it from your thrusters.'},
  rear:{of:({hits,taken})=>sum(hits.filter(h=>h.side==='rear'))/taken,weight:1.4,text:'in the back',fix:'Keep them in front of you.'},
  // News only when it cost more than its share of the time.
  still:{of:({hits,taken})=>sum(hits.filter(h=>h.still))/taken,news:(part,{round,me})=>part>round.still[me.id]/round.time+.1,weight:.9,text:'while you stood still'}
}
const habits=c=>c.taken<60?[]:Object.entries(HABITS).map(([kind,{of,news,weight,text,fix}])=>{
  const part=of(c),hint=typeof fix==='function'?fix(c):fix
  return part>=.22&&(!news||news(part,c))&&{kind,part,weight:part*weight,text:`You took ${share(part)} of your damage ${text}.${hint?' '+hint:''}`}
})
// The gun that hurt most, and what its own numbers say about it.
function gun({hits,taken,foe}){
  const guns={}
  for(const h of hits){
    const spec=foe.weapons[h.weapon]?.spec
    if(!spec)continue
    const g=guns[plain(spec.name)]??={name:plain(spec.name),spec,ids:new Set(),damage:0}
    g.damage+=h.damage;g.ids.add(h.weapon)
  }
  const worst=Object.values(guns).sort((a,b)=>b.damage-a.damage)[0]
  if(!worst||taken<60||worst.damage<taken*.45)return
  const {spec,ids,damage}=worst,name=plural(worst.name,ids.size),they=many(name),windup=Math.min(...[...ids].map(id=>foe.weapons[id].spec.windup||0))
  const hint=windup>=.5?`${they?'They need':'It needs'} ${windup} seconds before a shot. Move when you see it.`
    :spec.range<=70?`${they?'They reach':'It reaches'} ${spec.range} m. Stay further out.`
    :spec.homing>=1?'Put cover between you before they arrive.'
    :spec.speed<=150?`From 100 m a shot takes ${(100/spec.speed).toFixed(1)} seconds to reach you. Change direction when you see it leave.`:''
  return {kind:'gun',weight:damage/taken*.75,text:`You took ${share(damage/taken)} of your damage from their ${name}.${hint?' '+hint:''}`}
}
// The gun that wasted most of its shots, and why: the rival's interceptor, or the distance.
function aim({me,foe,round}){
  const guns={}
  for(const s of round.shots)if(s.who===me.id){
    const name=plain(me.weapons[s.weapon]?.spec.name??'')
    if(name)(guns[name]??={name,ids:new Set(),shots:[]}).shots.push(s),guns[name].ids.add(s.weapon)
  }
  return Object.values(guns).filter(g=>g.shots.length>=6).map(({name,ids,shots:all})=>{
    const shots=all.filter(s=>s.landed||!s.stopped),stopped=all.length-shots.length,lost=stopped/all.length
    if(lost>=.3)return {kind:'stopped',weight:.2+lost*.8,text:`Their interceptor shot down ${stopped} of the ${all.length} shots from your ${plural(name,ids.size)}. ${charge(foe)}`}
    const landed=shots.filter(s=>s.landed),missed=shots.filter(s=>!s.landed).map(s=>s.far).sort((a,b)=>a-b),rate=landed.length/shots.length
    if(rate>=.3)return
    const half=Math.floor(missed[Math.floor(missed.length*.4)]/10)*10,near=landed.length?sum(landed,s=>s.far)/landed.length:0
    const far=half>=40&&half>near?` Most of the misses left from over ${half} m.`:''
    return {kind:'aim',weight:(.42-rate)*1.4,text:`Your ${plural(name,ids.size)} hit with ${landed.length} of ${shots.length} shots.${far}`}
  })
}
function charge(foe){
  const s=foe.system('interceptor')
  return !s||s.lost?'It is gone now.':s.left?`It has ${s.left} round${s.left>1?'s':''} left.`:'It is empty unless their crew loads it.'
}
// The part of the rival that is closest to breaking off, of those that its crew could patch.
function weak({foe}){
  const {mech,hand}=foe,own=z=>!mech.hand||!(z.name in mech.hand.guns)||z.name===hand.gun?.id&&z.name===hand.home
  const z=Object.values(foe.zones).filter(z=>!z.vital&&!z.lost&&own(z)&&(guns(z).length||mech.zones[z.name].lost.speed)).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0]
  function guns({name}){return name===mech.hand?.zone?[hand.gun].filter(Boolean):mech.zones[name].weapons.map(id=>mech.weapons[id])}
  if(!z||z.hp>z.max*.35)return
  const name=partName(mech,z.name).toLowerCase(),load=/^arm/.test(z.name)?`, and it carries the ${plain(guns(z)[0].name)}`:''
  return {kind:'weak',weight:.8-z.hp/z.max,text:`Their ${name} ${many(name)?'are':'is'} close to breaking${load}. Aim there unless their crew patches it.`}
}
const heat=({foe,round})=>round.hot[foe.id]>round.time*.15&&
  {kind:'hot',weight:.3+round.hot[foe.id]/round.time,text:`Their guns were down for ${Math.round(round.hot[foe.id])} seconds to cool. Push then.`}
const totals=({taken,dealt})=>({kind:'totals',weight:.05,text:taken||dealt?`You dealt ${Math.round(dealt)} and took ${Math.round(taken)}.`:'Nobody landed a shot. Get closer.'})

function scene(ledger,who,round){
  const {fighters}=ledger.battle,me=fighters[who],foe=fighters.find(f=>f.team!==me.team),hits=round.hits.filter(h=>h.who===who)
  return {me,foe,round,hits,taken:sum(hits),dealt:sum(round.hits.filter(h=>h.by===who))}
}
// `said` holds what the chief said in earlier breaks. It does not repeat itself, and it notices when a habit is gone.
export function chief(ledger,who,said=[]){
  const c=scene(ledger,who,ledger.now),facts=[...habits(c),gun(c),...aim(c),weak(c),heat(c),totals(c)].filter(Boolean)
  const last=said.at(-1),habit=HABITS[last?.kind]
  if(habit&&c.taken>=60){
    const part=habit.of(c)
    if(part<last.part/2)facts.push({kind:'better',weight:.6,text:`Better. You took ${part?`only ${Math.max(1,Math.round(part*100))}%`:'none'} of your damage ${habit.text} this time.`})
  }
  return facts.filter(f=>!said.some(s=>s.kind===f.kind)).sort((a,b)=>b.weight-a.weight)[0]??totals(c)
}
