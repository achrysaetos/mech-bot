// What the three crane guns share. They are the arena's own guns: one maker, bare dark steel, worn safety
// yellow, a stencilled number that says how many shots they carry, a lifting eye and a counter with lamps.
// Everything is drawn in the frame of the coupling: +z line of fire, +y up, the gun on x < 0.
import {O, PI, mix, shape} from '../mech/forge.js'
import {ccw, loft, prism, smoothShade, tubeAlong} from '../../geometry-quality-kit/procedural-mesh.js'
import {Shell, slab, fit, edges} from '../mech/plating.js'
import {CatmullRomCurve3, Vector3} from 'three'
export {O, PI, mix, shape, Shell, slab, fit, edges}
// True for the crowd version. Forge itself drops what is too small for the fight version.
export const far=f=>f.kit.lite==='crowd'
// Draws with every piece and corner in the fight version too, for shapes that count their own triangles.
export const fine=f=>far(f)?f:f.with({kit:{...f.kit,lite:false}})

// Paint of the crane guns. signal, hot and glass come from the mech that carries the gun. A word after a
// slash is the finish of src/mech/palette.js that it wears like: bare metal is rubbed, paint is chipped and a
// round out of its box (`bore`) stays clean.
export const PAINT={
  hazard:[0x8a7329,.22,.56],ink:[0x17171a,.2,.6],stencil:[0xb9b3a2,.08,.62],
  'steel/mid':[0x4b4c50,.72,.4],'cast/frame':[0x34353a,.52,.58],'soot/dark':[0x141416,.5,.72],bore:[0x0a0a0c,.4,.6],
  frame:[0x3c3d42,.62,.44],graphite:[0x45454a,.55,.47],dark:[0x232428,.5,.48],mid:[0x54555a,.5,.48],
  chrome:[0x8a8d91,.95,.2],
  'brass/bronze':[0xa27a35,.9,.3],'brass/bore':[0x9a7a3e,.9,.32],'copper/bronze':[0x8a4f33,.85,.36]
}
// A turned ring or pipe along z: a closed outline in r and z, open all the way through. Forge.turn closes its ends.
// `sides` is how many the fight version keeps, where the outline of the gun shows them.
export function pipe(f,mat,outline,n=36,sides=0){
  const p=ccw(outline),k=f.lite?Math.min(n,Math.max(far(f)?0:sides,f.level.round(Math.max(...p.map(q=>q[0]))))):n
  const m=loft(Array.from({length:k},(_,i)=>{const a=i*2*PI/k;return p.map(([r,z])=>[r*Math.cos(a),r*Math.sin(a),z])}),{closeU:true,closeV:true})
  smoothShade(m,k<12?20:32).shading.edge=.075
  return f.add(mat,m,'race')
}
// A crane gun is this plus its own fields.
export const smith=(numbers,rest)=>({...numbers,...rest,finishes:{...PAINT,...rest.finishes}})

