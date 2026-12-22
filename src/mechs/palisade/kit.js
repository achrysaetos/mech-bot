// Palisade's own drawing tools. Its armour is a wall of stakes: tall planks with pointed ends, held
// together by dark straps.
import {slab} from '../../mech/plating.js'

export const L='light',A='armor',B='white',M='mid',F='frame',D='dark',G='graphite'

// A stake: width, bottom, top. `tip` and `foot` are the heights of the points at the two ends. `shoe`
// paints the bottom end in another finish. `line` paints a thin stripe that follows the points.
export function stake(f,mat,w,y0,y1,{tip=0,foot=0,t=.24,c=.07,shoe=null,shod=.1,rib=true,line=null}={}){
  const h=w/2,low=y0+foot+shod,gap=.02
  const head=tip?[[h,y1-tip],[0,y1],[-h,y1-tip]]:[[h,y1],[-h,y1]],tail=foot?[[-h,y0+foot],[0,y0],[h,y0+foot]]:[[-h,y0],[h,y0]]
  slab(f,mat,[...(shoe?[[-h,low+gap],[h,low+gap]]:tail),...head],{t,c})
  if(shoe)slab(f,shoe,[...tail,[h,low-gap],[-h,low-gap]],{t,c:Math.min(c,.055)})
  if(rib)f.pad(D,[0,(y0+y1)/2,-t-.04],w*.52,(y1-y0)*.86-(tip+foot)*.5,.14,.05,.012)
  if(line)for(const [y,p,k] of [[y1,tip,1],[y0,shoe?0:foot,-1]])if(p)point(f,[-h,y-k*p],[0,y],[h,y-k*p],c+.045,k,line)
}
// Two bars that follow a point, `d` inside its edges.
function point(f,a,b,c,d,k,mat,w=.05){
  const y=(x,p)=>p[1]+(b[1]-p[1])*(x-p[0])/(b[0]-p[0]),drop=p=>d*Math.hypot(b[0]-p[0],b[1]-p[1])/Math.abs(b[0]-p[0])
  for(const p of [a,c]){
    const s=Math.sign(b[0]-p[0]),x0=p[0]+s*d,x1=b[0]-s*.014,q=drop(p)
    f.plate(mat,'z',[[x0,y(x0,p)-k*q],[x1,y(x1,p)-k*q],[x1,y(x1,p)-k*(q+w*1.15)],[x0,y(x0,p)-k*(q+w*1.15)]],-.003,.006,.001,'inlay')
  }
}
// The mech's number, set closer than code() sets a 1.
export function number(f,x,y,z,h){f.code(x-.15*h,y,z,h,'ivory','3');f.code(x+.15*h,y,z,h,'ivory','1')}
// A strap that binds a stake: a bar across it with two heavy bolts.
export function strap(f,y,w,h,r){
  f.pad(F,[0,y,.035],w,h,.13,.045,.012)
  for(const s of [-1,1])f.bolt(s*w*.32,y,.1,r)
}
// Arrow slit: a narrow upright lamp in a dark reveal. Only the chest has bright ones.
export function slit(f,x,y,z,h,w=.05,mat='ember'){
  f.pad(D,[x,y,z],w*3.4,h+w*3.4,.07,w*1.2,.01)
  f.pad('gap',[x,y,z+.032],w*2.1,h+w*2,.02,w*.7,.004)
  f.pad(mat,[x,y,z+.042],w,h,.02,w*.4,.004)
}
// Two painted arrowheads, one above the other.
export function chevrons(f,x,y,z,w){
  for(const i of [0,1])for(const s of [-1,1])f.at([x,y+i*w*.42,z]).plate('ivory','z',[[s*.012*w,w*.36],[s*w*.5,0],[s*w*.5,-w*.2],[s*.012*w,w*.16]],-.002,.004,.0008,'inlay')
}
