// Tools for drawing the loose things of the hangar, and what those are made of: paint that has gone from
// its edges, scanned steel and rubber, sawn wood and cloth. One material for all of it, with every stencil,
// paper and dial on one sheet, so that a whole corner of the hall is one draw call.
import {BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, Matrix3, Matrix4, MeshStandardMaterial, SRGBColorSpace, Vector3} from 'three'
import {Forge, O, PI} from '../mech/forge.js'
import {GLOW} from '../mech/palette.js'
import {ccw, circle, faceNormal, flatShade, loft, meshObj, prism, revolve, smoothShade, solidify, toTriangles, tubeAlong} from '../../geometry-quality-kit/procedural-mesh.js'
import {LAYER, scans, scansGLSL} from '../render/scans.js'
import {lit} from '../render/lit.js'
import {bar, finishes as hall} from './kit.js'

export const lcg=seed=>()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
const {STEEL,CAST,RUBBER,PAINT,HOSE,TREAD,GRATE}=LAYER,WOOD=16,CLOTH=17

// Colour, metallic share, roughness, light and its strength as in kit.js, and then the surface.
const like=(name,layer)=>[...hall[name],...[0,0,0,0,0]].slice(0,5).concat(layer)
export const finishes={
  steel:[0x74797c,.85,.44,0,0,STEEL],dull:[0x4c5054,.75,.56,0,0,CAST],iron:[0x25282b,.55,.62,0,0,CAST],gap:like('gap',CAST),bright:[0xb4b8ba,.95,.24,0,0,STEEL],
  chrome:[0xc9cdd0,.82,.17,0,0,PAINT+32],brass:[0xb08a48,.95,.3,0,0,STEEL],copper:[0xb0683f,.95,.32,0,0,STEEL],tread:[0x6d7276,.8,.48,0,0,TREAD],grate:[0x50555a,.8,.5,0,0,GRATE],
  grey:[0x565d5a,0,.5,0,0,PAINT],pale:[0x8c8f86,0,.5,0,0,PAINT],dark:[0x2a2e31,0,.5,0,0,PAINT],ochre:[0x94651c,0,.46,0,0,PAINT],red:[0x5a2119,0,.42,0,0,PAINT],
  olive:[0x454a30,0,.6,0,0,PAINT],blue:[0x25404f,0,.45,0,0,PAINT],orange:[0x8a3d1a,0,.5,0,0,PAINT],white:[0xc9c7bb,0,.48,0,0,PAINT],black:[0x141517,0,.42,0,0,PAINT],
  ground:[0xa4a7a8,.6,.36,0,0,STEEL],cone:[0x9a3b14,0,.6,0,0,RUBBER],band:[0xb4b2a6,0,.55,0,0,RUBBER],
  rubber:[0x1b1b1b,0,.82,0,0,RUBBER],hose:[0x191a1b,0,.66,0,0,HOSE],wire:[0xb5651a,0,.6,0,0,RUBBER],lead:[0x7e2018,0,.6,0,0,RUBBER],
  wood:[0x8d7452,0,.84,0,0,WOOD],ply:[0x9a7d54,0,.74,0,0,WOOD],canvas:[0x4b4a37,0,.94,0,0,CLOTH],denim:[0x34414f,0,.95,0,0,CLOTH],rag:[0x5e2a22,0,.95,0,0,CLOTH],lining:[0x9c4a1a,0,.9,0,0,CLOTH],
  paper:[0xb9b5a6,0,.9,0,0,RUBBER+32],mug:[0xc6c2b4,0,.2,0,0,PAINT+32],coffee:[0x160b06,0,.1,0,0,PAINT+32],
  flood:[0xffffff,0,.3,0xffe3c2,8,PAINT+32],cool:[0xffffff,0,.3,0xdfeaff,8,PAINT+32],amber:[0xffb060,0,.3,0xff8418,6,PAINT+32],glass:[0x1c1410,0,.12,0xff7a14,.35,PAINT+32],
  red1:[0xff8a7a,0,.4,0xff2412,6,PAINT+32],green:[0xb8ffd0,0,.4,0x37ff7d,3.4,PAINT+32],screen:[0x9fc4d8,0,.3,0x5fa8c8,1.2,PAINT+32]
}
const names=Object.keys(finishes),looks=names.map(n=>{
  const [hex,metal,rough,glow,strength,layer]=finishes[n]
  return {tint:new Color(hex).toArray(),finish:[metal,rough,strength/GLOW,layer/255],glow:new Color(glow).toArray()}
})

