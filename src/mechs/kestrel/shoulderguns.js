import {O, PI, shape} from '../../mech/forge.js'
import {handle, eye, hatch, periscope, placard, hazard, stencil} from './trim.js'

const around=(n,r,a=0)=>Array.from({length:n},(_,i)=>[r*Math.cos(a+i*2*PI/n),r*Math.sin(a+i*2*PI/n)])
const move=(p,dx,dy)=>p.map(([x,y])=>[x+dx,y+dy])
const rect=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]
// The version for more than four mechs.
const crowd=f=>f.level?.bevel>1
// A turned ring round a barrel, plain in the light versions.
const band=(f,m,z,r,l)=>f.lite?f.turn(m,[0,0,z],'z',[[r,-l/2],[r,l/2]],14):f.disk(m,[0,0,z],'z',r,l,.008,24)
const clamp=(n,k)=>Math.max(-k,Math.min(k,n))
// Bolts that hold a plate. They cost half as much as f.bolt, because there are many of them.
function studs(f,pts,z=0,r=.024){
  if(f.lite)return
  for(const [x,y] of pts){f.turn('gap',[x,y,z],'z',[[r*1.35,-r*.2],[r*1.35,r*.16]],8,'seat');f.disk('nickel',[x,y,z+r*.25],'z',r,r*.5,r*.1,6,'fastener')}
}

// ---- Missile rack: two cassettes that a crane lifts off one at a time ----
// Drawn with the outward side at +x, so the other cassette stands at -x.
const COLS=[-.187,.187],ROWS=[.38,-.03,-.44],MID=-.03
// Height and z of the locking dogs between the cassettes, on the inner one. The outer one stands 1.023 m
// beside it and .077 m further forward.
const DOGS=[[.36,-.72],[.36,.6],[-.42,-.72],[-.42,.6]]
const N=f=>f.lite?10:20
function tube(f){
  if(!f.lite)f.hoop('mid',[0,0,1.165],'z',.176,.15,.11,.008,20)
  f.turn('dark',O,'z',[[.172,.64],[.172,f.lite?1.22:1.2],[.153,f.lite?1.22:1.2],[.153,.68]],N(f))
}
function missile(f){
  const nose=[[.116,.67],[.12,.9],[.108,.995],[.085,1.09],[.058,1.17],[.024,1.24],[.008,1.256]]
  f.turn('ivory',O,'z',crowd(f)?[nose[1],nose[3],nose[6]]:f.lite?nose.filter((_,i)=>i%3!==1):nose,N(f))
  f.turn('rubber',O,'z',[[.108,1.005],[.0868,1.092],[.0715,1.138]],N(f))
}
// Both ends of a tube are shut with a scored cover. The missile breaks the front one into four, its
// exhaust the rear one.
function cover(f,z,r=.149){
  f.turn('graphite',[0,0,z],'z',[[r,-.03],[r,.004],[r*.86,.014]].slice(f.lite?1:0),N(f))
  if(crowd(f))return
  for(const a of [.62,2.19])f.at([0,0,z+.0145],[0,0,a]).plate('gap','z',rect(r*1.66,.013),-.004,.003,.001)
}
// One of the two blast doors, laid back on the roof. The side that faces up is the inner one, with the
// seals that close the tubes.
function door(f,x){
  const d=f.at([x,.71,.33]).face(O,'y')
  d.pad('armor',[0,0,0],.385,1.24,.05,.05,.01)
  d.border('mid',shape(.385,1.24,.05),.02,.052,.035,.006)
  d.pad('graphite',[0,0,.022],.312,1.167,.02,.03,.003)
  if(!f.lite)for(const y of [-.41,0,.41])d.hoop('mid',[0,y,.035],'z',.134,.1,.02,0,20)
  for(const s of [-1,1])f.pad('frame',[x+s*.11,.715,1.0],.05,.05,.17,.012,.006)
  for(const z of [-.2,.8])f.pad('rubber',[x,.672,z],.2,.04,.07,.012,.004)
}

