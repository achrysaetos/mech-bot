// Shapes that Arclight repeats: hoods over its lamps and its face, ribbed insulators and coils.
import {smoothShade, insetPoly, loft, recalcNormals} from '../../../geometry-quality-kit/procedural-mesh.js'

// The face of a shell that looks most nearly in the direction [u,v] of its outline.
export function toward(shell,[u,v]){
  const p=shell.cut((shell.lo+shell.hi)/2),n=p.length
  let top=-Infinity,side=0
  for(let i=0;i<n;i++){
    const a=p[i],b=p[(i+1)%n],m=[b[1]-a[1],a[0]-b[0]],d=(m[0]*u+m[1]*v)/Math.hypot(...m)
    if(d>top){top=d;side=i}
  }
  return side
}
const solid=(f,finish,rings,options,tag)=>{
  const m=loft(rings,{closeV:true,...options})
  if(!options.closeU){const n=rings[0].length,k=m.verts.length-n,all=Array.from({length:n},(_,i)=>i);m.faces.push([...all].reverse(),all.map(i=>i+k))}
  recalcNormals(m)
  return f.add(finish,smoothShade(m,20),tag)
}
// An open hood along z: a wall t thick through rings of [x,y,z], from the back to the open front.
// Points run counter-clockwise seen from the front, and each may reach forward by its own amount.
export function cowl(f,finish,rings,t=.08){
  if(f.hidden)return f
  const inside=(ring,d)=>insetPoly(ring.map(([x,y])=>[x,y]),d).map((p,i)=>[...p,ring[i][2]])
  const lip=d=>inside(rings.at(-1),t*d).map(([x,y,z])=>[x,y,z+t*.3]),inner=rings.map(r=>inside(r,t)).reverse()
  return solid(f,finish,f.lite?[...rings,...inner]:[...rings,lip(.3),lip(.7),...inner],{closeU:true},'hood')
}
// A bar bent round the origin in the plane z=0, from angle a0 to a1. Its section is [r,z] points, counter-clockwise.
export function arch(f,finish,section,a0,a1,n){
  if(f.hidden)return f
  if(f.lite)n=Math.max(1,Math.round(n/2))
  return solid(f,finish,Array.from({length:n+1},(_,i)=>{const a=a1+(a0-a1)*i/n;return section.map(([r,z])=>[r*Math.cos(a),r*Math.sin(a),z])}),{},'arch')
}
// A stack of ceramic ribs on a copper foot, standing on y, h tall.
export function insulator(f,r,h,ribs=4){
  f.disk('frame',[0,.05,0],'y',r*1.02,.1,.02,24)
  f.disk('copper',[0,.13,0],'y',r*.86,.08,.014,24)
  f.disk('ceramic',[0,h*.5,0],'y',r*.5,h-.2,.02,20)
  for(let i=0;i<ribs;i++){
    const k=i/(ribs-1),w=r*(1-.3*k),y=.24+(h-.42)*k
    f.turn('ceramic',[0,y,0],'y',[[r*.42,-.05],[w*.94,-.055],[w,-.03],[w*.93,.0],[r*.5,.06],[r*.42,.06]],28)
  }
  f.disk('nickel',[0,h-.04,0],'y',r*.42,.1,.02,20)
}
// Windings on a tube that runs along z.
export const windings=(f,finish,from,to,n,r,inner,w)=>{for(let i=0;i<n;i++)f.hoop(finish,[0,0,from+(to-from)*(n>1?i/(n-1):0)],'z',r,inner,w,Math.min(.014,w*.3),32)}
