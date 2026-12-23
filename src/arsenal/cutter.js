// The cutting beam: a shipbreaker's torch, five metres long.
// From the back: a fan and a transformer, five capacitors for five burns, the pump, a core that heats up between
// fins, the focusing coils and the lens. While it charges, three cowl flaps lift off the core and let the heat
// out, three rams pull the prongs that guard the lens open like a beak, and the lens comes forward. The prongs
// shut once the beam is gone, the flaps when the core has steamed off.
import {cutter as numbers} from './numbers.js'
import {PI, O, shape, Shell, slab, smith, shoe, handle, umbilical, eye, cylinder, ringOf, bolts, stud, stencil, chevrons, counter, shutter, rails, pipe, far, fine, LAMP} from './gunsmith.js'

// Axis of the beam, the lens, and where the flaps and the prongs turn.
const X=-1.06,LENS=3.27,FLAP={z:2.1,r:.415,l:1.04},PRONG={z:3.2,r:.375},CELL=.24,BANK=.04,CANS=-1.27
// The pins of the prongs' levers, and how far the rams pull them back.
const LEVER={z:3.2,r:.575},SWING=.46,PULL=(LEVER.r-PRONG.r)*Math.sin(SWING),DEEP=.12
const around=(r,a,z)=>[X+r*Math.cos(a),r*Math.sin(a),z]
const FLAPS=[60,135,210].map(d=>d*PI/180),PRONGS=[90,210,330].map(d=>d*PI/180)
// The axis that swings something outwards. `way` is 1 for what lies in front of its hinge, -1 behind.
const out=(a,way)=>[-way*Math.sin(a),way*Math.cos(a),0]
const upright=(f,a)=>f.at([X,0,0],[0,0,a-PI/2])
const each=(list,name,make)=>Object.fromEntries(list.map((a,i)=>[name+'.'+i,make(a,i)]))
const strip=f=>f.face([-1.53,.545,BANK],'x',-1).at(O,[-PI/4,0,0])

