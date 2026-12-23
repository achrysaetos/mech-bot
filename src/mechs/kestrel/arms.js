import {Matrix4, Quaternion} from 'three'
import {offsetPolyline} from '../../../geometry-quality-kit/procedural-mesh.js'
import { O, PI, V, mix, shape } from '../../mech/forge.js'
import {Shell} from '../../mech/plating.js'
import {GRIP} from './hands.js'
import {PIVOT} from './shield.js'
import {handle, hinge, eye, flange, hazard, placard, stencil} from './trim.js'
// The upper arm is all mechanics. Its frame hangs from the shoulder joint.
export function upperarm(f,s){
  const side=s>0?'L':'R',upper=f.bone.at([-2.343,-7.681,.047])
  const p=upper.joint('shoulder.'+side), e=upper.joint('elbow.'+side)
  upper.disk('dark',p,'x',.674,1.179,.037)
  upper.disk('bronze',[2.415,7.32,-.06],'y',.431,.55,.024)
  upper.link('frame',p,e,.289,.018,20)
  for(const [from,to,r,mat] of [[.225,.401,.449,'dark'],[.341,.465,.395,'mid'],[.461,.76,.336,'bronze'],[.508,.551,.355,'nickel'],[.582,.628,.363,'mid'],[.712,.84,.342,'frame'],[.78,.814,.354,'nickel'],[.833,.972,.242,'bronze']]) upper.link(mat,mix(p,e,from),mix(p,e,to),r,.014,24)
  upper.ram([2.78,7.558,.152],[3.18,6.171,.102],.098)
  upper.ram([2.17,7.312,-.133],[2.715,6.236,-.18],.073)
  for(let i=0;i<3;i++)upper.hose(i===0?'bronze':'rubber',[[2.145+i*.111,7.494,-.476],[2.431+i*.149,6.924,-.483],[2.733+i*.121,6.519,-.463],[2.82+i*.099,6.201,-.278]],.043)
  upper.disk('frame',e,'x',.342,.912,.018)
  for(let i of [-1,1])upper.face([2.97+i*.44,6.228,-.06],'x',i).hub(O,.302,'mid',6)
}
// The armour of the forearm follows this outline. Its corners, from the outer front edge round by the
// nose and the inner side: 0 to 3 in front, 4 to 7 behind.
const around=(w,c,front,side,back)=>[[w,side],[c,front],[-c,front],[-w,side],[-w,-back+.16],[-c-.03,-back],[c+.03,-back],[w,-back+.16]]
const SLEEVE=new Shell('y',[[-1.52,around(.31,.13,.42,.24,.36)],[-.8,around(.395,.19,.585,.34,.46)],[-.26,around(.35,.165,.5,.31,.42)]])
// A thick plate bent round the arm from y0 up to y1. Its line is a list of [corner, how far on to the next one].
function bent(f,mat,y0,y1,line,{t=.085,out=0,bevel=.012}={}){
  const row=y=>{
    const p=SLEEVE.cut(y,out),outer=line.map(([i,u])=>mix(p[i],p[(i+1)%8],u))
    return [y,0,0,0,0,[...outer,...offsetPolyline(outer,-t).reverse()]]
  }
  f.hull(mat,'y',[y0,...y0<-.8&&y1>-.8?[-.8]:[],y1].map(row),bevel)
}
// A steel strap round the arm, pulled tight by bolts through two lugs on the inner side. With a line it
// covers only that much of the way round.
function strap(f,y0,y1,grow,bolts,line){
  if(line)bent(f,'graphite',y0,y1,line,{out:grow,t:.1,bevel:.014})
  else SLEEVE.piece(f,'graphite',y0,y1,{grow,bevel:.014})
  const h=y1-y0,x=SLEEVE.cut((y0+y1)/2,grow)[3][0]
  for(const s of [-1,1])f.pad('frame',[x-.035,(y0+y1)/2,s*.055],.17,h-.03,.05,.035,.01)
  for(let i=0;i<bolts;i++){
    const y=y0+h*(i+.5)/bolts
    f.link('nickel',[x-.07,y,-.12],[x-.07,y,.12],.022)
    for(const s of [-1,1])f.disk('nickel',[x-.07,y,s*.098],'z',.038,.03,.005,6)
  }
}
// The outline of a side plate, [z,y], cut out round the elbow drum and ending at y = low.
const cheek=low=>[[-.365,-.1],[-.3,-.225],[-.2,-.317],[-.07,-.368],[.09,-.363],[.09,low+.06],[.03,low],[-.27,low],[-.35,low+.1]]
export function forearm(f,s){
  f.bone.hull('frame','y',[[-1.755,0,0,.384,.438,.093],[-1.386,0,0,.552,.648,.141],[-.447,0,0,.737,.741,.17],[-.073,0,0,.515,.599,.115]],.017)
  for(let i of [-1,1]){
    const a=f.flip(i)
    a.bone.ram([.182,-1.744,.169],[.28,-.396,.237],.072)
  }
  f.bone.disk('bronze',[0,-1.571,0],'y',.211,.395,.011)
  f.bone.disk('frame',[0,-1.784,0],'y',.283,.169,.018)
  f.bone.disk('nickel',[0,-1.688,0],'y',.238,.086,.012)
  // Held at the wrist, so that a short, thick forearm does not fold the bends.
  const wrist=f.bone.round([0,-1.7,.1])
  wrist.hose('bronze',[[.185,-1.131,.327],[.224,-1.417,.291],[.228,-1.592,.318],[.069,-1.716,.283],[-.028,-1.684,.088]],.05)
  wrist.hose('rubber',[[-.164,-1.128,-.254],[-.197,-1.437,-.31],[-.098,-1.613,-.237],[.004,-1.777,-.152]],.043)
  // Other mechs take only the lines above.
  if(f.hidden)return
  radiator(f,s)
  if(s>0)shieldarm(f)
  else gunarm(f)
}
// The front plate of an arm, from y0 up to the elbow, with a lip there and a bolted slab on its nose. It
// stops at the corners, so that the rams of the wrist show beside it.
function front(f,y0,line){
  bent(f,'armor',y0,-.27,line,{out:-.03})
  bent(f,'mid',-.37,-.25,line,{t:.1})
  const nose=SLEEVE.on(f,1,-.635,.5,-.03)
  nose.plate('light','z',[[-.155,.255],[.155,.255],[.185,.2],[.185,-.17],[.1,-.255],[-.1,-.255],[-.185,-.17],[-.185,.2]],-.02,.052,.012)
  for(const x of [-1,1])for(const y of [.19,-.13])nose.bolt(x*.135,y,.052,.02)
  eye(nose,[0,.15,.05],.05)
  // A hand hold on the inner flank, for the crew that changes guns and shields.
  handle(SLEEVE.on(f,2,-.62,.5,-.03).at(O,[0,0,PI/2]),O,.34)
}
// The inner side of both arms: a plate with the cover of the valve block.
function inside(f,low){
  f.plate('armor','x',cheek(low),-.475,-.385,.013)
  const h=-.42-low,lid=f.face([-.475,low+h/2+.02,-.125],'x',-1)
  lid.panel('mid',shape(.31,h-.07,.05),-.03,.028,.016,.026,.008)
  if(f.lite)return
  hinge(lid.at([-.15,0,.008],[0,0,PI/2],[.7,.7,.7]),O,h*.75)
  handle(lid,[.02,0,.028],.18,{out:.06,r:.014})
}
// The tall fin behind the elbow cools the drive of the arm: a pump in the back of the forearm and a
// stack of cooling fins between two armour plates.
function radiator(f,s){
  const side=[[-.775,1.05],[-.645,1],[-.5,.8],[-.265,.35],[-.385,.03],[-.365,-.25],[-.4,-.6],[-.55,-.74],[-.8,-.62],[-.835,.5]]
  for(const x of [-1,1]){
    f.plate('armor','x',side,x*.245-.037,x*.245+.037,.012)
    f.disk('nickel',[x*.27,-.5,-.52],'x',.05,.05,.008,6)
  }
  f.plate('dark','x',[[-.64,.93],[-.61,.86],[-.4,.42],[-.4,.3],[-.43,-.6],[-.55,-.67],[-.6,-.6],[-.62,.5]],-.215,.215,.012)
  const n=f.lite?7:12
  for(let i=0;i<n;i++)f.at([0,-.55+(i+.5)*1.44/n,-.71],[.3,0,0]).pad('graphite',O,.43,.034,.2,.012,.006)
  if(!f.lite)for(const x of [-.11,.11])f.link('bronze',[x,-.58,-.71],[x,.95,-.70],.024)
  // Its lid, with an eye to lift it out by.
  f.plate('light','x',[[-.79,.99],[-.79,1.055],[-.76,1.08],[-.64,1.03],[-.515,.85],[-.325,.45],[-.37,.43],[-.555,.81],[-.67,.95]],-.2,.2,.014)
  eye(f.at([0,1.05,-.705],[-1.22,0,0]),O,.05)
  // Root, pump and the two pipes between them.
  f.pad('frame',[0,-.47,-.37],.38,.36,.2,.05,.016)
  f.disk('dark',[0,-.885,-.45],'x',.105,.46,.014,24)
  for(const x of [-1,1]){
    f.disk('bronze',[x*.235,-.885,-.45],'x',.085,.05,.01,20)
    f.hose('bronze',[[x*.12,-.885,-.5],[x*.12,-.84,-.58],[x*.12,-.74,-.615],[x*.12,-.62,-.6]],.034)
  }
  stencil(f.face([.282,.12,-.6],'x').flip(s),O,.36,s>0?'4':'2')
}
// The hydraulic lines of the hand, from unions on the last strap to the palm.
function lines(f,y){
  for(const [x,z] of [[-.17,.33],[-.02,.36]]){
    flange(f.at([x,y,z],[PI/2,0,0]),O,.045)
    f.hose('rubber',[[x,y-.02,z],[x-.02,y-.17,z+.05],[x-.03,y-.36,z-.01],[x*.5-.02,y-.56,z-.14]],.034)
  }
}
// The right arm carries any gun: the locking plate of a gun bolts to the seat on its outer side.
function gunarm(f){
  front(f,-.98,[[0,.06],[1,0],[2,0],[2,.94]])
  inside(f,-.94)
  f.plate('armor','x',cheek(-.94),.385,.47,.013)
  // The band and its seat. The plate of a gun sinks 4 mm into the face of the seat.
  strap(f,-1.46,-1,.03,3)
  for(const y of [-1.43,-1.03])SLEEVE.piece(f,'frame',y-.035,y+.035,{grow:.055,bevel:.012})
  hazard(SLEEVE.on(f,0,-1.23,.62,.03).at(O,[0,0,PI/2]),O,.3,.075)
  lines(f,-1.455)
  placard(SLEEVE.on(f,2,-1.23,.45,.03),O,.17,.11)
  const seat=f.at([.501,-1.431,.004],[0,0,-.056])
  seat.plate('graphite','x',[[-.4,-.43],[-.33,-.5],[.33,-.5],[.4,-.43],[.4,.43],[.33,.5],[-.33,.5],[-.4,.43]],-.1,.004,.014)
  for(const z of [-.27,0,.27])seat.plate('frame','z',[[-.09,-.44],[-.09,.47],[-.24,.3],[-.24,-.1]],z-.035,z+.035,.01)
  // The boss for the feed of a gun stands on an arm in front of the elbow drum.
  f.plate('frame','x',[[.05,-.76],[.19,-.76],[.21,-.32],[.02,-.32]],.44,.535,.012)
  f.disk('graphite',[.523,-.258,.113],'x',.165,.036,.008,28)
  for(let i=0;i<8;i++){const a=(i+.5)*PI/4;f.face([.541,-.258+.138*Math.sin(a),.113+.138*Math.cos(a)],'x').bolt(0,0,0,.016)}
}
// The left arm carries the shield: a casting under its bearing, held by two straps, and the bar for the hand.
function shieldarm(f){
  front(f,-1.36,[[1,.05],[2,0],[2,.94]])
  inside(f,-.87)
  strap(f,-1.1,-.92,.03,1,[[1,.25],[2,0],[3,0],[4,0],[5,0],[6,0],[6,.6]])
  strap(f,-1.5,-1.33,.03,1)
  lines(f,-1.495)
  const ring=f.part('bearing'),hand=f.part('thumb.L')
  const c=V(f.from(ring,[PIVOT,0,0])),z=V(f.from(ring,[PIVOT,0,1])).sub(c).normalize(),y=V([0,1,0]).addScaledVector(z,-z.y).normalize()
  const q=f.at(c.toArray(),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z),y,z)))
  q.hull('graphite','z',[[-.66,0,-.04,.62,.9,.14],[-.38,0,-.03,.9,1.04,.26]],.03)
  q.disk('frame',[0,0,-.36],'z',.46,.13,.02,40)
  q.turn('nickel',O,'z',[[.02,-.3],[.3,-.3],[.34,-.21],[.35,-.12],[.33,-.04],[.02,-.04]],40)
  q.pad('frame',[-.055,.4,-.28],.21,.13,.06,.03,.01)
  for(let i=0;i<12;i++){const a=i*PI/6;q.bolt(.415*Math.cos(a),.415*Math.sin(a),-.295,.026)}
  // Ears on both sides of the casting take the ends of the upper strap.
  for(const [x,y,z] of [[-.5,-.12,-.32],[.49,-.15,-.43]]){
    q.at([x,y,z]).plate('frame','z',shape(.2,.3,.05),-.14,.14,.012)
    for(const k of [-1,1])q.bolt(x,y+k*.085,z+.14,.03)
  }
  f.plate('mid','x',cheek(-.6),.385,.47,.013)
  // The grip bar stands on one forged arm behind the hand.
  const bar=z=>f.from(hand,[GRIP[0],GRIP[1],z]),[bx,by]=bar(0)
  f.pad('graphite',[.02,-1.42,-.42],.34,.2,.24,.04,.012)
  f.plate('graphite','z',[[-.13,-1.34],[.17,-1.34],[.17,-1.5],[.1,-1.62],[.1,-2.02],[bx+.12,by+.12],[bx+.12,by-.06],[bx+.06,by-.13],[bx-.06,by-.13],[bx-.12,by-.06],[bx-.12,by+.16],[-.08,-1.98],[-.08,-1.62],[-.13,-1.5]],-.565,-.465,.012)
  f.plate('frame','z',[[-.02,-1.4],[.05,-1.4],[.05,-2.02],[bx+.035,by+.1],[bx-.035,by+.1],[-.02,-2]],-.6,-.555,.01)
  f.link('frame',bar(-.55),bar(.45),.08)
  f.disk('nickel',bar(-.585),'z',.085,.05,.008,6)
  f.disk('frame',bar(.45),'z',.115,.04,.01,20)
}
export function hand(root){
  const f=root.bone
  f.disk('frame',[0,-.041,.01],'x',.221,.468,.018)
  f.hull('dark','y',[[-.572,.02,.017,.451,.546,.087],[-.237,.03,.03,.556,.642,.112],[-.086,0,.012,.414,.494,.094]],.015)
  f.panel('mid',[[-.324,-.442],[-.227,-.142],[.197,-.144],[.351,-.333],[.261,-.593],[-.172,-.62]],.196,.326,.021,.036,.009,'x')
  f.face([.327,-.336,0],'x').bolt(0,0,0,.031)
  for(let i=0;i<4;i++){
    const a=f.at([.177,-.515+i*.007,.242-i*.153],[0,0,-.045*i])
    const joints=[[0,0,0],[-.043,-.257,0],[-.286,-.317,0],[-.411,-.167,0]]
    for(let j=0;j<3;j++){
      const p=joints[j],q=joints[j+1],rot=Math.atan2(q[0]-p[0],p[1]-q[1])
      a.disk('bronze',p,'z',.081,.136,.01,12)
      a.at(mix(p,q,.5),[0,0,rot]).pad(j===0?'frame':'mid',O,.148,V(q).sub(V(p)).length()*.82,.145,.027,.008)
    }
  }
  f.disk('bronze',[-.195,-.222,.209],'z',.141,.24,.018,16)
  f.at([-.326,-.345,.248],[0,0,-.498]).pad('mid',O,.215,.337,.202,.052,.01)
  f.at([-.41,-.557,.196],[.486,0,-.03]).pad('frame',O,.196,.261,.205,.054,.012)
}
