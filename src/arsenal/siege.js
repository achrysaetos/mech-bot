// The siege tube: a rocket as long as a truck, in a tube that is open at both ends when it fires.
// While it charges, the locking ring turns its hooks off the lid, a ram flips the lid up, the two doors of the
// venturi swing open behind and the sight rises. The rocket goes out in front and its blast out of the back,
// which leaves the bell glowing.
import {siege as numbers} from './numbers.js'
import {MathUtils} from 'three'
import {PI, O, shape, slab, smith, shoe, handle, umbilical, eye, cylinder, ringOf, bolts, plaque, stud, stencil, chevrons, counter, shutter, rails, pipe, far, fine} from './gunsmith.js'

const {smoothstep}=MathUtils
const X=-1.13,BORE=.45,WALL=.53,CLAD=.6,MUZZLE=4.66,TAIL=-2.16,LAMPS=[.3,.2]
const LID=[X,.72,MUZZLE+.04],OPEN=2.3,DOOR=.665
// The horn on the pin of the lid: how long it is, and how far forward it leans while the lid is shut.
const HORN=.16,LEAN=1.15,ROD=[X,LID[1]+.1,LID[2]+HORN*Math.sin(LEAN)]
const at=(f,z=0)=>f.at([X,0,z])
// Eight-sided outline with its flats r away from the axis, from corner a to corner b.
const flats=(r,a=0,b=8)=>Array.from({length:b-a+(b-a<8)},(_,i)=>{const w=PI/8+(a+i)*PI/4;return [r/Math.cos(PI/8)*Math.cos(w),r/Math.cos(PI/8)*Math.sin(w)]})
// Frame on one of the flats: 0 looks inboard, 2 up and 4 outwards.
const flat=(f,k,z,r=CLAD)=>f.at([X+r*Math.cos(k*PI/4),r*Math.sin(k*PI/4),z],[0,0,k*PI/4]).face(O,'x').at(O,[0,0,k>2&&k<6?PI:0])
const strip=f=>flat(f,3,-.98,.705).at(O,[0,0,PI])
const n=(f,k=40)=>f.lite?(far(f)?12:20):k

// How much metal the finishes of the bell have, from the throat to the lip.
const HOT=[.5,.44,.4,.365,.3]
const open=(at,from,to)=>Math.max(Math.min(1,at('used')),smoothstep(at('raise'),from,to))

export default smith(numbers,{
  finishes:{warhead:[0x93361f,.12,.5],body:[0x8b8778,.1,.55],'throat/ember':[0x1f1c1b,.74,.58],...Object.fromEntries(HOT.map((m,i)=>['cone.'+(i+1)+'/ember',[0x1d1b1a,m,.62]])),'skin/mid':[0x5c5d61,.75,.36]},
  muzzle:[X,0,MUZZLE+.4],tail:[X,0,TAIL],
  joints:{
    lid:{at:LID,turn:{x:{lid:-OPEN}}},
    rod:{at:ROD,move:{z:{lid:HORN*(Math.sin(LEAN-OPEN)-Math.sin(LEAN))}}},
    ring:{at:[X,0,4.4],turn:{z:{ring:-.36}}},
    'door.up':{at:[X,DOOR,TAIL-.03],turn:{x:{doors:1.9}}},
    'door.low':{at:[X,-DOOR,TAIL-.03],turn:{x:{doors:-1.9}}},
    sight:{at:[X-.5,.6,1.12],move:{y:{sight:.2}}},
    rocket:{at:[X,0,3],move:{z:{used:-2}}},
    motor:{at:[X,0,-1.35],move:{z:{used:1.3}}},
    counter:{at:[X,0,-.98],move:{x:{used:LAMPS[0]*Math.SQRT1_2},y:{used:LAMPS[0]*Math.SQRT1_2}}}
  },
  // One after the other while it charges. `used` keeps an empty tube open.
  signals:{
    ring:at=>open(at,0,.25),lid:at=>open(at,.2,.72),doors:at=>open(at,.3,.8),sight:at=>smoothstep(at('raise'),.6,.95),heat:at=>.58*at('load')
  },
  heats:{bell:'heat'},
  parts:{
    body:{draw:body,hit:[{box:[[X,0,1.25],[1.25,1.25,6.85]]}]},
    lid:{joint:'lid',draw:lid},
    rod:{joint:'rod',draw:rod},
    bell:{draw:bell},
    ring:{joint:'ring',draw:ring},
    'door.up':{joint:'door.up',draw:f=>door(f,1)},
    'door.low':{joint:'door.low',draw:f=>door(f,-1)},
    sight:{joint:'sight',draw:sight,hit:[{box:[[X-.52,.72,1.12],[.3,.3,.5]]}]},
    rocket:{joint:'rocket',draw:f=>warhead(at(f,3.02),1.56)},
    motor:{joint:'motor',draw:f=>motor(at(f,-1.35),1)},
    counter:{joint:'counter',draw:f=>shutter(strip(f).at(O,[0,0,PI/2]),1,{pitch:LAMPS[0],h:LAMPS[1]})}
  }
})

