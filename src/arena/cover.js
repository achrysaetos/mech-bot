// The dome of the reactor: a small static mech with one part, drawn with the same Forge as the real ones.
// All other cover is in cover/.
import {Matrix4, Vector3} from 'three'
import {O, PI, shape} from '../mech/forge.js'
import {compact} from '../mech/build.js'
import {annularPrism, ccw, flatShade, insetPoly, loft, prism, recalcNormals, smoothShade} from '../../geometry-quality-kit/procedural-mesh.js'

const D=PI/180
const finishes={
  steel:[0x4e5862,.42,.52],plate:[0x646f7a,.38,.48],deep:[0x363e48,.5,.5],iron:[0x20262d,.5,.56],gap:[0x090c10,.2,.75],
  bright:[0x949ca3,.82,.34],ochre:[0xb87526,.12,.56],lamp:[0xffd2a0,0,.4,0xff9a35,4.6],ember:[0xff9a50,0,.7,0xff5a12,6.4]
}
const rect=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]
const bar=(f,mat,p,w,h,d,turn=O)=>f.at(p,turn).add(mat,flatShade(prism(rect(w,h),-d/2,d/2)))
const nut=(f,x,y,z,r=.1)=>f.turn('bright',[x,y,z],'z',[[r,-.02],[r*.86,r*.6]],6,'nut')
const nuts=(f,z,r,...at)=>at.forEach(([x,y])=>nut(f,x,y,z,r))
const inlay=(f,mat,poly,z,h=.035)=>f.add(mat,flatShade(prism(ccw(poly),z-.03,z+h)))
const slant=(x,y,w,h)=>[[x-w/2-h/2,y-h/2],[x+w/2-h/2,y-h/2],[x+w/2+h/2,y+h/2],[x-w/2+h/2,y+h/2]]
// An armour panel over a dark gasket. Only the lid gets a bevel, nobody sees the rest.
function panel(f,mat,poly,z0,z1,w=.06,depth=.1,b=.05){
  const o=ccw(poly)
  f.add('gap',flatShade(prism(o,z0,z1-depth)))
  f.plate(mat,'z',insetPoly(o,w),z1-depth-.01,z1,b,'lid')
}
// A framed vent with slanted blades.
function vent(f,p,w,h,rows,mat='deep',depth=.14){
  const g=f.at(p),pitch=(h-.24)/rows
  bar(g,'gap',O,w-.1,h-.1,.04)
  const o=ccw(shape(w,h,.14))
  g.add(mat,flatShade(annularPrism(o,insetPoly(o,.12),-.02,depth,0,1)))
  for(let i=0;i<rows;i++)bar(g,'iron',[0,(i-(rows-1)/2)*pitch,depth*.4],w-.22,pitch*.62,.03,[-.62,0,0])
}

