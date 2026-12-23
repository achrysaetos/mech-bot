// The siege tube: a rocket as long as a truck, in a tube that is open at both ends when it fires.
// While it charges, the locking ring turns, the lid at the muzzle flips up, the two doors of the venturi swing
// open behind and the sight rises. The rocket goes out in front and its blast out of the back.
import {siege as numbers} from './numbers.js'
import {PI, O, shape, Shell, slab, smith, shoe, handle, umbilical, eye, cylinder, ringOf, bolts, rail, plaque, stud, stencil, chevrons, counter, shutter, rails, pipe, far} from './gunsmith.js'

const X=-1.13,BORE=.45,WALL=.53,CLAD=.6,MUZZLE=4.66,TAIL=-2.16,LAMPS=[.3,.2]
const LID=[X,.72,MUZZLE+.04],DOOR=.665
const at=(f,z=0)=>f.at([X,0,z])
// Eight-sided outline with its flats r away from the axis, from corner a to corner b.
const flats=(r,a=0,b=8)=>Array.from({length:b-a+(b-a<8)},(_,i)=>{const w=PI/8+(a+i)*PI/4;return [r/Math.cos(PI/8)*Math.cos(w),r/Math.cos(PI/8)*Math.sin(w)]})
// Frame on one of the flats: 0 looks inboard, 2 up and 4 outwards.
const flat=(f,k,z,r=CLAD)=>f.at([X+r*Math.cos(k*PI/4),r*Math.sin(k*PI/4),z],[0,0,k*PI/4]).face(O,'x').at(O,[0,0,k>2&&k<6?PI:0])
const strip=f=>flat(f,3,-.98,.705).at(O,[0,0,PI])
const n=(f,k=40)=>f.lite?(far(f)?12:20):k

