// Leap jets: two rocket engines in one yoke, and the fuel tank that they empty between them. Metres, in the frame of the
// seat: +y up, +z ahead, the plate on the back at z = 0. The bells are written pointing straight down, as they burn. At
// rest they are folded back, and you look into them from behind.
//   tank > feed line > turbopump > injector dome > chamber > throat > bell
import {O, PI, pipe, ringOf, bolts, rail, plaque, stencil, chevrons, far} from '../../../arsenal/gunsmith.js'
import {loft, smoothShade} from '../../../../geometry-quality-kit/procedural-mesh.js'
import {bracket} from '../bracket.js'

// The trunnions of the left engine, the depth and radius of its mouth, and how far it is folded back at rest.
export const TRUNNION=[.98,.5,-.92],MOUTH={deep:1.5,r:.62},FOLD=1.02
// A round the same way for both engines: s is +1 on the left.
const on=s=>TRUNNION.map((n,i)=>i?n:s*n)
// Where the frame behind it stands on each back.
const FOOT={kestrel:[-.2,1],broadside:[-.3,.4],thunderhead:[-1.2,.1],longreach:[-.4,.4],stiletto:[-.4,1.1]}
export const paint={
  skin:[0x74776f,.26,.55],'band/light':[0xa8641c,.2,.56],'cast/frame':[0x3a3b3f,.55,.56],
  'bell/mid':[0x66676b,.8,.42],'straw/bronze':[0x5f5348,.78,.46],'blue/mid':[0x41434c,.78,.46],'burnt/dark':[0x1b1a1b,.5,.7],'copper/bronze':[0x6a4030,.8,.42],
  'ember/glass':[0x35150a,.1,.7,0xff5a1a,.6]
}
// The wall of the bell: radius at each depth below the trunnion.
const BELL=[[.2,.27],[.3,.345],[.45,.425],[.65,.5],[.9,.56],[1.2,.6],[1.5,.62]]
const wall=z=>{const i=Math.max(1,BELL.findIndex(p=>p[0]>=z)),[a,b]=[BELL[i-1],BELL[i]],u=(z-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*u}

// Cooling tubes: a fluted wall between two depths, open all the way through.
function tubes(f,mat,from,to,n,out=0,thick=.03){
  const zs=[from,...BELL.map(p=>p[0]).filter(z=>z>from+.02&&z<to-.02),to],k=f.lite?20:2*n
  const row=i=>{
    const a=i*2*PI/k,up=f.lite||i%2?0:.02,[c,s]=[Math.cos(a),Math.sin(a)]
    return [...zs.map(z=>[wall(z)+up+out,z]),...zs.slice().reverse().map(z=>[wall(z)-thick+out,z])].map(([r,z])=>[r*c,r*s,z])
  }
  const m=loft(Array.from({length:k},(_,i)=>row(i)),{closeU:true,closeV:true})
  smoothShade(m,f.lite?40:24).shading.edge=.03
  return f.add(mat,m,'race')
}
const band=(f,z,{w=.05,h=.045,mat='steel/mid'}={})=>pipe(f,mat,[[wall(z)-.012,z-w/2],[wall(z)+h*.7,z-w/2],[wall(z)+h,z-w/4],[wall(z)+h,z+w/4],[wall(z)+h*.7,z+w/2],[wall(z)-.012,z+w/2]],36,20)

// What turns on the trunnions. `e` looks along the flame, with its own +y towards the front of the mech.
const aft=(f,s)=>f.at(on(s)).face(O,'y',-1)
export function engine(f,s){
  const e=aft(f,s)
  if(far(e)){e.turn('cast/frame',O,'z',[[.02,-.52],[.3,-.36],[.28,.24]],10);return}
  // Injector dome, chamber and throat, one forging.
  e.turn('cast/frame',O,'z',[[.02,-.52],[.15,-.5],[.25,-.44],[.3,-.36],[.3,-.3]],40)
  e.turn('steel/mid',O,'z',[[.345,-.3],[.36,-.285],[.36,-.235],[.345,-.22]],40)
  e.turn('dark',O,'z',[[.29,-.24],[.3,-.2],[.3,.0],[.25,.11],[.215,.17],[.215,.2],[.27,.24]],40)
  ringOf(e,[0,0,-.215],.325,12,.019,.1)
  // Trunnion pins, in the bearings of the yoke.
  for(const k of [-1,1]){e.disk('steel/mid',[k*.32,0,-.06],'x',.15,.12,.02,28);e.disk('nickel',[k*.43,0,-.06],'x',.1,.16,.012,28)}
  // Fuel comes in through the ring at the throat and goes round the tubes before it burns.
  pipe(e,'copper/bronze',[[.27,.15],[.34,.135],[.39,.17],[.4,.22],[.37,.265],[.3,.27]],40,20)
  if(!e.lite)for(let i=0;i<10;i++){const a=i*PI/5+.2;e.link('copper/bronze',[.33*Math.cos(a),.33*Math.sin(a),.2],[.38*Math.cos(a),.38*Math.sin(a),.32],.026,.006,10)}
  // The pump that feeds it hangs on the inner side, and blows what drove it into the bell.
  const p=e.at([-s*.4,.12,-.2])
  p.turn('cast/frame',O,'z',[[.02,-.34],[.09,-.33],[.12,-.29],[.12,-.2],[.155,-.17],[.165,-.09],[.12,-.05],[.1,.02],[.15,.05],[.165,.12],[.15,.19],[.08,.22],[.02,.22]],28)
  p.disk('copper/bronze',[0,0,-.02],'z',.108,.03,.006,24)
  e.hose('steel/mid',[[-s*.4,.12,.0],[-s*.44,.14,.14],[-s*.5,.12,.34],[-s*.51,.06,.5]],.062)
  e.hose('copper/bronze',[[-s*.36,.16,-.36],[-s*.24,.13,-.46],[-s*.1,.03,-.53],[0,0,-.5]],.055)
  // The gimbal: two rams from the head to the first stiffener.
  for(const a of [.75,2.4]){
    const [c,d]=[Math.cos(a)*s,Math.sin(a)],P=[.34*c,.34*d,-.24],Q=[.5*c,.5*d,.5]
    e.link('frame',P,Q.map((n,i)=>P[i]+(n-P[i])*.55),.045,.01,18);e.link('chrome',Q.map((n,i)=>P[i]+(n-P[i])*.5),Q,.026,.004,14)
    e.disk('steel/mid',P,'z',.06,.09,.012,16)
  }
}
// The bell is a part of its own, because it glows after a burn and cools down slowly.
export function bell(f,s){
  const e=aft(f,s)
  if(far(e)){pipe(e,'burnt/dark',[[.27,.2],[.52,.7],[.67,1.52],[.6,1.52],[.2,.3]],10);return}
  tubes(e,'bell/mid',.22,.62,30);tubes(e,'straw/bronze',.6,.86,30,.004);tubes(e,'blue/mid',.84,1.12,30);tubes(e,'burnt/dark',1.1,MOUTH.deep,30,.004)
  for(const z of e.lite?[.5,.98]:[.5,.74,.98])band(e,z)
  band(e,1.22,{w:.07,h:.055,mat:'cast/frame'})
  // A thick rolled lip.
  pipe(e,'burnt/dark',[[.585,1.4],[.655,1.4],[.68,1.43],[.68,1.5],[.655,1.535],[.6,1.535],[.58,1.51]],44,26)
  // The plug at the end of the throat, and what glows behind it.
  e.disk('ember/glass',[0,0,.235],'z',.2,.02,.003,28)
  e.turn('burnt/dark',O,'z',[[.12,.24],[.12,.3],[.05,.42],[.01,.43]],20)
  for(let i=0;i<8;i++)e.at(O,[0,0,i*PI/4]).pad('burnt/dark',[.155,0,.27],.09,.028,.05,.008,.004)
}

// What stays on the back: the plate, the yoke with its four bearings and the tank.
export function pack(f){
  const lite=far(f)
  bracket(f,FOOT)
  // Plate and keel.
  f.plate('cast/frame','z',[[-.5,-.62],[-.62,-.45],[-.62,.72],[-.44,.95],[.44,.95],[.62,.72],[.62,-.45],[.5,-.62]],-.16,.02,.025)
  f.hull('steel/mid','z',[[-.36,0,.12,.72,1.2,.14],[-.14,0,.12,.86,1.38,.16]],.02)
  // The yoke: one forged beam that ends in a fork round each engine.
  const [x,y,z]=TRUNNION,beam=[[y-.17,z+.1],[y-.17,z-.12],[y-.06,z-.2],[y+.15,z-.2],[y+.26,z-.08],[y+.26,z+.16],[y+.1,z+.32],[y-.05,z+.32]].map(([a,b])=>[b,a])
  f.plate('cast/frame','x',[[-.3,y-.34],[z+.12,y-.2],[z-.1,y-.05],[z-.1,y+.2],[z+.1,y+.32],[-.3,y+.42]],-.36,.36,.03)
  if(lite){
    for(const s of [-1,1])f.hull('cast/frame','x',[[-.62,.06,.1,.4,.5],[-.3,.2,.62,.3,.2],[.3,.2,.62,.3,.2],[.62,.06,.1,.4,.5]].map(([u,v,w,a,b])=>[s*x+u,z+v,y+w,a,b,.06]),0)
    f.at([0,.62,-.86]).turn('skin',O,'y',[[.02,-.74],[.36,-.42],[.36,.42],[.02,.74]],10)
    return
  }
  bolts(f.face([0,0,-.16],'z',-1),[[-.53,-.38],[.53,-.38],[-.53,.62],[.53,.62],[-.53,.12],[.53,.12]],0,.045)
  for(const s of [-1,1]){
    f.plate('cast/frame','x',beam,s>0?x-.62:-x+.4,s>0?x-.4:-x+.62,.03)
    f.plate('cast/frame','x',beam,s>0?x+.4:-x-.6,s>0?x+.6:-x-.4,.03)
    // The outer cheek is held by a bridge over the top of the engine.
    f.hull('cast/frame','x',[[-.585,.06,.2,.34,.3],[-.5,.1,.36,.34,.3],[-.3,.2,.62,.3,.2],[.3,.2,.62,.3,.2],[.5,.1,.36,.34,.3],[.585,.06,.2,.34,.3]].map(([u,v,w,a,b])=>[s*x+u,z+v,y+w,a,b,.06]),.025)
    for(const [k,o] of [[x+.6,1],[x-.62,-1]]){
      const b=f.face([s*k,y,z],'x',s*o);b.disk('steel/mid',[0,0,.02],'z',.19,.07,.018,32);b.disk('nickel',[0,0,.065],'z',.105,.04,.01,24);b.disk('dark',[0,0,.09],'z',.05,.02,.005,6)
      ringOf(b,[0,0,.055],.148,6,.019,.2)
    }
    // Number and stripes on the outer cheek.
    const g=f.face([s*(x+.6),y,z],'x',s);chevrons(g,[0,-.115,.002],.24,.05,4,'band/light')
  }
  tank(f)
}
// Everything that it burns in one leap is in here.
function tank(f){
  const t=f.at([0,.62,-.86]),h=.74,r=.36
  t.turn('skin',O,'y',[[.02,-h],[r*.45,-h+.03],[r*.8,-h+.13],[r,-h+.32],[r,h-.32],[r*.8,h-.13],[r*.45,h-.03],[.02,h]],44)
  for(const y of [-.4,.4]){t.disk('cast/frame',[0,y,0],'y',r+.028,.075,.012,44);for(const a of [-.5,PI+.5])t.at([(r+.05)*Math.cos(a),y,(r+.05)*Math.sin(a)],[0,-a,0]).pad('steel/mid',O,.07,.1,.13,.015,.006)}
  t.disk('band/light',[0,.24,0],'y',r+.006,.09,.004,44)
  stencil(t.at([0,-.05,-r-.001],[0,PI,0]),'60',O,.3)
  // Filler neck with its cap, and a guard over it.
  t.disk('steel/mid',[0,h+.02,0],'y',.12,.1,.015,28);t.disk('dark',[0,h+.1,0],'y',.09,.08,.012,8)
  rail(t.face([0,h-.06,-.02],'y'),[0,-.16,-.06],.34,.2)
  // One feed line to each pump, with its valve.
  for(const s of [-1,1]){
    f.hose('copper/bronze',[[s*.2,.0,-.95],[s*.32,-.02,-1.0],[s*.42,.14,-1.02],[s*.52,.44,-.98],[s*.57,.68,-.89],[s*.6,.86,-.8]],.05)
    f.link('steel/mid',[s*.46,.2,-1.015],[s*.52,.38,-1.0],.082,.01,20);f.disk('band/light',[s*.5,.29,-1.09],'z',.05,.05,.01,16)
  }
  plaque(f.face([0,.98,-.37],'z',-1),[.0,-.02,0],.2,.12)
}