// ---- reactor cap: a hemisphere of 7 m ----
const on=(lat,lon,r)=>[Math.cos(lat)*Math.sin(lon)*r,Math.sin(lat)*r,Math.cos(lat)*Math.cos(lon)*r]
// One curved armour tile between two latitudes, with a bevelled rim and no hidden back.
function tile(lat0,lat1,lon0,lon1,r0,r1,b=.08,nu=3,nv=3){
  const verts=[],faces=[],grid=[],k=b/r1
  for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
    const lat=lat0+k+(lat1-lat0-2*k)*i/nu,w=k/Math.cos(lat)
    ;(grid[i]??=[]).push(verts.push(on(lat,lon0+w+(lon1-lon0-2*w)*j/nv,r1))-1)
  }
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++)faces.push([grid[i][j],grid[i][j+1],grid[i+1][j+1],grid[i+1][j]])
  const loop=[]
  for(let j=0;j<nv;j++)loop.push([0,j])
  for(let i=0;i<nu;i++)loop.push([i,nv])
  for(let j=nv;j>0;j--)loop.push([nu,j])
  for(let i=nu;i>0;i--)loop.push([i,0])
  const rim=r=>loop.map(([i,j])=>verts.push(on(lat0+(lat1-lat0)*i/nu,lon0+(lon1-lon0)*j/nv,r))-1)
  const top=loop.map(([i,j])=>grid[i][j]),mid=rim(r1-b),low=rim(r0)
  for(let i=0;i<loop.length;i++){
    const n=(i+1)%loop.length
    faces.push([mid[i],mid[n],top[n],top[i]],[low[i],low[n],mid[n],mid[i]])
  }
  return smoothShade({verts,faces},24)
}
// A rib that follows a meridian. Its section is `w` wide and reaches from r0 to r1.
function rib(lat0,lat1,w,r0,r1,steps=6){
  const c=.09,half=w/2
  const m=loft(Array.from({length:steps+1},(_,i)=>{
    const lat=lat0+(lat1-lat0)*i/steps,s=Math.sin(lat),k=Math.cos(lat)
    return [[-half,r0],[half,r0],[half,r1-c],[half-c,r1],[c-half,r1],[-half,r1-c]].map(([x,r])=>[x,s*r,k*r])
  }),{closeV:true})
  m.faces.push([5,4,3,2,1,0],[0,1,2,3,4,5].map(i=>i+m.verts.length-6))
  recalcNormals(m)
  return smoothShade(m,28)
}
function dome(f){
  const count=12,step=2*PI/count
  f.turn('ember',O,'y',[4,12,22,32,42,52,62,72].map(a=>[Math.cos(a*D)*6.42,Math.sin(a*D)*6.42]),36,'core')
  f.turn('deep',O,'y',[[6.3,0],[7.12,0],[7.12,.34],[6.98,.5],[6.98,.62],[6.5,.74]],48,'foot')
  for(let i=0;i<count;i++){
    const seam=.2/7,a=i*step,g=f.at(O,[0,a,0]),h=f.at(O,[0,a+step/2,0])
    g.add('deep',rib(5*D,69*D,.62,6.3,7.16),'rib')
    g.add(i%3?'steel':'ochre',rib(6*D,13*D,.8,6.5,7.24,2),'shoe')
    g.add('plate',rib(15*D,60*D,.3,7.1,7.24,5),'spine')
    for(const [lat,r] of [[10,7.22],[35,7.22],[57,7.22]])nut(g.at(on(lat*D,0,r),[-lat*D,0,0]),0,0,0,.085)
    // Three tiers of tiles. The gaps between them show the core.
    ;[[7,29,'steel'],[31.6,49,i%2?'plate':'steel'],[51.6,67,'steel']].forEach(([from,to,mat],tier)=>{
      const side=x=>Math.asin(x/(7*Math.cos((from+to)/2*D)))
      const lon=side(.31)+seam*1.1,raised=tier===1&&i%2
      f.add(mat,tile(from*D,to*D,a+lon,a+step-lon,6.4,raised?7.04:6.94,.08,3,tier<2?3:2),'tile')
      if(tier===0){
        for(const x of [-1,1])for(const lat of [10.4,25.6])nut(h.at(on(lat*D,x*(10.6-lat*.05)*D,6.94),[-lat*D,x*9.6*D,0,'YXZ']),0,0,0,.08)
        const hatch=h.at(on(18*D,0,6.9),[-18*D,0,0])
        if(i%3===0)vent(hatch,[0,0,.05],1.7,1.25,5)
        else{
          panel(hatch,i%3===1?'plate':'deep',shape(1.7,1.2,.22),-.05,.13,.05,.06,.03)
          if(i%3===1)for(const x of [-.36,0,.36])inlay(hatch,'ochre',slant(x,0,.16,.42),.13,.02)
          else nuts(hatch,.13,.07,[-.62,-.36],[.62,-.36],[.62,.36],[-.62,.36])
        }
      }
    })
    bar(h,'lamp',[0,.37,7.13],.72,.1,.06)
    bar(h,'gap',[0,.37,7.09],1,.24,.08)
  }
  // The crown: a collar with vent slots over the open throat of the core.
  f.turn('deep',O,'y',[[2.75,6.05],[2.75,6.62],[2.6,6.8],[2.15,6.94],[1.95,6.94],[1.86,6.7]],36,'collar')
  f.turn('ember',O,'y',[[1.9,6.58],[1.9,6.62],[1.05,6.66]],24,'throat')
  f.turn('steel',O,'y',[[1.12,6.5],[1.12,6.98],[1,7.1],[.62,7.1],[.56,7],[.3,7],[.26,7.2]],24,'cap')
  for(let i=0;i<count;i++){
    const g=f.at(O,[0,(i+.5)*step,0])
    bar(g,'gap',[0,6.36,2.75],.62,.24,.1)
    bar(g,'bright',[0,6.86,1.52],.13,.12,.98)
  }
}

// compact() builds the fight version of a mech, which has no bevels. The dome fills the screen
// when a camera passes it, so it keeps its own.
export function cast(){
  const {geometry}=compact({id:'dome',finishes,parts:{body:{base:new Matrix4(),frame:new Matrix4()}},build(f){f.kit.lite=false;dome(f.part('body'))}})
  geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight')
  // The last channel of the finish marks bevels, where paint wears off first: thin slanted faces that
  // share no corner with a wide one.
  const {position,normal,finish}=geometry.attributes,ids=geometry.index.array,p=[0,1,2].map(()=>new Vector3())
  for(let i=0;i<finish.count;i++)finish.setW(i,Math.max(Math.abs(normal.getX(i)),Math.abs(normal.getY(i)),Math.abs(normal.getZ(i)))<.95?1:0)
  for(let i=0;i<ids.length;i+=3){
    p.forEach((v,k)=>v.fromBufferAttribute(position,ids[i+k]))
    const long=Math.max(...p.map((v,k)=>v.distanceTo(p[(k+1)%3])))
    if(p[1].sub(p[0]).cross(p[2].sub(p[0])).length()>long*.13)for(let k=0;k<3;k++)finish.setW(ids[i+k],0)
  }
  return geometry
}
