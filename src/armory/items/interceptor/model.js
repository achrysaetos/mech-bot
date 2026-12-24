// A twin gun against rockets. The dish between the barrels looks where they point, and the long search bar behind it
// goes round while the gun is awake. The rounds lie in two brass stacks of four clips, and each burst eats one.
// Frame of the seat: the origin is the middle of its foot. The turret turns about y, the guns tip about x.
import {O, PI, pipe, slab, stud, ringOf, bolts, stencil, chevrons, rail, far, shape} from '../../../arsenal/gunsmith.js'

const {sin,cos}=Math
const PIVOT=[0,.62,.02],GUN=.36,LONG=1.34                       // the axle of the guns, how far each stands off the middle, and its muzzle
const MAST=[0,.9,-.4]                                           // the search bar turns on top of this
const LAYER=.092,CLIP=[0,1,2,3]

// `post` is how far the foot goes down until it is inside the body. Where there is no body below, `arm` is how far it
// reaches in towards the middle of the mech instead.
function base(f,{post=.3,arm=0}={}){
  f.turn('cast/frame',O,'y',[[.27,-post],[.27,-.2],[.36,-.06],[.46,.02],[.46,.1],[.44,.12]],far(f)?10:f.lite?18:44)
  if(post>.4)for(let i=0;i<4;i++)f.at(O,[0,i*PI/2+PI/4,0]).plate('steel/mid','x',[[.2,.04-post],[.44,.04-post],[.3,-.2],[.4,-.0],[.2,-.0]].map(([z,y])=>[z,y]),-.03,.03,.01)
  if(arm){
    f.hull('cast/frame','x',[[-arm,.29,-.22,.34,.4,.07],[.35-arm,.27,-.21,.34,.38,.07],[-.2,.06,-.17,.4,.3,.06],[.12,0,-.17,.36,.26,.06]],.02)
    const t=f.face([.3-arm,-.012,.28],'y');t.pad('steel/mid',O,.42,.26,.05,.04,.012);bolts(t,[[-.15,-.08],[.15,-.08],[-.15,.08],[.15,.08]],.025,.03)
  }
  // A tall one is a mast: two collars, and rungs up its back.
  if(post>1&&!far(f)){
    for(const y of [-.62,-1.15])f.hoop('steel/mid',[0,y,0],'y',.285,.09,.03,.008,28)
    for(let y=-.3;y>.2-post;y-=.2){f.link('steel/mid',[-.13,y,-.4],[.13,y,-.4],.018,.004,8);for(const s of [-1,1])f.link('steel/mid',[s*.13,y,-.4],[s*.11,y,-.24],.016,.003,8)}
  }
  f.hoop('copper/bronze',[0,.135,0],'y',.42,.3,.04,.008,44)
  const up=f.face([0,.12,0],'y');ringOf(up,O,.435,f.lite?8:14,.024)
  f.hose('rubber',[[.2,.05,-.4],[.12,.0,-.5],[-.06,-.1,-.42],[-.1,-post,-.24]],.034)
}
// The house: one thick block that closes the back, two cheeks that carry the axle, the motor of the search bar behind.
function house(f){
  f.disk('cast/frame',[0,.19,0],'y',.4,.08,.02,44)
  f.hull('armor','y',[[.22,0,-.08,.44,.68,.09],[.4,0,-.12,.44,.62,.1],[.62,0,-.24,.36,.36,.08],[.76,0,-.3,.28,.26,.06]],.022)
  for(const s of [-1,1]){
    f.plate('steel/mid','x',[[-.3,.2],[-.3,.42],[-.12,.72],[.0,.77],[.1,.75],[.17,.64],[.26,.2]].map(([z,y])=>[z,y]),s*.175-.035,s*.175+.035,.014)
    const o=f.face([s*.22,.33,-.13],'x',s);bolts(o,[[-.2,.05],[.2,.05]],0,.02)
  }
  // The back is what its own pilot sees: a grille, a warning, a rail to climb it by.
  const b=f.at([0,.34,-.427],[-.055,PI,0]);b.grille([0,.05,.01],.3,.16,4,'steel/mid',.05);chevrons(b,[0,-.07,.003],.3,.05,5,'hazard')
  f.disk('steel/mid',[0,.79,-.4],'y',.1,.1,.016,28);f.disk('copper/bronze',[0,.85,-.4],'y',.075,.03,.006,24)
  for(const s of [-1,1])f.hose('rubber',[[s*.1,.7,-.34],[s*.16,.8,-.24],[s*.14,.74,-.06]],.02)
}
// The search bar: a long curved mirror with its feed in front.
function bar(f){
  const g=f.at(MAST)
  g.disk('steel/mid',[0,.05,0],'y',.055,.14,.01,20)
  g.hull('dish/light','x',[[-.5,.17,-.02,.06,.2,.015],[-.26,.17,-.05,.07,.27,.02],[.26,.17,-.05,.07,.27,.02],[.5,.17,-.02,.06,.2,.015]].map(([t,y,z,w,h,c])=>[t,z,y,w,h,c]),.008)
  if(!far(f))for(let i=0;i<9;i++)g.pad('dark',[(i-4)*.105,.17,-.012],.02,.2,.012,.004,.002)
  g.plate('steel/mid','x',[[-.05,.02],[.16,.02],[.2,.1],[.17,.12],[.12,.07],[-.05,.07]].map(([z,y])=>[z,y]),-.02,.02,.006);g.pad('dark',[0,.13,.18],.3,.05,.05,.014,.008)
}
// Everything that tips: the axle, the dish, and both guns without their barrels.
function guns(f){
  const g=f.at(PIVOT)
  g.disk('nickel',O,'x',.07,.98,.012,24)
  // The dish, deep, with its horn on three legs.
  const d=g.at([0,.1,.2])
  d.hull('cast/frame','z',[[-.16,0,-.04,.2,.24,.05],[.03,0,0,.24,.26,.06]],.014)
  const n=far(f)?10:f.lite?18:44
  pipe(d,'dish/light',[[.03,.02],[.1,.03],[.19,.075],[.25,.15],[.265,.15],[.265,.12],[.2,.03],[.1,-.02],[.03,-.02]],n,n)
  pipe(d,'steel/mid',[[.245,.135],[.275,.135],[.275,.165],[.245,.165]],n,n);d.disk('dark',[0,0,.02],'z',.045,.05,.008,20)
  d.link('steel/mid',[0,0,.02],[0,0,.2],.022,.004,12);d.disk('dark',[0,0,.22],'z',.05,.07,.014,20)
  if(!f.lite)for(let i=0;i<3;i++){const a=i*2*PI/3+PI/2;d.link('steel/mid',[.22*cos(a),.22*sin(a),.12],[.035*cos(a),.035*sin(a),.215],.009,.002,8)}
  for(const s of [-1,1]){
    const q=g.at([s*GUN,0,0])
    // Receiver, buffer and the water jacket that the barrel slides in.
    q.hull('cast/frame','z',[[-.52,0,-.01,.17,.2,.04],[-.44,0,0,.21,.27,.05],[.24,0,0,.21,.27,.05],[.32,0,0,.19,.2,.05]],.014)
    q.disk('steel/mid',[0,0,-.55],'z',.075,.1,.016,24)
    pipe(q,'steel/mid',[[.06,.3],[.115,.3],[.115,.64],[.1,.67],[.06,.67]],32,far(f)?8:12)
    for(const z of [.38,.47,.56])if(!f.lite)pipe(q,'dark',[[.11,z-.014],[.121,z-.014],[.121,z+.014],[.11,z+.014]],32)
    const o=q.face([s*.106,0,0],'x',s)
    slab(o.at([s*.1,0,.012]),'armor',[[-.29,-.1],[-.29,.07],[-.24,.115],[.27,.115],[.3,.08],[.3,-.06],[.25,-.1]],{t:.05,c:.02,back:.02,b:.006})
    if(!far(f)){o.pad('gap',[s*.03,-.0,.013],.2,.07,.01,.02,.001);bolts(o,[[s*-.15,0],[s*.36,0]],.013,.018)}
    // The tray: four posts and a floor. The brass stands open between them, so one can count it.
    for(const z of [-.27,.13])for(const x of [-.15,.15])q.pad('steel/mid',[x,.31,z],.03,.4,.045,.008,.006)
    for(const z of [-.27,.13]){q.pad('steel/mid',[0,.14,z],.3,.05,.034,.012,.006)}
    q.pad('steel/mid',[s*.15,.5,-.07],.032,.04,.43,.01,.006)
    // Chute for the empty cases.
    q.at([s*.13,-.1,-.14],[0,0,s*.5]).pad('dark',O,.16,.09,.2,.02,.01)
  }
}
const barrel=s=>f=>{
  const q=f.at([s*GUN,PIVOT[1],PIVOT[2]]),n=far(f)?8:12
  pipe(q,'steel/mid',[[.034,.3],[.058,.3],[.052,.8],[.046,1.06],[.034,1.06]],30,n)
  // The flash cone, black inside and out.
  pipe(q,'soot/dark',[[.036,1.0],[.062,1.0],[.066,1.06],[.112,LONG-.02],[.108,LONG],[.094,LONG],[.05,1.08],[.036,1.06]],32,far(f)?8:14)
  if(!f.lite)for(let i=0;i<4;i++)q.hoop('dark',[0,0,.74+i*.055],'z',.064,.05,.018,.004,24)
}
// One clip: four rounds side by side in a steel strip.
const clip=(s,i)=>f=>{
  const q=f.at([s*GUN,PIVOT[1]+.185+i*LAYER,PIVOT[2]-.07])
  if(far(f)){q.pad('brass/bronze',[0,0,-.06],.26,.064,.3,.012,.001);return}
  q.pad('steel/mid',[0,-.03,-.16],.27,.03,.03,.006,.003)
  for(let k=0;k<4;k++){
    const r=q.at([(k-1.5)*.066,0,0])
    r.turn('brass/bronze',O,'z',[[.02,-.21],[.032,-.205],[.032,.06],[.022,.09]],f.lite?6:14)
    r.turn('shell/dark',O,'z',[[.021,.08],[.021,.12],[.013,.19],[.004,.215]],f.lite?6:12)
  }
}

