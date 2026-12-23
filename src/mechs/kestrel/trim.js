// Small things that people use: they give Kestrel its size. Everything faces +z of the frame it is
// drawn in and stands on z = 0, unless a comment says otherwise. Metres.
import {O, shape} from '../../mech/forge.js'

// A grab bar for a gloved hand, along x.
export function handle(f,p=O,w=.4,{r=.017,out=.085,mat='nickel'}={}){
  if(f.lite)return
  const h=f.at(p),x=w/2
  for(const s of [-1,1]){h.pad('frame',[s*x,0,.01],.07,.07,.02,.014,.004);h.link(mat,[s*x,0,.012],[s*x,0,out],r)}
  h.link(mat,[-x-r,0,out],[x+r,0,out],r)
}
// Climbing rungs up +y, one step every 32 cm.
export function rungs(f,p,n,{w=.38,pitch=.32}={}){for(let i=0;i<n;i++)handle(f,[p[0],p[1]+i*pitch,p[2]],w,{out:.11,r:.02})}
// A bolted lifting eye. The hole runs along x.
export function eye(f,p=O,r=.075,mat='frame'){
  const e=f.at(p)
  e.pad(mat,[0,0,.012],r*2.5,r*3,.024,r*.4,.005)
  e.hoop(mat,[0,0,r*1.05],'x',r,r*.52,r*.62,.006,20)
}
// A shackle for towing: the pin along x, the bow hanging down.
export function shackle(f,p=O,w=.24,mat='nickel'){
  const e=f.at(p),r=w*.11
  for(const s of [-1,1])e.pad('frame',[s*w*.33,0,w*.3],w*.14,w*.72,w*.6,w*.05,.006)
  e.link(mat,[-w*.56,0,w*.36],[w*.56,0,w*.36],r*1.1)
  e.hose(mat,[[-w*.2,-w*.02,w*.36],[-w*.27,-w*.5,w*.38],[0,-w*.84,w*.4],[w*.27,-w*.5,w*.38],[w*.2,-w*.02,w*.36]],r)
}
// A hinge along x: leaf, knuckles and pin.
export function hinge(f,p=O,w=.34,mat='frame'){
  const h=f.at(p),n=5
  h.pad(mat,[0,-.045,.01],w,.075,.02,.012,.004)
  for(let i=0;i<n;i++)h.disk(i%2?'nickel':mat,[(i-(n-1)/2)*w/n,0,.03],'x',.03,w/n*.92,.004,12)
  for(const s of [-1,1])h.bolt(s*w*.34,-.052,.02,.012)
}
// A toggle latch, along y.
export function latch(f,p=O,k=1){
  const h=f.at(p,O,[k,k,k])
  h.pad('frame',[0,-.06,.012],.09,.1,.024,.014,.004)
  h.pad('nickel',[0,.02,.04],.05,.16,.02,.012,.004)
  h.disk('nickel',[0,-.06,.04],'x',.02,.1,.004,10)
  h.pad('frame',[0,.11,.014],.08,.05,.028,.01,.004)
}
// A bolted service hatch with a seam, hinges at the top and two latches below. `code` is a stencil.
export function hatch(f,p,w,h,{mat='armor',bolts=true,c=.12,t=.03,grab=true}={}){
  const g=f.at(p),o=shape(w,h,c*Math.min(w,h)/.5)
  g.panel(mat,o,-.05,t,.016,.026,.007)
  if(f.lite)return g
  for(const s of [-1,1]){hinge(g,[s*w*.28,h/2+.006,.004],Math.min(.22,w*.3));latch(g,[s*w*.3,-h/2+.045,t],.8)}
  if(grab)handle(g,[0,-h*.24,t],Math.min(.3,w*.4),{out:.07})
  if(bolts)for(const s of [-1,1])for(const y of [-.12,.24])g.bolt(s*(w/2-.055),y*h,t,.014)
  return g
}
// A row of bolts from a to b, both included.
export function boltline(f,a,b,n,r=.022,mat){for(let i=0;i<n;i++){const u=n>1?i/(n-1):.5;f.bolt(...a.map((v,k)=>v+(b[k]-v)*u),r,mat)}}
// A weld bead along points.
export function weld(f,pts,r=.014,mat='frame'){if(!f.lite)for(let i=1;i<pts.length;i++)f.link(mat,pts[i-1],pts[i],r,.002,6)}
// A cable with clips that hold it down at the points in between.
export function cable(f,pts,r=.028,mat='rubber'){
  f.hose(mat,pts,r)
  if(!f.lite)for(const p of pts.slice(1,-1))f.at(p).pad('nickel',O,r*3.4,r*1.5,r*2.5,r*.4,.004)
}
// An armoured sight block: a dark window under a hood.
export function periscope(f,p=O,w=.3,h=.13){
  const g=f.at(p)
  g.hull('frame','z',[[0,0,0,w*1.24,h*1.7,.03],[.08,0,.004,w*1.2,h*1.6,.03],[.12,0,.012,w*1.08,h*1.3,.03]],.008)
  g.pad('gap',[0,0,.122],w,h,.012,.02,.003);g.pad('glass',[0,0,.128],w*.92,h*.8,.01,.014,.003)
  g.at([0,h*.86,.13],[.18,0,0]).pad('mid',O,w*1.26,.02,.16,.004,.004)
}
// A work lamp in a cage. It is off.
export function floodlight(f,p=O,r=.1){
  const g=f.at(p)
  g.turn('frame',O,'z',[[r*.5,0],[r*.95,.05],[r*1.1,.12],[r*1.1,.17],[r*.96,.17],[r*.9,.13]],20)
  g.disk('nickel',[0,0,.135],'z',r*.92,.012,.003,20);g.disk('ivory',[0,0,.143],'z',r*.8,.008,.002,20)
  for(const s of [-1,0,1])g.link('dark',[s*r*.5,-r*Math.sqrt(1-s*s*.25),.178],[s*r*.5,r*Math.sqrt(1-s*s*.25),.178],.008)
}
// A riveted data plate.
export function placard(f,p=O,w=.24,h=.15){
  if(f.lite)return
  const g=f.at(p)
  g.pad('nickel',[0,0,.004],w,h,.008,.012,.002)
  for(let i=0;i<4;i++)g.pad('dark',[-w*.06*(i%2),h*(.28-i*.18),.0095],w*(.72-.12*(i%2)),h*.07,.004,.002,.0008)
}
// Black and yellow stripes where a crew must not stand. On a strip w wide and h high.
export function hazard(f,p,w,h,{mat='amber'}={}){
  const g=f.at(p),n=Math.max(2,Math.round(w/(h*1.7)))
  g.pad('dark',[0,0,.002],w,h,.006,.004,.001)
  for(let i=0;i<n;i++){const x=(i-(n-1)/2)*w/n,a=w/n*.24,k=h*.34;g.plate(mat,'z',[[x-a-k*.6,-k],[x+a-k*.6,-k],[x+a+k*.6,k],[x-a+k*.6,k]],.004,.008,.0008,'inlay')}
}
// A pipe union: a flange with bolts round it, on the end of a line. Faces +z.
export function flange(f,p=O,r=.07,mat='nickel'){
  const g=f.at(p)
  g.disk('frame',[0,0,.012],'z',r*1.55,.024,.004,20);g.disk(mat,[0,0,.045],'z',r,.05,.006,6)
  if(!f.lite)for(let i=0;i<6;i++){const a=i*Math.PI/3+.3;g.bolt(r*1.28*Math.cos(a),r*1.28*Math.sin(a),.024,.012)}
}
// Stencilled numbers, h tall and centred on p. The gaps are the bridges of the stencil.
const HALF=[[.035,.5],[.16,.5],[.28,.38],[.28,-.38],[.16,-.5],[.035,-.5],[.035,-.35],[.1,-.35],[.13,-.32],[.13,.32],[.1,.35],[.035,.35]]
const DIGITS={
  0:[HALF,HALF.map(([x,y])=>[-x,y])],
  1:[[[-.04,-.5],[.13,-.5],[.13,.5],[.02,.5],[-.16,.36],[-.16,.22],[-.04,.27]]],
  2:[[[-.28,.22],[-.28,.38],[-.16,.5],[.16,.5],[.28,.38],[.28,.1],[.06,-.14],[-.05,-.04],[.13,.15],[.13,.31],[.09,.35],[-.09,.35],[-.13,.31],[-.13,.22]],
    [[-.1,-.1],[.01,-.2],[-.12,-.35],[.28,-.35],[.28,-.5],[-.3,-.5],[-.3,-.33]]],
  4:[[[-.31,-.3],[-.31,-.15],[-.02,.5],[.14,.5],[-.15,-.15],[0,-.15],[0,-.3]],[[.07,-.5],[.07,.12],[.22,.12],[.22,-.15],[.31,-.15],[.31,-.3],[.22,-.3],[.22,-.5]]],
  5:[[[-.29,.03],[-.29,.5],[.27,.5],[.27,.35],[-.13,.35],[-.13,.17],[-.03,.17],[-.03,.03]],
    [[.05,.17],[.17,.17],[.31,.03],[.31,-.36],[.17,-.5],[-.17,-.5],[-.3,-.37],[-.3,-.2],[-.14,-.2],[-.14,-.33],[.14,-.33],[.14,0],[.05,.03]]],
  7:[[[-.28,.5],[.28,.5],[.28,.35],[-.28,.35]],[[.28,.29],[.28,.2],[.035,-.5],[-.13,-.5],[.105,.17],[.105,.29]]]
}
export function stencil(f,p,h,text,mat='ivory'){
  const g=f.at(p,O,[h,h,1]),wide=c=>c==='1'?.5:.74,all=[...text]
  let x=-all.reduce((n,c)=>n+wide(c),0)/2
  for(const c of all){
    x+=wide(c)/2
    for(const o of DIGITS[c])g.plate(mat,'z',o.map(([u,v])=>[u+x,v]),-.003,.004,.001,'digit')
    x+=wide(c)/2
  }
}
