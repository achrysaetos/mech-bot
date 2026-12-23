// The machinery behind the big plates. A fight tears plates off, and this is what stays. It is drawn in
// the `bone` layer, which the damage never removes.
import {O, PI} from '../../mech/forge.js'

// Behind the glacis and the cheeks: ribs, the two stabiliser cylinders of the hull gun and the main looms.
export function chest(f){
  f=f.bone
  f.hull('dark','y',[[6.32,0,-.05,1.9,1.6,.42],[6.75,0,.1,2.9,2.2,.6],[7.5,0,.12,4.0,2.6,.75],[8.25,0,0,4.3,2.5,.7],[8.72,0,-.15,3.4,2.0,.6]],.04)
  if(f.crowd)return
  const u=f.at([0,7.86,1.93],[-.52,0,0])
  for(const x of [-1.12,-.42,.42,1.12])u.pad('frame',[x,-.02,-.5],.1,1.0,.62,.05,.014)
  u.pad('mid',[0,.16,-.34],2.1,.14,.16,.03,.012);u.pad('mid',[0,-.32,-.34],1.9,.12,.16,.03,.012)
  for(const x of [-.7,.76]){u.link('bronze',[x,-.5,-.42],[x,.06,-.42],.12,.014,20);u.link('chrome',[x,.0,-.42],[x,.44,-.42],.07,.008,16)}
  for(const [y,m] of [[.3,'rubber'],[.22,'bronze'],[-.14,'rubber'],[-.22,'amber']])u.hose(m,[[-1.3,y,-.36],[-.6,y+.05,-.24],[.2,y-.04,-.22],[1.3,y,-.36]],.035)
  const l=f.at([0,6.79,1.84],[.52,0,0])
  for(const x of [-.72,0,.72])l.pad('frame',[x,-.04,-.4],.1,.6,.5,.05,.014)
  l.link('nickel',[-.95,.06,-.3],[.95,.06,-.3],.07,.01,18)
  for(const k of [-1,1]){
    const c=f.flip(k).at([1.86,7.72,1.2],[-.3,.92,.06])
    for(const y of [-.36,.0,.36])c.pad('frame',[0,y,-.3],1.0,.09,.34,.04,.014)
    c.link('bronze',[-.3,-.5,-.2],[-.3,.42,-.2],.09,.012,18);c.link('chrome',[.24,-.44,-.2],[.24,.46,-.2],.055,.008,14)
    c.hose('rubber',[[-.05,-.5,-.18],[.04,-.1,-.12],[-.04,.2,-.12],[.05,.52,-.2]],.04)
  }
}
// In the shoulder: the gearbox that lifts the arm, its brake and its cooling lines.
export function shoulder(f){
  f=f.bone
  f.hull('dark','z',[[-1.2,.27,.0,1.0,.8,.22],[-.9,.27,.0,1.5,1.1,.36],[.9,.27,-.02,1.5,1.1,.36],[1.2,.27,-.05,1.0,.8,.22]],.03)
  if(f.crowd)return
  for(const z of [-.42,.36]){f.disk('mid',[.5,.05,z],'z',.6,.16,.024,30);f.disk('bronze',[.5,.05,z+.1],'z',.42,.06,.012,26)}
  f.disk('frame',[1.06,-.02,-.02],'x',.4,.28,.03,28);f.disk('nickel',[1.2,-.02,-.02],'x',.26,.06,.012,24)
  for(const z of [-.7,.66])f.link('chrome',[1.0,-.42,z],[1.0,.36,z],.08,.01,16)
  f.hose('rubber',[[1.08,.32,-.8],[1.16,.1,-.4],[1.16,.24,.2],[1.06,.36,.7]],.04);f.hose('bronze',[[1.08,.2,-.8],[1.18,-.24,-.3],[1.16,-.2,.3],[1.06,.2,.72]],.03)
}
// Under the sleeve of a forearm: the bone, two cylinders for the wrist, and the lines to the hand.
export function arm(f,s,length){
  f=f.bone
  const L=length
  f.hull('frame','y',[[-L-.02,0,0,.66,.68,.18],[-L+.4,0,0,.84,.92,.24],[-.3,0,0,.92,.98,.26],[.08,0,0,.76,.86,.22]],.03)
  if(f.crowd)return
  for(const k of [-1,1]){f.link('bronze',[k*.36,-.3,.5],[k*.36,-1.0,.54],.11,.014,18);f.link('chrome',[k*.36,-.95,.54],[k*.3,-L+.16,.42],.065,.008,14);f.link('dark',[k*.5,-.34,-.1],[k*.48,-L+.3,-.12],.05,.008,12)}
  f.hose('rubber',[[.1,-.2,.52],[.06,-.7,.62],[-.06,-1.2,.58],[0,-L+.1,.42]],.045)
}
