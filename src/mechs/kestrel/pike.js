// The heavy cannon, in the frame of the coupling: the locking plate is at the origin, +z is the line of fire,
// +y is up and the arm is on the +x side. Any mech can carry it. Format: src/arsenal/README.md
// A long recoil gun. The shot drives barrel and bolt back together by STROKE. The barrel runs out again and
// leaves the empty case hanging on the bolt in the open port, which throws it out. The next round drops out of the
// tower, and the bolt slams it home.
import {O, PI, shape} from '../../mech/forge.js'
import {slab} from '../../mech/plating.js'
import {annularPrism, ccw, smoothShade} from '../../../geometry-quality-kit/procedural-mesh.js'
import {pipe, umbilical} from '../../arsenal/gunsmith.js'
import {handle as grab, boltline, placard, hazard, cable, stencil} from './trim.js'

// The bore lies at x = AXIS. FACE is where the bolt meets the breech, RAM how far the recoil cylinders sit above and
// below the bore, and PITCH how far apart the rounds lie in the tower.
const AXIS=-.66,BORE=.125,FACE=.5,STROKE=.86,RAM=.36,YOKE=3.2,PITCH=.36,MUZZLE=5.5
// What moves when, in seconds since the shot. All of it is over before the next one.
const RUN=[.05,.16,.72],THROW=.58,DROP=[.82,1.06],SLAM=[1.3,1.42]
const box=(x0,x1,y0,y1,c)=>shape(x1-x0,y1-y0,c).map(([x,y])=>[x+(x0+x1)/2,y+(y0+y1)/2])
// The outboard side as a drawing: x runs to the muzzle, y up, z out.
const side=(f,x)=>f.face([-x,0,0],'x',-1)

// A convex plate across z with a round hole of radius r at the origin, from z0 to z1.
function pierced(f,mat,outline,r,z0,z1,b=.008){
  const p=ccw(outline),n=f.lite?f.level.round(r):28,corner=p.map(([x,y])=>Math.atan2(y,x)),turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
  const angles=[...corner,...Array.from({length:n},(_,i)=>turn(i*2*PI/n)).filter(a=>corner.every(c=>Math.abs(turn(a-c))>PI/n*.7))].sort((a,b)=>a-b)
  const edge=a=>{
    const [c,s]=[Math.cos(a),Math.sin(a)]
    return Math.min(...p.map(([x,y],i)=>{const [u,v]=p[(i+1)%p.length],d=c*(v-y)-s*(u-x);return d>1e-9?(x*(v-y)-y*(u-x))/d:1e9}))
  }
  const ring=q=>angles.map(a=>{const k=q(a);return [k*Math.cos(a),k*Math.sin(a)]})
  const m=smoothShade(annularPrism(ring(edge),ring(()=>r),z0,z1,f.lite?0:b,1),n<20?33:26)
  m.shading.edge=.075
  return f.add(mat,m,'baffle')
}
// A lifting lug for the crane, standing on y. The hole runs across.
function lug(f,p,k=1){
  const e=f.at(p,O,[k,k,k])
  e.plate('frame','x',[[-.1,-.02],[.1,-.02],[.06,.05],[-.06,.05]],-.04,.04,.008)
  e.hoop('frame',[0,.085,0],'x',.078,.043,.05,.008,20)
}

function shoe(g){
  // The claws close over its long edges. Behind it the neck is narrow, to leave them room.
  g.plate('frame','x',box(-.45,.45,-.34,.34,.09),-.2,-.009,.02)
  g.pad('dark',[-.32,0,0],.27,.38,.74,.07,.012)
  if(g.lite)return
  const p=g.face([-.009,0,0],'x')
  p.hoop('nickel',O,'z',.145,.1,.01,.003,28)
  for(const s of [-1,1])for(const y of [-.2,.2])p.hoop('bronze',[s*.31,y,0],'z',.058,.038,.01,.003,16)
}

