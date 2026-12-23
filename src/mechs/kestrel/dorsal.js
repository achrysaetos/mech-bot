import {O, PI, mix, shape} from '../../mech/forge.js'
import {slab} from '../../mech/plating.js'
import {LIFT} from './core.js'
import {rungs, eye, hinge, hatch, boltline, placard, hazard} from './trim.js'

// The reactor's back: a radiator behind four slats in the middle, two thrusters on each side of it, a deck
// with a round seat for a turret on top, the twin guns on a slewing ring to the right and the missile rack
// on a tilting arm to the left. Everything but the inner body is in model coordinates.
export const SEAT=[0,9,-1.45]
const DECK=8.975
// The version for a crowd.
const far=f=>f.lite&&f.level.bevel>1
const rect=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]
// A plain block for small brackets, and a thick plate whose chamfer does the work of the bevel from far off.
const block=(f,mat,p,w,h,t,b=.005)=>f.at(p).plate(mat,'z',rect(w,h),-t/2,t/2,b)
const armour=(f,mat,outline,o)=>slab(f,mat,outline,{...o,...f.lite&&{b:.008},...far(f)&&{under:null}})
// Where a thruster sits, how far it points down, and its size.
export const JETS=[[[1.046,7.754,-1.975],.411,1],[[.922,7.147,-1.634],.561,.67]]

export function back(root){
  const b=root.at(LIFT)
  spine(b.bone)
  for(let s of [-1,1]){
    const f=b.flip(s)
    for(const [p,tip,k] of [[[1.046,7.174,-1.975],.411,1],[[.922,6.567,-1.634],.561,.67]])exhaust(f.bone.round(p).face(p,'z',-1).at(O,[tip,0,0]),k)
    housing(root.flip(s),s)
  }
  radiator(root)
  deck(root)
  gunMount(root.flip(-1))
  rackMount(root)
}
// Kestrel's thrusters swing on their gimbals, so its inner body comes without them.
export const core=root=>spine(root.at(LIFT))
const spine=f=>f.hull('frame','y',[[6.196,0,-1.121,1.369,.912,.269],[6.534,0,-1.323,2.081,1.177,.316],[7.893,0,-1.277,2.197,1.065,.247],[8.368,0,-1.129,1.643,.794,.193]],.036)

// The dark box around the thrusters and the plates that hang on it. m has x outwards.
function housing(m,s){
  m.hull('dark','y',[[6.88,.99,-1.17,.6,.72,.14],[7.25,1.04,-1.42,.86,.78,.12],[7.75,1.075,-1.48,.9,.8,.1],[8.88,1.075,-1.48,.9,.8,.1]],.02)
  // Rear plate over the big thruster: the service panel on the left, the fuel filler on the right.
  const rear=m.face([1.045,8.68,-2.05],'z',-1).at(O,[-.15,0,0])
  armour(rear,'armor',[[-.45,-.2],[-.33,-.3],[.35,-.3],[.45,-.2],[.45,.3],[-.37,.3],[-.45,.22]],{t:.11,c:.085})
  if(m.lite){
    if(s>0)rear.pad('mid',[.02,.02,0],.56,.4,.06,.06,.008)
    else for(const [k,z,mat] of [[.17,.03,'frame'],[.11,.05,'bronze']])rear.turn(mat,[.12,.02,0],'z',[[k,-.01],[k,z]],12)
  }
  else if(s>0){
    hatch(rear,[.02,.02,.002],.56,.4,{mat:'mid',bolts:false})
    placard(rear,[-.37,-.02,0],.1,.14)
  }else{
    rear.disk('frame',[.12,.02,.004],'z',.17,.05,.012,28)
    rear.hoop('nickel',[.12,.02,.035],'z',.135,.105,.03,.006,28)
    rear.disk('bronze',[.12,.02,.04],'z',.1,.04,.01,24)
    rear.pad('frame',[.12,.02,.07],.17,.035,.035,.01,.005)
    hinge(rear,[.12,.205,.002],.16)
    placard(rear,[-.2,.06,0],.24,.15)
    hazard(rear,[-.2,-.12,.001],.3,.06)
  }
  for(const x of [-.385,.385])rear.bolt(x,-.17,0,.0235)
  // Side plates, 9 cm thick. The lower one leans in with the housing.
  const upper=m.face([1.625,8.48,-1.64],'x'),lower=m.at([1.625,8,-1.64],[0,0,.17]).face([0,-.47,0],'x')
  armour(upper,'armor',[[-.38,-.42],[.38,-.42],[.38,.3],[.26,.42],[-.28,.42],[-.38,.32]],{t:.1,c:.085})
  armour(lower,'armor',[[-.38,-.3],[-.2,-.47],[.12,-.47],[.32,-.2],[.38,.02],[.38,.44],[-.38,.44]],{t:.1,c:.085})
  if(s>0){
    // The crew ladder ends in two rails to step off by.
    rungs(lower,[-.1,-.3,0],3)
    rungs(upper,[-.1,-.3,0],3,{pitch:.315})
    const rail=[[1.6,8.74],[1.7,8.77],[1.72,9.27],[1.67,9.33],[1.57,9.33],[1.52,9.27],[1.52,8.92]]
    if(!m.lite)for(const z of [-1.3,-1.78])for(let i=1;i<rail.length;i++)m.link('nickel',[...rail[i-1],z],[...rail[i],z],.018,.004,8)
  }else lower.grille([.02,.06,.002],.44,.5,7,'mid',.07)
  // The roof slopes a little outwards, so that water runs off.
  const roof=m.at([1.045,8.965,-1.575],[0,0,-.06]).face(O,'y')
  armour(roof,'light',[[-.455,-.3],[.42,-.3],[.5,-.2],[.5,.2],[.42,.3],[-.455,.3]],{t:.085,c:.025,back:.03})
}

