// Every gun kicks the mech that fires it. A shot within the body's limit rocks it, a shot over the
// limit throws it back, and a stance raises the limit. How a body takes the kick is in mech/brace.js.
import {Vector3} from 'three'
import {TIMESTEP, SKID, turned} from '../mech/drive.js'

const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3),{min,max}=Math
const FIRING=1.1                // seconds that a mech counts as firing after a shot
const SLIDE=[.8,3.5]            // metres thrown back at the limit, and for each limit more
const DAZE=[.35,.6,1.1]         // seconds of stumbling at the limit, for each limit more, and at most
const HEAVY=.4,FADE=3.5         // a shot of this share of what it can take now leaves the body rocking for up to FADE seconds, and the next one adds to it
const KNEEL=1.7                 // its own gun never hits it harder than this, which is short of bringing it to its knees
const LOOSE=2.2                 // a mech off the ground or on its thrusters is pushed this much further

export const recoil=battle=>{
  for(const f of battle.fighters)f.recoil={asked:0,firing:0,left:0,load:0,pending:null,forced:null}
  const at=f=>round(f.middle)
  // A big shot that needs the stance can share its barrel with a plain one on another trigger. The barrel
  // fires one of them at a time, and after any shot both wait for the reload.
  const shared=(a,b)=>a.spec.slot!==b.spec.slot&&(a.spec.brace||b.spec.brace)&&a.spec.mounts?.some(m=>b.spec.mounts?.includes(m))
  const taken=(f,w)=>Object.values(f.weapons).some(o=>(o.phase==='windup'||o.phase==='firing')&&shared(o,w))
  function report(f){
    const {stand}=f.drive
    for(const phase of stand.changed.splice(0)){
      battle.emit('brace',{who:f.id,kind:stand.spec.kind,phase,broken:stand.broken,at:at(f)})
      if(phase==='set'&&stand.spec.bite)for(const {id,sole} of f.drive.legs){
        const spade='bite.'+id
        battle.emit('bite',{who:f.id,id,at:round((f.mech.mounts[spade]?f.drive.muzzle(spade).at:turned(new Vector3(0,0,-1.5),f.drive.yaw).add(sole)).setY(0))})
      }
    }
  }
  return {
    // Whether it wants its stance: by the pilot, a gun that needs it, another system, or on its own.
    input(input,f){
      const {brace}=f.mech,r=f.recoil
      if(!brace)return input
      const gun=r.pending&&f.weapons[r.pending]
      if(gun&&(input.boost||input.jump||gun.disabled||f.stun>0||f.overheated||!f.drive.stand.most||f.drive.stand.broken))r.pending=null
      r.forced=r.pending&&!input[gun.spec.slot]?gun.spec.slot:null
      if(r.forced)input={...input,[r.forced]:true}
      return {...input,brace:brace.start==='fire'?r.firing>0&&input.forward>.2:!!input.brace||r.asked>0||!!r.pending&&!taken(f,f.weapons[r.pending])}
    },
    // The trigger of a gun that needs the stance puts the mech in it first.
    ready(yes,f,w){
      const {stand}=f.drive,{pending,forced}=f.recoil
      // Only the guns that wait for the stance hear a trigger that is no longer held.
      if(forced===w.spec.slot&&!w.spec.brace)return false
      if(!yes||pending&&shared(f.weapons[pending],w))return false
      const free=!taken(f,w)
      if(!w.spec.brace||f.mech.brace?.start!=='hold'||!stand.most||stand.set&&free)return free
      if(!stand.broken)f.recoil.pending=w.id
      return false
    },
    spread:(radians,f)=>radians*f.given('spread'),
    before(dt){
      for(const f of battle.fighters){
        const r=f.recoil,{stand}=f.drive
        report(f)
        for(const key of ['asked','firing','left'])r[key]=max(0,r[key]-dt)
        r.load=max(0,r.load-stand.limit*dt/FADE)
        // A stance that helps lets the clocks of the guns run faster.
        const faster=(w,name)=>{const k=f.given(name);if(k!==1&&w.clock)w.clock=max(1e-5,w.clock-dt*(1/k-1))}
        for(const w of Object.values(f.weapons)){
          if(w.phase==='ready')faster(w,'cooldown')
          if(w.phase==='windup')faster(w,'windup')
          if(w.spec.brace&&(w.phase==='windup'||w.phase==='firing')){r.asked=max(r.asked,.05);if(r.pending===w.id)r.pending=null}
        }
      }
    },
    fired(f,w,from,dir){
      const {drive}=f,{stand}=drive,{impulse,brace}=w.spec,r=f.recoil
      r.firing=FIRING
      for(const o of Object.values(f.weapons))if(shared(o,w))o.clock=max(o.clock,min(o.spec.cooldown,w.spec.cooldown))
      if(brace){r.asked=max(r.asked,brace);if(r.pending===w.id)r.pending=null}
      if(!impulse)return
      const back=dir.clone().setY(0).normalize().negate(),heavy=impulse>HEAVY*stand.limit,share=(impulse+(heavy?r.load:0))/stand.limit
      stand.recoil(impulse,turned(back.clone(),-drive.yaw))
      if(heavy)r.load+=impulse
      // Off the ground a shot over the limit moves the mech as far, but there is nothing to stumble over.
      const grounded=drive.altitude<=0&&drive.boost<.3,slide=share>1?SLIDE[0]+SLIDE[1]*(share-1):0,thrown=grounded?slide:0
      if(slide)r.load=0
      if(thrown){
        r.asked=0;f.input.brace=false
        r.left=min(DAZE[2],DAZE[0]+DAZE[1]*(share-1))
        stand.fall()
        if(drive.stagger)drive.stagger({x:back.x,z:back.z,power:min(share,KNEEL)})
        else f.stun=max(f.stun,r.left)
        drive.push.addScaledVector(back,thrown*SKID)
      }else drive.push.addScaledVector(back,slide*SKID+impulse/stand.tonnes*(grounded?1:LOOSE))
      battle.emit('recoil',{who:f.id,weapon:w.id,impulse,share:Math.round(share*1e3)/1e3,thrown:Math.round(thrown*100)/100,at:at(f)})
    },
    after(){
      for(const e of battle.events)if(e.type==='zone')battle.fighters[e.who].drive.stand.lose(e.zone)
      for(const f of battle.fighters)report(f)
    }
  }
}
