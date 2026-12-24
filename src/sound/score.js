// What plays when. Reads the events and the state of a fight, and asks the mixer for sounds. Changes nothing in the fight.
// The names of the sounds are in bake.js, the events in src/combat/README.md and src/PARTS.md.
import {cast} from '../combat/shapes.js'
import {Vector3} from 'three'
import {MOMENTS, HELD} from './moments.js'
import {characterOf} from './machines.js'
import {louder} from './mixer.js'
import {flames} from './guns/fire.js'
import {winch} from './guns/harpoon.js'

const {min,max,abs,hypot,sqrt,sin,exp,log2,random}=Math,clamp=(n,lo,hi)=>max(lo,min(hi,n))
const between=(a,b)=>a+(b-a)*random()
const FLYING=6,WHOOSH=16                                // loops for shots in the air, and how near one must pass to be heard
const JOINTS=['knee','hip','ankle']
const CATCH=2.4                                         // a worn drive groans when it breaks loose, at most once in so many seconds
// The alarms of the cockpit share one loudspeaker: how urgent each is, and for how many seconds it speaks.
export const ALARMS={overheat:[3,1],threat:[3,.28],core:[2,.88],outside:[2,.46],lock:[2,.13],lost:[1,.64],fault:[1,.5],hot:[1,.32],cooled:[0,.39]}
// How starved something that runs badly is right now, 0 to 1: about `hz` gulps a second, never at an even pace.
const gulp=(t,hz)=>clamp(.45+1.5*sin(6.28*hz*t+1.9*sin(1.7*hz*t)),0,1)

// Eight pellets that strike in the same tick are one blow.
function merge(queue){
  const blows=new Map(),out=[]
  for(const q of queue){
    const {e}=q,key=e.type==='hit'&&e.field===undefined?[e.who,e.by,e.weapon,e.time].join():null,twin=key&&blows.get(key)
    if(twin){twin.e.damage+=e.damage;twin.bare||=q.bare;continue}
    const own={...q,e:{...e}}
    if(key)blows.set(key,own)
    out.push(own)
  }
  return out
}

export class Score{
  constructor(mixer,eye,place){this.mixer=mixer;this.eye=eye;this.place=place;this.actors=[];this.queue=[];this.flying=new Map();this.beds=new Map();this.quiet()}
  quiet(){Object.assign(this,{thrill:0,cheered:-9,clock:0,bolt:0,held:false,staged:false,lockAt:0,coreAt:0,outAt:0,tuned:0,said:{until:0},shade:new Map(),levels:new Map()})}
  reset(match){
    this.stop();this.quiet();this.match=match;this.from=match.battle.time
    this.actors=match.battle.fighters.map(f=>({f,id:f.mech.id,tons:characterOf(f.mech).tons,loops:{},turns:new Map(),spool:new Map(),jet:0,work:0,burning:0,armed:new Set(),charging:new Map(),loading:new Map(),beams:new Map(),called:null,freeing:new Map(),stuck:new Map(),caught:0,missed:-9,ticked:0,hot:false}))
    this.count=Math.ceil(match.clock)+1
  }
  stop(){
    for(const a of this.actors){for(const l of [...Object.values(a.loops),...[...a.beams.values()].map(b=>b.ray)])l?.end();a.loops={};a.beams.clear()}
    for(const mark of this.flying.values())mark.loop?.end()
    for(const l of this.beds.values())l.end()
    this.flying.clear();this.beds.clear();this.queue=[];this.mixer.hush()
  }
  // The fighter that the person sits in, or null.
  get mine(){const {player}=this.match;return player>=0&&this.eye.watch===player?this.actors[player]:null}
  // Events come in before the picture moves on. They are played together with it, each at its own moment.
  // `last`, `spec` and `bare` have to be read now, because the fight goes on.
  event(e){
    // In a hit, `who` is the one that was struck. The gun belongs to the other.
    const w=e.weapon&&this.actors[e.type==='hit'?e.by:e.who]?.f.weapons[e.weapon]
    // Whether a shot met plate or went into open machinery.
    const zone=e.type==='hit'&&this.actors[e.who].f.zones[e.struck]
    this.queue.push({e,spec:w?.spec,last:e.type==='fire'&&!!w&&w.left<=0,wait:max(0,(w?.at??0)-e.time),bare:!!zone?.plate&&!(zone.plate[e.side]>0)})
  }
  update(world,match,dt){
    const {mixer,eye}=this,{battle}=match,pace=max(.05,eye.pace??1)
    this.clock+=dt
    const {camera}=eye,e=camera.matrixWorld.elements
    mixer.listen(camera.position,Math.atan2(-e[8],-e[10]));mixer.tempo(pace);mixer.resound()
    // The veil of walls between a sound and the ear is looked up a few times a second.
    if((this.tuned-=dt)<=0){this.tuned=.12;this.shade.clear()}
    // A sound that fails is not worth a fight that stops.
    for(const {e,spec,last,wait,bare} of merge(this.queue.splice(0)))try{MOMENTS[e.type]?.call(this,e,{spec,last,wait,bare,when:clamp((e.time-this.from)/pace,0,.1)})}catch(error){console.error('sound:',e.type,error)}
    this.from=battle.time
    for(const a of this.actors)this.body(a,world,dt)
    this.shots(battle,pace);flames(this);this.arena(match,dt);this.cockpit(match,dt)
    mixer.track()
  }