// Four slats close this: copper fins with glowing tubes through them, between two posts.
function radiator(r){
  r.at([0,8.14,-1.862],[.056,0,0]).pad('gap',O,1.04,1.56,.05,.02,.006)
  // The fins are one folded sheet. Thin loose fins, seen from straight behind, flicker through the slats.
  const n=far(r)?8:r.lite?14:25,fold=Array.from({length:2*n+1},(_,i)=>[.42-i*.42/n,i%2?-1.985:-1.905])
  r.hull('bronze','y',[7.4,8.88].map(y=>[y,0,0,0,0,[[-.42,-1.86],[.42,-1.86],...fold]]),0)
  // Each gap between open slats shows three tubes, the lowest one also from high up.
  for(let i=0;i<4;i++)for(const d of far(r)?[.3]:[.13,.21,i<3?.37:.3]){const y=LOUVRE[1]-i*PITCH-d;r.link('hot',[-.385,y,-1.952],[.385,y,-1.952],r.lite?.017:.013,.003,8)}
  for(const x of [-.142,.142])r.plate('frame','y',[[x-.03,-1.88],[x+.03,-1.88],[x+.014,-1.992],[x-.014,-1.992]],7.39,8.89,.004)
  for(const x of [-1,1]){
    r.plate('mid','x',[[-1.78,7.3],[-2.06,7.3],[-2.145,7.38],[-2.145,8.83],[-2.09,8.89],[-1.78,8.89]],x>0?.472:-.54,x>0?.54:-.472,.014)
    r.pad('dark',[x*.452,8.14,-1.93],.05,1.5,.124,.004,.003)
    boltline(r.face([x*.506,0,-2.145],'z',-1),[0,7.52,0],[0,8.7,0],3,.016)
  }
  // Sill, with an upstand behind the lowest slat.
  r.pad('mid',[0,7.325,-1.99],.93,.09,.29,.02,.012)
  r.pad('dark',[0,7.4,-1.965],.77,.1,.06,.004,.004)
  if(!r.lite)hazard(r.face([0,7.325,-2.136],'z',-1),O,.84,.05)
  // Lower rear plate, over the bottom of the housing.
  r.hull('dark','y',[[6.72,0,-1.5,.9,.5,.1],[7.3,0,-1.62,1,.62,.1]],.016)
  const low=r.face([0,6.985,-1.99],'z',-1).at(O,[.35,0,0])
  armour(low,'armor',[[-.53,-.12],[-.36,-.3],[.36,-.3],[.53,-.12],[.53,.24],[.47,.3],[-.47,.3],[-.53,.24]],{t:.11,c:.08})
  low.code(-.03,-.005,.002,.45)
  for(const x of [-1,1]){low.bolt(x*.455,.2,0,.0235);low.bolt(x*.455,-.08,0,.0235)}
}