// ---- casting ----
// Facets that a cut leaves along an edge. The paint goes there first.
function edges(m){
  let all=0,thin=0
  const cut=m.faces.map(f=>{
    const n=faceNormal(m.verts,f),area=Math.hypot(...n)/2
    let long=0
    for(let i=0;i<f.length;i++){const a=m.verts[f[i]],b=m.verts[f[(i+1)%f.length]];long=Math.max(long,Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]))}
    const w=area/(long||1),yes=w<.014&&long>2.2*w
    all+=area;if(yes)thin+=area
    return yes?1:0
  })
  return thin<all*.4?cut:cut.fill(0)
}
// Draw once: positions, normals, places on the sheet and finishes of everything that draw(f) adds.
function pack(draw){
  const parts=[],out={position:[],normal:[],uv:[],look:[],index:[]},at=new Vector3(),turn=new Matrix3()
  draw(new Forge({mech:{id:'props',finishes,parts:{body:{base:new Matrix4()}}},lite:false,parts}).part('body'))
  for(const {m,mat,stamp,matrix} of parts){
    const start=out.look.length
    if(stamp){
      turn.getNormalMatrix(matrix)
      for(let i=0;i<stamp.position.length;i+=3){
        at.fromArray(stamp.position,i).applyMatrix4(matrix);out.position.push(at.x,at.y,at.z)
        at.fromArray(stamp.normal,i).applyMatrix3(turn).normalize();out.normal.push(at.x,at.y,at.z)
      }
      for(const n of stamp.uv)out.uv.push(n)
      for(const n of stamp.look)out.look.push(n)
      for(const n of stamp.index)out.index.push(start+n)
      continue
    }
    m.faceMat=m.uvs?m.faces.map(()=>0):edges(m)   // prints and boards have none
    const {positions:p,normals:n,uvs,triMat}=toTriangles(m),slot=names.indexOf(mat)*2,seen=new Map()
    for(let k=0,v=0;k<p.length;k+=3,v++){
      const look=slot+triMat[v/3|0],u=m.uvs?uvs[v*2]:0,w=m.uvs?uvs[v*2+1]:0
      // Two numbers that stand for the place and the direction. Points that share them are one vertex.
      const here=(Math.round((p[k]+26)*5e3)*32768+Math.round((p[k+1]+1.5)*5e3))*1048576+Math.round((p[k+2]+60)*5e3),way=(Math.round(n[k]*90)+91)*4e4+(Math.round(n[k+1]*90)+91)*200+Math.round(n[k+2]*90)+look*1e7+u*3+w*7
      const list=seen.get(here);let id=-1
      if(list)for(let q=0;q<list.length;q+=2)if(list[q]===way){id=list[q+1];break}
      if(id<0){
        id=out.look.length;list?list.push(way,id):seen.set(here,[way,id]);out.look.push(look);out.uv.push(u,w)
        out.position.push(p[k],p[k+1],p[k+2]);out.normal.push(n[k],n[k+1],n[k+2])
      }
      out.index.push(id)
    }
  }
  return out
}
// A thing that stands in several places: worked out the first time, then copied.
export const once=draw=>{let kept;return (f,...at)=>{kept??=pack(draw);const g=at.length?f.at(...at):f;g.parts.push({stamp:kept,matrix:g.world.clone()})}}
export function cast(draw){
  const {position,normal,uv,look,index}=pack(draw),g=new BufferGeometry(),count=look.length
  const fill=(Type,size,scale,of)=>{
    const rows=looks.flatMap(l=>[of(l,0),of(l,1)]).map(row=>row.map(n=>Math.round(Math.min(1,n)*scale))),list=new Type(count*size)
    for(let i=0;i<count;i++)list.set(rows[look[i]],i*size)
    return new BufferAttribute(list,size,true)
  }
  g.setAttribute('position',new BufferAttribute(new Float32Array(position),3))
  g.setAttribute('normal',new BufferAttribute(Int8Array.from(normal,n=>Math.round(n*127)),3,true))
  g.setAttribute('uv',new BufferAttribute(Uint16Array.from(uv,n=>Math.round(n*65535)),2,true))
  g.setAttribute('color',fill(Uint16Array,3,65535,l=>l.tint))
  g.setAttribute('finish',fill(Uint8Array,4,255,l=>l.finish))
  g.setAttribute('glow',fill(Uint8Array,4,255,(l,edge)=>[...l.glow,edge]))
  g.setIndex(index)
  return g
}

