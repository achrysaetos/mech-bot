// Remote charges. One button throws them and sets them off. A charge flies in an arc, bites into whatever it meets, and
// rides along when that is a mech. It goes off when its owner says so, or when somebody shoots it or a blast reaches it.
import {Vector3} from 'three'
import {turned, loft} from '../../../mech/drive.js'
import {cast, nearest} from '../../../combat/shapes.js'
import {seat, onJoint, back, spent} from '../../../combat/support.js'
import {PLACES, THIRD} from './model.js'

const ID='charges',vector=(...v)=>new Vector3(...v)
export const FLIGHT={speed:36,drop:24,radius:.3,range:150}   // m/s, m/s² and metres. It reaches about 50 m
export const WHIP=.07,BEAT=.42     // seconds from the button to the moment it leaves the wheel, and between two throws
export const FUZE=.7               // seconds until a charge that has bitten can be set off
const RIPPLE=.07,LAMP=.5,SPREAD=.5 // seconds between two of a row, the radius that a shot has to meet, and the part of a blast that sets off others
const LOOSE=.022                   // how far a throw strays, in radians
const WHEEL=24,DAMP=.62            // spring of the wheel, 1/s

const flat=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
// The shot that flies, made from the entry in the armory.
const shells=new WeakMap()
const shell=spec=>{if(!shells.has(spec))shells.set(spec,Object.freeze({...spec,...FLIGHT,kind:'shell',sticky:true,seek:0}));return shells.get(spec)}