function deck(r){
  armour(r.face([0,DECK,-1.45],'y'),'light',[[-.56,-.56],[-.48,-.66],[.48,-.66],[.56,-.56],[.56,.6],[.49,.67],[-.49,.67],[-.56,.6]],{t:.085,c:.025,under:null})
  // The seat is flat, .5 m in radius, with its top at y = 9.
  r.disk('graphite',[SEAT[0],SEAT[1]-.03,SEAT[2]],'y',.5,.06,.01,48)
  if(!r.lite)for(const x of [-1,1]){eye(r.face([x*.44,DECK,-.9],'y'));eye(r.face([x*1.02,8.97,-1.38],'y'))}
  const f=r.face([SEAT[0],DECK,SEAT[2]],'y')
  for(let i=0;i<4;i++)for(const d of [-.09,.09]){const a=PI/4+i*PI/2+d;f.bolt(.56*Math.cos(a),.56*Math.sin(a),0,.02)}
}

// A deck bracket that reaches out past the housing, a slewing ring on it, and a fork that holds the guns by
// the axis they tilt round.
const TILT=[1.602,10.524,-2.144]
function gunMount(m){
  const [x,y,z]=TILT,ring=[x,0,-1.82]
  for(const k of [-1.6,-2.08])m.plate('graphite','z',[[1,8.98],[1,9.07],[2.02,9.07],[2.02,8.97],[1.72,8.52],[1.64,8.52],[1.64,8.93]],k-.035,k+.035,.008)
  m.plate('graphite','x',[[-2.05,8.56],[-1.62,8.56],[-1.62,9.06],[-2.05,9.06]],1.64,1.69,.008)
  m.plate('armor','y',[[.95,-1.55],[1.03,-1.47],[1.84,-1.47],[2.03,-1.66],[2.03,-2.07],[1.95,-2.16],[1.03,-2.16],[.95,-2.08]],9.055,9.135,.014)
  m.disk('frame',[ring[0],9.15,ring[2]],'y',.42,.05,.008,40)
  m.disk('bronze',[ring[0],9.19,ring[2]],'y',.372,.06,.008,40)
  if(!m.lite)for(let i=0;i<36;i++)m.at([ring[0],9.212,ring[2]],[0,i*PI/18,0]).plate('nickel','z',[[-.02,-.018],[.02,-.018],[.02,.018],[-.02,.018]],.36,.41,.003)
  m.plate('armor','y',[[.76,-1.66],[.95,-1.47],[1.8,-1.47],[2,-1.67],[2,-1.95],[2.1,-2.04],[2.39,-2.04],[2.39,-2.24],[.76,-2.24]],9.24,9.36,.018)
  // Each cheek is a dark core with armour on its outer side. The outer one stays clear of the shoulder.
  const head=[[-1.93,10.62],[-2.04,10.75],[-2.24,10.75],[-2.36,10.62]]
  for(const [a,b,c,d,edge,cover] of [
    [.785,.852,.73,.789,[[-1.68,9.3],[-1.68,9.62],[-1.9,10.42],...head,[-2.36,10.36],[-2.23,9.7],[-2.23,9.3]],[[-1.72,9.385],[-1.72,9.62],[-1.905,10.27],[-2.335,10.27],[-2.2,9.71],[-2.2,9.385]]],
    [2.318,2.35,2.346,2.385,[[-2.03,9.26],[-2.03,10.1],[-1.93,10.4],...head,[-2.36,9.4],[-2.27,9.26]],[[-2.06,9.33],[-2.06,10.1],[-1.99,10.27],[-2.335,10.27],[-2.335,9.4],[-2.27,9.33]]]
  ]){
    m.plate('graphite','x',edge,a,b,.01)
    m.plate('armor','x',cover,c,d,.016)
    m.disk('armor',[(c+d)/2,y,z],'x',.225,d-c+.012,.014,28)
  }
  for(const [a,k,w] of [[.845,1,-1.93],[2.33,-1,-2.12]])m.plate('graphite','z',[[a,9.35],[a+k*.2,9.35],[a+k*.2,9.4],[a,9.72]],w-.03,w+.03,.008)
  m.link('nickel',[.75,y,z],[2.38,y,z],.1,.008,20)
  cap(m.face([2.375,y,z],'x'),.17)
  // The slewing motor hangs under the bracket. A ram takes the weight to the housing.
  m.disk('nickel',[1.66,8.93,-2.2],'y',.075,.3,.014,20)
  m.disk('dark',[1.66,8.8,-2.2],'y',.085,.06,.01,20)
  m.disk('nickel',[1.66,9.16,-2.2],'y',.045,.16,.006,12)
  if(!far(m))m.hose('rubber',[[1.66,8.78,-2.2],[1.62,8.6,-2.18],[1.52,8.52,-2.02],[1.45,8.5,-1.85]],.026)
  lug(m,[1.63,8.12,-1.93],[1.7,8.1,-1.93]);strut(m,[1.7,8.1,-1.93],[1.94,9.06,-1.84],.05)
  // Ammunition chute: up beside the fork and in through the hollow axis.
  m.hull('mid','y',[[8.95,.66,-1.93,.2,.36,.03],[9.2,.66,-1.95,.2,.32,.03]],.012)
  const n=m.lite?7:15,path=u=>[.662,9.2+1.2*u,-1.95-.2*u*u]
  m.hose('dark',[path(0),path(.33),path(.66),path(1)],.07)
  for(let i=0;i<n;i++){
    const u=(i+.5)/n;m.at(path(u),[-.34*u,0,0]).pad(i%2?'graphite':'nickel',O,.17,1.2/n*.8,.28,.02,.006)
  }
  m.hull('mid','y',[[10.36,.662,-2.144,.19,.34,.03],[10.6,.662,-2.144,.19,.34,.06],[10.7,.68,-2.144,.14,.2,.04]],.012)
}

