// The napalm launcher: a mortar for fuel drums. The drum in the barrel leaves on a push of cold gas, the next one waits
// in the silo behind it. Between two shots a small crane lifts it out, swings it over the mouth and lets it drop in.
// Everything that tilts is drawn along the bore: z goes out of the mouth, y points back, x away from the head.
import {Vector3, MathUtils} from 'three'
import {PI, O, shape, smith, stencil, chevrons, stud, ringOf, bolts, pipe, plaque, far, fine} from '../../arsenal/gunsmith.js'
import {fire} from '../../combat/fire.js'

const {sin,cos,hypot,atan2}=Math,{lerp}=MathUtils
const LEAN=.92,PIN=[0,.95,0]
// Half the way between the two axes, the drum, and the places along the bore.
const GAP=.53,DRUM={r:.42,l:.8},BORE=.445,LIP=1.2,SEAT=1.1,BASE=-.5
const POST={x:.69,from:.28,to:1.1},ARM=hypot(POST.x,GAP),SWING=2*atan2(GAP,POST.x),RISE=1.02
const incline=f=>f.at(PIN,[-LEAN,0,0]),barrel=f=>incline(f).at([0,-GAP,0]),silo=f=>incline(f).at([0,GAP,0])
const along=(x,y,z)=>new Vector3(x,y,z).applyAxisAngle(new Vector3(1,0,0),-LEAN)
const at=(x,y,z)=>along(x,y,z).add(new Vector3(...PIN)).toArray()
// Slides along the bore by what one signal says.
const slide=(signal,far,v=along(0,0,1))=>({x:{[signal]:v.x*far},y:{[signal]:v.y*far},z:{[signal]:v.z*far}})

// The crane over one reload, from 0 when the shot leaves to 1 when the next one can go.
const track=(...keys)=>t=>{
  const i=keys.findIndex(([when])=>when>t)
  if(i<1)return keys.at(i)[1]
  const [a,from]=keys[i-1],[b,to,ease]=keys[i],u=(t-a)/(b-a)
  return lerp(from,to,ease==='fall'?u*u:u*u*(3-2*u))
}
const DROP=.56,DEEP=.76
const lift=track([.07,0],[.22,1],[.38,1],[.47,.34],[.51,.34],[DROP,0,'fall'],[.61,0],[.69,.4],[.8,.4],[.88,0]),swing=track([.22,0],[.37,1],[.69,1],[.81,0]),feed=track([.7,1],[.87,0])
const clock=level=>1-level('load')

export default smith({id:'napalm',name:'Napalm launcher',text:'Lobs a drum of burning fuel. The pool closes a path for eight seconds.',good:'campers, narrow lanes',cost:'leap jets, open ground',
  mass:4,hp:120,kick:12,
  weapon:{kind:'shell',round:'napalm',damage:14,cooldown:10,speed:60,drop:45,range:140,splash:3,heat:20,lob:true,radius:.3,spread:.01,spills:{count:18,speed:7,fuel:.5,floor:[8,8]}}},{
  slot:'shoulders',rules:fire,seats:{stiletto:{at:[1.3,9.58,-1.28]},longreach:{at:[1.5,10.3,-1.5]}},
  finishes:{'tank/armor':[0x5e150c,.14,.5],'light/armor':[0x6f6a5c,.14,.55],'lip/frame':[0x4b343a,.8,.4],'neck/frame':[0x2f3b50,.8,.4]},
  handling:{ram:{at:DROP,kick:.03,from:[1.5,10,-1],thump:.05}},
  muzzle:at(0,-GAP,LIP),dir:along(0,0,1).toArray(),tip:'barrel',
  joints:{
    tilt:{at:PIN,aim:{lobs:true,pitch:[-1.1,1],yaw:[-.3,.3],rate:2.4}},
    barrel:{parent:'tilt',at:at(0,-GAP,0),move:slide('recoil',-.26)},
    // The drum in the barrel. Once it is shot it hides at the bottom of the silo, until the crane has brought the next one.
    round:{parent:'barrel',at:at(0,-GAP,SEAT),move:slide('gone',1,along(0,2*GAP,-DEEP))},
    next:{parent:'tilt',at:at(POST.x,0,SEAT),move:slide('high',1),spin:{axis:along(0,0,1).toArray(),by:{round:SWING}}},
    stage:{parent:'tilt',at:at(POST.x,0,SEAT),move:slide('lift',RISE/2)},
    crane:{parent:'tilt',at:at(POST.x,0,SEAT),move:slide('lift',RISE),spin:{axis:along(0,0,1).toArray(),by:{swing:SWING}}}
  },
  signals:{
    gone:level=>+(clock(level)<DROP),lift:level=>lift(clock(level)),swing:level=>swing(clock(level)),
    round:level=>clock(level)<DROP?swing(clock(level)):0,
    high:level=>{const t=clock(level);return t<DROP?RISE*lift(t):-DEEP*feed(t)}
  },
  parts:{
    body:{draw:yoke,hit:[{box:[[0,.42,0],[1.5,.85,1.2]]}]},
    cradle:{joint:'tilt',draw:cradle,hit:[{capsule:[at(0,GAP,BASE+.4),at(0,GAP,.7)],r:.5}]},
    barrel:{joint:'barrel',draw:mortar,hit:[{capsule:[at(0,-GAP,BASE+.4),at(0,-GAP,LIP-.35)],r:.54}]},
    round:{joint:'round',draw:f=>drum(barrel(f).at([0,0,SEAT]))},
    next:{joint:'next',draw:f=>drum(silo(f).at([0,0,SEAT]))},
    stage:{joint:'stage',draw:f=>pipe(incline(f).at([POST.x,0,0]),'steel/mid',[[.085,POST.from+.03],[.105,POST.from+.03],[.105,POST.to],[.12,POST.to+.01],[.12,POST.to+.05],[.085,POST.to+.05]],n(f,28))},
    crane:{joint:'crane',draw:crane}
  }
})

