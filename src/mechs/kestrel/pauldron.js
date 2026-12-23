import {Matrix4, Quaternion, Vector3} from 'three'
import {O, PI, mix, shape} from '../../mech/forge.js'
import {ccw, insetPoly} from '../../../geometry-quality-kit/procedural-mesh.js'
import {handle, eye, hatch, hinge, cable, floodlight, hazard, placard, weld} from './trim.js'

// The roof as [z, value] with straight lines between: height of the crown, outer and inner side, width
// of the folded shoulders and depth of the lips below them.
const ROOF={
  y:[[-1.62,1.2],[-.86,1.235],[1.36,.54],[1.97,.2]],
  out:[[-1.62,.74],[-.86,.86],[1,.63],[1.97,.13]],
  in:[[-1.62,-.5],[-.86,-.81],[0,-.92],[1,-.8],[1.97,-.45]],
  fold:[[-1.62,.25],[-.86,.28],[1,.25],[1.97,.15]],
  lip:[[-1.62,.3],[-.86,.25],[1,.24],[1.97,.25]]
}
// Thickness of the armour, and the width and depth of its chamfers.
const T=.1,WIDE=.07,DEEP=.045
// The shoulder motor turns round x through this point.
const AXIS=[-.247,-.033]
const read=(row,z)=>{
  const i=Math.max(1,row.findIndex(([t],k)=>t>=z||k===row.length-1)),[a,b]=[row[i-1],row[i]]
  return a[1]+(b[1]-a[1])*(z-a[0])/(b[0]-a[0])
}
// The outer face of the roof at z, from the inner lip over the crown to the outer lip.
const profile=z=>{
  const [y,out,i,k,lip]=['y','out','in','fold','lip'].map(n=>read(ROOF[n],z))
  return [[i,y-k-lip*.8],[i,y-k],[i+k*.85,y],[out-k*.95,y],[out,y-k*1.1],[out,y-k*1.1-lip]]
}
const CROWN=2,OUTER=3
// A frame on one face of the roof: z points out of the plate, y to the rear, and u runs across from 0 to 1.
function on(f,face,z,u=.5){
  const at=t=>{const p=profile(t),[a,b]=[p[face],p[face+1]];return new Vector3(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,t)}
  const p=profile(z),y=at(z-.02).sub(at(z+.02)).normalize(),x=new Vector3(p[face+1][0]-p[face][0],p[face+1][1]-p[face][1],0)
  x.addScaledVector(y,-x.dot(y)).normalize()
  const n=x.clone().cross(y)
  return f.at(at(z).toArray(),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,n)))
}
// One folded plate of the roof, open below. Its two ends are chamfered on the outside.
function fold(f,mat,z0,z1){
  const bends=Object.values(ROOF).flat().map(p=>p[0]).filter(z=>z>z0+.1&&z<z1-.1)
  const cuts=[...new Set([z0,z0+WIDE,...bends,z1-WIDE,z1])].sort((a,b)=>a-b)
  f.hull(mat,'z',cuts.map(z=>{
    const p=profile(z),low=[p[5][1],p[0][1]]
    // The same line, d deeper in the steel, with the lips cut off level.
    const sunk=d=>{const q=insetPoly([[p[0][0],-9],[p[5][0],-9],...[...p].reverse()],d).slice(2);q[0][1]=low[0];q[5][1]=low[1];return q}
    return [z,0,0,0,0,[...(z===z0||z===z1?sunk(DEEP).reverse():p),...sunk(T)]]
  }),.014,4)
}
// A flat plate of armour with its face at z = 0 and a sharp chamfer all round.
function slab(f,mat,poly,{t=T,wide=WIDE,deep=DEEP}={}){
  const p=ccw(poly)
  f.hull(mat,'z',[[-t,0,0,0,0,p],[-deep,0,0,0,0,p],[0,0,0,0,0,insetPoly(p,wide)]],.006,4)
}
// Polygons on the flank are written as [z, y].
const flank=poly=>poly.map(([z,y])=>[-z,y])

export function pauldron(f,side){
  carrier(f)
  roof(f)
  flanks(f,side)
  rear(f)
  nose(f)
}

