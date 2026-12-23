// The workshop for plates that are bolted on: thick steel, slat cages and cooling skins, the same way on every mech.
//
// Everything is drawn like slab() in ../../mech/plating.js: outlines are convex lists of [x,y], the front is at z = 0,
// +z points away from the mech, and the hull lies behind at z = -depth. Set the frame with `at` and `turn` of the row.
//
//   plank(f,paint,outline,{t})             a slab of steel, painted on its face, with a bare flame-cut edge
//   lug(f,[x,y],turn), bolts(f,points), bead(f,points)      lifting eye, bolt heads, weld line
//   slats(f,outline,{pitch,dents,torn,patches,uprights})    a flat panel of slat armour
//   wrap(f,heights,path,{...})             slats that go round a limb: path(y) lists the corners [x,z] of one slat
//   finned(f,outline,{pitch})              a cooling panel: fins on a tray, with a header pipe at both ends
//   pipe(f,points,r), hose(f,points,r)     copper pipe with unions, rubber hose with cuffs
//   posts(f,points,depth)                  what holds any of them off the hull
//   bar(f,finish,points,{w,h,up})          a flat bar along corners, for anything else
//
// Budget: all plates of a mech together take at most 14,000 triangles in the fight version (`f.lite`), so that the gun,
// its muzzle and the boxes fit into the 25,000 of a fit. In that version a plank costs about 60, a slat 12, a fin 12,
// a bolt 20 and a lug 90.
import {O, PI, mix} from '../../mech/forge.js'
import {ccw, insetPoly, loft, recalcNormals, smoothShade, tubeAlong} from '../../../geometry-quality-kit/procedural-mesh.js'
import {Vector3} from 'three'

// Finishes of the kits, the same on every mech, so that a player knows a kind of plate by its colour from far away.
// The word after the last slash is the finish of ../../mech/palette.js that it wears like.
export const PAINT={
  'kit/cut/mid':[0x6b6560,.82,.42],'kit/weld/mid':[0x6f6a66,.74,.5],'kit/iron/frame':[0x312e2c,.6,.52],
  'kit/alloy/mid':[0x969a9a,.72,.44],'kit/tray/frame':[0x55595b,.66,.5],'kit/copper/bronze':[0x9a5a38,.86,.36],'kit/primer':[0x61352a,.16,.66]
}
const CUT='kit/cut/mid',WELD='kit/weld/mid',IRON='kit/iron/frame',ALLOY='kit/alloy/mid',TRAY='kit/tray/frame',COPPER='kit/copper/bronze'
const {min,max,abs,hypot,cos,sin,round}=Math
const V=p=>new Vector3(...p)
export const far=f=>f.crowd

// Where a convex outline begins and ends on the line y = v, or on x = v with axis 1.
export function across(outline,v,axis=0){
  let lo=Infinity,hi=-Infinity
  outline.forEach((a,i)=>{
    const b=outline[(i+1)%outline.length],p=a[1-axis],q=b[1-axis]
    if(min(p,q)>v||max(p,q)<v)return
    for(const u of p===q?[a[axis],b[axis]]:[a[axis]+(b[axis]-a[axis])*(v-p)/(q-p)]){lo=min(lo,u);hi=max(hi,u)}
  })
  return lo<=hi?[lo,hi]:null
}
export const bounds=(outline,axis)=>[min(...outline.map(p=>p[axis])),max(...outline.map(p=>p[axis]))]