export const rules=battle=>{
  let blind=false                  // while a charge itself looks for something to hold on to
  const stuck=()=>battle.fields.filter(p=>p.kind==='charge'&&!p.spent),mine=f=>stuck().filter(p=>p.who===f.id)
  const look=(from,step,r,owner)=>{blind=true;const hit=battle.trace(from,step,r,owner);blind=false;return hit}
  const middle=p=>p.at.clone().addScaledVector(p.out,.16)

  function toss(f,s){
    const i=s.rounds-1,{drive}=f,spec=f.mech.weapons[ID],from=seat(f,ID+':bomb'+i).at(PLACES[i].at),{aim}=f.input
    const want=aim?vector(...aim).sub(from):turned(vector(0,0,30),drive.yaw).setY(-from.y),dir=loft(want,FLIGHT).normalize()
    // Its arm may reach through a wall. The charge then sticks to the near side of it.
    const root=drive.pos.clone().setY(from.y),reach=from.clone().sub(root),block=look(root,reach,FLIGHT.radius,f)
    if(block.t<=1)from.copy(root).addScaledVector(reach,Math.max(0,block.t-.02))
    s.rounds--
    // No two throws are quite the same, so two charges do not land on top of each other.
    const slack=()=>(battle.random()-.5)*2*LOOSE
    dir.add(vector(slack(),slack(),slack())).normalize()
    const shot=launch(f,spec,from,dir.clone().multiplyScalar(FLIGHT.speed))
    battle.emit('throw',{who:f.id,weapon:ID,shot:shot.id,at:flat(from),dir:flat(dir),left:s.left})
    spent(battle,f,s)
  }
  function launch(f,spec,at,vel){
    const shot={id:++battle.count,who:f.id,weapon:ID,spec:shell(spec),kind:'shell',mount:null,at,vel,left:FLIGHT.range,seek:0,target:null,back:false,spent:false}
    battle.shots.push(shot)
    return shot
  }
  // The way the surface looks at the place that was met, from three rays side by side.
  function face(at,dir,owner){
    const u=vector(dir.z,0,-dir.x),step=dir.clone().multiplyScalar(2.4)
    if(u.lengthSq()<1e-6)u.set(1,0,0)
    u.normalize()
    const v=vector().crossVectors(dir,u),ray=(a,b)=>{const from=at.clone().addScaledVector(dir,-1).addScaledVector(u,a).addScaledVector(v,b),{t}=look(from,step,0,owner);return t<=1?from.addScaledVector(step,t):null}
    const [a,b,c,d]=[ray(-.2,-.2),ray(.2,-.2),ray(0,.25),ray(0,0)],foot=d??a??b??c??at.clone().addScaledVector(dir,FLIGHT.radius)
    let out=a&&b&&c?b.clone().sub(a).cross(c.clone().sub(a)).normalize():null
    if(out&&out.dot(dir)>0)out.negate()
    // Across an edge the three rays land on different faces.
    if(!out||out.lengthSq()<.5||out.dot(dir)>-.12)out=dir.clone().negate()
    return {foot,out}
  }
  function stick(s,hit,step){
    const owner=battle.fighters[s.who],dir=step.clone().normalize(),at=s.at.clone().addScaledVector(step,hit.t),{foot,out}=face(at,dir,owner)
    const p={id:++battle.count,kind:'charge',who:s.who,team:owner.team,weapon:ID,spec:owner.mech.weapons[ID],at:foot,out,radius:s.spec.splash,left:Infinity,arm:FUZE,pulse:0,spent:false,on:null,terrain:battle.terrain,fuse:null}
    if(hit.who!==null){
      const e=battle.fighters[hit.who],[v]=e.volumes.filter(v=>v.zone===hit.zone).map(v=>[v,nearest(at,[v]).near]).sort((a,b)=>a[1]-b[1])[0]
      p.on={who:e.id,zone:hit.zone,joint:v.joint,at:onJoint(e,v.joint,foot).toArray(),out:back(e.drive,v.joint,out.clone()).toArray()}
    }
    s.spent=true;battle.fields.push(p)
    battle.emit('stick',{who:s.who,weapon:ID,shot:s.id,field:p.id,at:flat(foot),dir:flat(out),on:p.on&&{who:p.on.who,zone:p.on.zone},...hit.material&&{material:hit.material}})
  }
  // It has lost its hold and drops. One that has been set off goes off where it is instead.
  function slip(p){
    p.spent=true
    const shot=launch(battle.fighters[p.who],p.spec,middle(p),p.out.clone().multiplyScalar(1.5))
    battle.emit('slip',{who:p.who,weapon:ID,field:p.id,shot:shot.id,at:flat(p.at)})
  }
  const holds=p=>{
    if(p.on){const e=battle.fighters[p.on.who],{zone}=p.on;return !(e.zones[zone].lost&&e.mech.zones[zone].sheds)&&!e.away.has(zone)&&!e.stowed.has(zone)}
    if(p.terrain===battle.terrain)return true
    p.terrain=battle.terrain
    return look(p.at.clone().addScaledVector(p.out,.4),p.out.clone().multiplyScalar(-1),.05,battle.fighters[p.who]).t<=1
  }
  // `by` is the fighter who set it off.
  function light(p,by,wait){if(!p.fuse||p.fuse.left>wait)p.fuse={left:wait,by:p.fuse?.by??by.id}}
  function blast(p){
    p.spent=true
    battle.emit('blast',{who:p.who,by:p.fuse.by,weapon:ID,field:p.id,at:flat(p.at),dir:flat(p.out),on:p.on&&{who:p.on.who,zone:p.on.zone}})
    battle.strike(battle.fighters[p.who],p.spec,{t:0,who:p.on?.who??null,zone:p.on?.zone??null},middle(p),p.out.clone().negate(),{field:p.id})
    p.lit=p.fuse.by
  }
  return {
    before(dt){
      for(const f of battle.fighters){
        const s=f.system(ID)
        if(!s)continue
        const own=mine(f),flying=()=>battle.shots.some(o=>o.who===f.id&&o.weapon===ID&&!o.spent),ready=own.filter(p=>!p.arm&&!p.fuse),{cues}=f.drive
        s.armed=ready.length
        // Only the last charge is waited for, so a wish ends when the crew has brought new ones.
        if(s.rounds)s.wish=false
        if(f.alive&&!s.lost){
          if(s.whip){if(!(s.whip=Math.max(0,s.whip-dt)))toss(f,s)}
          else if(s.pressed||s.wish){
            if(ready.length){
              const near=p=>p.at.distanceTo(f.drive.pos)
              ready.sort((a,b)=>near(a)-near(b)).forEach((p,i)=>light(p,f,i*RIPPLE))
              battle.emit('trigger',{who:f.id,weapon:ID,count:ready.length});s.armed=0;s.clock=.25
              s.wish=!s.rounds&&(own.length>ready.length||flying())
            }else if(s.pressed&&s.rounds&&!s.clock){s.whip=WHIP;s.clock=BEAT}
            // The last one is out but has not bitten yet: it goes off as soon as it can.
            else if(s.pressed&&!s.rounds)s.wish=own.length>0||flying()
          }
        }else s.whip=0
        // The wheel springs on by a third with each throw. It sets off before the charge leaves it.
        const goal=THIRD*(s.full-s.rounds+(s.whip?1:0))
        s.jolt+=((goal-s.bend)*WHEEL*WHEEL-s.jolt*2*DAMP*WHEEL)*dt;s.bend+=s.jolt*dt
        // Full again after a whole turn.
        if(!goal&&s.bend>THIRD*2.5)s.bend-=THIRD*3
        cues['spun.'+ID]=s.bend
      }
      for(const p of stuck()){
        const held=holds(p)
        if(!held&&!p.fuse){slip(p);continue}
        if(held&&p.on){const {drive}=battle.fighters[p.on.who];p.at.copy(drive.locate(p.on.joint,p.on.at));p.out.copy(drive.heading(p.on.joint,p.on.out))}
        if(p.fuse&&(p.fuse.left-=dt)<=0)blast(p)
      }
    },
    flight(hit,s,step){
      if(!s.spec.sticky||!hit)return hit
      const met=hit.charge?look(s.at,step,s.spec.radius,battle.fighters[s.who]):hit
      if(met.t>1)return met
      stick(s,met,step)
      return null
    },
    // A charge is something to shoot at, for everybody but the mech that wears it.
    trace(hit,from,step,r,owner){
      if(blind)return hit
      for(const p of stuck()){
        if(p.on?.who===owner.id)continue
        const at=middle(p),t=cast(from,step,{shape:'capsule',a:at,b:at,r:LAMP},r,hit.t)
        if(t<hit.t)hit={t,who:null,zone:null,charge:p.id}
      }
      return hit
    },
    landed(f,spec,hit,at,dir,source){
      const p=source.field&&battle.fields.find(p=>p.id===source.field&&p.lit!==undefined)
      // Whoever shoots it turns it against its owner, too.
      if(p&&battle.fighters[p.lit].team!==p.team)for(const e of battle.fighters)if(e.alive&&e.team===p.team){
        const spot=nearest(at,e.volumes),share=1-spot.near/spec.splash
        if(share<=0)continue
        if(spec.shove)battle.shove(e,e.drive.pos.clone().sub(at),spec.shove*share)
        battle.damage(battle.fighters[p.lit],e,spot.zone,spec.damage*share,spec.id,spot.at,e.centre.sub(at).normalize(),source,spec)
      }
      const by=p?battle.fighters[p.lit]:f
      for(const q of stuck()){
        const near=q.at.distanceTo(at)
        if(hit.charge===q.id)light(q,by,.02)
        else if(spec.splash&&near<spec.splash*SPREAD)light(q,by,.05+near*.012)
      }
    }
  }
}
