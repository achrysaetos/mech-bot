// What each event of a fight sounds like. `this` is the Score, see score.js.
// Every entry gets the event and {when, spec, last, wait, bare}: seconds until it is due, the gun it came from, whether it was the last round of a pull,
// how many seconds later the gun begins to reload, and whether it went in where the plate has gone.
// The events are described in src/combat/README.md. An event without an entry is silent.
import {rowOf} from '../mech/carried.js'
import {voiceOf} from './bake.js'
import {FALL} from './guns/shoulders.js'
import {FUZE} from '../armory/items/charges/rules.js'
import {louder} from './mixer.js'

const {min,max,abs,log2,random}=Math,clamp=(n,lo,hi)=>max(lo,min(hi,n)),between=(a,b)=>a+(b-a)*random()
const SMALL=/^(smoke|charges|interceptor|(brick|drone)\d?)$/         // boxes on the armour, not limbs
const DROP=9                                            // metres that a loose piece falls in the first second, as in arena/wreck.js
const LAST={knee:'seize',hip:'seize',ankle:'seize',shoulder:'seize',elbow:'seize',motor:'seize',feed:'seize',thruster:'nozzle',cooling:'radiator',optics:'glass'}
const KNOCK=.34                                          // seconds into its sound at which a jammed gun is struck
// When a mech strikes its jammed gun, as shares of the time that it needs: where the `jam` motion in its handling.js hits.
export const knocks=(mech,weapon)=>{const hits=rowOf(mech,weapon)?.jam?.keys?.filter(k=>k.ease==='hit').map(k=>k.t);return hits?.length?hits:[.45,.7]}
// What the player's own shots do far away is louder than it would be, small hits most of all. He listens for it.
const dealt=(score,by,who,damage=0)=>score.own(by)&&!score.own(who)?clamp(17-damage/8,8,15):0
export const HELD=.2                                    // pulses closer than this are one beam, in seconds