function body(f,fit){
  shoe(f,-.5)
  tube(f);cradle(f);jacket(f);venturi(f)
  umbilical(f,fit,[-.62,-.4,-.72])
  if(fit)handle(f,fit,-.56)
}

function tube(f){
  const g=at(f),full=!f.lite
  // One pipe from the throat to the muzzle, smooth inside.
  pipe(g,'steel/mid',[[BORE+.025,-1.3],[WALL,-1.3],[WALL,3.72],[.565,3.76],[.565,3.84],[.54,3.87],[.54,3.94],[.565,3.97],[.565,4.05],[.54,4.08],[.54,4.2],[BORE+.025,4.2]],n(f))
  pipe(g,'bore',[[BORE-.004,-1.28],[BORE+.01,-1.28],[BORE+.01,4.15],[BORE-.004,4.15]],n(f,32))
  // Muzzle: a cast crown with a ring of gas ports.
  pipe(g,'cast/frame',[[BORE-.012,4.14],[.6,4.14],[.6,4.24],[.56,4.27],[.56,4.52],[.66,4.55],[.68,4.58],[.68,4.64],[.655,4.66],[.5,4.66],[BORE-.012,4.63]],n(f,48),32)
  // A liner of bright steel round the mouth, and the bolts that hold its collar.
  pipe(g,'steel/mid',[[BORE-.02,4.4],[BORE-.02,4.655],[BORE,4.684],[.498,4.684],[.512,4.67],[.512,4.63],[BORE-.006,4.4]],n(f,48),32)
  if(!full&&!far(f))for(let i=0;i<12;i++){const a=(i+.5)*PI/6;g.disk('steel/mid',[.585*Math.cos(a),.585*Math.sin(a),4.665],'z',.05,.04,.012,8)}
  if(full)for(let i=0;i<20;i++){const a=(i+.5)*PI/10;g.disk('bore',[.575*Math.cos(a),.575*Math.sin(a),4.655],'z',.036,.02,.003,14);g.hoop('steel/mid',[.575*Math.cos(a),.575*Math.sin(a),4.658],'z',.047,.036,.016,.003,14)}
  // Hinge of the lid and the ram that opens it.
  for(const s of [-1,1])f.at([X+s*.17,0,0]).plate('cast/frame','x',[[4.53,.6],[4.53,.72],[4.62,.8],[4.72,.8],[4.79,.75],[4.79,.68],[4.72,.63],[4.64,.6]],-.035,.035,.01)
  f.disk('nickel',LID,'x',.045,.46,.008,18)
  const [,y]=ROD
  f.hull('cast/frame','y',[[.5,X,3.52,.3,.3,.05],[y-.06,X,3.52,.17,.2,.03],[y+.075,X,3.52,.17,.16,.05]],.01)
  f.hull('cast/frame','y',[[.5,X,3.99,.24,.12,.03],[y-.02,X,3.99,.13,.09,.02]],.01)
  cylinder(f,[X,y,3.44],[X,y,4.12],.058,{ports:0})
}
// The rod of the ram, with a slotted fork round the horn of the lid.
function rod(f){
  const [,y,z]=ROD
  f.link('chrome',[X,y,3.98],[X,y,z-.1],.034,.005,16);f.hull('steel/mid','z',[[z-.16,X,y,.075,.08,.02],[z-.07,X,y,.1,.13,.02]],.008)
  if(far(f))return
  for(const s of [-1,1])f.at([X+s*.039,0,0]).plate('steel/mid','x',[[z-.09,y-.048],[z-.09,y+.085],[z+.03,y+.085],[z+.055,y+.06],[z+.055,y-.048]],-.011,.011,.003)
}

