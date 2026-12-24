// The flamethrower: a blowtorch, five metres long. From the back: a round tank of fuel under pressure, the valve, a
// copper coil round the barrel in which the fire boils its own fuel, and the bell where three pilot lights set it off.
// Two chrome rods over the tank are the pressure: they stand out in full, sink while it sprays, and are pumped out
// again. The valve lever drops forward with the trigger, and the needle in the throat draws back to let the fuel out.
import {PI, O, shape, slab, smith, shoe, handle, umbilical, eye, cylinder, ringOf, bolts, stud, stencil, chevrons, plaque, rail, pipe, far} from '../../arsenal/gunsmith.js'
import {BURN, fire} from '../../combat/fire.js'

const {sin,cos,hypot}=Math
const FUEL=.2
// Axis of the barrel, the tank, and the two pumps on top with the way that their rods go.
const X=-1.12,TANK={y:-.1,z:-.88,r:.69},PUMP={x:.17,y:.79,z:.34,l:1.36,r:.105},STROKE=.86,FULL=-1.1
const COIL={r:.265,from:.74,to:1.98,turns:7},BELL=2.12,LIP=3.62,RIM=.5
const PILOTS=[90,210,330].map(d=>d*PI/180),LEVER={x:X-.37,z:.18}
// The colours that steel takes when it gets hot, from the cool end of the bell to its lip.
const HEAT=[0x5a5147,0x66543a,0x5f4433,0x4b343a,0x3a3548,0x2f3b50,0x303a45]
const round=(f,a)=>f.at([X,0,0],[0,0,a-PI/2])

const item=smith({id:'flamethrower',name:'Flamethrower',text:'Thirty meters of burning fuel. It sticks, overheats their guns and leaves the floor on fire.',good:'corners, hot guns, the shield',cost:'distance',
  family:'stream',mass:4.5,kick:0,hp:140,
  weapon:{kind:'shell',round:'fuel',damage:BURN*FUEL,fuel:FUEL,floor:[.8,5],tank:{lasts:5,fills:3.5,least:.6},burst:4,gap:.05,cooldown:.05,speed:46,drop:16,range:38,radius:.3,spread:.012,heat:3.2,gimbal:.3,push:0,kick:.1}},{
  slot:'hand',shots:null,rules:fire,
  finishes:{
    'tank/armor':[0x5e150c,.14,.5],...Object.fromEntries(HEAT.map((c,i)=>['heat'+i+'/frame',[c,.8,.4]])),
    'coil/ember':[0x94583a,.88,.32],'liner/ember':[0x2a2321,.75,.55],'needle/ember':[0x4a4644,.8,.4],wire:[0xff9a5c,.1,.3,0xff5a18,3.2]
  },
  muzzle:[X,0,LIP-.04],
  joints:{
    sled:{at:[X,PUMP.y,FULL],move:{z:{tray:STROKE}}},
    lever:{at:[LEVER.x,0,LEVER.z],spin:{axis:[1,0,0],by:{open:1.42}}},
    needle:{at:[X,0,2.5],move:{z:{open:-.24}}}
  },
  signals:{glow:at=>.96*at('lift'),coil:at=>.5*at('lift')},
  heats:{liner:'glow',needle:'glow',coil:'coil'},
  parts:{
    body:{draw:body,hit:[{capsule:[[X,TANK.y,TANK.z-.01],[X,TANK.y,TANK.z+.01]],r:TANK.r},{box:[[X+.1,.2,.95],[1,1.4,2.3]]},{capsule:[[X,0,2.3],[X,0,3.45]],r:.45}]},
    sled:{joint:'sled',draw:sled},lever:{joint:'lever',draw:lever},needle:{joint:'needle',draw:needle},
    coil:{draw:coil},liner:{draw:liner}
  }
})
export default item

function body(f,fit){
  shoe(f,-.46)
  spine(f);tank(f);valve(f);barrel(f);pumps(f);bell(f)
  umbilical(f,fit,[-.68,-.35,.1])
  if(fit)handle(f,fit,-.46)
}