export const MOMENTS={
  // ---- Guns ----
  charge({who,weapon,windup},{when,spec}){
    const a=this.actors[who],name='gun.'+voiceOf(weapon)+'.charge.',exact=[...this.mixer.stock.keys()].filter(n=>n.startsWith(name))
      .sort((x,y)=>abs(x.slice(name.length)-windup)-abs(y.slice(name.length)-windup))[0]
    if(!exact)return
    a.charging.set(weapon,this.say(exact,this.chest(a.f),{when,rate:exact.slice(name.length)/windup,follow:()=>this.chest(a.f),gain:this.own(who)?2:0}))
    const me=this.mine
    if(me&&me.f.id!==who&&spec?.damage>60&&a.f.input.target===me.f.id)this.warn('threat',when)
  },
  fire({who,weapon,at,time},{when,spec,last,wait}){
    const a=this.actors[who],voice='gun.'+voiceOf(weapon),own=this.own(who)
    a.charging.delete(weapon)
    if(this.mixer.has(voice+'.burn')){
      // Two hands can burn at once, so every gun has a loop of its own. score.js ends it.
      const beam=a.beams.get(weapon),fresh=!beam||time-beam.lit>HELD
      a.beams.set(weapon,{...beam,name:voice,at,lit:time})
      if(fresh)this.say(voice+'.shot',at,{when})
      return
    }
    const v=this.say(voice+'.shot',at,{when,rate:between(.97,1.03),gain:own?1:0,near:own})
    const force=(spec?.damage??20)/79
    if(v&&force>=.9){this.mixer.duck(3+4*min(1,force),.4);if(own)this.mixer.daze(.22*min(1.6,force),.8)}
    if(last){
      const after=this.say(voice+'.after',at,{when:when+wait+.02,follow:()=>this.chest(a.f),gain:own?3:0})
      // The mortar is heard loading for as long as that takes. score.js stops it when it is lost, or loaded by the crew.
      if(weapon==='mortars')a.loading.set(weapon,after)
    }
    // The first bomb is on its way to the mark. Before that, the salvo could still be called off.
    if(a.called?.weapon===weapon){
      const {at,radius,lands}=a.called,{mine}=this,under=mine&&mine.f.drive.pos.distanceTo({x:at[0],y:0,z:at[2]})<radius*1.6
      this.say(voice+'.falls',[at[0],12,at[2]],{when:when+max(0,lands-time-FALL),gain:under?6:0,near:under});a.called=null
    }
    if(own&&spec?.kind!=='gear'&&(spec?.cooldown??0)>=2)a.armed.add(weapon)
  },
  // A part of a gun or a launcher moves: a drawer slams home, a lid shuts. With `at` it happens out there, such as a grenade that bounces.
  gear({who,weapon,what,at,force=1},{when}){
    const {f}=this.actors[who],own=this.own(who),chest=()=>this.chest(f),gain=louder(force)+(own?2:0)
    this.say('gun.'+voiceOf(weapon)+'.'+what,at??chest(),at?{when,rate:between(.96,1.04),gain}:{when,follow:chest,near:own,gain})
  },
  // A spot for the bombs of a mortar. They are heard there as they fall, and louder by whoever stands on it.
  mark({who,at,weapon,radius,left,time}){this.actors[who].called={weapon,at,radius,lands:time+left}},
  // A flak shell bursts in the air, and takes along what it was fired at.
  flak({at,weapon,met,shots},{when}){
    this.say('gun.'+voiceOf(weapon)+'.bursts',at,{when,rate:between(.94,1.06),gain:met==='end'?-5:shots.length?2:0})
    if(shots.length)this.say('hit.flak',at,{when:when+.02,gain:-3})
  },
  swat({who,at},{when}){this.say('hurt.gut',at,{when,gain:2});if(this.own(who))this.excite(.1)},
  // The trigger was let go before the next row, so the gun reloads now. A beam that ends is heard in score.js already.
  short({who,weapon},{when,wait}){
    if(this.mixer.has('gun.'+voiceOf(weapon)+'.burn'))return
    const a=this.actors[who]
    this.say('gun.'+voiceOf(weapon)+'.after',this.chest(a.f),{when:when+wait+.02,follow:()=>this.chest(a.f),gain:this.own(who)?3:0})
  },
  backblast({at,who},{when}){this.say('aid.backblast',at,{when,near:this.own(who)})},
  spent({who},{when}){if(this.own(who))this.tell('pit.empty',{when})},
  empty(e,o){MOMENTS.spent.call(this,e,o)},

  // ---- The cable of a harpoon, see src/combat/cable.js ----
  hook({who,target,at},{when}){const own=this.own(who)||this.own(target);this.say('gun.harpoon.hook',at,{when,near:own,gain:own?3:0});this.excite(.15);if(this.own(target))this.tell('pit.jolt',{when,gain:-4})},
  taut({who,target,at,speed},{when}){
    const own=this.own(who)||this.own(target)
    this.say('gun.harpoon.taut',at,{when,near:own,gain:clamp(3*log2(speed/8),-7,3)+(own?3:0),rate:between(.95,1.05)})
    if(own)this.tell('pit.jolt',{when,gain:clamp(speed-16,-12,2)})
  },
  fray({who,target,at,left},{when}){const own=this.own(who)||this.own(target);this.say('gun.harpoon.fray',at,{when,near:own,gain:own?3:0,rate:1.25-.35*left})},
  snap({who,weapon,target,at},{when}){
    const own=this.own(who)||this.own(target),{f}=this.actors[who]
    this.say('gun.harpoon.snap',at,{when,near:own,gain:own?3:0});this.excite(.25)
    // No arm brings a second harpoon to a gun that is gone.
    if(f.alive&&f.weapons[weapon].rig)this.say('gun.harpoon.rig',this.chest(f),{when,follow:()=>this.chest(f),near:this.own(who),gain:this.own(who)?3:0})
  },
  // The part itself is heard in `zone`.
  rip({at},{when}){this.say('gun.harpoon.taut',at,{when,rate:.75,gain:3})},
  free({who,at,why},{when}){if(why!=='missed')this.say('gun.harpoon.free',at,{when,near:this.own(who),gain:this.own(who)?3:0})},
  home({who,at},{when}){this.say('gun.harpoon.home',at,{when,near:this.own(who),gain:this.own(who)?3:0})},

  // ---- Heat ----
  overheat({who},{when}){
    const a=this.actors[who]
    this.say('aid.open',this.chest(a.f),{when});this.excite(.08)
    if(this.own(who))this.warn('overheat',when)
  },
  cooled({who},{when}){
    this.say(this.actors[who].id+'.cool',this.chest(this.actors[who].f),{when:when+.4})
    this.say('aid.shut',this.chest(this.actors[who].f),{when})
    if(this.own(who))this.warn('cooled',when)
  },
  vent({who,open},{when}){this.say(open?'aid.open':'aid.shut',this.chest(this.actors[who].f),{when})},

  // ---- The other end ----
  impact({at,splash,struck,weapon,material},{when,spec}){
    const damage=spec?.damage??20
    const land='gun.'+voiceOf(weapon??'')+'.land'
    if(this.mixer.has(land)){this.say(land,at,{when,rate:between(.95,1.05)});this.mixer.duck(3,.4);return}
    if(splash){
      const size=splash<3?'bang':splash<6?'burst':'boom',plasma=spec?.kind==='beam'||spec?.round==='plasma'
      this.say('hit.'+(plasma&&size!=='bang'?'plasma':size),at,{when,rate:between(.94,1.06),gain:clamp(4*log2(damage/(size==='bang'?14:size==='burst'?30:60)),-7,4)})
      if(splash>=6&&damage>30)this.mixer.duck(4,.35)
    }
    if(struck!==null)return
    if(material==='steel'||material==='glass')this.say(damage<12?'hit.ping':'hit.hit',at,{when,gain:-2})
    else this.say(damage<16?'hit.dirt':'hit.rubble',at,{when,gain:clamp(3*log2(damage/(damage<16?5:40)),-6,4)})
  },
  // Plate that plasma has softened spits for as long as the first drops run off it.
  soften({at,share,who},{when}){if(share>.5)this.say('hit.sear',at,{when:when+.06,gain:2,near:this.own(who)})},
  alight({who,by,weapon},{when}){
    const e=this.actors[who],own=this.own(who)
    this.say('gun.'+voiceOf(weapon)+'.alight',this.chest(e.f),{when,follow:()=>this.chest(e.f),gain:own?3:dealt(this,by,who,60),near:own});this.excite(.1)
  },
  // Plate rings, and a player can be calm. Open machinery does not ring any more.
  hit({who,by,weapon,struck,zone,damage,at,field},{when,spec,bare}){
    const e=this.actors[who],own=this.own(who),heat=field!==undefined||spec?.kind==='beam',{bolted,vital,on}=e.f.mech.zones[struck]??{}
    const [name,middle]=bare?damage<7?['hurt.nick',3.5]:damage<30?['hurt.gut',14]:['hurt.maul',50]
      :bolted&&!on&&damage>8?['hit.shield',40]:damage<7?['hit.ping',3.5]:damage<21?['hit.hit',13]:damage<56?['hit.clang',34]:['hit.crush',90]
    const gain=clamp(3*log2(damage/middle),-6,4),rate=between(.95,1.05)*(40/e.tons)**.15,burn=(gain,far)=>{
      // A beam that stays on strikes twelve times a second, and all of it is one long burn.
      if(this.clock-(e.seared??-9)<.22)return
      e.seared=this.clock;this.say('hit.sear',at,{when,gain,near:far})
    }
    if(by===who||field!==undefined)burn(-8)
    else{
      if(heat)burn(gain,own)
      this.say(name,at,{when,rate,gain:gain+dealt(this,by,who,damage)-(heat?7:0),near:own})
      this.excite(damage/900)
    }
    if(!own||damage<4)return
    this.tell('pit.jolt',{when,gain:clamp(6*log2(damage/60),-16,3),rate})
    const force=clamp((damage-25)/90,0,1)
    if(force>0){this.mixer.daze(.35+.6*force,1+1.6*force);if(force>.35)this.tell('pit.ears',{when,gain:-8+8*force})}
    if(bare&&damage>12&&(vital||struck==='head'))this.tell('pit.spark',{when:when+.08})
  },
  // A round that leaves a thick plate again. A gun that pours gives one whine for every few rounds.
  glance({who,share,power,at},{when}){
    const e=this.actors[who],own=this.own(who),big=power>=30
    if(!big&&(random()<share||this.clock-(e.skipped??-9)<.11))return
    e.skipped=this.clock;this.say('hit.skip',at,{when,rate:big?between(.5,.6):between(.9,1.2),gain:(big?8:0)+(own?2:0),near:own})
  },
  zone({who,by,zone,sheds,at,along},{when}){
    // What went with an arm is heard with the arm.
    if(along)return
    const a=this.actors[who],vital=a.f.mech.zones[zone]?.vital
    if(vital)return
    if(a.f.mech.zones[zone]?.bolted){MOMENTS.breach.call(this,{who,by,zone,at},{when});return}
    const small=SMALL.test(zone)
    this.say(sheds&&!small?'hit.tear':'hit.snap',at,{when,rate:small?1.35:(40/a.tons)**.2,gain:small?-7:0})
    if(small)return
    this.excite(.45);this.crowd('gasp',.35)
    if(this.own(who))this.warn('lost',when+.25)
  },
  // ---- Armour and machinery, see src/combat/wear.js ----
  // A plate tears off. It falls as long as it has to, and lands on the side that the shot came from. A head has none that
  // could fall: `fell` is what the picture shows.
  breach({who,by,zone,side,at,dir=[0,0,0],fell=1},{when}){
    const {f}=this.actors[who],own=this.own(who),size=dealt(this,by,who,60)+clamp(3*log2((f.zones[zone].whole?.[side]??60)/60),-5,3),fall=Math.sqrt(max(0,at[1]-.5)/DROP)
    this.say('hurt.breach',at,{when,gain:size+(own?2:0),near:own})
    if(fell)this.say('hurt.plate',[at[0]-4*dir[0],.3,at[2]-4*dir[2]],{when:when+fall,gain:size})
    this.excite(.2)
    if(own)this.tell('pit.jolt',{when,gain:-5})
  },
  // Worn is heard in what the piece does. Only what breaks makes a sound of its own.
  fail({who,by,work,kind,stage},{when}){
    const a=this.actors[who],{f}=a,own=this.own(who),dead=stage===3
    if(stage<2||f.works[work].spec.weapons?.some(id=>f.weapons[id].jam))return
    const name=!dead&&LAST[kind]==='seize'?'burst':LAST[kind]??kind
    if(kind==='reactor')a.missed=this.clock+when
    this.say('hurt.'+name,this.piece(f,work),{when:when+.05,gain:(dead?1:-3)+(own?4:dealt(this,by,who,60)),near:own,rate:between(.96,1.04)*(40/a.tons)**.2})
    if(!own)return
    this.tell('pit.jolt',{when:when+.05,gain:dead?-6:-11,rate:.8});this.warn(dead?'lost':'fault',when+.45)
  },
  // The gun sticks, the mech strikes it loose, and it runs home.
  jam({who,weapon,seconds},{when}){
    const {f,freeing}=this.actors[who],near=this.own(who),gain=near?4:0,follow=()=>this.breech(f,weapon),at=follow()
    this.say('hurt.jam',at,{when,near,gain,follow})
    freeing.set(weapon,knocks(f.mech,weapon).map(share=>this.say('hurt.knock',at,{when:when+share*seconds-KNOCK,near,gain,follow})))
  },
  cleared({who,weapon},{when}){
    const {f,freeing}=this.actors[who],near=this.own(who)
    if(f.alive&&!f.weapons[weapon].disabled)this.say('hurt.clear',this.breech(f,weapon),{when,near,gain:near?4:0})
    else for(const v of freeing.get(weapon)??[])if(v)this.mixer.cut(v)
    freeing.delete(weapon)
  },
  misfire({who,at},{when}){const near=this.own(who);this.say('hurt.dud',at,{when,near,gain:near?5:0})},
  stutter({who},{when}){
    const {f}=this.actors[who],near=this.own(who);this.actors[who].burning=this.clock
    this.say('hurt.choke',this.piece(f,Object.keys(f.works).find(id=>f.works[id].spec.kind==='thruster')),{when,near,gain:near?3:0})
    if(near)this.tell('pit.jolt',{when,gain:-12})
  },
  buckle({who,leg,power},{when}){
    const a=this.actors[who],near=this.own(who)
    this.say('hurt.buckle',this.piece(a.f,'knee.'+leg),{when,near,gain:clamp(6*log2(power)-3,-3,3)+(near?2:0),rate:(40/a.tons)**.2})
    this.excite(.15);if(near)this.tell('pit.jolt',{when:when+.6,gain:-3})
  },

  down({who,at},{when}){
    const a=this.actors[who],from=[at[0],at[1]+a.f.mech.height*.5,at[2]],last=.5+.02*a.f.mech.height
    // It only goes down on a knee. The rest comes with the finishing blow, see `scene`.
    if(this.filmed){
      this.say('hit.crush',from,{when,gain:3});this.say('hit.bang',from,{when:when+.12,gain:-2});this.mixer.duck(8,1);this.crowd('gasp',.35,true)
      return
    }
    this.say(a.id+'.dead',from,{when})
    for(let t=.05;t<last-.1;t+=between(.09,.16))this.say('hit.bang',from,{when:when+t,rate:between(.9,1.3),gain:-5})
    // The recipe breathes in for .45 s before it blows.
    this.say('hit.reactor',from,{when:when+max(0,last-.45)})
    this.mixer.duck(8,1.2);this.excite(1);this.crowd('roar',last+.5,true)
  },

  // ---- Machines ----
  // It puts a bad leg down softly and falls onto the good one: a limp is heard as light and heavy in turn.
  step({who,leg,at},{when}){
    const a=this.actors[who],{drive,strain:{lame}}=a.f,pace=clamp(drive.vel.length()/a.f.mech.chassis.walk,0,1.6),spared=lame[leg]-lame[leg==='L'?'R':'L']
    this.say(a.id+'.step',at,{when,rate:between(.96,1.05)*(1-.08*max(0,-spared)),gain:-3+3*pace-(spared>0?7:4)*spared+(this.own(who)?1:0),near:this.own(who)})
    this.strain(a,leg,{when,gain:2*pace-2})
    if(random()<.22)this.say(a.id+'.creak',this.chest(a.f),{when:when+between(.05,.3)})
  },
  jump({who,at},{when}){this.say(this.actors[who].id+'.jump',at,{when})},
  land({who,at},{when}){
    const own=this.own(who)
    this.say(this.actors[who].id+'.land',at,{when,near:own})
    for(const leg of ['L','R'])this.strain(this.actors[who],leg,{when,gain:3})
    if(own)this.tell('pit.jolt',{when,gain:-6})
  },
  leap({who,at},{when}){const near=this.own(who);this.say('jets.leap',at,{when,near,follow:()=>this.chest(this.actors[who].f)});if(near)this.tell('pit.jolt',{when,gain:-8});this.excite(.1)},
  touchdown({who,at,power=1},{when}){
    const near=this.own(who);this.say('jets.touchdown',at,{when,near,gain:clamp(6*log2(power),-6,3),rate:between(.96,1.04)*(40/this.actors[who].tons)**.15})
    this.mixer.duck(5,.5);if(near){this.tell('pit.jolt',{when,gain:0});this.mixer.daze(.25,.8)}
  },
  kick({who,at,brake},{when}){const near=this.own(who);this.say(brake?'jets.brake':'jets.kick',at,{when,near,follow:()=>this.chest(this.actors[who].f)});if(near)this.tell('pit.jolt',{when,gain:brake?-12:-5})},
  overdrive({who,on},{when}){this.say(on?'jets.spool':'jets.burnout',this.chest(this.actors[who].f),{when,near:this.own(who),follow:()=>this.chest(this.actors[who].f)})},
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
  motion({who,mark,at,leg,side,speed=3},{when}){
    const a=this.actors[who],{drive}=a.f,foot=drive.walker?.leg?.(leg??side)?.sole,where=at||(foot?.isVector3?foot.toArray():[drive.pos.x,drive.altitude,drive.pos.z])
    const [name,gain,rate=1]={knee:['.land',-3],hand:['.step',-1,1.1],body:['.fall',0],plant:['.step',-1],slap:['.step',-13,1.5],lock:['.creak',3]}[mark]||[]
    if(name)this.say(a.id+name,where,{when,gain,rate:rate*between(.96,1.04)})
    if(mark==='skid')this.say('hit.dirt',where,{when,gain:clamp(speed-5,-6,3),rate:.8})
    else if(mark==='hand'||mark==='body')this.say(a.id+'.creak',this.chest(a.f),{when:when+.05,gain:6})
  },

  // ---- The match ----
  phase({phase,round},{when}){
    const all=(name,o)=>this.mixer.play(name,{when,...o})
    if(phase==='fight'){all('place.go');this.thrill=max(this.thrill,.6);this.crowd('cheer',.4,true)}
    else if(phase==='bell'){all('place.bell');this.crowd('cheer',.6,true)}
    else if(phase==='overtime')all('place.siren')
    else if(phase==='break'){for(const {f} of this.actors)this.say('place.stand',f.drive.pos.toArray(),{when:when+.4})}
    else if(phase==='over'&&!this.filmed){all('place.finish',{when:when+(this.match.battle.fighters.some(f=>!f.alive)?1.9:0)});this.crowd('roar',2.4,true)}
  },

  // ---- New guns, the crews, smoke, bricks and the little turret ----
  rack({stage,at},{when}){
    const floor=[at[0],1,at.at(-1)],up=[at[0],16,at.at(-1)],name={siren:'siren',lower:'winch',lift:'winch',down:'setdown',broken:'setdown',loaded:'hoist'}[stage]
    if(name)this.say('place.'+name,stage==='siren'||stage==='lower'?up:floor,{when})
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
  // The pot thumps, and the canister bursts and hisses .2 s later, see guns/gear.js.
  smoke({at,from},{when}){this.say('aid.smoke',from||at,{when})},
  brick({at,who},{when}){this.say('aid.brick',at,{when});this.excite(.1);if(this.own(who))this.mixer.daze(.4,.9)},
  // The attack drones. Their fans go on all the time, see score.js.
  drone({who,stage,at},{when}){
    const own=this.own(who),near=own&&stage!=='aim',name={throw:'throw',aim:'aim',catch:'catch',load:'load',loaded:'loaded'}[stage]
    if(name)this.say('gun.drones.'+name,at,{when,near,gain:own?2:0})
    if(stage==='down'){this.say('hit.burst',at,{when,gain:-1,rate:between(1.05,1.15)});this.excite(.25)}
  },
  drones({who,on},{when}){if(this.own(who))this.tell('aid.guard',{when,rate:on?1.15:.9})},
  intercept({from,at},{when}){this.say('aid.intercept',from,{when});this.say('hit.flak',at,{when:when+.06,gain:-3})},
  guard({on},{when}){this.tell('aid.guard',{when,rate:on?1:.8})},
  // A charge leaves the wheel, bites, and goes off as an `impact`. Who threw it hears in the cockpit when it is live.
  throw({who,at},{when}){const near=this.own(who);this.say('gun.charges.shot',at,{when,near,gain:near?2:0})},
  stick({who,at,on},{when}){
    const mine=on&&this.own(on.who)
    this.say('aid.stick',at,{when,near:mine,gain:mine?4:dealt(this,who,on?.who)})
    if(mine){this.tell('pit.jolt',{when,gain:-10});this.warn('threat',when)}
    if(this.own(who))this.tell('aid.armed',{when:when+FUZE})
  },
  slip({at},{when}){this.say('aid.slip',at,{when})},
  trigger({who},{when}){if(this.own(who))this.tell('aid.trigger',{when})},
  // A job takes five seconds.
  crew({who,job,stage},{when}){
    const at=this.chest(this.actors[who].f)
    if(stage==='done'){this.say('aid.claws',at,{when,gain:-9,rate:1.3});return}
    const tools={patch:['weld','grind','weld','wrench'],rearm:['hoist','wrench','wrench']}[job]
    tools.forEach((t,i)=>this.say('place.'+t,at,{when:when+i*5/tools.length+between(0,.35)}))
  },

  // ---- Cover: a slab cracks off, blocks break out, a tower goes over ----
  crack({at,size=1},{when}){this.say('hit.rubble',at,{when,rate:between(1.05,1.25),gain:-5+3*log2(max(.5,size))})},
  crumble({at,count=1},{when}){this.say('hit.crumble',at,{when,rate:between(.92,1.08),gain:clamp(2*log2(count),0,5)});this.excite(.05)},
  // Blocks without a hold: the last one tears loose now, and `crash` comes when they land.
  drop({at,count=1},{when}){this.say('hit.rubble',at,{when,rate:.85,gain:clamp(-5+2*log2(count),-5,2)})},
  topple({at,to,left=2.5},{when}){this.say('hit.topple',at,{when,rate:2.5/left});this.crowd('gasp',.4)},
  crash({at,count=1,tower},{when}){
    this.say(tower?'hit.crash':'hit.crumble',at,{when,rate:tower?1:.8,gain:tower?0:clamp(2*log2(count),0,5)})
    if(tower){this.mixer.duck(8,1);this.excite(.8);this.crowd('cheer',1.1,true)}
  },

  // ---- Entrances, finishing blows, the prize. Steps, shots and stances in a scene come as in a fight ----
  scene({scene,stage,who,at},{when}){
    const a=this.actors[who],where=at||a&&this.chest(a.f),say=(name,o)=>this.say(name,where,{when,...o}),all=(name,o)=>this.mixer.play(name,{when,...o})
    const id=a?.id
    // The stands hold their breath until the last blow, or until the person skips the scene and `victory` starts.
    this.staged=scene==='entrance'&&stage!=='end'
    this.held=scene==='finish'&&['kneel','aim','fire'].includes(stage)
    ;({
      'entrance dark':()=>all('place.hush'),
      'entrance arrive':()=>{say({longreach:'aid.open',broadside:'place.lift',thunderhead:id+'.creak'}[id]||id+'.ignite',{gain:id==='thunderhead'?5:0});this.crowd('cheer',.3,true)},
      // The doors behind it, only the first time that it is seen.
      'entrance gate':()=>say(id==='stiletto'?'place.spring':'place.door'),
      // Who comes down does it with a `land` event of its own. Thunderhead only puts its foot down, and Longreach stands up.
      'entrance land':()=>{if(id==='longreach')say(id+'.stand',{gain:3});else{if(id==='thunderhead')say(id+'.land',{gain:4});say('hit.rubble',{gain:-2})}this.mixer.duck(6,.8);this.crowd('roar',.35,true)},
      'entrance ready':()=>{say(id+'.wake');say(id+'.creak',{gain:4})},
      'break down':()=>say(id+'.dead'),
      'break dock':()=>say('aid.claws',{gain:-3,rate:.85}),
      'break up':()=>say(id+'.wake'),
      // It is dying: the motors run down and the stands go quiet.
      'finish kneel':()=>{say(id+'.dead',{when:when+.3,gain:4});say('hit.sear',{when:when+.6,gain:-4});this.thrill=0;all('place.hush',{when:when+.2})},
      'finish blow':()=>{say('hit.reactor',{gain:1});this.mixer.duck(12,1.6);this.mixer.daze(.9,2.2);this.crowd('roar',1.1,true)},
      // The gun bores into the floor. The arm that takes it sounds by itself, see `swap`.
      'trophy drop':()=>{say('hit.clang',{gain:3,rate:.8});say('hit.rubble',{when:when+.03})},
      'trophy lock':()=>this.crowd('roar',.5,true),
      'trophy stand':()=>{say(id+'.creak',{gain:4});this.crowd('roar',.5,true)},
      'victory start':()=>{if(this.filmed){all('place.finish',{when:when+.2});this.crowd('cheer',.5,true)}},
      'trophy raise':()=>{say(id+'.creak',{gain:6});all('place.go',{when:when+.4})}
    })[scene+' '+stage]?.()
  }
}