  // ---- Helpers ----
  // How much of a sound a wall takes away: 0 to 1.
  behind(at,key){
    if(key!==undefined&&this.shade.has(key))return this.shade.get(key)
    const {ear}=this.mixer,from=new Vector3(ear.x,ear.y,ear.z),step=new Vector3(...at).sub(from)
    let veil=0
    for(const s of this.match.battle.solids)if(cast(from,step,s)<.97){veil=.75;break}
    if(key!==undefined)this.shade.set(key,veil)
    return veil
  }
  say(name,at,o={}){return this.mixer.play(name,{at,...o,behind:at?this.behind(at,o.key):0})}
  // Something heard from inside the cockpit, only when the person sits in one.
  tell(name,o){if(this.mine)this.mixer.play(name,o)}
  // An alarm. A more urgent one cuts in, any other has to wait until the loudspeaker is free. Returns whether it spoke.
  warn(name,when=0){
    const [rank,seconds]=ALARMS[name],{said,clock}=this,busy=clock<said.until
    if(!this.mine||busy&&rank<=said.rank)return false
    if(busy)this.mixer.cut(said.voice)
    this.said={rank,until:clock+when+seconds,voice:this.mixer.play('pit.'+name,{when})}
    return true
  }
  // Whether this duel ends with a finishing blow. Then nobody breaks apart before it.
  get filmed(){return this.actors.some(a=>a.f.drive.spared)}
  own(who){return this.mine?.f.id===who}
  chest(f){const p=f.drive.pos;return [p.x,f.drive.altitude+f.mech.height*.55,p.z]}
  // Where a piece of machinery is now, and the breech of a gun.
  piece(f,id){const w=f.works[id];return w?f.drive.locate(w.spec.joint,w.spec.at).toArray():this.chest(f)}
  breech(f,weapon){return this.piece(f,Object.keys(f.works).find(id=>{const {kind,weapons}=f.works[id].spec;return kind==='feed'&&weapons.includes(weapon)}))}
  // Weight comes on a leg. The worst of its joints speaks, louder the further it is gone.
  strain(a,leg,{when=0,gain=0}={}){
    const {k}=a.f.strain,[kind,gone]=JOINTS.map(j=>[j,k[j+'.'+leg]??0]).sort((x,y)=>y[1]-x[1])[0],own=this.own(a.f.id)
    if(gone>.08)this.say('hurt.'+(gone>.97?'post':kind),this.piece(a.f,kind+'.'+leg),{when:when+.03,rate:between(.95,1.05)*(40/a.tons)**.2,gain:.7*louder(gone)+gain+(own?3:0),near:own})
  }
  // What the stands think of it: 0 to 1.
  excite(by){this.thrill=min(1.3,this.thrill+by)}