// ---- shapes ----
// A box with all its edges cut by b. Small ones keep theirs, because nobody sees it.
export function block(f,mat,p,w,h,d,b=.006,turn=O){
  if(Math.max(w,h,d)<.131)return bar(f,mat,p,w,h,d,turn)
  const size=[w/2,h/2,d/2],c=Math.min(b,...size.map(n=>n*.8)),verts=[],faces=[],S=[-1,1],id=(a,x,y,z)=>((x+1)*2+(y+1)+(z+1)/2)*3+a
  for(const x of S)for(const y of S)for(const z of S)for(const a of [0,1,2])verts.push([x,y,z].map((s,i)=>s*(size[i]-(i===a?0:c))))
  for(const s of S){
    faces.push([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>id(0,s,u,v)),[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>id(1,u,s,v)),[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>id(2,u,v,s)))
    for(const t of S){
      faces.push([id(0,s,t,-1),id(0,s,t,1),id(1,s,t,1),id(1,s,t,-1)],[id(0,s,-1,t),id(0,s,1,t),id(2,s,1,t),id(2,s,-1,t)],[id(1,-1,s,t),id(1,1,s,t),id(2,1,s,t),id(2,-1,s,t)])
      for(const u of S)faces.push([0,1,2].map(a=>id(a,s,t,u)))
    }
  }
  for(const q of faces){const n=faceNormal(verts,q),v=verts[q[0]];if(n[0]*v[0]+n[1]*v[1]+n[2]*v[2]<0)q.reverse()}
  const m=meshObj(verts,faces);m.shading={mode:'smooth',angle:26,edge:c*2.2}
  return f.at(p,turn).add(mat,m,'block')
}
// Round the corners of a bent tube.
function fillet(pts,r,steps,close){
  const n=pts.length,out=[]
  pts.forEach((p,i)=>{
    if(!close&&(i===0||i===n-1)){out.push(p);return}
    const at=new Vector3(...p),a=new Vector3(...pts[(i+n-1)%n]).sub(at),b=new Vector3(...pts[(i+1)%n]).sub(at),k=Math.min(r,a.length()*.48,b.length()*.48)
    a.setLength(k).add(at);b.setLength(k).add(at)
    for(let j=0;j<=steps;j++){const t=j/steps,s=1-t;out.push([0,1,2].map(q=>s*s*a.getComponent(q)+2*s*t*p[q]+t*t*b.getComponent(q)))}
  })
  return out
}
export function tube(f,mat,pts,r,{n=6,round=0,steps=n>6?3:2,close=false}={}){
  return f.add(mat,smoothShade(tubeAlong(round?fillet(pts,round,steps,close):pts,circle(r,n),{up:[.03,1,.05],closePath:close,miter:!round}),62),'tube')
}
// A cable or hose that hangs and lies through these points. With `floor` it does not dip under y=0.
export const cable=(f,mat,pts,r,{n=6,k=5,close=false,floor=false}={})=>{
  const path=new CatmullRomCurve3(pts.map(p=>new Vector3(...p)),close).getPoints((pts.length-1)*k).map(({x,y,z})=>[x,floor?Math.max(y,r*.9):y,z])
  return tube(f,mat,close?path.slice(0,-1):path,r,{n,close})
}
// The points of a hose rolled up around y, for tube() or as the middle of a cable.
export const coil=([x,y,z],R,turns,rise,{from=0,grow=0,steps=11}={})=>Array.from({length:Math.round(turns*steps)+1},(_,i)=>{
  const t=i/steps,a=from+t*2*PI,r=R+grow*t+.012*Math.sin(t*9.7)
  return [x+Math.cos(a)*r,y+rise*t,z+Math.sin(a)*r]
})
// Sawn timber, its length along x.
let sawn=lcg(77)
export function board(f,p,w,h,d,turn=O,mat='wood'){
  const {x,y,w:W,h:H}=cells().wood,u0=sawn()*Math.max(0,1-w/1.8),v0=sawn(),X=w/2,Y=h/2,Z=d/2
  const verts=[],faces=[],uvs=[],side=(q,axis)=>{
    const o=verts.length;verts.push(...q);faces.push([o,o+1,o+2,o+3])
    uvs.push(q.map(c=>{const t=(v0+(axis==='y'?c[2]:c[1])/.9+1)%1;return [x+W*Math.min(.995,Math.max(.005,u0+(c[0]+X)/1.8)),y+H*Math.min(.99,Math.max(.01,Math.abs(t)))]}))
  }
  side([[-X,-Y,Z],[X,-Y,Z],[X,Y,Z],[-X,Y,Z]]);side([[X,-Y,-Z],[-X,-Y,-Z],[-X,Y,-Z],[X,Y,-Z]])
  side([[-X,Y,Z],[X,Y,Z],[X,Y,-Z],[-X,Y,-Z]],'y');side([[-X,-Y,-Z],[X,-Y,-Z],[X,-Y,Z],[-X,-Y,Z]],'y')
  side([[X,-Y,Z],[X,-Y,-Z],[X,Y,-Z],[X,Y,Z]],'y');side([[-X,-Y,-Z],[-X,-Y,Z],[-X,Y,Z],[-X,Y,-Z]],'y')
  const m=meshObj(verts,faces);m.uvs=uvs
  return f.at(p,turn).add(mat,flatShade(m),'board')
}
// Cloth, or anything thin and bent: at(u,v) gives the point for 0 to 1 both ways. Without a thickness it has one side.
export function sheet(f,mat,nu,nv,at,thick=.004){
  const m=loft(Array.from({length:nv+1},(_,j)=>Array.from({length:nu+1},(_,i)=>at(i/nu,j/nv))),{closeV:false})
  const s=smoothShade(thick?solidify(m,thick):m,70)
  if(finishes[mat][5]===WOOD){const {x,y,w,h}=cells().wood,k=nu+1,n=k*(nv+1);s.uvs=s.faces.map(q=>q.map(i=>[x+w*(.02+.3*(i%n%k)/nu),y+h*(.02+.4*(i%n/k|0)/nv)]))}
  return f.add(mat,s,'sheet')
}
// A print from the sheet, w wide, on a flat face that looks along +z. `mat` is the finish under it.
export function label(f,mat,name,p,w,turn=O,h=0){
  const c=cells()[name];h||=w*c.h/c.w
  const m=meshObj([[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]],[[0,1,2,3]])
  m.uvs=[[[c.x,c.y],[c.x+c.w,c.y],[c.x+c.w,c.y+c.h],[c.x,c.y+c.h]]]
  return f.at(p,turn).add(mat,flatShade(m),'label')
}
// A round print with radius r, for a dial.
export function face(f,mat,name,p,r,n=14){
  const c=cells()[name],ring=circle(r,n),m=meshObj(ring.map(([x,y])=>[x,y,0]),[ring.map((_,i)=>i)])
  m.uvs=[ring.map(([x,y])=>[c.x+c.w*(.5+x/r*.48),c.y+c.h*(.5+y/r*.48)])]
  return f.at(p).add(mat,flatShade(m),'label')
}
// The same around a drum or shell that stands along y. `a` turns it, 0 looks along +z. The two outer facets
// are narrow, so that the light on the rim is the light on what it lies on.
export function wrap(f,mat,name,[x,y,z],r,a,w,n=6){
  const c=cells()[name],h=w*c.h/c.w,verts=[],faces=[],uvs=[],along=i=>i===0?0:i===n?1:.03+.94*(i-1)/(n-2)
  const R=r/Math.cos(.47*w/r/(n-2))   // the middle of a facet must not sink into the round thing
  for(let i=0;i<=n;i++)for(const s of [-1,1]){const t=a+(along(i)-.5)*w/r;verts.push([x+Math.sin(t)*R,y+s*h/2,z+Math.cos(t)*R])}
  for(let i=0;i<n;i++){faces.push([i*2,i*2+2,i*2+3,i*2+1]);uvs.push([[along(i),0],[along(i+1),0],[along(i+1),1],[along(i),1]].map(([u,v])=>[c.x+c.w*u,c.y+c.h*v]))}
  const m=smoothShade(meshObj(verts,faces),60);m.uvs=uvs
  return f.add(mat,m,'label')
}
// Turned on a lathe: profile is a list of [radius, along the axis]. Open at the ends unless caps says '<', '>' or '<>'.
export function spin(f,mat,p,a,profile,n,caps=''){
  const m=revolve(profile,n,{axis:a,smooth:n<12?24:34,capStart:caps.includes('<'),capEnd:caps.includes('>')});m.shading.edge=.02
  return f.at(p).add(mat,m,'turned')
}
// A wheel around x with a solid tyre. `out` is the side that people see, -1 or 1.
export function wheel(f,p,r,w,rim='pale',n=14,out=1){
  const g=f.at(p,[0,out*PI/2,0])
  spin(g,'rubber',O,'z',[[r*.6,-w*.5],[r*.91,-w*.5],[r,-w*.32],[r,w*.32],[r*.91,w*.5],[r*.6,w*.5]],n)
  spin(g,rim,O,'z',[[r*.63,w*.44],[r*.61,w*.54],[r*.55,w*.54],[r*.48,w*.36],[r*.2,w*.4],[r*.14,w*.64]],10,'>')
  spin(g,'iron',O,'z',[[0,-w*.42],[r*.62,-w*.42]],8)
  if(n>15)for(let i=0;i<4;i++){const a=i*PI/2+.5;spin(g,'steel',[Math.cos(a)*r*.36,Math.sin(a)*r*.36,w*.36],'z',[[r*.06,0],[r*.05,r*.09]],5,'>')}
}
// A castor under p, turned by yaw.
export function castor(f,p,r=.06,yaw=0){
  const g=f.at(p,[0,yaw,0]),o=[0,-r*1.35,-r*.45]
  spin(g,'rubber',o,'x',[[r*.3,-r*.34],[r*.93,-r*.34],[r,0],[r*.93,r*.34],[r*.3,r*.34]],10)
  for(const s of [-1,1])g.add('steel',flatShade(side([[-r*.5,0],[r*.55,0],[r*.75,-r*1.2],[r*.35,-r*1.6]],s*r*.46,.005)),'fork')
  bar(g,'steel',[0,-.004,0],r*1.5,.008,r*1.5)
}
// A plate across x. The outline is given as [depth towards the back, height].
export function side(poly,x,t){const m=prism(ccw(poly),x-t/2,x+t/2);m.verts=m.verts.map(([u,v,k])=>[k,v,-u]);return m}

