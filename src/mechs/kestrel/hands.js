// Both hands, drawn once for the left. Origin at the wrist, fingers towards -y, the palm faces -x and
// the thumb is on +z. The fist closes round a bar along z at GRIP, .17 m thick at most.
import {Matrix4, Quaternion} from 'three'
import {O, V, mix} from '../../mech/forge.js'

// The bones of a finger wrap the bar .195 m from its middle.
export const GRIP=[-.16,-.70,0],KNUCKLE=[.1,-.565,0],MIDDLE=[-.042,-.937,0]
const LAST=[-.311,-.86,0],TIP=[-.385,-.646,0],FINGERS=[-.291,-.097,.097,.291]
const PITCH=.194

// The frame of a finger bone from p to q, and half its length: -y runs along it and +x is its back,
// the side away from the point `bar`.
function bone(f,p,q,bar){
  const y=V(p).sub(V(q)),h=y.length()/2,x=V(mix(p,q,.5)).sub(V(bar))
  y.normalize();x.addScaledVector(y,-x.dot(y)).normalize()
  return [f.at(mix(p,q,.5),new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,y,x.clone().cross(y)))),h]
}
const finger=(f,p,q,z)=>bone(f,[p[0],p[1],z],[q[0],q[1],z],[GRIP[0],GRIP[1],z])
// A joint: a drum on a pin with a nut at each end.
function pin(f,p,z,r=.082,w=.166){
  f.disk('graphite',[p[0],p[1],z],'z',r,w,.014,20)
  if(!f.lite)f.disk('nickel',[p[0],p[1],z],'z',r*.5,w+.022,.006,6)
}
// The steel core of a bone, h to each side of its middle, with a ribbed pad on the inside.
function core(g,h,{w=.136,pad=h-.055}={}){
  g.plate('frame','z',[[-.05,h],[.04,h],[.04,-h],[-.05,-h]],-w/2,w/2,.012)
  const n=g.lite?1:Math.max(2,Math.round(2*pad/.06)),run=2*pad/n
  for(let i=0;i<n;i++)g.pad('rubber',[-.078,(i-(n-1)/2)*run,0],.056,run-(n>1?.014:0),w+.016,.012,.007)
}
// Armour on the back of a bone, from y = a down to y = b. Its ends are cut at a slant.
const guard=(g,mat,a,b,lo,hi,{w=.182,slope=.07}={})=>{const m=(lo+hi)/2;g.plate(mat,'z',[[lo,a],[m,a],[hi,a-slope],[hi,b+slope*.8],[m,b],[lo,b]],-w/2,w/2,.01)}

export function palm(f){
  // Wrist fork: a block under the roll bearing of the forearm, two cheeks and their pin.
  f.pad('frame',[.02,-.1,0],.3,.2,.26,.05,.016)
  f.disk('nickel',[.02,-.155,0],'z',.062,.56,.01,20)
  for(const s of [-1,1]){
    f.plate('graphite','z',[[-.09,-.34],[.13,-.34],[.13,-.13],[.08,-.055],[-.04,-.055],[-.09,-.13]],s*.215-.055,s*.215+.055,.016)
    if(!f.lite)f.disk('frame',[.02,-.155,s*.28],'z',.095,.03,.01,6)
  }
  f.plate('dark','z',[[-.115,-.24],[.15,-.24],[.185,-.29],[.185,-.5],[-.02,-.52],[-.115,-.47]],-.36,.36,.022)
  // Inside, a bolted cover over the finger drives. The bar rests on the pad below it.
  f.panel('graphite',[[-.27,-.29],[-.21,-.245],[.27,-.245],[.27,-.40],[.21,-.445],[-.27,-.445]],-.15,-.112,.016,.02,.008,'x')
  for(const z of [-.225,.225])f.face([-.15,-.345,z],'x',-1).bolt(0,0,0,.018)
  f.at([GRIP[0]+.115*.423,GRIP[1]+.115*.906,0],[0,0,-.436]).pad('rubber',[.02,.012,0],.21,.046,.62,.02,.008)
  // Knuckle lugs: the fingers hang between them on one long pin.
  f.disk('nickel',KNUCKLE,'z',.04,.86,.008,14)
  for(let i=-2;i<3;i++)f.plate('frame','z',[[-.02,-.46],[.17,-.46],[.17,-.57],[.135,-.63],[.065,-.63],[-.02,-.57]],i*PITCH-.03,i*PITCH+.03,.01)
  // The back of the hand: one thick plate with a foot at each end, and the rods to the fingers below it.
  f.plate('armor','z',[[.17,-.2],[.225,-.2],[.265,-.265],[.265,-.39],[.235,-.445],[.17,-.445]],-.345,.345,.018)
  for(const z of FINGERS){
    f.link('bronze',[.205,-.42,z],[.198,-.49,z],.032)
    f.link('chrome',[.2,-.48,z],[.17,-.6,z],.017)
  }
  for(const z of [-.27,.27])f.face([.265,-.34,z],'x').bolt(0,0,0,.024)
  const side=f.face([0,-.37,-.36],'z',-1)
  side.panel('mid',[[-.14,-.09],[-.14,.06],[-.1,.1],[.07,.1],[.07,-.09]],-.02,.035,.012,.018,.008)
  side.bolt(-.09,.0,.035,.02)
}
export function fingers(f){
  for(const z of FINGERS){
    const [g,h]=finger(f,KNUCKLE,MIDDLE,z)
    if(!f.lite)f.disk('graphite',[KNUCKLE[0],KNUCKLE[1],z],'z',.078,.12,.012,20)
    core(g,h)
    guard(g,'armor',h+.095,h-.15,.05,.165)
    guard(g,'mid',h-.17,-h+.115,.036,.088,{slope:.03})
    // The rod that pulls the next joint.
    if(!f.lite){
      g.link('bronze',[.062,-h+.125,0],[.062,-h+.075,0],.024)
      g.link('chrome',[.062,-h+.09,0],[.07,-h+.01,0],.014)
      g.pad('nickel',[.072,-h+.005,0],.05,.05,.06,.014,.005)
    }
    pin(f,MIDDLE,z)
  }
}
export function tips(f){
  for(const z of FINGERS){
    const [g,h]=finger(f,MIDDLE,LAST,z),[t,k]=finger(f,LAST,TIP,z)
    core(g,h,{w:.128})
    guard(g,'mid',h-.065,-h+.065,.036,.092,{slope:.032})
    pin(f,LAST,z,.074)
    core(t,k,{w:.12,pad:k-.02})
    guard(t,'mid',k-.045,-k-.035,.036,.086,{slope:.03})
    t.pad('rubber',[-.012,-k-.018,0],.13,.07,.15,.03,.012)
  }
}
export function thumb(f){
  const base=[.005,-.335,.40],knee=[-.25,-.462,.405],tip=[-.248,-.512,.05]
  f.disk('graphite',base,'z',.125,.15,.016,24)
  if(!f.lite)f.disk('nickel',base,'z',.05,.175,.008,6)
  const [g,h]=bone(f,base,knee,[GRIP[0],GRIP[1],.2]),[t,k]=bone(f,knee,tip,[GRIP[0],GRIP[1],.23])
  g.pad('frame',O,.16,2*h,.132,.02,.012)
  guard(g,'mid',h-.09,-h+.05,.07,.13,{w:.2,slope:.03})
  pin(t,[0,k],0,.086,.17)
  core(t,k,{pad:k-.04})
  guard(t,'armor',k-.08,-k-.02,.036,.1,{slope:.045})
  t.pad('rubber',[-.012,-k-.015,0],.13,.07,.15,.03,.012)
}