// ---- Any plate ----
const shaded=(m,angle)=>{smoothShade(m,angle);m.shading.edge=.075;return m}
// A flat bar along corners. `h` is its size along `up`, `w` across it, and both corners are mitred.
export function bar(f,mat,points,{w=.1,h=.045,up=[0,1,0],c=.007}={}){
  if(f.hidden)return f
  const P=points.map(V),U=V(up).normalize(),n=P.length,cut=f.lite?0:min(c,w*.3,h*.3),[a,b]=[w/2,h/2]
  const section=cut?[[a,-b+cut],[a,b-cut],[a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut],[-a+cut,-b],[a-cut,-b]]:[[a,-b],[a,b],[-a,b],[-a,-b]]
  const way=P.slice(1).map((p,i)=>p.clone().sub(P[i]).normalize())
  const rings=P.map((p,i)=>{
    const s=way[max(0,i-1)],e=way[min(n-2,i)],t=s.clone().add(e).normalize(),side=t.clone().cross(U).normalize(),k=1/max(.35,t.dot(s)),v=side.clone().cross(t).normalize()
    return section.map(([x,y])=>p.clone().addScaledVector(side,x*k).addScaledVector(v,y).toArray())
  })
  const m=loft(rings,{closeV:true}),s=section.length,ids=[...Array(s).keys()]
  m.faces.push([...ids].reverse(),ids.map(i=>i+m.verts.length-s))
  recalcNormals(m)
  return f.add(mat,shaded(m,25),'bar')
}
// Hexagon heads on washers. They are larger than those of the hull, because they hold tonnes.
export function bolts(f,points,z=0,r=.045,mat=CUT){
  if(far(f))return f
  for(const [x,y] of points){
    if(!f.lite)f.disk('dark',[x,y,z+r*.1],'z',r*1.5,r*.5,r*.1,16,'seat')
    f.disk(mat,[x,y,z+r*(f.lite?.4:.7)],'z',r,r*(f.lite?1.2:.9),f.lite?0:r*.14,6,'fastener')
  }
  return f
}
// Round posts from the plate back to the hull, `depth` metres behind the front of the plate.
export function posts(f,points,depth,{r=.042,mat=IRON,z=-.03}={}){
  for(const [x,y] of points){
    f.link(mat,[x,y,z],[x,y,-depth],r,.006,f.lite?6:14)
    if(!f.lite)f.disk(mat,[x,y,-depth+.05],'z',r*1.7,.03,.006,14)
  }
  return f
}
// A weld line over corners. Each drop of it shows in the full version.
export function bead(f,points,r=.022,mat=WELD){
  if(far(f)||f.hidden)return f
  if(f.lite){if(r>=.03)bar(f,mat,points.map(([x,y,z=0])=>[x,y,z]),{w:r*2,h:r*2,up:[0,0,1]});return f}
  const P=points.map(([x,y,z=0])=>V([x,y,z])),path=[],size=[]
  P.slice(1).forEach((q,i)=>{
    const p=P[i],n=max(2,2*round(p.distanceTo(q)/(r*2.4)))
    for(let k=i?1:0;k<=n;k++){path.push(p.clone().lerp(q,k/n).toArray());size.push(k%2?.78:1.08)}
  })
  const m=tubeAlong(path,Array.from({length:6},(_,i)=>[r*cos(i*PI/3),r*sin(i*PI/3)]),{up:[0,0,1],scale:size})
  return f.add(mat,smoothShade(m,60),'weld')
}

// ---- Steel ----
// `rim` is how much bare edge shows round the paint. `paint` is a finish of the mech: light, armor or mid.
export function plank(f,paint,outline,{t=.16,rim=.032,edge=CUT}={}){
  const p=ccw(outline)
  if(far(f))return f.plate(paint,'z',p,-t,0,0)
  f.plate(edge,'z',p,-t,-.01,f.lite?.012:.014)
  f.plate(paint,'z',insetPoly(p,rim),-.04,0,.005)
  return f
}
// A lifting eye that stands on the face at [x,y,z]. Its ring lies in the plane of y and z before `turn`.
export function lug(f,[x,y,z=0],turn=0,k=1){
  if(far(f))return f
  const g=f.at([x,y,z],[0,0,turn],[k,k,k])
  g.hull(CUT,'z',[[-.02,0,0,.055,.34,.01],[.05,0,0,.055,.3,.01],[.09,0,0,.055,.17,.01]],f.lite?0:.008)
  g.hoop(CUT,[0,0,.135],'x',.105,.05,.055,.01,f.lite?10:20)
  if(!f.lite)for(const s of [-1,1])bead(g,[[s*.034,-.17],[s*.034,.17]],.014)
  return f
}

