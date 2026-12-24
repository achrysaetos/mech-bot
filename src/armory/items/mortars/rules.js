// The mortar fires at a place and not at a mech. The button marks the spot under the crosshair, and all six bombs go
// there, wherever the pilot looks by then.
//   weapon.mark    [x,0,z] where they would land now, or null
//   weapon.called  the spot is marked and the bombs are on their way out
import {Vector3} from 'three'
import {loft} from '../../../mech/drive.js'

const {min, max, cos, sin, sqrt, PI, hypot}=Math
const NEAR=11,EDGE=3        // metres: nearer than this it would hit itself, and how far off the arena wall it stays
const RING=2.7              // the first bomb lands on the mark, the other five this far round it
const EYES=1.2              // heights of the mech from which the pilot looks down on the floor
const FAST=16               // pipes a second that can go down
const flat=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3),from=new Vector3(),want=new Vector3()

export const reaches=({speed,drop})=>.96*speed**2/drop
// The spot that a pilot marks by looking at `aim`. A mech is marked at its feet. A wall is no spot: the line of sight
// goes on through it to the floor behind, so a crosshair low on the wall marks close behind it and a high one far.
export function spotted(battle,f,spec,aim){
  if(!aim)return null
  const {pos,altitude}=f.drive,[x,y,z]=aim,far=reaches(spec)
  const on=battle.fighters.find(e=>e.alive&&e.team!==f.team&&hypot(e.centre.x-x,e.centre.y-y,e.centre.z-z)<e.reach+1)
  let along=x-pos.x,over=z-pos.z
  if(!on&&y>.6){const high=altitude+f.mech.height*EYES,k=high>y+.3?high/(high-y):Infinity,d=hypot(along,over)||1,most=min(k,2*far/d);along*=most;over*=most}
  const d=hypot(along,over)||1,k=min(max(d,NEAR),far)/d,at=[pos.x+along*k,0,pos.z+over*k],out=hypot(at[0],at[2]),room=battle.arena.radius-EDGE
  return out>room?[at[0]*room/out,0,at[2]*room/out]:at
}
export const rules=battle=>{
  const own=battle.fighters.filter(f=>f.weapons.mortars).map(f=>({f,w:f.weapons.mortars,sent:0,sunk:0}))
  const of=f=>own.find(s=>s.f===f)
  return {
    before(){
      for(const s of own){
        const {f,w}=s,{spec}=w
        if(w.phase!=='ready')continue
        w.called=false
        w.mark=f.alive&&!w.disabled?spotted(battle,f,spec,f.input.aim):null
        for(const m of spec.mounts)if(w.mark)f.drive.point[m]=w.mark;else delete f.drive.point[m]
        // Loaded again: the first pipe is the first to fire.
        if(!w.clock)Object.assign(s,{sent:0,sunk:0}),w.turn=0
      }
    },
    line(dir,f,spec,mount){
      const w=f.weapons.mortars
      if(spec.id!=='mortars'||!w?.mark)return dir
      const i=spec.mounts.indexOf(mount),a=i*2*PI/5,{at,dir:pipe}=f.drive.bore(mount)
      want.set(...w.mark);if(i)want.x+=RING*cos(a),want.z+=RING*sin(a)
      loft(want.sub(from.copy(at)),spec).normalize()
      const off=pipe.angleTo(want)
      return off>spec.gimbal?pipe.lerp(want,spec.gimbal/off).normalize():want.clone()
    },
    fired(f,w){if(w.id==='mortars')of(f).sent++},
    after(dt){
      for(const s of own){
        const {f,w}=s
        if(w.phase==='windup'&&!w.called&&w.mark){
          w.called=true
          const {speed,drop,splash,burst,gap,windup}=w.spec,d=hypot(w.mark[0]-f.drive.pos.x,w.mark[2]-f.drive.pos.z)
          const up=sqrt((1+sqrt(max(0,1-(d*drop/speed**2)**2)))/2)*speed      // how fast a bomb leaves upwards
          battle.emit('mark',{who:f.id,weapon:'mortars',at:flat(new Vector3(...w.mark)),radius:splash,shells:burst,gap,left:Math.round((windup+(up+sqrt(up*up+2*drop*f.drive.muzzle(w.spec.mounts[0]).at.y))/drop)*100)/100})
        }
        s.sunk=min(s.sent,s.sunk+FAST*dt);f.drive.cues['sunk.mortars']=s.sunk
      }
    }
  }
}
