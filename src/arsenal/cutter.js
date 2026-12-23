// The cutting beam: a shipbreaker's torch, five metres long.
// From the back: a fan and a transformer, five capacitors for five burns, the pump, a glowing core of fins,
// the focusing coils and the lens. While it charges, three cowl flaps lift off the core and let the heat out,
// and the three prongs that guard the lens spring open like a beak. They stay open as long as it burns.
import {cutter as numbers} from './numbers.js'
import {PI, O, shape, Shell, slab, edges, smith, shoe, handle, umbilical, armoured, eye, cylinder, ringOf, bolts, rail, plaque, stud, stencil, chevrons, counter, shutter, rails, pipe, far} from './gunsmith.js'

// Axis of the beam, the lens, and where the flaps and the prongs turn.
const X=-1.06,LENS=3.27,FLAP={z:2.1,r:.415,l:1.04},PRONG={z:3.2,r:.375},CELL=.24,BANK=.04,CANS=-1.27
const around=(r,a,z)=>[X+r*Math.cos(a),r*Math.sin(a),z]
const FLAPS=[60,135,210].map(d=>d*PI/180),PRONGS=[90,210,330].map(d=>d*PI/180)
// The axis that swings something outwards. `way` is 1 for what lies in front of its hinge, -1 behind.
const out=(a,way)=>[-way*Math.sin(a),way*Math.cos(a),0]
const upright=(f,a)=>f.at([X,0,0],[0,0,a-PI/2])
const each=(list,name,make)=>Object.fromEntries(list.map((a,i)=>[name+'.'+i,make(a,i)]))
const strip=f=>f.face([-1.53,.545,BANK],'x',-1).at(O,[-PI/4,0,0])

export default smith(numbers,{
  finishes:{
    'ceramic/rubber':[0xa79c86,.02,.3],can:[0x4d534d,.35,.5],ember:[0x2a0d05,.2,.6,0xff4510,2.6],lens:[0xffc48c,.05,.14,0xff7a24,5]
  },
  muzzle:[X,0,LENS+.06],
  vents:FLAPS.map(a=>around(.5,a,1.06)),
  joints:{
    ...each(FLAPS,'flap',a=>({at:around(FLAP.r,a,FLAP.z),spin:{axis:out(a,-1),by:{raise:.3,burn:.3}}})),
    ...each(PRONGS,'prong',a=>({at:around(PRONG.r,a,PRONG.z),spin:{axis:out(a,1),by:{raise:.46,burn:.46}}})),
    collar:{at:[X,0,2.98],move:{z:{raise:.085,burn:.085}}},
    fan:{at:[X+.02,0,-1.6],spin:{axis:[0,0,1],by:{spun:26,burn:9}}},
    counter:{at:[-1.53,.545,BANK],move:{z:{used:CELL}}}
  },
  parts:{
    body:{draw:body,hit:[{box:[[-1.02,.02,-.45],[1.05,1.1,2.4]]},{box:[[X+.02,-.06,1.95],[.95,1,2.4]]},{box:[[X,0,3.75],[.8,.8,1.2]]}]},
    ...each(FLAPS,'flap',(a,i)=>({joint:'flap.'+i,draw:f=>flap(upright(f,a),i)})),
    ...each(PRONGS,'prong',(a,i)=>({joint:'prong.'+i,draw:f=>prong(upright(f,a))})),
    collar:{joint:'collar',draw:collar},
    fan:{joint:'fan',draw:fan},
    counter:{joint:'counter',draw:f=>shutter(strip(f).flip(-1),5,{pitch:CELL})}
  }
})

function body(f,fit){
  shoe(f,-.46)
  spine(f);transformer(f);bank(f);pump(f);head(f)
  umbilical(f,fit,[-.6,-.42,-.72])
  if(fit)handle(f,fit,-.5)
}