// Two clamps and a beam that carry the tube on the side of the arm.
function cradle(f){
  f.hull('cast/frame','z',[[-.8,-.575,0,.13,.5,.04],[-.66,-.55,0,.19,.62,.05],[1.36,-.55,0,.19,.62,.05],[1.56,-.575,0,.13,.44,.04]],.014)
  for(const z of [-.6,.52,1.3]){
    f.at([X,0,0]).border('cast/frame',flats(.665),z-.13,z+.13,.12,.014)
    if(f.lite)continue
    for(const k of [1,3,5,7]){const g=flat(f,k,z,.665);g.at([0,0,0]).pad('steel/mid',[0,0,.006],.13,.26,.05,.02,.007);stud(g,0,.08,.03,.026);stud(g,0,-.08,.03,.026)}
  }
  if(f.lite)return
  const p=f.face([-.455,0,0],'x').flip(-1)
  for(const z of [.66,1.0])p.pad('steel/mid',[z,0,.004],.05,.52,.03,.012,.005)
  bolts(p,[[.84,.22],[.84,-.22],[1.2,.22],[1.2,-.22],[-.6,.22],[-.6,-.22]],0,.026)
}

// Yellow jacket on the outside and on top. The other side shows the bare tube with its pipes.
function jacket(f){
  const g=at(f),full=!f.lite,skin=(mat,r,t,a,b,z0,z1,c)=>g.plate(mat,'z',[...flats(r+t,a,b),...flats(r,a,b).reverse()],z0,z1,c)
  for(const [z0,z1] of [[.68,1.14],[1.46,2.545],[2.635,3.455]])skin('hazard',CLAD-.04,.04,0,5,z0,z1,.01)
  for(const z of [2.59,3.5]){
    g.border('cast/frame',flats(.625),z-.045,z+.045,.085,.01)
    // Toggle latch on the strap.
    if(!far(f))for(const k of [4,3,1]){const p=flat(f,k,z,.625);p.pad('steel/mid',[0,.03,.02],.095,.24,.045,.02,.006);p.pad('nickel',[0,-.14,.014],.065,.08,.035,.012,.004)}
  }
  const o=flat(f,4,1.955);stencil(o.at([0,0,.0]),'01',[.0,-.0,0],.36);
  stencil(flat(f,4,3.04),'SIEGE',[0,.02,0],.16)
  stencil(flat(f,2,1.96),'SIEGE',[0,0,0],.2)
  // The foot that the sight rises out of.
  f.hull('cast/frame','y',[[.3,X-.5,1.12,.26,.5,.05],[.5,X-.53,1.12,.2,.42,.04]],.012)
  if(far(f))return
  // A bolt in every corner of the panels, a hatch over the igniter and rails for the crew.
  for(const k of [3,4,5])for(const z of k===3?[1.53,2.48,2.7,3.39]:[.76,1.06,1.53,2.48,2.7,3.39])for(const y of [-.19,.19])stud(flat(f,k,z),0,y,0,.032)
  const h=flat(f,3,2.0);h.panel('hazard',shape(.42,.34,.05),-.02,.03,.026,.022,.009);h.pad('steel/mid',[0,0,.035],.16,.05,.03,.01,.004)
  flat(f,1,1.96).pad('graphite',O,.5,.24,.02,.03,.005)
  if(!full)return
  chevrons(flat(f,4,.91),[0,.0,0],.34,.07,5);plaque(flat(f,3,3.04),[0,0,0],.26,.16);plaque(flat(f,5,3.04),[0,0,0],.3,.13)
  // Conduit and pressure bottles on the bare side.
  g.hose('rubber',[[.5,-.24,1.5],[.55,-.2,1.75],[.55,-.2,2.5],[.55,-.2,3.4],[.53,-.22,3.75],[.42,-.42,4.1]],.028)
  g.hose('copper/bronze',[[.47,-.3,1.5],[.51,-.29,1.75],[.51,-.29,2.5],[.51,-.29,3.4],[.47,-.33,3.8]],.018)
}
function bottles(f){
  for(const s of [-1,1]){
    const q=f.at([X+s*.16,-.7,0])
    q.turn('nickel',O,'z',[[0,1.5],[.05,1.51],[.095,1.55],[.11,1.62],[.11,2.95],[.095,3.02],[.05,3.06],[0,3.07]],f.lite?8:22)
    if(!f.lite){q.disk('brass/bronze',[0,0,3.09],'z',.035,.06,.006,6);q.disk('steel/mid',[0,0,3.14],'z',.05,.03,.006,12)}
  }
}