export default smith(numbers,{
  finishes:{
    'ceramic/rubber':[0x5b3323,.02,.16],can:[0x4d534d,.35,.5],cage:[0x2b2d31,.25,.55],'tool/nickel':[0x968d80,.4,.48],'blued/frame':[0x3d4458,.8,.34],
    'copper/bronze':[0x9c6142,.85,.32],'core/ember':[0x2a2321,.75,.5],'lens/ember':[0x1d1613,.8,.1]
  },
  muzzle:[X,0,LENS+.06],tip:'lens',
  vents:FLAPS.map(a=>around(.5,a,1.06)),
  joints:{
    nose:{at:[X,0,PRONG.z-.15]},
    ...each(FLAPS,'flap',a=>({at:around(FLAP.r,a,FLAP.z),spin:{axis:out(a,-1),by:{flaps:.3}}})),
    ...each(PRONGS,'prong',a=>({parent:'nose',at:around(PRONG.r,a,PRONG.z),spin:{axis:out(a,1),by:{claws:SWING}}})),
    rams:{parent:'nose',at:[X,0,LEVER.z],move:{z:{claws:-PULL}}},
    lens:{parent:'nose',at:[X,0,LENS],move:{z:{claws:DEEP}}},
    fan:{at:[X+.02,0,-1.6],spin:{axis:[0,0,1],by:{spun:26,burn:9}}},
    counter:{at:[-1.53,.545,BANK],move:{z:{used:LAMP}}}
  },
  // `raise` sinks while the clock of the burst takes over, so neither may count twice.
  signals:{
    claws:at=>Math.min(1,at('raise')+at('open')),flaps:at=>Math.min(1,at('raise')+at('case')),
    heat:at=>Math.max(.68*at('raise'),.86*at('load')),light:at=>Math.min(1,Math.max(.82*at('raise'),at('burn'),.8*at('load')))
  },
  heats:{core:'heat',lens:'light'},
  parts:{
    body:{draw:body,hit:[{box:[[-1.02,.02,-.45],[1.05,1.1,2.4]]},{box:[[X+.02,-.06,1.95],[.95,1,2.4]]},{box:[[X,0,3.75],[.8,.8,1.2]]}]},
    ...each(FLAPS,'flap',(a,i)=>({joint:'flap.'+i,draw:f=>flap(upright(f,a),i)})),
    ...each(PRONGS,'prong',(a,i)=>({joint:'prong.'+i,draw:f=>prong(upright(f,a))})),
    core:{draw:f=>f.disk('core/ember',[X,0,1.56],'z',.27,1.1,.006,f.lite?14:28)},
    rams:{joint:'rams',draw:f=>PRONGS.forEach(a=>pull(upright(f,a)))},
    lens:{joint:'lens',draw:f=>lens(f.at([X,0,LENS-DEEP]))},
    fan:{joint:'fan',draw:fan},
    counter:{joint:'counter',draw:f=>shutter(strip(f).flip(-1),5)}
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
  for(let i=0,n=f.lite?5:8;i<n;i++)f.hull('graphite','z',[[-1.42+i*.66/(n-1)-.018,X+.02,0,.93,.93,.13],[-1.42+i*.66/(n-1)+.018,X+.02,0,.93,.93,.13]],f.lite?0:.008)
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
  f.hull('cage','z',[[-.72,-.9,-.03,.4,.68,.05],[.74,-.9,-.03,.4,.68,.05]],.012)
  f.hull('steel/mid','z',[[-.735,-1.2,-.42,.62,.12,.03],[.755,-1.2,-.42,.62,.12,.03]],.012)
  // Canopy with the counter, on three posts.
  f.hull('cage','z',[[-1.5,-1.44,.47,.1,.1,.03],[-1.42,-1.47,.5,.17,.15,.05],[.7,-1.47,.5,.17,.15,.05],[.8,-1.44,.47,.1,.1,.03]],.01)
  for(const z of [-1.32,-.86])f.hull('steel/mid','y',[[.3,-1.45,z,.1,.12,.02],[.46,-1.47,z,.1,.12,.02]],.008)
  for(const z of [-.62,.7])f.hull('cage','y',[[-.4,-1.47,z,.07,.1,.02],[.45,-1.47,z,.07,.1,.02]],.008)
  f.hull('steel/mid','x',[[-1.46,.62,.44,.1,.07,.02],[-.75,.62,.36,.1,.07,.02]],.008);f.hull('steel/mid','x',[[-1.46,-.58,.44,.1,.07,.02],[-.75,-.58,.36,.1,.07,.02]],.008)
  const c=strip(f);counter(c,5);rails(c.flip(-1),5)
  for(let i=0;i<5;i++){
    const z=BANK+(i-2)*CELL,q=f.at([CANS,0,z])
    q.turn('can',O,'y',[[0,-.37],[.106,-.37],[.106,-.33],[.098,-.325],[.098,.08],[.106,.085],[.106,.125],[.1,.132],[0,.132]],f.lite?10:28)
    if(far(f))continue
    // Insulator: three skirts.
    const skirts=[.17,.215,.26].flatMap(y=>[[.034,y-.022],[.066,y-.012],[.066,y-.004],[.034,y+.012]])
    q.turn('ceramic/rubber',O,'y',f.lite?[[0,.13],[.045,.13],[.062,.165],[.036,.19],[.056,.22],[.032,.25],[.03,.29],[0,.29]]:[[0,.13],[.046,.13],...skirts,[.034,.29],[0,.29]],f.lite?8:24)
    q.disk('copper/bronze',[0,.315,0],'y',.03,.06,.006,14)
    // A dark clamp, and the label over it.
    q.disk('dark',[0,-.17,0],'y',.111,.055,.005,f.lite?10:28);q.pad('stencil',[-.095,-.05,0],.12,.06,.012,.008,.003,'x')
    if(f.lite)continue
    q.disk('nickel',[0,.35,0],'y',.022,.03,.004,6);for(const y of [-.062,-.038])q.pad('ink',[-.102,y,0],.09,.012,.004,.002,.0008,'x')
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
  for(let i=0,m=lite?9:11;i<m;i++){const z=1.09+i*.96/(m-1);f.turn('soot/dark',[X,0,z],'z',lite?[[.358,-.025],[.358,.025]]:[[.35,-.025],[.358,-.017],[.358,.017],[.35,.025]],n)}
  for(const a of [97,172,247])if(!far(f)){const p=a*PI/180;f.link('dark',around(.35,p,1.0),around(.35,p,2.1),.022,.004,10)}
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

// Focusing coils, the rams, and the ring that carries the prongs.
function head(f){
  const lite=f.lite,n=lite?20:36,g=fine(f),wind=lite?[-.06,-.021,.018]:[-.058,-.028,.002,.032],w=lite?.036:.024
  f.turn('cast/frame',[X,0,0],'z',[[0,2.295],[.33,2.295],[.33,2.9],[.25,2.92],[.25,3.13],[0,3.13]],n)
  for(const z of [2.4,2.585,2.77]){
    if(far(f))f.turn('copper/bronze',[X,0,0],'z',[[.3,z-.06],[.385,z-.06],[.385,z+.06],[.3,z+.06]],n)
    else g.turn('copper/bronze',[X,0,0],'z',[[.3,z-.062],...wind.flatMap(d=>[[.36,z+d-.001],[.388,z+d+.008],[.388,z+d+w-.006]]),[.3,z+.062]],n)
    g.hoop('cast/frame',[X,0,z+.0925],'z',.415,.3,.05,lite?0:.01,n)
  }
  g.hoop('cast/frame',[X,0,2.305],'z',.415,.3,.05,lite?0:.01,n)
  // One ram for each prong, on two saddles.
  for(const a of PRONGS){
    const u=upright(f,a);cylinder(u,[0,LEVER.r-.012,2.3],[0,LEVER.r-.012,2.8],.062,{ports:0})
    for(const z of [2.41,2.68])u.hull('steel/mid','y',[[.38,0,z,.16,.07,.015],[LEVER.r-.05,0,z,.1,.07,.015]],.008)
  }
  // Spider with the hinges.
  pipe(f.at([X,0,0]),'steel/mid',[[.215,3.1],[.3,3.1],[.33,3.13],[.33,3.25],[.31,3.28],[.215,3.28]],36)
  for(const a of PRONGS){
    const u=upright(f,a)
    for(const x of [-.155,.155])u.plate('steel/mid','x',[[3.11,.27],[3.11,.4],[3.15,.44],[3.25,.44],[3.29,.4],[3.29,.27]],x-.03,x+.03,.008)
    u.disk('dark',[0,PRONG.r,PRONG.z],'x',.042,.42,.008,18)
    if(!lite)for(const s of [-1,1])u.disk('cast/frame',[s*.205,PRONG.r,PRONG.z],'x',.06,.03,.008,6)
  }
  f.hoop('nickel',[X,0,LENS-.01],'z',.262,.213,.07,.012,n)
}
// Rods out of the rams, each with a fork round the lever of its prong.
function pull(f){
  const {z,r}=LEVER
  f.link('chrome',[0,r-.012,2.55],[0,r-.012,z-.09],.034,.004,14)
  f.hull('steel/mid','z',[[z-.15,0,r-.012,.09,.075,.02],[z-.07,0,r-.012,.15,.075,.02]],.008)
  if(far(f))return
  for(const s of [-1,1])f.plate('steel/mid','x',[[z-.09,r-.05],[z-.09,r+.035],[z+.03,r+.035],[z+.05,r+.01],[z+.05,r-.03],[z+.03,r-.05]],s*.057-.015,s*.057+.015,.005)
  f.disk('nickel',[0,r-.008,z],'x',.024,.17,.004,10)
}
// The lens: dark glass in a hot ring, behind six vanes. Its frame ends at the middle of the glass.
function lens(f){
  const n=f.lite?16:36
  f.turn('lens/ember',O,'z',[[0,-.13],[.13,-.13],[.13,-.02],[.105,.02],[.055,.045],[0,.052]],n)
  f.turn('core/ember',O,'z',[[0,-.14],[.205,-.14],[.205,-.06],[.13,-.035],[0,-.035]],n)
  if(!far(f))for(let i=0;i<6;i++)f.at(O,[0,0,i*PI/3+PI/6]).plate('soot/dark','x',[[-.12,.06],[.075,.06],[.06,.12],[-.005,.208],[-.12,.208]],-.02,.02,.006)
}
// Drawn with the prong on top: x across, y away from the beam. Two cheeks with an opening, tied by pins, that
// carry the electrode between them, and a solid tip.
function prong(f){
  const top=[[3.14,.395],[3.16,.44],[3.24,.49],[3.4,.51],[3.66,.472],[3.93,.38],[3.93,.303],[3.83,.34],[3.79,.375],[3.45,.435],[3.4,.405]]
  const under=[[3.14,.385],[3.4,.395],[3.44,.36],[3.79,.302],[3.83,.33],[3.93,.293],[3.93,.21],[3.66,.27],[3.4,.295],[3.29,.35],[3.15,.352]]
  if(far(f))f.hull('tool/nickel','z',[[3.12,0,.4,.22,.09,.02],[3.4,0,.4,.24,.2,.05],[3.9,0,.29,.23,.16,.04]],.01)
  else for(const s of [-1,1])for(const half of [top,under])f.plate('tool/nickel','x',half,s*.095-.025,s*.095+.025,.008)
  const tip=new Shell('z',[[3.87,shape(.17,.16,.04).map(([x,y])=>[x,y+.293])],[3.945,shape(.25,.18,.05).map(([x,y])=>[x,y+.275])],[4.06,shape(.22,.17,.05).map(([x,y])=>[x,y+.238])],[4.3,shape(.12,.12,.03).map(([x,y])=>[x,y+.115])],[4.4,shape(.06,.06,.015).map(([x,y])=>[x,y+.055])]])
  tip.piece(f,'blued/frame',3.87,4.13,{bevel:.01}).piece(f,'soot/dark',4.14,4.4,{bevel:.008})
  // The lever that the ram pulls, a yellow guard across both cheeks, and the electrode.
  f.plate('steel/mid','x',[[3.13,.41],[3.155,.6],[3.175,.62],[3.225,.62],[3.245,.6],[3.36,.49],[3.36,.41]],-.036,.036,.008)
  f.hull('hazard','z',[[3.39,0,.522,.2,.035,.012],[3.46,0,.518,.27,.045,.015],[3.68,0,.478,.26,.045,.015],[3.75,0,.455,.18,.035,.012]],.008)
  if(far(f))return
  f.hose('copper/bronze',[[0,.36,3.24],[0,.355,3.5],[0,.31,3.78],[0,.2,3.99],[0,.075,4.26]],.036)
  for(const [z,y] of [[3.38,.4],[3.87,.3]])f.disk('dark',[0,y,z],'x',.034,.27,.006,12)
  f.disk('steel/mid',[0,PRONG.r,PRONG.z],'x',.062,.235,.01,16)
  if(f.lite)return
  for(const z of [3.52,3.62])for(const x of [-.08,.08])stud(f.at([x,.54-(z-3.46)*.18,z],[-PI/2+.18,0,0]),0,0,0,.018)
  for(const x of [-1,1])f.hose('nickel',[[x*.045,.44,3.3],[x*.045,.44,3.5],[x*.045,.38,3.75],[x*.04,.33,3.9]],.012)
  for(const z of [3.99,4.09])tip.band(f,'cast/frame',z-.014,z+.014,.008,.003)
}
// Cowl flap, drawn on top of the core, hinged at its front edge.
function flap(f,i){
  // The first one keeps clear of the beam on its lower side, the last one of the coolant bottle.
  const {z,l}=FLAP,[ccw,cw]=[[.64,.55],[.64,.64],[.6,.64]][i]
  const arc=(r,k)=>Array.from({length:6},(_,j)=>{const a=PI/2+ccw+k-j*(ccw+cw+2*k)/5;return [r*Math.cos(a),r*Math.sin(a)]})
  const skin=(mat,r,t,z0,z1,b,k=0)=>f.plate(mat,'z',[...arc(r+t,k),...arc(r,k).reverse()],z0,z1,b)
  skin('hazard',.395,.045,z-l,z-.06,.01);skin('cast/frame',.378,.02,z-l+.03,z-.03,.005,-.03)
  skin('cast/frame',.432,.018,z-l-.006,z-l+.1,.004,.008)
  // Two straps with knuckles round the pin.
  for(const x of [-.09,.09]){
    f.hull('steel/mid','z',[[z-.33,x,.44,.07,.04,.01],[z-.004,x,.431,.086,.06,.01]],.007);f.disk('steel/mid',[x,FLAP.r,z],'x',.052,.09,.006,14)
    stud(f.face([x,.468,z-.21],'y'),0,0,0,.032)
  }
  f.disk('dark',[0,FLAP.r,z],'x',.024,.44,.004,12);for(const s of [-1,1])f.disk('cast/frame',[s*.214,FLAP.r,z],'x',.044,.035,.006,6)
  if(far(f))return
  // Two louvres down the middle, open to the back.
  for(const v of [-.62,-.46])f.hull('hazard','z',[[z+v-.05,0,.448,.2,.05,.012],[z+v+.06,0,.436,.17,.02,.006]],.006).pad('bore',[0,.452,z+v-.052],.15,.028,.006,.004,.001)
  if(f.lite)return
  for(const s of [-1,1]){const g=f.at([0,0,z-l/2],[0,0,s*.36]).face([0,.437,0],'y');bolts(g,[[0,.36],[0,-.38],[0,0]],.0,.02);chevrons(g,[0,.21,.0],.12,.1,2)}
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
