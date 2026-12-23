// The harpoon gun: a drum of steel cable with a cannon in front of it. The cable leaves the top of the drum through a
// carriage that lays it in even turns, runs over the barrel to a wheel at the nose, and from there down to the ring
// on the harpoon. When somebody hangs on it, the pull goes from the axle of the drum through two cheeks into the
// shoe. A second harpoon lies in the tube below. An arm carries it round to the muzzle when a cable was cut.
import {PI, O, shape, Shell, slab, edges, smith, shoe, handle, umbilical, eye, cylinder, ringOf, bolts, rail, plaque, stud, stencil, chevrons, pipe, far, fine} from '../../../arsenal/gunsmith.js'

// The line of the bore, the axle of the drum and the wheel at the nose. FULL is the drum with all its cable on it.
const X=-.93,DRUM=[X,.16,-.62],FLANGE=.84,FULL=.66,WIDE=.6,TOP=DRUM[1]+FULL,NOSE=2.6,WHEEL=.26
const SHEAVE=[X,TOP-WHEEL,NOSE],MUZZLE=3.3,RING=3.46,LINE=.035
// The arm turns about its own ram, which lies between the bore and the tube with the second harpoon.
const RAM=[X-.523,-.12],TUBE=[X-.72,-.62],SWING=2.171,REACH=1.18,STORED=2.45
export const TAIL=-1.12,TIP=1.5
// Where the cable leaves the gun, and where the harpoon sits, both in the frame of the coupling.
export const lead=[X,TOP,NOSE],seat=[X,0,RING]

export default {
  muzzle:[X,0,RING+TIP+.02],tip:'barb',
  joints:{
    barrel:{at:[X,0,0],move:{z:{recoil:-.34}}},
    drum:{at:DRUM,spin:{axis:'x',by:{reel:1}}},
    sheave:{at:SHEAVE,spin:{axis:'x',by:{reel:FULL/WHEEL}}},
    pinion:{at:[X-.31,DRUM[1]-.735,.0],spin:{axis:'x',by:{reel:-6}}},
    carriage:{at:[X,TOP,.34],move:{x:{lay:.2}}},
    run:{at:lead,turn:{y:{lay:-.2/(NOSE-.34)}}},
    band:{at:[X+.32,DRUM[1]+.62,.32],turn:{x:{grip:.16}}},
    barb:{parent:'barrel',at:seat},
    arm:{at:[...RAM,2.9],move:{z:{reach:REACH}},turn:{z:{swing:SWING}}},
    spare:{parent:'arm',at:[...TUBE,RING],move:{z:{stored:-STORED}}}
  },
  parts:{
    body:{draw:body,hit:[{box:[[X,-.05,-.5],[1.0,1.8,1.7]]},{box:[[X,-.25,1.6],[.95,.95,2.4]]},{capsule:[[...TUBE,.8],[...TUBE,3.1]],r:.38}]},
    barrel:{joint:'barrel',draw:barrel},
    drum:{joint:'drum',draw:drum},
    coil:{joint:'drum',draw:f=>turns(f,FULL,9)},
    sheave:{joint:'sheave',draw:sheave},
    pinion:{joint:'pinion',draw:pinion},
    carriage:{joint:'carriage',draw:carriage},
    run:{joint:'run',draw:run},
    band:{joint:'band',draw:band},
    arm:{joint:'arm',draw:arm},
    spare:{joint:'spare',draw:f=>dart(f.at([...TUBE,RING]))},
    barb:{joint:'barb',draw:f=>{dart(f.at(seat),{open:COCKED});leader(f)}}
  },
  heats:{band:'scorch'},
  finishes:{
    haze:[0x59646a,.24,.55],oxide:[0x9c4420,.16,.6],'forged/dark':[0x2b2d31,.72,.46],'edge/steel':[0xb4b7ba,.92,.24],
    'wire/steel':[0x8b8f92,.9,.32],ink:[0x121416,.2,.6],stencil:[0xc9c5b8,.06,.66]
  }
}

const ring=(r,n,a0=0)=>Array.from({length:n},(_,i)=>{const a=a0+i*2*PI/n;return [r*Math.cos(a),r*Math.sin(a)]})
const turned=(k,x,y=0)=>shape(k,k,k*.293).map(([u,v])=>[u+x,v+y])

