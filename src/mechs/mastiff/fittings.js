// Small assemblies that Mastiff uses more than once.
import {O, shape} from '../../mech/forge.js'
import {pin} from '../../mech/fittings.js'

// An outline scaled about its own middle.
export function taper(p,k,dx=0,dy=0){
  const n=p.length,[x,y]=p.reduce((s,q)=>[s[0]+q[0]/n,s[1]+q[1]/n],[0,0])
  return p.map(q=>[x+(q[0]-x)*k+dx,y+(q[1]-y)*k+dy])
}
// An inspection hatch: gasket, lid and corner bolts.
export function hatch(f,w,h,{mat='armor',c=.18,out=.035,bolts=.02}={}){
  const k=Math.min(w,h)*c,p=shape(w,h,k)
  f.panel(mat,p,-.05,out,.022,.026,.009)
  if(bolts)pin(f,[[-1,-1],[1,1],[-1,1],[1,-1]].map(([a,b])=>[a*(w/2-k*.55-.035),b*(h/2-k*.55-.035)]),out,bolts)
  return f.at([0,0,out])
}
// A shotgun shell as big as an oil drum, standing on its brass base along +Y.
export function round(f,r=.15,h=.74){
  f.turn('brass',O,'y',[[r*.4,0],[r*1.12,0],[r*1.12,h*.05],[r*.98,h*.07],[r*1.02,h*.1],[r*1.02,h*.3],[r*.6,h*.31]],24)
  f.turn('shot',O,'y',[[r*.5,h*.29],[r*.97,h*.3],[r*.97,h*.9],[r*.84,h*.98],[r*.4,h]],24)
  f.disk('nickel',[0,-.004,0],'y',r*.36,.02,.004,16)
}
