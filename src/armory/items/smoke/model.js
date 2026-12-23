// Three fat mortar pots on one drum. A shot drives its pot down into the drum and rocks all three back.
// Frame of the seat: the origin is where the arm leaves the body, and the pots look up and out, to +x.
import {O, PI, pipe, slab, stud, ringOf, bolts, stencil, chevrons, far, shape} from '../../../arsenal/gunsmith.js'

const {sin,cos}=Math
const DRUM=[.36,-.1,0],R=.255,PITCH=.43,FAN=.44,UP=.86          // the drum, how far apart the pots stand, how wide they spread, and how steep
const LONG=.98,FOOT=.12                                        // length of a pot, and how far from the axis it starts
export const POTS=[-1,0,1]
const frame=(f,k)=>f.at(DRUM,[0,PI/2,0]).at(O,[-UP,0,0]).at([k*PITCH,0,0],[0,k*FAN*.5,0])
// The same in numbers: the way a pot looks, and a point on its axis.
const way=k=>{const a=k*FAN*.5,x=sin(a),z=cos(a);return [z*cos(UP),z*sin(UP),-x]}
const point=(k,l)=>way(k).map((n,i)=>n*l+DRUM[i]+(i===2?-k*PITCH:0))

function arm(f){
  f.hull('cast/frame','x',[[-1.05,0,0,.3,.34,.07],[-.5,0,0,.36,.44,.09],[-.2,-.02,0,.4,.5,.09],[.02,-.06,0,.42,.44,.09]],.022)
  for(const s of [-1,1]){
    f.at([-.42,s*.236,0]).pad('steel/mid',O,.44,.05,.2,.02,.012);for(const x of [-.56,-.42,-.28])stud(f.face([x,s*.26,0],'y',s),0,0,0,.034)
    // The fork that holds the drum between two pots.
    f.plate('cast/frame','z',[[-.16,-.3],[-.16,.16],[.1,.24],[.36,.22],[.56,.06],[.56,-.22],[.36,-.4],[.02,-.4]],s*.215-.045,s*.215+.045,.016)
    f.face([.36,-.1,s*.262],'z',s).hub(O,.15,'steel/mid',6)
  }
  // The buffer that takes the kick, and the firing cable.
  f.ram([-.34,-.26,0],[.16,-.4,0],.062)
  f.hose('rubber',[[.02,.12,.3],[-.14,.22,.36],[-.4,.16,.32],[-.66,.02,.2]],.034)
}
function drum(f){
  const d=f.at(DRUM),n=far(f)?10:f.lite?16:44,l=PITCH*1.5+.03
  d.turn('cast/frame',O,'z',[[R-.05,-l],[R,-l+.05],[R,-.3],[R-.03,-.28],[R-.03,.28],[R,.3],[R,l-.05],[R-.05,l]],n)
  for(const s of [-1,1]){
    const e=d.face([0,0,s*l],'z',s);e.disk('steel/mid',[0,0,.02],'z',.17,.07,.016,32);ringOf(e,[0,0,.055],.115,6,.022);e.disk('copper/bronze',[0,0,.05],'z',.06,.04,.008,20)
    pipe(d.at([0,0,s*.47]),'steel/mid',[[R-.02,-.05],[R+.024,-.05],[R+.024,.05],[R-.02,.05]],44,n)
  }
  // Collars that the pots slide in.
  for(const k of POTS){
    const p=frame(f,k)
    pipe(p,'steel/mid',[[.2,.13],[.262,.13],[.262,.33],[.24,.365],[.2,.365]],40,far(f)?10:16)
    ringOf(p,[0,0,.365],.232,f.lite?6:10,.02)
  }
}
// A pot: thick walls, a deep bore, a collar at the mouth that is black from the powder.
const pot=k=>f=>{
  const p=frame(f,k),n=far(f)?10:16
  p.disk('cast/frame',[0,0,FOOT],'z',.19,.1,.02,36)
  pipe(p,'cast/frame',[[.128,FOOT],[.198,FOOT],[.198,.62],[.19,.66],[.19,LONG-.2],[.128,LONG-.2]],44,n)
  pipe(p,'band/light',[[.17,.68],[.2,.685],[.2,.8],[.17,.805]],44,n)
  pipe(p,'soot/dark',[[.128,LONG-.21],[.19,LONG-.21],[.232,LONG-.17],[.232,LONG-.03],[.215,LONG],[.15,LONG],[.128,LONG-.03]],44,n)
  // The bore is black far down.
  pipe(p,'bore',[[.12,FOOT],[.131,FOOT],[.131,LONG-.04],[.126,LONG-.03]],36);p.disk('bore',[0,0,FOOT+.06],'z',.128,.04,.004,28)
  if(far(f))return
  // A lug on each side to pull it out by, and its number.
  for(const s of [-1,1]){p.pad('steel/mid',[s*.205,0,.53],.05,.1,.16,.02,.008);p.disk('gap',[s*.232,0,.53],'x',.022,.006,.001,14)}
  const o=p.face([0,.2,0],'y');stencil(o,'156'[k+1],[0,-.742,.001],.075,'ink')
}
// The round in it: a pale nose that shows in the mouth until it is gone.
const canister=k=>f=>{
  const p=frame(f,k)
  p.turn('shell/light',O,'z',[[.06,FOOT+.1],[.12,FOOT+.12],[.12,LONG-.2],[.108,LONG-.13],[.07,LONG-.085],[.045,LONG-.08]],far(f)?8:f.lite?14:36)
  pipe(p,'steel/mid',[[.1,LONG-.27],[.1235,LONG-.27],[.1235,LONG-.215],[.1,LONG-.215]],36,f.lite?0:12)
  if(!far(f))for(const a of [0,PI/2])p.at([0,0,LONG-.08],[0,0,a]).pad('gap',O,.08,.018,.01,.004,.001)
}

// `used` counts the shots, and the pot that fired last is the one that kicks.
export const model={
  joints:{
    drum:{at:DRUM,turn:{z:{raise:1}}},
    ...Object.fromEntries(POTS.map((k,i)=>['pot'+i,{at:point(k,FOOT),parent:'drum',move:Object.fromEntries(way(k).map((n,j)=>['xyz'[j],{['kick'+i]:-.2*n}]))}]))
  },
  signals:Object.fromEntries(POTS.map((k,i)=>['kick'+i,level=>Math.round(level('used'))===3-i?level('recoil'):0])),
  parts:{
    body:{draw:arm,hit:[{box:[[-.1,-.08,0],[1.1,.6,.55]]}]},drum:{joint:'drum',draw:drum,hit:[{capsule:[[.36,-.1,-.7],[.36,-.1,.7]],r:.27}]},
    ...Object.fromEntries(POTS.map((k,i)=>['pot'+i,{joint:'pot'+i,draw:pot(k),hit:[{capsule:[point(k,.1),point(k,LONG-.1)],r:.21}]}])),
    ...Object.fromEntries(POTS.map((k,i)=>['canister'+i,{joint:'pot'+i,draw:canister(k)}]))
  },
  muzzle:POTS.map(k=>point(k,LONG)),dir:way(0),
  finishes:{'band/light':[0xb0a894,.1,.55],'shell/light':[0x64735a,.1,.5]}
}