// ---- what stays on the arm
const SHELL=box(-.29,.29,-.4,.34,.12)       // section of the housing behind the breech
function receiver(f){
  // Housing that the bolt runs back into. It is open in front, so that the bolt shows.
  f.hull('graphite','z',[-1.46,-.42].map(z=>[z,0,0,0,0,SHELL]),.018)
  // The breech: a floor, a wall on the side of the arm and two rails above. Open outboard, and at the top for the rounds.
  f.plate('dark','x',box(-.44,.6,-.4,.34,.02),.18,.29,.01)
  f.pad('dark',[-.05,-.305,.07],.48,.19,1.04,.03)
  for(const x of [-.235,.235])f.pad('graphite',[x,.265,.07],.11,.15,1.04,.025)
  if(!f.crowd)f.pad('gap',[.175,0,.07],.012,.44,.98,.01,.003)
  const o=side(f,.285)
  o.border('frame',box(-.45,.55,-.235,.225,.08),-.06,.05,.05,.014)
  // Worn lip that turns the empty case outwards.
  o.at([.05,-.2,.02],[-.62,0,0]).pad('steel/mid',[0,-.03,.02],.84,.2,.035,.03,.01)
  // Armour over the way of the bolt, with the slot of its handle.
  const s=o.at([0,0,.085])
  slab(s,'armor',[[-1.4,-.2],[-1.26,-.34],[-.53,-.34],[-.53,.27],[-1.2,.27],[-1.4,.12]],{t:.1,c:.034,back:.02,b:.01})
  if(!f.crowd)s.border('frame',box(-1.33,-.57,-.115,.015,.03),-.03,.014,.024,.005);s.pad('gap',[-.95,-.05,-.002],.72,.085,.016,.02,.003)
  if(!f.lite)for(const [x,y] of [[-1.24,-.25],[-.6,-.26],[-.6,.19],[-1.16,.19],[-.9,.19],[-.9,-.26]])s.bolt(x,y,0,.034)
  if(!f.lite)placard(s,[-1.08,.105,0],.17,.1)
  // Back plate, and the buffer that catches the bolt.
  f.hull('graphite','z',[[-1.6,0,-.03,.5,.64,.15],[-1.53,0,-.03,.6,.76,.15],[-1.47,0,-.03,.6,.76,.15]],.014)
  f.turn('dark',[0,-.03,0],'z',[[.15,-1.82],[.18,-1.8],[.18,-1.73],[.23,-1.71],[.23,-1.58]],f.crowd?8:28)
  if(!f.crowd)f.disk('nickel',[0,-.03,-1.825],'z',.075,.03,.006,6)
  const r=f.face([0,-.03,-1.6],'z',-1)
  if(!f.lite)for(const [x,y] of [[-.19,.2],[.19,.2],[-.19,-.2],[.19,-.2]])r.bolt(x,y,0,.036)
  // Trunnion block: it carries the gun, and the kick goes through it into the arm.
  f.hull('graphite','z',[[.58,0,-.03,.6,.82,.13],[1.0,0,-.03,.6,.82,.13]],.018)
  slab(side(f,.36),'mid',[[.6,-.36],[.86,-.36],[.98,-.22],[.98,.2],[.86,.32],[.6,.32]],{t:.07,c:.026,back:.02,b:.008})
  if(!f.lite)for(const y of [-.27,-.02,.23])side(f,.36).bolt(.68,y,0,.036)
  if(f.crowd)return
  // Cooler of the recoil oil, under it.
  f.pad('gap',[0,-.47,.36],.28,.12,.84,.02);f.pad('graphite',[0,-.545,.36],.44,.04,.94,.014,.008)
  for(const z of [-.1,.82])f.pad('graphite',[0,-.48,z],.44,.15,.06,.03,.008)
  const n=f.lite?5:13
  for(let i=0;i<n;i++)for(const k of [-1,1])f.at([k*.165,-.475,-.03+.78*(i+.5)/n],[0,k*.6,0]).pad('mid',O,.11,.112,f.lite?.03:.016,.006,.003)
}

