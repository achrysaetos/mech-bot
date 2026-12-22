import {O, PI} from '../../mech/forge.js'
import {Shell, slab, mirrorX} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {toward} from './shapes.js'

// Limb section with a keel down the front.
const keel=(w,back,front,sweep,cut)=>[[-w,front-sweep],[0,front],[w,front-sweep],[w,back+cut],[w-cut,back],[-w+cut,back],[-w,back+cut]]
const FRONT=[.55,.83],SIDE=[1,0],BACK=[0,-1]

export function thigh(f){
  const t=new Shell('y',[[.72,keel(.54,-.46,.66,.16,.18)],[1.05,keel(.66,-.58,.82,.2,.22)],[1.85,keel(.7,-.62,.86,.2,.22)],[2.36,keel(.56,-.46,.66,.16,.18)]])
  t.piece(f,'light',.72,1.58,{bevel:.035}).piece(f,'graphite',1.64,2.36)
  for(const k of [-1,1]){
    const a=f.flip(k),q=t.on(a,toward(t,FRONT),1.2)
    q.panel('armor',[[-.2,-.26],[-.2,.2],[-.08,.3],[.2,.3],[.2,-.14],[.08,-.26]],-.045,.032,.02,.024,.008)
    if(k>0)q.pad('signal',[0,-.12,.032],.2,.04,.024,.012,.004)
    pin(q,[[-.12,.2],[.12,.02]],.032,.018)
    t.rivets(a,toward(t,FRONT),1.46,[.2,.8],.022).rivets(a,toward(t,FRONT),1.78,[.2,.8],.024)
    t.on(a,toward(t,SIDE),1.2).grille(O,.6,.44,4,'mid',.07)
  }
  f.face([.68,2.04,.04],'x').hub(O,.32,'mid',8)
  t.on(f,toward(t,BACK),1.3).grille(O,.6,.62,5,'frame',.07)
}
export function knee(f){
  f.hull('graphite','y',[[-.5,0,.16,.72,.6,.16],[-.16,0,.28,.94,.86,.22],[.34,0,.24,.88,.8,.2]],.026)
  // The cap comes to the same edge as the mask.
  const cap=new Shell('y',[[-.62,keel(.2,.5,1.0,.1,.06)],[-.2,keel(.42,.5,1.22,.26,.1)],[.3,keel(.46,.5,1.24,.28,.1)],[.78,keel(.26,.62,1.02,.16,.06)]])
  cap.piece(f,'light',-.62,.78,{bevel:.028})
  for(const k of [-1,1]){
    const a=f.flip(k),q=cap.on(a,toward(cap,FRONT),.06)
    q.panel('armor',[[-.16,-.24],[-.18,.18],[-.06,.3],[.16,.24],[.16,-.12],[.06,-.24]],-.04,.03,.018,.022,.008);q.slash(-.05,.04,.03,.04,.13,'ceramic',2)
    a.panel('mid',[[-.5,-.16],[-.36,.3],[0,.42],[.34,.32],[.48,.04],[.36,-.28],[0,-.42],[-.34,-.36]],.58,.73,.034,.05,.014,'x')
    a.face([.73,.02,.02],'x').hub(O,.24,'copper',6)
  }
}
export function shin(f){
  const b=new Shell('y',[[.16,keel(.78,-.98,.98,.26,.3)],[.5,keel(.8,-.98,.96,.26,.3)],[1.05,keel(.68,-.84,.86,.22,.26)],[1.7,keel(.64,-.74,.8,.2,.24)],[2.2,keel(.54,-.5,.68,.16,.18)]])
  b.piece(f,'armor',.16,.5).piece(f,'light',.56,1.3,{bevel:.04}).piece(f,'graphite',1.36,2.2)
  // The greave stands proud of the shin and shields the knee.
  const g=new Shell('y',[[.62,keel(.24,.5,1.02,.1,.06)],[.95,keel(.4,.5,1.12,.22,.1)],[1.8,keel(.46,.5,1.14,.26,.1)],[2.34,keel(.34,.52,1.04,.2,.08)]])
  g.piece(f,'light',.62,2.34,{bevel:.032})
  for(const k of [-1,1]){
    const a=f.flip(k),q=g.on(a,toward(g,FRONT),1.5)
    q.panel('armor',[[-.17,-.5],[-.19,.38],[-.08,.54],[.17,.5],[.17,-.3],[.05,-.5]],-.045,.032,.02,.024,.009)
    pin(q,[[-.09,.4],[.08,-.24]],.032,.02);if(k>0)q.pad('signal',[0,.04,.032],.045,.4,.026,.014,.004)
    else q.slash(-.03,.1,.032,.04,.13,'ceramic',2)
    const low=b.on(a,toward(b,FRONT),.33);low.slash(-.12,0,0,.06,.16,'ceramic',4)
    b.rivets(a,toward(b,SIDE),.33,[.15,.85],.03)
    const o=b.on(a,toward(b,SIDE),.94)
    o.panel('armor',[[-.4,-.28],[-.44,.16],[-.28,.3],[.36,.3],[.44,.16],[.42,-.16],[.26,-.28]],-.06,.042,.026,.034,.011)
    o.hub([-.16,.02,.042],.17,'mid',6);o.grille([.18,.02,.042],.26,.36,4,'mid',.045)
    // Cooling fins down the calf.
    for(let i=0;i<5;i++)a.at([.3,.72+i*.24,-.92+.06*i],[.1,0,0]).pad(i%2?'mid':'frame',O,.42,.13,.44-.03*i,.05,.012)
    a.ram([.5,.24,-.66],[.46,1.5,-.72],.08)
  }
  f.hull('graphite','y',[[.5,0,-.98,.3,.44,.08],[1.1,0,-.94,.34,.46,.1],[1.76,0,-.78,.28,.36,.08]],.02)
  for(let i=0;i<4;i++)f.pad('signal',[0,.74+i*.24,-1.19+.03*i],.14,.05,.05,.014,.004)
}
export function foot(f){
  const sole=(w,lo,hi,c)=>[[-w+c,hi],[-w,hi-c],[-w,lo+.02],[-w+.04,lo],[w-.04,lo],[w,lo+.02],[w,hi-c],[w-c,hi]]
  const s=new Shell('z',[[-1.16,sole(.56,0,.22,.06)],[-.85,sole(.72,0,.24,.06)],[.5,sole(.7,0,.24,.06)],[1.35,sole(.82,0,.24,.06)],[2.2,sole(.5,.03,.2,.05)]])
  s.piece(f,'rubber',-1.16,-.32,{bevel:.02}).piece(f,'rubber',-.24,.52,{bevel:.02}).piece(f,'rubber',.6,2.2,{bevel:.02})
  const heel=new Shell('z',[[-1.12,sole(.5,.2,.62,.16)],[-.8,sole(.7,.2,.94,.22)],[-.1,sole(.7,.2,.98,.24)],[.62,sole(.66,.2,.86,.24)]])
  heel.piece(f,'frame',-1.12,.62)
  // One toe cap with a ridge, between two side plates.
  const ridge=(w,top,edge)=>[[-w,.2],[w,.2],[w,edge],[0,top],[-w,edge]]
  const toe=new Shell('z',[[.7,ridge(.6,.98,.56)],[1.3,ridge(.6,.76,.46)],[2.28,ridge(.3,.36,.26)]])
  toe.piece(f,'ceramic',.7,.92,{bevel:.022}).piece(f,'light',.98,2.28,{bevel:.03})
  for(const k of [-1,1]){
    const a=f.flip(k),q=toe.on(a,toward(toe,[.5,.86]),1.5,.5)
    q.panel('armor',[[-.14,-.26],[-.16,.22],[.1,.22],[.15,.08],[.14,-.26]],-.04,.028,.016,.02,.007)
    toe.rivets(a,toward(toe,[.5,.86]),1.12,[.3,.75],.022)
    const wing=a.at([.74,.34,1.2],[0,PI/2+.02,0])
    slab(wing,'graphite',[[-.72,-.1],[-.62,.1],[.3,.24],[.62,.2],[.66,-.12]],{t:.16,c:.04});pin(wing,[[-.36,0],[.4,.04]],0,.024)
    a.panel('armor',[[-.86,.34],[-.7,.84],[-.3,.96],[.3,.84],[.62,.6],[.62,.34]],.64,.78,.03,.045,.013,'x')
    a.face([.78,.62,-.16],'x').hub(O,.2,'mid',6);a.face([.78,.52,.36],'x').grille(O,.3,.2,3,'mid',.05)
    a.ram([.4,.56,-.94],[.38,1.42,-.6],.075)
    // Earthing cables run into the heel.
    a.hose('copper',[[.2,1.3,-.66],[.24,.95,-1.06],[.22,.6,-1.2],[.2,.4,-1.08]],.05)
  }
  const instep=f.at([0,1.0,.62],[-.86,0,0])
  slab(instep,'light',mirrorX([[.36,.36],[.5,.06],[.38,-.42]]),{t:.28,c:.08});instep.grille([0,.04,0],.44,.26,3,'mid',.05)
  f.face([0,.4,-1.14],'z',-1).grille(O,.66,.26,3,'dark',.06)
}
