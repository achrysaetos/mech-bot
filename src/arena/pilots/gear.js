// When a pilot uses what it wears itself: the button of each piece of gear, and the plans that are about one of them
// or about a gun that wants a plan of its own. An item that brings its own `pilot` (src/armory/README.md) is asked only
// when it is not in this table.
import {bearing, flat} from '../feet.js'
import {refuge} from '../corners.js'
import {bite, clears, lobs, throws, NEAR} from '../gunnery.js'
import {clearance} from '../paths.js'
import {armed, hide, warned, wears} from './drills.js'

const {max,min,hypot,sin,cos}=Math
const LEAP=[18,60]                       // metres to a place that is worth a leap
const JUMP=46,HIGH=12                    // metres that one leap carries, and the height of what it clears
const DROP=10                            // metres that it still flies once it has cut the engines
const COLD=45,WARM=58                    // the most heat at which it can pay for a leap, and for a jolt aside
const TRAP=[14,55]                       // metres to the target at which it lays a charge between the two
const DOOR=17                            // metres from its own feet to that charge at most
const HEAVIER=1.12                       // how much heavier it wants to be before it hooks somebody
const AGAIN=11                           // seconds between two tries
const HOOK=[14,48]                       // metres at which a harpoon is worth the shot
// Guns that only fire when the plan is about them.
export const OWN=['harpoon','napalm']

const has=(p,id)=>{const s=p.f.system?.(id);return !!s&&!s.lost&&s.left!==0}
const ready=(p,test)=>p.kit.some(w=>test(w)&&w.phase==='ready'&&!w.clock)
const mine=p=>(p.battle.fields??[]).filter(q=>q.kind==='charge'&&q.who===p.id)
const close=w=>w.spec.item!=='harpoon'&&bite(w.spec)>0&&bite(w.spec)<=NEAR,hook=w=>w.spec.item==='harpoon'
const cable=p=>(p.battle.cables??[]).some(c=>c.who===p.id&&c.phase!=='home')
// Whether the target stands on one of its charges, and it does not.
const sprung=p=>mine(p).some(q=>!q.arm&&p.mind.lost<1.5&&flat(q.on?.who===p.foe.id?p.mind.pos:q.at,p.mind.pos)<q.radius*.8&&flat(q.at,p.f.drive.pos)>q.radius+2)

// Whether to press the button now, and the seconds before it thinks of that button again.
export const PRESS={
  // One press sends them out. They look round the corner for it, so they fly while either of the two is hidden.
  drones:{rest:3,when:(p,g)=>!g.on&&g.ready!==false&&p.s.met&&p.s.d<85&&p.s.lost<8&&(p.s.hid||p.orders.show<0||p.s.threat>.5)},
  // For a plan that ends the fight, and never on a hot reactor.
  overdrive:{rest:2,when:(p,g)=>!g.on&&!!p.orders.all&&p.s.seen&&p.s.d<52&&p.s.heat<55},
  // It turns the step aside into a jolt.
  sidejets:{rest:1,when:p=>!!p.dash&&!p.dash.leap&&p.battle.time-p.dash.since<.15&&p.f.heat<WARM},
  // The second press cuts the engines, so that it comes down where it wanted to go.
  leapjets:{rest:.3,when:({dash,battle,f:{drive}})=>!!dash?.leap&&(drive.altitude<.3?battle.time-dash.since<.15:drive.altitude>4&&flat(dash.to,drive.pos)<DROP)},
  charges:{rest:.4,when:p=>!!p.toss||sprung(p)}
}
// Where a charge goes: onto the way that the target has to come, on the near side.
export function ahead(p){
  const {f,mind}=p,{pos}=f.drive,to=p.paths.next(pos,mind.pos).at,d=flat(to,pos)
  return pos.clone().lerp(to,min(1,DOOR/max(1,d))).setY(0)
}
// One leap to the place where its plan goes, over whatever stands between. It wants to land on free ground.
export function leap(p){
  const {f,at,battle}=p,{pos,altitude}=f.drive,c=f.mech.chassis,d=at?flat(at,pos):0
  if(!has(p,'leapjets')||d<LEAP[0]||d>LEAP[1]||altitude>.1||f.stun>0||f.heat>COLD)return null
  const way=bearing(pos,at),far=min(d,JUMP)
  const free=(k,room,low)=>{const x=pos.x+sin(way)*far*k,z=pos.z+cos(way)*far*k;return hypot(x,z)<p.edge-2&&battle.solids.every(s=>s.height<low||clearance(s,x,z)>c.radius+room)}
  return [.3,.5,.7].every(k=>free(k,0,HIGH))&&[.85,1,1.12].every(k=>free(k,1,0))?way:null
}

