// The shield, in four pieces that all share one frame: +z is the way it faces, +y is up and the
// bearing on the forearm is at [PIVOT,0,0]. At rest the leaves and the skirt sit behind the slab.
// Layers from the back: mount up to z = .21, rail .2 to .38, leaves .37 to .5, tongues of the leaves
// and the skirt .51 to .61, slab from .61.
import {Quaternion, Vector3} from 'three'
import {O} from '../../mech/forge.js'
import {mirrorX} from '../../mech/plating.js'
import {MeshData, ccw, insetPoly, smoothShade} from '../../../geometry-quality-kit/procedural-mesh.js'
import {boltline, cable, eye, flange, handle, hazard, periscope, rungs} from './trim.js'

export const PIVOT=.2,SHOE=-.5
// How far each piece travels in the stance: leaves outwards, skirt down, the whole slab towards -x.
export const LEAF=.82,SKIRT=1.7,SLIDE=1.25
const SIDES=[-1,1]
// The forearm swings under the door round this one line, all the way into the stance.
const SWING=new Quaternion().setFromUnitVectors(new Vector3(0,0,1),new Vector3(.32,-.24,.92).normalize())
// Heights of the two guides that each leaf hangs on. Left and right pass each other behind the slab.
const LANES={'leaf.L':[.95,-.8],'leaf.R':[.7,-1.05]}
const RAM=[.46,.7]

// A plate is bent along vertical lines: z is its front at x, and `at` lists the lines.
const DOOR={at:[-.62,-.02,.02,.62],z:x=>{const a=Math.abs(x);return 1.07-.15*(Math.min(Math.max(a,.02),.62)-.02)-.48*Math.max(0,a-.62)}}
const WING={at:[.66],z:x=>.5-.21*Math.max(0,x-.66)}
const creased=(poly,lines)=>poly.flatMap((a,i)=>{
  const b=poly[(i+1)%poly.length],cuts=lines.map(x=>[(x-a[0])/(b[0]-a[0]),x]).filter(([u])=>u>1e-6&&u<1-1e-6).sort((p,q)=>p[0]-q[0])
  return [a,...cuts.map(([u,x])=>[x,a[1]+(b[1]-a[1])*u])]
})
// Thick steel, t deep, with a hard chamfer c round its front. `out` moves it off the bend.
function bent(f,mat,bend,outline,{t=.13,c=.06,b=.01,out=0}={}){
  if(f.hidden)return
  const p=ccw(outline),steps=f.lite&&f.level.bevel>1?[[0,-t],[0,0]]:[[b,-t],[0,b-t],[0,-c-b],[b*.6,-c+b*.6],[c-b*.6,-b*.6],[c+b,0]]
  const rings=steps.map(([d,z])=>creased(d?insetPoly(p,d):p,bend.at).map(([x,y])=>[x,y,bend.z(x)+z+out])),n=rings[0].length
  if(rings.some(r=>r.length!==n))throw Error('A corner of a bent plate crosses a fold in '+f.unit)
  const faces=[]
  for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){const i=(j+1)%n;faces.push([k*n+j,k*n+i,(k+1)*n+i,(k+1)*n+j])}
  const edges=[-99,...bend.at,99]
  for(const [k,flip] of [[0,1],[rings.length-1,0]])for(let e=0;e<edges.length-1;e++){
    const face=rings[k].flatMap(([x],j)=>x>edges[e]-1e-9&&x<edges[e+1]+1e-9?[k*n+j]:[])
    if(face.length>2)faces.push(flip?face.reverse():face)
  }
  const m=smoothShade(MeshData.from(rings.flat(),faces),12)
  m.shading.edge=.04
  return f.add(mat,m,'plate')
}
// A frame that lies on a bent plate at x, y.
const on=(f,bend,x,y,out=0)=>f.at([x,y,bend.z(x)+out],[0,Math.atan((bend.z(x-.004)-bend.z(x+.004))/.008),0])

