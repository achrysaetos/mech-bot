// +Y is vertical, +Z is the nose. All dimensions are in metres.
// Each Forge owns one datum: transforms are baked once, before the mesh audits.
import { Vector3, Euler, Matrix4, Quaternion, CatmullRomCurve3 } from 'three'
import { ccw, insetPoly, chamferRect, beveledPrismMesh, prism, annularPrism, loft, revolve, tubeAlong, smoothShade, recalcNormals } from '../../geometry-quality-kit/procedural-mesh.js'

export const PI = Math.PI, V=p=>new Vector3(...p), Z=[0,0,1], O=[0,0,0]
export const mix=(a,b,f)=>a.map((n,i)=>n+(b[i]-n)*f)
export const shape=(w,h,c=.16*Math.min(w,h))=>chamferRect(w,h,Math.min(c,w*.48,h*.48))
const basis=(a,u,v,t)=>a==='x'?[t,v,u]:a==='y'?[u,t,v]:[u,v,t]
const orient=(m,a)=>{
  if(a!=='z') {m.verts=m.verts.map(([u,v,t])=>basis(a,u,v,t)); m.faces.forEach(f=>f.reverse())}
  return m
}
const radial=(r,n)=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*PI/n),r*Math.sin(i*2*PI/n)])
const detail=r=>r<.035?10:r<.08?16:r<.16?24:36
// Bolts are drawn at about half the size that is asked for, or a 13 m machine looks like a toy.
const FASTENER=.55,FASTENERS=['seat','fastener']
// What the lighter versions leave out. `speck` is the size in metres below which a piece is dropped,
// `corner` the length of a cut corner that becomes a sharp one, `bevel` the narrowest edge facet that is
// kept, and `round` the number of sides by radius. Bevels are what catches the light, so the fight
// version keeps them. The crowd version, for more than four mechs, has none.
const LEVELS={
  fight:{speck:.09,corner:.03,bevel:.007,bolt:.024,ring:.2,round:r=>r<.05?6:r<.1?8:r<.2?10:r<.4?14:r<.7?20:26},
  crowd:{speck:.2,corner:.075,bevel:Infinity,bolt:.07,ring:Infinity,round:r=>r<.09?5:r<.2?6:r<.36?8:r<.7?11:14}
}
// Edge facets up to this wide, in metres, are shaded as a rounded edge between two flat faces.
const EDGE=.075
const faceted=(m,angle)=>{smoothShade(m,angle);m.shading.edge=EDGE;return m}
function square(poly,tol){
  // Replace short chamfers by the corner they cut off.
  let p=ccw(poly)
  for(let i=0;i<p.length&&p.length>4;i++){
    const n=p.length,[a,b,c,d]=[-1,0,1,2].map(k=>p[(i+k+n)%n])
    if(Math.hypot(c[0]-b[0],c[1]-b[1])>tol)continue
    const u=[b[0]-a[0],b[1]-a[1]],v=[d[0]-c[0],d[1]-c[1]],den=u[0]*v[1]-u[1]*v[0]
    if(Math.abs(den)<1e-6)continue
    const t=((c[0]-b[0])*v[1]-(c[1]-b[1])*v[0])/den,corner=[b[0]+u[0]*t,b[1]+u[1]*t]
    if(Math.hypot(corner[0]-b[0],corner[1]-b[1])>tol*1.5)continue
    p=p.map((q,k)=>k===i?corner:q).filter((_,k)=>k!==(i+1)%n)
  }
  return p
}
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
// Seven bars with cut ends and gaps between them, like a stencil. Drawn 0.6 wide and 1 tall.
const SEGMENTS=Object.fromEntries(Object.entries({
  a:[[-.27,.5],[.27,.5],[.14,.36],[-.14,.36]],b:[[.3,.47],[.3,.03],[.24,.03],[.16,.1],[.16,.33]],
  c:[[.3,-.03],[.3,-.47],[.16,-.33],[.16,-.1],[.24,-.03]],d:[[-.27,-.5],[.27,-.5],[.14,-.36],[-.14,-.36]],
  e:[[-.3,-.03],[-.3,-.47],[-.16,-.33],[-.16,-.1],[-.24,-.03]],f:[[-.3,.47],[-.3,.03],[-.24,.03],[-.16,.1],[-.16,.33]],
  g:[[-.2,0],[-.13,.07],[.13,.07],[.2,0],[.13,-.07],[-.13,-.07]]
}).map(([k,p])=>[k,ccw(p)]))
const GLYPHS={0:'abcdef',1:'bc',2:'abged',3:'abgcd',4:'fgbc',5:'afgcd',6:'afgedc',7:'abc',8:'abcdefg',9:'abcdfg',
  A:'abcefg',B:'cdefg',C:'afed',D:'bcdeg',E:'afged',F:'afge',H:'fegbc',L:'fed',P:'abfge',U:'fedcb','-':'g'}