// `rush` says how a mech with a gun for close quarters goes in: from how many metres, and what it says. `false` never does.
export const gear=({near,rush={from:46,say:'Close enough.'}})=>({
  // Whoever sits behind a wall gets it from above, and whoever hides in smoke gets it there. The other guns stay loaded
  // for the moment when they come out.
  flush:{fits:armed(w=>lobs(w.spec)),hold:[2.8,5.5],say:(s,p)=>p.kit.some(w=>w.spec.item==='napalm'&&!w.clock)?'Burning you out of there.':'Over the wall, then.',
    want:(s,p)=>s.met&&s.heat<62&&s.d>24&&ready(p,w=>lobs(w.spec)&&s.d<throws(w)&&clears(p.battle,p.f,w,p.mind.pos.clone().setY(2)))?(s.hid||s.fog)&&s.lost>.6&&s.lost<9?.83:s.seen&&(s.dug||s.camps>1&&s.still)?.68:0:0,
    done:s=>s.lost===0&&!s.dug,fail:s=>s.seen&&s.d<20,
    begin:(s,p)=>{p.at=p.f.drive.pos.clone()},
    orders:(s,p)=>({at:p.at,pace:'still',brace:s.threat>.6&&s.seen,blind:true,own:OWN,main:w=>lobs(w.spec),fire:w=>lobs(w.spec)?warned(p,()=>true,1.5)(w):s.seen,heat:92})},
  // It hooks whoever weighs less, and holds on until they stand in front of its other gun.
  hook:{fits:armed(hook),hold:[2.6,6],say:'Come here.',
    want:(s,p)=>ready(p,hook)&&s.seen&&s.d>HOOK[0]&&s.d<HOOK[1]&&s.heat<62&&p.f.mech.chassis.mass>p.foe.mech.chassis.mass*HEAVIER&&!s.fear&&!(p.battle.time<p.hooked+AGAIN)?.82:0,
    done:(s,p)=>!cable(p)&&!ready(p,hook),fail:(s,p)=>s.lost>1.5&&!cable(p),
    begin:(s,p)=>{p.at=p.f.drive.pos.clone();p.hooked=p.battle.time},
    orders:(s,p)=>({at:p.at,pace:'still',brace:true,firm:true,own:OWN,main:hook,fire:w=>hook(w)?warned(p,hook,1.5)(w):s.d<24,heat:92})},
  // All the way in, with a gun that does its work there. It comes when you cannot answer, and with a cold overdrive already
  // when half of your guns are empty.
  rush:{fits:mech=>!!rush&&armed(close)(mech),hold:[2,5],say:rush.say,
    want:(s,p)=>s.met&&s.lost<1.5&&s.d<rush.from&&s.heat<62&&p.kit.some(close)&&(s.open||s.threat<(s.heat<COLD&&has(p,'overdrive')?.6:.35)||s.lame>.4&&s.threat<.7)?1.02:0,
    done:s=>s.heat>90||s.threat>.8&&!s.open,
    orders:(s,p)=>({band:[8,max(14,.6*max(...p.kit.filter(close).map(w=>bite(w.spec)),0))],pace:'run',care:0,close:true,all:true,main:close,heat:97})},
  // A charge on the way that you have to come. Its lamp is red, and a shot sets it off.
  trap:{fits:wears('charges'),hold:[1.6,2.8],say:'Mind your step.',
    want:(s,p)=>has(p,'charges')&&!mine(p).length&&s.met&&s.lost<4&&s.d>TRAP[0]&&s.d<TRAP[1]&&!s.dug&&!s.open?(s.soon<s.d-3||s.camps>0||!s.seen?.72:0):0,
    done:(s,p)=>mine(p).length>0,
    begin:(s,p)=>{p.toss=null;p.lair=refuge(p,near)},
    orders:(s,p)=>({...hide(p,s,p.lair,near),toss:true,heat:70})}
})