// The beam that everything hangs on, on the side of the arm.
function spine(f){
  f.hull('cast/frame','z',[[-1.3,-.6,-.02,.24,.5,.05],[-1.18,-.59,-.02,.27,.6,.05],[1.7,-.59,-.02,.27,.6,.05],[2.12,-.62,0,.2,.36,.05]],.014)
  f.hull('steel/mid','z',[[-1.0,-.6,-.37,.3,.12,.03],[2.0,-.6,-.37,.3,.12,.03]],.012)
  if(f.lite)return
  const p=f.face([-.455,0,0],'x').flip(-1)
  for(const z of [-.92,-.66,.62,.96,1.3])p.pad('steel/mid',[z,-.02,.004],.05,.5,.03,.012,.005)
  bolts(p,[[-.8,.2],[-.8,-.22],[.79,.2],[.79,-.22],[1.13,.2],[1.13,-.22],[1.5,.2],[1.5,-.22]],0,.026)
}

// Coils in an oil bath, with fins outside and a fan behind.
function transformer(f){
  f.hull('cast/frame','z',[[-1.56,X+.02,0,.8,.8,.12],[-1.48,X+.02,0,.86,.86,.12],[-.8,X+.02,0,.86,.86,.12],[-.7,X+.02,0,.78,.76,.12]],.016)
  for(let i=0,n=f.lite?5:8;i<n;i++)f.hull('graphite','z',[[-1.42+i*.66/(n-1)-.018,X+.02,0,.93,.93,.13],[-1.42+i*.66/(n-1)+.018,X+.02,0,.93,.93,.13]],.008)
  // Shroud of the fan.
  f.hoop('steel/mid',[X+.02,0,-1.6],'z',.41,.355,.16,.014,f.lite?18:40)
  const r=f.face([X+.02,0,-1.56],'z',-1)
  r.disk('bore',[0,0,.0],'z',.35,.03,.005,30)
  for(let i=0;i<4;i++){const a=i*PI/2+PI/4;f.link('steel/mid',[X+.02+.12*Math.cos(a),.12*Math.sin(a),-1.685],[X+.02+.39*Math.cos(a),.39*Math.sin(a),-1.665],.017,.004,8)}
  f.disk('cast/frame',[X+.02,0,-1.69],'z',.13,.05,.012,24);r.disk('hazard',[0,0,.158],'z',.07,.012,.004,6)
  if(!f.lite){for(const k of [.2,.29])f.hoop('steel/mid',[X+.02,0,-1.675],'z',k+.009,k-.009,.018,.004,32);ringOf(f.face([X+.02,0,-1.68],'z',-1),[0,0,0],.383,12,.018,.13)}
  // Yellow covers: the number outside, the name on top.
  const o=f.face([-1.525,0,0],'x',-1)
  slab(o,'hazard',[[-1.46,-.34],[-1.46,.18],[-1.34,.3],[-.8,.3],[-.72,.22],[-.72,-.24],[-.82,-.34]],{t:.055,c:.026,b:.007})
  stencil(o,'05',[-1.09,-.01,0],.4);bolts(o,[[-1.4,-.28],[-1.4,.14],[-.78,.24],[-.78,-.24]],0,.026)
  if(!f.lite)chevrons(o,[-1.09,-.27,0],.44,.045,8)
  const t=f.face([X+.09,.49,-1.09],'y').at(O,[0,0,PI])
  slab(t,'hazard',shape(.58,.62,.08),{t:.056,c:.022,b:.006});stencil(t,'CUTTER',[0,.12,0],.15)
  if(!f.lite){chevrons(t,[0,-.03,0],.42,.05,8);bolts(t,[[-.24,-.26],[.24,-.26],[-.24,.26],[.24,.26]],0,.02)}
  eye(f,[X+.09,.47,-.86],.75)
  f.link('steel/mid',[X+.02,-.44,-1.3],[X+.02,-.44,-.9],.05,.01,14)
}

