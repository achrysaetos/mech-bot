// The swarm: a beetle. Eight cells point eight ways on a drum that tips them up, under two wing cases that spring
// open before they fire. Written for the left side: +x is outboard, +z forward, the origin is the middle of its foot.
import {Euler, Vector3} from 'three'
import {O, PI} from '../../../mech/forge.js'
import {slab} from '../../../mech/plating.js'
import {insetPoly} from '../../../../geometry-quality-kit/procedural-mesh.js'
import {stud, bolts, chevrons, far} from '../../../arsenal/gunsmith.js'
import {hexagon, plane} from '../launchers.js'

// The middle of the drum that the cells sit on.
export const DRUM=[0,.52,-.36]
const R=1.12,STEP=.32,CELL=.206            // metres to the mouths, radians from cell to cell, and the size of one
export const REST=-.1                      // the cells look up a little even when they are shut in
// Two rows of four that stand in each other's gaps: [up, outboard] in radians from the middle.
export const CELLS=[1,-1].flatMap(row=>[-1.5,-.5,.5,1.5].map(col=>[row*STEP*.433,(col+row*.25)*STEP]))
const way=([up,out])=>[REST-up,out,0]
export const aimed=cell=>new Vector3(0,0,1).applyEuler(new Euler(...way(cell))).toArray()
export const mouth=(cell,z=R)=>aimed(cell).map((n,i)=>DRUM[i]+n*z)

