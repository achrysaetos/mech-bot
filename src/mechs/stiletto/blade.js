// The shape that every plate of Stiletto is built from: a knife with a flat, a long bevel and a thin
// edge in the trim colour.
const nearest=([x,y],[[ax,ay],[bx,by]])=>{
  const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)))
  return [ax+t*dx,ay+t*dy]
}
// Each point moved towards the spine by the fraction k, but by no more than `most`.
export const toSpine=(outline,spine,k,most=Infinity)=>outline.map(p=>{
  const q=nearest(p,spine),d=Math.hypot(q[0]-p[0],q[1]-p[1]),s=Math.min(k,most/d)
  return p.map((n,i)=>n+(q[i]-n)*s)
})
// Faces +z and -z of the frame. The flat is at z = t/2. spine is the line that the bevels climb to.
// lit is the first and last point of the stretch of edge that glows.
export function blade(f,mat,outline,spine,{t=.2,k=.42,edge='white',rim=.055,lit}={}){
  const loft=(m,p,q,half,lip)=>f.hull(m,'z',[[-half,0,0,0,0,q],[-lip,0,0,0,0,p],[lip,0,0,0,0,p],[half,0,0,0,0,q]],0)
  const body=edge?toSpine(outline,spine,.9,rim):outline
  if(edge)loft(edge,outline,toSpine(outline,spine,.9,rim*1.6),t*.2,t*.06)
  if(lit){
    const run=outline.slice(lit[0],lit[1]+1),strip=[...toSpine(run,spine,-.012),...toSpine(run,spine,.9,rim*1.1).reverse()]
    f.hull('glow','z',[-1,1].map(k=>[k*t*.24,0,0,0,0,strip]),0)
  }
  loft(mat,body,toSpine(body,spine,k),t*.5,t*.17)
  return f.at([0,0,t/2])
}