export function pod(root,i){
  const s=i?1:-1,f=root.at([.03*s,0,0]).flip(s),out=f.face([.46,0,0],'x')
  // The box is open at the front. A tie frame holds the six tubes in it.
  f.hull('dark','z',[[-1.12,0,MID,.8,1.24,.1],[.63,0,MID,.8,1.24,.1]],.014)
  f.border('dark',move(shape(.79,1.23,.1),0,MID),.6,1.06,.03,.004)
  f.border('mid',move(shape(.92,1.4,.13),0,MID),1.02,1.24,.076,.014)
  if(crowd(f))f.pad('frame',[0,MID,1.05],.8,1.24,.1,.1)
  else for(const x of [-.374,0,.374])for(const y of [.615,.205,-.205,-.615])
    f.plate('frame','z',[[-.155,0],[0,-.17],[.155,0],[0,.17]].map(([u,v])=>[clamp(x+u,.42),MID+clamp(y+v,.66)]).filter(([u,v],k,p)=>!k||Math.hypot(u-p[k-1][0],v-p[k-1][1])>.01),.98,1.19,f.lite?0:.008)
  if(!f.lite)for(const y of [.175,-.235,-.637])f.at([0,y,1.08]).plate('frame','z',rect(.82,.058),-.08,.095,.006)
  studs(f,[[0,.175],[0,-.235]],1.19,.028)
  ROWS.forEach((y,j)=>COLS.forEach((x,k)=>{const t=f.at([x,y,0]);tube(t);j===2&&k===i?cover(t,1.2):missile(t)}))
  // Armour: roof, outer side with the skid plate under it, inner side, floor.
  f.plate('light','y',[[-.36,-1.04],[-.43,-.92],[-.43,.93],[-.38,.99],[.38,.99],[.43,.93],[.43,-.92],[.36,-1.04]],.587,.66,.014)
  f.plate('armor','x',[[-1.04,-.36],[-1.04,.42],[-.9,.56],[.86,.56],[.99,.43],[.99,-.36]],.38,.46,.014)
  f.plate('mid','x',[[-1.04,-.395],[.99,-.395],[.99,-.58],[.86,-.7],[-.92,-.7],[-1.04,-.58]],.386,.47,.014)
  f.plate('mid','x',[[-1.04,-.6],[-1.04,.42],[-.9,.56],[.86,.56],[.99,.43],[.99,-.6],[.86,-.7],[-.92,-.7]],-.46,-.386,.014)
  f.plate('mid','y',[[-.37,-1.02],[.37,-1.02],[.37,.97],[-.37,.97]],-.7,-.64,.014)
  studs(out,[[-.86,.42],[.88,.42],[-.86,-.29],[.92,-.29]],0,.026)
  // Rear plate with the ends of the tubes.
  const rear=f.face([0,0,-1.18],'z',-1)
  rear.plate('mid','z',move(shape(.88,1.36,.13),0,MID),-.11,0,.016)
  for(const y of ROWS)for(const x of COLS){const t=rear.at([x,y,0]);if(!crowd(f))t.turn('frame',O,'z',[[.176,-.02],[.176,.07],[.168,.08],[.15,.08],[.148,.004]].filter((_,i)=>!f.lite||i!==2),N(f));cover(t,.014,.146)}
  studs(rear,[.405,-.405].flatMap(x=>[-.235,.175].map(y=>[x,y])),0,.024)
  // The doors hang on a common shaft, which the ram on the outer side turns. The outer cassette has lost one.
  for(const x of i?[-.205]:[-.205,.205])door(f,x)
  f.link('nickel',[-.42,.73,1.09],[.5,.73,1.09],.024,.006,12)
  for(const x of [-.4,0,.4])f.pad('frame',[x,.7,1.09],.06,.12,.12,.03,.008)
  f.plate('frame','x',[[1.03,.71],[1.09,.79],[1.15,.73],[1.05,.55],[.98,.57]],.47,.51,.008)
  f.ram([.51,.36,.28],[.52,.585,1.01],.036)
  f.pad('frame',[.48,.36,.28],.08,.13,.15,.03,.01)
  // For crane and crew: lifting eyes, handles, and the pins that lock the cassette to its saddle.
  if(!f.lite)for(const x of [-.34,.34])for(const [y,z] of [[.66,-.88],[.67,1.17]])eye(f.at([x,y,z]).face(O,'y'),O,.05,'nickel')
  for(const z of [-.5,.5]){
    handle(out,[-z*1.3,-.19,0],.36)
    out.disk('frame',[-z,-.55,.02],'z',.085,.05,.01,16)
    out.disk('nickel',[-z,-.55,.055],'z',.052,.05,.008,12)
    if(!f.lite)out.at([-z,-.55,.085],[0,0,.5]).pad('nickel',O,.17,.03,.02,.008,.004)
    // Rails and cross beams of the saddle, and the shaft of that pin.
    f.pad('frame',[0,-.755,z],.78,.09,.24,.03,.012)
    f.link('nickel',[-.44,-.76,z],[.44,-.76,z],.04,.008,12)
  }
  for(const x of [-.27,.27])f.pad('graphite',[x,-.735,-.04],.1,.12,1.84,.02,.01)
  out.disk('frame',[.93,-.51,.015],'z',.075,.03,.006,16)
  out.disk('nickel',[.93,-.51,.045],'z',.05,.05,.006,6)
  if(!crowd(f))f.hose('rubber',[[.5,-.51,-.93],[.57,-.54,-.93],[.57,-.66,-.92],[.47,-.75,-.88],[.27,-.76,-.86]],.034)
  for(const [y,z] of DOGS){
    const at=z-(i?.077:0)
    f.disk('frame',[-.475,y,at],'x',.09,.05,.01,16)
    f.disk('nickel',[-.507,y,at],'x',i?.05:.053,i?.09:.1,.006,12)
    if(!i)f.pad('graphite',[-.5415,y,at],.075,.17,.2,.04,.01)
  }
  placard(out,[.8,.12,0],.2,.13)
  if(!crowd(f))stencil(root.face([s*.49,0,0],'x',s),[s*.13,.13,.004],.38,i?'22':'21','graphite')
}

