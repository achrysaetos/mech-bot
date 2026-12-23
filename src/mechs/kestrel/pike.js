// Kestrel's own rifle, in the frame of the coupling: the locking plate is at the origin, +z is the line
// of fire, +y is up and the arm is on the +x side. Any mech can carry it. Format: weapons contract.
// A long recoil gun: barrel, bolt and piston rods slide back together through the cradle.
import {Matrix4, Quaternion} from 'three'
import {O, V, PI, shape} from '../../mech/forge.js'
import {slab} from '../../mech/plating.js'
import {annularPrism, ccw, loft, smoothShade} from '../../../geometry-quality-kit/procedural-mesh.js'
import {handle as grab, hinge, latch, boltline, placard, hazard, cable, stencil} from './trim.js'

// The bore lies at x = AXIS. RAM is how far the recoil cylinders sit above and below it, STROKE how far
// the barrel slides back.
const AXIS=-.62,BORE=.0775,RAM=.285,STROKE=.45,YOKE=2.83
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
// A turned tube that is open at both ends. The profile runs up the outside, and the bore has radius r.
function tube(f,mat,profile,r,n=28){
  if(f.lite)n=f.level.round(profile[0][0])
  const [lo,hi]=[profile[0][1],profile.at(-1)[1]],round=[...profile,[r+.006,hi],[r,hi-.006],[r,lo]]
  const m=smoothShade(loft(Array.from({length:n},(_,i)=>round.map(([q,z])=>[q*Math.cos(i*2*PI/n),q*Math.sin(i*2*PI/n),z])),{closeU:true,closeV:true}),n<12?20:32)
  m.shading.edge=.075
  return f.add(mat,m,'tube')
}
// A lifting lug for the crane, standing on y. The hole runs across.
function lug(f,p){
  const e=f.at(p)
  e.plate('frame','x',[[-.1,-.02],[.1,-.02],[.06,.05],[-.06,.05]],-.04,.04,.008)
  e.hoop('frame',[0,.085,0],'x',.078,.043,.05,.008,20)
}

function shoe(g){
  // The claws close over its long edges. Behind it the neck is narrow, to leave them room.
  g.plate('frame','x',box(-.45,.45,-.34,.34,.09),-.2,-.009,.02)
  g.pad('dark',[-.32,0,0],.27,.38,.74,.07,.012)
  g.plate('graphite','x',box(-.5,.5,-.27,.27,.08),-.46,-.415,.01)
  if(g.lite)return
  const p=g.face([-.009,0,0],'x')
  p.hoop('nickel',O,'z',.145,.1,.01,.003,28)
  for(const s of [-1,1])for(const y of [-.2,.2])p.hoop('bronze',[s*.31,y,0],'z',.058,.038,.01,.003,16)
  const q=g.face([-.415,0,0],'x')
  for(const s of [-1,1])boltline(q,[s*.45,-.2,0],[s*.45,.2,0],3,.024)
}

