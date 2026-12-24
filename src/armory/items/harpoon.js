// Everything about the harpoon but its model (harpoon/model.js) and the rules of its cable (src/combat/cable.js).
import {smith} from '../../arsenal/gunsmith.js'
import {cable} from '../../combat/cable.js'
import model, {lead, seat, TIP, RING, MUZZLE} from './harpoon/model.js'

const ease=(a,b)=>t=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x)}
// The arm runs out with the second harpoon, swings it in front of the muzzle, seats it and goes back for the next one.
export const RIG={out:ease(.16,.36),over:ease(.37,.5),in:ease(.52,.68),back:ease(.72,.84),next:ease(.86,.99),seated:.7}

export default smith({id:'harpoon',name:'Harpoon',slot:'hand',
  text:'Hold the trigger to haul them out of cover, let go to drop them. Tears off what already hangs loose.',
  good:'runners, snipers, loose parts',cost:'a heavier mech, a cut cable',
  family:'big',mass:4,kick:10,hp:150,shots:null,
  weapon:{kind:'shell',damage:30,cooldown:2.4,speed:110,range:60,heat:10,radius:.25,kick:.5,round:'harpoon',nose:TIP+RING-MUZZLE}
},{...model,
  signals:{reel:at=>at('spool'),lay:at=>at('wind'),grip:at=>at('taut'),scorch:at=>at('burned'),
    reach:at=>RIG.out(at('rig'))-RIG.in(at('rig')),swing:at=>RIG.over(at('rig'))-RIG.back(at('rig')),stored:at=>at('rig')>RIG.seated?1-RIG.next(at('rig')):0},
  rules:cable('harpoon',{lead,seat})
})