// ---- Cage ----
// What a blow at [x,y] with radius r did to a point: pushed in by d, and away from the middle.
const pushed=(dents,x,y,z)=>{
  for(const [u,v,r,d] of dents){
    const q=1-((x-u)**2+(y-v)**2)/r**2
    if(q>0){z-=d*q;y+=(y>=v?1:-1)*d*.35*q}
  }
  return [x,y,z]
}
// The corners of one slat between a and b, with more of them where it is bent.
function bent([a,b],y,dents){
  const xs=[a,b]
  for(const [u,v,r] of dents)if(abs(y-v)<r){const w=Math.sqrt(r*r-(y-v)**2);xs.push(...[u-w,u-w*.35,u+w*.35,u+w].filter(x=>x>a+.05&&x<b-.05))}
  return xs.sort((p,q)=>p-q).filter((x,i,all)=>!i||x-all[i-1]>.03).map(x=>pushed(dents,x,y,0))
}
// A flat panel of slats in a frame. dents: [[x,y,radius,depth]], torn: [[x,y,half width]] a slat that a hit has
// opened, patches: [[x,y,width,height,turn,finish]] sheet welded over a hole, uprights: [x] flat bars behind the slats.
export function slats(f,outline,{pitch=.18,h=.05,w=.11,frame=.055,dents=[],torn=[],patches=[],uprights=[],mat=IRON}={}){
  const p=ccw(outline),[lo,hi]=bounds(p,1),n=max(1,round((hi-lo)/pitch)-1),step=(hi-lo)/(n+1)
  f.border(mat,p,-w,0,frame,f.lite?0:.008)
  for(let i=1;i<=(far(f)?0:n);i++){
    const y=lo+i*step,x=across(p,y)
    if(!x||x[1]-x[0]<.12)continue
    const inner=[x[0]+frame*.5,x[1]-frame*.5],hole=torn.find(t=>abs(t[1]-y)<step/2)
    const runs=hole?[[inner[0],hole[0]-hole[2]],[hole[0]+hole[2],inner[1]]]:[inner]
    runs.forEach((run,k)=>{
      if(run[1]-run[0]<.08)return
      const path=bent(run,y,dents)
      // The torn ends stand out where the jet went through.
      if(hole){const at=k?0:path.length-1,[a,b,c]=path[at],s=k?1:-1;path.splice(k?1:at,0,[a+s*.14,b,c]);path[k?0:path.length-1]=[a,b+.05*s,c+.13]}
      bar(f,mat,path.map(([x,y,z])=>[x,y,z-w/2]),{w,h})
    })
  }
  for(const x of far(f)?[]:uprights){
    const y=across(p,x,1)
    if(!y)continue
    const zs=[y[0]+frame*.5,...dents.flatMap(([u,v,r])=>abs(x-u)<r?[v-r*.6,v,v+r*.6]:[]),y[1]-frame*.5].sort((a,b)=>a-b).filter((v,i,all)=>v>=y[0]&&v<=y[1]&&(!i||v-all[i-1]>.05))
    bar(f,mat,zs.map(y=>{const [,,z]=pushed(dents,x,y,0);return [x,y,z-w-.012]}),{w:.05,h:.09,up:[1,0,0]})
  }
  for(const patch of patches)patched(f,...patch)
  return f
}
// A piece of sheet welded over slats at [x,y], in primer or in any finish.
export function patched(f,x,y,w,h,turn=0,mat='kit/primer'){
  if(far(f))return f
  const g=f.at([x,y,.012],[0,0,turn]),p=[[-w/2,-h/2],[w/2-.06,-h/2],[w/2,-h/2+.07],[w/2,h/2],[-w/2+.05,h/2],[-w/2,h/2-.04]]
  g.plate(mat,'z',p,-.03,.012,.004)
  if(!f.lite){bead(g,[[-w/2,-h/2+.03],[-w/2,h/2-.05]],.016);bead(g,[[-w/2+.06,h/2],[w/2-.03,h/2]],.016);bead(g,[[w/2,-h/2+.1],[w/2,h/2-.03]],.016)}
  return f
}
// Slats that go round a limb. `heights` lists the y of each slat, and path(y) the corners [x,z] of its middle line.
// uprights: numbers of the corners that a flat bar joins from top to bottom. The first and the last slat are heavier.
export function wrap(f,heights,path,{w=.1,h=.05,dents=[],uprights=[],mat=IRON}={}){
  const last=heights.length-1,rows=heights.map(y=>path(y).map(([x,z])=>[x,y,z]))
  rows.forEach((row,i)=>{
    const end=i===0||i===last
    if(far(f)&&!end)return
    bar(f,mat,row.map(p=>shoved(dents,p)),{w:end?w*1.25:w,h:end?h*1.5:h})
  })
  for(const k of far(f)?[]:uprights){
    const line=rows.map(row=>shoved(dents,row[k])),mid=rows[last>>1],c=mid.reduce((s,p)=>[s[0]+p[0]/mid.length,s[1]+p[2]/mid.length],[0,0])
    const out=V([rows[last>>1][k][0]-c[0],0,rows[last>>1][k][2]-c[1]]).normalize(),flat=out.clone().cross(V([0,1,0])).normalize().toArray()
    const thin=line.filter((_,i)=>i===0||i===last||i%2===0||dents.length)
    bar(f,mat,thin.map(p=>V(p).addScaledVector(out,-w/2-.015).toArray()),{w:.05,h:.1,up:flat})
  }
  return f
}
// dents of a wrapped cage: [[x,y,z,radius,[dx,dy,dz]]]
const shoved=(dents,p)=>{
  let out=p
  for(const [x,y,z,r,d] of dents){const q=1-((p[0]-x)**2+(p[1]-y)**2+(p[2]-z)**2)/r**2;if(q>0)out=out.map((n,i)=>n+d[i]*q)}
  return out
}

