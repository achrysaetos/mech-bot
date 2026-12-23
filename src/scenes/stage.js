// The big moments of a duel: the entrances, the crew breaks, the finishing blow and the victory.
//
// A scene is the same fight with a script in place of the pilots. The actors are real fighters: they
// walk, brace, fire and recoil through the rules, and the poses of a script lie on top. The rules never
// notice. An entrance is played in a second match that is thrown away, and a finish begins when the
// result already stands.
//
// A script is a generator. `yield 1.2` waits that many seconds of the fight, `yield ()=>...` waits
// until it is true, and `yield*` runs another script.
import {Vector3} from 'three'
import {TIMESTEP} from '../mech/drive.js'
import {Actor} from './actor.js'
import {lens} from './lens.js'
import {card} from './card.js'
import {entrance} from './entrance.js'
import {service} from './service.js'
import {finish, victory} from './finish.js'
import {spoils, trophy} from './trophy.js'

const LONGEST=6                       // seconds after which a wait gives up, so that no scene can hang
const SCRIPTS={entrance,finish,trophy,victory}

export function stage({root,eye,place,fx,ground,pipeline}){
  const camera=lens({ground}),text=card({skip}),crews=service({root,fx,eye,ground,pipeline,place}),guns=spoils({root,pipeline})
  const calm=matchMedia('(prefers-reduced-motion:reduce)')
  let match=null,cast=[],now=null

  const emit=(type,detail)=>now.events.push({type,time:match.battle.time,...detail})
  const send=(stage,actor=null)=>{
    now.stage=stage
    emit('scene',{scene:now.name,stage,who:actor?.id??null,at:(actor?.at??new Vector3()).toArray()})
  }
  // Begin a scene. `then(skipped)` is called when it has ended.
  function play(name,options={},then=null){
    stop()
    const actors=cast.map(c=>new Actor(c,match,fx,emit))
    now={name,stage:null,then,events:[],actors,pace:1,wait:0,until:null,waited:0,clock:0,age:0,lamps:[]}
    now.script=SCRIPTS[name]({match,battle:match.battle,ground,place,fx,actors,camera,text,options,send,during,spoils:guns,
      cut:camera.cut,pace(value){now.pace=value},
      // Lamps of the scene, until it asks for others: [{at, color, power, reach}]. `at` is a point, or a function that returns one.
      lamps(...list){now.lamps=list}})
    document.body.classList.add('scene','scene-'+name)
    camera.reset(match,actors)
    eye.guest(()=>now&&{...camera.picture(now.pace),pace:now.pace})
    text.show(name)
    advance(0)
  }
  // Call fn(share, seconds) on every tick for a while.
  function* during(seconds,fn){
    for(let t=0;t<seconds;t+=TIMESTEP){fn(t/seconds,t);yield TIMESTEP}
    fn(1,seconds)
  }
  function advance(dt){
    const s=now
    s.clock+=dt
    if(s.until){
      s.waited+=dt
      if(!s.until()&&s.waited<LONGEST)return
      s.until=null
    }else if((s.wait-=dt)>1e-9)return
    while(now===s){
      const {value,done}=s.script.next()
      if(done){end();return}
      if(typeof value==='function'){if(value())continue;s.until=value;s.waited=0;return}
      s.wait+=value
      if(s.wait>1e-9)return
    }
  }
  function end(skipped=false){
    const s=now
    if(!s)return
    stop()
    s.then?.(skipped)
  }
  // Leave the scene without a sequel, for a new fight.
  function stop(){
    if(!now)return
    now.script.return?.()
    for(const a of now.actors)a.leave()
    document.body.classList.remove('scene','scene-'+now.name)
    text.show(null);eye.guest(null);now=null
  }
  // To the end at once. A script leaves things as they must be in its `finally`. A victory has no end,
  // and a key that was still meant for the fight does not skip the finish.
  function skip(){if(now&&now.name!=='victory'&&(now.name!=='finish'||now.age>.8))end(true)}
  return {
    play,skip,stop,
    get on(){return !!now},
    get name(){return now?.name??null},
    get state(){return now&&{name:now.name,stage:now.stage,clock:now.clock}},
    // One tick, in place of match.step().
    step(input){
      const s=now
      for(const a of s.actors)a.trigger=input
      advance(TIMESTEP)
      if(now!==s)return s.events
      const {battle}=match,events=battle.step(s.actors.map(a=>a.act()))
      match.events=events
      events.push(...s.events.splice(0))
      for(const e of events)for(const a of s.actors)a.hear(e)
      if(s.name==='victory')match.clock+=TIMESTEP
      return events
    },
    crews,guns,
    reset(next,crew){stop();match=next;cast=crew;crews.reset(next,crew);guns.reset(next,crew)},
    event(e){crews.event(e)},
    face(){
      crews.face()
      for(const {at,color,power,reach=60} of now?.lamps??[])pipeline?.glow?.(typeof at==='function'?at():at,color,power,reach)
    },
    update(world,m,dt){crews.update(world,m,dt);guns.update(world);if(now){now.age+=dt;for(const a of now.actors)a.update();camera.update(world,dt)}},
    calm:()=>calm.matches
  }
}
