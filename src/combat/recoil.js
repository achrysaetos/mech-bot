// Every gun kicks the mech that fires it. A shot within the body's limit rocks it, a shot over the
// limit throws it back, and a stance raises the limit. How a body takes the kick is in mech/brace.js.
import {Vector3} from 'three'
import {TIMESTEP, SKID, turned} from '../mech/drive.js'

const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3),{min,max}=Math
const FIRING=1.1                // seconds that a mech counts as firing after a shot
const SLIDE=[.8,3.5]            // metres thrown back at the limit, and for each limit more
const DAZE=[.35,.6,1.1]         // seconds of stumbling at the limit, for each limit more, and at most
const HEAVY=.4,FADE=3.5         // a shot of this share of the limit leaves the body rocking for up to FADE seconds, and the next one adds to it
const LOOSE=2.2                 // a mech off the ground or on its thrusters is pushed this much further

export const recoil=battle=>{
  for(const f of battle.fighters)f.recoil={asked:0,firing:0,left:0,load:0,pending:null}
  const at=f=>round(f.middle)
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
      else if(gun)input={...input,[gun.spec.slot]:true}
      return {...input,brace:brace.start==='fire'?r.firing>0&&input.forward>.2:!!input.brace||r.asked>0||!!r.pending}
    },
    // The trigger of a gun that needs the stance puts the mech in it first.
    ready(yes,f,w){
      const {stand}=f.drive
      if(!yes||!w.spec.brace||f.mech.brace?.start!=='hold'||!stand.most||stand.set)return yes
      if(!stand.broken)f.recoil.pending=w.id
      return false
    },
    before(dt){
      for(const f of battle.fighters){
        const r=f.recoil,{stand}=f.drive
        report(f)
        for(const key of ['asked','firing','left'])r[key]=max(0,r[key]-dt)
        r.load=max(0,r.load-stand.standing*dt/FADE)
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
      const {drive}=f,{stand}=drive,{impulse,brace,burst}=w.spec,r=f.recoil
      r.firing=FIRING
      if(brace)r.asked=max(r.asked,brace)
      if(!impulse)return
      const back=dir.clone().setY(0).normalize().negate(),share=(impulse+r.load)/stand.limit
      stand.recoil(impulse,turned(back.clone(),-drive.yaw))
      if(impulse>HEAVY*stand.standing)r.load+=impulse
      const grounded=drive.altitude<=0&&drive.boost<.3,thrown=grounded&&share>1?SLIDE[0]+SLIDE[1]*(share-1):0
      if(thrown){
        r.load=0
        r.left=min(DAZE[2],DAZE[0]+DAZE[1]*(share-1))
        stand.fall()
        if(drive.stagger)drive.stagger({x:back.x,z:back.z,power:share})
        else f.stun=max(f.stun,r.left)
        drive.push.addScaledVector(back,thrown*SKID)
      }else drive.push.addScaledVector(back,impulse/stand.tonnes*(grounded?1:LOOSE))
      battle.emit('recoil',{who:f.id,weapon:w.id,impulse,share:Math.round(share*1e3)/1e3,thrown:Math.round(thrown*100)/100,at:at(f)})
    },
    after(){
      for(const e of battle.events)if(e.type==='zone')battle.fighters[e.who].drive.stand.lose(e.zone)
      for(const f of battle.fighters)report(f)
    }
  }
}
// How much of its limit one pull of a trigger takes when all these guns fire as soon as they can, as fired()
// adds it up. Over 1 the mech is thrown back. A gun that needs the stance is fired from it.
export function pull(f,guns){
  const {stand}=f.drive,limit=guns.some(w=>w.spec.brace)&&stand.spec?.start==='hold'?stand.firm:stand.limit
  const shots=guns.flatMap(({phase,clock,left,spec})=>Array.from({length:phase==='firing'?left:spec.burst},(_,i)=>[clock+(phase==='ready'?spec.windup:0)+i*spec.gap,spec.impulse]))
  let {load}=f.recoil,last=0,most=0
  for(const [t,impulse] of shots.sort((a,b)=>a[0]-b[0])){
    const heavy=impulse>HEAVY*limit
    load=max(0,load-limit*(t-last)/FADE);last=t
    most=max(most,(impulse+(heavy?load:0))/limit)
    if(heavy)load+=impulse
  }
  return most
}
