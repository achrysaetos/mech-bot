// What each event of a fight sounds like. `this` is the Score, see score.js.
// Every entry gets the event and {when, spec, last}: seconds until it is due, the gun it came from, and whether it was the last round of a pull.
// The events are described in src/combat/README.md. An event without an entry is silent.
import {voiceOf} from './bake.js'

const {min,max,abs,log2,random}=Math,clamp=(n,lo,hi)=>max(lo,min(hi,n)),between=(a,b)=>a+(b-a)*random()
const SMALL=/^(smoke|interceptor|brick\d?)$/           // boxes on the armour, not limbs
export const HELD=.2                                    // pulses closer than this are one beam, in seconds

export const MOMENTS={
  // ---- Guns ----
  charge({who,weapon,windup},{when,spec}){
    const a=this.actors[who],name='gun.'+voiceOf(weapon)+'.charge.',exact=[...this.mixer.stock.keys()].filter(n=>n.startsWith(name))
      .sort((x,y)=>abs(x.slice(name.length)-windup)-abs(y.slice(name.length)-windup))[0]
    if(!exact)return
    a.charging=this.say(exact,this.chest(a.f),{when,rate:exact.slice(name.length)/windup,follow:()=>this.chest(a.f),gain:this.own(who)?2:0})
    const me=this.mine
    if(me&&me.f.id!==who&&spec?.damage>60&&a.f.input.target===me.f.id)this.tell('pit.threat',{when})
  },
  fire({who,weapon,at,time},{when,spec,last}){
    const a=this.actors[who],voice='gun.'+voiceOf(weapon),own=this.own(who)
    if(this.mixer.has(voice+'.burn')){
      const fresh=time-(a.lit??-9)>HELD
      a.lit=time;a.beam={name:voice,at}
      if(fresh)this.say(voice+'.shot',at,{when})
      return
    }
    const v=this.say(voice+'.shot',at,{when,rate:between(.97,1.03),gain:own?1:0,near:own})
    const force=(spec?.damage??20)/79
    if(v&&force>=.9){this.mixer.duck(3+4*min(1,force),.4);if(own)this.mixer.daze(.22*min(1.6,force),.8)}
    if(last)this.say(voice+'.after',at,{when:when+.02,follow:()=>this.chest(a.f),gain:own?3:0})
    if(own&&(spec?.cooldown??0)>=2)a.armed.add(weapon)
  },
  backblast({at,who},{when}){this.say('aid.backblast',at,{when,near:this.own(who)})},
  spent({who},{when}){if(this.own(who))this.tell('pit.empty',{when})},
  empty(e,o){MOMENTS.spent.call(this,e,o)},

  // ---- Heat ----
  overheat({who},{when}){
    const a=this.actors[who]
    this.say('aid.open',this.chest(a.f),{when});this.excite(.08)
    if(this.own(who))this.tell('pit.overheat',{when})
  },
  cooled({who},{when}){
    this.say('aid.shut',this.chest(this.actors[who].f),{when})
    if(this.own(who))this.tell('pit.cooled',{when})
  },
  vent({who,open},{when}){this.say(open?'aid.open':'aid.shut',this.chest(this.actors[who].f),{when})},

  // ---- The other end ----
  impact({at,splash,struck,weapon,material,piece},{when,spec}){
    const damage=spec?.damage??20
    if(splash){
      const size=splash<3?'bang':splash<6?'burst':'boom',plasma=spec?.kind==='beam'
      this.say('hit.'+(plasma&&size!=='bang'?'plasma':size),at,{when,rate:between(.94,1.06),gain:clamp(4*log2(damage/(size==='bang'?14:size==='burst'?30:60)),-7,4)})
      if(splash>=6&&damage>30)this.mixer.duck(4,.35)
    }
    if(struck!==null)return
    const steel=(material||this.match.battle.cover?.find(c=>c.id===piece)?.material)==='steel'
    if(steel)this.say(damage<12?'hit.ping':'hit.hit',at,{when,gain:-2})
    else this.say(damage<16?'hit.dirt':'hit.rubble',at,{when,gain:clamp(3*log2(damage/(damage<16?5:40)),-6,4)})
  },
  hit({who,by,weapon,struck,zone,damage,at,field},{when,spec}){
    const e=this.actors[who],own=this.own(who),heat=field!==undefined||spec?.kind==='beam'
    const [name,middle]=/shield/.test(struck||'')&&damage>8?['shield',40]:damage<7?['ping',3.5]:damage<21?['hit',13]:damage<56?['clang',34]:['crush',90]
    const gain=clamp(3*log2(damage/middle),-6,4),rate=between(.95,1.05)*(40/e.tons)**.15
    if(by===who||field!==undefined)this.say('hit.sear',at,{when,gain:-8})
    else{
      if(heat)this.say('hit.sear',at,{when,gain})
      this.say('hit.'+name,at,{when,rate,gain:heat?gain-7:gain,near:own})
      this.excite(damage/900)
    }
    if(!own||damage<4)return
    this.tell('pit.jolt',{when,gain:clamp(6*log2(damage/60),-16,3),rate})
    const force=clamp((damage-25)/90,0,1)
    if(force>0){this.mixer.daze(.35+.6*force,1+1.6*force);if(force>.35)this.tell('pit.ears',{when,gain:-8+8*force})}
    if(damage>12&&e.f.health<.5&&random()<.4)this.tell('pit.spark',{when:when+between(.05,.4)})
  },
  zone({who,zone,sheds,at},{when}){
    const a=this.actors[who],vital=a.f.mech.zones[zone]?.vital
    if(vital)return
    const small=SMALL.test(zone)
    this.say(sheds&&!small?'hit.tear':'hit.snap',at,{when,rate:small?1.35:(40/a.tons)**.2,gain:small?-7:0})
    if(small)return
    this.excite(.45);this.crowd('gasp',.35)
    if(this.own(who))this.tell('pit.lost',{when:when+.25})
  },
  down({who,at},{when}){
    const a=this.actors[who],from=[at[0],at[1]+a.f.mech.height*.5,at[2]],last=.5+.02*a.f.mech.height
    this.say(a.id+'.dead',from,{when})
    for(let t=.05;t<last-.1;t+=between(.09,.16))this.say('hit.bang',from,{when:when+t,rate:between(.9,1.3),gain:-5})
    // The recipe breathes in for .45 s before it blows.
    this.say('hit.reactor',from,{when:when+max(0,last-.45)})
    this.mixer.duck(8,1.2);this.excite(1);this.crowd('roar',last+.5,true)
  },

  // ---- Machines ----
  step({who,at},{when}){
    const a=this.actors[who],{drive}=a.f,pace=clamp(drive.vel.length()/a.f.mech.chassis.walk,0,1.6)
    this.say(a.id+'.step',at,{when,rate:between(.96,1.05),gain:-3+3*pace+(this.own(who)?1:0),near:this.own(who)})
    if(random()<.22)this.say(a.id+'.creak',this.chest(a.f),{when:when+between(.05,.3)})
  },
  jump({who,at},{when}){this.say(this.actors[who].id+'.jump',at,{when})},
  land({who,at},{when}){
    const own=this.own(who)
    this.say(this.actors[who].id+'.land',at,{when,near:own})
    if(own)this.tell('pit.jolt',{when,gain:-6})
  },
  // A part of a falling mech meets the floor: the trunk with all its weight, an arm or a knee with less.
  thud({who,part,at,load},{when}){
    if(load<.05)return
    // A wreck may end on its knees, so there every hard part counts as the fall.
    const {id,f}=this.actors[who],trunk=load>.6||load>=.4&&(!f.alive||/chest|pelvis/.test(part)),gain=6*log2(load)
    this.say(id+(trunk?'.fall':load>.25?'.land':'.step'),at,{when,gain:load>.25?gain+2:gain+14})
    this.say(load>.4?'hit.crush':'hit.clang',at,{when,gain:gain-3})
    if(load<.4)return
    if(this.own(who))this.tell('pit.jolt',{when,gain:trunk?0:-6})
    if(trunk){this.excite(.3);this.crowd('gasp',.35)}
  },
  stagger({who},{when}){this.say(this.actors[who].id+'.creak',this.chest(this.actors[who].f),{when,gain:8});this.excite(.06)},
  rise({who},{when}){const a=this.actors[who];for(const t of [0,.9,1.9])this.say(a.id+'.creak',this.chest(a.f),{when:when+t,gain:6})},
  stood({who}){this.crowd('cheer',this.actors[who].f.health<.4?.6:.3,true)},
  swing({who},{when}){const a=this.actors[who];this.say(a.id+'.creak',this.chest(a.f),{when,gain:5})},
  catch({at},{when}){this.say('aid.claws',at,{when,gain:-6})},
  brace({who,phase,broken,at},{when}){
    const a=this.actors[who],{id}=a
    if(phase==='in')this.say(id+'.creak',at,{when,gain:6})
    else if(phase==='set')this.say(id+'.set',at,{when})
    else if(phase==='out')this.say(broken?'hit.snap':id+'.stand',at,{when})
  },
  bite({who,at},{when}){const a=this.actors[who];this.say('hit.rubble',at,{when,rate:1.2,gain:-4});this.say(a.id+'.creak',at,{when})},
  recoil({who,thrown,impulse,at},{when}){
    if(!(thrown>0))return
    this.say(this.actors[who].id+'.creak',at,{when:when+.05,gain:8});this.excite(.06)
  },
  // Key poses of the animation report the moment when something touches.
  motion({who,mark,at},{when}){
    const a=this.actors[who],where=at||this.chest(a.f),name={knee:'.land',hand:'.step',body:'.fall',foot:'.step',lock:'.creak'}[mark]
    if(name)this.say(a.id+name,where,{when,gain:mark==='knee'?-3:0})
  },

  // ---- The match ----
  phase({phase,round},{when}){
    const all=(name,o)=>this.mixer.play(name,{when,...o})
    if(phase==='fight'){all('place.go');this.thrill=max(this.thrill,.6);this.crowd('cheer',.4,true)}
    else if(phase==='bell'){all('place.bell');this.crowd('cheer',.6,true)}
    else if(phase==='ready')this.count=99
    else if(phase==='overtime')all('place.siren')
    else if(phase==='break'){for(const c of this.match.corners||[])this.say('place.stand',[c.at[0],1,c.at.at(-1)],{when})}
    else if(phase==='over'){all('place.finish',{when:when+(this.match.battle.fighters.some(f=>!f.alive)?1.9:0)});this.crowd('roar',2.4,true)}
  },

  // ---- New guns, the crews, smoke, bricks and the little turret ----
  rack({stage,at},{when}){
    // Racks and stands have a place on the floor, so [x,z].
    const up=[at[0],16,at.at(-1)],down=[at[0],1,at.at(-1)],name={siren:'siren',lower:'winch',down:'setdown',broken:'setdown'}[stage]
    if(name)this.say('place.'+name,stage==='down'||stage==='broken'?down:up,{when})
    if(stage==='siren')this.say('place.lamp',up,{when:when+.2})
  },
  swap({who,stage,at,weapon},{when}){
    const f=this.actors[who].f,where=at||this.chest(f),own=this.own(who),gain=own?3:0,name={drop:'drop',reach:'reach',lock:'turn',wake:'claws',cut:'empty'}[stage]
    if(stage==='cut'){if(own)this.tell('pit.empty',{when});return}
    if(name)this.say('aid.'+name,where,{when,gain,near:own})
    if(stage==='wake'){this.say('aid.prime',where,{when:when+.12,gain});this.excite(.15)}
    if(stage==='ready'&&own)this.tell('pit.ready',{when})
  },
  discard({at,who},{when}){this.say('aid.toss',at||this.chest(this.actors[who].f),{when})},
  smoke({at},{when}){this.say('aid.smoke',at,{when})},
  brick({at,who},{when}){this.say('aid.brick',at,{when});this.excite(.1);if(this.own(who))this.mixer.daze(.4,.9)},
  intercept({from,at},{when}){this.say('aid.intercept',from,{when});this.say('hit.flak',at,{when:when+.06,gain:-3})},
  guard({on},{when}){this.tell('aid.guard',{when,rate:on?1:.8})},
  crew({job,stage,at},{when}){
    if(stage==='done'){this.say('place.hoist',at,{when});return}
    const tools=job==='patch'?['weld','grind','weld','wrench']:job==='rearm'?['hoist','wrench','wrench']:['wrench','grind','wrench']
    tools.forEach((t,i)=>this.say('place.'+t,at,{when:when+i*between(1,1.9)+between(0,.4)}))
  },

  // ---- Cover: a slab cracks off, blocks break out, a tower goes over ----
  crack({at,size=1},{when}){this.say('hit.rubble',at,{when,rate:between(1.05,1.25),gain:-5+3*log2(max(.5,size))})},
  crumble({at,count=1},{when}){this.say('hit.crumble',at,{when,rate:between(.92,1.08),gain:clamp(2*log2(count),0,5)});this.excite(.05)},
  topple({at,to,left=2.5},{when}){this.say('hit.topple',at,{when,rate:2.5/left});this.crowd('gasp',.4)},
  crash({at,count=1,tower},{when}){
    this.say(tower?'hit.crash':'hit.crumble',at,{when,rate:tower?1:.8,gain:tower?0:clamp(2*log2(count),0,5)})
    if(tower){this.mixer.duck(8,1);this.excite(.8);this.crowd('cheer',1.1,true)}
  }
}
