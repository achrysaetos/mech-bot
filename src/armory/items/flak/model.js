// The flak gun: two over-under pairs of long thin barrels on a single post, with a drum on each outer side and a dish
// between them. The dish measures how far the target is, and the coil on each muzzle writes that into the fuze of
// the shell as it passes. That is why the shells burst beside a target and not on it.
import {O, PI, mix, shape, Shell, fit, edges, pipe, stencil, stud, ringOf, bolts, rail, eye, plaque, far} from '../../../arsenal/gunsmith.js'
import {mirrorX} from '../../../mech/plating.js'
import {sector} from '../shoulder/stand.js'

const {cos, sin}=Math
// The shaft that both pairs hang on.
export const PIVOT=[0,1.06,.05]
const SIDE=.5,RISE=.185          // from the middle to a pair, and from its middle to each barrel
export const MUZZLE=3.05,KICK=.3
// In the order in which they fire: never two of one pair in a row.
export const BARRELS=[[SIDE,RISE],[-SIDE,-RISE],[-SIDE,RISE],[SIDE,-RISE]]
export const DRUM=[.86,.02,-.2],DRUMS=8 // the middle of the drum on its pair, and the rounds round its rim
const guns=f=>f.at(PIVOT)

export function post(f){
  const [,y,z]=PIVOT
  f.disk('cast/frame',[0,-.17,0],'y',.36,.36,.02,28);f.disk('steel/mid',[0,.035,0],'y',.62,.07,.014,32);f.disk('bronze',[0,.085,0],'y',.54,.05,.008,32)
  if(!far(f))for(let i=0;i<10;i++){const a=i*PI/5+.3;stud(f.face([.575*cos(a),.07,.575*sin(a)],'y'),0,0,0,.028)}
  f.hull('cast/frame','y',[[.11,0,0,.9,.96,.2],[.2,0,0,.9,.96,.2],[.32,0,0,.52,.74,.12]],.018)
  // The post: one deep casting, forked at the top round the shaft.
  f.hull('cast/frame','y',[[.28,0,0,.42,.7,.08],[.62,0,.0,.34,.5,.06],[y-.12,0,z,.34,.46,.06],[y+.16,0,z,.34,.36,.06]],.02)
  for(const s of [-1,1]){
    f.plate('grey','x',[[-.3,.34],[.3,.34],[.2,.66],[.18,y-.1],[-.1,y-.1],[-.2,.66]],Math.min(s*.17,s*.2),Math.max(s*.17,s*.2),.01)
    f.disk('steel/mid',[s*.2,y,z],'x',.22,.08,.014,28)
    // Buttresses to the corners of the foot.
    for(const k of [-1,1])f.plate('cast/frame','x',[[k*.2,.18],[k*.44,.18],[k*.4,.26],[k*.2,.6]],Math.min(s*.1,s*.15),Math.max(s*.1,s*.15),.008)
  }
  f.disk('nickel',[0,y,z],'x',.12,.9,.012,24)
  // Elevation motor, behind the post, and its cable.
  f.disk('cast/frame',[-.02,.62,-.36],'x',.13,.3,.02,26);f.disk('copper/bronze',[.06,.62,-.36],'x',.135,.05,.006,26)
  if(!far(f)){f.hose('rubber',[[-.12,.54,-.4],[-.2,.36,-.46],[-.12,.22,-.46]],.03);plaque(f.face([.2,.5,.0],'x'),[0,0,.0],.2,.12)}
}