// Five capacitors in a cage, one for each burn. Their terminals stand on ribbed insulators.
function bank(f){
  f.hull('cast/frame','z',[[-.72,-.9,-.03,.4,.68,.05],[.74,-.9,-.03,.4,.68,.05]],.012)
  f.hull('steel/mid','z',[[-.735,-1.2,-.42,.62,.12,.03],[.755,-1.2,-.42,.62,.12,.03]],.012)
  // Canopy with the counter, on three posts.
  f.hull('cast/frame','z',[[-1.84,-1.47,.5,.17,.15,.05],[.7,-1.47,.5,.17,.15,.05],[.8,-1.44,.47,.1,.1,.03]],.01)
  for(const z of [-.62,.7])f.hull('steel/mid','y',[[-.4,-1.47,z,.07,.1,.02],[.45,-1.47,z,.07,.1,.02]],.008)
  f.hull('steel/mid','x',[[-1.46,.62,.44,.1,.07,.02],[-.75,.62,.36,.1,.07,.02]],.008);f.hull('steel/mid','x',[[-1.46,-.58,.44,.1,.07,.02],[-.75,-.58,.36,.1,.07,.02]],.008)
  const c=strip(f);counter(c,5,{pitch:CELL});rails(c.flip(-1),5,{pitch:CELL})
  for(let i=0;i<5;i++){
    const z=BANK+(i-2)*CELL,q=f.at([CANS,0,z])
    q.turn('can',O,'y',[[0,-.37],[.108,-.37],[.108,-.33],[.1,-.325],[.1,.08],[.108,.085],[.108,.12],[.085,.135],[0,.135]],f.lite?10:28)
    if(far(f))continue
    // Insulator: three skirts.
    const skirts=[.17,.215,.26].flatMap(y=>[[.034,y-.022],[.066,y-.012],[.066,y-.004],[.034,y+.012]])
    q.turn('ceramic/rubber',O,'y',f.lite?[[0,.13],[.06,.13],[.05,.29],[0,.29]]:[[0,.13],[.046,.13],...skirts,[.034,.29],[0,.29]],f.lite?8:24)
    q.disk('copper/bronze',[0,.315,0],'y',.03,.06,.006,14)
    if(f.lite)continue
    q.disk('nickel',[0,.35,0],'y',.022,.03,.004,6)
    q.hoop('dark',[0,-.12,0],'y',.112,.098,.03,.004,28);q.pad('stencil',[-.101,-.02,0],.1,.07,.012,.008,.003,'x')
    // Lower guard bar sits in clips.
    f.pad('cast/frame',[-1.45,-.2,z],.05,.05,.06,.01,.004)
  }
  f.pad('copper/bronze',[CANS,.335,BANK],.06,.018,4*CELL+.12,.006,.003)
  for(const y of f.lite?[-.2]:[-.2,-.03])f.link('steel/mid',[-1.47,y,-.62],[-1.47,y,.7],.022,.004,10)
  // Three cables from the bus bar to the pump.
  if(!far(f))for(const k of [-1,0,1])f.hose(k?'rubber':'copper/bronze',[[CANS+.05,.34,.52+k*.05],[-1.12+k*.05,.42,.62],[X+k*.1,.47+.03*k*k,.76],[X+k*.13,.45,.86],[X+k*.13,.4,.92]],.03)
}

// The pump, the hot core with its fins, and the coolant under it.
function pump(f){
  const lite=f.lite,n=lite?16:36
  f.turn('cast/frame',[X,0,0],'z',[[0,.68],[.3,.68],[.4,.74],[.43,.78],[.43,.98],[.4,1.02],[0,1.02]],n)
  if(!lite){f.hoop('steel/mid',[X,0,.88],'z',.448,.42,.07,.008,40);ringOf(f.face([X,0,.74],'z',-1),[0,0,.012],.36,14,.02,.1)}
  f.disk('ember',[X,0,1.56],'z',.3,1.1,.006,lite?12:28)
  for(let i=0,m=lite?6:8;i<m;i++){const z=1.09+i*.96/(m-1);f.disk('soot/dark',[X,0,z],'z',.358,.045,.012,n)}
  for(const a of [100,172])if(!far(f)){const p=a*PI/180;f.link('nickel',around(.3,p,1.0),around(.3,p,2.1),.022,.004,10)}
  // Front ring that the flaps hang on.
  f.turn('steel/mid',[X,0,0],'z',[[.2,2.08],[.4,2.08],[.4,2.15],[.455,2.17],[.455,2.27],[.43,2.3],[.2,2.3]],n)
  if(!lite)ringOf(f.face([X,0,2.3],'z'),[0,0,-.002],.425,16,.018)
  for(const a of FLAPS){const g=upright(f,a);for(const x of [-.17,.17])g.hull('steel/mid','z',[[2.05,x,.41,.05,.1,.02],[2.2,x,.43,.05,.1,.02]],.006)}
  // Coolant bottle in two straps, with a pipe at each end.
  const y=-.585
  f.turn('nickel',[X-.02,y,0],'z',[[0,-.36],[.07,-.35],[.13,-.3],[.155,-.22],[.155,1.5],[.13,1.58],[.07,1.63],[0,1.64]],lite?10:28)
  for(const z of [-.1,.6,1.28]){f.hoop('cast/frame',[X-.02,y,z],'z',.172,.15,.07,.006,lite?10:28);f.hull('cast/frame','y',[[-.47,X-.02,z,.16,.08,.02],[z>.7?-.36:-.4,X-.02,z,.2,.08,.02]],.008)}
  f.hull('cast/frame','z',[[1.02,X+.02,-.39,.4,.08,.02],[2.12,X+.02,-.39,.4,.08,.02]],.01)
  if(!lite){f.hose('copper/bronze',[[X-.02,y,1.62],[X-.02,y,1.76],[X-.03,y+.04,1.9],[X-.05,-.46,2.1],[X-.06,-.41,2.2]],.032);f.disk('cast/frame',[X-.02,y,1.66],'z',.05,.06,.01,6)
    f.hose('copper/bronze',[[X-.02,y,-.34],[X-.02,y,-.46],[X-.02,-.5,-.58],[X-.02,-.4,-.68]],.032);chevrons(f.face([X-.176,y,.25],'x',-1),[0,0,0],.4,.05,6,'hazard')}
}