export class Forge{
  // matrix takes local points to the pose the part was drawn in, and fit takes that pose to the
  // proportions of this mech.
  constructor(kit){Object.assign(this,{kit,unit:null,matrix:new Matrix4(),fit:null,layer:'armour',shown:null,paint:null})}
  with(changes){return Object.assign(new Forge(this.kit),this,changes)}
  get world(){return this.fit?this.fit.matrix.clone().multiply(this.matrix):this.matrix}
  get grow(){return this.world.getMaxScaleOnAxis()}
  get parts(){return this.kit.parts}
  // True while a lighter version is built: 'fight' or 'crowd'. Skip what nobody can see from 10 m.
  get lite(){return !!this.kit.lite}
  get crowd(){return this.kit.lite==='crowd'}
  get level(){return LEVELS[this.kit.lite===true?'fight':this.kit.lite]}
  // Open a part of the blueprint. Its frame, and so its place on the skeleton, comes from there.
  part(name){
    const part=this.kit.mech.parts[name]
    if(!part)throw Error(this.kit.mech.id+' has no part '+name)
    return this.with({unit:name,matrix:part.base.clone(),fit:part.fit})
  }
  // Rest position of a joint, in the coordinates of this frame. Rounded to a nanometre so
  // that undoing the frame returns the number the blueprint was written with.
  joint(name){
    const joint=this.kit.mech.joints[name]
    if(!joint)throw Error(this.kit.mech.id+' has no joint '+name)
    return V(joint.at).applyMatrix4(this.world.clone().invert()).toArray().map(n=>Math.round(n*1e9)/1e9)
  }
  at(p=O,r=O,s=[1,1,1]){
    const q=r.isQuaternion?r:new Quaternion().setFromEuler(new Euler(...r))
    return this.with({matrix:this.matrix.clone().multiply(new Matrix4().compose(V(p),q,V(s)))})
  }
  // What this draws belongs to the inner body that all bipeds share, under the armour.
  get bone(){return this.with({layer:'bone'})}
  // Keep one layer of what is drawn: 'bone' or 'armour'.
  only(layer){return this.with({shown:layer})}
  // Checked before a shape is worked out, which halves the time a build takes.
  get hidden(){return this.shown&&this.shown!==this.layer}
  // A longer limb stretches its plates. Round things only move with it: this frame has p in the
  // same place, without the stretch around it.
  round(p){
    if(!this.fit?.turn)return this
    const drawn=V(p).applyMatrix4(this.matrix),at=drawn.clone().applyMatrix4(this.fit.matrix)
    const matrix=new Matrix4().makeTranslation(at).multiply(this.fit.turn).multiply(new Matrix4().makeTranslation(drawn.negate()))
    return this.with({fit:{matrix,turn:null}})
  }
  // Where a point of the frame f is in this frame.
  from(f,p){return f===this?p:V(p).applyMatrix4(f.world).applyMatrix4(this.world.clone().invert()).toArray()}
  flip(sign){return this.at(O,O,[sign,1,1])}
  // Transform the local Z-axis into the outward normal, keeping Y upright where possible.
  face(p,a='z',sign=1){
    const rot=a==='x'?[0,sign*PI/2,0]:a==='y'?[-sign*PI/2,0,0]:[0,sign===1?0:PI,0]
    return this.at(p,rot)
  }
  add(mat,m,tag){
    if(!this.unit)throw Error('Open a part before adding geometry')
    const {finishes}=this.kit.mech
    // Gear that keeps its own paint on any mech has its finishes under names of its own.
    if(this.paint)mat=this.paint(mat)
    if(!finishes[mat])throw Error(this.unit+' uses unknown finish '+mat)
    if(this.hidden)return this
    if(this.lite&&!finishes[mat][4]&&!FASTENERS.includes(tag)){
      const grow=this.grow
      let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
      for(const v of m.verts)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i])}
      if(Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])*grow<this.level.speck)return this
    }
    m.frame='y-up'
    const pt=new Vector3(),world=this.world
    m.verts=m.verts.map(v=>pt.fromArray(v).applyMatrix4(world).toArray())
    if(world.determinant()<0)m.faces.forEach(f=>f.reverse())
    this.parts.push({mat,m,tag,unit:this.unit,layer:this.layer,name:this.unit+'_'+(tag||mat)+'_'+this.parts.length})
    return this
  }
  // Profiles in z: x/y, in y: x/z, in x: z/y. Stations can shift and change section.
  hull(mat,a,stations,bevel=.02,angle=25,tag='shell'){
    if(this.hidden)return this
    if(this.lite&&bevel*this.grow<this.level.bevel)bevel=0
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
    return this.add(mat,faceted(m,angle),tag)
  }
  plate(mat,a,poly,lo,hi,b=.012,tag='plate'){
    if(this.hidden)return this
    if(this.lite){
      poly=square(poly,this.level.corner/this.grow)
      if(b*this.grow<this.level.bevel)return this.add(mat,orient(faceted(prism(poly,lo,hi),26),a),tag)
    }
    const m=beveledPrismMesh(ccw(poly),lo,hi,Math.min(b,(hi-lo)*.4),1)
    return this.add(mat,orient(faceted(m,26),a),tag)
  }
  // Cuts that meet on a thin pad leave no edge for the bevel, so they stop short of that.
  pad(mat,p,w,h,t,c=.16*Math.min(w,h),b=.012,a='z'){
    return this.at(p).plate(mat,a,shape(w,h,Math.min(c,Math.min(w,h)/2-.42*b)),-t/2,t/2,b)
  }
  border(mat,poly,z0,z1,width,b=.006,a='z'){
    if(this.hidden)return this
    const o=this.lite?square(poly,1.6*this.level.corner/this.grow):ccw(poly), i=insetPoly(o,width)
    if(this.lite&&b*this.grow<1.4*this.level.bevel)b=0
    return this.add(mat,orient(faceted(annularPrism(o,i,z0,z1,Math.min(b,width*.36),1),26),a),'rim')
  }
  // Nested removable armour panel, with a visible gasket and a machined reveal.
  panel(mat,poly,z0,z1,w=.027,depth=.03,b=.012,a='z'){
    const o=ccw(poly), i=insetPoly(o,w)
    if(this.lite&&(this.level.bevel>1||Math.max(...o.flat().map(Math.abs))*this.grow<.12))return this.plate(mat,a,o,z0,z1,0,'lid')
    this.plate('gap',a,o,z0,z1-depth,b*.72,'gasket')
    return this.plate(mat,a,i,z1-depth-.009,z1,b,'lid')
  }
  turn(mat,p,a,profile,n,tag='hub'){
    if(this.hidden)return this
    const f=this.round(p),r=Math.max(...profile.map(e=>e[0]))
    const segs=this.lite?Math.min(n||99,f.level.round(r*f.grow)):n||detail(r)
    const m=revolve(profile,segs,{axis:a,smooth:segs<12?20:32});m.shading.edge=EDGE
    return f.at(p).add(mat,m,tag)
  }
  disk(mat,p,a,r,l,b=.009,n,tag){
    const f=Math.min(r*.24,l*.35,b), t=l/2
    if(this.lite&&r*this.grow<.6*this.level.ring)return this.turn(mat,p,a,[[r,-t],[r,t]],n,tag)
    return this.turn(mat,p,a,[[r-f,-t],[r,-t+f],[r,t-f],[r-f,t]],n,tag)
  }
  hoop(mat,p,a,r,inner,l,b=.007,n=detail(r)){
    if(this.hidden)return this
    const f=this.round(p)
    if(this.lite){n=Math.min(n,this.level.round(r*f.grow));if(r*f.grow<this.level.ring)b=0}
    return f.at(p).add(mat,orient(faceted(annularPrism(radial(r,n),radial(inner,n),-l/2,l/2,Math.min((r-inner)*.3,l*.3,b),1),n<12?22:33),a),'race')
  }
  link(mat,p,q,r,b=.008,n){
    const f=this.round(p)
    q=f.from(this,q)
    const v=V(q).sub(V(p)),len=v.length(),rot=new Quaternion().setFromUnitVectors(V(Z),v.normalize())
    return f.at(mix(p,q,.5),rot).disk(mat,O,'z',r,len,b,n,'shaft')
  }
  hose(mat,pts,r=.035){
    if(this.hidden)return this
    const f=this.round(pts[0]),path=new CatmullRomCurve3(pts.map(p=>V(f.from(this,p)))).getPoints(this.lite?pts.length+2:Math.max(12,4*pts.length)).map(v=>v.toArray())
    const m=tubeAlong(path,radial(r,this.lite?4:10),{up:[0,1,0]})
    return f.add(mat,smoothShade(m,50),'line')
  }
  ram(p,q,r=.1){
    const g=this.round(p),end=g.from(this,q),s=f=>mix(p,end,f)
    g.link('chrome',s(.08),s(.917),r*.68)
    if(this.lite){g.link('bronze',s(0),s(.5),r*1.15);g.link('frame',s(.88),s(1),r*1.15);return}
    for(const [a,b,k,m] of [[.025,.48,1.13,'bronze'],[0,.135,1.31,'frame'],[.32,.362,1.16,'dark'],[.42,.51,1.21,'nickel'],[.51,.55,.9,'gap'],[.82,.96,.96,'bronze'],[.915,1,1.18,'frame']])g.link(m,s(a),s(b),r*k)
  }
  // The two halves of a ram that extends. Build the barrel on a joint at p that looks at q, and the
  // rod on a joint at q that looks at p. The rod slides inside the barrel.
  barrel(p,q,r=.1){
    const s=f=>mix(p,q,f)
    for(const [a,b,k,m] of [[0,.13,1.31,'frame'],[.02,.55,1.13,'bronze'],[.32,.362,1.16,'dark'],[.5,.58,1.24,'nickel']])this.link(m,s(a),s(b),r*k)
  }
  rod(p,q,r=.1){
    const s=f=>mix(p,q,f)
    this.link('chrome',s(.2),s(.94),r*.68)
    this.link('frame',s(.9),s(1),r*1.18)
  }
  bolt(x,y,z,r=.026,mat='nickel'){
    const f=this.round([x,y,z])
    if(this.lite&&r*f.grow<this.level.bolt)return
    // The seat still reaches as deep as the full size would, so it meets plates that lie a little lower.
    const deep=r*.195;r*=FASTENER
    if(!this.lite)f.disk('gap',[x,y,z+(r*.195-deep)/2],'z',r*1.34,r*.195+deep,r*.12,this.lite?8:12,'seat')
    f.disk(mat,[x,y,z+r*.22],'z',r,r*.47,r*.09,6,'fastener')
    if(r>.033)f.disk('dark',[x,y,z+r*.455],'z',r*.49,r*.13,r*.022,6,'socket')
  }
  hub(p,r,mat='mid',count=6){
    const f=this.round(p).at(p,O,[r,r,r])
    if(this.lite){
      f.disk(mat,[0,0,-.075],'z',.98,.44,undefined,20)
      f.turn('bronze',[0,0,.1],'z',[[.66,-.02],[.66,.06]],16)
      f.turn('frame',[0,0,.14],'z',[[.52,-.02],[.52,.08]],12)
      return
    }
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
    if(this.lite)rows=Math.min(rows,Math.max(2,Math.round(h*this.grow/.17)))
    f.plate('gap','z',insetPoly(poly,gap*.36),-depth,.002,.004,'duct')
    if(!this.crowd)f.border(mat,poly,-.024,depth*.72,gap,.006)
    const pitch=(h-gap*2.8)/rows
    for(let i=0;i<rows;i++)f.at([0,(i-(rows-1)/2)*pitch,depth*.29],[-.34,0,0]).pad('frame',O,w-2.45*gap,pitch*.56,depth*.62,pitch*.13,.004)
  }
  lens(p,r,mat='signal'){
    const g=this.round(p).at(p,O,[r,r,r])
    if(this.lite){g.disk('nickel',[0,0,-.12],'z',1.08,.5);g.disk(mat,[0,0,.12],'z',.66,.2);g.disk('hot',[0,0,.2],'z',.32,.07);return}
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
  // Stencilled digits, about h tall and centred on x, y. '07' is Kestrel's own drawing.
  code(x,y,z,h=.22,mat='ivory',text='07'){
    // Half a digit is worse than none, so the light versions leave small ones out.
    if(this.lite&&.44*h*this.grow<this.level.speck)return
    const f=this.at([x,y,z],O,[h,h,h])
    if(text==='07'){
      f.border(mat,shape(.63,1,.12).map(([x,y])=>[x-.384+y*.11,y]),-.008,.018,.142,.002)
      f.plate(mat,'z',[[.073,.5],[.742,.5],[.719,.362],[.221,-.5],[.012,-.5],[.492,.341],[.056,.341]],-.008,.018,.002,'seven')
      return
    }
    [...text].forEach((c,i)=>{
      const strokes=GLYPHS[c]
      if(!strokes)throw Error('code() can draw 0 to 9, A to F, H, L, P, U and -, not '+c)
      const at=(i-(text.length-1)/2)*.78
      for(const k of strokes)f.plate(mat,'z',SEGMENTS[k].map(([u,v])=>[u+at+v*.11,v]),-.008,.018,.002,'digit')
    })
  }
  // Photo-etched service marks. The break between the lines is sized against the panel.
  warning(p,k=1,mat='ivory'){
    if(this.lite)return
    const f=this.at(p,O,[k,k,k])
    f.border(mat,[[-.13,-.045],[-.019,-.045],[-.073,.049]],-.003,.005,.013,.0012)
    f.pad(mat,[-.073,-.008,.001],.008,.024,.007,.0015,.0008)
    for(const [x,y,w] of [[.084,.021,.143],[.064,.001,.103],[.131,.001,.018],[.072,-.02,.12],[.035,-.039,.045]])f.pad(mat,[x,y,.001],w,.011,.007,.002,.0008)
  }
  ticks(p,len,mat='ivory'){
    if(this.lite)return
    let [x,y,z]=p
    for(let j=0;j<3;j++)this.pad(mat,[x,y-j*.026,z+.0016],len*[1,.63,.81][j],.012,.005,.002,.0008)
  }
}
