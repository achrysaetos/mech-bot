// The right arm: a cradle for whatever gun is locked to it. A ring band with a flat seat takes the gun's plate, the elbow
// has a housing for its feed, and the fist closes round an upright bar. In the frame of the forearm the elbow is the origin,
// the wrist lies at -y, +z is up when the arm is level and +x is the outer side, where the gun hangs.
import {O, shape} from '../../mech/forge.js'
import {Shell, oct} from '../../mech/plating.js'
import {pin, ridge} from '../../mech/fittings.js'
import {insetPoly} from '../../../geometry-quality-kit/procedural-mesh.js'
import {bent, boss, jack, palm, finger, spur} from './arms.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'
// Along the forearm to the middle of the seat, and from its axis out to the face of the seat.
export const SEAT=1.4,FACE=.42

export function gunarm(f,s,Ln){
  // Spar, and a core of dark steel that is flat on the gun's side.
  f.hull(F,'y',[[-Ln+.12,0,0,.42,.44,.1],[-1.5,0,0,.5,.54,.12],[-.4,0,0,.56,.62,.14],[-.02,0,0,.5,.56,.13]],.02)
  const flat=p=>p.map(([x,z])=>[Math.min(x,.3),z])
  new Shell('y',[[-Ln+.18,flat(ridge(.34,-.36,.4,.12))],[-1.2,flat(ridge(.4,-.42,.44,.16))],[-.6,flat(ridge(.42,-.46,.5,.2))],[-.12,flat(ridge(.4,-.4,.4,.14))]]).piece(f,G,-Ln+.18,-.12,{bevel:.02})
  band(f);spur(f);feed(f)
  // The top plate folds over the ridge from the elbow to the band. A shorter one answers it at the wrist.
  const top=bent(f,L,[
    [[-.44,-.1,.16],[-.28,-.04,.44],[0,0,.55],[.26,-.04,.44],[.36,-.1,.26]],
    [[-.55,-.42,.18],[-.34,-.38,.56],[0,-.34,.71],[.3,-.38,.56],[.4,-.42,.3]],
    [[-.53,-.72,.18],[-.34,-.78,.53],[0,-.84,.66],[.3,-.78,.53],[.4,-.72,.3]],
    [[-.49,-.8,.18],[-.3,-.9,.49],[0,-.99,.61],[.26,-.9,.49],[.37,-.8,.29]]],{t:.09,c:.04,well:{at:[1,1],edge:.05,cut:.07,deep:.03}})
  const wrist=bent(f,A,[
    [[-.42,-1.86,.1],[-.26,-1.84,.42],[0,-1.83,.5],[.24,-1.84,.42],[.34,-1.86,.24]],
    [[-.37,-Ln+.02,.08],[-.23,-Ln-.06,.36],[0,-Ln-.1,.45],[.2,-Ln-.06,.36],[.3,-Ln+.02,.2]]],{t:.07,c:.03})
  // The inner side, which the other arm sees: a plate over two rams and the lines to the hand.
  const side=bent(f.flip(-1),A,[[[.48,-.14,.06],[.53,-.02,-.24],[.43,.04,-.42]],[[.56,-.52,.08],[.6,-.5,-.3],[.48,-.46,-.5]],[[.5,-.92,.05],[.52,-.98,-.26],[.42,-.92,-.44]]],{t:.08,c:.03,well:{at:[1,0],edge:.05,cut:.07,deep:.025}})
  const q=f.flip(-1)
  jack(q,[.44,-Ln+.1,.02],[.5,-.86,.06],.045);jack(q,[.42,-Ln+.12,-.22],[.46,-.9,-.24],.045)
  // Cuff.
  f.hull(W,'y',[[-1.98,0,0,.68,.74,.15],[-1.9,0,0,.7,.76,.16]],.014);f.hull(G,'y',[[-Ln-.04,0,0,.4,.5,.1],[-1.94,0,0,.44,.56,.11]],.014)
  if(f.lite){top.on(1,1).plate(A,'z',shape(.2,.3,.06),-.03,.012);return}
  if(top.bed){const {f:p,poly}=top.bed;p.plate(A,'z',insetPoly(poly,.012),-.02,.012,.006);p.grille([0,0,.012],.14,.18,3,M,.035)}
  for(const j of [1,2])for(const v of [-.3,.3])top.on(0,j,0,v*.5).bolt(0,0,0,.016)
  top.on(1,2,-.02,.02,.004).warning(O,.8);for(const j of [1,2])wrist.on(0,j,0,0).bolt(0,0,0,.018)
  if(side.bed){const {f:p,poly}=side.bed;p.plate(G,'z',insetPoly(poly,.012),-.02,.01,.006)}
  for(const u of [-.3,.3])side.on(0,0,u,.1).bolt(0,0,0,.018)
  q.hose('rubber',[[.3,-.5,-.44],[.36,-1.0,-.52],[.4,-1.5,-.44],[.28,-Ln+.1,-.3],[.12,-Ln-.06,-.2]],.036).hose('bronze',[[.2,-.5,-.48],[.24,-1.0,-.58],[.27,-1.5,-.5],[.18,-Ln+.1,-.34],[.04,-Ln-.06,-.2]],.028)
}

