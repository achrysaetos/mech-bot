// When a pilot uses what it wears itself: the button of each piece of gear, and the plans that are about one of them
// or about a gun that wants a plan of its own. An item that brings its own `pilot` (src/armory/README.md) is asked only
// when it is not in this table.
import {bearing, flat} from '../feet.js'
import {refuge} from '../corners.js'
import {bite, clears, lobs, throws, NEAR} from '../gunnery.js'
import {clearance} from '../paths.js'
import {CABLE} from '../../combat/cable.js'
import {FLIGHT} from '../../armory/items/charges/rules.js'
import {armed, hide, warned, wears} from './drills.js'

const {max,min,hypot,sin,cos}=Math
const LEAP=[18,75]                       // metres to a place that is worth a leap
const JUMP=46,HIGH=12                    // metres that one leap carries, and the height of what it clears
const PLUNGE=36                          // metres to somebody on whom it comes down before they walk off
const BESIDE=48                          // metres that a gun reaches which is worth more beside somebody
const DROP=10                            // metres that it still flies once it has cut the engines
const COOL=30,COLD=45,WARM=58            // the most heat at which it can pay for overdrive, for a leap and for a jolt aside
const TRAP=[14,55]                       // metres to the target at which it lays a charge between the two
const DOOR=17                            // metres from its own feet to that charge at most
const STICK=34                           // metres at which it throws a charge at the mech itself
const HEAVIER=.95                        // times the weight of somebody that it pulls to itself, from its stance
const RUNS=7                             // metres that somebody gets away from it in about a second
const AGAIN=8                            // seconds between two tries
const SET=1                              // seconds on the same course after which it counts on that
const HOOK=[14,48]                       // metres at which a harpoon is worth the shot
// Guns that only fire when the plan is about them, and guns that throw at a place. What they throw is long on its way, so
// it is for somebody who will be there when it lands: on one knee, with open vents, held up, behind a wall, or on a
// straight way.
export const OWN=['harpoon'],SLOW=['mortars','napalm']
export const ripe=s=>s.dug||s.open||s.still||s.steady>SET||!s.seen&&s.lost>.4

const has=(p,id)=>{const s=p.f.system?.(id);return !!s&&!s.lost&&s.left!==0}
const ready=(p,test)=>p.kit.some(w=>test(w)&&w.phase==='ready'&&!w.clock)
const mine=p=>(p.battle.fields??[]).filter(q=>q.kind==='charge'&&q.who===p.id)
export const close=w=>w.spec.item!=='harpoon'&&bite(w.spec)>0&&bite(w.spec)<=NEAR
const hook=w=>w.spec.item==='harpoon'
const cable=p=>(p.battle.cables??[]).some(c=>c.who===p.id&&c.phase!=='home')
// Whether the target stands on one of its charges, and it does not.
const sprung=p=>mine(p).some(q=>!q.arm&&p.mind.lost<3&&flat(q.on?.who===p.foe.id?p.mind.pos:q.at,p.mind.pos)<q.radius*.95&&flat(q.at,p.f.drive.pos)>q.radius+2)

