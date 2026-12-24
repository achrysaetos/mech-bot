// What lies on a limb goes with it when that breaks off: plates, bricks, or the belt that feeds the gun in its hand.
// In the blueprint: zones:{belt:{...,on:'armR'}}.
const flat=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
export const follow=battle=>({
  after(){
    for(const f of battle.fighters)for(const host of f.gone)if(f.mech.zones[host].sheds)for(const {name,on} of Object.values(f.mech.zones)){
      if(on!==host||f.zones[name].lost)continue
      const v=f.volumes.find(v=>v.zone===name)
      Object.assign(f.zones[name],{hp:0,lost:true});f.assess();f.touch()
      battle.emit('zone',{who:f.id,by:f.id,zone:name,along:host,sheds:true,at:flat(v?.at??v?.a??f.middle)})
    }
  }
})
