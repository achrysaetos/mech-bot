// The smaller weapons: a mortar box on the left forearm and a machine gun in the chest.
import {O, PI, shape} from '../../mech/forge.js'
import {Shell, fit, edges} from '../../mech/plating.js'
import {box, pins} from './kit.js'

// Six mortar tubes on a pivot beside the left forearm. The origin is the pivot, the tubes along -y.
export const TUBES=1.3
export function mortars(r){
  r.disk('frame',[-.36,0,0],'x',.26,.62,.02,32);r.disk('bronze',[-.56,0,0],'x',.32,.08,.012,32)
  const f=r.at(O,[PI/2,0,0]),P=box(.5,-.62,.62,.13)
  const h=new Shell('z',[[-.98,fit(P,.8)],[-.78,P],[1.02,P],[1.18,fit(P,.95)]]),e=edges(h)
  h.piece(f,'graphite',-.98,-.36,{bevel:.028}).piece(f,'light',-.315,.72,{bevel:.03}).piece(f,'graphite',.765,.9,{bevel:.014}).piece(f,'light',.945,1.18,{bevel:.024})
  f.pad('gap',[0,0,1.18],.8,1.04,.04,.08,.008)
  for(let i=0;i<2;i++)for(let j=0;j<3;j++){
    const q=f.at([(i-.5)*.41,(j-1)*.36,1.2])
    q.hoop('mid',[0,0,.03],'z',.165,.125,.16,.014,28);q.disk('gap',[0,0,-.012],'z',.13,.04,.004,24)
    q.turn('warhead',O,'z',[[.1,-.01],[.1,.03],[.075,.075],[.03,.1],[.006,.105]],22);f.lite?q.disk('ivory',O,'z',.112,.03,.004,22):q.hoop('ivory',O,'z',.112,.085,.03,.004,22)
  }
  const o=h.on(f,e.out,.2,.5);o.panel('armor',shape(.72,.86,.13),-.05,.034,.022,.026,.009);o.grille([-.1,.0,.034],.3,.6,6,'mid',.05);o.slash(.16,.14,.034,.05,.2,'ivory',2);o.warning([.24,-.22,.034],1.1,'ivory');pins(o,[[-.28,.34],[.28,-.34]],.034,.022)
  for(const k of [e.up,e.down]){h.on(f,k,.2,.5).grille(O,.6,.7,6,'mid',.055);h.rivets(f,k,-.5,[.14,.86],.026)}
  for(const k of [e.out,e.upout,e.downout])h.rivets(f,k,-.5,k===e.out?[.12,.88]:[.5],.026)
  f.face([0,0,-.98],'z',-1).grille(O,.62,.78,5,'mid',.06)
  f.hose('rubber',[[-.2,.46,-.94],[-.36,.4,-1.2],[-.66,.1,-1.0],[-.64,.02,-.5]],.06)
}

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