// Whether to press the button now, and the seconds before it thinks of that button again.
export const PRESS={
  // One press sends them out. They look round the corner for it, so they fly while either of the two is hidden.
  drones:{rest:3,when:(p,g)=>!g.on&&g.ready!==false&&p.s.met&&p.s.d<85&&p.s.lost<8&&(p.s.hid||p.orders.show<0||p.s.threat>.5)},
  // For a plan that ends the fight or a target that cannot answer, and only on a cold reactor: all its heat is time.
  overdrive:{rest:2,when:(p,g)=>!g.on&&(!!p.orders.all||p.s.open)&&!p.orders.call&&!p.charging&&p.s.seen&&p.s.d<52&&p.f.heat<COOL},
  // It turns the step aside into a jolt.
  sidejets:{rest:1,when:p=>!!p.dash&&!p.dash.leap&&p.battle.time-p.dash.since<.15&&p.f.heat<WARM},
  // The second press cuts the engines, so that it comes down where it wanted to go.
  leapjets:{rest:.3,when:({dash,battle,f:{drive}})=>!!dash?.leap&&(drive.altitude<.3?battle.time-dash.since<.15:drive.altitude>4&&flat(dash.to,drive.pos)<DROP)},
  charges:{rest:.4,when:p=>!!p.toss||sprung(p)},
  // In a cloud missiles lose it and a laser gets weak. For the rest there is a plan, `veil`.
  smoke:{rest:7,when:({s})=>s.cool&&s.seen&&(s.locks>1||s.burnt)}
}
// Where a charge goes: onto a mech that is close, or else onto the way that it has to come, on the near side.
export function ahead(p){
  const {f,mind,foe}=p,{pos}=f.drive,far=flat(mind.pos,pos)
  if(mind.seen&&far<STICK)return mind.pos.clone().addScaledVector(mind.vel,far/FLIGHT.speed).setY(mind.y+foe.mech.height*.45)
  const to=p.paths.next(pos,mind.pos).at,d=flat(to,pos)
  return pos.clone().lerp(to,min(1,DOOR/max(1,d))).setY(0)
}
// One leap to the place `at` where its plan goes, over whatever stands between. It wants to land on free ground. Where
// nothing stands between, it only leaps for a plan that says so.
export function leap(p,at,anyway=false){
  const {f,battle}=p,{pos,altitude}=f.drive,c=f.mech.chassis,d=at?flat(at,pos):0
  if(!has(p,'leapjets')||d<LEAP[0]||d>LEAP[1]||altitude>.1||f.stun>0||f.heat>COLD||!anyway&&p.sees(p.eye(pos),p.eye(at)))return null
  const way=bearing(pos,at),far=min(d,JUMP)
  const free=(k,room,low)=>{const x=pos.x+sin(way)*far*k,z=pos.z+cos(way)*far*k;return hypot(x,z)<p.edge-2&&battle.solids.every(s=>s.height<low||clearance(s,x,z)>c.radius+room)}
  return [.3,.5,.7].every(k=>free(k,0,HIGH))&&[.85,1,1.12].every(k=>free(k,1,0))?way:null
}

// What a cable is good for. `go` is for a light mech, which does not bring the other one but itself.
const HOOKS=[
  {say:'That comes off.',when:(s,{part,foe})=>{const z=foe.zones[part?.zone];return !!z&&!z.lost&&foe.mech.zones[part.zone].sheds&&z.hp<=CABLE.loose*z.max}},
  {say:'Get up.',when:s=>s.dug&&s.threat>.3},
  {say:'You stay here.',when:s=>s.soon>s.d+RUNS},
  {say:'Come here.',when:(s,{f,foe})=>!s.fear&&f.mech.chassis.mass>foe.mech.chassis.mass*HEAVIER},
  {say:'Reeling myself in.',go:true,when:(s,p)=>p.kit.some(close)&&(s.open||s.threat<.35)}
]
const reason=(s,p)=>HOOKS.find(({when})=>when(s,p))

