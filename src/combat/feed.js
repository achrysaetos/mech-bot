// A gun that is fed from elsewhere on the body fires on without its feed, but slower. The zone of the
// feed says how much slower: zones:{belt:{hp:110,sheds:true,lost:{feed:{rotaryR:1.8}}}}
export const feed=battle=>({
  before(dt){
    for(const f of battle.fighters)for(const name in f.zones){
      const slower=f.zones[name].lost&&f.mech.zones[name].lost.feed
      for(const id in slower||{}){const w=f.weapons[id];if(w?.phase==='ready'&&w.clock)w.clock+=dt*(1-1/slower[id])}
    }
  }
})