function receiver(f){
  // The frame. Between its two solid ends the bolt shows through the ejection port.
  for(const [a,b] of [[-1.22,-.27],[.36,.78]])f.hull('dark','z',[[a,-.03,0,.44,.62,.1],[b,-.03,0,.44,.62,.1]],.012)
  for(const y of [-.25,.25])f.pad('dark',[-.03,y,.04],.43,.11,.68,.03)
  f.pad('gap',[.17,0,.04],.05,.42,.71,.01);f.pad('gap',[-.04,-.196,.04],.4,.69,.03,.01,.004,'y')
  if(!f.lite)for(let i=0;i<6;i++)f.pad('dark',[-.05,-.19,-.21+i*.105],.37,.036,.03,.008,.004)
  const o=side(f,.25)
  o.border('graphite',box(-.31,.4,-.205,.218,.07),-.03,.078,.045,.012)
  // Side armour: a long plate over the way of the bolt, and a short one on the trunnion.
  const s=o.at([0,0,.085])
  slab(s,'armor',[[-1.17,-.13],[-1.08,-.205],[-.35,-.205],[-.35,.262],[-.92,.262],[-1.17,.09]],{t:.085,c:.026,back:.02,b:.008})
  slab(s.at([0,0,-.012]),'mid',[[.44,-.205],[.62,-.205],[.74,-.1],[.74,.262],[.44,.262]],{t:.073,c:.02,back:.02,b:.008})
  // The slot of the cocking handle.
  s.border('frame',box(-.94,-.37,-.135,-.025,.03),-.02,.012,.022,.004);s.pad('gap',[-.655,-.08,-.002],.54,.07,.014,.02,.003)
  for(const [x,y] of [[-1.06,-.145],[-.41,.205],[-.9,.205],[-.65,.205]])s.bolt(x,y,0,.018)
  if(!f.lite)for(const y of [-.1,.03,.16])s.bolt(.51,y,-.012,.028)
  placard(s,[.65,.08,-.012],.13,.1)
  // Belly armour, cut up at the tail, and under it the cooler of the recoil oil.
  const belly=k=>[[-.32,-.235],[-.32,-.263-.012*k],[-.2,-.29-.082*k],[.1,-.29-.082*k],[.18,-.25-.05*k],[.18,-.235]]
  f.hull('graphite','z',[[-1.17,0],[-.8,1],[.735,1]].map(([z,k])=>[z,0,0,0,0,belly(k)]),.008)
  f.pad('gap',[-.05,-.42,.3],.22,.12,.7,.02);f.pad('graphite',[-.05,-.487,.3],.392,.035,.81,.012,.008)
  for(const z of [-.09,.69])f.pad('graphite',[-.05,-.427,z],.38,.135,.05,.03,.008)
  const n=f.lite?5:12
  for(let i=0;i<n;i++)for(const k of [-1,1])f.at([-.05+k*.145,-.422,-.03+.66*(i+.5)/n],[0,k*.6,0]).pad('mid',O,.1,.108,f.lite?.03:.014,.006,.003)
  // Top cover: hinged in front, latched behind.
  const roof=[[-.335,.286],[-.335,.312],[-.215,.402],[.14,.402],[.2,.345],[.2,.286]]
  f.hull('armor','z',[-.62,.4].map(z=>[z,0,0,0,0,roof]),.014)
  f.hull('graphite','z',[.43,.75].map(z=>[z,0,0,0,0,roof]),.012)
  const u=f.face([0,.402,0],'y')
  for(const x of [-.13,.06])if(!f.lite){hinge(u,[x,-.415,0],.15);latch(u,[x,.56,0],.7)}
  grab(u,[-.035,.26,0],.3);boltline(u,[-.18,-.3,0],[-.18,.4,0],3,.015);boltline(u,[.11,-.3,0],[.11,.4,0],3,.015)
  // Back plate and the buffer that stops the bolt.
  f.hull('graphite','z',[[-1.32,-.03,0,.52,.58,.15],[-1.25,-.03,0,.58,.64,.15],[-1.2,-.03,0,.58,.64,.15]],.012)
  f.turn('dark',[-.03,-.02,0],'z',[[.13,-1.49],[.155,-1.47],[.155,-1.42],[.2,-1.4],[.2,-1.3]],28)
  f.disk('nickel',[-.03,-.02,-1.495],'z',.062,.03,.006,6)
  const r=f.face([-.03,0,-1.32],'z',-1)
  for(const [x,y] of [[-.21,.1],[.21,.1],[-.21,-.12],[.21,-.12],[-.1,.235],[.1,.235],[-.1,-.245],[.1,-.245]])r.bolt(x,y,0,.02)
  lug(f,[-.2,.31,-1.26])
}

function sight(f){
  const g=f.at([-.05,.48,.52])
  g.hull('graphite','z',[[0,0,0,.24,.17,.04],[.3,0,0,.24,.17,.04],[.38,0,0,.27,.19,.045]],.01)
  g.pad('dark',[0,-.09,.2],.2,.06,.3,.02)
  g.pad('gap',[0,0,.385],.21,.13,.02,.03,.004)
  g.disk('nickel',[.035,0,.392],'z',.062,.03,.006,24);g.disk('glass',[.035,0,.402],'z',.05,.02,.005,24);g.disk('glass',[-.065,.02,.395],'z',.026,.02,.004,14)
  g.pad('mid',[0,.105,.3],.3,.022,.42,.03,.006)
  for(const s of [-1,1])g.plate('mid','x',[[.33,-.07],[.33,.1],[.5,.1],[.4,-.07]],s*.139-.008,s*.139+.008,.004)
  // Its line goes into the trunnion.
  f.disk('nickel',[-.1,.48,.505],'z',.028,.04,.005,6);f.hose('rubber',[[-.1,.48,.51],[-.11,.478,.45],[-.17,.455,.43],[-.23,.41,.47],[-.25,.36,.54]],.016)
}

