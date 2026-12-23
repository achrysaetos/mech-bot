// The six berths: a service dock round each mech. Coordinates are those of beside(): x to the side of the
// mech, y up, z ahead of it. The steel stands still. Bridges, clamps, floor locks, lamps and hoses move.
import {Euler, Matrix4, Quaternion, Vector3} from 'three'
import {BERTHS} from './plan.js'
import {O, PI, nut, panel, rect, shape, vent} from './kit.js'
import {
  ALONG, GREEN, Hoses, Rig, Signs, band, bar, bulkhead, cage, cast, clad, column, facing, floodlight, gear, gooseneck, heave, lcg, pipe,
  place, press, put, rail, stack, stripes, strut
} from './works.js'
import {Forge} from '../mech/forge.js'
import {LAYER} from '../render/scans.js'
import {decal} from '../render/layers.js'
import broadside from '../mechs/broadside/mech.js'
import {annularPrism, flatShade, prism, smoothShade} from '../../geometry-quality-kit/procedural-mesh.js'

const {CAST,STEEL}=LAYER

// Knee, hip and shoulder: the height of the walkways.
const DECK=[3.5,6.9,10.6],TOP=12.5,IN=6.1,SHIN=2.45,HIP=1.2
// Where each mech can be touched, measured on its model: outside and middle of the shin, back of the hip, back
// at the height of the hip walkway, outside of what stands on its shoulders, toes and heels as [left,right,z],
// where the hoses plug in, and the size of the fingers and of the floor locks.
const EMPTY={size:[1,1],shin:[2.4,.3,1.2],hip:-1.2,back:-2.6,shoulder:3.1,toe:[2.4,2.4,2.2],heel:[2,2,-1.6],plugs:[]}
const BODY=[
  {size:[1,1],slip:.75,rest:-.3,shin:[2.78,.31,1.15],hip:-1.27,back:-2.63,shoulder:3.08,toe:[2.64,3,2.25],heel:[2.2,2.1,-1.49],plugs:[[.7,8.9,-2.1],[-.7,8.9,-2.1],[1.25,7.6,-2.52],[-1.25,7.6,-2.52],[0,8.6,-2.1]]},
  {size:[1.15,1],shin:[3.06,.34,1.43],hip:-1.3,back:-2.58,shoulder:2.89,toe:[2.6,2.83,2.36],heel:[2.2,2.1,-1.61],plugs:[[.7,8.9,-2.45],[-.7,8.9,-2.45],[1.25,7.6,-2.4],[-1.25,7.6,-2.4],[0,8.6,-2.05]]},
  {size:[1,.68],shin:[1.96,.24,1.22],hip:-.45,back:-2.02,shoulder:3.67,toe:[1.94,1.94,2.06],heel:[1.35,1.35,-1.53],plugs:[[.7,8.9,-1.75],[-.7,8.9,-1.75],[.45,9.4,-1.88],[-.45,9.4,-1.88],[0,7.4,-1.95]]},
  {size:[1,.68],shin:[1.95,.36,1.04],hip:-1.14,back:-2.1,shoulder:2.87,toe:[1.83,2.1,2.07],heel:[1.35,1.2,-1.82],plugs:[[.7,8.9,-1.8],[-.7,8.9,-1.8],[.45,9.4,-1.24],[-.45,9.4,-1.24],[0,7.4,-1.47]]},
  {size:[1.3,1.06],wide:.1,rest:.2,shin:[3.67,.54,1.45],hip:-2.12,back:-3.42,shoulder:2.3,toe:[3.04,3.04,2.26],heel:[2.37,2.37,-2.47],plugs:[[.7,8.9,-2.91],[-.7,8.9,-2.91],[2,9,-3.43],[-2,9,-3.43],[0,7.4,-3.03]]}
]

