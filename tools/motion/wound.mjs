// Wear on a mech outside a battle, for films and tests: wound(drive,{'knee.L':.7}), or a whole leg with ['legL'].
import {strain} from '../../src/combat/wear.js'

export function wound(drive,wear={},lost=[]){
  const {mech}=drive,zones=Object.fromEntries(Object.keys(mech.zones).map(n=>[n,{lost:lost.includes(n)}]))
  drive.strain=strain({mech,zones,stowed:new Set(),works:Object.fromEntries(Object.values(mech.works).map(spec=>[spec.id,{id:spec.id,zone:spec.zone,spec,wear:wear[spec.id]??0}]))})
}
