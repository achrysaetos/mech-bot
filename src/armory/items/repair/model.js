// The crew's own crane arm, folded like the leg of a heron. It swings out to the broken part, holds it with three
// fingers and welds. One bottle of gas is enough for one repair, and is thrown off when it is empty.
// Frame of the seat: the origin is where the neck leaves the body. The arm stands on a turntable at the foot of the
// neck, turns about AXIS and moves in the plane of y and the way it faces, which is z while it is folded.
import {O, PI, pipe, slab, stud, ringOf, bolts, stencil, chevrons, far, shape} from '../../../arsenal/gunsmith.js'

const {sin,cos}=Math,X=.62
// Lengths of the two booms and of the hand, and how far the second boom draws out. Angles from straight up, folded.
export const ARM={foot:[X,-.42,0],upper:1.35,fore:1.15,hand:.62,out:1.08,rest:{upper:-.2,fore:2.72,hand:2.15}}
const along=([x,y,z],a,l)=>[x,y+l*cos(a),z+l*sin(a)]
const S=ARM.foot,E=along(S,ARM.rest.upper,ARM.upper),W=along(E,ARM.rest.fore,ARM.fore)
export const TIP=along(W,ARM.rest.hand,ARM.hand)
const BOTTLE=[X,-.05,-.47]