// ---- the harpoon. Its origin is the ring that the cable is tied to and +z the way it flies. `open` turns the flukes out.
const HINGE=[.15,.98],FLUKES=4,COCKED=.2
export function dart(f,{open=0,bare=false}={}){
  const lite=far(f)
  f.turn('edge/steel',O,'z',[[.07,TAIL],[.12,TAIL+.05],[.12,TAIL+.16],[.1,TAIL+.18],[.1,-.09],[.13,-.07]],24)
  // The ring that slides on the shaft, with its lug.
  f.disk('forged/dark',O,'z',.175,.13,.02,26)
  if(!bare)f.at([0,.21,0],[0,PI/2,0]).hoop('edge/steel',O,'z',.085,.045,.07,.014,18)
  // Socket, neck and the four-edged point.
  f.turn('forged/dark',O,'z',[[.12,.07],[.215,.12],[.215,.3],[.17,.36],[.15,.8],[.2,.9],[.2,1.02],[.15,1.06]],28)
  f.disk('oxide',[0,0,.21],'z',.223,.1,.008,28)
  const point=(k,z)=>ring(k,4,0).map(([x,y])=>[x,y])
  f.hull('forged/dark','z',[[1.0,0,0,0,0,point(.23)],[1.1,0,0,0,0,point(.245)],[1.32,0,0,0,0,point(.135)]],.006)
  f.hull('edge/steel','z',[[1.3,0,0,0,0,point(.15)],[TIP,0,0,0,0,point(.012)]],0)
  if(!lite)for(let i=0;i<4;i++){const q=f.at([0,0,0],[0,0,i*PI/2]);q.plate('edge/steel','x',[[1.03,.2],[1.1,.262],[1.34,.15],[1.31,.12],[1.1,.225],[1.05,.17]],-.012,.012,.003)}
  for(let i=0;i<FLUKES;i++){
    const q=f.at(O,[0,0,PI/4+i*2*PI/FLUKES]),b=open?q.at([0,HINGE[0],HINGE[1]],[open,0,0]).at([0,-HINGE[0],-HINGE[1]]):q
    // A blade that lies back along the neck: a thick forged spine, and an outer edge that is ground bright.
    b.plate('forged/dark','x',[[1.04,.12],[1.02,.24],[.8,.31],[.36,.355],[.2,.335],[.3,.2],[.5,.13],[.86,.1]],-.04,.04,.014)
    b.plate('edge/steel','x',[[1.02,.23],[.8,.315],[.36,.375],[-.02,.36],[.17,.3],[.36,.27],[.8,.23],[.98,.19]],-.018,.018,.007)
    if(!lite)q.disk('nickel',[0,HINGE[0]+.04,HINGE[1]-.02],'x',.04,.13,.008,12)
  }
}
// From the wheel at the nose down to the ring.
function leader(f){
  const p=[[X,SHEAVE[1]+WHEEL,NOSE],[X,SHEAVE[1]+WHEEL*.8,NOSE+WHEEL*.62],[X,SHEAVE[1]+WHEEL*.3,NOSE+WHEEL*.99],[X,.42,3.14],[X,.31,3.36],[X,.25,RING]]
  f.hose('wire/steel',p,LINE)
}