// ---- steel that stands still ----
// A walkway that lies on beams: x0..x1, z0..z1, its top at y.
const DECKS=DECK.flatMap(y=>[...[-1,1].flatMap(s=>[[s*6.12,s*7.5,-5.42,1.42,y],[s*7.5,s*8.62,-5.42,s>0?-2.55:1.42,y]]),[7.5,8.62,.95,1.42,y],[-6.12,6.12,-7.05,-5.42,y]])
function gratings(f){
  for(const [a,b,z0,z1,y] of DECKS)bar(f,'grateZ',[(a+b)/2,y-.02,(z0+z1)/2],Math.abs(b-a)-.03,.036,z1-z0-.03)
  // Wire mesh on the outside of the towers.
  for(const s of [-1,1])for(const [y0,y1,z,l] of [[DECK[0]+.15,DECK[1]-.4,-3.65,3],[DECK[1]+.15,DECK[2]-.4,-3.65,3],[.2,DECK[0]-.4,-3.65,3]])bar(f,'mesh',[s*8.66,(y0+y1)/2,z],.012,y1-y0,l)
}
const STAIR=[8.06,.86]               // middle and width of the flights
function flight(f,y0,y1){
  // Up from the front to the back of the tower.
  const a=.82,b=-2.52,n=Math.round((y1-y0)/.225),[x,w]=STAIR,at=(t,up=0)=>[y0+(y1-y0)*t+up,a+(b-a)*t]
  for(let i=1;i<n;i++){
    const [y,z]=at(i/n);bar(f,'galv',[x,y-.015,z],w-.06,.03,.25);bar(f,'ochre',[x,y+.003,z+.115],w-.06,.012,.025)
  }
  for(const s of [-1,1]){
    const u=x+s*w/2,[p,q]=[at(0),at(1)];strut(f,'steel',[u,p[0],p[1]],[u,q[0]-.1,q[1]],.035,.24)
    for(const h of [.52,1.02])strut(f,'ochre',[u,p[0]+h+.1,p[1]-.1],[u,q[0]+h,q[1]],.042,.042)
    for(const t of [.03,.5,1]){const [y,z]=at(t);bar(f,'ochre',[u,y+.5,z],.045,1.06,.045)}
  }
}
// Everything that both towers have. x is measured from the middle of the tower, outwards.
function tower(f,s){
  const L=[-5.3,-1.95,1.34],rand=lcg(31+s)
  for(const z of L)for(const x of [-1.12,1.12]){
    column(f,'steel',x,z,0,TOP,z>0?.34:.3,z>0?.34:.3,.045)
    bar(f,'iron',[x,.03,z],.56,.06,.56);bar(f,'ochre',[x,.72,z],.38,.9,.38)
  }
  DECK.forEach((y,i)=>{
    const b=y-.2
    for(const x of [-1.2,1.2]){bar(f,'steel',[x,b,-2],.04,.34,6.9);bar(f,'steel',[x-Math.sign(x)*.06,b-.16,-2],.15,.03,6.9)}
    for(const z of L)bar(f,'steel',[0,b,z],2.3,.32,.12)
    for(const z of [-4.2,-3.1,-.85,.25])bar(f,'deep',[0,b+.04,z],2.36,.18,.06)
    bulkhead(f,[-.55,b-.22,-.3]);bulkhead(f,[-.55,b-.22,-3.7])
    // The front edge, with the height of the walkway on it.
    bar(f,'deep',[0,y-.2,1.53],2.6,.4,.05);stripes(f,[.62,y-.2,1.56],1.24,.2)
    // Rails, with a gap where the shoulder bridge is hinged.
    if(i<2)rail(f,[-1.24,y,-2],6.8,ALONG);else{rail(f,[-1.24,y,-3.5],3.8,ALONG);rail(f,[-1.24,y,.55],1.75,ALONG)}
    rail(f,[0,y,1.42],2.4);rail(f,[1.24,y,-2],6.8,ALONG);if(s>0)rail(f,[.12,y,-.85],3.3,ALONG)
  })
  // Bracing on the outside.
  const levels=[.1,...DECK.map(y=>y-.36),TOP]
  for(let i=0;i<4;i++)for(const [a,b] of [[L[0],L[1]],[L[1],L[2]]]){
    strut(f,'deep',[1.22,levels[i]+.1,a],[1.22,levels[i+1],b],.03,.14);strut(f,'deep',[1.19,levels[i+1],a],[1.19,levels[i]+.1,b],.03,.14)
  }
  // Plates: one at the front for the number, with its own lamp, and closed sides towards the back.
  clad(f,[-.55,5.36,1.55],1.36,1.9);gooseneck(f,[-.55,6.24,1.57]);for(const x of [-1.14,.04])for(const y of [4.52,6.2])nut(f,x,y,1.57,.03)
  clad(f,[-1.27,1.75,-4.4],1.7,3,[0,-PI/2,0],'sage');clad(f,[-1.27,5.35,-4.35],1.7,2.1,[0,-PI/2,0]);clad(f,[-1.27,8.75,-3.62],3.2,2.6,[0,-PI/2,0])
  // The winch house on the roof, and the ring that carries it.
  for(const x of [-1.12,1.12])bar(f,'steel',[x,TOP+.14,-2],.3,.34,7);for(const z of [...L,-3.6,-.3])bar(f,'steel',[0,TOP+.12,z],2.3,.26,.2)
  f.plate('steel','x',[[-5.2,TOP+.3],[-2.3,TOP+.3],[-2.3,TOP+1.75],[-2.75,TOP+2.2],[-5.2,TOP+2.2]],-1.02,1.05,.03);vent(f.at([-1.03,TOP+1.3,-4.4],[0,-PI/2,0]),O,1.1,.9,5,'deep',.05)
  vent(f.at([.35,TOP+1.05,-2.29]),O,.9,.7,4,'deep',.05);bar(f,'strip',[-.5,TOP+1.35,-2.27],.34,.12,.05);bar(f,'iron',[-.5,TOP+.95,-2.28],.6,1.25,.03)
  rail(f,[0,TOP+.3,1.25],2.2);rail(f,[1.12,TOP+.3,-.5],3.4,ALONG)
  for(const z of [-1.95,1.34])column(f,'steel',-1.12,z,TOP+.3,14.5,.24)
  strut(f,'steel',[-1.12,TOP+.4,1.3],[-1.12,14.4,-1.7],.12,.12)
  // Cables from walkway to walkway, sagging as they like.
  for(let i=0;i<3;i++){
    const x=-.92-.05*(i%2),z=-5.05+i*.2,y=10.3-(i%2)*3.6,drop=6.4-rand()*1.5
    f.kit.lite='crowd';f.hose('line',[[x,y,z],[x-.12,y-drop*.5,z+.18+rand()*.2],[x-.05,y-drop*.9,z+.5+rand()*.3],[x+.1,y-drop*.86,z+.95],[x+.12,y-drop*.5,z+1.05]],.022+.012*rand());f.kit.lite=false
  }
  // The barrel of the shin clamp goes right through the tower.
  sleeve(f.at([.15,SHIN,BOOM],[0,-PI/2,0]),3.2)
  for(const x of [-1.12,1.12]){for(const k of [-1,1])bar(f,'steel',[x,1.4,BOOM+k*.46],.18,2.8,.14);bar(f,'steel',[x,SHIN-.52,BOOM],.22,.24,.86)}
  floodlight(f,[-1.05,TOP+.62,1.55],[-.8,-.5,-.35],.19);bar(f,'steel',[-1.05,TOP+.38,1.5],.06,.3,.06)
}
const BOOM=-.06
// The barrel of a big ram, along z. The arm comes out at the +z end and may stick out behind.
function sleeve(f,l){
  f.turn('deep',O,'z',[[.3,-l/2+.1],[.3,l/2-.1]],12)
  band(f,'ochre',[0,0,l/2-.09],'z',.42,.18,12);band(f,'steel',[0,0,-l/2+.09],'z',.42,.18,12);band(f,'steel',[0,0,0],'z',.36,.08)
  for(let i=0;i<4;i++)nut(f,Math.cos(i*PI/2)*.35,Math.sin(i*PI/2)*.35,l/2,.045)
  for(let i=0;i<4;i++){const a=PI/4+i*PI/2,x=Math.cos(a)*.35,y=Math.sin(a)*.35;pipe(f,'bright',[x,y,-l/2+.1],[x,y,l/2-.12],.025,5)}
  for(const z of [l/2-.4,-l/2+.4]){band(f,'bright',[0,.38,z],'y',.055,.2,8);pipe(f,'line',[0,.46,z],[0,.46,z-Math.sign(z)*.5],.035,6)}
}
function left(f){
  // Stairs, the control desk, switchgear, and the pipes that run up the front corner.
  flight(f,0,DECK[0]);flight(f,DECK[0],DECK[1]);flight(f,DECK[1],DECK[2])
  const t=f.at([7.4,0,0])
  desk(t.at([-.42,0,1.08]))
  for(let i=0;i<2;i++)cabinet(t.at([-.86,0,-1.3-i*.86],[0,-PI/2,0]),i)
  for(const [i,[m,r]] of [['signal',.055],['sage',.07],['galv',.045]].entries()){
    const x=.72+i*.18;pipe(t,m,[x,.1,1.66],[x,TOP+.5,1.66],r,8);for(let y=1.9;y<TOP;y+=2.9)bar(t,'iron',[x,y,1.6],.16,.07,.14)
    for(const y of [.55,7.6])band(t,'iron',[x,y,1.66],'y',r*1.7,.05,8)
  }
  wheel(t.at([.72,1.15,1.72]),.15);wheel(t.at([.9,1.45,1.75]),.12)
  // A box for the fire hose.
  panel(t,'signal',rect(.62,.74).map(([x,y])=>[x+.72,y+4.4]),1.55,1.75,.02,.03,.01)
}
function right(f){
  const t=f.at([-7.4,0,0],O,[-1,1,1])
  cage(t,.62,1.5,0,TOP)
  bottles(t.at([-.62,0,1.12]));reel(t.at([-.45,0,-.95]),.52,.62);power(t.at([-.2,0,-2.9]))
}
function desk(f){
  // Stands free at the front of the tower. Its screens look at whoever comes from the aisle.
  f.plate('sage','x',[[-.32,0],[.3,0],[.3,.78],[.06,1.02],[-.32,1.1]],-.62,.62,.018)
  bar(f,'iron',[0,.05,.02],1.28,.1,.66);const top=f.at([0,.905,.19],[-PI/2+.79,0,0])
  bar(top,'deep',O,1.16,.3,.024)
  for(let i=0;i<9;i++)bar(top,['chalk','chalk','amber','chalk','signal','chalk','green','chalk','chalk'][i],[-.48+i*.12,-.07,.02],.045,.045,.03)
  for(let i=0;i<3;i++){band(top,'iron',[-.4+i*.17,.06,.025],'z',.03,.04,7);bar(top,'bright',[.18+i*.1,.06,.03],.012,.012,.06,[.4,0,0])}
  // Two screens on a bracket.
  bar(f,'iron',[0,1.3,-.2],.06,.5,.06)
  for(const s of [-1,1])f.at([s*.31,1.46,-.12],[-.12,-s*.16,0]).plate('iron','z',rect(.56,.4),-.05,.02,.008)
}
function cabinet(f,i){
  f.plate('sage','z',rect(.8,1.95).map(([x,y])=>[x,y+1.05]),-.23,.23,.015);bar(f,'iron',[0,.05,0],.78,.1,.44)
  bar(f,'gap',[0,1.08,.232],.72,1.82,.01);bar(f,'sage',[0,1.08,.245],.69,1.79,.03)
  vent(f.at([0,.42,.26]),O,.46,.34,3,'deep',.03);bar(f,'bright',[.29,1.1,.28],.03,.2,.04)
  for(let k=0;k<4;k++)bar(f,['green','amber','chalk','green'][(k+i)%4],[-.22+k*.09,1.72,.27],.035,.035,.02)
  for(const x of [-.2,-.06,.12])pipe(f,'galv',[x,2,.02],[x,3.3,.02],.022,5)
}
const wheel=(f,r)=>{f.hoop('signal',O,'z',r,r*.8,.025,0,12);for(let i=0;i<2;i++)bar(f,'signal',O,r*1.8,.02,.016,[0,0,i*PI/2]);pipe(f,'bright',[0,0,-.14],[0,0,.03],.018,5)}
function bottles(f){
  // Compressed gas, chained to a rack.
  for(const [i,m] of ['sage','ochre','blue','signal','sage'].entries()){
    const x=-.5+i*.25;f.turn(m,[x,0,0],'y',[[.112,0],[.112,1.22],[.09,1.34],[.045,1.42]],10);bar(f,'brass',[x,1.5,0],.04,.16,.04);bar(f,'brass',[x,1.52,.04],.03,.03,.09)
  }
  for(const y of [.42,1.05]){bar(f,'bright',[0,y,.125],1.24,.03,.012);bar(f,'steel',[0,y,-.17],1.3,.06,.04)}
  for(const x of [-.66,.66])bar(f,'steel',[x,.6,-.1],.05,1.2,.2);bar(f,'iron',[0,.02,0],1.36,.04,.4)
}
function reel(f,r,w){
  // A drum of heavy cable on its stand.
  const g=f.at([0,r+.12,0])
  for(const s of [-1,1]){band(g,'wood',[s*w/2,0,0],'x',r,.05,16);for(const k of [-.4,.4])strut(f,'steel',[s*(w/2+.09),0,k],[s*(w/2+.09),r+.12,0],.05)}
  for(let i=0;i<6;i++)band(g,'line',[-w/2+.07+i*(w-.14)/5,0,0],'x',r*.78+(i%2)*.012,(w-.1)/6,14);pipe(g,'bright',[-w/2-.16,0,0],[w/2+.16,0,0],.035,6)
}
function power(f){
  // Hydraulic power unit: tank, motor, pump and accumulators.
  f.plate('steel','y',rect(1.5,1.7),.12,.7,.02);bar(f,'iron',[0,.06,0],1.56,.12,1.76)
  f.turn('sage',[-.25,.98,.1],'z',[[.16,-.5],[.24,-.46],[.24,.3],[.18,.42]],12);for(let i=0;i<4;i++)band(f,'sage',[-.25,.98,-.34+i*.18],'z',.27,.03);band(f,'iron',[-.25,.98,.62],'z',.13,.24,10)
  for(const z of [-.55,-.25,.05])f.turn('signal',[.42,.72,z],'y',[[.1,0],[.1,.75],[.05,.86],[.03,.95]],10)
  pipe(f,'galv',[.42,1.62,-.55],[.42,1.62,.4],.03,6);pipe(f,'galv',[.42,1.62,.4],[.42,2.9,.4],.03,6)
}
// What hangs from the monorail over an arm: a hoist with its hook, or a tool on a spring balancer.
function hanging(f,s){
  f.pad('ochre',[0,-.42,0],.3,.36,.5,.04,.015);bar(f,'iron',[0,-.2,0],.34,.12,.34);const y=s>0?-2.1:-2.9
  for(const x of s>0?[-.05,.05]:[0])bar(f,'iron',[x,(y-.5)/2,0],.02,-y-.5,.02)
  if(s>0){f.pad('signal',[0,y,0],.2,.3,.14,.03,.01);f.at([0,y-.34,0]).add('bright',flatShade(prism([[-.04,.2],[.04,.2],[.04,.1],[.13,.02],[.1,-.13],[-.04,-.17],[-.14,-.08],[-.09,-.03],[-.03,-.08],[.04,-.04],[.02,.03],[-.04,.08]],-.03,.03)))}
  else{f.turn('ochre',[0,y-.05,-.02],'z',[[.07,-.34],[.1,-.3],[.1,.16],[.06,.24],[.05,.42]],10);bar(f,'iron',[0,y-.24,-.2],.07,.32,.1);f.kit.lite='crowd';f.hose('signal',[[0,-.5,.1],[.25,-1.4,.2],[.2,-2.6,.1],[.05,y-.15,-.2]],.018);f.kit.lite=false}
}
function back(f){
  const LAT=.6
  for(const s of [-1,1]){
    // A lattice mast.
    const x=s*3.3,z=-8.1,g=f.at([x,0,z])
    for(const a of [-LAT,LAT])for(const b of [-LAT,LAT])bar(g,'steel',[a,8.2,b],.22,16.4,.22)
    bar(g,'iron',[0,.06,0],1.8,.12,1.8);bar(g,'ochre',[0,.7,0],1.48,.9,1.48)
    for(let i=0;i<9;i++){
      const y=1.3+i*1.66,up=i%2?1:-1
      strut(g,'deep',[-LAT*up,y,LAT],[LAT*up,y+1.66,LAT],.1,.06);bar(g,'steel',[0,y,LAT],2*LAT,.1,.08)
      strut(g,'deep',[-s*LAT,y,LAT*up],[-s*LAT,y+1.66,-LAT*up],.06,.1);bar(g,'steel',[-s*LAT,y,0],.08,.1,2*LAT)
    }
    // Brackets that carry the walkways, and a riser of air ducts behind.
    for(const y of DECK){bar(f,'steel',[x,y-.2,-6.48],.14,.3,2.04);strut(f,'steel',[x,y-1.45,-7.5],[x,y-.3,-5.75],.12,.14)}
    column(f,'steel',s*5.98,-7.02,0,TOP,.26)
    f.turn('galv',[s*7.35,0,-8.3],'y',[[.44,0],[.44,15.9]],14);for(const y of [1,3.9,7.3,11,14.4])band(f,'iron',[s*7.35,y,-8.3],'y',.48,.1,14)
    // Corrugated sheet closes the back, so that the lamps have something to light.
    for(const [y0,y1] of [[3.6,6.5],[7,10.2],[10.7,13.6]]){bar(f,'sheet',[s*3.85,(y0+y1)/2,-9.02],4.3,y1-y0,.03);for(const y of [y0,y1])bar(f,'deep',[s*3.85,y,-8.98],4.4,.1,.08)}
    for(let i=0;i<4;i++)pipe(f,'line',[s*5.6-.2+i*.13,.4,-8.9],[s*5.6-.2+i*.13,14.6,-8.9],.04+.012*(i%2),5)
    // Machine rooms at the foot.
    const k=f.at([s*5.1,0,-8.2]);panel(k,'sage',rect(1.5,2.3).map(([x,y])=>[x,y+1.25]),-.5,.5,.03,.03,.012);vent(k,[0,1.7,.5],1.05,.7,5,'deep',.05);bar(k,'iron',[0,.05,0],1.56,.1,1.1)
    bar(k,'amber',[-.45,1.05,.51],.06,.06,.03);bar(k,'green',[-.32,1.05,.51],.06,.06,.03)
    // Beams, rails and lamps of the walkways.
    DECK.forEach((y,i)=>{
      for(const z of [-5.46,-7])bar(f,'steel',[s*3.05,y-.2,z],6.1,.34,.06);for(const a of [.9,2.1,4.3,5.3])bar(f,'deep',[s*a,y-.13,-6.23],.05,.14,1.5)
      if(i===1){rail(f,[s*.55,y,-5.5],1.1);rail(f,[s*4.35,y,-5.5],3.4)}else rail(f,[s*3.05,y,-5.5],6)
      rail(f,[s*5,y,-7],1.9);bulkhead(f,[s*2.6,y-.35,-6.25],.9,ALONG)
    })
    // The barrel of the hip clamp, on a bracket of its own.
    sleeve(f.at([s*HIP,6,-6.3]),3.8);strut(f,'steel',[s*HIP,4.55,-7.6],[s*HIP,5.6,-5.2],.2,.2);strut(f,'steel',[s*HIP,5.6,-7.9],[s*2.75,5.6,-7.9],.2,.24)
    // Monorail over the arm.
    const m=f.at([s*5.25,14.7,-3]);for(const e of [-1,1])bar(m,'ochre',[0,e*.19,0],.26,.04,11);bar(m,'ochre',O,.03,.36,11);bar(m,'iron',[0,0,5.52],.34,.5,.06)
    for(const z of [1.05,4.34])bar(f,'steel',[s*5.75,15,z-3],1.25,.24,.22)
    hanging(f.at([s*5.25,14.5,s>0?1.7:.3]),s)
  }
  // Between the masts: the guide rails of the carriage that carries the hoses.
  for(const s of [-1,1])column(f,'deep',s*1.25,-7.55,0,15.2,.3,.36,.045)
  for(let y=1.1;y<15;y+=2.3)bar(f,'deep',[0,y,-7.62],2.3,.2,.12)
  const c=f.at([0,9.25,-6.75])
  c.hull('iron','z',[[-.55,0,0,2.5,1.7,.3],[.2,0,0,2.5,1.7,.3],[.42,0,0,2.1,1.3,.26]],.03);for(const s of [-1,1])c.plate('ochre','y',rect(.24,.7).map(([x,z])=>[x+s*1.32,z-.4]),-.95,.95,.02)
  for(const [x,y] of [[-.75,.35],[.75,.35],[-.75,-.35],[.75,-.35],[0,0]]){c.turn('bright',[x,y,.42],'z',[[.24,0],[.24,.08],[.15,.1],[.15,.24]],10);band(c,'brass',[x,y,.71],'z',.2,.1,8)}
  // The head beam, and the lamps on it that shine past the shoulders into the aisle.
  for(const y of [15.3,16.6])for(const z of [-8.6,-7.6])bar(f,'steel',[0,y,z],16.8,.28,.28)
  for(let i=0;i<10;i++){const x=-8.2+i*1.64,u=i%2;strut(f,'deep',[x,u?15.35:16.55,-7.6],[x+1.64,u?16.55:15.35,-7.6],.12,.08);bar(f,'steel',[x,15.95,-7.6],.12,1.1,.1);bar(f,'deep',[x,15.3,-8.1],.1,.12,.9)}
  for(const s of [-1,1])for(const k of [0,1]){const x=s*(2.95+k*.66);floodlight(f,[x,14.86,-7.1],[-s*.1,-.42,1],.25);bar(f,'steel',[x,15.12,-7.35],.07,.07,.5)}
  for(const x of [-8.2,8.2])f.turn('red',[x,16.86,-7.65],'y',[[.1,-.12],[.1,.04],[.05,.1]],8)
  // The number board stands on it, with two lamps over it.
  f.plate('deep','z',shape(4.4,3,.14).map(([x,y])=>[x,y+18.35]),-7.62,-7.5,.03);f.border('ochre',shape(4.4,3,.14).map(([x,y])=>[x,y+18.35]),-7.5,-7.45,.08,0)
  for(const s of [-1,1]){strut(f,'steel',[s*1.7,19.6,-7.66],[s*1.7,16.7,-8.6],.14,.14);gooseneck(f,[s*1.1,19.8,-7.5],1)}
  for(const [i,m] of ['sage','galv','signal'].entries())pipe(f,m,[-8.4,13.2+i*.32,-8.8],[8.4,13.2+i*.32,-8.8],.09-.015*i,7)
}
function floor(f){
  // The plate under the feet, 12 mm high, in eight sheets with slots for the locks.
  for(let i=0;i<4;i++)for(const s of [-1,1])bar(f,'tread',[s*2.34,.002,-2.35+i*1.85],4.6,.02,1.78)
  bar(f,'gap',[0,-.002,.42],9.36,.018,7.5)
  for(const s of [-1,1]){
    for(const x of [.85,4.35])bar(f,'bright',[s*x,.008,.42],.05,.02,7.3)
    for(const z of [-2.9,2.72]){bar(f,'gap',[s*2.6,.004,z],3.3,.022,.16);for(const k of [-1,1])bar(f,'bright',[s*2.6,.01,z+k*.11],3.3,.024,.04)}
    bar(f,'ochre',[s*4.76,.004,.42],.14,.02,7.6);for(let i=0;i<5;i++)nut(f.at([s*4.55,.012,-3+i*1.7],[-PI/2,0,0]),0,0,0,.035)
  }
  for(const z of [-3.42,4.26])bar(f,'ochre',[0,.004,z],9.66,.02,.14)
  // The covers of the cable duct behind it.
  for(let i=0;i<8;i++)bar(f,'galv',[-4.2+i*1.2,.02,-4.05],1.16,.04,.5)
}
function frame(f){
  for(const s of [-1,1])tower(f.at([s*7.4,0,0],O,[s,1,1]),s)
  left(f);right(f);back(f);floor(f)
  for(const s of [-1,1])stack(f,[s*6.35,DECK[0]+1.1,1.66])
}