// Focusing coils, the lens, and the ring that carries the prongs.
function head(f){
  const lite=f.lite,n=lite?16:36
  f.turn('cast/frame',[X,0,0],'z',[[0,2.295],[.33,2.295],[.33,2.9],[.25,2.92],[.25,3.13],[0,3.13]],n)
  for(const z of [2.4,2.585,2.77]){
    f.turn('copper/bronze',[X,0,0],'z',lite?[[.3,z-.06],[.385,z-.06],[.385,z+.06],[.3,z+.06]]:[[.3,z-.06],...[0,1,2,3].flatMap(i=>[[.372,z-.058+i*.03],[.386,z-.05+i*.03],[.386,z-.038+i*.03],[.372,z-.03+i*.03]]),[.3,z+.062]],n)
    f.hoop('cast/frame',[X,0,z+.0925],'z',.415,.3,.05,.01,n)
  }
  f.hoop('cast/frame',[X,0,2.305],'z',.415,.3,.05,.01,n)
  for(const a of [30,150,270])upright(f,a*PI/180).hull('steel/mid','z',[[2.27,0,.415,.12,.07,.02],[2.9,0,.415,.12,.07,.02]],.01)
  // Spider with the hinges.
  pipe(f.at([X,0,0]),'steel/mid',[[.215,3.1],[.3,3.1],[.33,3.13],[.33,3.25],[.31,3.28],[.215,3.28]],36)
  for(const a of PRONGS){
    const g=upright(f,a)
    for(const x of [-.155,.155])g.plate('steel/mid','x',[[3.11,.27],[3.11,.4],[3.15,.44],[3.25,.44],[3.29,.4],[3.29,.27]],x-.03,x+.03,.008)
    g.disk('nickel',[0,PRONG.r,PRONG.z],'x',.042,.42,.008,18)
    if(!lite)for(const s of [-1,1])g.disk('cast/frame',[s*.205,PRONG.r,PRONG.z],'x',.06,.03,.008,6)
  }
  f.hoop('nickel',[X,0,LENS-.01],'z',.262,.213,.07,.012,n)
  f.turn('lens',[X,0,0],'z',[[0,LENS-.16],[.209,LENS-.16],[.209,LENS-.09],[.16,LENS-.045],[.08,LENS-.02],[0,LENS-.012]],lite?12:32)
}
// Slides on the neck of the head and pushes the short arms of the prongs.
function collar(f){
  f.turn('nickel',[X,0,0],'z',[[.255,2.93],[.34,2.93],[.355,2.945],[.355,2.965],[.3,2.975],[.3,3.0],[.355,3.01],[.355,3.03],[.34,3.045],[.255,3.045]],f.lite?14:36)
}
// Drawn with the prong on top: x across, y away from the beam.
function prong(f){
  const s=new Shell('z',[[3.05,shape(.16,.12,.03).map(([x,y])=>[x,y+.36])],[3.18,shape(.22,.2,.05).map(([x,y])=>[x,y+.385])],[3.4,shape(.34,.22,.07).map(([x,y])=>[x,y+.4])],[3.72,shape(.33,.2,.07).map(([x,y])=>[x,y+.36])],[4.02,shape(.23,.17,.05).map(([x,y])=>[x,y+.25])],[4.3,shape(.12,.12,.03).map(([x,y])=>[x,y+.115])],[4.4,shape(.06,.06,.015).map(([x,y])=>[x,y+.055])]])
  s.piece(f,'steel/mid',3.05,3.9,{bevel:.012}).piece(f,'soot/dark',3.915,4.4,{bevel:.008})
  const e=edges(s)
  // Bolted wear plate, a pipe down the back, and the electrode on the inside.
  s.on(f,e.up,3.56,.5).plate('hazard','z',[[-.09,-.13],[-.1,.1],[-.06,.16],[.06,.16],[.1,.1],[.09,-.13]],-.02,.018,.006)
  if(!far(f))f.hose('copper/bronze',[[0,.31,3.32],[0,.285,3.5],[0,.25,3.75],[0,.172,4.02],[0,.07,4.27]],.026)
  if(f.lite)return
  for(const [z,u] of [[3.47,.3],[3.47,.7],[3.65,.3],[3.65,.7]])stud(s.on(f,e.up,z,u,.018),0,0,0,.018)
  for(const x of [-1,1])f.hose('nickel',[[x*.1,.47,3.24],[x*.13,.5,3.36],[x*.125,.47,3.6],[x*.1,.42,3.8],[x*.07,.33,3.98]],.014)
  for(const z of [3.84,3.98])s.band(f,'cast/frame',z-.018,z+.018,.01,.004)
}
// Cowl flap, drawn on top of the core, hinged at its front edge.
function flap(f,i){
  const {z,l}=FLAP,half=.55,arc=(r,half)=>Array.from({length:5},(_,k)=>{const a=PI/2+half-k*half/2;return [r*Math.cos(a),r*Math.sin(a)]})
  const skin=(mat,r,t,z0,z1,b,k=0)=>f.plate(mat,'z',[...arc(r+t,half+k),...arc(r,half+k).reverse()],z0,z1,b)
  skin('hazard',.395,.045,z-l,z-.06,.01);skin('cast/frame',.378,.02,z-l+.03,z-.03,.005,-.03)
  skin('cast/frame',.432,.018,z-l-.006,z-l+.1,.004,.012)
  for(const x of [-.105,.105])f.hull('steel/mid','z',[[z-.24,x,.44,.045,.03,.01],[z-.02,x,.425,.045,.06,.01]],.006)
  f.disk('nickel',[0,FLAP.r,z],'x',.024,.4,.004,12)
  if(far(f))return
  // Slots down the middle, and the number on the one that looks outwards.
  const top=f.face([0,.441,z-l/2],'y')
  for(const v of [-.3,-.2,-.1])top.pad('bore',[0,-v-.02,0],.15,.04,.012,.018,.003)
  if(f.lite)return
  for(const s of [-1,1]){const g=f.at([0,0,z-l/2],[0,0,s*.412]).face([0,.429,0],'y');bolts(g,[[0,.36],[0,-.38],[0,0]],.0,.02);chevrons(g,[0,.21,.0],.12,.1,2)}
  // Return spring under the skin.
  f.hose('nickel',[[0,.375,z-.62],[0,.35,z-.4],[0,.37,z-.1]],.016)
}
function fan(f){
  const c=[X+.02,0,-1.6],n=f.lite?6:9
  f.disk('steel/mid',c,'z',.1,.1,.016,20)
  for(let i=0;i<n;i++){
    const g=f.at(c,[0,0,i*2*PI/n]).at([0,.21,0],[0,.62,0])
    g.plate('nickel','z',[[-.045,-.125],[.045,-.125],[.085,.1],[.05,.13],[-.075,.125]],-.008,.008,.004)
  }
}