function neck(f){
  f.hull('cast/frame','x',[[-1.05,0,0,.3,.34,.07],[-.5,0,0,.36,.44,.09],[-.2,-.04,0,.36,.5,.09],[-.02,-.1,0,.34,.5,.09]],.022)
  f.hull('cast/frame','y',[[-.98,.34,0,.86,.44,.1],[-.82,.3,0,.8,.46,.1],[-.5,.04,0,.36,.42,.09],[-.1,-.06,0,.3,.36,.08]],.022)
  for(const s of [-1,1]){
    f.at([-.42,s*.236,0]).pad('steel/mid',O,.44,.05,.2,.02,.012);for(const x of [-.56,-.42,-.28])stud(f.face([x,s*.26,0],'y',s),0,0,0,.034)
    // Webs that carry the bend.
    f.plate('steel/mid','z',[[-.18,-.2],[.02,-.2],[.5,-.78],[.5,-.94],[.16,-.94],[-.1,-.6]],s*.2-.03,s*.2+.03,.012)
  }
  // The bearing of the turntable.
  f.disk('steel/mid',[X,-.82,0],'y',.32,.1,.016,44);f.hoop('copper/bronze',[X,-.755,0],'y',.29,.2,.04,.008,44)
  f.disk('dark',[X,-1.0,0],'y',.2,.16,.03,32)
  f.hose('rubber',[[X-.1,-1.03,.12],[X-.3,-1.08,.24],[.05,-.9,.3],[-.2,-.5,.26],[-.42,-.2,.2],[-.6,-.05,.12]],.034)
}
function table(f){
  f.disk('cast/frame',[X,-.7,0],'y',.3,.1,.024,44)
  const up=f.face([X,-.65,0],'y');ringOf(up,O,.25,10,.024)
  // Two ears for the first boom.
  for(const s of [-1,1]){
    f.plate('steel/mid','x',[[.2,-.68],[-.22,-.68],[-.16,-.36],[-.08,-.26],[.08,-.26],[.16,-.36]].map(([z,y])=>[z,y]),X+s*.27-.035,X+s*.27+.035,.012)
    const h=f.face([X+s*.305,S[1],0],'x',s);h.hub(O,.13,'steel/mid',6)
  }
  f.disk('nickel',[X,S[1],0],'x',.065,.62,.01,24)
  // The rack of the bottle: a cup below, a strap that lets go above.
  const c=f.at(BOTTLE,[ARM.rest.upper,0,0])
  c.disk('cast/frame',[0,-.56,0],'y',.215,.12,.02,36)
  f.hull('steel/mid','z',[[-.16,X,-.62,.3,.12,.03],[-.42,X,-.6,.24,.12,.03]],.012)
  c.plate('steel/mid','x',[[.12,-.5],[.26,-.5],[.26,.1],[.18,.14],[.12,.1]].map(([z,y])=>[z,y]),-.05,.05,.01)
  for(const y of [-.24,.06]){pipe(c.face([0,y,0],'y'),'steel/mid',[[.196,-.035],[.222,-.035],[.222,.035],[.196,.035]],40,12);c.pad('steel/mid',[0,y,.215],.12,.07,.07,.014,.008)}
}
// A gas bottle as thick as a man is wide. The band is the only bright colour on the kit.
function bottle(f){
  const c=f.at(BOTTLE,[ARM.rest.upper,0,0])
  c.turn('bottle/light',O,'y',[[.12,-.52],[.17,-.5],[.192,-.45],[.192,.3],[.17,.4],[.1,.47],[.07,.49]],far(f)?10:f.lite?14:40)
  for(const [y,h] of [[-.09,.11],[.2,.05]])pipe(c.face([0,y,0],'y'),'pale',[[.15,-h/2],[.1945,-h/2],[.1945,h/2],[.15,h/2]],40,far(f)?10:14)
  c.disk('dark',[0,.51,0],'y',.072,.08,.014,24);c.disk('copper/bronze',[0,.57,0],'y',.045,.08,.008,20)
  c.at([0,.6,0]).pad('steel/mid',O,.2,.04,.05,.012,.008);c.hoop('steel/mid',[0,.52,0],'y',.15,.115,.05,.01,28)
  for(let i=0;i<3;i++)c.at([0,.47,0],[0,i*2*PI/3+.5,0]).pad('steel/mid',[0,0,.125],.03,.12,.03,.006,.004)
  if(!far(f))for(const s of [-1,1])stencil(c.face([s*.1925,-.31,0],'x',s).at(O,[0,0,PI/2]),'1',[0,0,.001],.13,'pale')
}
// The first boom: two cheeks that the second one folds into. In its own frame +y runs from the foot to the elbow.
function upper(f){
  const b=f.at(S,[ARM.rest.upper,0,0]),l=ARM.upper
  for(const s of [-1,1]){
    b.plate('boom/light','x',[[-.12,-.06],[.0,-.13],[.12,-.06],[.19,.3],[.17,l-.3],[.1,l+.07],[0,l+.13],[-.1,l+.07],[-.14,l-.3],[-.15,.3]].map(([z,y])=>[z,y]),s*.185-.038,s*.185+.038,.016)
    const o=b.face([s*.224,l*.47,.015],'x',s)
    o.pad('gap',[0,0,.0],.16,.52,.012,.05,.003)
    for(const [u,v] of [[0,.36],[0,-.36]])stud(o,u,v,0,.024)
    if(!far(f))for(const v of [-.12,.12])o.at([0,v,0],[0,0,v>0?.75:-.75]).pad('steel/mid',[0,0,.008],.05,.26,.016,.012,.004)
    b.face([s*.224,0,0],'x',s).disk('steel/mid',[0,0,.01],'z',.1,.04,.01,28)
    const h=b.face([s*.224,l,0],'x',s);h.hub(O,.13,'steel/mid',6)
  }
  // Spacers, and the box of the ram behind.
  b.pad('cast/frame',[0,.32,-.02],.33,.2,.2,.03,.014);b.pad('cast/frame',[0,.14,.0],.33,.16,.18,.03,.014)
  b.disk('nickel',[0,l,0],'x',.06,.5,.01,24)
  b.barrel([0,.2,-.2],[0,l-.12,-.23],.066)
  b.pad('cast/frame',[0,.2,-.17],.2,.14,.13,.03,.012)
}
// The second boom, between the cheeks: a square tube, and a bright square rod that draws out of it.
function fore(f){
  const b=f.at(E,[ARM.rest.fore,0,0]),l=ARM.fore
  b.disk('cast/frame',O,'x',.13,.28,.02,34)
  b.hull('boom/light','y',[[-.02,0,0,.2,.2,.04],[.14,0,.0,.25,.27,.05],[l-.34,0,0,.25,.27,.05],[l-.22,0,0,.24,.25,.05]],.018)
  b.hull('steel/mid','y',[[l-.24,0,0,.29,.31,.06],[l-.13,0,0,.29,.31,.06]],.014)
  b.plate('steel/mid','x',[[-.04,-.04],[-.1,-.26],[-.2,-.27],[-.24,-.18],[-.16,.12],[-.08,.2]].map(([z,y])=>[z,y]),-.07,.07,.012)
  b.disk('nickel',[0,-.2,-.19],'x',.04,.22,.008,18)
  for(const s of [-1,1]){const o=b.face([s*.126,l*.42,0],'x',s);chevrons(o,[0,.13,.001],.2,.09,3,'ink');stencil(o.at([0,-.12,0],[0,0,-PI/2]),'16',[0,0,.001],.12,'ink')}
  // Reel at the elbow for the hose of the torch.
  b.disk('dark',[0,.02,.0],'x',.075,.36,.01,24)
}
function rod(f){
  const b=f.at(E,[ARM.rest.fore,0,0]),l=ARM.fore
  b.hull('chrome','y',[[l-ARM.out-.02,0,0,.17,.18,.03],[l-.02,0,0,.17,.18,.03]],.008)
  b.hull('cast/frame','y',[[l-.1,0,0,.25,.26,.05],[l+.0,0,0,.27,.22,.05]],.014)
  for(const s of [-1,1]){b.plate('cast/frame','x',[[-.09,-.06],[.09,-.06],[.09,.04],[.05,.1],[-.05,.1],[-.09,.04]].map(([z,y])=>[z,y+l]),s*.13-.026,s*.13+.026,.01);b.face([s*.156,l,0],'x',s).hub(O,.085,'steel/mid',5)}
}
// The hand: a heat shield, the torch through its middle and three fingers round it.
const FINGERS=[0,1,2].map(i=>i*2*PI/3+PI/2),KNUCKLE=[.2,.2]
const hand=f=>f.at(W,[ARM.rest.hand,0,0]).at(O,[-PI/2,0,0])                 // +z along the torch
function head(f){
  const h=hand(f),n=far(f)?10:16
  h.disk('cast/frame',[0,0,0],'x',.1,.2,.02,28)
  h.turn('cast/frame',O,'z',[[.09,.04],[.13,.07],[.13,.15],[.2,.17]],far(f)?8:32)
  pipe(h,'steel/mid',[[.1,.15],[.235,.15],[.275,.19],[.275,.215],[.255,.225],[.1,.225]],44,n)
  pipe(h,'boom/light',[[.262,.178],[.285,.184],[.285,.208],[.27,.214]],44,n)
  // The torch: gas cup, collars, copper nozzle.
  h.turn('dark',O,'z',[[.075,.22],[.075,.32],[.06,.335]],24)
  for(let i=0;i<3;i++)h.hoop('steel/mid',[0,0,.245+i*.03],'z',.092,.06,.016,.004,24)
  pipe(h,'copper/bronze',[[.028,.32],[.062,.32],[.056,.42],[.036,.5],[.022,.5],[.022,.44]],28,far(f)?6:10)
  h.disk('soot/dark',[0,0,.46],'z',.03,.04,.004,16)
  // Gas and current come in from behind.
  for(const s of [-1,1])h.hose('rubber',[[s*.1,.1,.16],[s*.13,.19,.08],[s*.1,.16,-.12],[s*.06,.08,-.3]],.026)
  for(const a of FINGERS)h.at(O,[0,0,a]).pad('steel/mid',[KNUCKLE[0],0,.235],.1,.14,.05,.02,.008)
}
const finger=a=>f=>{
  const h=hand(f).at(O,[0,0,a]).at([KNUCKLE[0],0,.26])
  h.disk('dark',O,'y',.032,.17,.006,18)
  h.plate('nickel','y',[[-.04,-.02],[.03,-.035],[.075,.06],[.07,.2],[.02,.31],[-.05,.355],[-.06,.33],[-.015,.26],[.012,.17],[.005,.08],[-.035,.03]],-.034,.034,.011)
  if(far(f))return
  h.plate('dark','y',[[.05,.06],[.088,.08],[.084,.19],[.05,.18]],-.02,.02,.005)
}