// ---- Twin guns: z runs along the barrels, and the trunnions lie on x through the origin ----
const BORE=.317           // from the middle to the axis of each barrel
const RACK=-.36           // height of the rack under the pinion
const SLOPE=.75           // lean of the plates between roof and sides
const gear=(n,r,h)=>Array.from({length:n*4},(_,i)=>{const k=i%4,a=(Math.floor(i/4)+[.02,.3,.48,.76][k])*2*PI/n,q=k===1||k===2?r+h:r;return [q*Math.cos(a),q*Math.sin(a)]})

export function boom(f){
  // Two cores with an open joint between them, where the breeches slide back.
  f.hull('dark','z',[[-.22,0,0,.8,1.1,.2],[1.44,0,0,.8,1.1,.2]],.014)
  f.hull('dark','z',[[-1.27,0,0,.5,.72,.12],[-1.04,0,0,.8,1.1,.2],[-.68,0,0,.8,1.1,.2]],.014)
  if(!f.lite)for(const y of [-BORE,BORE])f.hoop('graphite',[0,y,-.67],'z',.27,.21,.06,.008,20)
  f.pad('frame',[0,-.57,-.45],.5,.1,.7,.03,.012)
  // Roof in two plates, and a belly plate with the coolers for the barrel jackets.
  f.plate('light','y',[[-.3,-.2],[-.3,.52],[.3,.52],[.3,-.2]],.57,.69,.014)
  f.plate('light','y',[[-.3,.55],[-.3,1.24],[-.24,1.36],[.24,1.36],[.3,1.24],[.3,.55]],.57,.69,.014)
  f.plate('mid','y',[[-.36,.46],[-.36,1.2],[-.28,1.34],[.28,1.34],[.36,1.2],[.36,.46]],-.67,-.56,.014)
  f.face([0,-.67,.88],'y',-1).grille(O,.52,.62,5,'frame',.05)
  const arc=Array.from({length:13},(_,i)=>[.375*Math.cos(2.18-i*.265),.375*Math.sin(2.18-i*.265)])
  const cheek=[[1.24,-.43],[1.37,-.3],[1.37,.3],[1.24,.43],[-.2,.43],...arc,[.32,-.43]]
  for(const s of [-1,1]){
    const g=f.flip(s),out=g.face([.56,0,0],'x')
    // Sides and the leaning plates above them, in front of the joint and behind it.
    g.plate('armor','x',cheek,.44,.56,.014)
    g.plate('armor','x',[[-.66,-.43],[-.66,.43],[-1.16,.43],[-1.31,.28],[-1.31,-.28],[-1.16,-.43]],.44,.56,.014)
    const lean=g.at([.445,.565,0],[0,0,-SLOPE])
    lean.plate('armor','y',[[-.155,-.19],[-.155,1.27],[-.1,1.36],[.1,1.36],[.155,1.27],[.155,-.19]],-.11,0,.014)
    lean.plate('armor','y',[[-.155,-1.12],[-.155,-.655],[.155,-.655],[.155,-1.12]],-.11,0,.014)
    const under=g.at([.445,-.565,0],[0,0,SLOPE])
    under.plate('mid','y',[[-.155,.47],[-.155,1.26],[-.1,1.35],[.1,1.35],[.155,1.26],[.155,.47]],0,.1,.014)
    under.plate('mid','y',[[-.155,-1.12],[-.155,-.67],[.155,-.67],[.155,-1.12]],0,.1,.014)
    studs(out,[[-1.27,.3],[-.52,.3],[.76,.32],[1.18,.32],[.76,-.32],[1.18,-.32]],0,.026)
    // Beams that carry the capacitors behind the open joint.
    g.pad('frame',[.345,0,-.45],.08,.22,.8,.02,.01)
    g.link('nickel',[.35,.4,-.8],[.35,.4,-.1],.036,.006,16)
    // Trunnion: carrier, bearing housing, race, and the end of the shaft with its keeper.
    g.plate('mid','x',shape(.68,.68,.2),.38,.585,.02)
    const t=g.face([.585,0,0],'x')
    t.disk('frame',[0,0,.035],'z',.27,.09,.014,32)
    studs(t,around(8,.225,.39),.08,.022)
    if(!f.lite)t.hoop('nickel',[0,0,.085],'z',.185,.15,.05,.008,24)
    t.disk('frame',[0,0,.075],'z',.135,.11,.016,20)
    if(!f.lite)t.pad('nickel',[0,0,.135],.18,.06,.02,.015,.005)
    // Two power cables a side, from the capacitors over the open joint to the guns.
    for(const [z,l] of [[-.98,.2],[.4,.2]])lean.pad('mid',[0,.055,z],.29,.15,l,.03,.012)
    if(!crowd(f))for(const x of [-.068,.068]){
      lean.hose('rubber',[[x,.07,-.92],[x,.066,-.68],[x,.066,-.14],[x,.07,.34]],.048)
      if(!f.lite)for(const z of [-.87,.29])lean.turn('nickel',[x,.07,z],'z',[[.062,-.022],[.062,.022]],10)
    }
    for(const z of [-.74,-.08])lean.pad('nickel',[0,.09,z],.29,.075,.05,.02,.006)
  }
  // Elevation: the ram pushes a rack along the pinion that the trunnion shaft holds still.
  {
    const g=f.flip(-1)
    g.plate('graphite','x',f.lite?around(16,.3):gear(30,.285,.036),.588,.64,.004)
    g.pad('nickel',[.62,RACK,.06],.05,.06,.66,.01,.006)
    if(!f.lite)for(let i=0;i<11;i++)g.at([.62,RACK+.04,-.26+i*.0628]).plate('nickel','x',rect(.03,.04),-.025,.025,.004)
    g.pad('frame',[.61,RACK-.055,0],.12,.08,.3,.02,.01)
    g.ram([.635,RACK,1.2],[.635,RACK,.38],.055)
    for(const z of [1.2,.38])g.pad('frame',[.61,RACK,z],.13,.15,.1,.03,.012)
    if(!crowd(f))stencil(f.face([-.56,0,0],'x',-1),[.94,.06,.004],.38,'10','graphite')
  }
  // Mantlet: a thick casting that the barrels slide through.
  f.hull('armor','z',[[1.41,0,0,.98,1.38,.22],[1.6,0,0,.98,1.38,.22],[1.71,0,0,.8,1.2,.16]],.012)
  for(const i of [-1,1]){
    const m=f.at([0,i*BORE,1.71])
    f.lite?band(m,'frame',.03,.31,.12):m.hoop('frame',[0,0,.03],'z',.31,.25,.12,.014,28)
    if(!f.lite)m.hoop('rubber',[0,0,.075],'z',.258,.236,.05,0,24)
    studs(m,around(10,.281,.314),.09,.018)
    // Return cylinders between the barrels.
    f.disk('frame',[i*.23,0,1.73],'z',.085,.06,.01,16)
    f.link('graphite',[i*.23,0,1.6],[i*.23,0,2.32],.062,.008,16)
    f.disk('frame',[i*.23,0,2.32],'z',.07,.08,.008,16)
  }
  // Sight in an armoured box beside the mantlet, on the side of the head.
  f.hull('mid','z',[[.92,.6,.2,.12,.24,.03],[1.12,.63,.2,.2,.3,.04],[1.44,.63,.2,.2,.3,.04]],.012)
  periscope(f,[.64,.2,1.43],.13,.15)
  // Capacitor house: hatch in the roof, sloped plates and a vent at the back.
  f.plate('light','y',[[-.3,-.66],[-.3,-1.08],[.3,-1.08],[.3,-.66]],.57,.69,.014)
  f.plate('mid','y',[[-.3,-.66],[-.3,-1.09],[.3,-1.09],[.3,-.66]],-.68,-.56,.014)
  hatch(f.at([0,.69,-.86]).face(O,'y'),O,.5,.3,{c:.08,bolts:false})
  for(const s of [-1,1])f.at([0,s*.525,-1.2],[s*.86,0,0]).pad(s>0?'light':'mid',O,.84,.28,.1,.04,.014)
  const rear=f.face([0,0,-1.32],'z',-1)
  rear.pad('mid',[0,0,-.05],.84,.8,.1,.15,.014)
  rear.grille([0,.07,0],.56,.42,4,'frame',.05)
  studs(rear,[[-.34,.19],[.34,.19],[-.34,-.19],[.34,-.19]],0,.026)
  handle(rear,[0,-.26,0],.4)
  hazard(f.at([0,.692,-.15]).face(O,'y',1),O,.52,.065)
  if(!f.lite)for(const x of [-.2,.2])eye(f.at([x,.69,1.16]).face(O,'y'),O,.05,'nickel')
}