const n=(f,k)=>f.lite?far(f)?10:20:k

// A drum hangs from its neck: the origin is the top of that, and the drum goes down from there.
function drum(f){
  const {r,l}=DRUM,k=n(f,44),z=-l
  f.turn('tank/armor',O,'z',[[0,z],[r-.06,z],[r-.02,z+.03],[r-.02,z+.17],[r,z+.19],[r,z+.215],[r-.02,z+.235],[r-.02,z+.4],[r,z+.42],[r,z+.445],[r-.02,z+.465],[r-.02,-.2],[r-.05,-.15],[.3,-.105],[.16,-.08],[0,-.08]],k)
  // The rim that the claw takes hold of, and the fuse.
  f.hoop('steel/mid',[0,0,-.1],'z',.335,.3,.07,.01,k)
  f.disk('brass/bronze',[0,0,-.05],'z',.1,.09,.012,n(f,20))
  if(far(f))return
  f.hoop('stencil',[0,0,z+.55],'z',r-.012,r-.03,.05,.002,k)
  if(!f.lite)for(let i=0;i<4;i++){
    const q=f.at(O,[0,0,i*PI/2+PI/4]);q.pad('stencil',[.2,0,-.079],.13,.055,.02,.01,.003)
    stencil(f.at(O,[0,0,i*PI/2]).face([0,-(r-.018),z+.31],'y',-1),'GEL',O,.12,'stencil')
  }
}

// Foot, two cheeks and the pin between them. On the outer side a motor turns the toothed quadrant.
function yoke(f){
  // The column goes down into the shoulder.
  f.turn('cast/frame',O,'y',[[0,-.62],[.3,-.62],[.33,-.24],[.46,-.08],[.48,.02],[0,.02]],n(f,36))
  f.hull('cast/frame','y',[[0,0,0,1.42,1.3,.2],[.12,0,0,1.42,1.3,.2],[.2,0,0,1.26,1.12,.18]],.02)
  if(!far(f))for(const x of [-.6,.6])for(const z of [-.5,0,.5])stud(f.face([x,.12,z],'y'),0,0,0,.05)
  for(const s of [-1,1]){
    const x=s*.655
    f.plate('cast/frame','x',[[-.5,.16],[-.44,.42],[-.23,1.04],[-.12,1.16],[.12,1.16],[.23,1.04],[.44,.42],[.5,.16]],x-.065,x+.065,.022)
    f.disk('steel/mid',[x+s*.05,PIN[1],0],'x',.2,.1,.016,n(f,32))
    if(far(f))continue
    const p=f.face([x+s*.068,.5,0],'x',s);p.plate('light/armor','z',[[-.33,-.26],[-.27,.02],[-.17,.24],[.17,.24],[.27,.02],[.33,-.26]],-.01,.035,.012)
    bolts(p,[[-.24,-.19],[.24,-.19],[-.12,.17],[.12,.17]],.035,.026)
    if(!f.lite)chevrons(p,[0,-.06,.036],.36,.09,4)
    ringOf(f.face([x+s*.1,PIN[1],0],'x',s),O,.14,6,.024,.2)
  }
  // Elevation motor under the quadrant.
  f.disk('steel/mid',[.84,.36,-.26],'x',.12,.13,.014,n(f,24));f.disk('cast/frame',[.93,.36,-.26],'x',.085,.1,.012,n(f,20))
  f.hull('cast/frame','y',[[.1,.82,-.26,.24,.3,.03],[.3,.82,-.26,.2,.24,.03]],.012)
  if(!f.lite)f.hose('rubber',[[.93,.3,-.33],[.92,.2,-.46],[.72,.2,-.6],[.5,.16,-.62]],.026)
}

