import {O, shape} from '../../mech/forge.js'
import {nozzle} from '../../mech/fittings.js'

// The right side is a mirror image. In this frame, writing still reads forwards there.
export const text=f=>f.world.determinant()<0?f.flip(-1):f
// A plain round cover, for the places where a full hub would be lost.
export function boss(f,p,r,mat='mid'){
  const q=f.round(p).at(p,[0,0,0],[r,r,r])
  q.disk('dark',[0,0,-.1],'z',1,.34,.04,24);q.hoop(mat,[0,0,.06],'z',.94,.66,.17,.03,24)
  q.disk('frame',[0,0,.06],'z',.5,.22,.04,16);q.disk('nickel',[0,0,.18],'z',.24,.06,.012,6)
}
// The bracket that holds one end of a ram. x is its pin.
export function clevis(f,p,r=.14){
  const q=f.at(p)
  for(const k of [-1,1])q.pad('mid',[k*r*1.35,0,0],r*.5,r*2.5,r*2.4,r*.5,.012)
  q.disk('bronze',[0,0,0],'x',r*.6,r*3.8,.01,16)
}
// A thruster bell on its neck.
export function thruster(f){
  f.disk('frame',[0,0,-.3],'z',.4,.5,.03,36)
  if(!f.lite)return nozzle(f,.98)
  f.disk('dark',[0,0,-.08],'z',.47,.39,.03,24);f.disk('gap',[0,0,.12],'z',.29,.08,0,16);f.disk('frame',[0,0,.17],'z',.095,.17,0,8)
  f.turn('frame',O,'z',[[.4,.08],[.405,.24],[.468,.47],[.45,.5],[.39,.5],[.336,.34],[.27,.07]],22);f.hoop('nickel',[0,0,.466],'z',.486,.43,.038,0,22)
}
// What tells the eye how big it is. Every one of these is made for a person 1.8 m tall.
export function rungs(f,n,w=.42,step=.3){
  for(let i=0;i<n;i++){
    const q=f.at([0,i*step,0]);q.link('nickel',[-w/2,0,.13],[w/2,0,.13],.018)
    if(!f.lite)for(const k of [-1,1])q.link('nickel',[k*w/2,0,-.03],[k*w/2,0,.14],.018)
  }
}
export function rail(f,points,h=.2){
  points.forEach((p,i)=>{
    const top=[p[0],p[1]+h,p[2]];f.link('frame',p,top,.016)
    if(i)f.link('frame',[points[i-1][0],points[i-1][1]+h,points[i-1][2]],top,.018)
  })
}
// A round hatch, .6 m across, with a wheel, hinges and a handle.
export function hatch(f){
  f.hoop('dark',[0,0,.02],'z',.36,.29,.07,.012,32);f.disk('armor',[0,0,.03],'z',.3,.08,.016,32)
  f.hoop('nickel',[0,0,.13],'z',.12,.095,.025,.006,24);for(let i=0;i<3;i++){const a=i*Math.PI/1.5+.5;f.link('nickel',[0,0,.12],[.11*Math.cos(a),.11*Math.sin(a),.13],.012)}f.disk('frame',[0,0,.09],'z',.04,.08,.006,12)
  for(const y of [-.12,.12]){f.pad('frame',[.35,y,.05],.14,.07,.06,.02,.006);f.disk('nickel',[.4,y,.075],'y',.022,.09,.004,10)}
}
// A door in the plate for the ground crew, w by h. Its hinges are on the inside edge, its handle on the other.
export function door(f,w,h,mat='armor'){
  f.panel(mat,shape(w,h,.05),-.05,.034,.022,.026,.009)
  for(const y of [-.27,.27])f.pad('frame',[-w/2+.015,y*h,.036],.07,h*.2,.05,.012,.005)
  if(f.crowd)return
  f.pad('gap',[w/2-.1,0,.032],.08,.2,.014,.02,.003);f.link('nickel',[w/2-.1,-.075,.052],[w/2-.1,.075,.052],.012)
  for(const y of [-1,1])f.bolt(w/2-.09,y*(h/2-.08),.034,.022)
}
// A pressed panel: two crossed ribs keep a large thin plate from drumming.
export function pressed(f,w,h,mat='armor'){
  f.panel(mat,shape(w,h,.07),-.05,.03,.022,.026,.009)
  const a=Math.atan2(h-.24,w-.24),l=Math.hypot(w-.24,h-.24)
  for(const k of [-1,1])f.at([0,0,.03],[0,0,k*a]).pad(mat,O,l,.085,.05+.004*k,.035,.014)
  if(!f.lite)f.disk('frame',[0,0,.05],'z',.06,.03,.008,16)
}
// The joint between two welded plates, as a dark line through the points.
export function seam(f,...points){
  if(f.crowd)return
  for(let i=1;i<points.length;i++){
    const [a,b]=[points[i-1],points[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[(a[1]-b[1])/l*.011,(b[0]-a[0])/l*.011],z=.006+.001*(i%2)
    f.plate('gap','z',[[a[0]-n[0],a[1]-n[1]],[b[0]-n[0],b[1]-n[1]],[b[0]+n[0],b[1]+n[1]],[a[0]+n[0],a[1]+n[1]]],-.04-z,z,.0004,'seam')
  }
}
// A filler neck with its cap and a bar to turn it.
export function filler(f,r=.13){
  f.disk('dark',[0,0,.0],'z',r*1.35,.05,.012,20);f.disk('mid',[0,0,.045],'z',r,.07,.014,16);f.pad('frame',[0,0,.09],r*1.5,r*.36,.05,.014,.008)
}
// A towing eye on a welded foot.
export function eye(f,r=.12){
  f.pad('frame',[0,0,.02],r*2.2,r*2.6,.05,.03,.01);f.hoop('nickel',[0,0,r*.9],'x',r,r*.6,r*.42,.01,20)
}
