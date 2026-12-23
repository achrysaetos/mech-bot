// Small things that every plate of this mech uses.
import {O, PI, shape} from '../../mech/forge.js'

// Outline of a box with cut corners: half width, from y0 to y1.
export const box=(w,y0,y1,c)=>[[-w+c,y1],[-w,y1-c],[-w,y0+c],[-w+c,y0],[w-c,y0],[w,y0+c],[w,y1-c],[w-c,y1]]
export const pins=(f,points,z=0,r=.026,mat)=>{for(const [x,y] of points)f.bolt(x,y,z,r,mat)}
// A bolted cover with a vent, the standard hatch of this mech.
export function hatch(f,w,h,{mat='armor',rows=0,c=.1,z=.034,bolts=true}={}){
  f.panel(mat,shape(w,h,c),-.05,z,.022,.026,.009)
  if(rows)f.grille([0,0,z],w*.66,h*.62,rows,'mid',.05)
  if(bolts)pins(f,[[-w/2+.075,h/2-c],[w/2-.075,h/2-c],[-w/2+.075,c-h/2],[w/2-.075,c-h/2]],z,.02)
}
// An armour plate that stands clear of what it covers, on four posts.
export function spaced(f,draw,posts,gap=.16){
  for(const [x,y] of posts){f.disk('dark',[x,y,-gap-.04],'z',.075,gap*2,.01,16);f.bolt(x,y,0,.042)}
  draw(f)
}
// A lifting eye welded to a deck.
export function eye(f,k=1){
  const g=f.at(O,O,[k,k,k])
  g.pad('mid',[0,0,.02],.2,.12,.06,.03,.008)
  g.at([0,0,.1],[PI/2,0,0]).hoop('frame',O,'z',.1,.055,.045,.01,20)
}
// Links of spare track, hung side by side as extra armour.
export function links(f,n,w=.36,h=.44){
  for(let i=0;i<n;i++){
    const g=f.at([(i-(n-1)/2)*(w+.035),0,0])
    g.plate('graphite','z',shape(w,h,.05),-.04,.05,.012)
    for(const x of [-.27,.27])g.pad('frame',[x*w,0,.06],w*.2,h*.86,.09,.025,.01)
    g.pad('mid',[0,0,.085],w*.24,h*.34,.13,.03,.014)
    for(const y of [-.36,.36])g.disk('dark',[0,y*h,.045],'x',.045,w*.94,.008,14)
  }
}