// The frame that everything bolts to: a cheek on either side of the motor, beams across and a boom out
// to the nose.
function carrier(f){
  const under=(z,x,w,h=.1)=>[z,x,profile(z)[2][1]-T-.05-h/2,w,h,.03],inside=z=>insetPoly(ccw(profile(z)),.085)
  f.hull('dark','z',[under(-1.44,.1,.9),under(-.86,.02,1.2),under(1,-.1,1),under(1.36,-.13,.7),under(1.9,-.16,.34)],.01)
  f.plate('frame','x',[[-1.34,.7],[-.86,.72],[-.5,.6],[-.24,.42],[.62,.2],[.62,-.02],[.46,-.05],[.41,-.42],[.2,-.68],[-.27,-.68],[-.48,-.42],[-.53,-.05],[-.7,-.2],[-1.34,-.2]],.67,.76,.016)
  f.plate('frame','x',[[-.98,.6],[-.86,.7],[.95,.26],[.95,-.1],[.62,-.14],[.46,.14],[.22,.36],[-.28,.36],[-.52,.14],[-.68,-.18],[-.74,-.38],[-.98,-.3]],-.73,-.64,.016)
  f.pad('dark',[-.13,0,1.02],1.14,.4,.2,.05,.014);f.pad('dark',[-.03,.16,-1.02],1.44,.76,.2,.05,.014)
  f.hull('frame','z',[[1.05,-.1,.05,.84,.8,.08],[1.36,-.13,-.02,.66,.66,.08],[1.88,-.16,-.13,.36,.42,.06]],.018)
  // Ribs under the joints of the roof, and the bulkhead behind the cooler.
  for(const z of [0,1.18])f.hull('dark','z',[-.09,.09].map(d=>[z+d,0,0,0,0,insetPoly(ccw(profile(z+d).slice(1,5)),.085)]),0)
  f.hull('dark','z',[[-1.46,0,0,0,0,inside(-1.46)],[-1.3,0,0,0,0,inside(-1.3)]],0)
  // Feed to the lamps, along the inner cheek.
  cable(f,[[-.62,.3,-1.1],[-.76,.44,-.8],[-.76,.47,-.3],[-.76,.43,.25],[-.76,.24,.78],[-.6,.02,1.14],[-.46,-.12,1.4],[-.34,-.26,1.74]],.026)
}
function roof(f){
  // A deck to climb on, the glacis and the nose, with open joints.
  fold(f,'light',-1.62,-.02);fold(f,'light',.02,1.16);fold(f,'light',1.2,1.97)
  for(const z of [-.16,.16,1.02,1.34])for(const face of [1,OUTER])for(const u of [.2,.5,.8])on(f,face,z,u).bolt(0,0,0,.022)
  // Add-on armour on the glacis, a finger above it.
  const g=on(f,CROWN,.59),mid=g.from(f,[0,profile(.59)[2][1],.59])[0]
  const [[a,b],[c,d]]=[.12,1.06].map(z=>[2,3].map(i=>[mid+profile(z)[i][0]+(i<3?.07:-.07),(.59-z)*1.047])),k=.12
  const p=[[a[0]+k,a[1]],[b[0]-k,b[1]],[b[0],b[1]-k],[d[0],d[1]+k],[d[0]-k,d[1]],[c[0]+k,c[1]],[c[0],c[1]+k],[a[0],a[1]-k]]
  g.plate('gap','z',insetPoly(ccw(p),.05),-.02,.05,.004)
  slab(g.at([0,0,.115]),'light',p,{t:.08})
  const centre=mix(mix(a,b,.5),mix(c,d,.5),.5)
  for(const q of [a,b,c,d])g.bolt(...mix(q,centre,.24),.115,.023)
  const h=on(f,CROWN,-.47)
  h.border('armor',shape(.76,.72,.17),-.02,.03,.045,.006);hatch(h,[0,0,.012],.64,.6,{grab:false});handle(h,[0,.06,.042],.3,{out:.07})
  for(const u of [.08,.92])eye(on(f,CROWN,-.79,u),O,.065)
  for(const u of [.14,.86])eye(on(f,CROWN,1.45,u),O,.05)
  // Footing at the top of the ladder.
  if(!f.lite)for(let i=0;i<4;i++)on(f,CROWN,-1.04-i*.12,.5).pad('rubber',[0,0,.004],.62-i*.06,.05,.016,.012,.003)
  for(const z of [-1.2,-.58])handle(on(f,OUTER,z,.45).at(O,[0,0,PI/2]),O,.4)
}
function flanks(f,side){
  const q=f.at([.935,0,0],[0,PI/2-.032,0])
  slab(q,'armor',flank([[-1.4,.64],[-1.28,.76],[-.86,.76],[-.02,.497],[-.063,.22],[-.21,.22],[-.46,-.03],[-.46,-.43],[-1.24,-.43],[-1.4,-.26]]))
  slab(q,'armor',flank([[.02,.484],[1.26,.095],[1.52,-.1],[1.52,-.25],[1.32,-.43],[.4,-.43],[.4,-.03],[.15,.22],[-.022,.22]]))
  // Skirts that swing up for access to the motor.
  const s=q.at([0,-.46,-.01],[.34,0,0])
  s.plate('mid','z',flank([[-1.24,0],[-.46,0],[-.4,-.28],[-.46,-.58],[-.88,-.58],[-1.24,-.28]]),-.07,0,.014)
  s.plate('mid','z',flank([[.4,0],[1.32,0],[1.26,-.24],[.7,-.56],[.4,-.56],[.34,-.28]]),-.07,0,.014)
  for(const z of [-1.04,-.7,.64,1.06])hinge(q.at([-z,-.44,0]),O,.24)
  // Standoffs between the cheek and the plates.
  for(const [z,y] of [[-1.24,.6],[-.18,.375],[-1.22,-.28],[.1,.345]]){f.link('nickel',[.74,y,z],[.86,y,z],.045);q.bolt(-z,y,0,.036)}
  f.pad('frame',[.6,-.08,1.06],.48,.32,.16,.03,.01);for(const y of [-.17,.02])q.bolt(-1.06,y,0,.036)
  if(side>0)q.code(.925,.17,0,.48,'ivory')
  else{
    // Bridge class: forty tonnes.
    const m=q.flip(-1).at([.72,-.12,0]);m.disk('amber',[0,0,.002],'z',.16,.008,.002,32);m.border('dark',shape(.09,.17,.03).map(([x,y])=>[x+.058,y]),.004,.012,.026,.001)
    m.plate('dark','z',[[-.035,-.085],[-.035,-.055],[-.105,-.055],[-.105,-.028],[-.058,.085],[-.028,.085],[-.069,-.026],[-.035,-.026],[-.035,.012],[-.008,.012],[-.008,-.085]],.004,.012,.001,'four')
  }
  bearing(f)
}
function bearing(f){
  const b=f.face([.76,...AXIS],'x')
  b.disk('frame',[0,0,.03],'z',.4,.08,.014,40)
  b.hoop('frame',[0,0,.11],'z',.37,.27,.1,.012,40)
  b.hoop('bronze',[0,0,.12],'z',.275,.235,.06,.006,36)
  b.turn('graphite',O,'z',[[.235,.04],[.235,.17],[.2,.21],[.11,.23],[.11,.2]],36)
  b.disk('nickel',[0,0,.225],'z',.075,.06,.012,6)
  for(let i=0;i<12;i++){const a=i*PI/6+.26;b.bolt(.32*Math.cos(a),.32*Math.sin(a),.16,.026)}
}
function rear(f){
  const p=f.at([.12,.76,-1.62],[0,PI,0]).at(O,[-.24,0,0])
  slab(p,'armor',[[-.49,-.3],[-.49,.22],[-.38,.33],[.38,.33],[.49,.22],[.49,-.3],[.42,-.37],[-.42,-.37]],{wide:.05})
  f.pad('dark',[.12,.62,-1.5],.7,.16,.16,.02,.008)
  for(const [x,y] of [[-.4,.24],[.37,.24],[.41,-.15]])p.bolt(x,y,0,.022)
  hazard(p,[.14,-.27,0],.5,.07);placard(p,[.2,.03,0],.2,.13)
  // Cooler and its outlet.
  f.pad('dark',[.09,.14,-1.2],1.1,.94,.5,.06,.014)
  f.pad('gap',[-.15,.07,-1.46],.7,.7,.06,.03,.01)
  for(const x of [-.52,.22])f.plate('frame','x',[[-1.72,.34],[-1.64,.42],[-1.1,.42],[-1.1,-.34],[-1.58,-.34],[-1.72,-.2]],x-.035,x+.035,.01)
  for(let i=0;i<4;i++)f.at([-.15,.3-i*.175,-1.61],[.62,0,0]).pad('mid',O,.7,.06,.22,.012,.008)
  // Ladder up to the deck.
  f.pad('frame',[.47,.05,-1.45],.48,.8,.1,.04,.012)
  for(const y of [-.2,.12])handle(f.face([.43,y,-1.5],'z',-1),O,.28,{out:.13,r:.02})
  for(const y of [-.18,.14])handle(p,[-.31,y,0],.28,{out:.1,r:.02})
  // Coolant to the motor and back.
  for(const path of [[[.5,-.35,-1.22],[.52,-.5,-1.15],[.64,-.54,-.9],[.7,-.42,-.64],[.715,-.36,-.5]],[[.33,-.35,-1.22],[.37,-.56,-1.11],[.6,-.64,-.86],[.7,-.55,-.6],[.715,-.51,-.46]]]){
    f.hose('rubber',path,.032)
    f.disk('frame',[path[0][0],-.34,path[0][2]],'y',.07,.04,.005);f.disk('nickel',[path[0][0],-.375,path[0][2]],'y',.046,.05,.006,6);f.disk('nickel',path[4],'z',.05,.05,.006,6)
  }
}
function nose(f){
  const cap=ccw(profile(1.97))
  slab(f.at([0,0,2.075]),'armor',cap,{t:.085})
  f.plate('dark','z',insetPoly(cap,.06),1.85,2.02,.01)
  const seam=insetPoly(cap,.016);weld(f,[...seam,seam[0]].map(([x,y])=>[x,y,1.98]),.018,'armor')
  // Two work lamps sunk into the chin.
  f.pad('frame',[-.16,-.31,1.8],.5,.21,.2,.05,.014)
  for(const x of [-.27,-.05])floodlight(f,[x,-.32,1.78],.075)
  // Armour in front of the motor.
  const m=f.at([.14,0,1.5],[.32,0,0])
  slab(m,'armor',[[-.6,-.02],[.6,-.02],[.6,-.5],[.36,-.8],[-.4,-.8],[-.6,-.58]])
  for(const [x,y] of [[.47,-.14],[.47,-.45],[.3,-.67],[-.34,-.67]])m.bolt(x,y,0,.023)
}
