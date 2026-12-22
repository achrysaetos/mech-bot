import {O, PI} from '../../mech/forge.js'
import {slab} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {hexagon, nose} from './missiles.js'

// The six launch tubes on the back, three a side, spread like a fan. A bank is drawn in the frame of
// its pivot on the spine: +X outwards, +Y up, +Z forward.
const R=.37
export const PIVOT=[1.05,8.55,-2.05]
// Foot of each tube, its lean outwards, and its length above the foot.
export const TUBES=[
  {foot:[-.42,-.05,-.56],lean:.07,rise:4},
  {foot:[.57,-.2,-.56],lean:.27,rise:3.86},
  {foot:[1.5,-.58,-.56],lean:.48,rise:3.5}
]
const BACK=-.1
const stand=(f,{foot,lean})=>f.at(foot,[BACK,0,-lean])
// Middle of the mouth and the line of fire, in the frame of the bank.
export function muzzle({foot,lean,rise}){
  const up=[Math.sin(lean),Math.cos(BACK)*Math.cos(lean),Math.sin(BACK)*Math.cos(lean)]
  return {at:foot.map((n,i)=>n+up[i]*(rise+.8)),dir:up}
}
export const volume=({foot,lean,rise})=>{
  const {dir}=muzzle({foot,lean,rise}),along=s=>foot.map((n,i)=>n+dir[i]*s)
  return {capsule:[along(-.35),along(rise+.2)],r:.45}
}

export function bank(f,s){
  // A pivot drum and a three-armed bracket that the tubes are clamped to.
  f.disk('frame',[0,-.1,.02],'z',.44,.46,.03,40);f.disk('bronze',[0,-.1,-.16],'z',.5,.08,.014,40)
  f.face([0,-.1,-.3],'z',-1).hub(O,.36,'mid',8)
  for(const [y,h,z] of [[.42,.3,-.26],[-.3,.24,-.26],[2.5,.2,-.88]]){
    const at=TUBES.map(t=>[t.foot[0]+Math.sin(t.lean)*y,t.foot[1]+Math.cos(t.lean)*y])
    for(let i=0;i<2;i++){
      const [a,b]=[at[i],at[i+1]],w=Math.hypot(b[0]-a[0],b[1]-a[1])
      f.at([(a[0]+b[0])/2,(a[1]+b[1])/2,z],[0,0,Math.atan2(b[1]-a[1],b[0]-a[0])]).pad(y>1?'mid':'armor',O,w-(y>1?R*1.4:-.1),h,.16+i*.02,.05,.02)
    }
  }
  // The cradle: two armour plates that hold the breeches and make one weapon of the three tubes.
  const rear=f.at([.62,.3,-1.12],[-BACK,PI,.17]),read=s<0?rear.flip(-1):rear
  slab(rear,'armor',[[-1.42,-.12],[-1.3,.4],[-.5,.66],[.86,.66],[1.14,.34],[1.02,-.46],[.7,-.74],[-.82,-.74]],{t:.26,c:.09})
  rear.panel('light',[[-.98,-.08],[-.92,.24],[-.46,.38],[.7,.38],[.86,.18],[.78,-.28],[.6,-.4],[-.68,-.4]],-.05,.035,.026,.03,.01)
  read.code(s*.4,0,.035,.4,'armor','27');rear.at([-.34,-.02,.035]).grille(O,.56,.4,4,'frame',.06);pin(rear,[[-1.2,-.06],[-.52,.49],[.94,.4],[.84,-.46],[-.76,-.51]],0,.034)
  for(const [x,y] of [[-.72,-.72],[.46,-.72]]){const jaw=rear.at([x,y,-.1]);jaw.pad('graphite',O,.42,.34,.26,.07,.02);jaw.at([0,-.04,.13]).slash(-.07,0,0,.04,.14,'ivory',3)}
  TUBES.forEach((t,i)=>tube(stand(f,t),t.rise,s>0?5-2*i:6-2*i,s))
}