const SIDES={L:1,R:-1}
// The rules turn it with guard.yaw and guard.pitch. `used` counts the bursts, and the two guns take turns.
export const model={
  joints:{
    turret:{at:[0,.15,0],turn:{y:{'guard.yaw':1}}},bar:{at:MAST,parent:'turret',turn:{y:{spun:1}}},guns:{at:PIVOT,parent:'turret',turn:{x:{'guard.pitch':1}}},
    ...Object.fromEntries(Object.entries(SIDES).map(([n,s])=>['barrel'+n,{at:[s*GUN,PIVOT[1],.3],parent:'guns',move:{z:{['kick'+n]:-.15}}}]))
  },
  signals:{kickL:level=>Math.round(level('used'))%2?level('recoil'):0,kickR:level=>Math.round(level('used'))%2?0:level('recoil')},
  parts:{
    body:{draw:(f,fit)=>base(f,fit??{})},turret:{joint:'turret',draw:house,hit:[{box:[[0,.45,-.1],[.5,.7,.8]]}]},bar:{joint:'bar',draw:bar},
    guns:{joint:'guns',draw:guns,hit:Object.values(SIDES).map(s=>({box:[[s*GUN,PIVOT[1]+.12,-.08],[.36,.6,.9]]}))},
    ...Object.fromEntries(Object.entries(SIDES).map(([n,s])=>['barrel'+n,{joint:'barrel'+n,draw:barrel(s),hit:[{capsule:[[s*GUN,PIVOT[1],.4],[s*GUN,PIVOT[1],LONG]],r:.09}]}])),
    // The last clip lies at the bottom of the right stack. Bursts take them from the top, left and right in turn.
    ...Object.fromEntries(CLIP.flatMap(i=>[['clip'+2*i,{joint:'guns',draw:clip(-1,i)}],['clip'+(2*i+1),{joint:'guns',draw:clip(1,i)}]]))
  },
  muzzle:Object.values(SIDES).map(s=>[s*GUN,PIVOT[1],PIVOT[2]+LONG]),tip:'guns',
  finishes:{armor:[0x4d5149,.3,.55],'dish/light':[0x8f8d80,.18,.5],'shell/dark':[0x6b3a22,.4,.45]}
}