// ---- moving pieces ----
// A gangway that is hinged at the origin and reaches out along +z, 2.75 m long. Its floor is at y = 0.
const SPAN=2.75
function bridge(f){
  const side=[[0,-.04],[SPAN,-.04],[SPAN,-.16],[SPAN*.55,-.24],[.1,-.5],[0,-.5]]
  for(const s of [-1,1]){
    f.plate('ochre','x',side,s*.5-.035,s*.5+.035,.012);band(f,'iron',[s*.5,-.2,0],'x',.14,.17,10)
    const r=f.at([s*.52,0,SPAN/2],ALONG);for(const y of [.55,1.08])bar(r,'ochre',[0,y,0],SPAN-.06,.045,.045);for(const x of [-1.28,-.43,.43,1.28])bar(r,'ochre',[x,.52,0],.05,1.1,.05);bar(r,'galv',[0,.07,0],SPAN,.13,.012)
  }
  bar(f,'grateX',[0,-.02,SPAN/2],.95,.036,SPAN-.04);for(let i=0;i<5;i++)bar(f,'deep',[0,-.1,.3+i*.58],.95,.12,.05)
  bar(f,'steel',[0,-.27,.06],.94,.4,.05);pipe(f,'bright',[-.62,-.2,0],[.62,-.2,0],.05,6)
  // The nose: a rubber bumper and a strip of warning paint.
  stripes(f,[0,-.09,SPAN+.012],1.06,.13);band(f,'rubber',[0,-.02,SPAN+.05],'x',.06,1,6)
  for(const s of [-1,1])bar(f,'amber',[s*.56,.14,SPAN-.04],.07,.07,.07)
}
// The arm of a clamp: a polished ram 4.2 m long that reaches along +z. Its pad ends at the origin.
const ARM=4.2,PIN=.4
function arm(f){
  f.turn('bright',O,'z',[[.17,-ARM],[.2,-ARM+.03],[.2,-.5]],12);for(const z of [-.78,-1])band(f,'ochre',[0,0,z],'z',.206,.13,12)
  f.plate('ochre','y',[[-.25,-.62],[.25,-.62],[.54,-.46],[.54,-.2],[.35,-.1],[-.35,-.1],[-.54,-.2],[-.54,-.46]],-.3,.3,.03)
  for(const s of [-1,1]){band(f,'bright',[s*PIN,0,-.28],'y',.12,.78,10);band(f,'iron',[s*PIN,0,-.28],'y',.07,.88,6)}
  // The palm, with grooves in the rubber, and the lock lamp.
  bar(f,'steel',[0,0,-.1],.7,.9,.06);for(const y of [-.32,-.107,.107,.32])bar(f,'rubber',[0,y,-.04],.62,.18,.08)
  bar(f,'red',[0,.335,-.34],.1,.08,.1);for(const x of [-.17,.17])pipe(f,'line',[x,.2,-1.3],[x,.32,-.5],.025,5)
}
// One finger of a clamp. It turns about y at the origin and closes towards -x.
function finger(f){
  const bone=[[-.13,-.1],[.1,-.14],[.62,.02],[1.12,.36],[1.24,.8],[1.12,1.24],[.92,1.24],[1.0,.82],[.9,.5],[.5,.24],[-.1,.12]]
  for(const k of [-1,1])f.plate('ochre','y',bone,k*.2-.055,k*.2+.055,.02);for(const [x,z] of [[.55,.13],[1.03,.52]])band(f,'iron',[x,0,z],'y',.07,.32,7)
  band(f,'iron',O,'y',.16,.66,10)
  const p=f.at([.93,0,1.02],[0,-PI/2-.06,0]);bar(p,'steel',O,.46,.62,.06);for(const y of [-.2,0,.2])f.at([.93,0,1.02],[0,-PI/2-.06,0]).plate('rubber','z',rect(.42,.17).map(([a,b])=>[a,b+y]),.03,.11,.02)
}
// The outer and the inner tube of a ram, one metre long along +z. Length and width come from the copy.
function barrel(f){f.turn('iron',O,'z',[[.8,0],[1,.02],[1,.1]],7);band(f,'deep',[0,0,.5],'z',.86,.8,10);band(f,'bright',[0,0,.94],'z',1,.1,10)}
function rod(f){f.turn('chrome',O,'z',[[.52,.05],[.52,1]],8);band(f,'iron',[0,0,.045],'z',.9,.09,7)}
// A lock that folds over a toe or a heel. It is hinged at the origin and leans to -z when it is shut.
function lock(f){
  for(const s of [-1,1]){f.plate('ochre','x',[[.2,-.02],[.16,.34],[-.12,.72],[-.44,.74],[-.44,.6],[-.2,.56],[-.04,.28],[-.1,-.02]],s*.3-.05,s*.3+.05,.014);band(f,'iron',[s*.42,.08,.05],'x',.13,.1,8)}
  bar(f,'iron',[0,.4,.05],.52,.26,.05,[-.42,0,0]);bar(f,'steel',[0,.68,-.2],.52,.06,.5);pipe(f,'bright',[-.5,.08,.05],[.5,.08,.05],.045,6)
  for(const x of [-.17,.17])bar(f,'rubber',[x,.61,-.3],.28,.08,.26);stripes(f,[0,.5,.115],.5,.14,[-.42,0,0])
}
// A work light on an elbowed arm. It swings about y at the origin.
function lampArm(f){
  band(f,'iron',O,'y',.09,.32,8);strut(f,'ochre',O,[0,.35,.85],.05,.06);band(f,'iron',[0,.35,.85],'x',.07,.1,8);strut(f,'ochre',[0,.35,.85],[0,.05,1.5],.045,.05)
  pipe(f,'line',[.04,.06,.05],[.04,.41,.85],.014,5);floodlight(f,[0,-.06,1.55],[0,-.8,1],.17)
}

