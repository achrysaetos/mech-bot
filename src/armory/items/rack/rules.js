// The missiles are blind. They follow what the eye on the launcher sees, so it needs a clear line to the target for as
// long as they fly: no wall, no smoke, and not behind its back. Without one, or when the eye itself is shot to pieces, it
// shuts and they fly straight on.
import {cast} from '../../../combat/shapes.js'
import {stageOf} from '../../../combat/wear.js'
import {worn, counting, loading, slam, to} from '../tubes.js'

const WIDE=1.4                      // radians that the eye can turn away from the front of the chest
const KEEPS=.15                     // seconds that it holds on to a target behind something thin
const POP=[.16,15],PULL=110,FAST=47 // a charge throws the missile out at 15 m/s. Then the motor lights and it takes off
const SAG=24                        // m/s² that it falls until then
export const TUBES=12,SALVO=6
const EYE='rack.'+(TUBES+1)

export const rules=battle=>{
  const all=worn(battle,'rack',()=>({foe:null,sees:false,lost:9,lid:{x:0,v:0},gone:Array(TUBES).fill(0)}))
  // The mech that its missiles are after, or else the one that its pilot has marked.
  const marked=b=>battle.shots.findLast(s=>s.who===b.f.id&&s.weapon==='rack'&&s.target!==null)?.target??b.f.input.target??null
  const clear=(b,foe)=>{
    const {f,w}=b
    if(!f.alive||w.disabled||!foe?.alive||stageOf(f.works['motor.rack:eye'].wear)===3)return false
    const {at}=f.drive.muzzle(EYE),step=foe.centre.sub(at),front=f.drive.heading('rack:pods',[0,0,1])
    return front.setY(0).angleTo(step.clone().setY(0))<WIDE&&battle.sees(at,foe)&&!battle.solids.some(s=>cast(at,step,s,0,1)<1)
  }
  return {
    ...counting(battle,all),
    before(dt){
      for(const b of all){
        const {f,w,cue,gone,lid}=b,u=loading(b),id=marked(b),foe=id===null?null:battle.fighters[id],{point}=f.drive
        b.lost=clear(b,foe)?0:b.lost+dt
        const sees=foe!==null&&b.lost<KEEPS
        if(foe&&sees!==b.sees)battle.emit('gear',{who:f.id,weapon:w.id,what:sees?'sees':'blind'})
        Object.assign(b,{foe:id,sees});w.blind=foe!==null&&!sees
        if(foe)point[EYE]=foe.centre.toArray();else delete point[EYE]
        slam(lid,foe&&!sees||!f.alive||w.disabled?1:0,dt,90)
        cue('shut',lid.x);cue('sees',to(b.lamp??0,sees?1:0,dt*9));b.lamp=f.drive.cues['sees.rack']
        // The next salvo comes from the other half. New missiles go into this one while the launcher waits.
        gone.forEach((x,i)=>{
          const k=(i-b.first%TUBES+TUBES)%TUBES
          if(k<SALVO&&k<b.spent&&!b.stuck.has(i+1)&&!(u!==null&&u>=.5+k*.07))gone[i]=1
          else if(x){gone[i]=to(x,0,dt*5);if(x===1)battle.emit('gear',{who:f.id,weapon:w.id,what:'load'})}
          cue('gone'+(i+1),gone[i])
        })
      }
      for(const s of battle.shots)if(s.weapon==='rack'){
        s.age=(s.age??0)+dt
        const [pop,slow]=POP
        if(s.age<pop){s.vel.setLength(slow);s.vel.y-=SAG*dt}
        else s.vel.setLength(Math.min(FAST,slow+(s.age-pop)*PULL))
      }
    },
    seek(goal,s){
      if(s.weapon!=='rack')return goal
      const b=all.find(b=>b.f.id===s.who)
      return b?.sees&&b.foe===s.target&&s.age>POP[0]?goal:null
    }
  }
}
