import {O, PI} from '../../mech/forge.js'
import {slab, mirrorX} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {hexagon, nose} from './missiles.js'

// The six launch tubes on the back, three a side, stepping down outwards. A bank is drawn in the frame
// of its pivot on the back armour: +X outwards, +Y up, +Z forward.
const R=.38
export const PIVOT=[1.06,8.5,-1.84]
// Foot of each tube, its lean outwards, and its length above the foot.
export const TUBES=[
  {foot:[-.44,0,-.34],lean:.05,rise:4.15},
  {foot:[.42,-.06,-.46],lean:.16,rise:3.55},
  {foot:[1.27,-.16,-.58],lean:.27,rise:2.95}
]
const RAKE=-.2,CLAMP=2.2,LIP=.52
const stand=(f,{foot,lean})=>f.at(foot,[RAKE,0,-lean])
const up=({lean})=>[Math.sin(lean),Math.cos(RAKE)*Math.cos(lean),Math.sin(RAKE)*Math.cos(lean)]
const along=(tube,s)=>tube.foot.map((n,i)=>n+up(tube)[i]*s)
// Just clear of the missile's tip, and the line of fire, in the frame of the bank.
export const muzzle=tube=>({at:along(tube,tube.rise+.72),dir:up(tube)})
export const volume=tube=>({capsule:[along(tube,-.4),along(tube,tube.rise+.2)],r:.44})

export function bank(f,s){
  f.disk('frame',[0,-.1,.02],'z',.44,.46,.03,40);f.disk('bronze',[0,-.1,-.14],'z',.5,.08,.014,40)
  // A pylon rises from the back armour to the clamp.
  const pylon=f.at([.06,0,0],[0,0,-.06])
  pylon.plate('armor','x',[[.98,.2],[.84,.66],[-.1,2.0],[-.4,2.0],[.02,-.62],[.6,-.62]],-.19,.19,.04)
  for(const k of [-1,1]){const side=pylon.flip(k);side.panel('graphite',[[.68,.3],[.6,.56],[.0,1.42],[-.08,1.2],[.14,-.36],[.46,-.36]],.16,.215,.026,.03,.01,'x');side.ram([.27,-.2,.5],[.27,1.62,-.2],.06)}
  // The breech yoke, and a clamp that goes right round the three tubes.
  const yoke=stand(f,TUBES[1]).at([0,-.12,0],[0,.14,0])
  slab(yoke.at([0,0,-R-.2],[0,PI,0]),'graphite',mirrorX([[1.18,.2],[1.3,.04],[1.18,-.2]]),{t:.24,c:.06})
  for(const x of [-.43,.43])yoke.at([x,0,-R-.2],[0,PI,0]).hub(O,.15,'mid',6)
  const clamp=stand(f,TUBES[1]).at([-.03,CLAMP,0]),band=mirrorX([[1.3,.3],[1.5,.12],[1.5,-.16],[1.34,-.3]])
  const rear=clamp.at([0,0,-R-.2],[0,PI,0]),fore=clamp.at([0,0,R+.2])
  slab(rear,'light',band,{t:.26,c:.08});slab(fore,'light',band,{t:.26,c:.08})
  for(const k of [-1,1]){clamp.pad('graphite',[k*1.44,-.01,0],.15,.38,1.0,.04,.016);clamp.face([k*1.515,0,0],'x',k).hub(O,.14,'mid',6)}
  for(const side of [rear,fore])pin(side,[[-1.36,.0],[-.5,.16],[.5,.16],[1.36,.0],[-.5,-.16],[.5,-.16]],0,.034)
  if(s>0)rear.code(0,0,0,.36,'armor','27');else rear.flip(-1).slash(-.2,0,0,.08,.3,'armor',4)
  TUBES.forEach((t,i)=>{tube(stand(f,t),t.rise);fore.flip(s).code(s*(i-1)*1.0,0,0,.37,'armor',String(s>0?5-2*i:6-2*i))})
}

