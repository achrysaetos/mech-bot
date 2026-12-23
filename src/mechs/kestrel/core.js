import {Vector3, Matrix4, Quaternion} from 'three'
import {insetPoly, ccw} from '../../../geometry-quality-kit/procedural-mesh.js'
import {O, PI, V, shape} from '../../mech/forge.js'
import {slab} from '../../mech/plating.js'
import {handle, rungs, eye, shackle, boltline, cable, periscope, placard, floodlight, hazard, hatch, hinge} from './trim.js'

// The torso was drawn .58 m lower than it stands.
export const LIFT=[0,.58,0]

// True for the crowd version, which only has room for the big shapes.
export const far=f=>f.kit.lite==='crowd'

// Thick plates by their corners: plating(core) draws a plate whose outer face lies on the corners and
// looks away from the point `core`, half a `gap` short of them all round. It returns the frame of that
// face, with its middle at the origin, z out of the plate and y up it.
export const plating=core=>(f,mat,corners,{t=.1,c=.014,gap=.03,...o}={})=>{
  const p=corners.map(V),mid=p.reduce((s,q)=>s.add(q),new Vector3()).divideScalar(p.length),z=new Vector3()
  p.forEach((q,i)=>z.add(q.clone().cross(p[(i+1)%p.length])))
  if(z.normalize().dot(mid.clone().sub(V(core)))<0)z.negate()
  const y=(z.y>.99?new Vector3(0,0,-1):new Vector3(0,1,0)).projectOnPlane(z).normalize(),x=y.clone().cross(z)
  const q=f.at(mid.toArray(),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,z)))
  const outline=insetPoly(ccw(p.map(v=>[v.sub(mid).dot(x),v.dot(y)])),gap/2)
  if(far(f))q.plate(mat,'z',outline,-t,0)
  else slab(q,mat,outline,{t,c,...f.lite&&{under:null},...o})
  return q
}
const plate=plating([0,7.3,0])
// Thick enough for a flat chamfer all round.
export const HEAVY={t:.14,c:.078,b:.006}

export function chest(root){
  const c=root.at(LIFT)
  // Tapered pressure hull and the forward keel. A dropped step leaves the neck well open.
  c.bone.hull('frame','z',[[-1.35,0,7.39,2.22,1.44,.36],[-.68,0,7.32,3.06,1.86,.48],[.49,0,7.23,2.94,1.62,.42],[1.3,0,7.06,2.17,1.23,.38],[1.84,0,7.05,1.28,.72,.21]],.052)
  c.bone.hull('mid','y',[[6.03,0,.05,1.49,1.13,.29],[6.31,0,.18,1.99,1.67,.4],[6.71,0,.29,2.44,2.04,.52],[6.91,0,.22,2.39,2,.44]],.043)
  prow(c)
  // The race that the neck turns in, and the guard behind it.
  c.at([0,8.07,.251],[.13,0,0]).hoop('frame',O,'y',.75,.63,.13,.016)
  const guard=plate(c,'armor',[[-.6,8.45,-.76],[.6,8.45,-.76],[.6,8.12,-.57],[-.6,8.12,-.57]],{t:.12})
  for(const s of [-1,1])handle(guard,[s*.34,.08,0])
  for(let s of [-1,1]){
    const f=c.flip(s)
    f.bone.hull('dark','z',[[-1.04,1.067,7.82,.91,1.08,.23],[.47,1.034,7.77,.802,.932,.206],[1.39,.955,7.62,.518,.584,.148]],.025)
    yoke(f);flank(f,s)
    f.bone.hull('dark','z',[[-.424,1.362,7.014,.487,.579,.142],[.59,1.342,7.003,.457,.499,.147],[1.512,1.023,6.941,.246,.245,.072]],.019)
    f.bone.disk('dark',[1.685,7.616,-.119],'x',.523,1.242,.055)
    f.bone.disk('bronze',[1.643,7.616,-.119],'x',.476,.189,.026)
    for(let j=0;j<3;j++)f.bone.disk('nickel',[1.54+j*.075,7.616,-.119],'x',.479,.028,.006)
    f.bone.ram([1.03,6.764,-.761],[1.982,7.432,-.495],.104)
    f.bone.hose('rubber',[[.878,6.421,-.722],[1.422,6.581,-.967],[1.691,7.122,-.778],[1.943,7.526,-.551]],.086)
  }
}