  // ---- Machines ----
  // Joints, engine, thrusters, steam and sliding feet: sounds that go on and follow the machine.
  body(a,world,dt){
    const {f,id,loops}=a,{drive}=f,at=this.chest(f),own=this.own(f.id),veil=this.behind(at,f.id),{mixer}=this
    const run=(key,name,gain,rate,o={})=>{
      const on=gain>-34
      if(!on&&!loops[key])return
      loops[key]??=mixer.hold(name)
      loops[key]?.set({at,gain:max(gain,-60),rate,behind:veil,...o})
      a[key+'Rest']=on?0:(a[key+'Rest']||0)+dt
      if(a[key+'Rest']>1.5){loops[key]?.end();loops[key]=null}
    }
    // How fast the joints turn, whatever moves them.
    let spin=0
    if(world>1e-4)for(const name in drive.joints){
      const {q}=drive.joints[name],was=a.turns.get(name)
      if(was){spin+=min(4,2*Math.acos(min(1,abs(was.dot(q))))/world);was.copy(q)}
      else a.turns.set(name,q.clone())
    }
    a.work+=(min(1,spin/14)-a.work)*(1-Math.exp(-dt*14))
    const speed=drive.vel.length()/f.mech.chassis.walk,jet=f.alive?drive.jet:0,{k,lame}=f.strain
    // What a worn reactor and worn thrusters burn comes in gulps. A reactor that has just failed nearly stands.
    const starved=(k.reactor??0)*gulp(this.clock,2.3),choked=clamp(2.2*(1-f.strain.boost),0,1)*gulp(this.clock,3.1),miss=.55*exp(-(((this.clock-a.missed-.42)/.22)**2))
    run('servo',id+'.servo',f.alive?louder(a.work)+(own?2:0):-60,.72+.5*a.work)
    run('engine',id+'.engine',f.alive?-5+4*min(1,speed)+3*jet+3*min(1,f.heat/100)+(own?3:0)-7*starved-8*miss:-60,(.94+.12*min(1.4,speed)+.22*jet)*(1-.16*starved-miss),{time:.03})
    run('thrust',id+'.thrust',jet>.02?louder(jet)+(own?1:0)-15*choked:-60,(.82+.26*jet)*(1-.22*choked),{time:.025})
    run('scrape',id+'.scrape',drive.altitude<=0&&f.alive?louder(max(clamp((drive.push.length()-1)/5,0,1.4),drive.reactions?.dragging?.9*max(lame.L,lame.R):0)):-60,.8+.05*drive.push.length())
    const open=f.alive&&(f.overheated||f.venting)
    run('steam','aid.steam',open?-1:-60,1)
    // The fans of its drones, wherever those fly. One that comes closer sounds higher.
    for(const d of f.system('drones')?.drones??[]){
      const {ear}=mixer,dx=ear.x-d.at.x,dy=ear.y-d.at.y,dz=ear.z-d.at.z,closing=(dx*d.vel.x+dy*d.vel.y+dz*d.vel.z)/(hypot(dx,dy,dz)||1),key='drone'+f.id+d.n,turns=d.rate/75
      run('drone'+d.n,'gun.drones.fan',turns>.12&&!f.zones[d.zone].lost?louder(min(1,turns*turns))+(own&&!d.aloft?2:0):-60,(.35+.65*turns)*(d.n?1.05:.97)*343/(343-clamp(closing,-60,60)),{at:d.at.toArray(),behind:d.aloft?this.behind(d.at.toArray(),key):veil,time:.04})
    }
    // The gear on its back. Its rules set `burn` and `wild`, 0 to 1.
    const burn=f.alive&&f.system('leapjets')?.burn||0,wild=f.alive&&f.system('overdrive')?.wild||0
    run('roar','jets.roar',burn>.02?louder(burn)+(own?1:0):-60,.8+.3*burn,{time:.03})
    run('whine','jets.whine',wild>.02?louder(wild)+(own?3:0):-60,.65+.75*wild,{time:.08})
    this.arms(a,run);winch(a,run,own,world)
    // Nothing takes the heat away from a dead radiator, so the metal around it stretches and ticks.
    if(!open&&f.alive&&k.cooling>.35&&f.heat>45&&this.clock>a.ticked){a.ticked=this.clock+between(1.8,2.6);this.say(id+'.cool',this.piece(f,'cooling'),{gain:8*k.cooling*f.heat/100+(own?4:0),near:own})}
    if(jet>.25&&a.jet<=.25&&this.clock-a.burning>.35)this.say(id+'.ignite',at,{near:own})
    if(jet<.2&&a.jet>=.2){this.say(id+'.cut',at,{near:own});a.burning=this.clock}
    a.jet=jet
    for(const [weapon,beam] of a.beams){
      beam.ray??=mixer.hold(beam.name+'.burn')
      if(this.match.battle.time-beam.lit<HELD)beam.ray?.set({at:beam.at,time:.02,behind:veil})
      else{beam.ray?.end(.03);this.say(beam.name+'.after',beam.at,{gain:own?3:0});a.beams.delete(weapon)}
    }
    // A stun, a lost gun or the bell stops a charge. `fire` takes it off the list, so that it rings out.
    for(const [weapon,voice] of a.charging)if(f.weapons[weapon]?.phase!=='windup'){mixer.cut(voice);a.charging.delete(weapon)}
    for(const [weapon,voice] of a.loading){const w=f.weapons[weapon];if(!f.alive||w.disabled||!w.clock&&w.phase==='ready'){if(voice)mixer.cut(voice);a.loading.delete(weapon)}}
    if(own)for(const w of a.armed)if(!f.weapons[w]||f.weapons[w].disabled)a.armed.delete(w)
      else if(f.weapons[w].phase==='ready'&&!f.weapons[w].clock){a.armed.delete(w);this.tell('pit.ready')}
  }
  // Turrets and arms. A worn drive grates for as long as it turns, and lets go with a groan when it was stuck.
  arms(a,run){
    const {f}=a,{offsets}=f.drive,own=this.own(f.id)
    let most=0,at
    for(const name in f.strain.servo){
      const o=offsets[name],{slow}=f.strain.servo[name],gone=clamp(1.4*(1-slow),0,1)
      if(!o||!f.alive||gone<.08)continue
      const turns=gone*min(1,1.5*hypot(o.vy||0,o.vp||0)/(o.joint.aim.rate*slow)),since=a.stuck.get(name)
      if(turns>most){most=turns;at=name}
      if(o.stuck){if(since===undefined)a.stuck.set(name,this.clock)}
      else if(since!==undefined){
        a.stuck.delete(name)
        if(gone>.35&&this.clock-since>.12&&this.clock>a.caught){a.caught=this.clock+CATCH;this.say('hurt.loose',this.joint(f,name),{gain:louder(gone)+(own?3:0),near:own,rate:(40/a.tons)**.2})}
      }
    }
    run('grate','hurt.grate',most>.02?louder(most)+(own?3:0):-60,(.8+.35*most)*(40/a.tons)**.2,at&&{at:this.joint(f,at)})
  }
  joint(f,name){return f.drive.locate(name,f.mech.joints[name].at).toArray()}