const at=(poly,m)=>poly.map(([x,y])=>m(x,y))
const over=p=>at(p,(x,y)=>[4-x,y]),down=p=>at(p,(x,y)=>[x,6-y])
const bar=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]]
// Stencil letters on a grid four wide and six high, with the bridges that a cut sheet needs.
const half=[[1.88,0],[1,0],[0,1],[0,5],[1,6],[1.88,6],[1.9,4.85],[1.45,4.85],[1.15,4.55],[1.15,1.45],[1.45,1.15],[1.9,1.15]]
const hook=[[2.12,6],[3,6],[4,5],[4,4.1],[2.85,4.1],[2.85,4.55],[2.55,4.85],[2.12,4.85]]
const stem=bar(0,0,1.2,6),bowl=[[1.4,6],[3,6],[3.9,5.1],[3.9,3.4],[3.1,2.6],[1.4,2.6],[1.42,3.7],[2.5,3.7],[2.77,3.95],[2.75,4.6],[2.5,4.85],[1.42,4.85]]
const LETTERS={
  0:[half,over(half)],1:[[[1.2,0],[2.5,0],[2.5,6],[1.5,6],[.3,4.9],[.3,3.9],[1.2,4.5]]],
  5:[[[0,2.9],[1.15,2.9],[1.15,4.85],[3.9,4.85],[3.9,6],[0,6]],[[1.4,2.5],[2.55,2.5],[2.87,2.2],[2.85,1.45],[2.55,1.15],[2.2,1.15],[2.2,0],[3,0],[4,1],[4,2.7],[3,3.65],[1.4,3.65]],[[1.8,0],[1.8,1.15],[1.45,1.15],[1.15,1.45],[1.15,1.9],[0,1.9],[0,1],[1,0]]],
  6:[half,hook,[[1.4,3.6],[3,3.6],[4,2.6],[4,1],[3,0],[2.2,0],[2.2,1.15],[2.55,1.15],[2.85,1.45],[2.85,2.15],[2.55,2.45],[1.4,2.45]]],
  A:[[[0,0],[1.2,0],[1.85,4.4],[1.85,6],[1.3,6]],[[4,0],[2.7,6],[2.15,6],[2.15,4.4],[2.8,0]],[[1.4,1.2],[2.45,1.2],[2.32,2.25],[1.68,2.25]]],
  B:[stem,[[1.4,6],[3,6],[3.8,5.2],[3.8,3.9],[3.1,3.2],[1.4,3.2],[1.42,4.2],[2.5,4.2],[2.65,4.35],[2.65,4.7],[2.5,4.85],[1.42,4.85]],[[1.4,0],[3,0],[4,1],[4,2.1],[3.2,2.8],[1.4,2.8],[1.42,1.8],[2.7,1.8],[2.85,1.65],[2.85,1.3],[2.7,1.15],[1.42,1.15]]],
  C:[half,hook,down(hook)],E:[[[0,0],[3.9,0],[3.9,1.15],[1.2,1.15],[1.22,2.45],[3.3,2.45],[3.3,3.55],[1.22,3.55],[1.2,4.85],[3.9,4.85],[3.9,6],[0,6]]],
  G:[half,hook,[[2.2,0],[4,0],[4,3],[2.2,3],[2.2,1.95],[2.85,1.95],[2.85,1.15],[2.2,1.15]]],
  H:[[[0,0],[1.2,0],[1.2,2.45],[2.8,2.45],[2.8,0],[4,0],[4,6],[2.8,6],[2.8,3.55],[1.2,3.55],[1.2,6],[0,6]]],I:[bar(1.42,0,2.58,6)],K:[stem,[[1.38,3],[2.65,0],[4,0],[2.72,3],[4,6],[2.65,6]]],
  L:[[[0,0],[3.8,0],[3.8,1.15],[1.2,1.15],[1.2,6],[0,6]]],P:[stem,bowl],R:[stem,bowl,[[1.8,2.2],[3,2.2],[4,0],[2.75,0]]],
  S:[[[4,4.2],[4,5],[3,6],[1,6],[0,5],[0,3.4],[.95,2.5],[2.6,2.5],[2.85,2.25],[2.85,1.4],[2.6,1.15],[1.4,1.15],[1.15,1.4],[1.15,1.8],[0,1.8],[0,1],[1,0],[3,0],[4,1],[4,2.6],[3.05,3.5],[1.4,3.5],[1.15,3.75],[1.15,4.6],[1.4,4.85],[2.6,4.85],[2.85,4.6],[2.85,4.2]]],T:[[[1.4,0],[2.6,0],[2.6,4.85],[4,4.85],[4,6],[0,6],[0,4.85],[1.4,4.85]]],
  U:[[[1.8,0],[1,0],[0,1],[0,6],[1.15,6],[1.15,1.45],[1.45,1.15],[1.8,1.15]],[[2.2,0],[3,0],[4,1],[4,6],[2.85,6],[2.85,1.45],[2.55,1.15],[2.2,1.15]]]
}
// Stencilled text on the face z = 0, `h` tall and centred on x, y.
export function stencil(on,text,[a,b,z=0],h,mat='ink'){
  if(h<(far(on)?.3:on.lite?.14:0))return
  const f=on.at([a,b,0]).text,x=0,y=0
  const k=h/6,wide=c=>c===' '?2.4:c==='I'||c==='1'?3.6:4.9
  // Forge would drop the short strokes of the fight version and straighten their corners.
  const g=fine(f),stroke=f.lite?p=>{const m=smoothShade(prism(ccw(p),z-.004,z+.006),26);g.add(mat,m,'letter')}:p=>g.plate(mat,'z',p,z-.004,z+.006,.0015,'letter')
  let u=-[...text].reduce((s,c)=>s+wide(c),-.9)/2
  for(const c of text){
    const strokes=c===' '?[]:LETTERS[c]
    if(!strokes)throw Error('The stencil has no '+c)
    const shift=c==='I'?u-1.1:u
    for(const p of strokes)stroke(p.map(([a,b])=>[x+(a+shift)*k,y+(b-3)*k]))
    u+=wide(c)
  }
}
// Slanted stripes on a flat of w by h.
export function chevrons(f,[x,y,z=0],w,h,n,mat='ink'){
  const p=(w-h*.5)/(n-.5)
  for(let i=0;i<n;i++){const a=x-w/2+i*p;f.plate(mat,'z',[[a,y-h/2],[a+p*.5,y-h/2],[a+p*.5+h*.5,y+h/2],[a+h*.5,y+h/2]],z-.004,z+.005,f.lite?0:.0012,'stripe')}
}

