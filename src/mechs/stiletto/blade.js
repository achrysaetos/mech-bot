// The shape that every plate of Stiletto is built from: a knife with a flat, a long bevel and a thin
// edge of ground steel.
const nearest=([x,y],[[ax,ay],[bx,by]])=>{
  const dx=bx-ax,dy=by-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy)))
  return [ax+t*dx,ay+t*dy]
}
// Each point moved towards the spine by the fraction k, but by no more than `most`.
export const toSpine=(outline,spine,k,most=Infinity)=>outline.map(p=>{
  const q=nearest(p,spine),d=Math.hypot(q[0]-p[0],q[1]-p[1]),s=Math.min(k,most/d)
  return p.map((n,i)=>n+(q[i]-n)*s)
})
// What lies on one side of the line through a and b, `gap` clear of it. It cuts the same edges of all
// rings, so that they still match point by point.
function part(rings,[a,b],side,gap){
  const n=rings[0].length,l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[-(b[1]-a[1])/l*side,(b[0]-a[0])/l*side]
  const off=p=>(p[0]-a[0])*u[0]+(p[1]-a[1])*u[1]-gap,out=rings.map(()=>[])
  let crossings=0
  for(let i=0;i<n;i++){
    const k=(i+1)%n,here=rings.map(r=>off(r[i])),there=rings.map(r=>off(r[k]))
    if(here.some(d=>d>0!==here[0]>0))throw Error('A cut runs between the edge and the flat at point '+i+'. Move it a little')
    if(here[0]>0)rings.forEach((r,j)=>out[j].push(r[i]))
    if(here[0]>0===there[0]>0)continue
    crossings++
    rings.forEach((r,j)=>{const t=here[j]/(here[j]-there[j]);out[j].push(r[i].map((v,c)=>v+(r[k][c]-v)*t))})
  }
  if(crossings!==2)throw Error('A cut must cross the blade once, not '+crossings/2+' times')
  return out
}
// Faces +z and -z of the frame. The flat is at z = t/2. spine is the line that the bevels climb to.
// cuts are lines [[x,y],[x,y]] across the blade, in order from the start of the spine. They split it into
// plates with an open joint between them, and mat may then be a list with a finish for each plate.
export function blade(f,mat,outline,spine,{t=.2,k=.42,edge='edge',rim=.036,cuts=[],gap=.016}={}){
  const loft=(m,p,q,half,lip)=>f.hull(m,'z',[[-half,0,0,0,0,q],[-lip,0,0,0,0,p],[lip,0,0,0,0,p],[half,0,0,0,0,q]],0)
  const body=edge?toSpine(outline,spine,.9,rim):outline
  if(edge)loft(edge,outline,toSpine(outline,spine,.9,rim*1.6),t*.2,t*.05)
  const mats=[].concat(mat)
  let rest=[body,toSpine(body,spine,k)]
  cuts.forEach((cut,i)=>{
    const [[ax,ay],[bx,by]]=cut,[x,y]=spine[0],on=Math.sign((by-ay)*(x-ax)-(bx-ax)*(y-ay))
    loft(mats[i%mats.length],...part(rest,cut,-on,gap/2),t*.5,t*.17)
    rest=part(rest,cut,on,gap/2)
  })
  loft(mats[cuts.length%mats.length],...rest,t*.5,t*.17)
  return f.at([0,0,t/2])
}