export function foot(f){
  f.disk('frame',[0,.04,0],'y',.46,.16,.024,40);f.disk('dark',[0,.135,0],'y',.36,.05,.008,36)
  if(!far(f))for(let i=0;i<10;i++){const a=i*PI/5;stud(f.face([.415*Math.cos(a),.12,.415*Math.sin(a)],'y'),0,0,0,.03)}
  // Two cheeks carry the drum. The load runs from its pins straight down into the ring.
  const [,y,z]=DRUM
  for(const s of [-1,1])f.at([s*.46,0,0]).plate('graphite','x',[[-.34,.1],[.34,.1],[.22,.32],[z+.27,y+.12],[z+.12,y+.27],[z-.12,y+.27],[z-.27,y+.12],[z-.24,.3]],-.075,.075,.018)
  f.pad('graphite',[0,.185,-.02],.86,.14,.4,.04,.014)
  // The bridge behind the drum that both wing cases hang from.
  f.hull('graphite','x',[[-.52,z-.3,y+.13,.2,.22,.05],[-.3,z-.38,y+.2,.22,.24,.05],[.3,z-.38,y+.2,.22,.24,.05],[.52,z-.3,y+.13,.2,.22,.05]],.014)
}
// The drum and the cells that stick out of it.
export function block(f){
  const d=f.at(DRUM),wide=.38
  d.disk('graphite',O,'x',.29,wide*2,.03,40)
  for(const s of [-1,1]){d.disk('steel/mid',[s*(wide-.03),0,0],'x',.315,.07,.014,40);d.disk('bronze',[s*(wide+.1),0,0],'x',.12,.32,.01,24)}
  for(const cell of CELLS){
    const c=d.at(O,way(cell))
    // The cells taper towards the drum. Their walls are one casting, the lips are bare steel.
    c.hull('dark','z',[[.2,0,0,0,0,hexagon(.07)],[R-.4,0,0,0,0,hexagon(CELL*.8)],[R-.34,0,0,0,0,hexagon(CELL*.97)]],.006)
    c.border('graphite',hexagon(CELL*.97),R-.35,R-.08,.062,.006)
    c.border('steel/mid',hexagon(CELL+.004),R-.12,R,.07,.02)
    c.plate('embers','z',hexagon(CELL*.74),R-.36,R-.328,0)
  }
  // Behind the drum the fire of all eight leaves through one throat.
  const t=d.at(O,[REST,0,0]).face([0,0,-.2],'z',-1)
  t.hull('dark','z',[[0,0,0,.62,.4,.08],[.24,0,0,.7,.46,.09]],.014);t.border('steel/mid',[[-.37,-.25],[.37,-.25],[.37,.25],[-.37,.25]],.22,.33,.055,.014)
  t.plate('gap','z',[[-.32,-.2],[.32,-.2],[.32,.2],[-.32,.2]],.235,.25,0)
  if(!far(f))for(const y of [-.1,0,.1])t.at([0,y,.29],[-.5,0,0]).pad('soot/dark',O,.62,.09,.03,.01,.004)
}
// One missile in its cell, nose out.
export function missile(f,cell){
  const m=f.at(DRUM,way(cell)).at([0,0,R-.335])
  m.turn('nose',O,'z',f.lite?[[.086,0],[.086,.1],[.05,.21],[.006,.265]]:[[.086,0],[.0865,.08],[.081,.13],[.066,.18],[.043,.225],[.034,.238]],f.lite?8:20)
  if(f.lite)return
  m.disk('band',[0,0,.05],'z',.0885,.035,.003,20);m.disk('ink',[0,0,.136],'z',.0825,.012,.003,20)
  m.turn('glass',O,'z',[[.034,.23],[.031,.25],[.02,.264],[.006,.27]],14)
}
// One wing case, the outboard one. It is hinged at the back and reaches down over the mouths of the upper row. Three
// rows of points from the ridge in the middle to the outer edge, four from the hinge to the lip.
export const HINGE=[.15,.8,-.76],SWING=[-.78,.62,0]
const RIBS=[
  [[.015,.92,-.86],[.38,.87,-.86],[.6,.6,-.82]],
  [[.015,1.24,-.32],[.52,1.16,-.32],[.86,.74,-.3]],
  [[.015,1.24,.46],[.62,1.13,.4],[.99,.7,.26]],
  [[.015,.86,1.06],[.54,.8,.96],[.92,.6,.72]],
  [[.015,.62,1.1],[.48,.58,1.0],[.84,.48,.76]]
]
export function wing(f,s){
  const g=f.flip(s)
  RIBS.slice(1).forEach((b,j)=>[0,1].forEach(i=>{
    const a=RIBS[j],[q,edge]=plane(g,[a[i],b[i],b[i+1],a[i+1]]),big=j<3
    slab(q,j===3?'white':i&&j<2?'armor':'light',insetPoly(edge,.008),{t:.09,c:big?.035:.02,back:.015})
    if(far(f))return
    // The inside is painted. When it stands open, everybody knows what comes next.
    if(j===2)chevrons(q.at([0,0,-.107],[0,PI,0]),[0,0],i?.42:.5,.4,3,'hazard')
    if(big)bolts(q,insetPoly(edge,.075).filter((_,k)=>(k+i)%2),0,.02)
    if(j===1&&!i){q.panel('armor',insetPoly(edge,.13),-.03,.025,.018,.022,.008);if(!f.lite)handle(q.at([-.04,0,.025]),.3)}
    if(j===1&&i)q.at(O,[0,0,PI/2]).code(0,0,0,.3,'ivory','16')
  }))
  // A rotary drive on a skew pin throws it up and outwards.
  const [x,y,z]=HINGE,[a,b]=SWING,on=k=>[x+a*k,y+b*k,z]
  g.link('steel/mid',on(-.1),on(.2),.125,.02,28);g.link('bronze',on(.2),on(.225),.09,.01,20);g.link('dark',on(.02),on(.08),.135,.01,28)
  g.hull('graphite','z',[[z,.19,y+.1,.16,.12,.03],[-.36,.2,1.1,.16,.06,.02]],.01)
}
// A bow handle along x for the crew.
function handle(f,w){
  for(const k of [-1,1])f.link('steel/mid',[k*w/2,0,-.01],[k*w/2,0,.075],.015,.004,8)
  f.link('steel/mid',[-w/2-.02,0,.075],[w/2+.02,0,.075],.0165,.004,8)
}
