// What the two missile cassettes get on top: an eye as big as a car. The missiles are as blind as stones, and this is
// what sees for them. It turns after the target and shuts when something stands in the way. The frame is that of the
// cassettes: the origin between them, +x outboard, +z forward.
import {O} from '../../../mech/forge.js'
import {slab} from '../../../mech/plating.js'
import {bolts, ringOf, pipe, far} from '../../../arsenal/gunsmith.js'
import {insetPoly} from '../../../../geometry-quality-kit/procedural-mesh.js'
import {plane} from '../launchers.js'

export const MAST=[0,.74,-.56],EYE=[0,1.3,-.56],LENS=[0,1.3,-.1]
const R=.47                                  // radius of the ball that the lids slide on

export function mast(f){
  // A bridge over both roofs, so that either cassette can be lifted out under it.
  const [x,y,z]=MAST
  f.hull('graphite','x',[[-.86,z,y-.05,.5,.08,.02],[-.42,z,y-.027,.72,.134,.03],[.42,z,y-.027,.72,.134,.03],[.86,z,y-.05,.5,.08,.02]],.012)
  f.disk('steel/mid',[x,y+.06,z],'y',.37,.08,.014,40);f.disk('dark',[x,y+.115,z],'y',.33,.05,.008,36)
  if(!far(f)){ringOf(f.face([x,y+.04,z],'y'),O,.43,0);for(const s of [-1,1])bolts(f.face([s*.7,y+.005,z],'y'),[[0,-.17],[0,.17]],0,.03)}
}
// The fork that turns. The ball hangs between its arms.
export function fork(f){
  const [x,y,z]=EYE
  f.disk('graphite',[x,MAST[1]+.18,z],'y',.36,.1,.02,40)
  for(const s of [-1,1]){
    f.at([s*.545,0,0]).plate('light','x',[[z-.26,MAST[1]+.14],[z+.26,MAST[1]+.14],[z+.2,y-.1],[z+.17,y+.13],[z+.06,y+.24],[z-.12,y+.24],[z-.22,y+.12],[z-.3,y-.12]],-.065,.065,.02)
    f.hull('graphite','x',[[s>0?.2:-.6,z,MAST[1]+.2,.4,.13,.03],[s>0?.6:-.2,z,MAST[1]+.2,.4,.13,.03]],.012)
    f.face([s*.61,y,z],'x',s).hub([0,0,.03],.17,'mid',6)
  }
}
// The ball: a barrel of glass in a thick iron ring, a range finder beside it, and its cooler behind.
export function eye(f){
  const e=f.at(EYE),n=f.lite?0:1
  e.turn('dark',O,'z',[[.2,-.42],[.33,-.36],[.41,-.2],[.43,0],[.4,.1]],36)
  e.disk('graphite',[0,0,-.42],'z',.24,.1,.02,28);if(!far(f))for(const y of [-.12,0,.12])e.pad('gap',[0,y,-.468],.34,.06,.02,.015,.003)
  pipe(e,'steel/mid',far(f)?[[.3,.1],[.38,.1],[.38,.36],[.3,.36]]:[[.285,.1],[.38,.1],[.385,.3],[.365,.35],[.315,.36],[.29,.34]],40,16)
  if(n)ringOf(e.at([0,0,.355]),O,.34,12,.018)
  // Rings of the iris step down into the dark, and the light sits deep behind the glass.
  e.disk('gap',[0,0,.11],'z',.3,.04,0,28)
  if(n)for(const [r,w,z] of [[.27,.03,.2],[.225,.028,.17]])e.hoop('dark',[0,0,z],'z',r+w,r,.05,.008,36)
  e.hoop('glow',[0,0,.155],'z',.2,.155,.03,.006,32);e.disk('glass',[0,0,.16],'z',.15,.05,.012,28);e.disk('hot',[0,0,.19],'z',.055,.03,.008,16)
  // The range finder looks past it, high on the outer side.
  const q=e.at([.33,.33,.08]);q.disk('graphite',O,'z',.105,.42,.016,24);q.hoop('steel/mid',[0,0,.21],'z',.112,.075,.07,.01,24);q.disk('glass',[0,0,.2],'z',.078,.03,.008,20);q.pad('graphite',[-.06,-.1,0],.16,.16,.26,.03,.01)
}
// A ring round the cooler that burns while the eye has its target. The pilot looks at it from behind.
export function tell(f){f.at(EYE).hoop('ember',[0,0,-.462],'z',.235,.185,.05,.01,far(f)?12:32)}
// One lid, the upper one: three facets of the ball that lie back over its crown and close down to the middle.
export function lid(f,s){
  const e=f.at(EYE).at(O,O,[1,s,1]),at=(up,out,r=R)=>[r*Math.sin(out),r*Math.cos(out)*Math.sin(up),r*Math.cos(out)*Math.cos(up)]
  const lat=[0,.52,1.04],lon=[-.95,-.34,.34,.95]
  for(let i=0;i<2;i++)for(let j=0;j<3;j++){
    const [q,edge]=plane(e,[at(lat[i],lon[j]),at(lat[i],lon[j+1]),at(lat[i+1],lon[j+1]),at(lat[i+1],lon[j])])
    slab(q,i?'armor':'light',insetPoly(edge,i*.003),{t:.05,c:.016,back:.008,b:.006})
  }
}
// What carries the cassettes on a mech that was not built for them. Kestrel has its boom.
export const HIGH=1.62
export function stand(f){
  f.disk('frame',[0,.04-HIGH,0],'y',.46,.16,.024,40)
  if(!far(f))ringOf(f.face([0,.12-HIGH,0],'y'),O,.41,10,.028)
  f.hull('graphite','y',[[.1-HIGH,0,0,.5,.62,.1],[.36-HIGH,0,0,.36,.5,.08],[-1.04,0,0,.36,.7,.08],[-.86,0,0,.62,1.3,.06]],.02)
  for(const s of [-1,1])f.at([s*.27,0,0]).plate('armor','x',[[-.3,.1-HIGH],[.3,.1-HIGH],[.62,-.9],[.62,-.72],[-.62,-.72],[-.62,-.9]],-.05,.05,.018)
  f.ram([0,.2-HIGH,-.42],[0,-.9,-.86],.07)
}