// ---- the order in which a berth opens ----
// [what, which, start, seconds, start of shutting, seconds to shut]. Hoses first, floor locks last. A shin clamp
// opens its fingers, backs off, rolls them upright so that they pass between arm and leg, and runs back.
const COUNT={hose:5,hip:2,bridge:2,gate:2,grip:2,slip:2,roll:2,shin:2,lock:4,lamp:2}
const PLAN=[
  ...[.12,.46,.28,.62,.4].map((t,i)=>['hose',i,t,.1,1.3+i*.17,.1]),
  ['hip',0,.4,.95,1,1.3],['hip',1,.66,.95,1.2,1.3],
  ['bridge',0,.3,1.35,.35,1.6],['bridge',1,.72,1.35,0,1.6],
  ['gate',0,.55,1.3,.85,1.4],['gate',1,.95,1.3,.5,1.4],
  ...[0,.3].flatMap((t,i)=>[['grip',i,.62+t,.4,2+t,.45],['slip',i,.86+t,.5,1.5+t,.6],['roll',i,1.24+t,.52,1+t,.6],['shin',i,1.36+t,.84,.35+t,.95]]),
  ['lock',2,1.5,.5,0,.6],['lock',3,1.66,.5,.14,.6],['lock',0,1.86,.5,.3,.6],['lock',1,2.04,.5,.46,.6],
  ['lamp',0,.2,1.5,.9,1.4],['lamp',1,.5,1.5,1.1,1.4]
]
// What can be heard, and how heavy it is.
const SOUND={hip:['clamp',1],grip:['clamp',.7],shin:['clamp',1],bridge:['bridge',.9],gate:['bridge',.8],lock:['lock',.6],hose:['hose',.15]}

