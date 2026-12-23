// What a hit does to the footing of a mech. Each one pushes with the weight of its shell. A small one
// rocks the body, pushes that come fast enough make it stumble, and a heavy one on a mech that is off
// its balance puts it on one knee, or flat on the ground. How it looks is in mech/reactions.js.
import {Vector3} from 'three'
import {turned} from '../mech/drive.js'

const {min,max,hypot,exp}=Math
// kN·s for each point of damage: how hard a weapon pushes what it hits, whatever it does to its own mech.
const PUSH={shell:.3,missile:.24,beam:.07,melee:.45,slam:.5,ram:.5,mine:.35}
const HOLD=.9          // seconds in which pushes add up
const LOOSE=1.5        // times worse for a mech that is off balance: boosting, in the air, open after a heavy shot
const WORN=.5          // times worse on top, just before it breaks
const GRIT=[4,1.35]    // seconds after a stumble in which it takes more, and how much more
const TOUGH=[11,1.9]   // the same after it was on a knee
const FLOORED=26       // and after it lay on the ground, in seconds
const DOWN=1.75,FLAT=3.6 // shares of what it can take that put it on a knee, and on the ground
const AIR=2.2          // the share that knocks it out of the air. After less it stumbles when it lands
const STRIDE=9,RUSH=2.9 // faster than this many m/s, a smaller share is enough to throw it flat

export const balance=battle=>{
  for(const f of battle.fighters){f.balance={load:0,x:0,z:0,spin:0,grit:0,tough:0,owed:null};f.drive.world=battle}
  const joint=(f,zone,at)=>{
    let best='chest',near=Infinity
    for(const v of f.mech.hit){
      if(v.zone!==zone)continue
      const d=f.drive.locate(v.joint,v.shape==='box'?v.at:v.a).distanceTo(at)
      if(d<near){near=d;best=v.joint}
    }
    return best
  }
  return {
    // A mech that is down does nothing, one that stumbles cannot choose where it goes.
    input(input,f){
      const {drive}=f
      if(drive.fallen)return {}
      return drive.staggered?{...input,forward:0,side:0,steer:0,boost:false,jump:false,brace:false}:input
    },
    before(dt){
      for(const f of battle.fighters){
        const b=f.balance,{drive}=f,die=exp(-dt/HOLD)
        b.load*=die;b.x*=die;b.z*=die;b.spin*=die
        b.grit=max(0,b.grit-dt);b.tough=max(0,b.tough-dt)
        // Nothing fires from a mech on the ground.
        if(f.alive&&drive.fallen)f.stun=max(f.stun,2*dt)
        if(drive.fallen)b.tough=max(b.tough,drive.loose?FLOORED:TOUGH[0])
        if(!f.alive)continue
        for(const s of ['L','R']){const z=f.zones['leg'+s];if(z)drive.lame[s]=z.lost?1:max(0,.42-z.hp/z.max)}
        if(drive.reactions)drive.reactions.worn=1-f.health
      }
    },
    blow(amount,{who:e,zone,spec,weapon,side,at,dir}){
      const b=e.balance,{drive}=e,kind=spec?.kind,push=(spec?.push??PUSH[kind]??0)*amount/(e.mech.zones[zone.name].armor[side]||1)
      if(!push)return amount
      const cap=e.kick?.now??36*e.mech.chassis.mass,power=push/cap
      drive.hear({type:'push',joint:joint(e,zone.name,at),at:at.toArray(),dir:dir.toArray(),power})
      const flat=hypot(dir.x,dir.z)||1
      b.load+=power;b.x+=dir.x/flat*power;b.z+=dir.z/flat*power
      // A hit beside the middle turns the body.
      const arm=at.clone().sub(drive.pos);b.spin+=max(-1,min(1,(arm.z*dir.x-arm.x*dir.z)/2.5))*power
      return amount
    },
    after(dt){
      for(const e of battle.events)if(e.type==='zone'||e.type==='down')battle.fighters[e.who].drive.hear(e)
      for(const f of battle.fighters){
        const {drive,balance:b}=f,{reactions}=drive
        if(!reactions)continue
        const out=battle.events.find(e=>e.type==='down'&&e.who===f.id)
        const way=hypot(b.x,b.z)>.02?{x:b.x,z:b.z}:turned(new Vector3(0,0,-1),drive.yaw),speed=drive.vel.length()
        if(out){if(!drive.spared)reactions.collapse({...way,power:max(1,b.load*1.6),twist:b.spin})}
        else if(f.alive&&!drive.fallen){
          const loose=f.open||drive.altitude>.3||drive.boost>.4||drive.staggered,hard=b.tough?TOUGH[1]:b.grit?GRIT[1]:1
          let power=b.load*(loose?LOOSE:1)*(1+WORN*(1-f.health))/hard
          // A leg that is shot through gives way at once.
          const leg=battle.events.find(e=>e.type==='zone'&&e.who===f.id&&/^leg/.test(e.zone))
          if(leg)power=max(power,DOWN+.1)
          const air=drive.altitude>.3
          if(air&&!b.tough&&power>=1&&power<AIR&&power>(b.owed?.power??0))b.owed={...way,power:min(power,DOWN+.1),left:1.4}
          if(b.owed&&(b.owed.left-=dt)<=0)b.owed=null
          if(b.owed&&!air){
            drive.stagger(b.owed)
            b.owed=null;b.load=b.x=b.z=b.spin=0;b.grit=GRIT[0]
          }else if(power>=(air?AIR:1)&&(power>=DOWN||!drive.staggered)){
            // Flat on the ground is rare: a huge blow, or a heavy one at speed.
            const flat=!b.tough&&(power>=FLAT||air||speed>STRIDE&&power>=RUSH)
            if(b.tough)power=min(power,leg?DOWN+.1:1.7)
            drive.stagger({...way,power,twist:max(-.5,min(.5,b.spin*.45)),flat,down:leg?leg.zone.slice(-1):undefined})
            b.load=b.x=b.z=b.spin=0;b.grit=GRIT[0]
          }
        }
        for(const {type,...rest} of reactions.told.splice(0))battle.emit(type,{who:f.id,...rest})
      }
    }
  }
}