// The arm folds at its foot. A torque tube through its head carries the cradle under the two pods.
const FOOT=[1.28,9.22,-1.7],HEAD=[1.28,9.965,-2.208]
function rackMount(m){
  const [x,y,z]=FOOT,[,v,w]=HEAD,long=Math.hypot(v-y,w-z)
  m.pad('frame',[x,8.99,-1.72],.56,.52,.09,.06,.012,'y')
  const base=m.face([x,9.035,-1.72],'y')
  for(const i of [-1,1])for(const j of [-1,1])base.bolt(i*.235,j*.19,0,.0235)
  for(const i of [-1,1])m.plate('mid','x',[[-1.95,9.01],[-1.47,9.01],[-1.49,9.12],[-1.58,9.34],[-1.65,9.4],[-1.75,9.4],[-1.82,9.34],[-1.93,9.12]],x+i*.215-.035,x+i*.215+.035,.012)
  m.disk('graphite',FOOT,'x',.17,.355,.02,24)
  m.link('nickel',[x-.29,y,z],[x+.29,y,z],.07,.01,18)
  const q=m.at(FOOT,[-Math.atan2(z-w,v-y),0,0])
  q.hull('graphite','y',[[.02,0,0,.26,.24,.03],[.16,0,0,.31,.34,.03],[.74,0,0,.31,.34,.03],[long,0,0,.28,.3,.03]],.012)
  for(const i of [-1,1])q.plate('armor','x',[[-.17,.26],[.17,.26],[.24,.33],[.24,.66],[.17,.74],[-.17,.74],[-.24,.66],[-.24,.33]],i>0?.15:-.21,i>0?.21:-.15,.016)
  m.disk('graphite',HEAD,'x',.24,.4,.024,28)
  m.disk('bronze',HEAD,'x',.185,.46,.012,28)
  m.link('frame',[.99,v,w],[2.7,v,w],.135,.012,24)
  cap(m.face([1,v,w],'x',-1),.19)
  cap(m.face([2.69,v,w],'x'),.17)
  lug(m,[x,9.02,-1.99],[x,9.07,-1.99]);lug(q,[0,.67,-.16],[0,.67,-.22]);strut(m,[x,9.07,-1.99],[x,9.65,-2.26],.048)
  lug(m,[1.63,8.42,-1.9],[1.7,8.42,-1.92]);strut(m,[1.7,8.42,-1.92],[2.56,9.92,-2.2],.055)
  if(!far(m))for(const d of [0,.075]){
    m.hose('rubber',[[1.05+d,9.03,-1.88],[1.03+d,9.2,-1.98],[1.1+d*.8,9.33,-2.1],[1.24,9.33+d,-2.09]],.024)
    if(!m.lite){m.disk('nickel',[1.05+d,9.05,-1.88],'y',.037,.06,.006,6);m.link('nickel',[1.2,9.33+d,-2.1],[1.26,9.33+d,-2.09],.034,.006,6)}
  }
  // The cradle has the pods' own tilt.
  const c=m.at([2.011,11.064,-2.283],[-.111,.075,0])
  for(const i of [-.5,.5]){
    c.plate('mid','x',[[-.36,-.85],[.3,-.85],[.26,-1],[.1,-1.28],[-.19,-1.28],[-.32,-1]],i-.05,i+.05,.014)
    c.disk('bronze',[i,-1.1,-.047],'x',.18,.17,.01,24)
    c.pad('graphite',[i,-.875,-.2],.22,.11,1.36,.02,.012)
  }
  for(const j of [-.7,.3]){
    c.pad('graphite',[0,-.745,j],1.92,.17,.2,.03,.012)
    for(const i of [-1,1])c.flip(i).plate('mid','z',[[.9,-.845],[1.02,-.845],[1.05,-.8],[1.05,-.42],[1.025,-.38],[.98,-.4],[.98,-.62],[.9,-.7]],j-.075,j+.075,.012)
  }
  // Armoured conduit: power and firing lines to the pods.
  m.pad('frame',[.86,9,-1.8],.24,.24,.12,.03,.012,'y')
  if(m.lite)m.pad('mid',[.86,9.65,-1.8],.16,.18,1.3,.03,.012,'y')
  else for(let i=0;i<3;i++){
    m.pad('mid',[.86,9.22+i*.38,-1.8],.16,.18,.35,.03,.012,'y')
    m.pad('frame',[.86,9.41+i*.38,-1.8],.19,.21,.045,.035,.008,'y')
  }
  m.pad('mid',[.95,10.3,-1.8],.36,.2,.2,.04,.014)
}
// The end of a hinge pin: a cap with a keeper bar bolted across it. Faces +z.
function cap(f,r){
  if(f.lite)return f.turn('frame',O,'z',[[r,-.02],[r,.05]],12)
  f.turn('frame',O,'z',[[r,-.02],[r,.035],[r*.88,.05],[r*.62,.05],[r*.62,.03],[r*.3,.03]],28)
  f.pad('nickel',[0,0,.055],r*1.5,r*.42,.03,.012,.005)
  for(const x of [-1,1])f.disk('dark',[x*r*.55,0,.076],'z',.019,.016,.003,6)
}
// A hydraulic ram that holds a weight, from its foot p to q.
function strut(f,p,q,r){
  const s=t=>mix(p,q,t),rows=f.lite?[[0,.56,1.1,'bronze'],[.5,1,.68,'chrome']]:[[0,.12,1.3,'frame'],[.06,.56,1.1,'bronze'],[.53,.59,1.24,'nickel'],[.5,.95,.68,'chrome'],[.9,1,1.15,'frame']]
  for(const [a,c,k,mat] of rows)f.link(mat,s(a),s(c),r*k,.008,14)
}
// A clevis on a surface at p, holding a pin at q along x.
function lug(f,p,q){
  if(f.lite)return
  f.pad('frame',mix(p,q,.2),.16,.16,.16,.03,.008)
  f.link('nickel',[q[0]-.1,q[1],q[2]],[q[0]+.1,q[1],q[2]],.026,.005,12)
}