// ---- Cooling skin ----
// Upright fins on a tray, clipped to the outline, with a header pipe across them at both ends. `h` is the height of the
// fins, `pipes` where the headers run, as shares of the height. The panel is h + .05 thick.
export function finned(f,outline,{pitch=.115,h=.1,t=.028,pipes=[.12,.88],r=.045,mat=ALLOY}={}){
  const p=ccw(outline),[lo,hi]=bounds(p,0),[bot,top]=bounds(p,1)
  f.plate(TRAY,'z',p,-h-.05,-h,f.lite?0:.01)
  if(far(f))return f.plate(mat,'z',insetPoly(p,.05),-h-.01,0,0)
  const n=max(2,round((hi-lo-.08)/pitch)),step=(hi-lo-.08)/n
  for(let i=0;i<=n;i++){
    const x=lo+.04+i*step,y=across(p,x,1)
    if(!y||y[1]-y[0]<.16)continue
    const [a,b]=[y[0]+.035,y[1]-.035],c=min(.05,(b-a)*.2)
    f.at([x,0,0]).plate(mat,'x',[[-h-.01,a],[-.03,a],[0,a+c],[0,b-c],[-.03,b],[-h-.01,b]],-t/2,t/2,f.lite?0:.004)
  }
  for(const k of pipes){
    const y=bot+(top-bot)*k,x=across(p,y)
    if(!x)continue
    f.link(COPPER,[x[0]+.02,y,-h*.42],[x[1]-.02,y,-h*.42],r,.008,f.lite?8:18)
    if(!f.lite)for(const e of [x[0]+.05,x[1]-.05])f.disk('kit/cut/mid',[e,y,-h*.42],'x',r*1.45,.06,.01,6)
  }
  return f
}
// Hard copper pipe with a union at both ends.
export function pipe(f,points,r=.045,mat=COPPER){
  f.hose(mat,points,r)
  if(!f.lite)for(const [a,b] of [[points[0],points[1]],[points.at(-1),points.at(-2)]])f.link('kit/cut/mid',a,mix(a,b,min(.9,.09/hypot(...a.map((n,i)=>n-b[i])))),r*1.5,.01,6)
  return f
}
export function hose(f,points,r=.05){
  f.hose('rubber',points,r)
  for(const [a,b] of far(f)?[]:[[points[0],points[1]],[points.at(-1),points.at(-2)]])f.link(COPPER,a,mix(a,b,min(.9,.12/hypot(...a.map((n,i)=>n-b[i])))),r*1.3,.01,f.lite?6:16)
  return f
}
// Half an outline and its mirror image across x = 0, a scaled copy, and a rectangle with cut corners.
export {mirrorX, fit} from '../../mech/plating.js'
export {O, PI, mix, shape} from '../../mech/forge.js'
