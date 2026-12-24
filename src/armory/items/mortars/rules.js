// The mortar fires at a place and not at a mech. The button marks the spot under the crosshair, and all six bombs go
// there, wherever the pilot looks by then.
//   weapon.mark    [x,0,z] where they would land now, or null
//   weapon.called  the spot is marked and the bombs are on their way out
//   battle.marks   the marks that lie on the floor now, for pilots and for the picture: {who, team, weapon, at, radius,
//                  since, lands, until, shells, gap}, in seconds of the battle. A mark goes when its last bomb is down
import {Vector3} from 'three'
import {loft} from '../../../mech/drive.js'
import {cast} from '../../../combat/shapes.js'

const {min, max, cos, sin, sqrt, PI, hypot}=Math
const NEAR=11,EDGE=3        // metres: nearer than this it would hit itself, and how far off the arena wall it stays
const RING=2.7              // the first bomb lands on the mark, the other five this far round it
const EYES=1.2              // heights of the mech from which the pilot looks down on the floor
const LEAD=1.4              // seconds that the crosshair may lie ahead of a mech that moves, see src/arena/sight.js
const SKIN=.6               // metres from a wall that still count as on it
const AIMED=.2,WAIT=2.5       // radians that the pipes may be off before the spot is called, and seconds they get to turn
const FAST=16               // pipes a second that can go down
const flat=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3),from=new Vector3(),want=new Vector3(),look=new Vector3(),way=new Vector3()

// It could carry a little further. That is left for a mech that backs away while it fires.
export const reaches=({speed,drop})=>.9*speed**2/drop
// Whether the crosshair lies on this mech, or where it will be, and not on a wall that hides it.
function on(battle,f,e,aim){
  way.copy(e.drive.vel).multiplyScalar(LEAD)
  const k=min(1,max(0,look.copy(aim).sub(e.centre).dot(way)/(way.lengthSq()||1)))
  if(look.copy(e.centre).addScaledVector(way,k).distanceTo(aim)>e.reach+1)return false
  if(!battle.solids.some(s=>cast(aim,way.set(0,.01,0),s,SKIN,1)<1))return true
  look.copy(f.drive.pos).setY(f.drive.altitude+f.mech.height*EYES);way.copy(e.centre).sub(look)
  return !battle.solids.some(s=>cast(look,way,s,0,1)<1)
}
// The spot that a pilot marks by looking at `aim`. A mech is marked at its feet. A wall is no spot: the line of sight
// goes on through it to the floor behind, so a crosshair low on the wall marks close behind it and a high one far.
export function spotted(battle,f,spec,aim){
  if(!aim)return null
  const {pos,altitude}=f.drive,[x,y,z]=aim,far=reaches(spec),spot=from.set(x,y,z)
  let along=x-pos.x,over=z-pos.z
  if(y>.6&&!battle.fighters.some(e=>e.alive&&e.team!==f.team&&on(battle,f,e,spot))){
    const high=altitude+f.mech.height*EYES,k=high>y+.3?high/(high-y):Infinity,d=hypot(along,over)||1,most=min(k,2*far/d)
    along*=most;over*=most
  }
  const d=hypot(along,over)||1,k=min(max(d,NEAR),far)/d,at=[pos.x+along*k,0,pos.z+over*k],out=hypot(at[0],at[2]),room=battle.arena.radius-EDGE
  return out>room?[at[0]*room/out,0,at[2]*room/out]:at
}
export const rules=battle=>{
  const own=battle.fighters.filter(f=>f.weapons.mortars).map(f=>({f,w:f.weapons.mortars,sent:0,sunk:0,held:0}))
  const of=f=>own.find(s=>s.f===f)
  battle.marks=[]
  // The way a bomb leaves a pipe for a place, `want`.
  const thrown=(at,spec)=>loft(want.sub(from.copy(at)),spec).normalize()
  function call({f,w}){
    const {speed,drop,splash,burst,gap,windup,mounts}=w.spec,d=hypot(w.mark[0]-f.drive.pos.x,w.mark[2]-f.drive.pos.z)
    const up=sqrt((1+sqrt(max(0,1-(d*drop/speed**2)**2)))/2)*speed      // how fast a bomb leaves upwards
    const left=windup+(up+sqrt(up*up+2*drop*f.drive.muzzle(mounts[0]).at.y))/drop,at=flat(look.set(...w.mark))
    w.called=true
    battle.marks.push({who:f.id,team:f.team,weapon:w.id,at,radius:splash,since:battle.time,lands:battle.time+left,until:battle.time+left+(burst-1)*gap,shells:burst,gap})
    battle.emit('mark',{who:f.id,weapon:w.id,at,radius:splash,shells:burst,gap,left:Math.round(left*100)/100})
  }
  return {
    before(){
      for(const s of own){
        const {f,w}=s,{spec}=w
        if(w.phase!=='ready')continue
        // A salvo that was cut short by a jam costs the whole reload, as one that a stun ended does.
        if(w.called&&s.sent&&s.sent<spec.burst)w.clock=max(w.clock,spec.cooldown)
        w.called=false;s.held=0
        w.mark=f.alive&&!w.disabled?spotted(battle,f,spec,f.input.aim):null
        for(const m of spec.mounts)if(w.mark)f.drive.point[m]=w.mark;else delete f.drive.point[m]
      }
    },
    line(dir,f,spec,mount){
      const w=f.weapons.mortars
      if(spec.id!=='mortars'||!w?.mark)return dir
      const i=spec.mounts.indexOf(mount),a=i*2*PI/5,{at,dir:pipe}=f.drive.bore(mount)
      want.set(...w.mark);if(i)want.x+=RING*cos(a),want.z+=RING*sin(a)
      thrown(at,spec)
      // Once the spot is called every bomb goes there, even if the mech turns away.
      const off=w.called?0:pipe.angleTo(want)
      return off>spec.gimbal?pipe.lerp(want,spec.gimbal/off).normalize():want.clone()
    },
    fired(f,w){if(w.id==='mortars')of(f).sent++},
    after(dt){
      for(const s of own){
        const {f,w}=s,{spec}=w
        if(w.phase==='windup'&&!w.called&&w.mark){
          const {at,dir}=f.drive.bore(spec.mounts[0])
          want.set(...w.mark)
          if(dir.angleTo(thrown(at,spec))<=AIMED)call(s)
          // The body still turns to the spot. It gives up when that takes too long, and gets the heat back.
          else if((s.held+=dt)<WAIT)w.clock=spec.windup
          else{w.phase='ready';w.clock=0;f.heat=max(0,f.heat-spec.heat)}
        }
        // Loaded again: every pipe is up, and the first is the first to fire.
        if(w.phase==='windup'||w.phase==='ready'&&!w.clock)s.sent=s.sunk=w.turn=0
        s.sunk=min(s.sent,s.sunk+FAST*dt);f.drive.cues['sunk.mortars']=s.sunk
      }
      battle.marks=battle.marks.filter(m=>of(battle.fighters[m.who]).w.called&&['windup','firing'].includes(battle.fighters[m.who].weapons[m.weapon].phase)||battle.shots.some(s=>!s.spent&&s.who===m.who&&s.weapon===m.weapon))
    }
  }
}