export default smith(numbers,{
  finishes:{warhead:[0x6f2a1d,.12,.52],body:[0x8b8778,.1,.55]},
  muzzle:[X,0,MUZZLE+.4],tail:[X,0,TAIL],
  // `used` takes over from `raise` once the rocket is gone, so an empty tube stays open.
  joints:{
    lid:{at:LID,turn:{x:{raise:-2.3,used:-2.3}}},
    ring:{at:[X,0,4.4],turn:{z:{raise:-.36,used:-.36}}},
    'door.up':{at:[X,DOOR,TAIL-.03],turn:{x:{raise:1.9,used:1.9}}},
    'door.low':{at:[X,-DOOR,TAIL-.03],turn:{x:{raise:-1.9,used:-1.9}}},
    sight:{at:[X-.5,.6,1.12],move:{y:{raise:.2}}},
    rocket:{at:[X,0,3],move:{z:{used:-2.5}}},
    motor:{at:[X,0,-1.35],move:{z:{used:1.7}}},
    counter:{at:[X,0,-.98],move:{z:{used:LAMPS[0]}}}
  },
  parts:{
    body:{draw:body,hit:[{box:[[X,0,1.25],[1.25,1.25,6.85]]}]},
    lid:{joint:'lid',draw:lid},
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
  pipe(g,'cast/frame',[[BORE-.012,4.14],[.6,4.14],[.6,4.24],[.56,4.27],[.56,4.52],[.66,4.55],[.68,4.58],[.68,4.64],[.655,4.66],[.5,4.66],[BORE-.012,4.63]],n(f,48))
  // A liner of bright steel round the mouth, and the bolts that hold its collar.
  pipe(g,'steel/mid',[[BORE-.02,4.4],[BORE-.02,4.655],[BORE,4.684],[.498,4.684],[.512,4.67],[.512,4.63],[BORE-.006,4.4]],n(f,48))
  if(!full&&!far(f))for(let i=0;i<12;i++){const a=(i+.5)*PI/6;g.disk('steel/mid',[.585*Math.cos(a),.585*Math.sin(a),4.665],'z',.05,.04,.012,8)}
  if(full)for(let i=0;i<20;i++){const a=(i+.5)*PI/10;g.disk('bore',[.575*Math.cos(a),.575*Math.sin(a),4.655],'z',.036,.02,.003,14);g.hoop('steel/mid',[.575*Math.cos(a),.575*Math.sin(a),4.658],'z',.047,.036,.016,.003,14)}
  // Hinge of the lid and the ram that opens it.
  for(const s of [-1,1])f.at([X+s*.17,0,0]).plate('cast/frame','x',[[4.53,.6],[4.53,.72],[4.62,.8],[4.72,.8],[4.79,.75],[4.79,.68],[4.72,.63],[4.64,.6]],-.035,.035,.01)
  f.disk('nickel',LID,'x',.045,.46,.008,18)
  f.hull('cast/frame','z',[[3.4,X,.665,.2,.13,.03],[3.6,X,.665,.2,.13,.03]],.01)
  cylinder(f,[X,.71,3.44],[X,.725,4.1],.055,{ports:0});f.link('chrome',[X,.72,4.05],[X,.735,4.6],.03,.005,16)
}

// Two clamps and a beam that carry the tube on the side of the arm.
function cradle(f){
  f.hull('cast/frame','z',[[-.8,-.575,0,.13,.5,.04],[-.66,-.55,0,.19,.62,.05],[1.36,-.55,0,.19,.62,.05],[1.56,-.575,0,.13,.44,.04]],.014)
  for(const z of [-.6,.52,1.3]){
    f.at([X,0,0]).border('cast/frame',flats(.665),z-.09,z+.09,.12,.014)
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
  for(const [z0,z1] of [[.63,1.19],[1.41,2.5],[2.68,3.4]])skin('hazard',CLAD-.04,.04,0,5,z0,z1,.01)
  for(const z of [2.59,3.5]){
    g.border('cast/frame',flats(.64),z-.075,z+.075,.1,.012)
    // Toggle latch on the strap.
    if(full)for(const k of [4,1]){const p=flat(f,k,z,.64);p.pad('steel/mid',[0,.02,.02],.075,.2,.04,.02,.006);p.pad('nickel',[0,-.12,.012],.05,.06,.03,.01,.004);p.link('nickel',[-.03,-.09,.03],[.03,-.09,.03],.014,.003,8)}
  }
  const o=flat(f,4,1.955);stencil(o.at([0,0,.0]),'01',[.0,-.0,0],.36);
  stencil(flat(f,4,3.04),'SIEGE',[0,.02,0],.16)
  stencil(flat(f,2,1.96),'SIEGE',[0,0,0],.2)
  if(!far(f)){
    for(const [k,z] of [[3,1.96],[1,1.96]])flat(f,k,z).at(O,[0,0,0]).pad('graphite',[0,0,.0],.5,.24,.02,.03,.005)
  }
  if(!full)return
  for(const k of [1,2,3,4,5])for(const z of [.7,1.12,1.48,2.43,2.75,3.33])for(const y of k%2?[0]:[-.17,.17])stud(flat(f,k,z),0,y,0,.018)
  chevrons(flat(f,4,.91),[0,.0,0],.34,.07,5);plaque(flat(f,3,3.04),[0,0,0],.26,.16);plaque(flat(f,5,3.04),[0,0,0],.3,.13)
  rail(flat(f,3,1.96).at(O,[0,0,PI/2]),[0,.42,0],.26,.1);rail(flat(f,3,1.96).at(O,[0,0,PI/2]),[0,-.42,0],.26,.1)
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
  pipe(g,'soot/dark',[[.3,-1.42],[.29,-1.5],[.31,-1.62],[.4,-1.82],[.52,-2.04],[.565,-2.13],[.565,-2.16],[.595,-2.16],[.595,-2.1],[.55,-2.02],[.44,-1.82],[.38,-1.66],[.38,-1.42]],k)
  if(full){ringOf(g.face([0,0,-1.42],'z',-1),O,.53,18,.022);for(const z of [-1.72,-1.86])g.hoop('steel/mid',[0,0,z],'z',z<-1.8?.5:.44,z<-1.8?.43:.37,.03,.006,k)}
  // Shroud that carries the doors, with the only stripes on the gun: they say where not to stand.
  g.border('hazard',flats(.655),-2.12,-1.92,.06,.01)
  if(!far(f))for(const j of [1,2,3,4,5,6,7])chevrons(flat(f,j,-2.02,.655),[0,0,0],.17,.4,2)
  for(const j of [1,3,5,7])g.at(O,[0,0,j*PI/4]).plate('cast/frame','y',[[.55,-1.4],[.61,-1.42],[.65,-1.93],[.59,-1.93],[.5,-1.6]],-.035,.035,.008)
  for(const s of [-1,1])for(const x of [-.24,.24])f.at([X+x,0,0]).plate('cast/frame','x',[[-2.0,s*.63],[-2.0,s*.7],[-2.14,s*.73],[-2.24,s*.7],[-2.24,s*.63],[-2.14,s*.6]],-.03,.03,.008)
  for(const s of [-1,1])f.disk('nickel',[X,s*DOOR,TAIL-.03],'x',.03,.6,.006,14)
  // Counter with its one lamp, up and out over the chamber.
  const c=strip(f);f.hull('cast/frame','z',[[-1.36,X-.44,.44,.3,.3,.1],[-.7,X-.44,.44,.3,.3,.1]],.01)
  const q=c.at(O,[0,0,PI/2]);counter(q,1,{pitch:LAMPS[0],h:LAMPS[1]});rails(q,1,{pitch:LAMPS[0],h:LAMPS[1]})
  const w=flat(f,4,-1.01,.605)
  if(full){slab(w.at([0,0,.03]),'cast/frame',shape(.56,.34,.05),{t:.056,c:.02,b:.006});stencil(w,'KEEP',[0,.075,.03],.1,'stencil');stencil(w,'CLEAR',[0,-.075,.03],.1,'stencil')}
  eye(f,[X,.6,-.98],.85);eye(f,[X,.64,2.59],.7)
}

// ---- what opens
function lid(f){
  const g=at(f,MUZZLE)
  g.turn('hazard',O,'z',[[0,.04],[.61,.04],[.64,.06],[.64,.13],[.6,.17],[.34,.2],[0,.2]],n(f,48))
  g.turn('cast/frame',O,'z',[[0,.012],[.44,.012],[.44,.05],[0,.05]],n(f))
  g.hoop('rubber',[0,0,.03],'z',.535,.47,.04,.01,n(f))
  g.hoop('cast/frame',[0,0,.2],'z',.33,.26,.05,.012,n(f));g.disk('steel/mid',[0,0,.21],'z',.1,.06,.014,24)
  for(const s of [-1,1]){f.at([X+s*.09,0,0]).plate('steel/mid','x',[[MUZZLE+.1,.36],[MUZZLE+.22,.4],[MUZZLE+.2,.62],[MUZZLE+.11,.79],[MUZZLE+.0,.79],[MUZZLE-.03,.72],[MUZZLE+.02,.64],[MUZZLE+.1,.6]],-.035,.035,.01)}
  // Cams that the locking ring lets go of.
  for(let i=0;i<4;i++)g.at(O,[0,0,i*PI/2+PI/4]).pad('steel/mid',[.655,0,.09],.07,.16,.1,.02,.01)
  if(f.lite)return
  ringOf(g,[0,0,.185],.47,12,.024);stud(g,0,0,.24,.05)
  stencil(g,'01',[0,-.115,.2],.1)
  g.hose('steel/mid',[[-.16,-.42,.17],[-.16,-.42,.27],[-.1,-.42,.3],[.1,-.42,.3],[.16,-.42,.27],[.16,-.42,.17]],.018)
}
function ring(f){
  const g=at(f,4.4)
  pipe(g,'steel/mid',[[.563,-.1],[.63,-.1],[.645,-.085],[.645,.085],[.63,.1],[.563,.1]],n(f,48))
  for(let i=0;i<4;i++){
    const q=g.at(O,[0,0,i*PI/2+PI/4])
    q.plate('hazard','y',[[.6,-.07],[.72,-.07],[.74,-.04],[.74,.4],[.69,.42],[.69,.06],[.6,.06]],-.05,.05,.01)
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
  for(const z of [-.12,.12])g.link('chrome',[0,-.36,z],[0,-.08,z],.026,.004,12)
  g.hull('cast/frame','z',[[-.24,0,0,.2,.2,.05],[-.2,0,0,.24,.24,.06],[.16,0,0,.24,.24,.06],[.26,0,0,.2,.2,.05]],.012)
  g.hoop('dark',[0,0,.3],'z',.1,.075,.14,.008,n(f,26));g.disk('glass',[0,0,.27],'z',.076,.04,.006,n(f,22))
  g.disk('rubber',[0,0,-.27],'z',.07,.08,.014,n(f,20));g.disk('hot',[-.0,0,-.312],'z',.04,.012,.003,12)
  if(!f.lite){bolts(g.face([-.12,0,0],'x',-1),[[-.13,.07],[.09,.07],[-.13,-.07],[.09,-.07]],0,.016);g.hose('rubber',[[.02,-.1,-.2],[.03,-.2,-.3],[.05,-.36,-.28]],.016)}
}

// ---- ammunition
// The front of the rocket, from its base at the origin to the tip `l` further along +z.
function warhead(f,l){
  const k=n(f,36)
  f.turn('body',O,'z',[[0,0],[.42,0],[.42,l-1.16],[0,l-1.16]],k)
  f.turn('steel/mid',O,'z',[[.3,l-1.17],[.436,l-1.17],[.436,l-1.09],[.3,l-1.09]],k)
  f.turn('warhead',O,'z',[[0,l-1.1],[.43,l-1.1],[.43,l-.82],[.415,l-.66],[.37,l-.48],[.3,l-.33],[.2,l-.2],[.13,l-.15],[0,l-.15]],k)
  f.turn('steel/mid',O,'z',[[0,l-.2],[.135,l-.2],[.135,l-.12],[.085,l-.09],[.085,l-.03],[.055,l],[0,l]],f.lite?10:24)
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