// The tower over the breech: an open cage for the round that is next, and armour round the ones above it.
function tower(f){
  const z0=-.43,z1=.55,wall=.225
  for(const z of f.crowd?[.06]:[z0+.045,.06,z1-.045])for(const s of [-1,1])f.pad('steel/mid',[s*wall,.48,z],.07,.42,.09,.02,.01)
  if(!f.crowd)for(const s of [-1,1])f.pad('dark',[s*.2,.2,.06],.05,.12,.9,.012,.005)
  // Stop in front, that the noses of the rounds slide down on.
  f.pad('graphite',[0,.5,z1+.02],.44,.44,.07,.06,.012)
  f.pad('graphite',[0,.5,z0-.02],.44,.44,.06,.06,.012)
  const lid=[[-.27,.62],[-.27,.94],[-.17,1.05],[.17,1.05],[.27,.94],[.27,.62]]
  f.hull('armor','z',[[z0-.05,0,0,0,0,lid],[z1-.16,0,0,0,0,lid],[z1+.08,0,0,0,0,lid.map(([x,y])=>[x*.86,y>.7?y-.1:y])]],.02)
  if(!f.crowd)f.border('frame',box(-.285,.285,z0-.065,z1+.095,.03),-.66,-.6,.05,.008,'y')
  // Two webs lean the tower on the back of the housing: every shot jerks all these rounds with it.
  for(const s of [-1,1])f.plate('graphite','x',[[-1.38,.3],[-1.3,.44],[z0-.03,.92],[z0-.03,.72],[-.74,.5],[-.74,.3]],s*.17-.03,s*.17+.03,.012)
  // Between them the spring that presses the rounds down.
  f.link('dark',[0,.42,-1.16],[0,.8,z0-.03],.1,.02,20)
  if(f.lite)return
  const u=f.face([0,1.05,0],'y')
  grab(u,[0,-.1,0],.24);boltline(u,[-.12,-.36,0],[-.12,.32,0],3,.024);boltline(u,[.12,-.36,0],[.12,.32,0],3,.024)
  for(const s of [-1,1])for(const z of [-.2,.26])f.at([s*.275,.64,z],[0,s*PI/2,0]).pad('frame',O,.13,.07,.03,.012,.004)
  hazard(side(f,.274).at([.1,.72,0]),O,.5,.07)
}

function sight(f){
  const g=f.at([.02,.5,.74])
  g.hull('graphite','z',[[-.05,0,0,.26,.24,.04],[.34,0,0,.26,.24,.04],[.44,0,0,.3,.26,.045]],.012)
  if(f.crowd)return
  g.pad('gap',[0,0,.445],.23,.18,.02,.03,.004)
  g.disk('nickel',[.045,0,.452],'z',.078,.03,.006,24);g.disk('glass',[.045,0,.463],'z',.062,.02,.005,24);g.disk('glass',[-.075,.025,.457],'z',.032,.02,.004,14)
  g.pad('mid',[0,.145,.34],.34,.03,.5,.03,.008)
  for(const s of [-1,1])g.plate('mid','x',[[.36,-.1],[.36,.14],[.59,.14],[.46,-.1]],s*.155-.01,s*.155+.01,.004)
}

function cradle(f){
  // Bulkheads carry the two recoil cylinders, with a beam on the side of the arm.
  for(const [z,t,w,h] of [[1.05,.12,.62,1.0],[1.62,.09,.5,.96],[2.2,.14,.56,1.02]])f.pad('graphite',[0,0,z],w,h,t,.15,.018)
  f.pad('graphite',[.23,0,1.6],.12,.42,1.2,.03)
  for(const y of [-RAM,RAM]){
    f.disk('frame',[0,y,1.6],'z',.112,1.32,.01,26)
    if(f.crowd)continue
    f.disk('nickel',[0,y,2.3],'z',.125,.07,.012,6);f.disk('bronze',[0,y,2.345],'z',.09,.03,.006,18)
    if(!f.lite)for(const z of [1.2,1.36,1.5,1.76,1.9,2.05])f.disk('dark',[0,y,z],'z',.123,.035,.007,26)
  }
  pipe(f.at([0,0,2.2]),'bronze',[[.225,-.06],[.262,-.06],[.262,.12],[.225,.12]],28)
  if(f.crowd)return
  f.pad('graphite',[0,-.5,1.62],.2,.05,1.24,.015)
  // Oil lines: from the cooler to the lower cylinder, and one that keeps both at the same pressure.
  if(!f.lite)for(const x of [-.14,-.04]){f.hose('rubber',[[x,-.51,.78],[x,-.535,.9],[x*1.1,-.52,1.02],[x*.7,-.45,1.14],[x*.5,-.39,1.2]],.026);f.disk('nickel',[x,-.51,.82],'z',.04,.05,.006,6)}
  f.hose('nickel',[[-.1,RAM,1.97],[-.21,RAM-.01,1.97],[-.27,RAM-.06,1.97],[-.28,.2,1.97],[-.28,0,1.97],[-.28,-.2,1.97],[-.27,.06-RAM,1.97],[-.21,.01-RAM,1.97],[-.1,-RAM,1.97]],.022)
  for(const y of [-RAM,RAM]){f.disk('dark',[0,y,1.97],'z',.127,.09,.008,26);f.disk('nickel',[-.14,y,1.97],'x',.04,.06,.006,6)}
  // The number is the width of the bore.
  const s=side(f,.37)
  slab(s,'armor',[[1.06,-.19],[1.62,-.19],[1.76,-.07],[1.76,.21],[1.06,.21]],{t:.12,c:.034,back:.02,b:.01})
  if(!f.lite||f.level.speck<.1)stencil(s.at([1.37,.012,0]).text,O,.25,'250','dark')
  lug(f,[0,.5,2.2],1.25)
}