// The beam on the side of the arm that everything hangs on. Behind the shoe it takes the tank by its waist.
function spine(f){
  f.hull('cast/frame','z',[[-.4,-.58,-.02,.18,.4,.05],[-.28,-.57,-.02,.22,.5,.05],[2.0,-.57,-.02,.22,.5,.05],[2.2,-.6,0,.18,.36,.05]],.014)
  f.hull('steel/mid','z',[[-.2,-.58,-.35,.28,.14,.03],[2.05,-.58,-.35,.28,.14,.03]],.012)
  if(f.lite)return
  const p=f.face([-.455,0,0],'x').flip(-1)
  for(const z of [.62,.98,1.34])p.pad('steel/mid',[z,-.02,.004],.05,.42,.03,.012,.005)
  bolts(p,[[.8,.16],[.8,-.18],[1.16,.16],[1.16,-.18],[1.54,.16],[1.54,-.18],[1.86,.16],[1.86,-.18]],0,.026)
}

// Two half balls, bolted together at the waist and held by four straps.
function tank(f){
  const {r}=TANK,q=f.at([X,TANK.y,TANK.z]),n=far(f)?10:f.lite?18:44,half=k=>Array.from({length:k+1},(_,i)=>i/k*PI/2)
  const steps=half(far(f)?3:f.lite?5:11)
  q.turn('tank/armor',O,'z',[...steps.map(a=>[r*sin(a),-r*cos(a)]),...steps.slice(0,-1).reverse().map(a=>[r*sin(a),r*cos(a)])],n)
  for(const s of [-1,1])q.hoop('cast/frame',[0,0,s*.035],'z',r+.075,r-.03,.058,.012,n)
  if(!f.lite)ringOf(q.face([0,0,-.064],'z',-1),O,r+.035,20,.024,.1)
  // The straps run from the collar in front, over the waist, to the ring round the filler cap.
  const arc=(k,a,b)=>Array.from({length:f.lite?6:15},(_,i)=>{const t=a+(b-a)*i/(f.lite?5:14);return [k*cos(t),k*sin(t)]})
  if(!far(f))for(let i=0;i<4;i++){
    const s=q.at(O,[0,0,i*PI/2+PI/4])
    s.plate('cast/frame','x',[...arc(r+.034,.42,PI-.42),...arc(r-.01,.42,PI-.42).reverse()],-.06,.06,.008)
    s.pad('steel/mid',[0,r+.07,0],.2,.09,.24,.03,.012)
    if(!f.lite)for(const x of [-.062,.062])stud(s.face([x,r+.112,0],'y'),0,0,0,.026)
  }
  // Collars of the outlet and of the filler, both forged into the shell.
  const collar=(s,a,l)=>{const e=q.face([0,0,s*r],'z',s);e.turn('cast/frame',O,'z',[[a+.14,-.1],[a+.13,-.03],[a+.03,.0],[a,.03],[a,l],[0,l]],far(f)?8:f.lite?16:32);return e}
  collar(1,.27,.12)
  const cap=collar(-1,.2,.05)
  cap.disk('steel/mid',[0,0,.075],'z',.235,.05,.014,far(f)?8:f.lite?14:32);if(!far(f))ringOf(cap,[0,0,.1],.195,f.lite?6:8,.022,.2)
  cap.disk('copper/bronze',[0,0,.13],'z',.09,.08,.012,20)
  if(!far(f)){
    // Hand wheel on the filler.
    cap.hoop('steel/mid',[0,0,.18],'z',.165,.135,.03,.01,f.lite?14:28);cap.disk('steel/mid',[0,0,.18],'z',.045,.05,.008,12)
    for(let i=0;i<3;i++)cap.at([0,0,.18],[0,0,i*PI/3+.3]).link('steel/mid',[-.14,0,0],[.14,0,0],.013,.003,8)
  }
  // What is in it, on a plate between two straps: the one side that the crew and the driver see.
  const label=q.at(O,[0,PI+.72,0]).at([0,.0,r+.012])
  label.pad('stencil',[0,0,0],.46,.3,.05,.03,.01)
  stencil(label.at([0,0,.026]),'GEL',[0,.045,0],.13);if(!f.lite){stencil(label.at([0,0,.026]),'1500 L',[0,-.085,0],.055);bolts(label,[[-.19,.11],[.19,.11],[-.19,-.11],[.19,-.11]],.026,.013)}
}

