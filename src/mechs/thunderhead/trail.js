// The trails: one long arm on each heel, like those of a towed howitzer. Folded up behind the calf
// while the mech walks. To dig in, the arm swings down and back and drives its spade into the floor.
import {O, PI} from '../../mech/forge.js'
import {slab, mirrorX} from '../../mech/plating.js'
import {pins} from './kit.js'

const {sin,cos}=Math
export const TOE=.2,FOLD=.1,BITE=1.83,REACH=2.3,LUG=1.34
const SIZE=1.06
// Heel fittings in the coordinates of the foot, in metres: the upright pin of the yoke, the hinge of the
// arm and the foot of the jack.
export const PIN=[0,.6,-1.62],HINGE=[0,.6,-1.92],JACK=[0,1.0,-1.62]
// A point of the left foot, in model coordinates. s is -1 for the right foot.
export const onFoot=(ankle,s,[x,y,z])=>[s*(ankle[0]+x*cos(TOE)+z*sin(TOE)),y,ankle[2]-x*sin(TOE)+z*cos(TOE)]
// A point of the folded arm: `up` along it from the hinge, `out` to the front of it.
const onArm=(ankle,s,up,out=0)=>onFoot(ankle,s,[0,HINGE[1]+up*cos(FOLD)-out*sin(FOLD),HINGE[2]+up*sin(FOLD)+out*cos(FOLD)])
const axle=s=>[cos(TOE),0,-s*sin(TOE)]

// Joints of one trail, on the foot. `bite` runs from 0, folded, to 1, driven in.
export const trailJoints=(side,s,ankle)=>({
  ['yoke.'+side]:{parent:'ankle.'+side,at:onFoot(ankle,s,PIN),turn:{y:{bite:-s*.5}}},
  ['trail.'+side]:{parent:'yoke.'+side,at:onFoot(ankle,s,HINGE),spin:{axis:axle(s),by:{bite:-BITE}}},
  // The spade stays upright all the way down, so that it goes into the floor edge first.
  ['spade.'+side]:{parent:'trail.'+side,at:onArm(ankle,s,REACH),spin:{axis:axle(s),by:{bite:BITE-.06}}},
  ['jack.'+side]:{parent:'yoke.'+side,at:onFoot(ankle,s,JACK),look:'jackrod.'+side},
  ['jackrod.'+side]:{parent:'trail.'+side,at:onArm(ankle,s,LUG,.06),look:'jack.'+side}
})
export const trailParts=(side,s)=>{
  const zone='spade'+side,mirror=s<0,flat={turn:[0,TOE,0],mirror}
  return {
    ['yoke.'+side]:{joint:'yoke.'+side,...flat,draw:yoke},
    ['trail.'+side]:{joint:'trail.'+side,turn:[FOLD,TOE,0],mirror,zone,draw:trail,hit:[{box:[[0,REACH/2,0],[.95,REACH+.3,.5]]}]},
    ['spade.'+side]:{joint:'spade.'+side,...flat,zone,draw:spade,hit:[{box:[[0,-.6,-.12],[1.7,1.5,.35]]}]},
    ['jack.'+side]:{joint:'jack.'+side,...flat,zone,draw:f=>jack(f,f.joint('jackrod.'+side))},
    ['jackrod.'+side]:{joint:'jackrod.'+side,...flat,zone,draw:f=>rod(f,f.joint('jack.'+side))}
  }
}