// The mount of the grip, and the grip itself: a bar for the fist between two arms, with a guard in front.
function handle(g,fit){
  const [x,y,z]=fit?fit.grip:[0,0,0],q=g.at([-.33,y,1.18])
  for(const s of [-1,1]){
    q.plate('graphite','x',[[-.36,.1],[.36,.1],[.36,.2],[.3,.3],[.3,.5],[.26,.54],[-.26,.54],[-.3,.5],[-.3,.3],[-.36,.2]].map(([u,v])=>[u,s*v]),-.035,.035,.012)
    const p=q.face([.035,0,0],'x')
    if(!fit){p.hoop('nickel',[0,s*.4,0],'z',.1,.066,.03,.006,24);p.disk('gap',[0,s*.4,0],'z',.07,.012,.003,20)}
    for(const u of [-.28,-.1,.1,.28])p.bolt(u,s*.15,0,.028)
  }
  if(!fit)return
  // The hole that lightens an arm lies halfway along it.
  const hole=[(x-.46)/2,-(1.18+z+.095)/2]
  for(const s of [-1,1]){
    // Drawn from above: x across, y towards the back.
    const a=g.face([0,y+s*.48,0],'y')
    pierced(a.at([...hole,0]),'graphite',[[-.36,-1.49],[x-.1,-z-.29],[x-.1,-z+.1],[-.36,-.87]].map(([u,v])=>[u-hole[0],v-hole[1]]),.13,-.05,.05,.014)
    a.plate('frame','z',[[x-.13,-z+.08],[x-.08,-z+.14],[x+.09,-z+.14],[x+.14,-z+.08],[x+.14,-z-.4],[x+.09,-z-.45],[x-.04,-z-.45],[x-.13,-z-.34]],s>0?-.055:-.07,s>0?.07:.055,.014)
    a.disk('nickel',[x,-z,s*.074],'z',.06,.03,.006,6)
    g.plate('graphite','z',[[-.3,.44],[-.3,.24],[-.24,.24],[hole[0]-.15,.44]].map(([u,v])=>[u,y+s*v]),1.15,1.21,.01)
  }
  // The firing line, along the back edge of the upper arm.
  const edge=u=>.87+(z-.97)*(u+.36)/(x+.26)+.06,top=y+.542
  if(!g.lite)cable(g,[[x-.11,top,z-.04],...[.75,.45,.15].map(t=>[x*t-.2*(1-t),top,edge(x*t-.2*(1-t))]),[-.31,top,.94]],.013)
  g.link('dark',[x,y-.475,z],[x,y+.475,z],.085)
  for(const s of [-1,1])g.disk('frame',[x,y+s*.39,z],'y',.11,.05,.01,24)
  g.link('frame',[x+.04,y-.475,z+.37],[x+.04,y+.475,z+.37],.045)
}

function body(g,fit){
  const f=g.at([AXIS,0,0])
  shoe(g);receiver(f);tower(f);sight(f);cradle(f);handle(g,fit)
  umbilical(g,fit,[AXIS+.18,-.42,-.68],{r:.075})
}

