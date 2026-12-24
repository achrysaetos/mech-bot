import {O, shape} from '../../mech/forge.js'
import {Shell, slab, oct, edges} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {boss} from './trim.js'

const PI=Math.PI
const around=(n,draw,from=0)=>{for(let i=0;i<n;i++)draw(from+i*2*PI/n,i)}

// Rotary cannon. The muzzle points along -y and +z is the top of the gun. The origin is on the
// barrels' axis, beside the elbow. +x is outboard. The one that is held comes without the cradle and
// the drum.
export const MUZZLE=5.1, WAIST=2.5 // where a hit bends the barrels, inside the cage
export function cannon(f,{held=false}={}){
  // Cradle to the forearm.
  if(!held)for(const y of [-1.02,.22]){
    f.hull('dark','x',[[-.98,.02,y,.86,.3,.08],[-.62,.02,y,.86,.3,.08],[-.4,.02,y,1.02,.36,.1]],.024)
    f.pad('mid',[-.74,y,.02],.2,.2,1.06,.05,.012);for(const z of [-.4,.4])f.disk('bronze',[-.74,y,.02+z*1.2],'y',.07,.26,.01,18)
  }
  // Receiver.
  const box=new Shell('y',[[-1.2,oct(.5,.52,-.52,.17)],[-.98,oct(.6,.64,-.62,.2)],[.5,oct(.6,.64,-.62,.2)],[.86,oct(.44,.5,-.46,.16)]])
  box.piece(f,'graphite',-1.2,-.76,{bevel:.03}).band(f,'white',-.742,-.668,-.01,.006).piece(f,'light',-.65,.36,{bevel:.04}).piece(f,'graphite',.4,.86,{bevel:.03})
  const e=edges(box),out=box.on(f,e.out,-.14,.5)
  out.panel('armor',[[-.34,-.4],[-.34,.28],[-.22,.4],[.34,.4],[.34,-.28],[.22,-.4]],-.05,.04,.024,.03,.01)
  pin(out,[[-.27,-.32],[.27,.32]],.04,.022)
  const top=box.on(f,e.up,-.14,.5)
  top.panel('mid',[[-.3,-.4],[-.34,.3],[-.24,.4],[.24,.4],[.34,.3],[.3,-.4]],-.05,.04,.024,.03,.01);top.grille([0,-.06,.04],.4,.46,5,'frame',.06);pin(top,[[-.25,.31],[.25,.31]],.04,.022)
  const under=box.on(f,e.down,-.14,.5);under.panel('armor',shape(.62,.76,.12),-.05,.035,.024,.028,.01);under.grille([0,0,.035],.4,.5,5,'mid',.06)
  for(const k of [e.upout,e.downout,e.upin]){box.rivets(f,k,-.52,[.5],.028).rivets(f,k,.24,[.5],.028).rivets(f,k,-.88,[.5],.03)}
  for(const k of [e.out,e.up,e.down])box.rivets(f,k,-.9,[.16,.84],.028).rivets(f,k,.52,[.2,.8],.023)
  // Drive ring in front of the receiver.
  f.disk('frame',[0,-1.26,0],'y',.52,.16,.03,40);f.disk('dark',[0,-1.38,0],'y',.45,.14,.02,40)
  if(!f.lite)around(14,(a,i)=>f.at([.47*Math.cos(a),-1.38,.47*Math.sin(a)],[0,PI/2-a,0]).pad(i%2?'mid':'frame',O,.12,.13,.08,.02,.006))
  // Front bearing on two rails, so the barrels run in a cage.
  f.hoop('frame',[0,-3.06,0],'y',.6,.475,.2,.02,40);f.hoop('bronze',[0,-3.06,0],'y',.5,.465,.26,.008,40);f.hoop('nickel',[0,-3.18,0],'y',.57,.5,.05,.008,40)
  around(8,a=>f.at([.6*Math.cos(a),-3.06,.6*Math.sin(a)],[0,PI/2-a,0]).bolt(0,0,-.004,.034),PI/8)
  for(const a of [-.32,PI+.32]){const q=f.at([.565*Math.cos(a),-2.12,.565*Math.sin(a)],[0,PI/2-a,0]);q.pad('dark',O,.15,2.0,.12,.03,.01);for(let i=0;i<3;i++)q.pad('mid',[0,-.62+i*.62,.05],.2,.12,.07,.03,.008)}
  // Three-sided heat shield over the barrels.
  for(const [a,w,m] of [[0,.44,'light'],[-1,.4,'armor'],[1,.4,'armor']]){
    const q=f.at([.62*Math.sin(a*PI/4),-2.12,.62*Math.cos(a*PI/4)],[0,a*PI/4,0]),h=a?.72:.84
    slab(q,m,[[-w/2,-h+.1],[-w/2,h-.1],[-w/2+.1,h],[w/2-.1,h],[w/2,h-.1],[w/2,-h+.1],[w/2-.1,-h],[-w/2+.1,-h]],{t:.09,c:.03,back:.02})
    for(let i=0;i<4;i++)q.pad('gap',[0,.36-i*.2,0],w*.52,.09,.016,.03,.004)
    pin(q,[[0,h-.14],[0,-h+.14]],0,.026)
  }
  if(held)return
  casing(f.at(DRUM))
  // Feed chute from the drum down onto the receiver, with the rounds showing through its face.
  f.hull('graphite','y',[[.16,.02,.63,.44,.12,.04],[.36,.02,.7,.58,.32,.07],[1.3,.02,.7,.58,.32,.07],[1.66,.02,.6,.5,.28,.06],[1.92,.02,.44,.44,.16,.05]],.018)
  const feed=f.at([.02,.83,.86]);feed.pad('gap',O,.4,.86,.02,.05,.005);feed.border('mid',shape(.5,.98,.08),-.02,.04,.05,.01)
  for(let i=0;i<5;i++)feed.at([0,-.33+i*.165,0]).disk('bronze',O,'x',.052,.37,.012,12)
  f.hose('rubber',[[-.36,.7,-.38],[-.52,.98,-.66],[-.92,.86,-.72],[-1.1,.4,-.6],[-1.14,.02,-.5]],.07);f.hose('bronze',[[-.34,.72,.3],[-.5,.9,.42],[-.68,.72,.44],[-.72,.28,.36]],.045)
}
// Ammunition drum on a cross axis, half under armour with the rounds showing. It turns as the gun eats.
export const DRUM=[.02,1.5,-.16]
export function reel(f){
  f.disk('dark',O,'x',.66,.84,.03,44)
  for(const k of [-1,1]){
    f.disk('graphite',[k*.38,0,0],'x',.76,.16,.03,44)
    const c=f.face([k*.46,0,0],'x',k)
    if(k<0){boss(c,O,.34);around(3,a=>c.at(O,[0,0,a]).pad('frame',[.5,0,.0],.2,.1,.06,.02,.008));continue}
    c.hoop('mid',[0,0,.02],'z',.7,.56,.07,.014,44);c.hub([0,0,.03],.3,'mid',6)
    around(6,a=>{const q=c.at(O,[0,0,a]);q.pad('frame',[.43,0,.03],.28,.13,.07,.03,.01);q.bolt(.63,0,.055,.032)})
    around(6,a=>c.at(O,[0,0,a]).pad('gap',[.43,0,.004],.17,.2,.02,.05,.004),PI/6)
  }
  around(f.lite?12:20,(a,i)=>f.at([0,.7*Math.sin(a),.7*Math.cos(a)],[-a,0,0]).pad(i%4?'bronze':'mid',O,.52,.13,.14,.03,.01))
}
function casing(f){
  // Armour over the rear.
  for(let i=0;i<4;i++){
    const a=1.36+i*.62,q=f.at([0,.86*Math.sin(a),.86*Math.cos(a)],[-a,0,0])
    slab(q,i%3?'light':'armor',shape(.94,.53,.1),{t:.12,c:.045,back:.03})
    if(i%3){q.panel('armor',shape(.6,.3,.07),-.04,.025,.018,.02,.007);if(i===2)q.grille([0,0,.025],.42,.2,3,'mid',.045)}
    pin(q,[[-.37,.0],[.37,.0]],0,.026)
  }
}
// The six barrels turn on their own joint.
export function barrels(f){
  f.link('frame',[0,-1.34,0],[0,-4.5,0],.13,.01,24)
  around(6,a=>{
    const b=f.at([.27*Math.cos(a),0,.27*Math.sin(a)])
    b.turn('frame',O,'y',f.lite?[[.108,-5.02],[.118,-4.6],[.09,-4.55],[.09,-1.96],[.116,-1.42]]:[[.06,-5.02],[.104,-5.02],[.118,-4.99],[.118,-4.6],[.09,-4.55],[.09,-2.0],[.116,-1.92],[.116,-1.42],[.06,-1.42]],f.lite?10:20)
    b.disk('gap',[0,-5.022,0],'y',.066,.012,.003,16)
    if(f.lite)return
    for(const y of [-4.72,-4.86])b.disk('dark',[0,y,0],'y',.124,.045,.008,20)
    for(const y of [-2.12,-2.28])b.disk('bronze',[0,y,0],'y',.102,.06,.01,20)
  })
  for(const [y,l,m] of [[-1.78,.16,'dark'],[-3.06,.2,'dark'],[-4.34,.18,'dark']]){
    f.disk(m,[0,y,0],'y',.44,l,.022,30);f.disk('nickel',[0,y-l*.55,0],'y',.3,.05,.01,28)
    if(!f.lite)around(6,a=>f.at([.435*Math.cos(a),y,.435*Math.sin(a)],[0,PI/2-a,0]).pad('mid',O,.16,l*.7,.03,.03,.008),PI/6)
  }
  f.hoop('white',[0,-4.47,0],'y',.42,.37,.06,.01,36)
}