// ---- what stays on the arm
function body(f,fit){
  shoe(f,-.47)
  cheeks(f);trough(f);nose(f);motor(f);tube(f)
  f.hull('forged/dark','x',[[-.5,-.74,-.55,.34,.24,.04],[-.32,-.74,-.55,.26,.18,.04]],.012)
  umbilical(f,fit,[-.37,-.64,-.76])
  if(fit)handle(f,fit,-.42)
}
// Two forged cheeks that carry the axle. The inner one is bolted to the shoe. The outer one is an open fork, so that
// one sees the drum turn.
function cheeks(f){
  const [,y,z]=DRUM,lite=far(f)
  f.plate('haze','x',[[-1.2,-.62],[-1.12,.02],[-.92,.44],[-.66,.54],[-.34,.5],[.1,.3],[.62,.2],[1.5,-.12],[1.5,-.5],[1.2,-.72],[-1.0,-.86]],-.56,-.46,.022)
  const o=f.face([X-.44,0,0],'x',-1)
  // Seen from outside, +x of this face is +z of the gun.
  const s=1
  const fork=[[z-.27,y+.12],[z-.14,y+.27],[z+.14,y+.27],[z+.27,y+.12],[z+.42,y-.24],[.62,-.4],[.62,-.66],[.36,-.7],[z+.16,y-.28],[z-.1,y-.3],[-1.0,-.74],[-1.2,-.74],[-1.2,-.56],[z-.3,y-.14]]
  o.with({}).plate('haze','z',[[z-.27,y+.12],[z-.14,y+.27],[z+.14,y+.27],[z+.27,y+.12],[.66,-.36],[.66,-.68],[.34,-.72],[z,y-.27]].map(([a,b])=>[s*a,b]),-.05,.05,.02)
  o.plate('haze','z',[[z-.27,y+.1],[z+.05,y+.2],[z+.1,y-.25],[-.98,-.74],[-1.22,-.74],[-1.22,-.5]],-.048,.048,.02)
  // Bearing caps with their bolts, and the end of the axle.
  for(const [h,m] of [[o.at([z,y,.05]),1],[f.face([-.46,y,z],'x'),0]]){
    h.disk('forged/dark',[0,0,.03],'z',.235,.09,.02,32);h.disk('copper/bronze',[0,0,.085],'z',.15,.05,.01,28);h.disk('edge/steel',[0,0,.115],'z',.105,.06,.014,24)
    if(!lite)ringOf(h,[0,0,.075],.193,8,.022,.39);if(m)h.disk('dark',[0,0,.147],'z',.045,.014,.004,6)
  }
  // The keel under the drum ties both cheeks together.
  f.hull('haze','z',[[-1.24,X,-.76,.9,.16,.03],[-1.14,X,-.78,.98,.22,.04],[.5,X,-.78,.98,.22,.04]],.016)
  if(!lite){
    // Ribs on the inner cheek, a step and a grab rail for the crew behind the drum, and the maker's plate.
    const r=f.face([X,-.77,-1.24],'z',-1)
    chevrons(r,[0,0,.0],.8,.13,8);for(const x of [-.43,.43])stud(r,x,0,0,.028)
    rail(o.at([.42,-.53,.05]),O,.24,.08);plaque(o.at([-1.02,-.61,.048]),O,.15,.09)
  }
}
// The bed that the barrel slides on, open above.
function trough(f){
  const lite=far(f)
  f.hull('haze','z',[[.3,X,-.52,.8,.3,.05],[.5,X,-.5,.86,.36,.06],[2.2,X,-.46,.8,.3,.06],[2.76,X,-.42,.62,.24,.05]],.018)
  for(const s of [-1,1]){
    f.hull('steel/mid','z',[[.46,X+s*.37,-.27,.12,.12,.02],[2.44,X+s*.3,-.25,.12,.12,.02]],.01)
    cylinder(f,[X+s*.36,-.06,2.42],[X+s*.36,-.06,1.72],.085,{ports:0})
  }
  // Legs of the carriage that lays the cable.
  for(const s of [-1,1])f.plate('haze','x',[[.2,-.4],[.26,TOP+.12],[.42,TOP+.12],[.54,.1],[.62,-.4]],X+s*.44-.035,X+s*.44+.035,.014)
  for(const y of [-.085,.085])f.link('chrome',[X-.42,TOP+y,.34],[X+.42,TOP+y,.34],.03,.006,14)
  f.link('forged/dark',[X-.49,TOP,.34],[X-.45,TOP,.34],.13,.012,20)
  if(!lite){
    // The chain that drives it from the axle, under a guard.
    const g=f.face([X-.5,0,0],'x',-1)
    for(const [z,y] of [[.36,-.2],[.36,.12],[.35,.5]])stud(f.face([X-.476,y,z],'x',-1),0,0,0,.024)
    for(let i=0;i<4;i++)f.pad('forged/dark',[X,-.66,.75+i*.42],.5,.04,.1,.03,.008)
  }
}
// Collar round the barrel, and the fork with the wheel.
function nose(f){
  const lite=far(f)
  f.hull('haze','z',[[2.36,X,-.1,.84,.7,.18],[2.44,X,-.06,.92,.78,.2],[2.72,X,-.06,.92,.78,.2],[2.8,X,-.1,.84,.68,.18]],.02)
  f.hoop('copper/bronze',[X,0,2.81],'z',.33,.268,.05,.01,36)
  for(const s of [-1,1]){
    f.plate('haze','x',[[2.3,.1],[2.38,.5],[2.48,.68],[2.72,.68],[2.82,.5],[2.86,.1]],X+s*.135-.032,X+s*.135+.032,.014)
    const q=f.face([X+s*.167,SHEAVE[1],NOSE],'x',s);q.disk('forged/dark',[0,0,.015],'z',.11,.05,.012,24);q.disk('edge/steel',[0,0,.05],'z',.06,.03,.008,6)
  }
  // A keeper over the wheel, so that a slack cable can't jump off, and an eye to lift the gun by.
  if(lite)return
  f.link('steel/mid',[X-.17,.88,2.56],[X+.17,.88,2.56],.028,.006,12)
  for(const s of [-1,1])f.plate('steel/mid','x',[[2.51,.62],[2.53,.91],[2.59,.91],[2.63,.62]],X+s*.182-.012,X+s*.182+.012,.004)
  bolts(f.face([X,0,2.8],'z'),[[-.34,-.3],[.34,-.3],[-.37,.14],[.37,.14]],0,.028)
  stencil(f.face([X-.46,-.08,2.58],'x',-1),'06',O,.17,'stencil')
}
// The oil motor whose pinion turns the drum by the ring of teeth on its outer flange.
function motor(f){
  const y=DRUM[1]-.735,lite=far(f)
  f.hull('forged/dark','x',[[X-.66,.0,y,.44,.44,.09],[X-.46,.0,y,.5,.5,.1],[X-.4,.0,y,.4,.4,.09]].map(([x,...r])=>[x,...r]),.014)
  f.disk('oxide',[X-.76,y,0],'x',.2,.22,.03,30);f.disk('forged/dark',[X-.89,y,0],'x',.155,.06,.02,26)
  if(lite)return
  for(let i=0;i<4;i++)f.disk('forged/dark',[X-.69-i*.05,y,0],'x',.212,.016,.004,30)
  ringOf(f.face([X-.92,y,0],'x',-1),O,.105,6,.018)
  for(const z of [-.1,.1])f.hose('rubber',[[X-.76,y-.19,z],[X-.74,y-.33,z],[X-.5,y-.4,z-.1],[X-.2,y-.36,z-.22],[X+.1,-.89,z-.3]],.034)
}
// The tube with the second harpoon, on two brackets.
function tube(f){
  const [x,y]=TUBE,s=new Shell('z',[[.62,turned(.6,x,y)],[.74,turned(.8,x,y)],[3.08,turned(.8,x,y)],[3.16,turned(.76,x,y)]]),e=edges(s),lite=far(f)
  s.piece(f,'forged/dark',.62,1.0,{bevel:.018}).piece(f,'forged/dark',1.03,2.82,{bevel:.018}).piece(f,'oxide',2.85,3.16,{bevel:.018})
  f.disk('bore',[x,y,3.158],'z',.345,.02,.004,34);f.hoop('steel/mid',[x,y,3.165],'z',.365,.34,.03,.008,34)
  for(const z of [1.0,2.45])f.hull('forged/dark','x',[[x+.2,z,y+.3,.16,.34,.04],[X-.3,z,-.44,.16,.24,.04]],.012)
  // The ram that pushes the arm out.
  cylinder(f,[...RAM,1.3],[...RAM,2.62],.095)
  for(const z of [1.5,2.5])f.hull('forged/dark','x',[[RAM[0]-.02,z,RAM[1]-.06,.14,.24,.04],[X-.36,z,-.3,.14,.2,.04]],.012)
  if(lite)return
  const o=s.on(f,e.out===undefined?0:face(s,-1),1.92,.5)
  stencil(o,'KEEP CLEAR',O,.17,'stencil')
  for(const z of [1.12,2.72])for(const u of [.2,.8])stud(s.on(f,face(s,-1),z,u),0,0,0,.024)
  f.hose('rubber',[[RAM[0],RAM[1]-.12,1.42],[RAM[0]-.02,RAM[1]-.24,1.2],[X-.42,-.42,.9],[X-.5,-.55,.4],[X-.52,-.58,.2]],.026)
}
// The edge of an eight-sided shell that looks most to one side.
const face=(s,way)=>{const p=s.cut((s.lo+s.hi)/2);let best=0,far=-9;p.forEach((a,i)=>{const b=p[(i+1)%p.length],m=way*(a[0]+b[0])/2;if(m>far+1e-6){far=m;best=i}});return best}