// A bell over the inner body's own nozzle: overlapping petals outside, a smooth liner inside, and a turbine
// wheel in the throat with the glow behind its blades. e looks out along the flame.
function nozzle(e,big){
  const arc=(a,c,r,n=3)=>Array.from({length:n},(_,i)=>{const t=a+(c-a)*i/(n-1);return [r*Math.cos(t),r*Math.sin(t)]})
  e.turn('hot',O,'z',[[.215,.202],[.215,.222]],e.lite?12:24)
  if(e.lite){
    e.turn('graphite',O,'z',[[.47,.16],[.525,.2],[.53,.58],[.43,.58],[.24,.204]],14)
    if(big&&!far(e))e.turn('dark',O,'z',[[.45,.3],[.47,.587],[.4,.587],[.235,.206]],14)
    e.turn('frame',O,'z',[[far(e)?.17:.115,.2],[.08,.31]],10)
  }else{
    e.turn('dark',O,'z',[[.46,.3],[.475,.54],[.466,.565],[.405,.565],[.385,.52],[.3,.34],[.235,.205]],28)
    e.turn('frame',O,'z',[[.115,.2],[.115,.26],[.07,.32],[.03,.335]],16)
    const n=big?12:8
    for(let i=0;i<n;i++)e.at(O,[0,0,(i+.5)*2*PI/n]).hull('graphite','z',[[.24,0,.48,0,0,rect(2.71/n,.038)],[.58,0,.512,0,0,rect(3.02/n,.038)]],.008)
    e.hoop('frame',[0,0,.2],'z',.53,.45,.075,.008,24)
    // Gimbal: rams from the drum to the ring round the bell.
    for(const a of big?[1.57,2.6,4.3,5.5]:[1.2,2.5]){
      const f=e.at(O,[0,0,a])
      block(f,'frame',[.5,0,-.2],.09,.08,.08)
      f.link('bronze',[.535,0,-.22],[.545,0,.03],.034,.006,12)
      f.link('chrome',[.542,0,0],[.555,0,.2],.019,.004,10)
      block(f,'frame',[.55,0,.2],.07,.075,.09)
    }
  }
  if(!far(e))for(let i=0,k=big?14:10;i<k;i++)e.at(O,[0,0,i*2*PI/k]).at([0,.17,.238],[0,.5,0]).plate('dark','z',[[-.022,-.075],[.022,-.075],[.042,.075],[-.042,.075]],-.004,.004,.001)
  // Heat shields over the top. Angles run from the radiator outwards, and one ram shows in the gap.
  if(big)for(const [a,c] of [[.74,1.46],[1.68,2.4]]){
    e.plate('mid','z',[...arc(a,c,.625),...arc(c,a,.56)],-.1,.42,.012)
    if(!e.lite)for(const y of [-.12,.12])block(e.at(O,[0,0,(a+c)/2]),'frame',[.51,y,-.04],.12,.05,.08)
  }
}