const E=new Euler(),Q=new Quaternion(),P=new Vector3(),S=new Vector3(),A=new Vector3(),B=new Vector3(),D=new Vector3(),FRONT=new Vector3(0,0,1),mix=(a,b,t)=>a+(b-a)*t
const pose=(m,x,y,z,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>m.compose(P.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz,'YXZ')),S.set(sx,sy,sz))
const between=(m,p,q,r,l)=>m.compose(p,Q.setFromUnitVectors(FRONT,D.copy(q).sub(p).normalize()),S.set(r,r,l))
const FOLD=`float left=w.x<0.?1.:-1.,bay=clamp(floor((-4.-w.z)/20.+.5),0.,2.),d=w.z+4.+20.*bay,s=d<0.?-1.:1.;
  at=vec3(abs(d),w.y,15.-abs(w.x));back=mat3(vec3(0.,0.,s),vec3(0.,1.,0.),vec3(left,0.,0.));`
// What hangs under the walkways, over the numbers, in the winch house and at the number board, and the lamp
// stack at the front, as light on the steel around them.
const NEAR=[...DECK.flatMap(y=>[[6.85,y-.45,-.3,26],[6.85,y-.45,-3.7,20],[2.6,y-.45,-6.25,34]]),[6.85,6.45,2.2,7],[6.9,TOP+1.4,-1.7,12],[1.1,20.5,-6.55,26],[4.2,14.6,-6.4,40],[6.35,DECK[0]+1.6,2,9,GREEN]]