function cradle(f){
  // Three bulkheads carry the two recoil cylinders, with a beam on the arm's side.
  for(const [z,t,w,h] of [[.8,.11,.56,.86],[1.55,.08,.36,.78],[2.13,.12,.44,.82]])f.pad('graphite',[0,0,z],w,h,t,.13,.014)
  f.pad('graphite',[.2,0,1.47],.1,.34,1.3,.03)
  for(const y of [-RAM,RAM]){
    f.disk('frame',[0,y,1.5],'z',.088,1.42,.008,24)
    f.disk('nickel',[0,y,2.24],'z',.1,.07,.01,6);f.disk('bronze',[0,y,2.285],'z',.07,.03,.006,18)
    if(!f.lite)for(const z of [.9,1.05,1.42,1.7,1.98])f.disk('dark',[0,y,z],'z',.098,.03,.006,24)
  }
  f.hoop('bronze',[0,0,2.2],'z',.195,.16,.05,.01,28)
  f.pad('graphite',[0,-.402,1.47],.16,.04,1.3,.015)
  // Oil lines: from the cooler to the lower cylinder, and one that keeps both at the same pressure.
  if(!f.lite)for(const x of [-.14,-.04]){f.hose('rubber',[[x,-.43,.69],[x,-.435,.78],[x*1.1,-.43,.9],[x*.7,-.36,1.0],[x*.5,-.31,1.05]],.022);f.disk('nickel',[x,-.43,.735],'z',.032,.05,.006,6)}
  f.hose('nickel',[[-.08,RAM,1.84],[-.16,.283,1.84],[-.2,.25,1.84],[-.208,.19,1.84],[-.208,0,1.84],[-.208,-.19,1.84],[-.2,-.25,1.84],[-.16,-.283,1.84],[-.08,-RAM,1.84]],.017)
  for(const y of [-RAM,RAM]){f.disk('dark',[0,y,1.84],'z',.1,.08,.008,24);f.disk('nickel',[-.112,y,1.84],'x',.03,.05,.005,6)}
  const s=side(f,.275)
  slab(s,'mid',[[.835,-.14],[1.57,-.14],[1.65,-.06],[1.65,.16],[.835,.16]],{t:.08,c:.022,back:.02,b:.008})
  if(!f.lite||f.level.speck<.1)stencil(s,[1.13,.01,0],.17,'155')
  if(!f.lite)hazard(s.at([1.56,.03,0],[0,0,PI/2]),O,.2,.055)
  lug(f,[0,.4,2.13])
}

// The armoured chute climbs from the elbow over the edge of the receiver, thin side up, so that the
// rounds lie along the gun.
function feeder(f,fit){
  const hood=(k,h)=>[[-.335,.286],[-.335,.312],[-.12-.03*k,h],[.17,h],[.24,h-.055],[.24,.286]]
  f.hull('graphite','z',[[-1.26,1,.4],[-1.12,0,.475],[-.66,0,.475]].map(([z,k,h])=>[z,0,0,0,0,hood(k,h)]),.014)
  const end=[.24,.385,-.96],from=fit?fit.feed.map((n,i)=>i?n:n-AXIS):[.33,-.2,-1]
  const [a,b]=fit?[[from[0]-.26,from[1]-.02,from[2]],[.62,.47,-.96]]:[[.33,.12,-1],[.46,.42,-.96]]
  const bow=t=>[0,1,2].map(i=>(1-t)**3*from[i]+3*t*(1-t)**2*a[i]+3*t*t*(1-t)*b[i]+t**3*end[i])
  // Even steps along the curve.
  const steps=Array.from({length:81},(_,i)=>V(bow(i/80))),run=[0]
  for(let i=1;i<81;i++)run.push(run[i-1]+steps[i].distanceTo(steps[i-1]))
  const length=run[80],at=d=>{
    const k=Math.max(1,run.findIndex(r=>r>=d-1e-9)),t=Math.min(1,(k-1+(d-run[k-1])/(run[k]-run[k-1]))/80)
    // Each link keeps its long side along the gun, so that the chute shears and never twists.
    const [x,y]=V(bow(Math.min(1,t+.02))).sub(V(bow(Math.max(0,t-.02)))).toArray()
    return f.at(bow(t),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(V([0,0,1]),V([y,-x,0]).normalize(),V([x,y,0]).normalize())))
  }
  const n=Math.round(length/(f.lite?.1:.072)),pitch=length/n
  for(let i=0;i<n;i++){
    const l=at((i+.5)*pitch)
    if(f.lite){l.pad('graphite',O,.34,.14,pitch*1.3,.035,0);continue}
    l.pad('graphite',O,.355,.15,pitch*.52,.035,.007);l.pad('frame',O,.31,.115,pitch*1.25,.03,.006)
  }
  at(length).pad('frame',[0,0,-.012],.44,.215,.05,.04,.01)
  if(fit){const e=at(0);e.disk('frame',[0,0,.03],'z',.2,.05,.01,24);e.pad('graphite',[0,0,.07],.4,.2,.07,.05,.01)}
  else at(0).pad('frame',O,.38,.17,.05,.04,.008)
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
  shoe(g);receiver(f);sight(f);cradle(f);feeder(f,fit);handle(g,fit)
}

