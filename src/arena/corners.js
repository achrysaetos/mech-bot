// A corner to fight from: two spots beside a piece of cover, one hidden from the target and one a few
// steps beside it with a clear line. Both move round the cover as the target moves.
import {Vector3} from 'three'
import {clearance} from './paths.js'
import {bearing, flat} from './feet.js'

const {PI,max,abs,hypot,sin,cos}=Math
const ROOM=1.3                           // metres that it keeps between itself and the cover
const WAYS=[1,-1]
// How far a solid reaches from its middle in one direction.
const reach=(s,way)=>s.half?s.half[0]*abs(sin(way-s.yaw))+s.half[2]*abs(cos(way-s.yaw)):s.r

// The two spots at one end of a piece of cover, as things stand now, or null when that end is no good.
// `side` is where it steps out to: + is its own left.
export function spots(p,cover,side){
  const {mind,f,foe,battle,book}=p,{radius}=f.mech.chassis,from=bearing(mind.pos,cover),far=flat(mind.pos,cover),wide=reach(cover,from+PI/2),deep=reach(cover,from)+radius+ROOM
  if(far<deep+radius)return null
  // Seen from the target the cover hides more, the further behind it one stands.
  const spread=(far+deep)/far,spot=across=>new Vector3(cover.x+sin(from)*deep-cos(from)*side*across,0,cover.z+cos(from)*deep+sin(from)*side*across)
  // With the gun on the outer arm, that arm is enough. The other way the whole machine has to come out.
  const bare=side===book.hand?radius*.45:radius,hide=spot(max(0,wide*spread-radius)),out=spot((wide+bare)*spread+ROOM)
  const free=at=>hypot(at.x,at.z)<p.edge-2&&battle.solids.every(s=>s.rack!==undefined||clearance(s,at.x,at.z)>radius+ROOM-.2)
  if(!free(hide)||!free(out)||!free(hide.clone().lerp(out,.5)))return null
  const target=p.eye(mind.pos,foe)
  return !p.sees(p.eye(hide),target)&&p.sees(p.eye(out),target)?{cover:cover.id,side,hide,out}:null
}
// The best corner to fight from between `near` and `far` metres from the target, or null.
export function corner(p,near,far){
  const {battle,mind,f,book,left}=p,{pos}=f.drive,all=[]
  for(const s of battle.solids){
    if(s.rack!==undefined||s.id===left)continue
    const d=flat(s,mind.pos),walk=flat(s,pos)
    if(d<near-6||d>far||walk>40)continue
    for(const side of WAYS)all.push([s,side,(s.material==='steel'?.15:0)+(side===(book.hand??book.side)?.15:0)-walk/25-max(0,abs(d-(near+far)/2)-(far-near)/4)/20])
  }
  for(const [s,side] of all.sort((a,b)=>b[2]-a[2])){const found=spots(p,s,side);if(found)return found}
  return null
}