export function berths(parent){
  const home=BERTHS.map(b=>place([b.at[0],0,b.at[1]],b.yaw)),steel=gear({near:NEAR,fold:FOLD}),open=gear({open:true,near:NEAR,fold:FOLD}),six=BERTHS.length
  const still={frame:put(parent,cast(frame),home,{material:steel}),grate:decal(put(parent,cast(gratings),home,{material:open,shadow:false}))}
  const rig=new Rig(),moving={},MANY={bridge:4,arm:4,finger:4,barrel:4,rod:4,lock:4,lamp:2}
  for(const [name,draw] of Object.entries({bridge,arm,finger,barrel,rod,lock,lamp:lampArm}))moving[name]=rig.add(name,cast(draw),six*MANY[name])
  const signs=paint(home);signs.build(parent).name='berth signs'
  const lines=hoses(parent,home,steel),bench=repair(parent,home[5],steel,rig)
  rig.build(parent,open).name='berth rig';for(const [name,m] of Object.entries(still))m.name='berth '+name
  bench.update(0)

  // One dock: k holds how far each joint has gone, 0 shut and 1 open.
  const docks=BERTHS.map((b,i)=>{
    const free=!BODY[i],k={},from={}
    for(const [n,c] of Object.entries(COUNT)){k[n]=Array(c).fill(free?1:0);from[n]=[...k[n]]}
    return {i,body:BODY[i]??EMPTY,free,k,from,open:free,time:9,busy:false,mood:free?'idle':'off',lamps:[-1,0,0,0],clock:i*1.7}
  })
  const m=new Matrix4(),w=new Matrix4(),set=(name,i,n)=>moving[name].place(i,w.multiplyMatrices(home[n],m))
  // Puts every moving part of dock d where its joints say.
  function lay({i,k,body}){
    const {size:[grab,shoe],slip=1.3,wide=.58,rest=.36,shin:[outer,middle,half],hip,back,shoulder,toe,heel}=body
    for(const [j,s] of [[0,1],[1,-1]]){
      // At the shoulder a drawbridge from the tower, pushed by two rams.
      const up=k.bridge[j]*1.47,c=Math.cos(up),t=Math.sin(up),x=s*(IN+.02),z=-.9
      pose(m,x,DECK[2],z,-up,-s*PI/2,0,1,1,(IN-shoulder-.22)/SPAN);set('bridge',i*4+j,i)
      for(const e of [0,1]){
        const n=i*4+j*2+e,at=z+(e*2-1)*.42,p=A.set(s*(IN+.16),DECK[2]-1.55,at),q=B.set(x-s*(1.15*c+.3*t),DECK[2]+1.15*t-.3*c,at)
        between(m,p,q,.075,1.45);set('barrel',n,i);between(m,q,p,.075,1.5);set('rod',n,i)
      }
      // At the hip a gate that swings back along the walkway.
      pose(m,s*2.28,DECK[1],-5.36,0,s*k.gate[j]*PI/2,0);m.multiply(w.makeTranslation(-s*.56,0,0)).scale(S.set(1,1,(5.36+back-.24)/SPAN));set('bridge',i*4+2+j,i)
      pose(m,s*HIP,6,mix(hip-.01,-3.75,k.hip[j]));set('arm',i*4+2+j,i)
      // At the shin an arm with two fingers. The front one has further to go when the leg stands ahead of the arm.
      const head=mix(outer+.01+slip*k.slip[j],5.3,k.shin[j]),roll=-s*k.roll[j]*PI/2
      pose(m,s*head,SHIN,BOOM,0,-s*PI/2,roll);set('arm',i*4+j,i)
      for(const e of [1,-1]){
        const want=half+e*s*(middle-BOOM),shut=Math.asin(Math.min(.98,(want-PIN)/grab/1.328))-.695
        pose(m,s*(head+.28),SHIN,BOOM,0,-s*PI/2,roll);m.multiply(w.makeTranslation(e*PIN,0,0));if(e<0)m.multiply(w.makeRotationZ(PI))
        m.multiply(w.makeRotationY(mix(mix(shut,e*s<0?wide:.58,k.grip[j]*(.3+.7*k.slip[j])),rest,Math.min(1,slip<1?k.shin[j]:k.roll[j]*4)))).scale(S.setScalar(grab));set('finger',i*4+j*2+(e+1)/2,i)
      }
      // On the floor, locks over the toes and behind the heels. Open, they lie in their slots.
      pose(m,s*toe[j],.015,toe[2]+.3*shoe,k.lock[j]*1.9,0,0,shoe);set('lock',i*4+j,i)
      pose(m,s*heel[j],.015,heel[2]-.46*shoe,k.lock[2+j]*1.9,PI,0,shoe);set('lock',i*4+2+j,i)
      pose(m,s*(IN+.05),12.05,1.52,0,s*mix(-1.85,-.35,k.lamp[j]),0);set('lamp',i*2+j,i)
    }
  }
  // The four circuits of a dock: work lamps, green, amber, red.
  function light(d,dt){
    d.clock+=dt
    const turning=d.busy?.5+.5*Math.sin(d.clock*11):0,{mood,free}=d
    const want=mood==='off'?[0,0,0,0]:mood==='you'?[1,d.busy?0:1,d.busy?turning**2*1.2:0,0]:mood==='foe'?[.45,0,.0,1]:[.62,free?0:.8,d.busy?turning**2:free?.35:0,free?.25:0]
    let moved=false
    d.lamps.forEach((v,j)=>{const n=v+(want[j]-v)*Math.min(1,dt*(j===2?20:4));if(Math.abs(n-v)>1e-4)moved=true;d.lamps[j]=n})
    if(!moved)return
    for(const n of Object.values(still))n.lamps(d.i,...d.lamps)
    for(const [n,c] of Object.entries(MANY))for(let j=0;j<c;j++)moving[n].lamps(d.i*c+j,...d.lamps)
  }
  // Where a part is in the world, for the sound of it.
  const spot=({i,body:b},name,j)=>{
    const s=j%2?-1:1,shin=[s*b.shin[0],SHIN,BOOM],p={hip:[s*HIP,6,b.hip],grip:shin,shin:[s*5.3,SHIN,BOOM],bridge:[s*IN,DECK[2],-.9],gate:[s*2.3,DECK[1],-5.4],lock:j<2?[s*b.toe[j],0,b.toe[2]]:[s*b.heel[j-2],0,b.heel[2]],hose:b.plugs[j]}[name]
    return A.set(...p).applyMatrix4(home[i]).toArray().map(n=>+n.toFixed(2))
  }
  for(const d of docks){lay(d);light(d,1)}
  return {
    // mood: 'off', 'idle', 'you' (this mech is being fitted: clamps and walkways away) or 'foe'
    set(i,mood){
      const d=docks[i];d.mood=mood
      const open=d.free||mood==='you'
      if(open===d.open)return
      d.open=open;d.time=0;d.busy=true
      for(const n of Object.keys(COUNT))d.from[n]=[...d.k[n]]
    },
    // Returns what happened: {type:'clamp'|'bridge'|'lock'|'hose', at:[x,y,z], mass, open}. It comes when a part
    // breaks loose (`end:false`) and when it hits its stop (`end:true`).
    update(dt){
      const events=[]
      for(const d of docks){
        light(d,dt)
        if(!d.busy)continue
        const before=d.time;d.time+=dt
        let last=0
        for(const [n,j,start,go,back,shut] of PLAN){
          const at=d.open?start:back,span=d.open?go:shut,a=d.from[n][j],goal=d.open?1:0
          last=Math.max(last,at+span)
          if(a===goal)continue
          const u=(d.time-at)/span
          d.k[n][j]=a+(goal-a)*(d.open?heave(u):press(u))
          const passed=when=>before<when&&d.time>=when,tell=end=>events.push({type:SOUND[n][0],mass:SOUND[n][1],at:spot(d,n,j),open:d.open,end})
          if(n==='hose'){if(passed(at)){d.open?lines.pull(d.i*5+j):lines.join(d.i*5+j);tell(true)}}
          else if(SOUND[n]){if(passed(at))tell(false);if(passed(at+span*(d.open?.8:.88)))tell(true)}
        }
        if(d.time>=last)d.busy=false
        lay(d)
      }
      lines.update(dt);bench.update(dt)
      return events
    },
    blocks:bench.blocks
  }
}

