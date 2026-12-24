// Every gun kicks the mech that fires it. A shot within the body's limit rocks it, a shot over the
// limit throws it back, and a stance raises the limit. How a body takes the kick is in mech/brace.js.
import {Vector3} from 'three'
import {TIMESTEP, SKID, turned} from '../mech/drive.js'
import {flaw} from './wear.js'

const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3),{min,max}=Math
const FIRING=1.1                // seconds that a mech counts as firing after a shot
const SLIDE=[.8,3.5]            // metres thrown back at the limit, and for each limit more
const DAZE=[.35,.6,1.1]         // seconds of stumbling at the limit, for each limit more, and at most
const HEAVY=.4,FADE=3.5         // a shot of this share of what it can take now leaves the body rocking for up to FADE seconds, and the next one adds to it
const KNEEL=1.7                 // its own gun never hits it harder than this, which is short of bringing it to its knees
const LOOSE=2.2                 // a mech off the ground or on its thrusters is pushed this much further

export const recoil=battle=>{
  for(const f of battle.fighters)f.recoil={asked:0,firing:0,left:0,load:0,pending:null,forced:null,own:false,reload:{}}
  const at=f=>round(f.middle)
  // A big shot that needs the stance can share its barrel with a plain one. The barrel
  // fires one of them at a time and reloads after any shot. The big one goes into its stance and winds up
  // in that time, so `reload` holds only what is left of the wait before its wind-up.
  const shared=(a,b)=>a!==b&&(a.spec.slot!==b.spec.slot||a.spec.stance||b.spec.stance)&&(a.spec.brace||b.spec.brace)&&a.spec.mounts?.some(m=>b.spec.mounts?.includes(m))
  // One with `stance` never asks for the stance. It shares a trigger with a plain one that stands behind it in the
  // blueprint: in the stance it goes off first, and while it cools down the plain one does.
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
      // Once a shot that needs the stance winds up, the mech is committed: it can't hop out from under it.
      if(brace.start==='hold'&&f.drive.stand.set&&Object.values(f.weapons).some(w=>w.spec.brace&&w.phase==='windup'))input={...input,boost:false,jump:false}
      // A pull on the trigger while it stumbles from its own last shot counts too.
      if(r.own&&!r.pending&&brace.start==='hold')r.pending=Object.values(f.weapons).find(w=>w.spec.brace&&!w.spec.stance&&input[w.spec.slot]&&!w.clock&&!w.disabled)?.id??null
      const gun=r.pending&&f.weapons[r.pending]
      // The kick of its own gun or the heat of the shot itself does not make it forget the shot.
      if(gun&&(input.boost||input.jump||gun.disabled||!r.own&&(f.stun>0||f.drive.stand.broken)||f.overheated&&gun.phase==='ready'||!f.drive.stand.most))r.pending=null
      r.forced=r.pending&&!input[gun.spec.slot]?gun.spec.slot:null
      if(r.forced)input={...input,[r.forced]:true}
      // The trigger of a shield in the left hand holds it up.
      const held=!!input.brace||!!brace.slot&&!!input[brace.slot]
      return {...input,brace:brace.start==='fire'?r.firing>0&&input.forward>.2:held||r.asked>0||!!r.pending&&!taken(f,f.weapons[r.pending])}
    },
    // The trigger of a gun that needs the stance puts the mech in it first.
    ready(yes,f,w){
      const {stand,altitude}=f.drive,{pending,forced,own,reload}=f.recoil,{boost,jump}=f.input
      if(w.spec.place&&stand.level>.05&&f.mech.brace.rests===w.spec.place)return false
      // Only the guns that wait for the stance hear a trigger that is no longer held.
      if(forced===w.spec.slot&&!w.spec.brace)return false
      if(!yes||pending&&shared(f.weapons[pending],w))return false
      const free=!taken(f,w)&&!reload[w.id]
      if(w.spec.stance)return free&&stand.set
      if(!w.spec.brace||f.mech.brace?.start!=='hold'||!stand.most||stand.set&&free)return free
      // On its thrusters or in the air it cannot get into the stance, so nothing else has to wait for it.
      if((own||!stand.broken)&&!boost&&!jump&&altitude<=0)f.recoil.pending=w.id
      return false
    },
    spread:(radians,f)=>radians*f.given('spread'),
    before(dt){
      for(const f of battle.fighters){
        const r=f.recoil,{stand}=f.drive
        report(f)
        for(const key of ['asked','firing','left'])r[key]=max(0,r[key]-dt)
        r.own&&=r.left>0||stand.broken
        for(const id in r.reload)r.reload[id]=max(0,r.reload[id]-dt/f.given('cooldown')/flaw(f,f.weapons[id].spec).slow)
        r.load=max(0,r.load-stand.limit*dt/FADE)
        // A stance that helps lets the clocks of the guns run faster, and what moves on them.
        const faster=(w,name)=>{
          const k=f.given(name),ahead=dt*(1/k-1)
          if(k===1||!w.clock)return
          w.clock=max(1e-5,w.clock-ahead)
          if(w.at!==undefined)w.at-=ahead
        }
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
      for(const o of Object.values(f.weapons))if(shared(o,w)){
        const wait=min(o.spec.cooldown,w.spec.cooldown)
        if(o.spec.brace)r.reload[o.id]=max(0,wait-o.spec.windup)
        else o.clock=max(o.clock,wait)
      }
      if(brace){r.asked=max(r.asked,brace);if(r.pending===w.id)r.pending=null}
      if(!impulse)return
      const back=dir.clone().setY(0).normalize().negate(),heavy=impulse>HEAVY*stand.limit,share=(impulse+(heavy?r.load:0))/stand.limit
      stand.recoil(impulse,turned(back.clone(),-drive.yaw))
      if(heavy)r.load+=impulse
      // Off the ground a shot over the limit moves the mech as far, but there is nothing to stumble over.
      const grounded=drive.altitude<=0&&drive.boost<.3,slide=share>1?SLIDE[0]+SLIDE[1]*(share-1):0,thrown=grounded?slide:0
      if(slide)r.load=0
      if(thrown){
        r.asked=0;r.own=true;f.input.brace=false
        r.left=min(DAZE[2],DAZE[0]+DAZE[1]*(share-1))
        stand.fall()
        if(drive.stagger)drive.stagger({x:back.x,z:back.z,power:min(share,KNEEL)})
        else f.stun=max(f.stun,r.left)
        drive.push.addScaledVector(back,thrown*SKID)
      }else drive.push.addScaledVector(back,slide*SKID+impulse/stand.tonnes*(grounded?1:LOOSE))
      battle.emit('recoil',{who:f.id,weapon:w.id,impulse,share:Math.round(share*1e3)/1e3,thrown:Math.round(thrown*100)/100,at:at(f)})
    },
    after(){
      // Read from the state: a part that burns off goes after this has run, and its event is gone by the next tick.
      for(const f of battle.fighters){const {stand}=f.drive;for(const id in f.zones)if(f.zones[id].lost&&!stand.gone.has(id))stand.lose(id);report(f)}
    }
  }
}
// How much of its limit one pull of a trigger takes when all these guns fire as soon as they can, as fired()
// adds it up. Over 1 the mech is thrown back. A gun that needs the stance is fired from it. `best` is for a mech at rest,
// in the stance that holds it best. With `tap` the trigger is let go at once, so a gun with rows only fires the first.
export function pull(f,guns,{best=false,tap=false}={}){
  const {stand}=f.drive,limit=(best||guns.some(w=>w.spec.brace))&&stand.spec?.start==='hold'?stand.firm:best?stand.bears(0):stand.limit
  const shots=guns.flatMap(({phase,clock,left,spec})=>Array.from({length:phase==='firing'?left:tap&&spec.row||spec.burst},(_,i)=>[clock+(phase==='ready'?spec.windup:0)+i*spec.gap,spec.impulse]))
  let load=best?0:f.recoil.load,last=0,most=0
  for(const [t,impulse] of shots.sort((a,b)=>a[0]-b[0])){
    const heavy=impulse>HEAVY*limit
    load=max(0,load-limit*(t-last)/FADE);last=t
    most=max(most,(impulse+(heavy?load:0))/limit)
    if(heavy)load+=impulse
  }
  return most
}