// Behind the arm: the chamber with its ribs, the throat, and the bell that the blast leaves by.
function venturi(f){
  const g=at(f),full=!f.lite,k=n(f)
  bottles(f)
  f.hull('cast/frame','z',[[1.56,X,-.63,.5,.08,.02],[2.98,X,-.63,.5,.08,.02]],.01)
  for(const z of [1.75,2.8])f.at([X,-.7,0]).border('cast/frame',shape(.5,.27,.1),z-.03,z+.03,.03,.006)
  pipe(g,'cast/frame',[[.5,-1.42],[.6,-1.42],[.6,-1.32],[.555,-1.3],[.555,-.74],[.6,-.72],[.6,-.64],[.5,-.64]],k)
  for(let i=0,m=f.lite?8:16;i<m;i++){const a=(i+.5)*2*PI/m;g.at(O,[0,0,a]).hull('steel/mid','z',[[-1.31,.565,0,.07,.05,.015],[-.73,.565,0,.07,.05,.015]],.008)}
  pipe(g,'steel/mid',[[.36,-1.6],[.47,-1.6],[.47,-1.4],[.36,-1.4]],k)
  if(full){ringOf(g.face([0,0,-1.42],'z',-1),O,.53,18,.022);for(const z of [-1.72,-1.86])g.hoop('steel/mid',[0,0,z],'z',z<-1.8?.5:.44,z<-1.8?.43:.37,.03,.006,k)}
  skin(g,k)
  // Shroud that carries the doors, with the only stripes on the gun: they say where not to stand.
  g.border('hazard',flats(.655),-2.12,-1.92,.06,.01)
  if(!far(f))for(const j of [1,2,3,4,5,6,7])chevrons(flat(f,j,-2.02,.655).at(O,[0,0,PI/2]),O,.48,.17,4)
  for(const j of [1,3,5,7])g.at(O,[0,0,j*PI/4]).plate('cast/frame','y',[[.55,-1.4],[.61,-1.42],[.65,-1.93],[.59,-1.93],[.5,-1.6]],-.06,.06,.008)
  for(const s of [-1,1])for(const x of [-.24,.24])f.at([X+x,0,0]).plate('cast/frame','x',[[-2.0,s*.63],[-2.0,s*.7],[-2.14,s*.73],[-2.24,s*.7],[-2.24,s*.63],[-2.14,s*.6]],-.03,.03,.008)
  for(const s of [-1,1])f.disk('nickel',[X,s*DOOR,TAIL-.03],'x',.03,.6,.006,14)
  // Counter with its one lamp, up and out over the chamber.
  const c=strip(f);f.hull('cast/frame','z',[[-1.36,X-.44,.44,.3,.3,.1],[-.7,X-.44,.44,.3,.3,.1]],.01)
  const q=c.at(O,[0,0,PI/2]);counter(q,1,{pitch:LAMPS[0],h:LAMPS[1]});rails(q,1,{pitch:LAMPS[0],h:LAMPS[1]})
  const w=flat(f,4,-1.01,.605)
  if(full){slab(w.at([0,0,.03]),'cast/frame',shape(.56,.34,.05),{t:.056,c:.02,b:.006});stencil(w,'KEEP',[0,.075,.03],.1,'stencil');stencil(w,'CLEAR',[0,-.075,.03],.1,'stencil')}
  eye(f,[X,.6,-.98],.85);eye(f,[X,.64,2.59],.7)
}

// The outside of the bell, with a copper band at the throat.
function skin(g,k){
  pipe(g,'skin/mid',[[.35,-1.42],[.38,-1.42],[.38,-1.66],[.44,-1.82],[.55,-2.02],[.596,-2.155],[.575,-2.16],[.53,-2.02],[.42,-1.82],[.355,-1.66]],k,24)
  pipe(g,'copper/bronze',[[.37,-1.7],[.418,-1.69],[.405,-1.59],[.37,-1.58]],k,24)
}
// Its liner is all that the blast heats. The less metal a finish has, the less it glows, so the throat is
// hottest and the lip stays dark.
function bell(f){
  const g=at(f),k=n(f)
  const inside=[[.3,-1.41],[.29,-1.5],[.31,-1.62],[.352,-1.72],[.388,-1.805],[.43,-1.885],[.47,-1.965],[.51,-2.045],[.557,-2.157]]
  const outside=[[.36,-1.41],[.36,-1.5],[.36,-1.62],[.38,-1.7],[.42,-1.8],[.454,-1.88],[.494,-1.96],[.538,-2.04],[.58,-2.168]]
  const band=(finish,from,to)=>pipe(g,finish+'/ember',[...inside.slice(from,to+1),...outside.slice(from,to+1).reverse()],k,24)
  band('throat',0,3);for(let i=1;i<=HOT.length;i++)band('cone.'+i,2+i,3+i)
}

