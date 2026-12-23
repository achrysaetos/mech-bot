// What the support systems show in a fight: the boxes on the mechs and what is left in them.
export function support({root}){
  let cast=[]
  return {
    reset(match,all){cast=all},
    event(e){
      // The brick is gone. The wreckage of the mech must not find it any more.
      if(e.type==='brick'){const {body}=cast[e.who];body.zones[e.zone].gone=true;body.glow.delete(e.zone)}
    },
    update(){
      for(const {fighter,view,body} of cast){
        if(!fighter.alive)continue
        // The crew hung up a new brick or box in the place of one that broke off.
        for(const {zone,name} of fighter.support)for(const z of Object.values(body.zones)){
          if(!z.gone||fighter.zones[z.name]?.lost!==false||!(zone===z.name||z.name.startsWith('brick')))continue
          body.pieces=body.pieces.filter(p=>!p.parts.some(q=>z.parts.includes(q)))
          for(const p of z.parts)view.retrieve(p.name)
          z.gone=false;z.char=0
        }
        view.equip(fighter.support)
      }
    }
  }
}
