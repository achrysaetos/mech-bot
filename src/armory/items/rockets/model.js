// Rocket pod: three drawers of three tubes in an open cage. Each drawer is one shot. It throws itself back out of the
// cage when it is empty, and is driven home again full. Written for the left side, the origin is the middle of its foot.
import {Vector3} from 'three'
import {O, PI, shape} from '../../../mech/forge.js'
import {slab} from '../../../mech/plating.js'
import {bolts, eye, pipe, far} from '../../../arsenal/gunsmith.js'
import {bore} from '../launchers.js'

// The trunnion, how far the pod leans back on it, and the middle of the cage from there.
export const PIVOT=[0,.88,0],TILT=.2,MID=[0,.27,.22]
const X=new Vector3(1,0,0)
export const leant=p=>new Vector3(...p).applyAxisAngle(X,-TILT).toArray(),on=p=>leant(p).map((n,i)=>n+PIVOT[i])
export const inPod=f=>f.at(PIVOT,[-TILT,0,0]).at(MID)
// Rows from the top, columns from the inside. The upper drawers stand further forward, so the face leans at you.
const PITCH=.5,LEAN=.17,COLS=[-.45,0,.45],MOUTH=1.02
export const ROWS=[0,1,2],TUBES=ROWS.flatMap(row=>COLS.map(x=>({row,x})))
const high=row=>(1-row)*PITCH,far1=row=>MOUTH+(2-row)*LEAN
export const mouth=({row,x})=>on([x+MID[0],high(row)+MID[1],far1(row)+MID[2]])
export const THROW=.64 // metres that an empty drawer sticks out behind