export function cradle(root){
  const f=guns(root)
  for(const s of [-1,1])pair(f.flip(s),s)
  // A yoke over the post joins the pairs and carries the dish.
  f.hull('cast/frame','x',[[-SIDE,.43,.12,.44,.12,.04],[SIDE,.43,.12,.44,.12,.04]],.014)
  f.hull('cast/frame','x',[[-SIDE-.1,-.4,.4,.22,.13,.03],[SIDE+.1,-.4,.4,.22,.13,.03]],.012)
  if(!far(f))for(const s of [-1,1])eye(f.at([s*.42,.46,-.4]),O,.55)
  dish(f.at([0,.36,.5]))
  sector(f,[-.245,0,0],.38,-PI*.99,-.6)
}
// The dish: thick rim, a bowl with a horn on three legs, and the box with its electronics behind it.
function dish(f){
  const r=.335
  f.hull('cast/frame','z',[[-.44,0,.05,.3,.32,.05],[-.2,0,.05,.36,.38,.06]],.014)
  f.turn('cast/frame',O,'z',[[.12,-.24],[.2,-.2],[r,-.02],[r,.03],[r-.05,.03],[.2,-.08],[.05,-.11]],36)
  pipe(f,'steel/mid',[[r-.05,-.01],[r+.022,-.01],[r+.022,.05],[r-.02,.06],[r-.05,.04]],36,18)
  f.turn('ivory',O,'z',[[.02,-.092],[.14,-.078],[.24,-.04],[r-.045,.022],[r-.05,.034],[.24,-.026],[.14,-.066]],32)
  f.disk('steel/mid',[0,0,.1],'z',.052,.12,.012,18);f.disk('bore',[0,0,.03],'z',.034,.04,.004,14)
  if(far(f))return
  for(let i=0;i<3;i++){const a=PI/2+i*2*PI/3;f.link('steel/mid',[(r-.05)*cos(a),(r-.05)*sin(a),.02],[.035*cos(a),.035*sin(a),.1],.014,.003,8)}
  f.hose('rubber',[[.08,.12,-.44],[.1,.1,-.56],[.02,-.02,-.6],[-.04,-.12,-.52]],.026)
}
// One pair, drawn on the side of +x: receiver, springs round the barrels, and the shoe of the drum.
function pair(f,s){
  const P=mirrorX([[.1,.36],[.17,.29],[.17,-.29],[.1,-.36]]).map(([x,y])=>[x+SIDE,y]),b=new Shell('z',[[-.78,fit(P,1,.84)],[-.62,P],[.5,P],[.66,fit(P,1,.9)]])
  b.piece(f,'cast/frame',-.78,-.3,{bevel:.018}).piece(f,'grey',-.27,.5,{bevel:.022}).piece(f,'cast/frame',.52,.66,{bevel:.016})
  const e=edges(b),up=b.on(f,e.up,.12,.5)
  if(!far(f)){
    // Feed cover with its latch, and a rail to climb by.
    up.pad('steel/mid',[0,.1,.012],.16,.4,.03,.02,.006);up.disk('nickel',[0,-.16,.02],'z',.03,.04,.006,6)
    for(const y of [.29,-.29])stud(f.face([SIDE-.175,y,-.62],'x',-1),0,0,0,.024)
    const back=f.face([SIDE,0,-.78],'z',-1);back.grille([0,0,0],.22,.42,4,'steel/mid',.05)
  }
  // Mouths for the empty cases.
  f.pad('bore',[SIDE,-.355,-.12],.16,.03,.3,.01,.004)
  f.disk('steel/mid',[SIDE-.19,0,0],'x',.2,.06,.014,28)
  for(const y of [RISE,-RISE]){
    const q=f.at([SIDE,y,0])
    q.hoop('steel/mid',[0,0,.68],'z',.152,.09,.08,.012,28)
    // The spring that pushes the barrel out again, and the collar that it leans on.
    const n=far(f)?0:f.lite?5:11
    if(!n)q.disk('dark',[0,0,1.0],'z',.125,.6,0)
    for(let i=0;i<n;i++)q.at([0,0,.76+i*(.56/(n-1))],[.12,0,0]).hoop('spring/bronze',O,'z',.132,.098,f.lite?.05:.03,.006,20)
    q.hoop('steel/mid',[0,0,1.4],'z',.15,.09,.07,.012,28)
    for(const x of [-.118,.118])q.link('steel/mid',[x,0,.7],[x,0,1.4],.016,.004,8)
  }
  // The arm that holds the drum, and the round that says which side is which.
  f.disk('cast/frame',[SIDE+.21,DRUM[1],DRUM[2]],'x',.17,.1,.014,26)
  f.hull('cast/frame','x',[[SIDE+.1,DRUM[2]+.1,.29,.34,.12,.03],[SIDE+.2,DRUM[2]+.06,.36,.3,.12,.03],[DRUM[0],DRUM[2]+.02,.45,.24,.09,.03]],.012)
}
export function drum(root,s){
  const f=guns(root).flip(s).at(DRUM),r=.42
  f.disk('cast/frame',O,'x',r-.03,.26,.02,40)
  for(const x of [-.115,.115])f.hoop('grey',[x,0,0],'x',r,r-.12,.045,.012,40)
  for(let i=0;i<DRUMS*2;i++){
    if(far(f)&&i%2)continue
    const a=i*PI/DRUMS;f.at([0,(r-.045)*cos(a),(r-.045)*sin(a)],[a,0,0]).disk('brass/bronze',O,'x',.05,.2,.008,12)
  }
  const c=f.face([.13,0,0],'x')
  c.disk('steel/mid',[0,0,.01],'z',.15,.06,.014,24);c.disk('nickel',[0,0,.05],'z',.06,.04,.01,6)
  for(let i=0;i<4;i++)c.at(O,[0,0,i*PI/2+PI/4]).pad('grey',[.2,0,.004],.18,.09,.03,.02,.006)
  if(!far(f)){ringOf(c,[0,0,.03],.11,6,.018);c.at(O,[0,0,PI/2]).pad('orange',[.36,0,.014],.07,.12,.012,.01,.002)}
}
export function barrel(root,i){
  const [x,y]=BARRELS[i],f=guns(root).at([x,y,0]),end=MUZZLE
  pipe(f,'steel/mid',[[.05,.4],[.088,.42],[.088,1.5],[.074,1.75],[.066,end-.55],[.05,end-.55]],26,10)
  // The coil that sets the fuze, in its housing, with a cable along the barrel.
  pipe(f,'cast/frame',[[.05,end-.66],[.1,end-.66],[.128,end-.62],[.128,end-.4],[.1,end-.36],[.05,end-.36]],28,12)
  pipe(f,'copper/bronze',[[.11,end-.57],[.134,end-.57],[.134,end-.45],[.11,end-.45]],28,12)
  // Flash hider: a flared cone with a sharp lip.
  pipe(f,'soot/dark',[[.052,end-.38],[.086,end-.38],[.172,end-.03],[.172,end],[.146,end],[.056,end-.32]],30,14)
  f.disk('bore',[0,0,end-1.1],'z',.054,.04,.004,18)
  if(far(f))return
  pipe(f,'ivory',[[.064,1.95],[.076,1.95],[.076,2.04],[.064,2.04]],24);pipe(f,'ivory',[[.064,2.1],[.076,2.1],[.076,2.14],[.064,2.14]],24)
  const s=y>0?1:-1;f.hose('rubber',[[0,s*.1,1.52],[0,s*.092,1.7],[0,s*.086,2.1],[0,s*.108,end-.64]],.013)
  if(!f.lite)for(let k=0;k<6;k++){const a=k*PI/3+PI/6;f.at(O,[0,0,a]).at([.127,0,end-.17],[0,-.24,0]).pad('bore',O,.02,.045,.17,.008,.003)}
}