// Two clamps hold the barrel, the silo, the post of the crane and the gas bottle together, and turn on the pin.
function cradle(f){
  const g=incline(f),s=silo(f),k=n(f,44),r=BORE+.055
  for(const [z,t,wide] of [[-.16,.13,.56],[.78,.1,.84]]){
    // The lower one runs between the cheeks.
    g.plate('cast/frame','z',[[-.3,-1.12],[.3,-1.12],[.56,-.84],[.56,-.36],[wide,-.12],[wide,.12],[.56,.36],[.56,.84],[.34,1.1],[-.34,1.1],[-.56,.84],[-.56,.36],[-wide,.12],[-wide,-.12],[-.56,-.36],[-.56,-.84]],z-t/2,z+t/2,.02)
    if(!far(f))for(const s of [-1,1])for(const y of [-.7,.7])stud(g.face([s*.48,y,z+t/2],'z'),0,0,0,.034)
  }
  for(const s of [-1,1])g.disk('steel/mid',[s*.55,0,0],'x',.16,.12,.014,n(f,28))
  // Lower half of the silo. The upper half is a cage, so that the crew sees what is left.
  s.turn('cast/frame',O,'z',[[0,BASE],[.38,BASE],[r-.04,BASE+.05],[r,BASE+.12],[r,.22],[r-.02,.25],[0,.25]],k)
  pipe(s,'light/armor',[[r-.01,-.05],[r+.045,-.03],[r+.045,.14],[r-.01,.16]],k,20)
  pipe(s,'cast/frame',[[BORE,.96],[r+.04,.96],[r+.05,.98],[r+.05,1.05],[r+.03,1.07],[BORE,1.07]],k,20)
  pipe(s,'cast/frame',[[BORE,.22],[r+.02,.22],[r+.02,.3],[BORE,.3]],k,20)
  for(let i=0;i<8;i++)s.at(O,[0,0,i*PI/4+PI/8]).pad('steel/mid',[0,BORE+.03,.63],.12,.045,.72,.012,.008)
  // Gas bottle on the side of the head, and its lines to the breech.
  const x=-.7
  g.turn('nickel',[x,0,0],'z',[[0,.27],[.08,.28],[.15,.34],[.17,.42],[.17,.86],[.13,.97],[.05,1.02],[0,1.02]],n(f,28))
  g.disk('copper/bronze',[x,0,1.05],'z',.05,.1,.01,14)
  // Post of the crane: a cylinder that the rod climbs out of.
  g.disk('cast/frame',[POST.x,0,(POST.from+POST.to)/2],'z',.125,POST.to-POST.from,.016,n(f,28))
  g.hoop('steel/mid',[POST.x,0,POST.to-.03],'z',.15,.08,.09,.012,n(f,28))
  // Toothed quadrant on the outer cheek.
  const q=f.at(PIN,[-LEAN,0,0]),arc=Array.from({length:f.lite?9:25},(_,i)=>-2.75+i*2.5/(f.lite?8:24))
  q.plate('steel/mid','x',[...arc.map(a=>[.5*cos(a),.5*sin(a)]),...arc.slice().reverse().map(a=>[.36*cos(a),.36*sin(a)])],.75,.81,.008)
  if(!f.lite)for(let i=0;i<30;i++){const a=-2.72+i*2.44/29;q.at(O,[-a,0,0]).pad('steel/mid',[.78,0,.515],.058,.026,.05,.004,.003)}
  if(!far(f))for(const a of [-2.55,-1.5,-.45])q.at(O,[-a,0,0]).pad('steel/mid',[.78,0,.24],.045,.09,.36,.01,.006)
  if(f.lite)return
  g.hose('copper/bronze',[[x,0,1.1],[x+.02,-.1,1.17],[-.63,-.26,1.08],[-.585,-.3,.9],[-.58,-.32,.45],[-.54,-.34,.28],[-.42,-.38,.2]],.034)
  plaque(s.face([0,r+.047,.055],'y').at(O,[0,0,PI]),O,.2,.1)
}