// Two hoops bolted round the forearm, tied by rails, carry the flat seat that every gun locks to.
function band(f){
  const outer=FACE,box=(y,w)=>[y,(outer-.54)/2,0,outer+.5-w,1.0-w,.22-w*.4]
  for(const y of [-SEAT-.34,-SEAT+.34]){
    f.hull(F,'y',[box(y-.13,.05),box(y-.1,0),box(y+.1,0),box(y+.13,.05)],.016)
    f.hull(M,'y',[box(y-.035,-.05),box(y+.035,-.05)],.01)
    // The split of the hoop, with its clamping bolts.
    for(const k of [-1,1]){
      f.pad(D,[-.06,y,k*.535],.2,.2,.1,.03,.01)
      if(!f.lite)for(const x of [-.13,.01])f.face([x,y,k*.585],'z',k).bolt(0,0,0,.024)
    }
    if(!f.lite)for(const z of [-.26,.26])f.face([-.52,y,z],'x',-1).bolt(0,0,0,.026)
  }
  f.pad(D,[-.49,-SEAT,0],.09,.56,.3,.03,.01);for(const z of [-.37,.37])f.pad(G,[-.36,-SEAT,z],.18,.56,.18,.05,.01)
  // The seat, a machined plate, 1 m along the arm and .8 m high.
  f.hull(D,'x',[[outer-.12,0,-SEAT,.8,.98,.1],[outer-.02,0,-SEAT,.8,.98,.1],[outer,0,-SEAT,.77,.95,.09]],.012)
  if(f.lite)return
  for(const y of [-SEAT-.4,-SEAT+.4])for(const z of [-.3,.3])f.face([outer,y,z],'x').bolt(0,0,0,.026)
  f.face([-.535,-SEAT,0],'x',-1).flip(-1).code(0,0,0,.16,'ivory','02')
}

// The elbow housing, square to the gun, where coolant and power come out.
function feed(f){
  f.hull(D,'x',[[.1,.1,-.12,.6,.62,.12],[.3,.1,-.12,.58,.6,.12],[.36,.1,-.12,.5,.52,.1]],.016)
  f.hull(A,'x',[[.2,.1,-.12,.64,.66,.14],[.27,.1,-.12,.64,.66,.14]],.012)
  if(!f.lite)for(const [y,z] of [[.09,.31],[-.33,.31],[.09,-.11],[-.33,-.11]])f.face([.36,y,z],'x').bolt(0,0,0,.022)
}

// The fist, closed round the bar of the gun. The bar is upright, so it runs along z here.
export const FIST=[-.2,-.5]
export function fist(f){
  palm(f,.55,f.joint('elbow.R'))
  for(const z of [.225,.075,-.075,-.225])finger(f,[[.03,-.55],[-.05,-.76],[-.3,-.77],[-.4,-.52]],z,.135)
  finger(f.at([-.03,-.2,.33],[.12,0,0]),[[0,0],[-.2,-.16],[-.42,-.3],[-.5,-.46]],0,.15,1,.15)
}

// The shoulder pocket: a padded cradle that lies back along the shoulder plate and swings down behind the butt of a gun once
// the mech kneels. The origin is its hinge, the pad hangs at -y and faces +z.
export function pocket(f){
  f.disk(F,O,'x',.15,.5,.02,28);for(const k of [-1,1])f.disk('bronze',[k*.26,0,0],'x',.12,.04,.008,24)
  // Two arms with a rung between them, and the buffer that takes the kick.
  for(const k of [-1,1]){
    f.plate(G,'x',[[-.13,.1],[.11,.1],[.13,-.1],[.06,-.5],[.06,-1.2],[-.06,-1.32],[-.16,-1.2],[-.16,-.4]],k*.2-.03,k*.2+.03,.012)
    if(!f.lite)for(const y of [-.42,-.78,-1.14])f.face([k*.23,y,-.05],'x',k).bolt(0,0,0,.028)
  }
  for(const y of [-.36,-.6,-1.08])f.link(F,[-.18,y,-.06],[.18,y,-.06],.045,.01,14)
  for(const y of [-.62,-1.06]){f.disk('chrome',[0,y,.06],'z',.06,.14,.006,18);f.disk(D,[0,y,-.06],'z',.1,.16,.014,22);f.disk('bronze',[0,y,.02],'z',.105,.03,.006,22)}
  // Pad: a steel shell with a ribbed lining and two cheeks that guide the butt in.
  f.hull(A,'y',[[-1.5,0,.13,.44,.07,.025],[-1.38,0,.13,.58,.1,.035],[-.34,0,.13,.58,.1,.035],[-.24,0,.13,.44,.07,.025]],.016)
  if(f.lite)f.pad('rubber',[0,-.86,.21],.38,1.0,.07,.03)
  else for(let i=0;i<9;i++)f.hull('rubber','x',[[-.2,.205,-.44-i*.105,.07,.075,.02],[.2,.205,-.44-i*.105,.07,.075,.02]],.008)
  for(const k of [-1,1]){
    f.at([k*.27,0,.16],[0,k*.3,0]).plate(L,'x',[[-.04,-.3],[.12,-.36],[.22,-.52],[.22,-1.18],[.12,-1.36],[-.04,-1.42]],-.03,.03,.014)
    if(!f.lite)pin(f.at([k*.335,0,.2],[0,k*(Math.PI/2+.3),0]),[[0,-.46],[0,-1.28]],0,.02)
  }
  f.face([-.23,-.95,-.06],'x',-1).slash(-.05,0,0,.026,.1,'amber',3)
}