// A pressed stiffener from a to b, w wide at its foot z0 and narrower at its top z1.
function rib(f,mat,a,b,z0,z1,w){
  const l=Math.hypot(b[0]-a[0],b[1]-a[1]),d=Math.abs(z1-z0)*.7
  const g=f.at([(a[0]+b[0])/2,(a[1]+b[1])/2,0],[0,0,Math.atan2(b[1]-a[1],b[0]-a[0])])
  g.hull(mat,'z',[[z1,0,0,l-d,w-d,.012],[z0,0,0,l,w,.012]],.006)
}

// Stencilled digits, 1 m tall. The gaps are the bridges of the stencil.
const HALF=[[.035,.5],[.16,.5],[.28,.38],[.28,-.38],[.16,-.5],[.035,-.5],[.035,-.35],[.1,-.35],[.13,-.32],[.13,.32],[.1,.35],[.035,.35]]
const DIGITS=[[HALF,HALF.map(([x,y])=>[-x,y])],[[[-.28,.5],[.28,.5],[.28,.35],[-.28,.35]],[[.28,.29],[.28,.2],[.035,-.5],[-.13,-.5],[.105,.17],[.105,.29]]]]
function digit(f,n,h){for(const p of DIGITS[n])f.at(O,O,[h,h,1]).plate('ivory','z',p,-.003,.004,.001,'digit')}

// The four plates meet at the middle of their joints. The tabs in the joints take the shear of a hit.
const JOINT=.017,tab=(y,d)=>[[.967,y],[.46,y],[.34,y+d]]
const back=p=>[...p].reverse()
const PLATES=[
  ['light',[[-.967,.5],[-.46,.5],[-.34,.76],[.34,.76],[.46,.5],[.967,.5],[.967,1],[.5,1.517],[-.14,1.517],[-.14,1.25],[-.741,1.25],[-.967,1]]],
  ['armor',mirrorX([...back(tab(.5,.26)),...tab(-1.5,-.26)])],
  ['armor',mirrorX([...back(tab(-1.5,-.26)),[.967,-2.88]])],
  ['graphite',mirrorX([[.967,-2.88],[.967,-3.03],[.5,-3.47]])]
]
const FRAME=mirrorX([[.49,1.45],[.905,.99],[.905,-3.02],[.49,-3.41]])

// Turns with the bearing and carries the shoe that the rail of the slab runs on.
export function mount(f){
  // Slewing ring: one half is bolted to the forearm, the other carries the beam.
  const g=f.at([PIVOT,0,0],SWING)
  g.disk('dark',[0,0,-.2],'z',.37,.3,.02,36)
  g.hoop('frame',[0,0,-.13],'z',.48,.3,.1,.012,40)
  g.hoop('nickel',[0,0,-.072],'z',.45,.3,.03,.004,40)
  g.disk('graphite',[0,0,-.025],'z',.47,.07,.014,40)
  for(let i=0;i<16;i++){
    const a=(i+.5)*Math.PI/8,p=[.415*Math.cos(a),.415*Math.sin(a)]
    g.bolt(...p,.01,.026);g.face([...p,-.18],'z',-1).bolt(0,0,0,.024)
  }
  f.hull('frame','x',[[SHOE-.12,.095,0,.15,.4,.03],[SHOE+.2,.095,0,.15,.44,.03],[PIVOT-.2,.095,0,.15,.6,.05],[PIVOT+.2,.095,0,.15,.6,.05],[PIVOT+.38,.095,0,.15,.3,.05]],.012)
  // Shoe: a back plate, two cheeks and two lips hold the flange of the rail between eight rollers.
  const s=f.at([SHOE,0,0])
  s.pad('graphite',[0,0,.165],.45,.74,.085,.06,.012)
  for(const k of SIDES){
    s.pad('graphite',[0,k*.325,.238],.45,.09,.235,.02,.01)
    s.pad('frame',[0,k*.235,.327],.43,.26,.05,.03,.008)
    for(const x of SIDES){
      s.disk('nickel',[x*.14,k*.252,.258],'z',.05,.05,.006,20)
      s.disk('bronze',[x*.14,k*.252,.12],'z',.042,.03,.006,16)
    }
  }
  // Drive: the motor stands on the shoe and its pinion runs on the rack of the rail.
  s.pad('frame',[0,.44,.12],.24,.16,.17,.03,.01)
  s.disk('graphite',[0,.66,.12],'y',.085,.3,.012,24)
  for(const y of [.57,.63,.69,.75])s.disk('frame',[0,y,.12],'y',.097,.022,.004,24)
  s.disk('nickel',[0,.82,.12],'y',.05,.03,.006,16)
  s.disk('nickel',[0,0,.17],'y',.055,.16,.006,14)
  // Locking ram: it holds the shoe while the door takes hits.
  for(const x of [PIVOT+.24,SHOE+.27])f.pad('frame',[x,-.33,.095],.09,.16,.12,.03,.008)
  f.ram([PIVOT+.24,-.38,.095],[SHOE+.27,-.38,.095],.042)
  f.hose('rubber',[[SHOE+.08,.6,.06],[SHOE+.3,.62,.02],[PIVOT-.25,.42,.03],[PIVOT-.18,.24,.06]],.024)
}