// A block with a quarter turn valve. Its lever is a part of its own.
function valve(f){
  const g=f.at([X,0,0]),o=k=>shape(.7*k,.7*k,.17*k)
  g.hull('cast/frame','z',[[-.1,0,0,0,0,o(.84)],[-.04,0,0,0,0,o(1)],[.4,0,0,0,0,o(1)],[.47,0,0,0,0,o(.84)]],.02)
  g.hoop('steel/mid',[0,0,.5],'z',.4,.2,.08,.014,far(f)?8:f.lite?16:40);if(!far(f))ringOf(g,[0,0,.54],.345,f.lite?6:12,.026,.13)
  // Boss of the lever, and its two stops.
  const s=f.face([X-.35,0,LEVER.z],'x',-1);s.disk('steel/mid',[0,0,0],'z',.17,.06,.012,f.lite?16:30)
  if(f.lite)return
  for(const [x,y] of [[-.2,.1],[.05,-.21]])s.disk('cast/frame',[x,y,.03],'z',.032,.09,.008,12)
  bolts(s,[[-.24,-.24],[.24,-.24],[.24,.24],[-.24,.24]],-.002,.022)
  const top=f.face([X,.35,.18],'y').at(O,[0,0,PI]);plaque(top,[0,.1,0],.3,.12);top.disk('copper/bronze',[0,-.1,.02],'z',.07,.06,.01,18)
}
function lever(gun){
  const f=gun.at([LEVER.x,0,LEVER.z])
  // Drawn upright: the valve is shut. The boss turns on x.
  f.disk('steel/mid',[-.045,0,0],'x',.115,.09,.012,far(f)?6:f.lite?12:26);if(!far(f))f.disk('nickel',[-.1,0,0],'x',.05,.03,.006,6)
  f.hull('steel/mid','y',[[-.08,-.06,0,.045,.17,.016],[.12,-.06,0,.045,.13,.016],[.5,-.09,0,.045,.09,.016]],.008)
  f.link('tank/armor',[-.09,.4,0],[-.09,.76,0],.052,.016,far(f)?5:f.lite?8:20)
  if(!f.lite)f.disk('steel/mid',[-.09,.41,0],'y',.062,.03,.006,18)
}

// The barrel inside a cage. The coil lies open between the bars.
function barrel(f){
  const n=far(f)?8:f.lite?14:36
  f.disk('soot/dark',[X,0,1.33],'z',.2,1.62,.01,n)
  for(const z of [.6,1.36,2.06])f.hoop('cast/frame',[X,0,z],'z',.4,.335,.085,.012,n)
  if(!far(f))for(let i=0;i<4;i++)round(f,i*PI/2+PI/4).pad('cast/frame',[0,.385,1.33],.12,.055,1.5,.02,.01)
  // The feed out of the valve into the coil.
  if(!far(f))f.hose('copper/bronze',[[X-.18,-.3,.36],[X-.24,-.36,.5],[X-.2,-.3,.64],[X-.1,-.25,COIL.from]],.042)
  // Gas for the pilot lights, in a bottle under the cage.
  const y=-.55
  f.turn('nickel',[X,y,0],'z',[[0,.5],[.06,.51],[.115,.57],[.125,.64],[.125,1.5],[.1,1.6],[.05,1.64],[0,1.64]],far(f)?6:f.lite?10:26)
  if(!far(f))for(const z of [.72,1.36]){f.hoop('cast/frame',[X,y,z],'z',.146,.12,.07,.006,f.lite?10:26);f.hull('cast/frame','y',[[-.44,X,z,.17,.08,.02],[-.38,X,z,.3,.08,.02]],.008)}
  if(f.lite)return
  f.disk('copper/bronze',[X,y,1.69],'z',.045,.1,.01,12)
  // A spider of three thin pipes from the bottle to the pilots.
  for(const a of PILOTS){const c=cos(a),s=sin(a);f.hose('copper/bronze',[[X,y,1.72],[X+.05*c,y+.02,1.86],[X+.44*c,mixY(y,.44*s,.6),2.0],[X+.47*c,.47*s,2.2],[X+.5*c,.5*s,2.5]],.016)}
}
const mixY=(a,b,k)=>a+(b-a)*k
function coil(f){
  const {r,from,to,turns}=COIL
  if(far(f)){f.disk('coil/ember',[X,0,(from+to)/2],'z',r+.03,to-from,0,8);return}
  if(f.lite){for(let i=0;i<turns;i++){const z=from+(i+.5)*(to-from)/turns;f.hoop('coil/ember',[X,0,z],'z',r+.05,r-.05,.095,0,12)}return}
  const k=turns*9
  f.hose('coil/ember',Array.from({length:k+1},(_,i)=>{const a=-PI/2-i*2*PI/9;return [X+r*cos(a),r*sin(a),from+(to-from)*i/k]}),.052)
}

