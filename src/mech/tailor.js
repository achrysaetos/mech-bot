// Armour drawn for one mech, in its own proportions and in metres, instead of in the standard size.
// Nothing is stretched, so what you draw is what you get. Give every joint in the frame.
//   const frame={hip:[...],knee:[...],...}
//   biped({frame,armour:{...kestrel,...tailor(frame,{chest,forearm,shin})},...})
import {Matrix4, Quaternion, Euler, Vector3} from 'three'

const side=(v,s)=>v&&!Array.isArray(v)&&typeof v==='object'&&('L' in v||'R' in v)?v[s<0?'R':'L']:v
const O=[0,0,0]
// A frame at a with Y along the bone from a to b, or -Y with down. Spread it into a part:
// {joint:'elbow.L',...bone(frame.elbow,frame.wrist,{down:true}),draw:cannon}
export function bone(a,b,{down=false,s=1}={}){
  let d=b.map((n,i)=>n-a[i]);const L=Math.hypot(...d);d=d.map(n=>n/L*(down?-1:1))
  return {at:[s*a[0],a[1],a[2]],turn:[Math.atan2(d[2],d[1]),0,-Math.asin(d[0])],mirror:s<0}
}
export const length=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]))

// Origin and axes by region, all drawn for the left side:
//   head on the neck; chest, back, waist and upperarm in model coordinates; pauldron on the shoulder;
//   forearm on the elbow with the wrist at -y; hand on the wrist, fingers down; thigh on the knee with
//   the hip at +y; shin on the ankle with the knee at +y; knee on the knee; foot on the floor under the ankle.
const POSE={
  head:f=>({at:f.neck}),chest:()=>({at:O}),back:()=>({at:O}),waist:()=>({at:O}),
  upperarm:(f,s)=>({at:O,mirror:s<0}),
  pauldron:(f,s,o)=>({at:f.shoulder,turn:o.shoulder||[0,0,-.14]}),
  forearm:(f,s)=>bone(f.elbow,f.wrist,{down:true}),
  hand:(f,s,o)=>({at:f.wrist,turn:o.hand||[-1,0,.04]}),
  thigh:f=>bone(f.knee,f.hip),shin:f=>bone(f.ankle,f.knee),
  knee:f=>({at:f.knee,turn:[0,.13,0]}),
  foot:(f,s,o)=>({at:[f.ankle[0],0,f.ankle[2]],turn:[0,o.toe??.2,0],scale:Array(3).fill(o.foot||1.06)})
}
const LONG={thigh:['knee','hip'],shin:['ankle','knee'],forearm:['elbow','wrist'],upperarm:['shoulder','elbow']}
const PAIRED=['pauldron','upperarm','forearm','hand','thigh','knee','shin','foot']

// draw is called as draw(forge,s,length): s is 1 on the left and -1 on the right, and length is the
// bone's, for thigh, shin, forearm and upperarm. options: toe, hand, shoulder (turns) and foot (scale).
export function tailor(frame,table,options={}){
  const wrap=(name,draw)=>draw&&((f,s=1)=>{
    const paired=PAIRED.includes(name),k=paired?s:1
    const joints=Object.fromEntries(Object.entries(frame).map(([n,v])=>[n,side(v,k)]))
    const chosen=Object.fromEntries(Object.entries(options).map(([n,v])=>[n,side(v,k)]))
    const {at,turn=O,scale=[1,1,1]}=POSE[name](joints,k,chosen)
    const matrix=new Matrix4().compose(new Vector3(...at),new Quaternion().setFromEuler(new Euler(...turn)),new Vector3(...scale))
    if(k<0)matrix.premultiply(new Matrix4().makeScale(-1,1,1))
    draw(f.with({matrix,fit:null}),s,LONG[name]&&length(...LONG[name].map(n=>joints[n])))
  })
  return Object.fromEntries(Object.entries(table).map(([name,draw])=>[name,draw&&typeof draw==='object'?{L:wrap(name,draw.L),R:wrap(name,draw.R)}:wrap(name,draw)]))
}