// ---- what the shot drives back
// The bolt with its extractor claws, and the handle that runs along the slot.
function bolt(g){
  const f=g.at([AXIS,0,0])
  f.disk('chrome',[0,0,FACE-.24],'z',.178,.4,.014,28)
  f.turn('steel/mid',[0,0,0],'z',[[.16,FACE-.5],[.2,FACE-.48],[.2,FACE-.36],[.178,FACE-.34]],28)
  if(f.crowd)return
  f.disk('dark',[0,0,FACE-.015],'z',.17,.03,.004,24);f.disk('nickel',[0,0,FACE+.002],'z',.045,.01,.003,14)
  for(const s of [-1,1])f.pad('nickel',[s*.17,0,FACE-.06],.05,.09,.2,.012,.006)
  f.link('steel/mid',[0,0,-.86],[0,0,FACE-.46],.085)
  f.link('steel/mid',[-.08,-.05,-.62],[-.44,-.05,-.62],.036);f.disk('nickel',[-.455,-.05,-.62],'x',.055,.09,.014,18)
}
// Breech, barrel and piston rods, as far as the yoke that ties them together.
function barrel(g){
  const f=g.at([AXIS,0,0])
  if(!f.crowd)pipe(f,'steel/mid',[[CASE+.012,FACE+.42],[CASE+.012,FACE+.03],[CASE+.03,FACE],[.225,FACE],[.232,FACE+.02],[.232,FACE+.16],[.212,FACE+.18],[.212,FACE+.42]],30)
  f.turn('dark',O,'z',[[.17,FACE+.4],[.212,FACE+.41],[.212,YOKE+.02],[.17,YOKE+.03]],30)
  for(const y of [-RAM,RAM]){f.link('chrome',[0,y,1.78],[0,y,YOKE-.02],.066,.005,22);if(!f.crowd)f.disk('nickel',[0,y,YOKE+.12],'z',.08,.08,.012,6)}
  f.plate('graphite','z',[[-.15,-.48],[.15,-.48],[.27,-.2],[.27,.2],[.15,.48],[-.15,.48],[-.27,.2],[-.27,-.2]],YOKE-.06,YOKE+.1,.022)
}
// From the yoke to the brake.
function front(g){
  const f=g.at([AXIS,0,0]),far=f.crowd
  f.turn('dark',O,'z',[[.2,YOKE],[.255,YOKE+.02],[.255,YOKE+.2],[.2,YOKE+.24],[.19,4.52]],30)
  // Thermal sleeve in three lengths, held by rings. Every second facet is slotted, to let hot air out.
  const R=.24,W=2*R*Math.tan(PI/8)+.006,bay=.36,from=YOKE+.2
  if(!far)for(let i=0;i<4;i++)f.disk('dark',[0,0,from+i*bay],'z',R+.028,.06,.012,8)
  for(let i=0;i<3;i++){
    const m=f.at([0,0,from+(i+.5)*bay]),at=k=>m.at(O,[0,0,k*PI/4]).face([R-.024,0,0],'x'),mat=i===1?'armor':'mid'
    if(!f.lite)for(let k=0;k<8;k++)k%2?at(k).border(mat,shape(bay-.03,W,.04),-.014,.024,.056,.005):at(k).pad(mat,O,bay-.03,W,.044,.01,.006)
    else{
      m.hull(mat,'z',[-1,1].map(s=>[s*(bay/2-.015),0,0,0,0,shape(2*R,2*R,R*(2-Math.SQRT2))]),0)
      if(!far)for(const k of [3,5])at(k).pad('gap',[0,0,.025],bay*.7,.07,.008,.01,0)
    }
  }
  // A mirror near the muzzle, in which the sight sees how far the hot barrel has bent.
  if(!far){f.pad('frame',[0,.225,4.6],.12,.1,.09,.02,.008);f.pad('glass',[0,.235,4.552],.08,.05,.01,.008,.002)}
  // Muzzle brake: two chambers between thick baffles. The gas leaves sideways and pulls the gun forward.
  pipe(f,'soot/dark',[[BORE,4.5],[.19,4.5],[.215,4.56],[.215,4.68],[.27,4.74],[.27,4.8],[BORE,4.8]],30)
  const [w,h,c]=[.68,.62,.17]
  for(const [z,t,k] of [[4.84,.11,.9],[5.11,.1,1],[5.41,.16,1]])pierced(f,'soot/dark',shape(w*k,h*k,c*k),BORE+(z>5.3?.012:.02),z-t/2,z+t/2,.016)
  for(const s of [-1,1]){
    f.plate('soot/dark','x',[[4.8,.2],[4.8,.27],[5.0,.31],[5.45,.31],[5.45,.2]].map(([z,y])=>[z,s*y]),-.19,.19,.014)
    if(!far)for(const z of [4.975,5.25])f.at([0,s*.316,z]).pad('steel/mid',O,.2,.02,.1,.02,.006,'y')
  }
  if(!far)pipe(f,'steel/mid',[[BORE,5.4],[BORE+.05,5.4],[BORE+.05,MUZZLE],[BORE+.012,MUZZLE],[BORE,MUZZLE-.02]],30)
  if(!far)pipe(f,'gap',[[BORE-.006,4.3],[BORE+.002,4.3],[BORE+.002,5.38],[BORE-.006,5.38]],24)
  f.disk('gap',[0,0,4.4],'z',BORE-.004,.04,.004,16)
}