// ---- what opens
function lid(f){
  const g=at(f,MUZZLE),r=fine(g),k=far(f)?12:f.lite?28:48,[x,y,z]=LID
  r.turn('cast/frame',O,'z',[[0,.04],[.6,.04],[.6,.13],[.5,.155],[.34,.17],[0,.17]],k)
  pipe(r,'hazard',[[.49,.05],[.612,.05],[.612,.125],[.59,.15],[.5,.18],[.49,.17]],k)
  g.turn('cast/frame',O,'z',[[0,.012],[.44,.012],[.44,.05],[0,.05]],n(f))
  g.hoop('rubber',[0,0,.03],'z',.535,.47,.04,.01,n(f))
  g.hoop('steel/mid',[0,0,.18],'z',.33,.26,.06,.012,n(f));g.disk('steel/mid',[0,0,.185],'z',.1,.07,.014,24)
  for(let i=0;i<6;i++)g.at(O,[0,0,i*PI/3+PI/6]).hull('cast/frame','x',[[.09,.19,0,.05,.05,.01],[.5,.172,0,.05,.05,.01]].map(([t,v,y,w,h,c])=>[t,v,y,w,h,c]),.008)
  // Arms to the pin, and the horn that the ram pulls back.
  for(const s of [-1,1])f.at([x+s*.095,0,0]).plate('steel/mid','x',[[MUZZLE+.1,.36],[MUZZLE+.23,.4],[MUZZLE+.21,.62],[MUZZLE+.11,.79],[MUZZLE+.0,.79],[MUZZLE-.03,.72],[MUZZLE+.02,.64],[MUZZLE+.1,.6]],-.033,.033,.01)
  const along=(d,w)=>[z+d*Math.sin(LEAN)+w*Math.cos(LEAN),y+d*Math.cos(LEAN)-w*Math.sin(LEAN)]
  f.at([x,0,0]).plate('steel/mid','x',[along(-.055,-.05),along(-.055,.05),along(.05,.052),along(HORN,.032),along(HORN+.035,.012),along(HORN+.035,-.012),along(HORN,-.032),along(.05,-.052)],-.024,.024,.006)
  // Cams under the hooks of the locking ring.
  for(const a of HOOKS)g.at(O,[0,0,a]).pad('steel/mid',[.64,0,.09],.09,.16,.09,.02,.01)
  if(f.lite)return
  ringOf(g,[0,0,.165],.42,12,.024);stud(g,0,0,.22,.05)
  g.hose('steel/mid',[[-.16,-.42,.15],[-.16,-.42,.27],[-.1,-.42,.3],[.1,-.42,.3],[.16,-.42,.27],[.16,-.42,.15]],.018)
}
// Three hooks: the hinge holds the top.
const HOOKS=[0,PI,PI*1.5]
function ring(f){
  const g=at(f,4.4)
  pipe(g,'steel/mid',[[.563,-.1],[.63,-.1],[.645,-.085],[.645,.085],[.63,.1],[.563,.1]],n(f,48),28)
  for(const a of HOOKS){
    const q=g.at(O,[0,0,a])
    q.plate('steel/mid','y',[[.6,-.09],[.72,-.09],[.755,-.05],[.755,.46],[.725,.49],[.63,.49],[.625,.43],[.695,.415],[.695,.07],[.6,.07]],-.09,.09,.012)
    if(!far(f))q.pad('hazard',[.757,0,.2],.008,.1,.3,.01,.002)
  }
  if(!f.lite)for(let i=0;i<24;i++)g.at(O,[0,0,i*PI/12]).pad('dark',[.645,0,0],.012,.05,.13,.004,.003)
}
function door(f,s){
  const g=f.at([X,0,TAIL]).flip(1),half=Array.from({length:9},(_,i)=>{const a=i*PI/8;return [.6*Math.cos(a),s*(.012+.6*Math.sin(a))]})
  const face=g.face([0,0,-.02],'z',-1).flip(-1)
  face.plate('hazard','z',half,.01,.06,.012);face.plate('cast/frame','z',half.map(([x,y])=>[x*.9,(y-s*.03)*.9+s*.03]),-.02,.014,.006)
  for(const x of [-.24,.24])f.at([X+x*.62,0,0]).plate('steel/mid','x',[[TAIL-.09,s*.4],[TAIL-.12,s*.46],[TAIL-.11,s*.66],[TAIL-.07,s*.72],[TAIL-.0,s*.72],[TAIL+.01,s*.63],[TAIL-.07,s*.58]],-.03,.03,.008)
  if(far(f))return
  chevrons(face,[0,s*.21,.06],.86,.2,5)
  if(!f.lite)bolts(face,[[-.5,s*.08],[.5,s*.08],[-.36,s*.4],[.36,s*.4],[0,s*.08]],.06,.022)
}
function sight(f){
  const c=[X-.52,.74,1.12],g=f.at(c)
  for(const z of [-.12,.12])g.link('steel/mid',[0,-.6,z],[0,-.08,z],.036,.004,12)
  g.hull('cast/frame','z',[[-.24,0,0,.2,.2,.05],[-.2,0,0,.24,.24,.06],[.16,0,0,.24,.24,.06],[.26,0,0,.2,.2,.05]],.012)
  g.hoop('dark',[0,0,.3],'z',.1,.075,.14,.008,n(f,26));g.disk('glass',[0,0,.27],'z',.076,.04,.006,n(f,22))
  g.disk('rubber',[0,0,-.27],'z',.07,.08,.014,n(f,20));g.disk('hot',[0,0,-.312],'z',.04,.012,.003,12)
  if(!f.lite){bolts(g.face([-.12,0,0],'x',-1),[[-.13,.07],[.09,.07],[-.13,-.07],[.09,-.07]],0,.016);g.hose('rubber',[[.02,-.1,-.2],[.03,-.2,-.3],[.05,-.36,-.28]],.016)}
}