// Everything that recoils.
// The bolt and the part of the barrel that runs in the housing.
function barrel(g){
  const f=g.at([AXIS,0,0])
  // The bolt in the port, with its extractor and the cocking handle.
  f.disk('nickel',[0,0,0],'z',.118,.5,.012,24)
  f.pad('frame',[-.112,.04,.05],.03,.05,.3,.01,.004)
  f.disk('dark',[0,0,-.16],'z',.126,.04,.006,24)
  f.link('frame',[-.08,-.08,-.42],[-.08,-.03,-.1],.03);f.link('nickel',[-.08,-.08,-.42],[-.385,-.08,-.42],.026);f.disk('dark',[-.375,-.08,-.42],'x',.036,.05,.008,14)
  f.disk('frame',[0,0,.42],'z',.162,.44,.012,28);f.disk('nickel',[0,0,.27],'z',.168,.05,.01,28);f.disk('nickel',[0,0,.5],'z',.168,.05,.01,28)
  f.turn('dark',O,'z',[[.12,.3],[.155,.34],[.155,2.94],[.12,2.95]],28)
  // Piston rods and the yoke that ties them to the barrel.
  for(const y of [-RAM,RAM]){f.link('chrome',[0,y,1.5],[0,y,2.81],.05,.004,20);f.disk('nickel',[0,y,2.92],'z',.06,.06,.01,6)}
  f.plate('graphite','z',[[-.11,-.37],[.11,-.37],[.2,-.14],[.2,.14],[.11,.37],[-.11,.37],[-.2,.14],[-.2,-.14]],2.77,2.89,.016)
}
// From the yoke to the brake. Its last stretch is a tube.
function front(g){
  const f=g.at([AXIS,0,0])
  f.turn('dark',O,'z',[[.1,2.8],[.135,2.82],[.135,3.03],[.128,3.9],[.127,4.1]],28)
  tube(f,'dark',[[.127,4.05],[.121,4.6],[.121,4.88]],BORE)
  if(!f.lite)tube(f,'gap',[[BORE+.004,4.06],[BORE+.004,4.85]],BORE-.004,24)
  // Thermal sleeve in three lengths, held by rings. Every second facet is slotted, to let hot air out.
  const R=.168,W=2*R*Math.tan(PI/8)+.004,bay=.42
  for(let i=0;i<4;i++)f.disk('dark',[0,0,2.97+i*bay],'z',R+.024,.05,.01,8)
  for(let i=0;i<3;i++){
    const m=f.at([0,0,2.97+(i+.5)*bay]),at=k=>m.at(O,[0,0,k*PI/4]).face([R-.02,0,0],'x')
    if(!f.lite)for(let k=0;k<8;k++)k%2?at(k).border('mid',shape(bay-.03,W,.04),-.012,.02,.045,.004):at(k).pad('mid',O,bay-.03,W,.036,.01,.005)
    else{
      m.hull('mid','z',[-1,1].map(s=>[s*(bay/2-.015),0,0,0,0,shape(2*R,2*R,R*(2-Math.SQRT2))]),0)
      if(f.level.speck<.1)for(const k of [1,3,5,7])at(k).pad('gap',[0,0,.02],bay*.72,.045,.008,.01,0)
    }
  }
  // A mirror near the muzzle, in which the sight sees how far the hot barrel has bent.
  f.disk('frame',[0,0,4.44],'z',.146,.09,.01,24)
  f.pad('frame',[0,.165,4.44],.1,.07,.08,.018,.006);f.pad('glass',[0,.172,4.398],.06,.035,.01,.008,.002)
  // Muzzle brake: gas leaves sideways between the baffles.
  tube(f,'dark',[[.123,4.62],[.15,4.66],[.15,4.74],[.2,4.8],[.2,4.86]],.115)
  for(const [z,t] of [[5.0,.07],[5.175,.07],[5.35,.1]])pierced(f,'dark',shape(.42,.38,.11),z>5.3?.092:.1,z-t/2,z+t/2)
  for(const s of [-1,1])f.pad('dark',[0,s*.142,5.08],.3,.08,.5,.03,.01)
}

export default {
  id:'pike',name:'Survey pike',good:'Hits what you point it at, at any range.',cost:'Slow between shots.',family:'big',shots:null,kick:12,hp:150,
  weapon:{kind:'shell',damage:43,cooldown:.85,speed:150,range:130,heat:9,spread:.004,shove:.13,kick:.35},
  muzzle:[AXIS,0,5.5],tip:'front',
  joints:{barrel:{at:[AXIS,0,0],move:{z:{recoil:-STROKE}}},front:{parent:'barrel',at:[AXIS,0,YOKE]}},
  parts:{
    body:{draw:body,hit:[{box:[[AXIS,0,-.35],[.75,.95,2.3]]},{box:[[AXIS,0,1.5],[.56,.86,1.4]]}]},
    barrel:{joint:'barrel',draw:barrel},
    front:{joint:'front',draw:front,hit:[{capsule:[[AXIS,0,2.4],[AXIS,0,5.2]],r:.2}]}
  }
}