// The shoe that the four claws close over, and the neck behind it. `to` is where the gun begins.
export function shoe(f,to=-.44){
  f.plate('steel/mid','x',[[-.37,-.33],[-.44,-.26],[-.44,.26],[-.37,.33],[.37,.33],[.44,.26],[.44,-.26],[.37,-.33]],-.19,-.012,.016)
  f.plate('cast/frame','x',[[-.34,-.17],[-.4,-.11],[-.4,.11],[-.34,.17],[.34,.17],[.4,.11],[.4,-.11],[.34,-.17]],to,-.18,.012)
  if(far(f))return
  // Bayonet spigot that turns in the plate, with its four lugs.
  const p=f.face([-.012,0,0],'x')
  p.disk('nickel',[0,0,.004],'z',.14,.06,.01,30);p.disk('dark',[0,0,.036],'z',.09,.02,.005,24)
  for(let i=0;i<4;i++)p.at(O,[0,0,i*PI/2+PI/4]).pad('nickel',[.15,0,.0135],.05,.07,.034,.012,.005)
}
// Upright bar for the fist, on an arm from the gun that passes under it. `wall` is the side of the gun.
export function handle(f,{grip:[x,y,z],fist=.4},wall){
  const h=fist+.12
  f.disk('cast/frame',[x,y,z],'y',.08,2*h,.012,20)
  for(const k of [-1,1])f.disk('dark',[x,y+k*(h-.022),z],'y',.115,.06,.014,20)
  // The arm runs level out of the gun, and drops to the foot of the bar on its way.
  const low=y-h-.02,m=mix([wall],[x],.3)[0],n=mix([wall],[x],.62)[0],root=Math.max(low,-.5)
  f.hull('steel/mid','x',[[wall,z,root,.34,.28,.05],[m,z,root,.24,.2,.045],[n,z,low,.2,.16,.035],[x+.1,z,low,.19,.14,.035]],.01)
  if(f.lite)return
  const rows=Math.round(2*(fist-.1)/.075)
  for(let i=0;i<rows;i++)f.disk('rubber',[x,y+(i-(rows-1)/2)*.075,z],'y',.09,.05,.01,18)
  stud(f.face([x,low-.07,z],'y',-1),0,0,0,.034)
  // Firing cable from the gun to the foot of the bar.
  f.hose('rubber',[[wall,root+.17,z-.12],[wall+.14,root+.17,z-.13],[m+.05,root+.15,z-.12],[n,low+.13,z-.1],[x-.04,low+.09,z-.03]],.018)
}
// The armoured feed: from a port under the gun it hangs in a loop to the socket at the elbow, or back up to a
// holder on the gun while that hangs in a rack. `from` is the port, which opens downwards.
export function umbilical(f,fit,from,{r=.085,park=[from[0]+.05,from[1]+.3,from[2]-.1]}={}){
  const [a,b,c]=from,p=f.face(from,'y',-1)
  p.disk('cast/frame',[0,0,.0],'z',r*1.75,.12,.018,24);p.disk('copper/bronze',[0,0,.08],'z',r*1.32,.06,.01,24)
  // The way in: inboard to the socket, outboard to the holder.
  const [x,y,z]=fit?fit.feed:park,s=fit?1:-1,g=f.face([x,y,z],'x',-s)
  g.disk('steel/mid',[0,0,.05],'z',.125,.16,.016,24);g.disk('dark',[0,0,.15],'z',.15,.07,.016,24);g.disk('copper/bronze',[0,0,.21],'z',.112,.06,.01,24)
  if(!far(g))for(let i=0;i<8;i++)g.at(O,[0,0,i*PI/4]).pad('mid',[.15,0,.15],.03,.045,.06,.01,.004)
  const low=b-.42
  armoured(f,[[a,b-.04,c],[a,b-.22,c],[mix([a],[x-s*.44],.3)[0],low+.06,mix([c],[z],.24)[0]],[mix([a],[x-s*.44],.7)[0],low+.04,mix([c],[z],.76)[0]],
    [x-s*.45,mix([b],[y],.12)[0]-.1,z],[x-s*.45,y-.24,z],[x-s*.38,y-.06,z],[x-s*.25,y,z],[x-s*.16,y,z]],r)
}
// Hose with steel cuffs round it. The fight version keeps it round: it hangs in the open, beside the arm.
export function armoured(f,pts,r){
  if(far(f)){f.hose('rubber',pts,r);return}
  const curve=new CatmullRomCurve3(pts.map(p=>new Vector3(...p))),n=f.lite?22:36,k=f.lite?8:12
  const m=tubeAlong(curve.getPoints(n).map(p=>p.toArray()),Array.from({length:k},(_,i)=>[r*Math.cos(i*2*PI/k),r*Math.sin(i*2*PI/k)]),{up:[0,1,0]})
  f.add('rubber',smoothShade(m,50),'line')
  const cuffs=f.lite?4:7
  for(let i=0;i<cuffs;i++){
    const t=.1+i*.8/(cuffs-1),p=curve.getPoint(t),d=curve.getTangent(t).multiplyScalar(.045)
    f.link('steel/mid',p.clone().sub(d).toArray(),p.clone().add(d).toArray(),r*1.18,.008,f.lite?10:20)
  }
}
// Forged lifting eye with its shackle, standing on y.
export function eye(f,p,k=1){
  const g=f.at(p,O,[k,k,k])
  g.hull('cast/frame','y',[[-.04,0,0,.16,.42,.04],[.05,0,0,.1,.3,.03]],.012)
  g.at([0,.13,0],[0,PI/2,0]).border('steel/mid',Array.from({length:14},(_,i)=>[.15*Math.cos(i*PI/7),.15*Math.sin(i*PI/7)]),-.045,.045,.07,.012)
  if(far(g)){g.hoop('steel/mid',[0,.26,0],'z',.2,.14,.06);return}
  // Bow shackle, leaning over.
  const s=g.at([0,.13,0],[.5,0,0]),bow=Array.from({length:9},(_,i)=>{const a=-.35+i*(PI+.7)/8;return [.135*Math.cos(a)*(1+.12*Math.sin(a)),.2+.15*Math.sin(a),0]})
  s.hose('nickel',[[.095,0,0],...bow,[-.095,0,0]],.034)
  s.link('nickel',[-.16,0,0],[.16,0,0],.036,.008,18)
  for(const e of [-1,1])s.disk('nickel',[e*.1,0,0],'x',.062,.05,.012,18)
  s.disk('cast/frame',[.175,0,0],'x',.055,.05,.01,6)
}
// Hydraulic cylinder from p to q with its gland, ports and end cap. Draws nothing of the rod.
export function cylinder(f,p,q,r,{mat='cast/frame',ports=1}={}){
  const s=k=>mix(p,q,k),l=Math.hypot(...q.map((n,i)=>n-p[i])),e=n=>n/l
  f.link(mat,s(0),s(1-e(.08)),r,.02,32)
  f.link('steel/mid',s(1-e(.16)),q,r*1.14,.016,32);f.link('dark',s(-e(.03)),s(e(.1)),r*1.12,.02,32)
  if(far(f))return
  for(const k of [.3,.7])f.link('dark',s(k-e(.03)),s(k+e(.03)),r*1.05,.008,32)
  f.link('copper/bronze',s(1),s(1+e(.03)),r*.72,.008,24)
  if(ports)for(const k of [e(.2),1-e(.26)]){const [x,y,z]=s(k);f.disk('steel/mid',[x,y-r*1.02,z],'y',.045,.08,.01,18);f.disk('nickel',[x,y-r*1.02-.05,z],'y',.034,.04,.006,6)}
}
// Hexagon bolt on a washer, facing +z. Lighter than Forge.bolt, because a gun carries more than a hundred.
export function stud(f,x,y,z,r=.024){
  if(f.lite){if(!far(f)&&r>=.03)f.disk('cast/frame',[x,y,z+r*.4],'z',r*1.3,r,0,6);return}
  f.disk('cast/frame',[x,y,z+r*.1],'z',r*1.36,r*.44,r*.1,12);f.disk('steel/mid',[x,y,z+r*.6],'z',r,r*.7,r*.14,6)
}
// A ring of them on a flange, and a list.
export const ringOf=(f,[x,y,z],r,n,b=.026,a0=0)=>{for(let i=0;i<n;i++){const a=a0+i*2*PI/n;stud(f,x+r*Math.cos(a),y+r*Math.sin(a),z,b)}}
export const bolts=(f,pts,z=0,r=.024)=>{for(const [x,y] of pts)stud(f,x,y,z,r)}
// Hand rail for the crew, along x on a face: the thing that tells how big the gun is.
export function rail(f,[x,y,z],w,h=.1,mat='steel/mid'){
  if(far(f))return
  for(const k of [-1,1])f.link(mat,[x+k*w/2,y,z-.01],[x+k*w/2,y,z+h],.017,.004,8)
  f.link(mat,[x-w/2-.025,y,z+h],[x+w/2+.025,y,z+h],.0185,.005,8)
  for(const k of [-1,1])f.disk('cast/frame',[x+k*w/2,y,z+.008],'z',.034,.024,.005,10)
}
// Maker's plate with rows of small print.
export function plaque(f,[x,y,z],w=.2,h=.13){
  if(far(f))return
  f.pad('nickel',[x,y,z+.003],w,h,.012,.012,.003)
  for(let i=0;i<4;i++)f.pad('ink',[x-(i%2)*w*.12,y+h*(.3-i*.2),z+.011],w*(.78-(i%2)*.24),h*.075,.005,.002,.0008)
  for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]])f.disk('steel/mid',[x+a*w*.45,y+b*h*.4,z+.011],'z',.007,.008,.001,8)
}
// The counter: one lamp for each shot along x, in a deep steel channel. The shutter is a part of its own that
// slides over one more lamp with every shot: give its joint `move` along the channel with the signal `used`.
export const LAMP=.19
export function counter(f,n,{h=.15,pitch=LAMP}={}){
  const w=n*pitch
  f.plate('dark','z',shape(w+.1,h+.12,.03),-.05,.012,.008)
  for(let i=0;i<n;i++){
    const x=(i-(n-1)/2)*pitch
    f.pad('hot',[x,0,.016],pitch-.072,h*.74,.03,.018,.006)
    if(!far(f))f.border('cast/frame',shape(pitch-.027,h,.03).map(([u,v])=>[u+x,v]),.008,.034,.016,.004)
  }
}
export function shutter(f,n,{h=.15,pitch=LAMP}={}){
  const w=n*pitch,x=w
  f.pad('cast/frame',[x,0,.062],w,h+.03,.028,.02,.006)
  if(far(f))return
  for(let i=0;i<n;i++)f.pad('hazard',[x+(i-(n-1)/2)*pitch,0,.077],pitch*.7,h*.24,.006,.006,.001)
  f.pad('steel/mid',[x-w/2+.02,0,.09],.03,h*.7,.05,.008,.004)
}
export const rails=(f,n,{h=.15,pitch=LAMP}={})=>{for(const k of [-1,1])f.pad('steel/mid',[n*pitch/2,k*(h/2+.045),.045],n*pitch*2+.07,.045,.08,.012,.006)}