// The wedge under the head: a deck with the crew hatch, the glacis, a cheek on each side and the jaw.
// The targeting sensor looks out between glacis and jaw.
function prow(c){
  c.hull('dark','z',[[1.2,0,7.2,1.5,.9,.2],[1.8,0,7.16,1.2,.8,.16],[2.02,0,7.0,.84,.42,.06]],.02)
  const deck=plate(c,'armor',[[-.63,7.92,.92],[.63,7.92,.92],[.63,7.777,1.47],[.61,7.69,1.8],[-.61,7.69,1.8],[-.63,7.777,1.47]],{t:.11})
  hatchway(deck.at([0,.05,0]))
  release(deck.at([-.5,-.02,0]))
  const glacis=plate(c,'light',[[-.6,7.668,1.83],[.6,7.668,1.83],[.37,7.27,2.36],[-.37,7.27,2.36]],HEAVY)
  boltline(glacis,[-.46,.215,0],[.46,.215,0],4)
  const jaw=plate(c,'armor',[[-.4,6.8,2.26],[.4,6.8,2.26],[.31,6.4,1.6],[-.31,6.4,1.6]],HEAVY)
  // The jaw drops on two hinges to reach the sensor from below.
  if(!c.lite)for(const s of [-1,1]){hinge(jaw.at([s*.15,-.27,.004],[0,0,PI]),O,.2);jaw.bolt(s*.27,.285,0,.02)}
  c.plate('dark','x',[[1.2,6.6],[1.75,6.88],[2.05,6.9],[2.1,6.845],[1.5,6.48],[1.2,6.38]],-.28,.28,.02)
  for(const s of [-1,1]){
    const f=c.flip(s)
    const step=plate(f,'armor',[[.4,7.14,2.28],[.67,7.5,1.91],[.78,6.74,1.82],[.43,6.74,2.25]],HEAVY)
    f.hull('dark','x',[[.3,1.5,6.66,.7,.3,.1],[.8,1.2,6.68,.3,.2,.05]],.014)
    intake(f.at([.99,7.24,1.645],[-.06,.8,0]))
    const wing=plate(f,'mid',[[.42,6.71,2.21],[.94,6.71,1.56],[.8,6.5,1.262],[.35,6.4,1.6]])
    if(s<0){
      if(!c.lite)floodlight(step.at([.05,.05,0]),O,.1)
      placard(step,[.03,-.2,0]);cable(step,[[.13,.05,.05],[.18,.03,.03],[.24,-.06,.0]],.016)
      continue
    }
    rungs(step,[.03,-.2,0],2,{w:.32})
    handle(wing,[0,0,0],.34,{out:.11,r:.02})
    handle(deck.at([.53,-.06,0],[0,0,PI/2]),O,.36)
  }
  eyes(c)
}
// A round lid on a coaming, with sights either side and a hinge that folds it forward.
function hatchway(d){
  d.hoop('frame',[0,0,.02],'z',.375,.31,.09,.014,36)
  d.disk('light',[0,0,.055],'z',.335,.09,.03,36)
  for(const s of [-1,1]){
    d.pad('mid',[s*.13,-.17,.11],.085,.42,.05,.014,.008)
    handle(d,[s*.13,.17,.1],.18)
    periscope(d.at([s*.3,-.3,.005],[PI/2,0,0]).at(O,[0,s*.5,0]),O,.17,.1)
  }
  d.link('nickel',[-.225,-.4,.075],[.225,-.4,.075],.03)
  for(const x of [-.18,0,.18])d.pad('frame',[x,-.4,.035],.06,.1,.09,.012,.006)
}
const duct=plating([0,0,-.3])
// The outside release of the hatch, for a rescue crew.
function release(f){
  if(f.lite)return
  f.pad('mid',[0,0,.02],.14,.22,.045,.025,.006)
  f.pad('gap',[0,-.02,.044],.09,.13,.008,.012,.002)
  f.link('amber',[-.03,-.02,.075],[.03,-.02,.075],.012);f.link('nickel',[0,-.02,.04],[0,-.02,.075],.01)
  f.pad('ivory',[0,.076,.044],.09,.025,.006,.003,.001)
}
function intake(f){
  f.hull('frame','z',[[-.62,-.14,-.02,.42,.4,.06],[-.06,0,0,.62,.44,.07]],.012)
  duct(f,'mid',[[-.31,.235,-.1],[.31,.235,-.1],[.16,.3,-.62],[-.4,.3,-.62]],{t:.07})
  f.border('armor',shape(.68,.48,.07),-.08,.07,.075,.014)
  f.pad('gap',[0,0,-.05],.54,.34,.04,.02,.004)
  for(let i=0;i<3;i++)f.at([0,(i-1)*.112,.012],[-.75,0,0]).pad('mid',O,.545,.13,.034,.01,.006)
  for(const x of [-1,1])for(const y of [-1,1])f.bolt(x*.295,y*.2,.07,.018)
}
// An imager and a rangefinder.
function eyes(c){
  c.pad('gap',[0,6.96,2.03],.72,.36,.04,.02,.004)
  c.pad('frame',[0,6.8,2.1],.66,.05,.16,.01,.006)
  for(const [x,y,r] of [[-.131,6.965,.145],[.17,6.94,.085]]){
    c.hoop('frame',[x,y,2.09],'z',r*1.22,r*.98,.15,.012,32)
    c.lens([x,y,2.12],r)
  }
}
function yoke(f){
  f.hull('dark','z',[[-1.16,1.05,8.15,.7,.42,.17],[.48,1.07,8.13,.74,.42,.17]],.02)
  // The front plate is flat and bare, for bolted armour bricks.
  const y=(x,z)=>8.45-.42*(z-.44)-.15*(x-.65)
  plate(f,'light',[[.64,.44],[1.55,.44],[1.55,1.05],[1.33,1.47],[.76,1.47],[.64,1.05]].map(([x,z])=>[x,y(x,z),z]),HEAVY)
  const deck=plate(f,'light',[[.7,8.5,.41],[1.22,8.46,.41],[1.22,8.47,-.5],[.7,8.51,-.5]],{t:.12})
  plate(f,'armor',[[1.22,8.46,.41],[1.49,8.25,.41],[1.49,8.27,-.5],[1.22,8.47,-.5]],{t:.12})
  plate(f,'light',[[.7,8.51,-.53],[1.22,8.47,-.53],[1.22,8.44,-1.14],[1.15,8.43,-1.22],[.78,8.45,-1.22],[.7,8.46,-1.14]],{t:.12})
  plate(f,'armor',[[1.22,8.47,-.53],[1.49,8.27,-.53],[1.49,8.24,-1.2],[1.22,8.44,-1.2]],{t:.12})
  louvres(deck.at([0,-.06,0]))
  eye(deck.at([.06,.33,0]))
  aerial(deck.at([-.18,.38,0]))
  const out=plating([1,7.8,0]),cheek=out(f,'armor',[[1.49,8.24,.44],[1.49,7.5,.44],[1.29,7.42,1.42],[1.29,7.92,1.42]],{t:.09})
  hazard(cheek.at([.42,-.08,0],[0,0,PI/2]),O,.5,.08)
  // Power for the head and the sights, along the inside.
  if(!f.lite)for(const y of [0,.09])f.hose(y?'bronze':'rubber',[[.6,7.98+y,-.6],[.6,8.0+y,-.1],[.61,7.95+y,.45],[.65,7.8+y,.92],[.68,7.58+y,1.3],[.72,7.4,1.42]],.028)
  out(f,'armor',[[1.47,8.23,-.68],[1.47,7.78,-.68],[1.47,7.55,-.86],[1.47,7.55,-1.2],[1.47,8.2,-1.2]],{t:.1})
  out(f,'mid',[[.72,8.4,-1.21],[1.22,8.4,-1.21],[1.45,8.2,-1.21],[1.45,7.48,-1.21],[.67,7.48,-1.21],[.67,8.34,-1.21]],{t:.18})
  bearing(f.at([.985,7.68,1.44]))
}
// A whip on a rubber foot.
function aerial(f){
  f.disk('frame',[0,0,.02],'z',.065,.04,.008,16)
  f.link('rubber',[0,0,.03],[0,.03,.17],.034)
  f.link('nickel',[0,.03,.16],[0,.13,.56],.016)
}
// Exhaust of the shoulder drive.
function louvres(f){
  f.border('mid',shape(.38,.5,.05),-.02,.04,.05,.01)
  f.pad('gap',[0,0,.004],.3,.42,.012,.01,.002)
  for(let i=0;i<4;i++)f.at([0,(i-1.5)*.098,.014],[.6,0,0]).pad('frame',O,.29,.09,.026,.008,.005)
}
// The trunnion that the shoulder lifts on.
function bearing(f){
  f.hull('armor','z',[[-.2,0,0,.6,.56,.13],[.02,0,0,.56,.52,.13]],.016)
  f.hoop('light',[0,0,.085],'z',.24,.185,.13,.016,32)
  if(!f.lite){f.disk('dark',[0,0,.03],'z',.246,.04,.008,32);f.hoop('bronze',[0,0,.07],'z',.184,.155,.1,.008,32)}
  f.disk('frame',[0,0,.06],'z',f.lite?.18:.15,.09,.014,24)
  for(let i=0;i<6;i++){const a=i*PI/3;f.bolt(.108*Math.cos(a),.108*Math.sin(a),.105,.017)}
  f.disk('nickel',[0,0,.12],'z',.05,.05,.008,6)
  for(const x of [-1,1])for(const y of [-1,1])f.bolt(x*.225,y*.205,.02,.022)
}
// The side of the hull: ribs from the belly to the yoke, a plate over them and a towing point on the end
// of the lower beam.
function flank(f,s){
  const x=z=>1.55-.46*(z-.59)
  for(const z of [.52,.75,.98,1.21])f.plate('frame','z',[[x(z)-.55,6.4],[x(z)-.16,6.5],[x(z),6.68],[x(z),7.26],[x(z)-.16,7.42],[x(z)-.55,7.42]],z-.03,z+.03,.008)
  const out=plating([1,7,0])
  if(!far(f))for(const [y,m] of [[7.33,'rubber'],[7.24,'bronze']])f.hose(m,[[1.2,y,1.36],[1.34,y+.01,.98],[1.45,y,.62],[1.5,y-.03,.3]],.036)
  const side=out(f,'armor',[[1.68,7.2,.44],[1.215,7.16,1.45],[1.215,6.78,1.45],[1.68,6.67,.44]])
  for(const u of [-1,1])boltline(side,[u*.44,-.14,0],[u*.44,.14,0],2)
  hatch(side,[-.14,-.005,.02],.36,.27,{mat:'mid',c:.08,bolts:false,grab:false})
  out(f,'armor',[[1.55,7.72,-1],[1.61,7.72,-.6],[1.61,7,-.6],[1.55,6.92,-1]])
  if(!far(f))shackle(f.at([1.04,6.93,1.5]),O,.26)
}