  // ---- Shots in the air ----
  shots(battle,pace){
    const {mixer,flying}=this,{ear}=mixer,near=[]
    const seen=new Set()
    for(const s of battle.shots){
      const dx=ear.x-s.at.x,dy=ear.y-s.at.y,dz=ear.z-s.at.z,d=hypot(dx,dy,dz)||1,closing=(dx*s.vel.x+dy*s.vel.y+dz*s.vel.z)/d
      seen.add(s)
      let mark=flying.get(s)
      if(!mark)flying.set(s,mark={closing})
      // It has just gone past.
      if(mark.closing>0&&closing<=0&&d<WHOOSH&&s.kind==='shell'&&s.who!==this.eye.watch)
        this.say('hit.whizz',[s.at.x,s.at.y,s.at.z],{gain:louder(1-d/WHOOSH)+4,rate:between(.9,1.1)*(s.spec.damage>50?.6:1),near:true})
      mark.closing=closing
      const loud=s.kind==='missile'?'fly.motor':s.spec.splash>=5||s.spec.damage>70?'fly.shell':null
      if(loud)near.push([d,s,loud,closing,mark])
    }
    near.sort((a,b)=>a[0]-b[0])
    near.forEach(([d,s,loud,closing,mark],i)=>{
      if(i>=FLYING){mark.loop?.end(.05);mark.loop=null;return}
      mark.loop??=mixer.hold(loud)
      const size=clamp(sqrt((s.spec.damage||14)/14),.5,2.2)
      mark.loop?.set({at:[s.at.x,s.at.y,s.at.z],rate:clamp(343/(343-closing*.9),.55,2)/sqrt(size),gain:-8+3*log2(size)-3*log2(max(1,near.length/2)),time:.03})
    })
    for(const [s,mark] of flying)if(!seen.has(s)){mark.loop?.end(.04);flying.delete(s)}
  }