function tube(f,top,number,s){
  // Breech with a blast vent, body, and a heavy collar round the mouth.
  f.turn('frame',O,'y',[[R*.5,-.82],[R*.72,-.82],[R*.86,-.62],[R*.96,-.5],[R*.5,-.5]],40)
  f.hoop('bronze',[0,-.82,0],'y',R*.62,R*.4,.12,.012,32);f.disk('gap',[0,-.8,0],'y',R*.45,.06,.008,24)
  f.turn('light',O,'y',[[R*.6,-.52],[R*.97,-.5],[R,-.46],[R,top-.62],[R*.6,top-.62]],48)
  for(const [y,h,m,k] of [[-.4,.1,'graphite',1.05],[.42,.26,'dark',1.075],[-.24,.1,'dark',1.06],[1.5,.86,'armor',1.03],[1.04,.05,'nickel',1.05],[1.96,.05,'nickel',1.05],[top-.95,.08,'graphite',1.05]])f.disk(m,[0,y,0],'y',R*k,h,.012,48)
  // Clamps: two ears and a bolt on the outside of each strap.
  for(const y of [.42,-.24]){
    const c=f.at([0,y,-R*1.1]);c.pad('mid',O,.24,.16,.14,.03,.012);c.face([0,0,-.07],'z',-1).bolt(0,0,0,.045)
  }
  // Strongback up the rear of the body, with rungs.
  const spine=f.at([0,(top-.66)/2+.565,-R*.98]),tall=top-1.86
  for(const k of [-1,1])spine.pad('graphite',[k*.105,0,-.03],.06,tall,.15,.02,.008);if(!f.lite)for(let k=0;k<5;k++)spine.pad('mid',[0,(k/4-.5)*(tall-.16),-.03],.25,.07,.11,.02,.008)
  // Umbilical down the front of the body.
  f.pad('graphite',[-.16,(top+.6)/2+.52,R*.93],.13,top-2.7,.09,.025,.01)
  if(!f.lite)for(let k=0;k<4;k++)f.pad('mid',[-.16,2.24+k*(top-2.95)/3,R*.97],.19,.07,.1,.02,.008)
  f.hose('rubber',[[-.16,2.1,R*.98],[-.2,1.6,R*1.16],[-.22,1,R*1.14],[-.16,.62,R*1.02]],.034)
  const mark=f.at([.06,1.5,R*1.03]).flip(s);mark.code(0,.1,0,.3,'ivory',String(number));mark.warning([0,-.2,.002],.72,'ivory')
  // Muzzle collar.
  f.turn('armor',O,'y',[[R*.8,top-.66],[R*1.02,top-.66],[R*1.17,top-.52],[R*1.17,top-.1],[R*1.1,top],[R*.88,top],[R*.88,top-.3],[R*.8,top-.36]],48)
  f.hoop('ivory',[0,top-.17,0],'y',R*1.19,R*1.1,.06,.008,48)
  f.hoop('bronze',[0,top-.6,0],'y',R*1.1,R*.9,.05,.008,48)
  for(let k=0;k<10;k++){const a=k*PI/5+PI/10;f.at([R*1.165*Math.cos(a),top-.34,R*1.165*Math.sin(a)],[0,PI/2-a,0]).bolt(0,0,0,.03)}
  f.disk('gap',[0,top-.34,0],'y',R*.87,.05,.006,36)
  f.disk('light',[0,top-.16,0],'y',R*.66,.4,.012,36);f.disk('graphite',[0,top-.02,0],'y',R*.68,.05,.006,36)
  nose(f.at([0,top+.06,0],[-PI/2,0,0]),R*.64,.66)
  // The blast lid stands open behind the mouth.
  const lid=f.at([0,top-.06,-R*1.2],[-.3,0,0])
  lid.disk('frame',[0,0,-.04],'x',.075,.5,.012,20);for(const k of [-1,1])lid.disk('bronze',[k*.2,0,-.04],'x',.092,.06,.01,20)
  for(const k of [-1,1])lid.pad('mid',[k*.1,.12,-.03],.09,.3,.09,.02,.01)
  const plate=lid.at([0,.14+R*1.02,0]),six=k=>hexagon(R*k,PI/6)
  plate.plate('light','z',six(1.24),-.1,0,.02);plate.plate('armor','z',six(.86),-.135,-.08,.014);plate.border('graphite',six(1.12),-.02,.05,.06,.01);plate.plate('dark','z',six(.8),-.02,.035,.01)
  for(let k=0;k<3;k++)plate.at([0,0,.035+k*.004],[0,0,k*PI/3]).pad('frame',O,R*1.3,.07,.05,.014,.006)
  plate.disk('nickel',[0,0,.06],'z',.06,.05,.008,20)
  plate.face([0,0,-.135],'z',-1).slash(-.1,0,0,.05,.18,'ivory',3)
  f.ram([.2,top-.5,-R*1.12],[.2,top+.22,-R*1.2-.17],.042)
}