export function drawer(f,row){
  const d=inPod(f).at([0,high(row),0]),front=far1(row)
  d.hull('graphite','z',[[-.96,0,0,1.3,.4,.07],[.42,0,0,1.3,.4,.07],[.5,0,0,1.16,.3,.05]],.018)
  for(const s of [-1,1]){
    const q=d.face([s*.65,0,-.23],'x',s);q.pad('armor',[0,0,.005],1.34,.3,.04,.05,.012)
    if(far(f))continue
    q.code(s*-.47,0,.026,.22,'ivory',String(row+1))
  }
  for(const x of COLS){
    const t=d.at([x,0,0]);bore(t,.156,.06,.46,front,undefined,f.lite?12:28)
    if(!f.lite)t.hoop('dark',[0,0,front-.2],'z',.231,.21,x?.05:.066,0,28)
  }
  if(!far(f))for(const x of [-.225,.225])d.pad('dark',[x,0,.78],.12,.12,.16,.02,.01)
  // The breech end: three throats for the fire, and the bar that the crew pulls it out by.
  const r=d.face([0,0,-.96],'z',-1)
  r.pad('mid',[0,0,.03],1.34,.43,.08,.07,.016)
  for(const x of COLS){
    const t=r.at([x,0,.06]);pipe(t,'steel/mid',f.lite?[[.1,0],[.17,0],[.17,.14],[.13,.14]]:[[.1,0],[.15,0],[.15,.03],[.178,.13],[.17,.15],[.146,.14],[.105,.03]],far(f)?6:f.lite?10:20,8)
    t.disk('ember',[0,0,.02],'z',.108,.02,0,far(f)?6:14)
  }
  if(!f.lite)for(const s of [-1,1]){r.link('steel/mid',[s*.225,-.12,.05],[s*.225,-.12,.17],.018,.004,8);r.link('steel/mid',[s*.225,.12,.05],[s*.225,.12,.17],.018,.004,8);r.link('steel/mid',[s*.225,-.14,.17],[s*.225,.14,.17],.02,.005,8)}
}
export function warhead(f,{row,x}){
  const t=inPod(f).at([x,high(row),far1(row)-.4])
  t.turn('warhead',O,'z',far(f)?[[.135,0],[.09,.2],[.02,.28]]:f.lite?[[.135,0],[.13,.1],[.07,.24],[.02,.28]]:[[.135,0],[.135,.07],[.125,.13],[.098,.195],[.058,.25],[.04,.262],[.034,.285],[.012,.29]],far(f)?6:f.lite?8:18)
  if(!f.lite){t.disk('ink',[0,0,.05],'z',.1365,.02,0,18);t.disk('steel/mid',[0,0,.274],'z',.036,.044,.006,10)}
}
// z,y outlines of the cage. Its front edge follows the lean of the drawers.
const lean=(y,z)=>z+y*LEAN/PITCH
export function cage(f){
  const c=inPod(f)
  for(const s of [-1,1]){
    // Four beams and their gussets carry the roof, and leave the drawers in sight: what is gone has been fired.
    const w=c.at([s*.785,0,0]),q=w.face([s*.085,0,0],'x',s),beam=(mat,p,k=.085)=>w.plate(mat,'x',p,-k,k,.024)
    beam('light',[[lean(-.86,.42),-.86],[lean(-.86,.88),-.86],[lean(.86,.9),.86],[lean(.86,.36),.86],[lean(.52,.36),.52],[lean(.34,.58),.34],[lean(-.4,.58),-.4],[lean(-.6,.42),-.6]])
    beam('light',[[-.96,-.74],[-.84,-.86],[-.38,-.86],[-.38,-.62],[-.6,-.42],[-.6,.36],[-.38,.56],[-.38,.86],[-.96,.86]])
    beam('graphite',[[-.36,-.84],[lean(-.84,.4),-.84],[lean(-.64,.4),-.64],[-.36,-.64]],.065);beam('graphite',[[-.36,.58],[lean(.58,.34),.58],[lean(.84,.34),.84],[-.36,.84]],.065)
    for(const y of [.25,-.25])w.pad('steel/mid',[0,y,-.02],.09,.055,1.36,.012,.006)
    if(far(f))continue
    const z=(a,b)=>[-s*a,b]
    bolts(q,[z(lean(.7,.76),.7),z(lean(.7,.5),.7),z(lean(-.72,.76),-.72),z(lean(-.72,.54),-.72),z(-.82,.7),z(-.52,.7),z(-.82,-.68),z(-.52,-.7)],0,.034)
    slab(q.at([-s*lean(0,.74),0,.02],[0,0,s*LEAN/PITCH*.95]),'armor',shape(.2,.72,.05),{t:.04,c:.016,back:.01})
    slab(q.at([s*.78,-.04,.02]),'armor',shape(.24,.72,.05),{t:.04,c:.016,back:.01})
  }
  // Lintels between the rows, floor, and the lintel that ties the posts at the back.
  for(const y of [.25,-.25])c.pad('dark',[0,y,lean(y,.72)],1.46,.06,.26,.02,.01)
  c.plate('graphite','y',[[-.8,-.92],[.8,-.92],[.8,.46],[.7,.6],[-.7,.6],[-.8,.46]],-.88,-.76,.02)
  // The roof is the thickest plate. It reaches out over the mouths, and its edge is cut like a brow.
  const roof=c.at([0,.95,0]).face(O,'y')
  slab(roof,'light',[[-.88,-1.3],[-.5,-1.62],[.5,-1.62],[.88,-1.3],[.88,.74],[.66,.98],[-.66,.98],[-.88,.74]],{t:.18,c:.075,back:.03})
  roof.pad('white',[0,-1.33,.0],1.2,.1,.03,.03,.008)
  if(!far(f)){
    roof.panel('armor',[[-.52,-.6],[.52,-.6],[.6,-.5],[.6,.5],[.4,.74],[-.4,.74],[-.6,.5],[-.6,-.5]],-.05,.03,.022,.026,.01)
    roof.at(O,[0,0,PI]).code(0,.1,.032,.46,'ivory','18');bolts(roof,[[-.72,-.72],[.72,-.72],[-.72,.9],[.72,.9],[-.72,.1],[.72,.1]],0,.034)
    if(!f.lite)for(const x of [-.46,.46])eye(c.at([x,.955,-.8]),O,.5)
  }
  // Trunnions, and the lug of the ram that tips it.
  const g=f.at(PIVOT);for(const s of [-1,1]){g.disk('steel/mid',[s*.86,0,0],'x',.26,.18,.02,32);g.pad('graphite',[s*.84,0,0],.12,.56,.56,.16,.016)}
  const lug=f.at(PIVOT,[-TILT,0,0]);for(const k of [-1,1])lug.pad('frame',[k*.13,LUG[1]+.02,LUG[2]],.08,.24,.26,.05,.012)
}
export const LUG=[0,-.68,.62],LIFT=[0,.3,.36]
// The yoke. Its foot turns on the shoulder deck, and the pod hangs between its cheeks.
export function yoke(f){
  f.disk('frame',[0,.02,0],'y',.42,.14,.02,40);f.disk('steel/mid',[0,.1,0],'y',.36,.05,.01,36)
  f.hull('graphite','x',[[-1.1,0,.2,.42,.2,.05],[-.6,0,.17,.62,.24,.07],[.6,0,.17,.62,.24,.07],[1.1,0,.2,.42,.2,.05]],.022)
  for(const k of [-1,1]){
    const q=f.at([k*.99,0,0],[0,k*PI/2,0])
    q.plate('dark','z',[[-.36,.12],[.36,.12],[.32,.44],[.27,1.02],[.14,1.18],[-.14,1.18],[-.27,1.02],[-.32,.44]],-.07,.06,.02)
    q.at([0,PIVOT[1],.06]).hub(O,.25,'mid',8)
    if(!far(f)){q.panel('armor',[[-.24,.18],[.24,.18],[.2,.52],[-.2,.52]],-.02,.1,.018,.024,.009);bolts(q,[[0,.26],[0,.44]],.1,.026)}
  }
  for(const x of [-.12,.12])f.pad('frame',[x,.26,.34],.08,.24,.2,.04,.012)
}