// ---- the sheet of prints ----
// Every cell is drawn in one ink on nothing, so that its edge never picks up another colour.
const TYPE='"Barlow Condensed","Arial Narrow",Arial,sans-serif',SIZE=2048
const text=(c,t,x,y,size,align='left',weight=800)=>{c.font=weight+' '+size+'px '+TYPE;c.textAlign=align;c.fillText(t,x,y)}
// A stencil has bridges that hold the middle of its letters.
function stencil(c,t,x,y,size,align='left'){
  c.font='900 '+size+'px '+TYPE;c.textAlign='left'
  let at=align==='center'?x-c.measureText(t).width/2:x
  for(const ch of t){
    const w=c.measureText(ch).width
    c.fillText(ch,at,y)
    if('ABDOPQR04689'.includes(ch)){c.save();c.globalCompositeOperation='destination-out';c.fillRect(at+w*.5-size*.028,y-size,size*.056,size*1.1);c.restore()}
    at+=w
  }
}
const lines=(c,rows)=>{for(const p of rows){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}}
const plate=(c,w,h,fill,ink)=>{c.fillStyle=fill;c.fillRect(0,0,w,h);c.fillStyle=c.strokeStyle=ink}
const rows=(c,x,y,w,n,step,rand,thick=2)=>{for(let i=0;i<n;i++)c.fillRect(x,y+i*step,w*(.45+.55*rand()),thick)}
// name: [width, height, ink, draw(c,w,h,rand)]
const PRINTS={
  shell:[512,256,'#c8b05a',(c,w,h)=>{stencil(c,'HE 360',256,92,104,'center');stencil(c,'712 KG  LOT 07-114',256,158,46,'center');stencil(c,'FUZE  M4 SET 0.05',256,212,40,'center')}],
  slug:[512,256,'#c3c1b6',(c,w,h)=>{stencil(c,'AP-T',256,100,120,'center');stencil(c,'698 KG  LOT 11-032',256,164,46,'center');stencil(c,'NO FILLER',256,214,40,'center')}],
  chalk:[512,256,'#cfcdc4',(c,w,h,rand)=>{
    c.lineWidth=9;c.lineCap='round';c.strokeStyle='rgba(207,205,196,.8)'
    const wob=p=>p.map(([x,y])=>[x+rand()*5-2.5,y+rand()*5-2.5])
    lines(c,[[[20,60],[24,190]],[[58,56],[62,186]],[[96,62],[98,192]],[[134,56],[138,188]],[[6,170],[156,74]],[[196,60],[198,190]],[[232,58],[238,186]],
      [[300,90],[330,62],[366,70],[376,110],[352,146],[312,150],[294,120],[300,90]],[[400,150],[402,62]],[[452,66],[404,112],[458,154]],[[300,205],[470,192]]].map(wob))
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<900;i++)c.fillRect(rand()*w,rand()*h,1+rand()*6,1+rand()*2)
  }],
  todo:[512,256,'#d2d0c6',(c,w,h,rand)=>{
    c.lineWidth=8;c.lineCap='round';c.strokeStyle='rgba(210,208,198,.82)'
    // NOT 05
    lines(c,[[[20,150],[22,60],[76,150],[78,58]],[[104,100],[126,62],[158,72],[166,112],[142,150],[112,140],[104,100]],[[184,64],[258,60]],[[220,62],[222,152]],
      [[310,104],[330,62],[362,70],[368,112],[346,152],[318,142],[310,104]],[[462,60],[402,64],[398,100],[440,98],[458,122],[436,152],[396,146]],[[14,200],[470,186]],[[20,214],[440,204]]])
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<900;i++)c.fillRect(rand()*w,rand()*h,1+rand()*6,1+rand()*2)
  }],
  hazard:[1024,64,'#0f1012',(c,w,h)=>{for(let x=-64;x<w;x+=128){c.beginPath();c.moveTo(x,h);c.lineTo(x+64,h);c.lineTo(x+128,0);c.lineTo(x+64,0);c.fill()}}],
  up:[256,256,'#c3c1b2',(c)=>{for(const x of [74,182]){c.beginPath();c.moveTo(x,14);c.lineTo(x+46,74);c.lineTo(x+17,74);c.lineTo(x+17,150);c.lineTo(x-17,150);c.lineTo(x-17,74);c.lineTo(x-46,74);c.fill()};c.fillRect(24,164,208,12);stencil(c,'THIS UP',128,236,62,'center')}],
  fuzes:[512,256,'#c3c1b2',(c)=>{stencil(c,'FUZES  M4',20,74,76);stencil(c,'24 PCS   86 KG',20,134,48);stencil(c,'KEEP DRY - NO HOOKS',20,186,44);stencil(c,'C7 / BAY 2',20,236,40)}],
  belts:[512,256,'#c3c1b2',(c)=>{stencil(c,'30 x 173 BELT',20,74,72);stencil(c,'110 RDS   94 KG',20,134,48);stencil(c,'LOT 22-608',20,186,44);stencil(c,'C7 / BAY 1',20,236,40)}],
  twelve:[256,256,'#b9b7ab',(c)=>stencil(c,'12',128,214,250,'center')],
  tug:[256,128,'#101113',(c)=>stencil(c,'T-07',128,104,116,'center')],
  oil:[256,256,'#b9b5a6',(c,w,h,rand)=>{plate(c,w,h,'#b9b5a6','#1b3c5a');c.fillRect(0,0,w,70);c.fillStyle='#b9b5a6';text(c,'HYDRAULIC',16,52,50);c.fillStyle='#17191b';text(c,'HLP 46',16,122,56);rows(c,16,140,150,5,13,rand,4);text(c,'208 L',16,238,40);c.strokeStyle='#a01c10';c.lineWidth=7;c.strokeRect(188,186,48,48)}],
  flame:[128,128,'#a3200f',(c)=>{
    c.save();c.translate(64,64);c.rotate(PI/4);c.fillRect(-44,-44,88,88);c.strokeStyle='#d8d4c8';c.lineWidth=3;c.strokeRect(-39,-39,78,78);c.restore()
    c.fillStyle='#d8d4c8';c.beginPath();c.moveTo(64,24);c.bezierCurveTo(90,50,86,60,80,78);c.bezierCurveTo(74,88,54,88,48,78);c.bezierCurveTo(42,64,58,56,64,24);c.fill();c.fillRect(44,92,40,5)}],
  volt:[128,128,'#c08a12',(c)=>{c.beginPath();c.moveTo(64,8);c.lineTo(122,112);c.lineTo(6,112);c.fill();c.fillStyle='#111';c.beginPath();c.moveTo(70,34);c.lineTo(48,74);c.lineTo(62,74);c.lineTo(54,102);c.lineTo(84,62);c.lineTo(68,62);c.lineTo(80,34);c.fill()}],
  dial:[128,128,'#d6d3c6',(c)=>{
    c.beginPath();c.arc(64,64,62,0,7);c.fill();c.lineWidth=7;c.strokeStyle='#a81f10';c.beginPath();c.arc(64,64,49,-.5,.75);c.stroke();c.strokeStyle='#14171a';c.lineWidth=3
    for(let i=0;i<=10;i++){const a=2.35+i*.471;c.beginPath();c.moveTo(64+Math.cos(a)*46,64+Math.sin(a)*46);c.lineTo(64+Math.cos(a)*(i%5?54:58),64+Math.sin(a)*(i%5?54:58));c.stroke()}
    c.fillStyle='#14171a';text(c,'bar',64,104,20,'center');c.lineWidth=5;c.beginPath();c.moveTo(72,76);c.lineTo(34,28);c.stroke();c.beginPath();c.arc(64,64,8,0,7);c.fill()}],
  plate:[256,128,'#a9aba8',(c,w,h,rand)=>{plate(c,w,h,'#a9aba8','#16191b');c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);text(c,'MAX 2000 KG',18,44,38);rows(c,18,58,150,4,15,rand,4);c.strokeRect(188,58,48,48);for(const [x,y] of [[12,12],[w-12,12],[12,h-12],[w-12,h-12]]){c.beginPath();c.arc(x,y,4,0,7);c.fill()}}],
  lift:[512,128,'#111214',(c)=>{stencil(c,'LIFT 3',14,96,108);stencil(c,'450 KG',330,60,52);stencil(c,'2 PERSONS',330,108,38)}],
  keys:[256,128,'#16181a',(c,w,h,rand)=>{plate(c,w,h,'#24282b','#b9b8ac');for(let i=0;i<4;i++){c.strokeStyle='#8d8f88';c.lineWidth=3;c.beginPath();c.arc(34+i*63,48,17,0,7);c.stroke();text(c,['RUN','STOP','AMP','HZ'][i],34+i*63,94,20,'center')}c.fillStyle='#a81f10';c.fillRect(8,108,240,8)}],
  note:[256,360,'#b9b5a6',(c,w,h,rand)=>{
    plate(c,w,h,'#c2beb0','#22262a');text(c,'CHECK  M-12',18,44,38);c.fillRect(18,54,220,3);c.lineWidth=3
    for(let i=0;i<9;i++){const y=78+i*26;c.strokeRect(18,y,15,15);c.fillRect(44,y+7,(90+rand()*100),4);if(i<6){c.strokeStyle='#1c3f8a';lines(c,[[[18,y+6],[26,y+14],[40,y-6]]]);c.strokeStyle='#22262a'}}
    c.strokeStyle='#1c3f8a';lines(c,[[[130,336],[148,318],[152,340],[170,316],[176,338],[210,322],[232,330]]])}],
  drawing:[512,360,'#1d3f63',(c,w,h,rand)=>{
    plate(c,w,h,'#27486a','#aec0cf');c.lineWidth=2;c.strokeRect(10,10,w-20,h-20);c.strokeRect(w-170,h-72,160,62);text(c,'ANKLE RAM',w-160,h-42,26);rows(c,w-160,h-34,120,2,10,rand,3)
    for(const [x,r] of [[80,42],[430,34]]){for(const k of [1,.6,.3]){c.beginPath();c.arc(x,130,r*k,0,7);c.stroke()}}
    c.strokeRect(80,100,210,60);c.strokeRect(290,114,140,32);c.strokeRect(120,92,16,76);c.strokeRect(276,92,18,76);lines(c,[[[24,130],[486,130]],[[80,60],[80,28]],[[430,60],[430,28]],[[80,36],[430,36]],[[120,190],[120,240],[290,240],[290,190]]])
    for(let i=0;i<20;i++)lines(c,[[[122+i*8,100],[122+i*8+6,160]]]);text(c,'1748',240,30,22);text(c,'360 h7',190,262,22)
    c.fillStyle='rgba(150,162,170,.25)';c.fillRect(170,0,3,h);c.fillRect(342,0,3,h)}],
  ring:[128,128,'#2b1a0e',(c,w,h,rand)=>{c.lineWidth=5;for(let i=0;i<26;i++){c.strokeStyle='rgba(43,26,14,'+(.25+rand()*.5)+')';c.beginPath();c.arc(64,64,50+rand()*3,i*.25,i*.25+.3);c.stroke()}}],
  fire:[256,384,'#8f1a10',(c,w,h)=>{plate(c,w,h,'#96200f','#d6d2c6');c.lineWidth=5;c.strokeRect(9,9,w-18,h-18);c.fillRect(96,120,64,150);c.fillRect(112,96,32,30);c.fillRect(100,84,70,14);c.lineWidth=9;lines(c,[[[112,92],[70,110],[62,180]]]);c.beginPath();c.moveTo(196,270);c.bezierCurveTo(240,220,200,190,206,140);c.bezierCurveTo(170,190,176,220,176,270);c.fill();text(c,'FIRE POINT',128,336,48,'center')}],
  oxygen:[256,64,'#c9c7bb',(c)=>stencil(c,'OXYGEN',128,52,58,'center')],
  fuel:[256,64,'#c9c7bb',(c)=>stencil(c,'ACETYLENE',128,52,56,'center')],
  shot:[128,128,'#cdc9bb',(c,w,h,rand)=>{   // a snapshot in a white frame: a hill, a lake, two people
    plate(c,w,h,'#cdc9bb','#345');c.fillStyle='#8fa3ad';c.fillRect(9,9,110,88);c.fillStyle='#4a5a46';c.beginPath();c.moveTo(9,66);c.lineTo(50,34);c.lineTo(84,58);c.lineTo(119,44);c.lineTo(119,97);c.lineTo(9,97);c.fill();c.fillStyle='#53707c';c.fillRect(9,74,110,23)
    for(const [x,k] of [[54,'#a0461e'],[70,'#20303f']]){c.fillStyle=k;c.fillRect(x-6,64,12,30);c.fillStyle='#b08a70';c.beginPath();c.arc(x,58,6,0,7);c.fill()}}],
  badge:[128,128,'#b58a1c',(c)=>{c.beginPath();c.arc(64,64,60,0,7);c.fill();c.fillStyle='#17191b';c.beginPath();c.arc(64,64,50,0,7);c.fill();c.fillStyle='#c9c4b2';text(c,'C7',64,84,64,'center',900);c.fillRect(30,94,68,5)}],
  grind:[512,256,'#c4c8ca',(c,w,h,rand)=>{   // the swirls of a disc, and a weld with its colours of heat along a crack
    c.lineCap='round'
    for(let i=0;i<420;i++){
      const x=90+rand()*330,y=60+rand()*130,r=34+rand()*34,a=rand()*6.3
      c.strokeStyle=(i%3?'rgba(226,230,232,':'rgba(40,42,44,')+(.05+rand()*.26)+')';c.lineWidth=.8+rand()*2;c.beginPath();c.ellipse(x,y,r,r*.8,.35,a,a+.5+rand()*.7);c.stroke()
    }
    const path=[[96,150],[150,118],[186,132],[238,96],[290,112],[352,82],[402,98]],at=t=>{const k=Math.min(path.length-1.001,t*(path.length-1)),i=k|0,f=k-i;return [0,1].map(q=>path[i][q]*(1-f)+path[i+1][q]*f)}
    for(const [r,ink] of [[34,'rgba(40,62,104,.05)'],[25,'rgba(110,60,120,.05)'],[18,'rgba(150,96,30,.08)']])for(let i=0;i<60;i++){const [x,y]=at(i/60);c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
    for(let i=0;i<62;i++){const [x,y]=at(i/62);c.fillStyle='#3b3c3d';c.beginPath();c.ellipse(x,y,7.5,9.5,.3,0,7);c.fill();c.strokeStyle='#d3d6d7';c.lineWidth=2.2;c.beginPath();c.ellipse(x,y,6,8,.3,-1.2,1.1);c.stroke()}
  }],
  scorch:[256,256,'#060505',(c,w,h,rand)=>{
    const g=c.createRadialGradient(128,128,0,128,128,122);for(const [s,a] of [[0,.95],[.2,.86],[.45,.45],[.75,.14],[1,0]])g.addColorStop(s,'rgba(6,5,5,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,w,h);for(let i=0;i<60;i++){const a=rand()*7,l=50+rand()*70;c.strokeStyle='rgba(6,5,5,'+rand()*.3+')';c.lineWidth=1+rand()*4;lines(c,[[[128+Math.cos(a)*24,128+Math.sin(a)*24],[128+Math.cos(a)*l,128+Math.sin(a)*l]]])}}],
  wood:[1024,512,'#808080',null]
}
let laid=null
// Where each print is on the sheet, in uv. They go in rows, the tallest first.
function cells(){
  if(laid)return laid
  laid={};let x=0,y=8,row=0
  for(const [name,[w,h]] of Object.entries(PRINTS).sort((a,b)=>b[1][1]-a[1][1])){
    if(x+w+8>SIZE){x=0;y+=row+8;row=0}
    laid[name]={px:x+8,py:y,x:(x+8)/SIZE,y:1-(y+h)/SIZE,w:w/SIZE,h:h/SIZE};x+=w+8;row=Math.max(row,h)
    if(y+h>SIZE)throw Error('The sheet of prints is full at '+name)
  }
  return laid
}
function prints(){
  const el=document.createElement('canvas');el.width=el.height=SIZE
  const c=el.getContext('2d',{willReadFrequently:true}),rand=lcg(909)
  for(const [name,[w,h,ink,draw]] of Object.entries(PRINTS)){
    const {px,py}=cells()[name],one=document.createElement('canvas');one.width=w;one.height=h
    const g=one.getContext('2d',{willReadFrequently:true})
    g.fillStyle=g.strokeStyle=ink
    if(draw)draw(g,w,h,rand)
    const image=g.getImageData(0,0,w,h),d=image.data,n=parseInt(ink.slice(1),16)
    if(!draw)timber(d,w,h,rand)
    else for(let i=0;i<d.length;i+=4)if(d[i+3]<8){d[i]=n>>16;d[i+1]=n>>8&255;d[i+2]=n&255}
    c.putImageData(image,px,py)
  }
  return el
}
// Grain that runs along x, darker in the late wood, with a few knots and saw marks across.
function timber(d,w,h,rand){
  const n=64,wave=Array.from({length:n},()=>rand()),smooth=t=>{const i=Math.floor(t),f=t-i,s=f*f*(3-2*f),a=wave[(i%n+n)%n],b=wave[((i+1)%n+n)%n];return a+(b-a)*s}
  const knots=Array.from({length:14},()=>[rand()*w,rand()*h,5+rand()*10])
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let bend=y+smooth(x*.0035+Math.floor(y/85)*7)*20+smooth(x*.012+y*.004)*5,dark=0
    for(const [kx,ky,r] of knots){const u=(x-kx)/2.6,v=y-ky,q=Math.hypot(u,v);if(q<r*4){bend+=(v<0?-1:1)*r*1.6*Math.exp(-q/r/1.1);dark+=.42*Math.max(0,1-q/r)}}
    const late=smooth(bend*.23)*.4+smooth(bend*.9+3)*.3+smooth(x*.004+y*.05)*.2,saw=.012*Math.sin(x*.42+Math.sin(y*.02)*3),fine=(rand()-.5)*.09
    const t=Math.max(.12,.64-.3*late-dark+saw+fine),i=(y*w+x)*4
    d[i]=255*t;d[i+1]=246*t;d[i+2]=(232-30*late)*t;d[i+3]=255
  }
}

// ---- the material ----
let made=null
export function matter(){
  if(made)return made
  const m=new MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1})
  m.onBeforeCompile=s=>{
    // A canvas is only there in a page, so the sheet waits for the first picture.
    const sheet=new CanvasTexture(prints());sheet.colorSpace=SRGBColorSpace;sheet.anisotropy=8
    Object.assign(s.uniforms,scans,{prints:{value:sheet}})
    s.vertexShader='attribute vec4 finish,glow;attribute float lit;varying vec4 coat;varying vec3 shine,spot,local,side;varying vec3 print;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      coat=finish;shine=glow.rgb*finish.z*8.*lit;side=normal;local=position;print=vec3(uv,glow.w);
      spot=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;`)
    s.fragmentShader=scansGLSL+'uniform sampler2D prints;varying vec4 coat;varying vec3 shine,spot,local,side,print;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float kind=floor(coat.w*255.+.5),clean=step(31.5,kind),edge=print.z;kind-=32.*clean;
      float wood=float(kind==16.),cloth=float(kind==17.),painted=float(kind==PAINT)*(1.-clean);
      float metres=kind==STEEL?1.6:kind==CAST?1.1:kind==TREAD?.9:kind==GRATE?.8:kind==HOSE?.4:cloth>.5?.22:kind==PAINT?1.2:1.;
      vec3 along=normalize(side+1e-5),bump,bent;
      vec4 skin=scanBox(cloth>.5?HOSE:wood>.5?PAINT:kind,local/metres,along,bump),wear=scanBox(WEAR,local/1.15+vec3(.31,.17,.53),along,bent);
      vec4 ink=texture2D(prints,print.xy);
      float up=smoothstep(.55,.95,along.y),wall=1.-smoothstep(.35,.8,abs(along.y)),blot=smoothstep(.3,.75,wear.b);
      float foot=1.-smoothstep(.02,.62,spot.y+(wear.b-.5)*.7),low=1.-smoothstep(0.,.16,spot.y);
      float chip=painted*scanChips(wear.r,.022*blot*blot+.03*foot+edge*(.3+.5*blot));
      float nick=max(painted,float(kind==STEEL))*(1.-clean)*wear.g;
      vec3 base=diffuseColor.rgb;
      base*=wood*ink.a>.5?ink.rgb*1.7:mix(vec3(1.),vec3(skin.r*2.),clean>.5?.3:painted>.5?.6:.85);
      base*=1.+(edge*(1.-painted)*(.5-wood*.8))*(1.-clean);
      if(wood<.5)base=mix(base,ink.rgb,ink.a*(1.-.75*smoothstep(.78,.97,wear.r)*painted)*(1.-.25*blot*(1.-clean)));
      base*=(1.-.3*smoothstep(.56,.84,wear.a)*wall*(1.-clean))*(1.-(.1+.2*foot)*blot*(1.-clean));
      vec3 bare=mix(vec3(.05,.038,.03),vec3(.25,.245,.24),smoothstep(.25,.75,edge*.75+wear.b*.6));
      base=mix(base,bare,chip);base=mix(base,base*1.7+.012,nick*.5);
      float dust=(1.-clean)*clamp(up*(.06+.26*blot)+foot*(.08+.42*blot),0.,.55);
      base=mix(base,vec3(.088,.08,.07),dust);
      // Things that stand on the floor keep the light from their own feet.
      base*=1.-.5*low*wall-.65*smoothstep(.4,.9,-along.y)*(1.-smoothstep(0.,1.1,spot.y));
      diffuseColor.rgb=base;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(coat.y+(skin.g-.5)*(clean>.5?.1:.42)+.16*nick-.12*edge*(1.-painted)+.3*dust+chip*(bare.r>.15?-.12:.25),.08,.98);')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=mix(mix(coat.x,smoothstep(.08,.22,bare.r)*.9,chip),0.,clamp(dust*1.1+ink.a*(1.-wood),0.,1.));')
      .replace('#include <normal_fragment_maps>','normal=normalize(normal+mat3(viewMatrix)*(bump*(kind==TREAD?1.:kind==GRATE?1.1:cloth>.5?.7:kind==PAINT?.1:.28)+bent*.12*painted));')
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance=shine;')
  }
  return made=lit(m)
}