// `rush` says how a mech with a gun for close quarters goes in: from how many metres, and what it says. `false` never does.
export const gear=({near,rush={from:46,say:'Close enough.'}})=>({
  // Whoever sits behind a wall gets it from above, and whoever hides in smoke gets it there. The other guns stay loaded
  // for the moment when they come out.
  flush:{fits:armed(w=>lobs(w.spec)),hold:[2.8,5.5],say:(s,p)=>p.kit.some(w=>w.spec.item==='napalm'&&!w.clock)?'Burning you out of there.':'Over the wall, then.',
    want:(s,p)=>s.met&&s.heat<62&&s.d>24&&ready(p,w=>lobs(w.spec)&&s.d<throws(w)&&clears(p.battle,p.f,w,p.mind.pos.clone().setY(2)))?(s.hid||s.fog)&&s.lost>.4&&s.lost<9?.9:s.seen&&(s.dug||s.camps>1&&s.still)?.68:0:0,
    done:s=>s.lost===0&&!s.dug,fail:s=>s.seen&&s.d<20,
    begin:(s,p)=>{p.at=p.f.drive.pos.clone()},
    orders:(s,p)=>({at:p.at,pace:'still',brace:s.threat>.6&&s.seen,blind:true,own:OWN,main:w=>lobs(w.spec),fire:w=>lobs(w.spec)?warned(p,()=>true,1.5)(w):s.seen,heat:92})},
  // It hooks somebody for a reason, says which, and holds on.
  hook:{fits:armed(hook),hold:[2.6,6],say:(s,p)=>p.why.say,
    want:(s,p)=>ready(p,hook)&&s.seen&&s.d>HOOK[0]&&s.d<HOOK[1]&&s.heat<62&&!(p.battle.time<p.hooked+AGAIN)&&reason(s,p)?.86:0,
    done:(s,p)=>!cable(p)&&!ready(p,hook),fail:(s,p)=>s.lost>1.5&&!cable(p),
    begin:(s,p)=>{p.why=reason(s,p)??HOOKS[0];p.at=p.f.drive.pos.clone();p.hooked=p.battle.time},
    orders:(s,p)=>({...p.why.go?{band:[8,14],pace:cable(p)?'run':'walk',close:true}:{at:p.at,pace:'still',brace:!p.kit.some(w=>hook(w)&&w.spec.place===p.f.mech.brace?.rests),firm:true},own:OWN,main:hook,fire:w=>hook(w)?warned(p,hook,1.5)(w):s.d<24||!ready(p,hook),heat:92})},
  // All the way in, with a gun that does its work there. It comes when you cannot answer, and with a cold overdrive already
  // when half of your guns are empty.
  rush:{fits:mech=>!!rush&&armed(close)(mech),hold:[2,5],say:rush.say,
    want:(s,p)=>s.met&&s.lost<1.5&&s.d<rush.from&&s.heat<62&&p.kit.some(close)&&(s.open||s.threat<(s.heat<COOL&&has(p,'overdrive')?.6:.35)||s.lame>.4&&s.threat<.7)?1.02:0,
    done:s=>s.heat>90||s.threat>.8&&!s.open,
    orders:(s,p)=>({band:[8,max(14,.6*max(...p.kit.filter(close).map(w=>bite(w.spec)),0))],pace:'run',care:0,close:true,all:true,main:close,heat:97})},
  // Down on somebody who kneels, vents or shoots from behind a wall, and who cannot hurt it more there. The landing shakes
  // them, and then it stands beside them with a gun for that.
  drop:{fits:mech=>near<50&&wears('leapjets')(mech)&&armed(w=>w.spec.item!=='harpoon'&&bite(w.spec)>0&&bite(w.spec)<BESIDE)(mech),hold:[1.6,4.5],say:'Look up.',
    want:(s,p)=>s.met&&s.lost<4&&!s.fear&&(s.dug||s.open||s.camps>1)&&s.d<PLUNGE&&leap(p,p.mind.pos,true)!==null?.88:0,
    done:(s,p)=>!p.dash,
    orders:(s,p)=>({at:p.mind.pos.clone(),pace:'run',leap:true,close:true,all:true,heat:92})},
  // A charge onto you when you are close, or else on the way that you have to come. Its lamp is red, and a shot sets it off.
  trap:{fits:wears('charges'),hold:[1.6,2.8],say:s=>s.seen&&s.d<STICK?'Hold this for me.':'Mind your step.',
    want:(s,p)=>has(p,'charges')&&!mine(p).length&&s.met&&s.lost<4&&s.d>TRAP[0]&&s.d<TRAP[1]?s.seen&&s.d<STICK?.8:!s.dug&&!s.open&&(s.soon<s.d-3||s.camps>0||!s.seen)?.72:0:0,
    done:(s,p)=>mine(p).length>0,
    begin:(s,p)=>{p.toss=null;p.lair=refuge(p,near)},
    orders:(s,p)=>({...hide(p,s,p.lair,near),toss:true,heat:70})}
})
