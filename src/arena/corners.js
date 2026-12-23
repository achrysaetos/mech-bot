// A corner to fight from: two spots beside a piece of cover, one hidden from the target and one a few
// steps beside it with a clear line. Both move round the cover as the target moves. And a den: the
// nearest spot that is well out of sight, for a mech that only wants to get away.
import {Vector3} from 'three'
import {clearance} from './paths.js'
import {bearing, flat} from './feet.js'

const {PI,max,abs,hypot,sin,cos}=Math
const ROOM=1.3                           // metres that it keeps between itself and the cover
const WAYS=[1,-1]
const DEEP=2.5                           // metres further in than it needs, because no mech stops on the spot
// How far a solid reaches from its middle in one direction.
const reach=(s,way)=>s.half?s.half[0]*abs(sin(way-s.yaw))+s.half[2]*abs(cos(way-s.yaw)):s.r

// A spot behind a piece of cover: `deep` metres from its middle, away from the target, and `across` metres
// to the left. Seen from the target the cover hides more, the further behind it one stands.
const behind=(cover,from,deep,across)=>new Vector3(cover.x+sin(from)*deep-cos(from)*across,0,cover.z+cos(from)*deep+sin(from)*across)
const room=(p,at)=>hypot(at.x,at.z)<p.edge-2&&p.battle.solids.every(s=>s.rack!==undefined||clearance(s,at.x,at.z)>p.f.mech.chassis.radius+ROOM-.2)

// The two spots at one end of a piece of cover, as things stand now, or null when that end is no good.
// `side` is where it steps out to: + is its own left.
export function spots(p,cover,side){
  const {mind,f,foe,book}=p,{radius}=f.mech.chassis,from=bearing(mind.pos,cover),far=flat(mind.pos,cover),wide=reach(cover,from+PI/2),deep=reach(cover,from)+radius+ROOM
  if(far<deep+radius)return null
  const spread=(far+deep)/far,spot=across=>behind(cover,from,deep,side*across)
  // With the gun on the outer arm, that arm is enough. The other way the whole machine has to come out.
  const bare=side===book.hand?radius*.45:radius,hide=spot(max(0,wide*spread-radius)),out=spot((wide+bare)*spread+ROOM)
  if(![hide,out,hide.clone().lerp(out,.5)].every(at=>room(p,at)))return null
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
// The spot behind one piece of cover that is nearest to it and out of sight, as things stand now, or null.
export function den(p,cover){
  const {mind,f,foe}=p,{pos}=f.drive,{radius}=f.mech.chassis,from=bearing(mind.pos,cover),far=flat(mind.pos,cover),deep=reach(cover,from)+radius+ROOM
  if(far<deep+radius)return null
  const wide=max(0,reach(cover,from+PI/2)*(far+deep)/far-radius-DEEP),off=(pos.z-cover.z)*sin(from)-(pos.x-cover.x)*cos(from)
  const at=behind(cover,from,deep,max(-wide,Math.min(wide,off)))
  return room(p,at)&&!p.sees(p.eye(at),p.eye(mind.pos,foe))?at:null
}
// The best piece of cover to get behind, at least `near` metres from the target: {cover, at}. Both are null
// when there is none. `fits` may turn a solid down.
export function refuge(p,near,fits=()=>true){
  const {battle,mind,f,foe}=p,{pos}=f.drive,to=bearing(pos,mind.pos),target=p.eye(mind.pos,foe)
  // Someone who is out of sight already does not cross the open for a better place.
  const open=p.sees(p.eye(pos),target)?()=>0:at=>[.25,.5,.75].filter(k=>p.sees(p.eye(pos.clone().lerp(at,k)),target)).length
  let best=-Infinity,pick={cover:null,at:null}
  for(const s of battle.solids){
    if(s.rack!==undefined||flat(s,pos)>45||!fits(s))continue
    const at=den(p,s)
    if(!at)continue
    // A way that leads past the target is a long one.
    const walk=flat(at,pos),score=(s.material==='steel'?.15:0)-walk/25*(1+.6*max(0,cos(bearing(pos,at)-to)))-max(0,near-flat(at,mind.pos))/20-.5*open(at)
    if(score>best){best=score;pick={cover:s.id,at}}
  }
  return pick
}
