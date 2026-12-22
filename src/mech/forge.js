// +Y is vertical, +Z is the nose. All dimensions are in metres.
// Each Forge owns one datum: transforms are baked once, before the mesh audits.
import { Vector3, Euler, Matrix4, Quaternion, CatmullRomCurve3 } from 'three'
import { ccw, polyArea, insetPoly, chamferRect, beveledPrismMesh, annularPrism, loft, revolve, tubeAlong, smoothShade, recalcNormals } from '../../geometry-quality-kit/procedural-mesh.js'

export const PI = Math.PI, D=PI/180, V=p=>new Vector3(...p), X=[1,0,0], Y=[0,1,0], Z=[0,0,1], O=[0,0,0]
export const mix=(a,b,f)=>a.map((n,i)=>n+(b[i]-n)*f)
export const shift=(a,b,s=1)=>a.map((n,i)=>n+b[i]*s)
export const shape=(w,h,c=.16*Math.min(w,h))=>chamferRect(w,h,Math.min(c,w*.48,h*.48))
const basis=(a,u,v,t)=>a==='x'?[t,v,u]:a==='y'?[u,t,v]:[u,v,t]
const orient=(m,a)=>{
  if(a!=='z') {m.verts=m.verts.map(([u,v,t])=>basis(a,u,v,t)); m.faces.forEach(f=>f.reverse())}
  return m
}
const radial=(r,n)=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*PI/n),r*Math.sin(i*2*PI/n)])
const detail=r=>r<.035?10:r<.08?16:r<.16?24:36
function ring(st,edge){
  let [t,x,y,w,h,c]=st
  const p=Array.isArray(c)?c:shape(w,h,c??Math.min(w,h)*.23)
  const a=ccw(p)
  // A secondary facet carries the thin specular line running down a folded edge.
  return a.flatMap((pt,i)=>{
    const ptAt=j=>{let b=a[(i+j+a.length)%a.length];return mix(pt,b,Math.min(.24,edge/Math.hypot(pt[0]-b[0],pt[1]-b[1])))}
    return (edge>0?[ptAt(-1),ptAt(1)]:[pt]).map(([u,v])=>[u+x,v+y,t])
  })
}
export class Forge{
  constructor(mech,parts=[],unit=null,matrix=new Matrix4()){Object.assign(this,{mech,parts,unit,matrix})}
  // Open a part of the blueprint. Its frame, and so its place on the skeleton, comes from there.
  part(name){
    const part=this.mech.parts[name]
    if(!part)throw Error(this.mech.id+' has no part '+name)
    return new Forge(this.mech,this.parts,name,part.frame.clone())
  }
  // Rest position of a joint, in the coordinates of this frame. Rounded to a nanometre so
  // that undoing the frame returns the number the blueprint was written with.
  joint(name){
    const joint=this.mech.joints[name]
    if(!joint)throw Error(this.mech.id+' has no joint '+name)
    return V(joint.at).applyMatrix4(this.matrix.clone().invert()).toArray().map(n=>Math.round(n*1e9)/1e9)
  }
  at(p=O,r=O,s=[1,1,1]){
    const q=r.isQuaternion?r:new Quaternion().setFromEuler(new Euler(...r))
    return new Forge(this.mech,this.parts,this.unit,this.matrix.clone().multiply(new Matrix4().compose(V(p),q,V(s))))
  }
  flip(sign){return this.at(O,O,[sign,1,1])}
  // Transform the local Z-axis into the outward normal, keeping Y upright where possible.
  face(p,a='z',sign=1){
    const rot=a==='x'?[0,sign*PI/2,0]:a==='y'?[-sign*PI/2,0,0]:[0,sign===1?0:PI,0]
    return this.at(p,rot)
  }
  add(mat,m,tag){
    if(!this.unit)throw Error('Open a part before adding geometry')
    m.frame='y-up'
    const pt=new Vector3()
    m.verts=m.verts.map(v=>pt.fromArray(v).applyMatrix4(this.matrix).toArray())
    if(this.matrix.determinant()<0)m.faces.forEach(f=>f.reverse())
    this.parts.push({mat,m,unit:this.unit,name:this.unit+'_'+(tag||mat)+'_'+this.parts.length})
    return this
  }
  // Profiles in z: x/y, in y: x/z, in x: z/y. Stations can shift and change section.
  hull(mat,a,stations,bevel=.02,angle=25,tag='shell'){
    const rings=stations.map(s=>ring(s,bevel*.72))
    if(rings.some(r=>r.length!==rings[0].length))throw Error('Mismatched section count in '+this.unit)
    if(bevel>0)for(let end of [0,1]){
      const i=end?rings.length-1:0, j=i+(end?-1:1), src=rings[i], dst=rings[j]
      const inset=insetPoly(src.map(([x,y])=>[x,y]),bevel)
      const cap=src.map((p,k)=>[...inset[k],p[2]])
      const f=Math.min(.23,bevel/Math.abs(src[0][2]-dst[0][2]))
      rings[i]=src.map((p,k)=>mix(p,dst[k],f))
      if(end)rings.push(cap);else rings.unshift(cap)
    }
    const m=loft(rings.map(row=>row.map(([u,v,t])=>basis(a,u,v,t))),{closeV:true})
    const n=rings[0].length,idx=Array.from({length:n},(_,i)=>i)
    m.faces.push([...idx].reverse(),idx.map(i=>i+m.verts.length-n))
    recalcNormals(m)
    return this.add(mat,smoothShade(m,angle),tag)
  }
  plate(mat,a,poly,lo,hi,b=.012,tag='plate'){
    const m=beveledPrismMesh(ccw(poly),lo,hi,Math.min(b,(hi-lo)*.4),1)
    return this.add(mat,orient(smoothShade(m,26),a),tag)
  }
  pad(mat,p,w,h,t,c,b=.012,a='z'){
    return this.at(p).plate(mat,a,shape(w,h,c),-t/2,t/2,b)
  }
  border(mat,poly,z0,z1,width,b=.006,a='z'){
    const o=ccw(poly), i=insetPoly(o,width)
    return this.add(mat,orient(smoothShade(annularPrism(o,i,z0,z1,Math.min(b,width*.36),1),26),a),'rim')
  }
  // Nested removable armour panel, with a visible gasket and a machined reveal.
  panel(mat,poly,z0,z1,w=.027,depth=.03,b=.012,a='z'){
    const o=ccw(poly), i=insetPoly(o,w)
    this.plate('gap',a,o,z0,z1-depth,b*.72,'gasket')
    return this.plate(mat,a,i,z1-depth-.009,z1,b,'lid')
  }
  turn(mat,p,a,profile,n,tag='hub'){
    const segs=n||detail(Math.max(...profile.map(e=>e[0])))
    return this.at(p).add(mat,revolve(profile,segs,{axis:a,smooth:segs<12?20:32}),tag)
  }
  disk(mat,p,a,r,l,b=.009,n,tag){
    const f=Math.min(r*.24,l*.35,b), t=l/2
    return this.turn(mat,p,a,[[r-f,-t],[r,-t+f],[r,t-f],[r-f,t]],n,tag)
  }
  hoop(mat,p,a,r,inner,l,b=.007,n=detail(r)){
    return this.at(p).add(mat,orient(smoothShade(annularPrism(radial(r,n),radial(inner,n),-l/2,l/2,Math.min((r-inner)*.3,l*.3,b),1),n<12?22:33),a),'race')
  }
  link(mat,p,q,r,b=.008,n){
    const v=V(q).sub(V(p)),len=v.length(),rot=new Quaternion().setFromUnitVectors(V(Z),v.normalize())
    return this.at(mix(p,q,.5),rot).disk(mat,O,'z',r,len,b,n,'shaft')
  }
  hose(mat,pts,r=.035){
    const path=new CatmullRomCurve3(pts.map(V)).getPoints(Math.max(12,4*pts.length)).map(v=>v.toArray())
    const m=tubeAlong(path,radial(r,10),{up:[0,1,0]})
    return this.add(mat,smoothShade(m,50),'line')
  }
  ram(p,q,r=.1){
    const s=f=>mix(p,q,f)
    this.link('chrome',s(.08),s(.917),r*.68)
    for(const [a,b,k,m] of [[.025,.48,1.13,'bronze'],[0,.135,1.31,'frame'],[.32,.362,1.16,'dark'],[.42,.51,1.21,'nickel'],[.51,.55,.9,'gap'],[.82,.96,.96,'bronze'],[.915,1,1.18,'frame']])this.link(m,s(a),s(b),r*k)
  }
  bolt(x,y,z,r=.026,mat='nickel'){
    this.disk('gap',[x,y,z],'z',r*1.34,r*.39,r*.12,12,'seat')
    this.disk(mat,[x,y,z+r*.22],'z',r,r*.47,r*.09,6,'fastener')
    if(r>.033)this.disk('dark',[x,y,z+r*.455],'z',r*.49,r*.13,r*.022,6,'socket')
  }
  hub(p,r,mat='mid',count=6){
    const f=this.at(p,O,[r,r,r])
    f.disk('dark',[0,0,-.12],'z',1,.35,.048,40)
    f.hoop(mat,[0,0,.048],'z',.955,.745,.195,.035,40)
    f.disk('gap',[0,0,.065],'z',.75,.095,.014,40)
    f.hoop('bronze',[0,0,.12],'z',.676,.57,.073,.014,36)
    f.disk('frame',[0,0,.119],'z',.534,.146,.045,24)
    f.disk('nickel',[0,0,.197],'z',.297,.064,.02,12)
    f.disk('dark',[0,0,.235],'z',.151,.028,.009,6)
    for(let i=0;i<count;i++){let a=2*PI*i/count+PI/count;f.bolt(.854*Math.cos(a),.854*Math.sin(a),.145,.06,'chrome')}
  }
  grille(p,w,h,rows,mat='mid',depth=.085){
    const f=this.at(p), poly=shape(w,h,Math.min(w,h)*.145), gap=Math.min(w,h)*.085
    f.plate('gap','z',insetPoly(poly,gap*.36),-depth,.002,.004,'duct')
    f.border(mat,poly,-.024,depth*.72,gap,.006)
    const pitch=(h-gap*2.8)/rows
    for(let i=0;i<rows;i++)f.at([0,(i-(rows-1)/2)*pitch,depth*.29],[-.34,0,0]).pad('frame',O,w-2.45*gap,pitch*.56,depth*.62,pitch*.13,.004)
  }
  lens(p,r,mat='signal'){
    const g=this.at(p,O,[r,r,r])
    g.disk('gap',[0,0,-.17],'z',1.18,.46,.11,32)
    g.hoop('nickel',[0,0,.06],'z',1,.81,.17,.032,32)
    g.disk('glass',[0,0,.081],'z',.796,.14,.04,32)
    g.disk(mat,[0,0,.168],'z',.585,.094,.04,32)
    g.disk('hot',[0,0,.219],'z',.32,.028,.008,20)
  }
  // Paint inlays are thin solids so the markings also survive GLB interchange.
  slash(x,y,z,w,h,mat='ivory',n=1){
    for(let i=0;i<n;i++)this.at([x+i*w*1.65,y,z]).plate(mat,'z',[[-w*.5-h*.21,-h*.5],[w*.5-h*.21,-h*.5],[w*.5+h*.21,h*.5],[-w*.5+h*.21,h*.5]],-.002,.004,.0008,'inlay')
  }
  code(x,y,z,h=.22,mat='ivory'){
    const f=this.at([x,y,z],O,[h,h,h])
    f.border(mat,shape(.63,1,.12).map(([x,y])=>[x-.384+y*.11,y]),-.008,.018,.142,.002)
    f.plate(mat,'z',[[.073,.5],[.742,.5],[.719,.362],[.221,-.5],[.012,-.5],[.492,.341],[.056,.341]],-.008,.018,.002,'seven')
  }
  // Photo-etched service marks. The break between the lines is sized against the panel.
  warning(p,k=1,mat='ivory'){
    const f=this.at(p,O,[k,k,k])
    f.border(mat,[[-.13,-.045],[-.019,-.045],[-.073,.049]],-.003,.005,.013,.0012)
    f.pad(mat,[-.073,-.008,.001],.008,.024,.007,.0015,.0008)
    for(const [x,y,w] of [[.084,.021,.143],[.064,.001,.103],[.131,.001,.018],[.072,-.02,.12],[.035,-.039,.045]])f.pad(mat,[x,y,.001],w,.011,.007,.002,.0008)
  }
  ticks(p,len,mat='ivory'){
    let [x,y,z]=p
    for(let j=0;j<3;j++)this.pad(mat,[x,y-j*.026,z+.0016],len*[1,.63,.81][j],.012,.005,.002,.0008)
  }
}
