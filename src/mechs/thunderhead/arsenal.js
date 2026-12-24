// The smaller weapon: a machine gun in the chest.
import {O} from '../../mech/forge.js'

// Machine gun in a ball on the glacis. The origin is the centre of the ball, and it fires along +z.
export const MOUTH=1.16
export function hullgun(f){
  f.turn('graphite',O,'z',[[.12,-.24],[.21,-.16],[.262,-.04],[.262,.06],[.225,.17],[.15,.24],[.1,.25]],36)
  f.pad('mid',[0,0,.27],.2,.24,.12,.05,.012);f.lens([.0,.155,.215],.034)
  f.disk('dark',[0,0,.42],'z',.12,.24,.014,24)
  f.turn('frame',O,'z',[[.06,.5],[.105,.52],[.105,.98],[.08,1.0],[.08,1.04],[.11,1.07],[.13,1.15],[.13,1.16],[.085,1.16],[.065,1.1],[.04,1.1]],24)
  for(let i=0;i<4;i++)f.disk(i%2?'bronze':'dark',[0,0,.59+i*.11],'z',.12,.04,.008,24)
  f.disk('bore',[0,0,1.1],'z',.068,.02,.004,16)
}