export function slab(f){
  for(const [mat,p] of PLATES)bent(f,mat,DOOR,insetPoly(ccw(p),JOINT))
  // A second skin over the bearing and the crew behind it, on spacers.
  bent(f,'light',DOOR,mirrorX([[.25,.56],[.37,.3],[.53,.22],[.53,-1.22],[.37,-1.3],[.25,-1.56]]),{t:.05,c:.022,b:.007,out:.07})
  for(const x of SIDES)for(const [u,y] of [[.21,.42],[.43,.1],[.43,-.5],[.43,-1.1],[.21,-1.42]]){
    const g=on(f,DOOR,x*u,y,.07)
    g.link('frame',[0,0,-.08],[0,0,-.03],.045)
    g.bolt(0,0,0,.028)
  }
  // Bolts that hold the plates on the frame.
  for(const x of SIDES)for(const y of [.62,.9,.36,-.5,-1.36,-1.64,-2.3,-2.76,-3.0])on(f,DOOR,x*.79,y).bolt(0,0,0,.034)
  for(const x of SIDES)digit(on(f,DOOR,x*.32,-2.33),x>0?1:0,.84)

  // Periscope in a cut of the top plate, so that the crew sees through the door.
  f.hull('mid','y',[[1.2,-.325,.85,.33,.3,.04],[1.5,-.325,.85,.33,.3,.04],[1.6,-.325,.81,.25,.2,.04]],.012)
  periscope(f,[-.325,1.43,.975],.2,.1)
  flange(f.face([-.325,1.34,.7],'z',-1),O,.05)
  cable(f,[[-.325,1.34,.65],[-.31,1.22,.6],[-.2,1.15,.57],[-.1,1.22,.55],[-.05,1.3,.55]],.026)
  f.pad('frame',[0,1.31,.53],.2,.2,.15,.03,.01)
  flange(f.face([0,1.31,.456],'z',-1),O,.055)
  for(const x of SIDES)eye(f.face([x*.42,1.445,.655],'y'),O,.095,'nickel')

  // Behind the plates: a lining, frames across, stringers up and down.
  bent(f,'graphite',DOOR,insetPoly(ccw(FRAME),.02),{t:.02,c:.004,b:.002,out:-.126})
  f.border('frame',FRAME,.612,.7,.1,.012)
  const lining=x=>DOOR.z(x)-.142
  for(const [y,w] of [[1.17,.8],[.5,.9],[.2,.9],[-.42,.9],[-1.36,.9],[-1.95,.9],[-2.52,.9],[-2.9,.88]]){
    const web=mirrorX([[w,.63],[w,lining(w)],[.62,lining(.62)],[.02,lining(.02)]])
    f.hull('frame','y',[y-.02,y+.02].map(t=>[t,0,0,0,0,web]),.005)
    f.pad('frame',[0,y,.624],2*w-.06,.1,.024,.01,.005)
  }
  for(const x of SIDES){
    f.pad('frame',[x*.655,-.94,.73],.04,4.1,.22,.01,.006)
    boltline(f.face([x*.855,0,.612],'z',-1),[0,-2.9,0],[0,.9,0],12,.02)
  }

  // Spine: it carries the rail and stands between the two leaves.
  f.pad('graphite',[0,-.06,.44],.13,2.6,.14,.03,.01)
  for(const [y,h] of [[.8,.72],[-.92,.94]])f.pad('frame',[0,y,.32],.2,h,.11,.05,.012)
  f.pad('graphite',[0,-.05,.575],.13,1.2,.14,.02,.01)
  // Rail for the shoe of the mount, with a rack along the middle and a stop at each end.
  f.pad('frame',[0,0,.333],1.4,.18,.1,.02,.008)
  f.pad('graphite',[.115,0,.258],1.73,.4,.056,.02,.008)
  for(const s of SIDES)f.pad('nickel',[.115,s*.18,.231],1.7,.035,.016,.004,.003)
  f.pad('nickel',[.115,0,.229],1.68,.13,.012,.004,.003)
  if(!f.lite)for(let i=0;i<28;i++)f.pad('nickel',[-.7+i*.0604,0,.214],.03,.11,.026,.003,.004)
  for(const x of [-.79,1.015]){f.pad('frame',[x,0,.28],.06,.34,.15,.02,.008);f.pad('rubber',[x+(x<0?.034:-.034),0,.25],.02,.24,.07,.01,.004)}
  // Guides for the leaves: channels that are open to the back. One pinion between two racks moves both leaves.
  for(const y of Object.values(LANES).flat()){
    f.pad('frame',[0,y,.607],1.84,.18,.02,.008,.004)
    for(const s of SIDES)f.pad('graphite',[0,y+s*.076,.562],1.84,.026,.104,.006,.005)
  }
  for(const y of [.825,-.925])f.disk('bronze',[0,y,.262],'z',.075,.03,.008,20)
  // Channels for the edges of the skirt.
  for(const x of SIDES)f.pad('frame',[x*.81,-2.14,.558],.07,1.88,.11,.02,.008)

  // Rams that push the skirt, with a power pack between them.
  for(const x of SIDES){
    const g=f.at([x*RAM[0],0,RAM[1]])
    g.link('mid',[0,-3.36,0],[0,-1.42,0],.083,.01,28)
    for(const [y,h,r,mat] of [[-1.38,.12,.1,'frame'],[-1.62,.05,.094,'nickel'],[-3.36,.16,.105,'frame'],[-3.46,.07,.088,'bronze']])g.disk(mat,[0,y,0],'y',r,h,.01,28)
    for(const y of [-1.95,-2.52])g.pad('frame',[0,y,-.01],.26,.1,.2,.03,.008)
    // The feed enters at the top, the return follows the barrel from its foot.
    f.hose('rubber',[[x*.2,-1.56,.7],[x*.28,-1.5,.63],[x*.38,-1.46,.63],[x*RAM[0],-1.47,.66]],.024)
    f.hose('bronze',[[x*.2,-1.74,.72],[x*.3,-1.8,.76],[x*.335,-1.95,.76],[x*.335,-2.6,.76],[x*.335,-3.2,.76],[x*.38,-3.32,.72]],.019)
  }
  const pack=f.at([0,-1.65,.75])
  pack.pad('mid',O,.42,.4,.2,.04,.012)
  pack.disk('graphite',[0,-.3,0],'x',.075,.44,.02,24)
  for(const x of SIDES)pack.pad('frame',[x*.12,-.27,0],.04,.18,.18,.03,.006)
  const lid=pack.face([0,0,-.1],'z',-1)
  lid.grille([-.07,.03,0],.2,.22,4,'frame',.03)
  for(const y of [.09,-.03])flange(lid,[.13,y,0],.034)
  handle(lid,[0,-.14,0],.26,{out:.05})
}
// Drawn for the +x side.
export function leaf(f){
  const lanes=LANES[f.unit]||LANES['leaf.L'],g=.015,skin={t:.07,c:.035,b:.008}
  bent(f,'mid',WING,[[.08,-.6+g],[.94,-.6+g],[.94,1],[.67,1.3],[.08,1.3]],skin)
  bent(f,'mid',WING,[[.08,-3.37],[.55,-3.37],[.94,-3],[.94,-.6-g],[.08,-.6-g]],skin)
  for(const y of [.82,-.42,-.78,-1.9,-2.82])for(const x of [.36,.8])on(f,WING,x,y).bolt(0,0,0,.028)
  // Tongues that run in the guides of the slab, bolted through to a plate on the back.
  for(const y of lanes){
    f.pad('nickel',[0,y,.548],.68,.104,.06,.02,.006)
    for(const x of [-.27,-.08])f.disk('bronze',[x,y,.582],'z',.04,.022,.004,16)
    f.pad('nickel',[.24,y,.51],.2,.104,.04,.02,.006)
    f.pad('graphite',[.36,y,.405],.36,.26,.07,.04,.01)
    const b=f.face([.36,y,.37],'z',-1)
    for(const x of SIDES)for(const s of SIDES)b.bolt(x*.13,s*.08,0,.024)
  }
  // Seen only when the leaf is out.
  const edge=[1.12,...lanes.flatMap(y=>[y+.09,y-.09]),-3.2]
  for(let i=0;i<edge.length;i+=2)hazard(f.at([.18,(edge[i]+edge[i+1])/2,.5],[0,0,Math.PI/2]),O,edge[i]-edge[i+1],.12)
  // Stiffeners on the back. They stay low where the hand and the shoe of the mount pass.
  rib(f,'frame',[.14,-1.86],[.14,1.22],.435,.372,.1)
  rib(f,'frame',[.87,-1.86],[.87,.97],.395,.358,.09)
  for(const [y,x] of [[1.17,.66],[.44,.88],[-.6,.88]])rib(f,'frame',[.14,y],[x,y],.435,.38,.12)
  // Below the hand they are deep and hold a ladder.
  rib(f,'frame',[.15,-3.3],[.15,-1.84],.435,.3,.13)
  rib(f,'frame',[.83,-3.03],[.83,-1.84],.405,.3,.13)
  for(const y of [-1.9,-3.2])rib(f,'frame',[.15,y],[y<-3?.66:.83,y],.435,.3,.14)
  rungs(f.face([.49,0,.43],'z',-1),[0,-2.98,0],4,{w:.44})
  eye(f.face([.4,1.295,.462],'y'),O,.07,'nickel')
}
export function skirt(f){
  f.pad('mid',[0,-2.57,.576],1.5,2.74,.048,.05,.01)
  // Frame on the back.
  f.border('frame',mirrorX([[.745,-1.21],[.745,-3.95]]),.514,.556,.07,.006)
  for(const y of [-1.85,-2.5,-3.15])f.pad('frame',[0,y,.535],1.4,.07,.04,.008,.005)
  // Foot: a bar with a sloping toe and five teeth.
  const bar=[[.47,-3.86],[.47,-4.02],[.6,-4.12],[.8,-4.12],[.92,-4],[.92,-3.92],[.84,-3.86]]
  f.hull('graphite','x',[-.8,.8].map(x=>[x,0,0,0,0,bar]),.014)
  for(let i=0;i<5;i++)f.hull('nickel','y',[[-4.24,(i-2)*.32,.7,.12,.05,.01],[-4.08,(i-2)*.32,.7,.22,.26,.03]],.01)
  for(const s of SIDES){
    f.link('chrome',[s*RAM[0],-3.84,RAM[1]],[s*RAM[0],-1.62,RAM[1]],.05,.006,24)
    f.disk('frame',[s*RAM[0],-3.84,RAM[1]],'y',.1,.08,.01,24)
  }
}