// The way out along the folded second boom, and the axis that opens a finger.
const way=[0,cos(ARM.rest.fore),sin(ARM.rest.fore)]
const knuckle=a=>{const [u,v]=[cos(a),sin(a)],t=ARM.rest.hand-PI/2,c=cos(t),s=sin(t),turn=([x,y,z])=>[x,y*c-z*s,y*s+z*c];return {at:turn([KNUCKLE[0]*u,KNUCKLE[0]*v,.26]).map((n,i)=>n+W[i]),axis:turn([-v,u,0])}}
// All its movements are levels of its own, in radians and metres away from the folded pose: spun turns the table,
// raise and lift the two booms, ram draws out the rod, tray bends the wrist and open spreads the fingers.
export const model={
  joints:{
    table:{at:[X,-.7,0],turn:{y:{spun:1}}},upper:{at:S,parent:'table',turn:{x:{raise:1}}},fore:{at:E,parent:'upper',turn:{x:{lift:1}}},
    rod:{at:E,parent:'fore',move:{y:{ram:way[1]},z:{ram:way[2]}}},hand:{at:W,parent:'rod',turn:{x:{tray:1}}},
    ...Object.fromEntries(FINGERS.map((a,i)=>{const {at,axis}=knuckle(a);return ['finger'+i,{at,parent:'hand',spin:{axis,by:{open:1}}}]}))
  },
  parts:{
    body:{draw:neck,hit:[{box:[[.1,-.45,0],[1.1,1,.7]]}]},table:{joint:'table',draw:table},bottle:{joint:'table',draw:bottle,hit:[{capsule:[[X,-.55,-.4],[X,.4,-.52]],r:.2}]},
    upper:{joint:'upper',draw:upper,hit:[{capsule:[S,E],r:.22}]},fore:{joint:'fore',draw:fore},rod:{joint:'rod',draw:rod},hand:{joint:'hand',draw:head},
    ...Object.fromEntries(FINGERS.map((a,i)=>['finger'+i,{joint:'finger'+i,draw:finger(a)}]))
  },
  muzzle:TIP,tip:'hand',
  finishes:{'boom/light':[0x8a7329,.2,.56],'bottle/light':[0x2c5f58,.2,.5],pale:[0xb9b3a2,.08,.6]}
}