// Two pumps on a heat shield, side by side. Their rods come out over the tank and carry the sled.
function pumps(f){
  const {x,y,z,l,r}=PUMP
  // Heat shield between the hot cage and the pumps.
  f.hull('cast/frame','z',[[.52,X,.47,.5,.05,.02],[.6,X,.5,.66,.05,.02],[2.02,X,.5,.66,.05,.02],[2.14,X,.46,.46,.05,.02]],.006)
  if(!f.lite){const t=f.face([X,.526,0],'y').at(O,[0,0,PI]);for(let i=0;i<6;i++)for(const s of [-1,1])t.pad('bore',[s*.265,.72+i*.2,0],.05,.12,.012,.02,.002)}
  for(const s of [-1,1])cylinder(f,[X+s*x,y,z+l],[X+s*x,y,z],r,{ports:0})
  for(const k of [z+.3,z+l-.24]){
    f.hull('steel/mid','y',[[.5,X,k,.62,.12,.02],[y-.05,X,k,.52,.12,.02]],.01)
    if(!far(f))for(const s of [-1,1])f.hoop('steel/mid',[X+s*x,y,k],'z',r+.035,r-.004,.136,.01,f.lite?14:28)
  }
  // The line that takes the pressure back to the tank.
  if(!far(f))f.hose('copper/bronze',[[X-x,y,z+l+.02],[X-x-.02,y-.02,z+l+.12],[X-.36,y-.16,z+l+.1],[X-.43,.5,z+l-.1],[X-.43,.44,1.1],[X-.43,.4,.62],[X-.3,.34,.4]],.032)
  // The track that the sled runs on, with a mark for each second.
  const top=TANK.y+TANK.r
  f.hull('steel/mid','z',[[-1.36,X,top+.04,.1,.05,.012],[-1.28,X,top+.06,.14,.07,.016],[.1,X,top+.06,.14,.07,.016]],.008)
  f.hull('cast/frame','y',[[.33,X,.07,.2,.1,.02],[top+.04,X,.07,.14,.08,.02]],.01)
  if(!f.lite)for(let i=0;i<6;i++)f.pad('stencil',[X,top+.097,FULL+i*STROKE/5],.12,.006,.02,.002,.001)
  if(!far(f))eye(f,[X,.55,1.98],.62)
}
function sled(gun){
  const f=gun.at([X,PUMP.y,FULL])
  const {x,z,y}=PUMP,deep=z-FULL
  for(const s of [-1,1])f.link('chrome',[s*x,0,0],[s*x,0,deep+.3],.05,.006,far(f)?5:f.lite?8:24)
  f.hull('stencil','x',[[-.31,0,0,.13,.12,.03],[-.24,0,0,.17,.16,.04],[.24,0,0,.17,.16,.04],[.31,0,0,.13,.12,.03]],.012)
  f.hull('steel/mid','y',[[-.16,0,0,.2,.2,.03],[-.07,0,0,.2,.14,.03]],.01)
  if(!far(f))for(const s of [-1,1]){f.disk('steel/mid',[s*x,0,-.1],'z',.075,.05,.012,f.lite?10:6);if(!f.lite)f.disk('nickel',[s*x,0,-.14],'z',.03,.05,.006,12)}
  // A black band, so that it stands out against the sky and against the tank.
  if(!far(f))f.hull('ink','x',[[-.085,0,0,.174,.164,.04],[.085,0,0,.174,.164,.04]],.004)
}