// Lugs on the heel of the boot that hold the pin. Drawn with the foot.
export function heel(f){
  const g=f.at(O,O,[1/SIZE,1/SIZE,1/SIZE]),[,y,z]=PIN
  g.hull('graphite','z',[[z+.02,0,y,.9,.98,.2],[-1.3,0,y+.02,1.24,1.06,.2]],.024)
  for(const k of [-1,1]){
    g.disk('dark',[0,y+k*.4,z],'y',.3,.2,.022,30);g.disk('nickel',[0,y+k*.52,z],'y',.17,.07,.014,6)
    for(const x of [-.36,.36])g.face([x,y+k*.28,z+.03],'z',-1).bolt(0,0,0,.034)
  }
}
// The turntable between the heel and the arm.
export function yoke(f){
  const h=HINGE[2]-PIN[2]
  f.disk('frame',O,'y',.27,.58,.02,32);f.disk('bronze',[0,.02,0],'y',.285,.09,.014,32)
  f.hull('graphite','z',[[h-.16,0,0,.3,.34,.08],[h+.1,0,0,.34,.5,.1],[-.12,0,0,.42,.56,.1]],.018)
  f.disk('nickel',[0,0,h],'x',.13,1.16,.02,28)
  for(const k of [-1,1]){f.face([k*.58,0,h],'x',k).hub(O,.17,'mid',6)}
  // Horn that the jack pushes against.
  f.hull('frame','y',[[.2,0,.0,.36,.3,.06],[.4,0,.0,.3,.24,.05],[.54,0,.0,.24,.2,.05]],.014)
}
// Two box beams with the jack between them. The hinge is the origin and the arm runs up +y.
export function trail(f){
  const E=REACH
  for(const k of [-1,1]){
    const a=f.flip(k)
    a.disk('frame',[.36,0,0],'x',.24,.24,.02,32);a.disk('bronze',[.36,0,0],'x',.19,.27,.014,28)
    a.hull('light','y',[[.16,.36,0,.2,.34,.05],[.55,.35,.0,.22,.46,.06],[1.5,.33,.0,.22,.44,.06],[E-.12,.3,.0,.2,.32,.05]],.02)
    // Doubler plates and lightening holes along the web.
    const w=a.face([.462,1.0,0],'x');w.panel('armor',[[-.17,-.5],[-.17,.52],[-.09,.62],[.09,.62],[.17,.52],[.17,-.5],[.09,-.6],[-.09,-.6]],-.03,.022,.016,.018,.006)
    for(const y of [-.36,0,.36]){w.hoop('graphite',[0,y,.026],'z',.1,.066,.03,.006,24);w.disk('gap',[0,y,.022],'z',.066,.012,.003,20)}
    pins(w,[[-.12,-.18],[.12,-.18],[-.12,.18],[.12,.18]],.022,.016)
    a.hose('rubber',[[.5,.2,-.16],[.5,.7,-.27],[.46,1.4,-.27],[.42,E-.35,-.2]],.032)
    for(const y of [.62,1.05,1.48])a.pad('mid',[.49-.02*y,y,-.265],.08,.07,.07,.015,.005)
  }
  // Cross plates keep the beams apart. The gap between them is for the jack.
  f.pad('graphite',[0,.36,-.2],.52,.24,.07,.04,.012)
  f.hull('graphite','y',[[1.62,0,0,.52,.34,.06],[E-.3,0,0,.46,.3,.05]],.018)
  f.disk('nickel',[0,LUG,.06],'x',.075,.6,.012,22)
  const b=f.at([0,1.82,-.19],[0,PI,0]);b.slash(-.08,0,0,.045,.16,'ivory',3)
  f.disk('frame',[0,E,0],'x',.2,.78,.02,32);f.disk('bronze',[0,E,0],'x',.215,.1,.012,32)
  for(const k of [-1,1])f.face([k*.4,E,0],'x',k).hub(O,.16,'mid',5)
}
// The spade hangs from the end of the arm. Its lower half goes into the floor and is worn bare.
export function spade(f){
  const W=[[-.6,.1],[-.84,-.12],[-.84,-.72],[.84,-.72],[.84,-.12],[.6,.1]]
  for(const k of [-1,1]){
    const a=f.flip(k)
    a.hull('graphite','y',[[-.62,.5,-.18,.13,.2,.03],[-.2,.5,-.09,.14,.36,.04],[.16,.5,0,.14,.36,.05]],.014)
    a.disk('bronze',[.5,0,0],'x',.15,.17,.012,26);a.face([.59,0,0],'x').bolt(0,0,0,.05)
    // Wings bent forward, so that the soil cannot slip round the blade.
    const w=a.at([.82,-.42,-.2],[0,-.55,0]);w.plate('light','z',[[-.02,.3],[.2,.18],[.2,-.36],[-.02,-.36]],-.04,.04,.012);w.plate('nickel','z',[[-.02,-.375],[.2,-.375],[.2,-.88],[-.02,-1.02]],-.035,.035,.01)
  }
  const b=f.at([0,0,-.3],[0,PI,0])
  slab(b,'light',W.map(([x,y])=>[x,Math.max(y,-.4)]),{t:.1,c:.035,under:null})
  b.slash(-.42,-.13,0,.07,.22,'ivory',2);b.slash(.36,-.13,0,.07,.22,'ivory',2)
  pins(b,[[-.7,-.3],[.7,-.3],[-.56,.02],[.56,.02],[0,-.3]],0,.026)
  // Cutting plate with five teeth.
  b.plate('nickel','z',[[-.84,-.42],[.84,-.42],[.8,-1.0],[-.8,-1.0]],-.11,-.03,.012)
  for(let i=0;i<5;i++)b.hull('frame','y',[[-1.3,(i-2)*.36,-.075,.08,.05,.012],[-1.06,(i-2)*.36,-.07,.2,.12,.02],[-.8,(i-2)*.36,-.07,.2,.16,.03]],.004)
  for(const x of [-.56,-.19,.19,.56])f.hull('mid','y',[[-.98,x,-.205,.08,.05,.012],[-.5,x,-.17,.08,.12,.02],[-.1,x,-.16,.08,.12,.02]],.004)
}
// The jack that drives the arm down: its barrel on the yoke, its rod on the arm.
function jack(f,q){
  const at=t=>q.map(n=>n*t)
  f.disk('frame',O,'x',.12,.24,.014,24)
  for(const [a,b,r,m] of [[.06,.9,.105,'mid'],[.1,.2,.12,'frame'],[.52,.57,.116,'dark'],[.84,.93,.125,'nickel']])f.link(m,at(a),at(b),r,.012,26)
}
function rod(f,q){
  const at=t=>q.map(n=>n*t)
  f.disk('frame',O,'x',.115,.2,.014,24);f.link('chrome',at(.05),at(1.0),.062,.008,22);f.link('frame',at(.04),at(.12),.09,.01,20)
}
