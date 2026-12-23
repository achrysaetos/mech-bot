// What every piece of a fit did in the fight, for the report after it: cause and effect in numbers.
// `battle.deed(who,piece,what,amount)` adds up in battle.deeds[who][piece][what]. The pieces are named as in
// pieces() of ../armory/fit.js, and also 'rounds' and 'class'. A rule that knows best what it did says so itself. The rest is counted here.
import {ARMS} from '../armory/guns.js'
import {areaOf, BARRELS, FRAMES, PLATES, SHARE} from '../armory/stock.js'
import {goneness} from './wear.js'

const GYRO=1.25          // how much more of a push its gyroscope lets a mech take, see strain() in wear.js
const saved=(factor,used)=>used*(1/factor-1)

export const deeds=battle=>{
  const mine=battle.fighters.map(f=>f.mech.fit),shaken=battle.fighters.map(()=>false)
  const works=(f,id)=>{const w=f.works[id];return w?1-goneness(f,w):0}
  return {
    fired(f,{spec}){
      const fit=mine[f.id],barrel=BARRELS[fit?.barrel]
      if(!fit||spec.id!==fit.gun)return
      const {impulse=1,heat=1}=barrel.gun??{},{now}=f.kick
      if(impulse<1&&spec.impulse<=now&&spec.impulse/impulse>now)battle.deed(f.id,'barrel','held')
      if(heat<1)battle.deed(f.id,'barrel','heat',saved(heat,spec.heat))
      if(barrel.quiet&&battle.clouds?.some(c=>c.at.distanceTo(f.drive.pos)<c.radius))battle.deed(f.id,'barrel','times')
    },
    after(dt){
      for(const e of battle.events){
        const fit=mine[e.by]
        if(e.type==='breach'){
          battle.deed(e.who,'plates.'+areaOf(e.zone,e.side),'torn')
          if(fit?.rounds==='crushing'&&battle.fighters[e.by].weapons[e.weapon]?.spec.rounds)battle.deed(e.by,'rounds','torn')
        }
        if(e.type==='gadget'||e.type==='smoke')battle.deed(e.who,'support.'+(e.system??'smoke'),'used')
        if(e.type==='gadget'&&e.saved)battle.deed(e.who,'support.'+e.system,'heat',e.saved)
        if(e.type==='hit'&&e.weapon==='mines'&&e.by!==e.who){battle.deed(e.by,'support.mines','damage',e.damage)}
        if(e.type==='impact'&&e.weapon==='mines'&&e.struck!==null)battle.deed(e.who,'support.mines','hits')
        if(e.type==='intercept')battle.deed(e.who,'support.interceptor','stopped',1+e.also.length)
      }
      for(const f of battle.fighters){
        const fit=mine[f.id]
        if(!fit||!f.alive)continue
        const {id}=f,frame=FRAMES[fit.frame],machine=works(f,'machine'),cools=f.heat>0&&!f.venting&&!f.input.boost
        if(machine){
          if(frame.loads)for(const w of Object.values(f.weapons))if(w.phase==='ready'&&w.clock)battle.deed(id,'frame','seconds',dt*saved(frame.loads,1)*machine)
          if(frame.boost&&f.drive.boost>.5)battle.deed(id,'frame','metres',f.drive.vel.length()*dt*(1-1/frame.boost)*machine)
          if(frame.cooling&&cools)battle.deed(id,'frame','heat',f.mech.cooling*frame.cooling*machine*dt)
          if(fit.frame==='gyro'){
            const {load}=f.balance??{load:0},near=load<1&&load*GYRO>=1
            if(near&&!shaken[id])battle.deed(id,'frame','held')
            shaken[id]=near
          }
        }
        if(cools)for(const [area,kind] of Object.entries(fit.plates))if(PLATES[kind].cooling)battle.deed(id,'plates.'+area,'cooled',f.mech.cooling*PLATES[kind].cooling*SHARE[area]*works(f,'skin.'+area)*dt)
        // Out of sight in smoke, and in earshot.
        if(battle.clouds?.length||battle.heard?.(f))for(const e of battle.fighters)if(e.team!==f.team&&e.alive){
          if(battle.clouds.some(c=>c.who===id)&&battle.veiled(e,f))battle.deed(id,'support.smoke','seconds',dt)
          if(battle.heard(f))battle.deed(e.id,'support.sounder','seconds',dt)
        }
      }
    }
  }
}
