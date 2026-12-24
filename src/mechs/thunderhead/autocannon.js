// The autocannon: a drum of eight shells that turns one notch for each shot, with a barrel over its highest and one
// over its lowest chamber. The two take turns. Each slides back against its own spring and drives a piston out behind.
// The format is in src/arsenal/README.md, and what moves it in src/armory/items/autocannon.js
import {O, PI, PAINT, shape, pipe, stud, ringOf, bolts, rail, stencil, shoe, handle, far, Shell, slab, edges} from '../../arsenal/gunsmith.js'
import {box, chute, eye, grab} from './kit.js'

const {sin,cos}=Math
// The line of the gun is the axis of the drum. SPREAD is how far the barrels lie above and below it.
const X=-.9,SPREAD=.3,TIP=3.95
export const CHAMBERS=8,BACK=.42            // metres that a barrel slides back
const REAR=-1.5,DRUM=[-.5,.6],HOUSE=[.7,1.2],MOUTH=1.46,COLLAR=2.4
const L='light',A='armor',S='steel/mid',C='cast/frame',D='dark'
const SIDES={upper:1,lower:-1},COILS=3,TURNS=2
const tube=(f,mat,p,n,sides)=>{
  if(!far(f))return pipe(f,mat,p,n,sides)
  const r=Math.max(...p.map(q=>q[0])),z=p.map(q=>q[1]),a=Math.min(...z),b=Math.max(...z)
  return f.disk(mat,[0,0,(a+b)/2],'z',r,b-a,0,6)
}

function body(f,fit){
  const g=f.at([X,0,0])
  shoe(f,-.4)
  // Breech block, which closes the drum behind and holds both locks.
  const B=box(.42,-.56,.56,.15),h=new Shell('z',[[REAR,B.map(p=>p.map(n=>n*.86))],[REAR+.14,B],[DRUM[0]-.12,B]]),e=edges(h)
  h.piece(g,'graphite',REAR,DRUM[0]-.12,{bevel:.03})
  // Two straps and a wall on the arm side carry the front housing. The outer side stays open, so that the drum shows.
  for(const k of [-1,1])g.hull(L,'z',[[DRUM[0]-.3,0,k*.63,.5,.17,.06],[DRUM[1]+.22,0,k*.63,.5,.17,.06]],.02)
  g.hull(C,'z',[[DRUM[0]-.2,.52,0,.12,1.02,.05],[DRUM[1]+.2,.52,0,.12,1.02,.05]],.014)
  const F=box(.45,-.7,.7,.2)
  g.hull(L,'z',[[HOUSE[0],0,0,0,0,F],[HOUSE[1]-.1,0,0,0,0,F],[HOUSE[1],0,0,0,0,F.map(p=>p.map(n=>n*.9))]],.024)
  for(const k of [-1,1]){
    const b=g.at([0,k*SPREAD,0])
    tube(b,C,[[.175,HOUSE[1]-.05],[.275,HOUSE[1]-.05],[.275,HOUSE[1]+.06],[.25,HOUSE[1]+.09],[.25,MOUTH-.03],[.235,MOUTH],[.175,MOUTH]],28,10)
    // Where the piston of this barrel comes out behind.
    tube(b,D,[[.125,REAR-.12],[.2,REAR-.12],[.215,REAR-.09],[.215,REAR+.1],[.125,REAR+.1]],24,10)
  }
  if(fit){
    const [a,b,c]=fit.feed
    chute(f,[[a-.02,b,c],[a-.24,b+.02,c-.02],[-.3,b+.3,c+.12],[-.36,.72,-.62],[X+.3,.8,-.34]],11,.28,.14)
    f.disk(D,[a-.03,b,c],'x',.17,.1,.014,24)
    handle(f,fit,-.46)
  }else chute(f,[[X+.3,.8,-.34],[-.4,.74,-.8],[-.42,.3,-1.3]],6)
  // The feed box: shells come down into the chamber that has just fired.
  g.hull('graphite','y',[[.66,.12,-.02,.56,.8,.08],[.86,.14,-.04,.5,.7,.08],[.94,.14,-.04,.4,.58,.08]],.018)
  if(far(f))return
  g.at([.14,.945,-.04]).pad(S,O,.24,.5,.03,.03,.006,'y')
  // Sight on the front housing, and the eye for the crane.
  const q=g.at([0,.84,.92]);q.pad('graphite',O,.26,.24,.36,.05,.014);q.lens([0,0,.185],.085);q.pad('mid',[0,.14,.05],.31,.055,.44,.02,.008)
  eye(g.at([0,.61,-1.05]),1.3)
  // Outer side of the breech block: vent, step and stencils.
  const out=h.on(g,e.in,-1.02,.5)
  out.panel(A,shape(.62,.74,.12),-.05,.034,.024,.028,.01);out.grille([0,.1,.034],.42,.36,4,'mid',.05)
  stencil(out,'HE',[0,-.21,.036],.17,'stencil');if(!f.lite)bolts(out,[[-.25,.3],[.25,.3],[-.25,-.3],[.25,-.3]],.034,.026)
  h.on(g,e.up,-1.05,.5).pad(L,[0,0,.03],.5,.62,.08,.09,.02)
  grab(h.on(g,e.in,-.76,.5),[0,-.26,.1],[0,.26,.1])
  // The front plate, with the ring nuts of the housing, and the paint of the house.
  bolts(g.at([0,0,HOUSE[1]]),[[-.33,0],[.33,0],[-.33,.44],[.33,.44],[-.33,-.44],[.33,-.44]],.0,.036)
  const cheek=g.at([-.45,0,(HOUSE[0]+HOUSE[1])/2-.05],[0,-PI/2,0]);cheek.slash(-.05,0,.004,.05,.34,'ivory',3)
  for(const k of [-1,1])for(const z of [DRUM[0]-.2,DRUM[1]+.12])for(const x of [-.17,.17])stud(g.at([x,k*.716,z],[-k*PI/2,0,0]),0,0,0,.03)
}