function bell(f){
  const g=f.at([X,0,0]),n=far(f)?10:f.lite?16:44,sides=far(f)?0:18
  const out=[[.27,2.18],[.262,2.42],[.275,2.58],[.3,2.74],[.337,2.92],[.38,3.1],[.43,3.3],[.475,3.5]],thick=[.07,.062,.06,.062,.064,.066,.068,.066]
  const band=(c,i,j)=>pipe(g,'heat'+c+'/frame',[out[i],out[j],[out[j][0]-thick[j],out[j][1]],[out[i][0]-thick[i],out[i][1]]],n,sides)
  far(f)?[[1,0,3],[5,3,7]].forEach(b=>band(...b)):HEAT.forEach((_,i)=>band(i,i,i+1))
  g.hoop('cast/frame',[0,0,BELL],'z',.42,.19,.1,.016,n);if(!far(f))ringOf(g,[0,0,BELL+.05],.36,f.lite?6:12,.028,.13)
  // The lip, thick and black.
  pipe(g,'soot/dark',[[.39,3.46],[.49,3.46],[RIM+.03,3.5],[RIM+.03,LIP-.03],[RIM,LIP],[.42,LIP],[.39,LIP-.05]],n,sides)
  // Ribs between the pilots, and the air holes between the ribs.
  for(let i=0;i<9;i++){
    const u=g.at(O,[0,0,i*2*PI/9+PI/9]),a=i*40
    if(i%3!==1&&!far(f))u.plate('steel/mid','x',[[2.17,.25],[2.17,.39],[2.3,.4],[2.62,.37],[3.0,.43],[3.44,.52],[3.47,.52],[3.47,.44],[3.28,.41],[2.98,.335],[2.68,.27]],-.016,.016,.005)
    if(!f.lite)g.at(O,[0,0,i*2*PI/9]).at([0,.281,2.56],[-.13-PI/2,0,0]).disk('bore',O,'z',.045,.012,.002,14)
  }
  // Three pilot lights that look in over the lip.
  for(const a of PILOTS){
    const u=g.at(O,[0,0,a-PI/2])
    u.link('steel/mid',[0,.5,2.42],[0,.6,3.5],.04,.01,far(f)?4:f.lite?8:16)
    if(!far(f))u.hull('cast/frame','z',[[2.5,0,.42,.1,.2,.02],[2.66,0,.42,.1,.2,.02]],.01)
    u.hull('cast/frame','z',[[3.42,0,.56,.14,.16,.03],[3.52,0,.57,.17,.18,.04],[3.66,0,.57,.17,.18,.04],[3.7,0,.57,.15,.16,.04]],.01)
    u.disk('bore',[0,.57,3.7],'z',.052,.012,.002,f.lite?8:18)
    // A loop of hot wire that lights it.
    if(!far(f))u.hose('wire',[[-.03,.555,3.69],[-.03,.56,3.73],[0,.585,3.745],[.03,.56,3.73],[.03,.555,3.69]],.009)
  }
}
// The part of the bell that the fire lies on.
function liner(f){
  const g=f.at([X,0,0]),n=far(f)?8:f.lite?16:40
  pipe(g,'liner/ember',far(f)?[[.21,2.4],[.38,3.5],[.36,3.5],[.19,2.4]]:[[.198,2.36],[.222,2.68],[.282,2.98],[.357,3.28],[.39,3.5],[.383,3.505],[.343,3.27],[.268,2.98],[.206,2.68],[.18,2.36]],n)
  g.disk('liner/ember',[0,0,2.3],'z',.2,.04,.006,n)
}
// The needle in the throat, on a cross of vanes.
function needle(gun){
  const f=gun.at([X,0,2.5])
  f.turn('needle/ember',O,'z',[[0,-.16],[.06,-.16],[.06,0],[.1,.05],[.1,.09],[.045,.24],[.012,.33],[0,.33]],f.lite?10:28)
  if(!far(f))for(let i=0;i<2;i++)f.at([0,0,-.08],[0,0,i*PI/2+PI/4]).pad('needle/ember',O,.37,.022,.1,.006,.004)
}
