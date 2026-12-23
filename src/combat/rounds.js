// The rounds that a player loads. First: what a shot does to a plate that still holds. `wear` multiplies what the plate loses, and `through` is the
// share of the blow, 0 to 1, that reaches the machinery behind it all the same.
import {family} from './support.js'

// Light guns, big shots and explosives against each kind of plate: [wear, through].
const MEET={
  steel:{stream:[.6,.04],big:[1,.16],explosive:[1,.12]},
  cage:{stream:[1.2,.4],big:[1.1,.3],explosive:[.4,.05]},
  skin:{stream:[1.2,.2],big:[1.2,.3],explosive:[1.3,.25]}
}
// What the player has loaded.
const ROUND={piercing:{wear:.6,through:.34},crushing:{wear:1.8,through:-.06},burning:{wear:.9,through:0}}
const BEAM={wear:.75,through:-.04}      // light burns a plate, and does not shake it
const one=n=>Math.min(1,Math.max(0,n))
export function meet(spec,plate,side){
  const [wear,through]=(MEET[plate?.kind]??MEET.steel)[spec?family(spec):'big'],more=ROUND[spec?.rounds]??(spec?.kind==='beam'?BEAM:null)
  return {wear:wear*(more?.wear??1),through:one(through+(more?.through??0)+(spec?.pierce??0))}
}

// Burning rounds heat whatever they hit, up to so much in a second, or a fast gun would shut a mech down by itself.
const MOST=11
export const rounds=battle=>{
  const taken=battle.fighters.map(()=>0)
  return {
    before(dt){for(const i in taken)taken[i]=Math.max(0,taken[i]-MOST*dt)},
    blow(amount,{by,who,spec}){
      if(!spec?.burns||by===who||!who.alive)return amount
      const heat=Math.min(amount*spec.burns,MOST-taken[who.id])
      if(heat>0){taken[who.id]+=heat;battle.warm(who,heat);battle.deed(by.id,'rounds','heat',heat)}
      return amount
    }
  }
}