// The spine that guides both barrels, with two rings at its end. A hit bends it, and the barrels with it.
function yoke(f){
  const g=f.at([X,0,0])
  g.hull(C,'z',[[HOUSE[1]-.02,0,0,.26,.13,.03],[2.86,0,0,.2,.11,.03]],.012)
  for(const k of [-1,1])tube(g.at([0,k*SPREAD,0]),C,[[.17,2.74],[.235,2.74],[.25,2.76],[.25,2.88],[.235,2.9],[.17,2.9]],26,10)
  for(const k of [-1,1])g.pad(C,[k*.15,0,2.82],.1,.36,.13,.03,.01)
}

// The drum. Its rear half is a plain ring with the feet of the shells, its front half is cut like that of a revolver.
function drum(f){
  const g=f.at([X,0,0]),[a,b]=DRUM,mid=a+.42,turn=2*PI/CHAMBERS
  const arc=(r,deg,k)=>{const t=k*turn+deg*PI/180;return [r*cos(t),r*sin(t)]}
  if(far(f)){g.disk(S,[0,0,(a+b)/2],'z',.5,b-a,0,8);return}
  const cut=Array.from({length:CHAMBERS},(_,k)=>[arc(.5,-14,k),arc(.505,0,k),arc(.5,14,k),arc(.435,18.5,k),arc(.435,26.5,k)]).flat()
  g.disk(C,[0,0,(a+.1+mid)/2],'z',.51,mid-a-.1,.02,40)
  g.plate(S,'z',cut,mid-.01,b,.014)
  g.disk(D,[0,0,a+.06],'z',.46,.1,.012,32);g.disk('nickel',[0,0,b+.03],'z',.12,.08,.014,20)
  for(let k=0;k<CHAMBERS;k++){
    const [x,y]=arc(SPREAD,0,k),r=g.at(O,[0,0,k*turn])
    g.disk('brass',[x,y,a-.02],'z',.108,.1,.014,18)
    if(!f.lite){g.disk('nickel',[x,y,a-.07],'z',.034,.02,.004,10);g.disk('bore',[x,y,b],'z',.09,.02,.003,16)}
    r.pad('bore',[.503,0,b-.36],.02,.075,.42,.03,.003);r.pad('brass',[.5,0,b-.36],.03,.05,.38,.02,.006)
    r.at([.51,0,a+.25]).pad('nickel',O,.06,.1,.12,.02,.01)
  }
}