// The barrel, short and thick. Gas goes in at its foot.
function mortar(f){
  const g=barrel(f),k=n(f,52),W=BORE+.075
  g.turn('cast/frame',O,'z',[[0,BASE-.06],[.2,BASE-.06],[.24,BASE],[.36,BASE+.02],[.46,BASE+.1],[.5,BASE+.22],[.5,BASE+.3],[0,BASE+.3]],k)
  g.disk('soot/dark',[0,0,BASE+.32],'z',BORE,.04,.004,k)
  pipe(g,'steel/mid',[[BORE,BASE+.26],[W-.02,BASE+.26],[W,BASE+.3],[W,.88],[W+.02,.9],[W+.02,1.02],[BORE,1.02]],k,24)
  pipe(g,'soot/dark',[[BORE-.006,BASE+.3],[BORE+.004,BASE+.3],[BORE+.004,LIP-.04],[BORE-.006,LIP-.04]],k,20)
  // The mouth, in the colours of steel that has been hot.
  pipe(g,'neck/frame',[[BORE+.012,.86],[W+.03,.86],[W+.05,.9],[W+.05,.97],[BORE+.012,.97]],k,24)
  pipe(g,'lip/frame',[[BORE+.012,.98],[W+.05,.98],[W+.085,1.03],[W+.085,1.08],[BORE+.012,1.08]],k,24)
  pipe(g,'soot/dark',[[BORE-.004,1.08],[W+.1,1.08],[W+.11,1.1],[W+.11,LIP-.03],[W+.08,LIP],[BORE+.02,LIP],[BORE-.004,LIP-.025]],k,24)
  // A rubber ring that lets the drum through and keeps the gas in.
  g.hoop('rubber',[0,0,LIP-.05],'z',BORE+.01,.392,.03,.006,k)
  ringOf(g,[0,0,LIP-.004],W+.05,f.lite?8:16,.026,.1)
  if(far(f))return
  // Ribs down to the breech.
  for(let i=0;i<8;i++)g.at(O,[0,0,i*PI/4+PI/8]).plate('cast/frame','x',[[BASE+.24,W-.04],[BASE+.28,W+.03],[BASE+.42,W+.03],[BASE+.46,W-.04]],-.024,.024,.004)
  // Armour on the side that the other mech sees, with the mark of the crew.
  const p=g.face([0,-W-.02,.32],'y',-1).at(O,[0,0,0])
  p.plate('light/armor','z',shape(.6,.72,.12),-.03,.045,.016)
  bolts(p,[[-.23,.27],[.23,.27],[-.23,-.27],[.23,-.27]],.045,.026)
  if(!f.lite)chevrons(p,[0,-.17,.046],.4,.1,4)
  stencil(p,'GEL',[0,.06,.046],.17)
}

// Rod, arm and claw. Drawn over the silo, holding the next drum by its rim.
function crane(f){
  const g=incline(f),k=n(f,24),up=LIP+.12,arm=[-POST.x,GAP],turn=atan2(arm[1],arm[0])
  g.link('chrome',[POST.x,0,POST.from+.08],[POST.x,0,up],.078,.008,k)
  g.disk('cast/frame',[POST.x,0,up],'z',.14,.22,.016,k);g.disk('steel/mid',[POST.x,0,up+.12],'z',.09,.05,.012,f.lite?8:6)
  const a=g.at([POST.x,0,up],[0,0,turn])
  a.hull('cast/frame','x',[[.05,0,0,.2,.2,.03],[.3,.02,0,.16,.2,.03],[ARM-.12,.03,0,.13,.2,.03],[ARM+.1,.02,0,.13,.2,.03]].map(([x,b,c,h,w,cut])=>[x,c,b,w,h,cut]),.012)
  if(!far(f))a.link('chrome',[.16,0,.12],[ARM-.2,0,.12],.026,.004,12)
  // Claw: a hub and three fingers that close round the rim.
  const c=g.at([0,GAP,SEAT])
  c.disk('steel/mid',[0,0,.11],'z',.2,.14,.016,k);c.disk('stencil',[0,0,.035],'z',.215,.03,.006,k)
  for(let i=0;i<3;i++){
    const q=c.at(O,[0,0,i*2*PI/3+.4])
    q.plate('cast/frame','x',[[.05,.12],[.13,.12],[.13,.32],[.05,.4],[-.12,.4],[-.14,.33],[-.1,.33],[-.08,.355],[.03,.345],[.05,.3]],-.045,.045,.008)
  }
}
