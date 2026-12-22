// Draw armour in a mech's own proportions and in metres, instead of in the standard size. Nothing
// is stretched. Give every joint in the frame, because the pieces are placed on those.
//   biped({frame,armour:{...kestrel,...tailor(frame,{chest,forearm,shin})},...})
import {Matrix4, Quaternion, Euler, Vector3} from 'three'
import {pick, PAIRED} from './biped.js'

const O=[0,0,0]
// A frame at a with +y along the bone from a to b, or -y with `down`. Spread it into a part that lies
// along a limb: {joint:'elbow.L',...bone(frame.elbow,frame.wrist,{down:true}),draw:cannon}
export function bone(a,b,{down=false,s=1}={}){
  const way=b.map((n,i)=>n-a[i]),[x,y,z]=way.map(n=>n/Math.hypot(...way)*(down?-1:1))
  return {at:[s*a[0],a[1],a[2]],turn:[Math.atan2(z,y),0,-Math.asin(x)],mirror:s<0}
}

// The frame of each region, on the left side. The torso and the upper arm use model coordinates.
const POSE={
  head:f=>({at:f.neck}),chest:()=>({at:O}),back:()=>({at:O}),waist:()=>({at:O}),upperarm:()=>({at:O}),
  pauldron:(f,o)=>({at:f.shoulder,turn:o.shoulder||[0,0,-.14]}),
  forearm:f=>bone(f.elbow,f.wrist,{down:true}),
  hand:(f,o)=>({at:f.wrist,turn:o.hand||[-1,0,.04]}),
  thigh:f=>bone(f.knee,f.hip),shin:f=>bone(f.ankle,f.knee),
  knee:f=>({at:f.knee,turn:[0,.13,0]}),
  foot:(f,o)=>({at:[f.ankle[0],0,f.ankle[2]],turn:[0,o.toe??.2,0],scale:Array(3).fill(o.foot||1.06)})
}
const LONG={thigh:['knee','hip'],shin:['ankle','knee'],forearm:['elbow','wrist'],upperarm:['shoulder','elbow']}

// Each function is called as draw(forge,s,length): s is 1 on the left and -1 on the right, and length
// is that of the bone, for the thigh, shin, forearm and upper arm. The options are the turns `hand` and
// `shoulder`, the angle `toe` and the size `foot`.
export function tailor(frame,table,options={}){
  const wrap=(name,draw)=>draw&&((f,s=1)=>{
    const right=PAIRED.includes(name)&&s<0,own=t=>Object.fromEntries(Object.entries(t).map(([k,v])=>[k,pick(v,right?'R':'L')]))
    const joints=own(frame),{at,turn=O,scale=[1,1,1]}=POSE[name](joints,own(options))
    const matrix=new Matrix4().compose(new Vector3(...at),new Quaternion().setFromEuler(new Euler(...turn)),new Vector3(...scale))
    if(right)matrix.premultiply(new Matrix4().makeScale(-1,1,1))
    const [a,b]=LONG[name]||[]
    draw(f.with({matrix,fit:null}),s,a&&Math.hypot(...joints[a].map((n,i)=>n-joints[b][i])))
  })
  return Object.fromEntries(Object.entries(table).map(([name,draw])=>[name,draw&&typeof draw==='object'?{L:wrap(name,draw.L),R:wrap(name,draw.R)}:wrap(name,draw)]))
}