// A barrel with what slides along with it, and the coils of its spring in groups that close up one after the other.
const barrel=k=>f=>{
  const g=f.at([X,k*SPREAD,0]),bevel=b=>f.lite?0:b
  g.turn(S,O,'z',[[.08,HOUSE[0]+.1],[.16,HOUSE[0]+.12],[.16,COLLAR-.02],[.245,COLLAR],[.245,COLLAR+.12],[.215,COLLAR+.16],[.172,COLLAR+.19],[.165,3.24]],30)
  tube(g,S,[[.108,3.2],[.165,3.2],[.165,TIP-.05],[.15,TIP-.03],[.108,TIP-.03]],32,12)
  // Muzzle brake: three baffles between two bars. The blast goes out sideways, so that the barrel comes back.
  g.disk('bore',[0,0,TIP-.1],'z',.12,.02,.003,20)
  for(const y of [-.18,.18])g.hull('scorched','z',[[3.2,0,y*.85,.32,.09,.03],[TIP-.06,0,y,.42,.08,.03]],bevel(.012))
  g.plate(C,'z',shape(.48,.42,.11),3.16,3.3,bevel(.02))
  if(!far(f))g.plate('scorched','z',shape(.56,.44,.12),3.5,3.61,bevel(.02))
  g.border('scorched',shape(.62,.46,.13),TIP-.15,TIP,.1,bevel(.022))
  if(!far(f))ringOf(g.at([0,0,COLLAR+.13]),O,.19,8,.02)
}
// The piston that it drives out behind.
const rod=k=>f=>{
  const g=f.at([X,k*SPREAD,0])
  tube(g,'chrome',[[.02,REAR+.05],[.115,REAR+.05],[.115,REAR-.2],[.09,REAR-.225],[.02,REAR-.225]],24,10)
  if(!far(f))g.disk('hazard',[0,0,REAR-.17],'z',.121,.045,.008,24)
}
const spring=(k,i)=>f=>{
  const g=f.at([X,k*SPREAD,0]),long=(COLLAR-MOUTH)/COILS,z=MOUTH+i*long
  if(f.crowd){g.disk('graphite',[0,0,z+long/2],'z',.2,long,0,6);return}
  // Whole turns, so that the groups meet on the side of the arm, where nobody sees the joint.
  const wound=g.at([0,0,z],[PI/2,0,0]),steps=f.lite?16:11
  wound.hose('nickel',Array.from({length:steps+1},(_,n)=>{const u=-.04+1.08*n/steps,a=(i+u)*2*PI*TURNS;return [.2*cos(a),u*long,.2*sin(a)]}),.042)
}

const sides=Object.entries(SIDES),coils=Array.from({length:COILS},(_,i)=>i)
export default {
  id:'autocannon',name:'Autocannon',aim:{rate:2.1},family:'stream',shots:null,kick:2.2,mass:5,hp:170,
  finishes:{...PAINT,
    light:[0x675d47,.22,.6],armor:[0x423a2e,.28,.58],ivory:[0xa89e85,.1,.62],mid:[0x55514a,.5,.46],frame:[0x3f3d3c,.62,.42],graphite:[0x35342f,.5,.46],dark:[0x292724,.53,.44],
    brass:[0xa87f3c,.82,.33],scorched:[0x2a2629,.8,.38],bore:[0x040405,.1,.95]
  },
  weapon:{kind:'shell',round:'slug',damage:12.5,cooldown:.95,burst:4,gap:.17,speed:200,range:110,heat:12,spread:.007,shove:.07,kick:.16},
  muzzle:sides.map(([,k])=>[X,k*SPREAD,TIP]),tip:'yoke',
  joints:{
    yoke:{at:[X,0,HOUSE[1]]},drum:{at:[X,0,0],turn:{z:{notch:-2*PI/CHAMBERS,jam:-2*PI}}},
    ...Object.fromEntries(sides.flatMap(([name])=>[[name,{parent:'yoke',at:[X,0,0],move:{z:{[name]:-BACK}}}],[name+'rod',{at:[X,0,0],move:{z:{[name]:-BACK}}}],
      ...coils.map(i=>[name+i,{parent:'yoke',at:[X,0,0],move:{z:{[name]:-BACK*(i+.5)/COILS}}}])]))
  },
  signals:Object.fromEntries(['upper','lower','notch'].map(name=>[name,level=>level(name)])),
  parts:{
    body:{draw:body,hit:[{box:[[X,.02,-.15],[1,1.42,2.7]]}]},yoke:{joint:'yoke',draw:yoke},drum:{joint:'drum',draw:drum},
    ...Object.fromEntries(sides.flatMap(([name,k])=>[[name,{joint:name,draw:barrel(k),hit:[{capsule:[[X,k*SPREAD,HOUSE[1]],[X,k*SPREAD,TIP-.15]],r:.22}]}],[name+'rod',{joint:name+'rod',draw:rod(k)}],
      ...coils.map(i=>[name+i,{joint:name+i,draw:spring(k,i)}])]))
  }
}