// ---- what turns
// Cable on the drum: one ridge for each turn, laid side by side.
function turns(f,r,n){
  const w=WIDE/n,rows=[[r-.09,-WIDE/2]]
  for(let i=0;i<n;i++){const x=-WIDE/2+i*w;rows.push([r-w*.42,x+w*.02],[r-w*.12,x+w*.2],[r,x+w*.5],[r-w*.12,x+w*.8],[r-w*.42,x+w*.98])}
  rows.push([r-.09,WIDE/2]);f.turn('wire/steel',DRUM,'x',rows,56)
}
function drum(f){
  const lite=far(f),q=f.at(DRUM)
  f.disk('forged/dark',DRUM,'x',.3,.72,.02,30)
  turns(f,FULL-.075,8)
  // The inner flange is the brake. The outer one carries the teeth, and four windows show how fast it turns.
  f.disk('steel/mid',[X+.33,DRUM[1],DRUM[2]],'x',FLANGE,.12,.02,56)
  const o=q.face([-WIDE/2-.045,0,0],'x',-1)
  pipe(o,'oxide',[[.6,-.045],[.76,-.045],[.76,.045],[.6,.045]],52,20);pipe(o,'forged/dark',[[.14,-.05],[.27,-.05],[.27,.06],[.14,.06]],30)
  for(let i=0;i<5;i++)o.at(O,[0,0,i*2*PI/5]).hull('oxide','y',[[.24,0,0,.17,.08,.02],[.63,0,0,.13,.08,.02]],.012)
  pipe(o,'steel/mid',[[.755,-.05],[.79,-.05],[.79,.05],[.755,.05]],52,20)
  const n=lite?0:40,t=fine(o);for(let i=0;i<n;i++)t.at(O,[0,0,i*2*PI/n]).plate('steel/mid','z',[[.785,-.036],[.842,-.018],[.842,.018],[.785,.036]],-.048,.048,0)
  if(!lite){ringOf(o,[0,0,.06],.205,10,.02);for(let i=0;i<5;i++)o.at(O,[0,0,i*2*PI/5]).pad('stencil',[0,.68,.047],.09,.1,.004,.01,.001)}
}
function sheave(f){
  f.turn('steel/mid',SHEAVE,'x',[[.07,-.075],[.3,-.075],[.305,-.06],[WHEEL-.035,-.014],[WHEEL-.035,.014],[.305,.06],[.3,.075],[.07,.075]],40)
  if(!far(f))for(const s of [-1,1]){const q=f.face([X+s*.075,SHEAVE[1],SHEAVE[2]],'x',s);for(let i=0;i<5;i++){const a=i*2*PI/5;q.disk('bore',[.17*Math.cos(a),.17*Math.sin(a),.001],'z',.045,.008,.002,14)}}
}
function pinion(f){
  const q=f.face([X-.345,DRUM[1]-.735,0],'x',-1);q.disk('steel/mid',O,'z',.115,.1,.01,20);q.disk('forged/dark',[0,0,.05],'z',.05,.1,.01,16)
  if(!far(f)){const t=fine(q);for(let i=0;i<10;i++)t.at(O,[0,0,i*PI/5]).plate('steel/mid','z',[[.1,-.03],[.155,-.014],[.155,.014],[.1,.03]],-.048,.048,0)}
}
// The brake band: it lies on the upper half of the inner flange and glows when the cable runs out under load.
function band(f){
  const o=f.at([X+.33,DRUM[1],DRUM[2]]),k=far(f)?6:f.lite?12:30,a0=-.15*PI,a1=.95*PI
  for(let i=0;i<k;i++){const a=a0+(a1-a0)*(i+.5)/k,w=2*(FLANGE+.03)*Math.sin((a1-a0)/k/2);o.at(O,[-a,0,0]).pad('steel/mid',[0,0,FLANGE+.028],.105,w+.004,.045,.008,0,'z')}
  const e=o.at(O,[-a0,0,0]);e.pad('forged/dark',[0,0,FLANGE+.09],.12,.08,.16,.016,.006)
}
// Rollers on both sides of the cable, on a block that wanders across with each turn of the drum.
function carriage(f){
  f.pad('forged/dark',[X,TOP-.09,.34],.24,.1,.14,.02,.01);f.pad('forged/dark',[X,TOP+.09,.34],.24,.08,.14,.02,.01)
  for(const s of [-1,1])f.disk('copper/bronze',[X+s*.075,TOP,.34],'y',.038,.12,.008,18)
  f.link('wire/steel',[X,TOP,DRUM[2]],[X,TOP,.36],LINE,.004,10)
}
function run(f){f.link('wire/steel',[X,TOP,.34],lead,LINE,.004,10)}