// Thruster i of a side, on its own joint in the middle of the throat.
export function thruster(f,i){
  const [,tip,k]=JETS[i],e=f.face(O,'z',-1).at(O,[tip,0,0])
  exhaust(e,k);nozzle(e.at(O,O,[k,k,k]),k===1)
}
// The four nozzles as the inner body has them, for every mech.
function exhaust(a,k){
  const f=a.at(O,O,[k,k,k])
  f.disk('dark',[0,0,-.085],'z',.479,.396,.031,40)
  f.hoop('bronze',[0,0,.114],'z',.429,.281,.153,.014,40)
  f.disk('gap',[0,0,.126],'z',.29,.078,.009,36)
  f.hoop('signal',[0,0,.167],'z',.199,.168,.017,.003,32)
  f.disk('frame',[0,0,.178],'z',.096,.169,.016,20)
  f.turn('frame',O,'z',[[.405,.082],[.414,.245],[.478,.479],[.462,.513],[.401,.513],[.343,.347],[.283,.207],[.274,.068]],40)
  f.hoop('nickel',[0,0,.476],'z',.496,.435,.039,.006,40)
  for(let i=0;i<14;i++){
    let t=f.at(O,[0,0,PI*i/7])
    t.at([0,.444,.32],[-.224,0,0]).pad(i%2?'dark':'mid',O,.147,.052,.269,.014,.006)
    t.link('bronze',[0,.263,.194],[0,.345,.35],.012,.002,8)
  }
}

// Slats over the radiator. Slat i of 4, from the top, hinged along its upper edge.
export const LOUVRE=[0,8.86,-2.04],PITCH=.37
export function louvre(f){
  f.plate('armor','x',[[-.014,-.03],[-.05,-.03],[-.104,-.105],[-.104,-.322],[-.07,-.36],[-.014,-.36]],-.46,.46,.014)
  // The dark back reaches up behind the slat above, so that nothing glows through while they are shut.
  f.pad('dark',[0,-.151,.003],.9,.358,.026,.01,.004)
  if(f.lite)return
  f.link('nickel',[-.44,0,0],[.44,0,0],.018,.004,10)
  for(const x of [-.26,.26])block(f,'frame',[x,-.17,-.002],.05,.3,.05,.004)
  for(const x of [-.3,0,.3])f.disk('frame',[x,0,0],'x',.031,.09,.005,12)
  for(const x of [-.405,.405]){
    block(f,'frame',[x,-.25,.02],.035,.05,.04,.004)
    f.link('chrome',[x,-.25,.02],[x,-.25,.28],.009,.002,8)
  }
}