  // ---- The place ----
  // People see it, breathe in, and only then shout.
  crowd(name,delay=.5,always=false){
    if(!always&&this.clock-this.cheered<4.5)return
    this.cheered=this.clock
    this.mixer.play('place.'+name,{when:delay+between(0,.2),gain:always?0:-3,rate:between(.96,1.04)})
  }
  bed(name,gain,rate=1,{key=name,...o}={}){
    let l=this.beds.get(key)
    if(!l){if(gain<=-50||!(l=this.mixer.hold(name)))return;this.beds.set(key,l)}
    l.set({gain,rate,time:.4,...o})
  }
  arena(match,dt){
    const {phase,clock}=match
    this.thrill*=Math.exp(-dt/7)
    if(this.thrill>.75&&this.clock-this.cheered>5){this.crowd('cheer',.3);this.thrill*=.7}
    const mood=min(1,max(this.thrill,this.place.crowd?.mood??0))
    this.bed('place.air',0);this.bed('place.murmur',this.held?-18:-3+9*mood,1+.08*mood)
    this.scenery(dt)
    // The last three seconds before a round starts, and before its bell. The clock stands still during an entrance.
    if(phase!=='over'&&phase!=='bell'&&!this.staged){
      const left=Math.ceil(clock-1e-6)
      if(left<this.count&&left<=3&&left>0)this.mixer.play('place.count')
      this.count=left
    }
    if(phase==='overtime'){
      // The ring hums loudest at its nearest point.
      const {x,z}=this.mixer.ear,r=hypot(x,z)||1,k=match.ring/r
      this.bed('place.ring',0,1,{at:[x*k,2,z*k],time:.1})
    }else if(this.beds.has('place.ring')){this.beds.get('place.ring').end();this.beds.delete('place.ring')}
  }

  // Machines of the arena, and the weather over it. scenery.js moves their levels.
  scenery(dt){
    const {noises=[],weather}=this.place,wet=weather?.rain??0,wind=hypot(...[weather?.wind??.12].flat())
    for(const {id,kind,at,level} of noises){
      const name='place.'+kind,key=name+id,sound=this.mixer.stock.get(name)
      if(kind==='rain'||!sound)continue
      if(sound.loops)this.bed(name,level>.02?louder(level):-60,1,{key,at,time:.15})
      // A horn in the harbour, a slab that starts to move: once each time that it comes on.
      else{if(level>.3&&!(this.levels.get(key)>.3))this.say(name,at,{key});this.levels.set(key,level)}
    }
    this.bed('place.rain',wet>.02?louder(wet):-60);this.bed('place.wind',-6+louder(max(.02,wind))/2)
    // Light first, then the sound: the strike is a few hundred metres away.
    const flash=weather?.flash??0
    // One strike flickers up to four times. A weak one is far away.
    if(flash>.12){
      if(this.bolt<=0)this.mixer.play('place.thunder',{when:between(.4,1)+1.6*(1-min(1,flash)),gain:-7+7*min(1,flash)+between(-1,1),rate:between(.85,1.1)})
      this.bolt=2
    }else this.bolt-=dt
  }

  // ---- What the pilot hears ----
  cockpit(match,dt){
    const me=this.mine
    if(!me||!me.f.alive||['ready','break','over'].includes(match.phase))return
    const {f}=me,{battle}=match,{clock}=this
    let near=Infinity
    for(const s of battle.shots)if(s.target===f.id&&!s.back)near=min(near,s.at.distanceTo(f.centre))
    if(near<Infinity&&clock>this.lockAt&&this.warn('lock'))this.lockAt=clock+clamp(near/110,.13,.7)
    const hot=f.heat>78&&!f.overheated
    if(hot&&!me.hot)this.warn('hot')
    me.hot=f.heat>(me.hot?68:78)
    if(f.health<.25&&clock>this.coreAt&&this.warn('core'))this.coreAt=clock+1.1+3*f.health
    if(match.phase==='overtime'&&hypot(f.drive.pos.x,f.drive.pos.z)>match.ring&&clock>this.outAt&&this.warn('outside'))this.outAt=clock+.9
  }
}