// ---- what slides back with a shot
function barrel(f){
  const lite=far(f),q=f.at([X,0,0])
  // Open from the chamber to the crown.
  pipe(q,'steel/mid',[[.17,1.7],[.3,1.5],[.31,1.9],[.275,1.98],[.268,2.94],[.3,2.98],[.36,3.04],[.36,3.22],[.32,MUZZLE],[.17,MUZZLE]],40,16)
  pipe(q,'bore',[[.15,1.7],[.172,1.7],[.172,3.28],[.15,3.28]],30)
  pipe(q,'soot/dark',[[.172,3.285],[.312,3.285],[.28,3.308],[.18,3.306]],36)
  pipe(q,'oxide',[[.35,3.07],[.369,3.07],[.369,3.19],[.35,3.19]],40)
  // Breech: one block, with the charge behind a screw plug.
  f.hull('haze','z',[[.72,X,.0,.56,.56,.12],[.82,X,.02,.68,.66,.14],[1.42,X,.02,.68,.66,.14],[1.56,X,.0,.6,.6,.18]],.02)
  f.disk('steel/mid',[X,0,.7],'z',.2,.1,.02,28);f.disk('copper/bronze',[X,0,.64],'z',.12,.06,.012,22)
  // Slits on both sides let the gas out once the harpoon has passed.
  for(const s of [-1,1]){
    const o=f.face([X+s*.34,.04,1.12],'x',s);o.pad('soot/dark',[0,0,.0],.44,.28,.03,.03,.006)
    if(!lite)for(let i=0;i<4;i++)o.at([(i-1.5)*.1,0,.02],[0,0,.0]).pad('bore',O,.045,.2,.012,.012,.002)
    // Lugs for the rods of the recoil cylinders.
    f.hull('forged/dark','z',[[1.4,X+s*.36,-.06,.18,.2,.04],[1.52,X+s*.36,-.06,.18,.2,.04]],.01);f.link('chrome',[X+s*.36,-.06,1.5],[X+s*.36,-.06,2.1],.045,.004,16)
  }
  if(lite)return
  eye(f,[X,.34,1.12],.62)
  for(const z of [2.1,2.24])f.disk('steel/mid',[X,0,z],'z',.275,.05,.01,36)
  ringOf(q.at([0,0,1.565]),O,.0,0);bolts(f.face([X,0,.72],'z',-1),[[-.2,.2],[.2,.2],[-.2,-.2],[.2,-.2]],0,.024)
}

// ---- the arm that brings the second harpoon
function arm(f){
  const [a,b]=RAM,[x,y]=TUBE,z=3.34,d=Math.hypot(x-a,y-b),t=Math.atan2(y-b,x-a)
  f.link('chrome',[a,b,1.8],[a,b,z],.06,.006,20)
  const q=f.at([a,b,z],[0,0,t])
  q.disk('forged/dark',O,'z',.13,.16,.02,26);q.disk('edge/steel',[0,0,.09],'z',.06,.03,.008,6)
  q.hull('haze','x',[[.06,0,0,.15,.12,.03],[d-.24,0,0,.12,.1,.025]],.01)
  // A claw of three quarters of a ring, open to the side that it swings away from.
  const n=9,open=.9,from=PI+0-(PI-open),step=2*(PI-open)/n
  for(let i=0;i<n;i++){const u=PI-(PI-open)+step*(i+.5),w=2*.215*Math.sin(step/2);q.at([d+.2*Math.cos(u),.2*Math.sin(u),0],[0,0,u]).pad(i%2?'steel/mid':'forged/dark',O,.055,w+.02,.12,.01,.004)}
}