function hoses(parent,home,material){
  const v=new Vector3(),from=[[.75,9.6,-6],[-.75,9.6,-6],[.75,8.9,-6],[-.75,8.9,-6],[0,9.25,-6]],colour=[0x101113,0x101113,0x5a1a10,0x141a22,0x101113]
  const specs=BERTHS.flatMap((b,i)=>from.map((p,j)=>{
    const world=q=>v.set(...q).applyMatrix4(home[i]).toArray(),to=BODY[i]?.plugs[j],r=[.055,.055,.04,.04,.085][j],inv=home[i].clone().invert()
    const span=to?Math.hypot(...to.map((n,k)=>n-p[k])):3
    return {from:world(p),to:to&&world(to),r,color:colour[j],length:span*(1.1+.035*(j%3)),loose:[1.62,1.5,.98,.9,1.24][j],
      // A loose hose knocks against the rail of the walkway until it is reeled in far enough to hang behind it.
      keep(q,o,h){
        v.set(q[o],q[o+1],q[o+2]).applyMatrix4(inv);const back=v.y<8.05&&h.reel>h.loose+.25?-5.4:-6.2+r
        if(v.z<back){v.z=back;v.applyMatrix4(home[i]);q[o]=v.x;q[o+2]=v.z}
      }}
  }))
  const lines=new Hoses(parent,specs,material);lines.mesh.name='berth hoses'
  return lines
}

// ---- the sixth berth: an arm under repair ----
// The arm of a real mech, stripped to primer. Only the wanted parts are worked out.
function limb(f){
  const g=new Forge({mech:broadside,lite:'crowd',parts:f.kit.parts}),want=['pauldron.L','upperarm.L','forearm.L','hand.L'],open=g.part.bind(g),from=f.kit.parts.length
  g.part=name=>{const p=open(name),off=p.only('nothing');off.only=()=>off;return want.includes(name)?p:off}
  broadside.build(g)
  const turn=new Matrix4().makeRotationZ(.06).multiply(new Matrix4().makeTranslation(-3.35,-9.7,.1)),v=new Vector3()
  for(const p of f.kit.parts.slice(from)){p.unit='body';p.m.verts=p.m.verts.map(q=>v.fromArray(q).applyMatrix4(turn).toArray())}
}
const BARE={light:[0x6a5a48,.1,.62],armor:[0x5c2a1c,.08,.7],white:[0x8d8a7e,.05,.6],graphite:[0x34353b,.5,.5,0,0,CAST],mid:[0x55524f,.6,.5,0,0,CAST],frame:[0x3b3c42,.7,.45,0,0,CAST],dark:[0x1e2023,.5,.6,0,0,CAST],
  nickel:[0x8d9094,.95,.3,0,0,STEEL],bronze:[0x7d6242,.9,.4,0,0,STEEL],glow:[0x201c18,.1,.3],amber:[0x3a2a18,.1,.4],ivory:[0x9a978a,.05,.65],hot:[0x201c18,.1,.3],glass:[0x0c0e10,.1,.2]}
function repair(parent,home,material,rig){
  const things=put(parent,cast(bench,BARE),[home],{material});things.name='repair things'
  // The arm hangs from a chain hoist and turns a little, as heavy things on a chain do.
  const arm=rig.add('arm',cast(limb,BARE)),chain=rig.add('chain',cast(f=>{
    for(const z of [-.55,.55]){for(let i=0;i<22;i++)f.at([0,-.12-i*.2,z],[0,i%2*PI/2,0]).add('iron',flatShade(annularPrism(rect(.13,.25),rect(.06,.17),-.02,.02,0,1)));bar(f,'bright',[0,.02,z],.1,.16,.05)}
    f.pad('ochre',[0,.2,0],.3,.36,1.5,.05,.02);f.turn('iron',[0,.5,0],'y',[[.1,-.15],[.1,.1],[.05,.3]],8)
  })),m=new Matrix4(),w=new Matrix4()
  let clock=0
  const blocks=[[.2,.4,4.6,3.6],[-3.4,.6,3,2.4],[3.5,-2.6,2.2,2.2]].map(([x,z,a,b])=>{const v=new Vector3(x,0,z).applyMatrix4(home);return [v.x-b/2,v.z-a/2,v.x+b/2,v.z+a/2]})
  const update=dt=>{
    clock+=dt
    const twist=.55+.05*Math.sin(clock*.31),lean=.006*Math.sin(clock*.83)
    pose(m,.5,14.2,.2,0,twist,lean);chain.place(0,w.multiplyMatrices(home,m));chain.lamps(0,.6,0,0,0)
    pose(m,.5+lean*5,9.35,.2,0,twist,lean);arm.place(0,w.multiplyMatrices(home,m));arm.lamps(0,.6,0,0,0)
  }
  return {update,blocks}
}
// A sheet of canvas of w by l metres that has fallen over boxes [x,z,half width,half length,height].
function drape(boxes,[w,l],n){
  const at=(i,j)=>(i*n+j)*3,p=new Float32Array(n*n*3),o=new Float32Array(n*n*3),r=lcg(5),links=[],faces=[],high=Math.max(...boxes.map(b=>b[4]))
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const a=at(i,j);p.set([(i/(n-1)-.5)*w,high+.05+r()*.03,(j/(n-1)-.5)*l],a)
    for(const [u,v,k] of [[1,0,1],[0,1,1],[1,1,.35],[1,-1,.35],[2,0,.12],[0,2,.12]])if(i+u<n&&j+v<n&&j+v>=0)links.push([a,at(i+u,j+v),Math.hypot(u*w,v*l)/(n-1),k])
    if(i&&j){const q=i*n+j;faces.push([q-n-1,q-n,q],[q-n-1,q,q-1])}
  }
  o.set(p)
  for(let step=0;step<170;step++){
    for(let a=0;a<p.length;a++){const v=(p[a]-o[a])*.95;o[a]=p[a];p[a]+=v-(a%3===1?.0035:0)}
    for(let round=0;round<5;round++)for(const [a,b,rest,k] of links){
      const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2],d=Math.hypot(x,y,z),c=(d-rest)/d*.5*k
      p[a]+=x*c;p[a+1]+=y*c;p[a+2]+=z*c;p[b]-=x*c;p[b+1]-=y*c;p[b+2]-=z*c
    }
    for(let a=0;a<p.length;a+=3){
      p[a+1]=Math.max(.015,p[a+1])
      // Out of a box by the shortest way.
      for(const [x,z,u,v,h] of boxes){
        const dx=p[a]-x,dz=p[a+2]-z,sx=u-Math.abs(dx),sz=v-Math.abs(dz),up=h-p[a+1]
        if(Math.min(sx,sz,up)<=0)continue
        if(up<sx&&up<sz){p[a+1]=h;o[a]=p[a];o[a+2]=p[a+2]}else if(sx<sz)p[a]=x+Math.sign(dx)*u;else p[a+2]=z+Math.sign(dz)*v
      }
    }
  }
  return {verts:Array.from({length:n*n},(_,i)=>[...p.slice(i*3,i*3+3)]),faces}
}
function bench(f){
  // The travelling beam that the arm hangs from.
  for(const z of [-.12,.52]){bar(f,'ochre',[0,14.42,z],10.6,.36,.1)}for(const x of [-5.25,5.25])bar(f,'iron',[x,14.44,.2],.5,.3,1.3)
  f.pad('steel',[.5,14.62,.2],1.1,.5,.9,.06,.02);f.turn('sage',[.5,14.7,.2],'x',[[.2,.55],[.24,.6],[.24,1.1],[.14,1.16]],12)
  // An armour plate on trestles, half ground down, with the welding set beside it.
  const p=f.at([-3.4,0,.6],[0,.24,0])
  for(const x of [-.95,.95]){bar(p,'ochre',[x,.78,0],.1,.1,1.7);for(const z of [-.7,.7])for(const k of [-1,1])strut(p,'ochre',[x,.76,z],[x+k*.28,0,z*1.08],.06)}
  const lid=p.at([0,.92,0],[-PI/2,0,.05]),outline=[[-1.35,-.62],[-1.05,-.95],[.75,-.95],[1.35,-.4],[1.35,.55],[.95,.95],[-.6,.95],[-1.35,.35]]
  lid.plate('primer','z',outline,-.09,.07,.04);panel(lid,'armor',[[-1.1,-.5],[-.9,-.75],[.05,-.75],[.05,.72],[-.5,.72],[-1.1,.22]],.06,.13,.03,.03,.015);lid.add('bright',flatShade(prism([[.15,-.8],[.23,-.8],[.33,.8],[.25,.8]],.06,.095)))
  for(const [x,y] of [[-.95,-.55],[-.1,-.6],[-.95,.1],[-.1,.55],[1.1,-.3],[1.1,.45],[.8,.75]])nut(lid,x,y,.12,.05)
  const k=f.at([-5,0,1.5],[0,.9,0])
  k.pad('signal',[0,.62,0],.55,.72,.95,.05,.02);vent(k.at([0,.62,.48]),O,.42,.4,5,'iron',.03);bar(k,'green',[.16,.92,.49],.04,.04,.02);bar(k,'iron',[0,.2,0],.6,.08,1.3)
  for(const x of [-.3,.3])for(const z of [-.42,.42])k.disk('rubber',[x,.13,z],'x',.13,.07,.02,12);strut(k,'iron',[0,.9,-.5],[0,1.25,-.85],.04)
  for(const [x,m] of [[-.14,'blue'],[.14,'sage']])k.turn(m,[x,.24,-.66],'y',[[.12,0],[.12,1.15],[.05,1.32],[.05,1.4]],12)
  f.kit.lite='crowd'
  f.hose('line',[[-4.9,.75,1.9],[-4.6,.06,2.3],[-3.9,.04,2.35],[-3.6,.05,1.75],[-3.3,.5,1.5],[-3.1,1.04,1.05]],.022)
  f.hose('line',[[-4.8,.7,1.95],[-4.3,.05,2.6],[-3.2,.04,2.5],[-2.6,.05,1.8],[-2.6,.9,1.35]],.018)
  f.kit.lite=false
  // Under the canvas: what came off the machine before.
  const c=f.at([3.5,0,-2.6],[0,-.2,0])
  c.add('canvas',smoothShade(drape([[-.35,-.25,.62,.55,1.45],[.62,.25,.42,.5,.95],[-.35,.62,.8,.3,.6]],[3.5,3.2],25),70));for(const z of [-.45,.5])bar(c,'ochre',[0,.03,z],2.6,.06,.12)
}