// ---- ammunition. One round, base at the origin, along +z. The shell that flies has the same colours.
const CASE=.158,BRASS=.5
export function round(f,{fired=false}={}){
  const n=f.crowd?8:f.lite?14:30
  if(fired){pipe(f,'brass/bronze',[[.13,.02],[.172,0],[.172,.035],[.15,.05],[.15,.075],[CASE,.095],[CASE,BRASS],[CASE-.012,BRASS],[.13,.1]],n);f.disk('brass/bronze',[0,0,.02],'z',.15,.03,.004,n);f.disk('nickel',[0,0,.004],'z',.05,.012,.003,14);return}
  f.turn('brass/bore',O,'z',[[.02,.01],[.158,.01],[.172,0],[.172,.035],[.15,.05],[.15,.075],[CASE,.095],[CASE,BRASS],[.12,BRASS]],n)
  if(!f.crowd)f.disk('nickel',[0,0,.006],'z',.05,.02,.003,14)
  f.turn('dark',O,'z',[[.1,BRASS-.02],[.124,BRASS],[.124,BRASS+.12],[.098,BRASS+.24],[.05,BRASS+.32],[.012,BRASS+.35]],n)
  if(f.crowd)return
  f.disk('copper/bronze',[0,0,BRASS+.03],'z',.13,.03,.004,n);f.disk('amber',[0,0,BRASS+.1],'z',.1265,.035,.003,n)
}
const next=g=>round(g.at([AXIS,PITCH,FACE-STROKE]))
const stack=g=>round(g.at([AXIS,2*PITCH,FACE-STROKE]))

const off=.008      // the time in which a round that is in the chamber gives its place in the tower to the next one
export default {
  id:'pike',name:'Heavy cannon',family:'big',shots:null,kick:20,hp:150,
  finishes:{'steel/mid':[0x5d5e62,.74,.36],'cast/frame':[0x34353a,.52,.58],'soot/dark':[0x1a1a1c,.5,.66],'brass/bronze':[0x8d6a35,.9,.34],'brass/bore':[0x93703b,.9,.32],'copper/bronze':[0x8a4f33,.85,.36]},
  weapon:{kind:'shell',damage:90,cooldown:1.9,speed:150,range:130,heat:20,spread:.004,shove:.3,kick:.35},
  // `lift` is the barrel and `open` the bolt on their way back, `load` a round that drops and `ram` the bolt behind it.
  after:{
    lift:[[0,0],[RUN[0],1],[RUN[1],1],[RUN[2],0]],open:[[0,0],[RUN[0],1],[SLAM[0],1],[SLAM[1],0]],
    case:[[THROW,0],[THROW+.06,1],[SLAM[1],1],[SLAM[1]+off,0]],
    load:[[DROP[0],0],[DROP[1],1],[SLAM[1],1],[SLAM[1]+off,0]],ram:[[SLAM[0],0],[SLAM[1],1],[SLAM[1]+off,0]]
  },
  muzzle:[AXIS,0,MUZZLE],tip:'front',
  chambers:[[AXIS,0,FACE]],casing:{part:'bolt',draw:f=>round(f,{fired:true}),long:BRASS,wide:.172,way:[-1,.42,-.22]},
  joints:{
    bolt:{at:[AXIS,0,FACE],move:{z:{open:-STROKE}}},barrel:{at:[AXIS,0,0],move:{z:{lift:-STROKE}}},front:{parent:'barrel',at:[AXIS,0,YOKE]},
    next:{at:[AXIS,PITCH,0],move:{y:{load:-PITCH},z:{ram:STROKE}}},stack:{at:[AXIS,2*PITCH,0],move:{y:{load:-PITCH}}}
  },
  parts:{
    body:{draw:body,hit:[{box:[[AXIS,0,-.45],[.75,.95,2.4]]},{box:[[AXIS,.75,.06],[.55,.65,1.1]]},{box:[[AXIS,0,1.65],[.62,1.02,1.4]]}]},
    bolt:{joint:'bolt',draw:bolt},barrel:{joint:'barrel',draw:barrel},next:{joint:'next',draw:next},stack:{joint:'stack',draw:stack},
    front:{joint:'front',draw:front,hit:[{capsule:[[AXIS,0,2.5],[AXIS,0,5.2]],r:.27}]}
  }
}