// ---- ammunition
// The front of the rocket, from its base at the origin to the tip `l` further along +z.
function warhead(f,l){
  const k=n(f,36)
  f.turn('body',O,'z',[[0,0],[.42,0],[.42,l-1.16],[0,l-1.16]],k)
  f.turn('steel/mid',O,'z',[[.3,l-1.17],[.436,l-1.17],[.436,l-1.09],[.3,l-1.09]],k)
  f.turn('warhead',O,'z',[[0,l-1.1],[.43,l-1.1],[.43,l-.82],[.415,l-.66],[.37,l-.48],[.3,l-.33],[.2,l-.2],[.13,l-.15],[0,l-.15]],k)
  f.turn('brass/bronze',O,'z',[[0,l-.2],[.135,l-.2],[.135,l-.12],[.085,l-.09],[.085,l-.03],[.055,l],[0,l]],f.lite?10:24)
  if(!far(f))f.turn('stencil',O,'z',[[.3,l-.44],[.352,l-.44],[.325,l-.38],[.3,l-.38]],k)
  if(f.lite)return
  f.hoop('stencil',[0,0,l-.93],'z',.4335,.42,.05,.001,k);f.hoop('hazard',[0,0,l-.85],'z',.4335,.42,.05,.001,k)
  for(let i=0;i<6;i++)f.at(O,[0,0,i*PI/3]).disk('dark',[.0,.4365,l-1.13],'y',.018,.012,.003,6)
}
// Its back: the motor with one bell in the middle and eight small ones round it, and folded fins. z = 0 is the rim of the bells.
function motor(f,l,out=0){
  const k=n(f,36)
  f.turn('body',O,'z',[[0,.16],[.36,.16],[.42,.22],[.42,l],[0,l]],k)
  f.turn('soot/dark',O,'z',[[.06,.2],[.07,.12],[.15,0],[.165,0],[.1,.16],[.1,.2]],f.lite?12:28)
  if(!far(f))for(let i=0;i<8;i++){const a=i*PI/4;f.turn(i%2?'soot/dark':'steel/mid',[.27*Math.cos(a),.27*Math.sin(a),0],'z',[[.03,.18],[.03,.12],[.062,.04],[.072,.04],[.05,.17]],f.lite?8:18)}
  for(let i=0;i<4;i++){
    const g=f.at(O,[0,0,i*PI/2+PI/4])
    g.plate('steel/mid','y',[[.4,.24],[.425+out,.2],[.445+out,.24],[.445+out,.62],[.4,.95]],-.014,.014,.004)
  }
}
// The whole rocket for the flight: 3.6 m from the bells at the origin to the tip on +z, .86 m thick, fins out.
export const ROCKET=3.6
export function rocket(f){
  motor(f,ROCKET-1.5,.34);warhead(f.at([0,0,ROCKET-1.56]),1.56)
}