// ---- signs ----
function paint(home){
  const s=new Signs([2048,1024]),ink='#b9b6a8',hot='#c98a26'
  const digits=BERTHS.map(({n})=>s.text(String(n),{ground:null,ink,px:330,pad:.12,weight:800}))
  const berth=BERTHS.map(({n})=>s.text(['BERTH '+n,n<6?'MAX 90 T':'UNDER REPAIR'],{ground:'#1f2529',edge:ink,px:58}))
  const level=DECK.map((y,i)=>s.text(`L${i+1}  ${y.toFixed(1)} M`,{ground:'#16191c',ink,px:40,pad:.3}))
  const load=s.text(['350 KG','4 PERSONS MAX'],{ground:hot,ink:'#15130f',px:44}),clear=s.text(['KEEP CLEAR','ARMS MOVE WITHOUT WARNING'],{ground:hot,ink:'#15130f',px:44}),gas=s.text(['HIGH PRESSURE','200 BAR'],{ground:'#7d2415',ink:'#d6d2c4',px:40})
  const volts=s.text(['6.6 KV','DANGER OF DEATH'],{ground:hot,ink:'#15130f',px:44}),fire=s.text('FIRE HOSE',{ground:'#7d2415',ink:'#d6d2c4',px:40}),pump=s.text(['HYDRAULICS','320 BAR'],{ground:'#23282c',ink,px:40}),lockout=s.text('LOCK',{ground:null,ink,px:70,pad:.2})
  const screens=[0,1,2,3].map(k=>s.cell('screen'+k,240,160,(c,w,h,r)=>{
    c.fillStyle='#04090c';c.fillRect(0,0,w,h);c.strokeStyle=c.fillStyle=['#6fc4d8','#d8a45c','#7fd89a','#6fc4d8'][k];c.lineWidth=2;c.font='600 15px "Barlow Condensed",Arial';c.fillText(['LOCKS','HYDRAULICS','COOLANT','LOAD'][k],10,20);c.fillRect(10,26,w-20,1)
    if(k%2===0)for(let i=0;i<8;i++){c.globalAlpha=.4;c.strokeRect(12+i*27,40,18,96);c.globalAlpha=1;const l=20+r()*70;c.fillRect(12+i*27,136-l,18,l)}
    else{for(let j=0;j<2;j++){c.beginPath();for(let x=0;x<w-24;x+=6){const y=70+j*44+Math.sin(x*.07+j)*12+(r()-.5)*9;x?c.lineTo(12+x,y):c.moveTo(12,y)}c.globalAlpha=j?.5:1;c.stroke()}c.globalAlpha=1}
  }))
  home.forEach((frame,i)=>{
    const at=(cell,p,h,o={})=>s.add(cell,p,h,{frame,...o})
    at(digits[i],[0,18.35,-7.49],2.7,{glow:.6})
    for(const e of [-1,1])at(digits[i],[e*6.85,5.38,1.575],1.6,{glow:.16})
    at(digits[i],[0,.016,3.55],1.05,{pitch:PI/2})
    for(const e of [-1,1])at(berth[i],[e*6.85,4.12,1.5],.5,{glow:.1})
    DECK.forEach((y,k)=>{for(const e of [-1,1])at(level[k],[e*6.72,y-.2,1.565],.22)})
    for(const e of [-1,1]){at(load,[e*6.13,DECK[2]+.55,.55],.3,{yaw:-e*PI/2});at(clear,[e*7.4,2.98,1.54],.36)}
    at(screens[i%4],[7.29,1.46,.985],.34,{yaw:.16,pitch:.12,glow:1.6});at(screens[(i+1)%4],[6.67,1.46,.985],.34,{yaw:-.16,pitch:.12,glow:1.6})
    at(gas,[-6.78,1.22,1.262],.2);at(volts,[6.27,1.35,-1.3],.24,{yaw:-PI/2});at(fire,[8.12,4.45,1.76],.13);at(pump,[-6.44,.45,-2.9],.2,{yaw:PI/2})
    for(const e of [-1,1])at(lockout,[e*2.6,.016,3.1],.24,{pitch:PI/2})
  })
  return s
}