// The two barrels, up to where they leave the mantlet.
export const FRONT=2.24
export function tubes(f){
  for(const i of [-1,1]){
    const a=f.at([0,i*BORE,0])
    // Breech block, seen through the open joint.
    a.pad('graphite',[0,0,-.38],.56,.56,.2,.13,.014)
    band(a,'nickel',-.27,.24,.05)
    band(a,'nickel',-.5,.19,.06)
    a.turn('frame',O,'z',[[.12,-.3],[.17,-.28],[.17,2.27],[.12,2.28]],28)
    // Polished sleeve that slides through the mantlet.
    a.disk('nickel',[0,0,1.75],'z',.232,1.06,.01,28)
  }
}
export function front(f){
  for(const i of [-1,1]){
    const a=f.at([0,i*BORE,0])
    // Open at the muzzle, .47 m deep, with the lens at the bottom.
    a.turn('frame',O,'z',[[.12,2.16],[.17,2.18],[.17,3.96],[.21,3.985],[.21,4.285],[.186,4.305],[.186,4.33],[.135,4.33],[.124,4.31],[.124,3.86]],28)
    if(f.lite)a.disk('gap',[0,0,4.2],'z',.13,.05)
    else{
      a.hoop('gap',[0,0,4.08],'z',.13,.113,.44,0,20)
      a.disk('glass',[0,0,3.89],'z',.115,.05,.012,20)
      a.hoop('hot',[0,0,3.92],'z',.07,.063,.012,0,20)
      a.hoop('nickel',[0,0,4.16],'z',.12,.1,.014,0,16)
      a.hoop('nickel',[0,0,4.33],'z',.158,.128,.02,.004,20)
      // Air slots that keep the lens cool.
      for(let k=0;k<6;k++)a.at(O,[0,0,(k+.5)*PI/3]).plate('gap','y',rect(.045,.17).map(([x,z])=>[x,z+4.14]),.19,.213,.003)
    }
    // Cooling jacket: rings with staggered bars between them, so that the slots are real.
    for(let j=0;j<5;j++)band(a,'graphite',2.34+j*.27,.246,j%4?.08:.1)
    if(crowd(f))band(a,'graphite',2.88,.236,1.1)
    else for(let j=0;j<4;j++)for(let k=0;k<8;k++)a.at([0,0,2.475+j*.27],[0,0,(k+j%2/2)*PI/4]).at([0,.216,0]).plate('graphite','z',rect(.13,.04),-.12,.12,.006)
    band(a,'frame',2.27,.272,.06)
    for(const [z,r,l,m] of [[3.47,.236,.05,'frame'],[3.6,.192,.05,'dark'],[3.68,.196,.05,'bronze'],[3.76,.192,.05,'dark']])band(a,m,z,r,l)
    // The rods of the return cylinders end on a yoke that joins the two barrels.
    f.link('chrome',[i*.23,0,1.8],[i*.23,0,2.87],.034,.006,12)
    f.disk('nickel',[i*.23,0,2.94],'z',.05,.04,.008,6)
  }
  f.pad('frame',[0,0,2.88],.6,.36,.09,.06,.014)
}
