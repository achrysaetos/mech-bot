// The coolant silos: 25 m of welded steel that never breaks. Drawn with the material of the breakable cover,
// so it ages the same way. Triangles only, no browser.
import {Soup, dice, slab, plain, bolt, SKIN, PAINTED, STEEL, LAMP, GLASS} from './shape.js'
import {OCHRE, SLATE, PALE, OXIDE, TANK} from './forms.js'

const {cos,sin,PI,hypot,min}=Math,SIDES=12,R=5.02
// Two versions in one buffer, as in shape.js: without cut edges, bolts, rails and rungs, and with them.
export function silo(size,number){
  const out=new Soup()
  tank(out,false,size,number);out.far=[0,out.count]
  tank(out,true,size,number);out.near=[out.far[1],out.count-out.far[1]]
  return out
}
function tank(out,fine,{r=5.6,height:H=25}={},number=1){
  const rnd=dice(number*77),lat={size:[2*r,H,2*r]},put=o=>(fine?slab:plain)(out,lat,o)
  // Polar: at distance d, bearing a, height y. Boxes there face outwards.
  const at=(d,a,y)=>[sin(a)*d,y,cos(a)*d],box=(d,a,y,size,o)=>put({at:at(d,a,y),size,turn:[0,a,0],tone:.3+.4*rnd(),...o})
  const quad=(p,n,type,paint,tone)=>{out.tri(p[0],p[1],p[2],n[0],n[1],n[2],p[0],p[1],p[2],type,paint,tone);out.tri(p[0],p[2],p[3],n[0],n[2],n[3],p[0],p[2],p[3],type,paint,tone)}
  // Part of a turned surface between two rings.
  const band=(d0,y0,d1,y1,a0,a1,parts,type,paint,tone)=>{
    const slope=Math.atan2(d0-d1,y1-y0),n=a=>[sin(a)*cos(slope),sin(slope),cos(a)*cos(slope)]
    for(let i=0;i<parts;i++){const a=a0+(a1-a0)*i/parts,b=a0+(a1-a0)*(i+1)/parts;quad([at(d0,a,y0),at(d0,b,y0),at(d1,b,y1),at(d1,a,y1)],[n(a),n(b),n(b),n(a)],type,paint,tone)}
  }
  const around=(d0,y0,d1,y1,type,paint=0,tone=.5,n=24)=>band(d0,y0,d1,y1,0,2*PI,n,type,paint,tone)
  const pipe=(points,d,paint)=>points.slice(1).forEach((q,i)=>{
    const p=points[i],v=q.map((c,k)=>c-p[k]),l=hypot(...v),w=v.map(c=>c/l),u=Math.abs(w[1])>.7?[1,0,0]:[0,1,0]
    const e=[w[1]*u[2]-w[2]*u[1],w[2]*u[0]-w[0]*u[2],w[0]*u[1]-w[1]*u[0]],f=[w[1]*e[2]-w[2]*e[1],w[2]*e[0]-w[0]*e[2],w[0]*e[1]-w[1]*e[0]],k=hypot(...e)
    const ring=a=>e.map((c,j)=>(c*cos(a)+f[j]*sin(a))/k)
    const n=fine?10:5;for(let s=0;s<n;s++){const a=ring(s*2*PI/n),b=ring((s+1)*2*PI/n),on=(o,n)=>o.map((c,j)=>c+n[j]*d);quad([on(p,a),on(p,b),on(q,b),on(q,a)],[a,b,b,a],PAINTED,paint,.5)}
  })
  // Plinth, and the skirt that the tank stands on.
  around(r,0,r,1,SKIN,1);around(r,1,r-.12,1.12,SKIN,1);around(r-.12,1.12,R-.4,1.12,SKIN,1)
  around(R-.25,1.12,R-.25,2.6,STEEL)
  // Plates, each with a rim that is pressed in, so that the seams catch the light.
  const rows=[[2.6,6.6],[6.6,10.6],[10.6,14.6],[14.6,18.6],[18.6,22.2]]
  for(const [y0,y1] of rows)for(let s=0;s<SIDES;s++){
    const a0=s/SIDES*2*PI,a1=(s+1)/SIDES*2*PI,e=.012,t=rnd(),g=.07
    if(!fine){band(R,y0,R,y1,a0,a1,3,PAINTED,TANK,t);continue}
    band(R,y0+g,R,y1-g,a0+e,a1-e,3,PAINTED,TANK,t)
    band(R-.05,y0,R,y0+g,a0,a1,3,PAINTED,TANK,t*.6);band(R,y1-g,R-.05,y1,a0,a1,3,PAINTED,TANK,t*.6)
  }
  // Ribs over the joints, with a foot that goes down to the plinth.
  for(let s=0;s<SIDES;s++){
    const a=s/SIDES*2*PI
    for(const [y0,y1] of [[2.2,9.7],[10.1,17.2],[17.6,22.4]])box(R+.14,a,(y0+y1)/2,[.3,y1-y0,.34],{cut:.05,back:null,type:PAINTED,paint:SLATE})
    box(R+.02,a,1.75,[.62,1.3,.9],{cut:.08,type:PAINTED,paint:s%3?SLATE:OCHRE})
    if(fine)for(const e of [-1,1])bolt(out,lat,at(R+.3,a+e*.09,1.18),1,1,.1)
  }
  // Ring girders. The one at the height of a mech's eyes carries lamps.
  for(const [y,h,paint] of [[2.55,.34,SLATE],[9.9,.62,OCHRE],[17.4,.5,SLATE],[22.4,.6,SLATE]])for(let s=0;s<24;s++){
    const a=(s+.5)/24*2*PI,w=2*(R+.38)*Math.tan(PI/24)
    box(R+.22,a,y,[w-.03,h,.34],{cut:.06,type:PAINTED,paint:paint===OCHRE&&s%2?SLATE:paint})
    if(h===.62&&s%4===1)box(R+.42,a,y+.02,[.8,.2,.08],{cut:.02,type:LAMP})
    if(h===.5&&s%6===2)box(R+.42,a,y,[.9,.14,.06],{cut:.02,type:GLASS})
  }
  // The top: a low cone, hatches, a railing.
  around(R+.3,22.7,R-.2,23,PAINTED,SLATE);around(R-.2,23,2.2,24.35,PAINTED,TANK,.4);around(2.2,24.35,.01,24.6,PAINTED,SLATE,.5)
  put({at:[0,24.75,0],size:[1.5,.5,1.5],cut:.12,type:PAINTED,paint:OXIDE});put({at:[2.4,24.3,1.1],size:[.9,.7,.9],cut:.1,type:PAINTED,paint:PALE})
  for(let s=0;s<24;s++){
    const a=s/24*2*PI,m=a+PI/24,w=2*(R+.2)*Math.tan(PI/24)
    box(R+.2,a,23.2,[.07,1.1,.07],{cut:0,type:PAINTED,paint:OCHRE})
    for(const y of [23.25,23.74])box(R+.2,m,y,[w,.06,.06],{cut:0,type:PAINTED,paint:OCHRE})
  }
  // Pipes from the top to the pumps at the foot, between two ribs, and a ladder on the other side.
  for(const [a,d,paint] of [[.18,.2,OXIDE],[.34,.14,PALE]]){
    const q=PI*.5+a;pipe([at(R-1,q,23.6),at(R+.42,q,23.3),at(R+.42,q,1.9),at(R+.1,q,1.3)],d,paint)
    for(const y of [5,8.4,12.6,16,20])box(R+.3,q,y,[d*2+.24,.16,.5],{cut:.02,type:STEEL})
  }
  put({at:at(R+.12,PI*.5+.26,1.75),size:[.9,1.3,1.7],turn:[0,PI*.5+.26-PI/2,0],cut:.12,type:PAINTED,paint:OCHRE})
  const back=PI*1.5+PI/12
  for(const e of [-.05,.05])box(R+.4,back+e,12.4,[.08,21.6,.08],{cut:0,type:PAINTED,paint:OCHRE})
  for(let y=1.9;y<23;y+=.42)box(R+.4,back,y,[.5,.05,.05],{cut:0,type:STEEL})
}