function tube(f,top){
  // Breech with a blast vent, a dark lower body, a pale upper one, and a heavy collar round the mouth.
  f.turn('frame',O,'y',[[R*.5,-.86],[R*.72,-.86],[R*.86,-.66],[R*.96,-.52],[R*.5,-.52]],40)
  f.hoop('bronze',[0,-.86,0],'y',R*.62,R*.4,.12,.012,32);f.disk('gap',[0,-.84,0],'y',R*.45,.06,.008,24)
  f.turn('armor',O,'y',[[R*.6,-.54],[R*.97,-.52],[R,-.48],[R,CLAMP+.1],[R*.6,CLAMP+.1]],48)
  f.turn('light',O,'y',[[R*.6,CLAMP+.08],[R*1.01,CLAMP+.09],[R*1.01,top-.62],[R*.6,top-.62]],48)
  for(const [y,h,m,k] of [[-.42,.1,'graphite',1.05],[.5,.16,'graphite',1.06],[1.2,.05,'nickel',1.04],[1.7,.05,'nickel',1.04],[top-.76,.12,'graphite',1.06]])f.disk(m,[0,y,0],'y',R*k,h,.012,48)
  // A ladder up the rear and a cable down the front.
  const spine=f.at([0,1.18,-R*.98]);for(const k of [-1,1])spine.pad('graphite',[k*.105,0,-.03],.06,1.24,.15,.02,.008);if(!f.lite)for(let k=0;k<4;k++)spine.pad('mid',[0,(k/3-.5)*.98,-.03],.25,.07,.11,.02,.008)
  f.hose('rubber',[[-.16,1.9,R*.98],[-.2,1.4,R*1.16],[-.22,.9,R*1.14],[-.16,.55,R*1.02]],.034)
  f.turn('armor',O,'y',[[R*.8,top-.66],[R*1.02,top-.66],[R*1.16,top-.54],[R*1.16,top-.1],[R*1.09,top],[R*.88,top],[R*.88,top-LIP],[R*.8,top-LIP-.06]],48)
  f.hoop('bronze',[0,top-.62,0],'y',R*1.1,R*.9,.05,.008,48)
  if(!f.lite)for(let k=0;k<8;k++){const a=k*PI/4+PI/8;f.at([R*1.155*Math.cos(a),top-.32,R*1.155*Math.sin(a)],[0,PI/2-a,0]).bolt(0,0,0,.03)}
  f.disk('gap',[0,top-LIP,0],'y',R*.87,.05,.006,36)
  f.disk('light',[0,top-LIP+.2,0],'y',R*.62,.42,.012,36);f.disk('graphite',[0,top-.12,0],'y',R*.66,.06,.008,36)
  nose(f.at([0,top-.06,0],[-PI/2,0,0]),R*.6,.7)
  // The blast lid has swung over and hangs down the rear of its tube.
  const hinge=f.at([0,top-.12,-R*1.16-.1]);hinge.disk('frame',O,'x',.085,.5,.012,20);for(const k of [-1,1]){hinge.disk('bronze',[k*.2,0,0],'x',.1,.06,.01,20);hinge.pad('mid',[k*.15,0,.07],.1,.13,.2,.02,.01)}
  const lid=hinge.at(O,[-PI+.2,0,0]);for(const k of [-1,1])lid.pad('mid',[k*.12,.12,0],.09,.3,.09,.02,.01)
  const plate=lid.at([0,.14+R*.92,0]),six=k=>hexagon(R*k,PI/6)
  plate.plate('light','z',six(1.1),-.09,.01,.02);plate.border('graphite',six(1.0),-.01,.06,.06,.01);plate.plate('dark','z',six(.72),-.02,.042,.01)
  for(let k=0;k<3;k++)plate.at([0,0,.042+k*.004],[0,0,k*PI/3]).pad('frame',O,R*1.16,.07,.05,.014,.006)
  plate.disk('nickel',[0,0,.066],'z',.06,.05,.008,20)
}
