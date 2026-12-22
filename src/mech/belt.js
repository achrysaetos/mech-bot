// Closed track belts. Each link is a joint that travels round a loop as the wheels roll.
// Everything lies in the side view: z is forward, y is up.
const TAU=2*Math.PI

function loop(wheels){
  // Clockwise seen from the left with the nose to the right: rear up, top forward, front down, bottom back.
  const points=[],n=wheels.length
  const tangent=(a,b)=>{
    const dz=b[1]-a[1],dy=b[0]-a[0],d=Math.hypot(dz,dy)
    return Math.atan2(dy,dz)+Math.PI/2+Math.asin((b[2]-a[2])/d)
  }
  wheels.forEach((w,i)=>{
    const into=tangent(wheels[(i+n-1)%n],w)
    let out=tangent(w,wheels[(i+1)%n])
    while(out>into)out-=TAU
    const steps=Math.max(1,Math.ceil((into-out)/.2))
    for(let k=0;k<=steps;k++){
      const a=into+(out-into)*k/steps
      points.push([w[0]+w[2]*Math.sin(a),w[1]+w[2]*Math.cos(a)])
    }
  })
  let length=0
  const marks=points.map((p,i)=>{
    const q=points[(i+1)%points.length],l=Math.hypot(q[0]-p[0],q[1]-p[1])
    const mark={y:p[0],z:p[1],dy:q[0]-p[0],dz:q[1]-p[1],l,from:length}
    length+=l
    return mark
  }).filter(m=>m.l>1e-9)
  return {marks,length}
}
export function loopAt({marks,length},s){
  s=((s%length)+length)%length
  const m=marks.findLast(m=>m.from<=s)||marks[0],u=(s-m.from)/m.l
  return [m.y+m.dy*u,m.z+m.dz*u,-Math.atan2(m.dy,m.dz)]
}
// wheels: [y,z,radius] listed from the rear one over the top to the front and back underneath.
// Returns joints and parts to spread into a blueprint, and the part names to build. In a link's
// frame +z is the direction of travel and +y faces away from the wheels.
export function belt({side,parent,x,wheels,links}){
  const path=loop(wheels),names=Array.from({length:links},(_,i)=>'belt.'+side+'.'+i),joints={},parts={}
  names.forEach((name,i)=>{
    const start=i*path.length/links,[y,z,tilt]=loopAt(path,start)
    joints[name]={at:[x,y,z],parent,path:{loop:path,start,tilt,signal:'roll'+side}}
    parts[name]={joint:name,turn:[tilt,0,0]}
  })
  return {joints,parts,names,pitch:path.length/links}
}
