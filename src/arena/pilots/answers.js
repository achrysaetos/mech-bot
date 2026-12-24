// What a pilot does about the things that you carry. read() is what it sees on you and in the air between you, and
// the survey takes that along. heed() bends the orders of any plan to it. Then come the plans that are an answer
// themselves, and greet(), the line in which it names what it has seen on you.
// Drones, cables, fire and charges come from the rules of those items. Without them on the field there is no answer.
import {flat} from '../feet.js'
import {refuge} from '../corners.js'
import {big, bite, guns, lobs, volley, NEAR} from '../gunnery.js'
import {armed, hide} from './drills.js'
import {close} from './gear.js'

const {max,min}=Math
const CLEAR=3                            // metres that it stays outside the reach of a close gun
const LULL=1                             // seconds that a close gun still needs, for it to be harmless
const LOCKED=3                           // missiles in the air that are worth a run to a wall
const RUN=17                             // metres to a wall that it still reaches before they arrive
const SOON=2.2                           // seconds of flight in which it takes notice of them
const FLOCK=50                           // metres at which drones are worth its guns
const LINE=1/3                           // how far along a cable it aims, from its own end

// Whether a gun could do its worst in the next second. A tank has to fill up again.
const live=w=>(w.phase!=='ready'||w.clock<LULL)&&(w.pressure??1)>.15
// A gun that one can hit something small with, and that is not a waste on it.
const quick=({spec})=>spec.kind!=='missile'&&!lobs(spec)&&spec.range>30&&volley(spec)<100
export function read(p){
  const {f,foe,mind,battle}=p,{pos}=f.drive,runs=id=>{const s=foe.system?.(id);return !!s&&!s.lost&&!!s.on},theirs=who=>battle.fighters[who]?.team!==f.team
  const eye=p.eye(pos),kit=guns(foe).filter(w=>w.spec.item!=='harpoon'),shots=battle.shots.filter(o=>!o.spent&&theirs(o.who)&&o.spec.homing>=1)
  return {
    // Metres that your close guns reach, 0 without one, and while none of them can fire.
    fear:foe.overheated||foe.stun>0||foe.open?0:max(0,...kit.filter(live).map(w=>bite(w.spec,f.mech)).filter(d=>d&&d<=NEAR)),
    over:kit.some(w=>lobs(w.spec)),                                       // you can shoot over its wall
    locks:shots.filter(o=>{const to=eye.clone().sub(o.at),d=to.length();return o.vel.dot(to)>0&&d<SOON*o.spec.speed}).length, // missiles on their way
    wild:runs('overdrive'),
    // A beam on its hull, or somebody in his stance with a big gun that reaches this far. Smoke is for these.
    burnt:!!mind.seen&&kit.some(w=>w.spec.cut&&w.phase==='firing'),
    sniped:!!mind.seen&&mind.dug&&kit.some(w=>big(w.spec)&&w.spec.range>=100&&w.clock<LULL),
    flock:(battle.drones??[]).filter(d=>theirs(d.who)&&d.at.distanceTo(eye)<FLOCK).length,
    line:(battle.cables??[]).some(c=>c.target===f.id&&c.phase!=='home'),
    burns:f.burning>0,
    thick:Object.values(foe.mech.zones).filter(z=>z.on&&z.bolted&&!foe.zones[z.name]?.lost).length>2, // heavy armor over your front
    fog:mind.lost>0&&!mind.hid&&(battle.clouds??[]).some(c=>flat(c.at,mind.pos)<c.radius+3) // you went into smoke
  }
}
// The small thing that a plan shoots at instead of the mech: {at, vel}, or null when it is gone.
export function prey(p,what){
  const {f,battle}=p,eye=p.eye(f.drive.pos),team=who=>battle.fighters[who].team
  if(what==='drones'){
    // One that has stopped to shoot is the easier one.
    const [d]=(battle.drones??[]).filter(d=>team(d.who)!==f.team&&p.sees(eye,d.at)).sort((a,b)=>a.at.distanceTo(eye)+2*a.vel.length()-b.at.distanceTo(eye)-2*b.vel.length())
    return d?{at:d.at,vel:d.vel}:null
  }
  const c=(battle.cables??[]).find(c=>c.target===f.id&&c.phase!=='home')
  return c?{at:c.at.clone().lerp(c.from,LINE),vel:f.drive.vel}:null
}
// Metres that keep it out of a close gun which reaches `reach`, 0 when its own guns reach no further than that.
function outside(p,reach){
  const near=reach+CLEAR
  return max(0,...p.kit.map(w=>bite(w.spec,p.foe.mech)))<near+2?0:near
}
export function heed(orders,s,p){
  // Fire goes out sooner on the run, and its own guns only add to the heat.
  if(s.burns&&!p.f.swap)return {...orders,...orders.pace==='still'?{at:null,band:[s.d-6,s.d+14],side:.6*p.book.side}:{},pace:'run',brace:false,firm:false,heat:min(orders.heat??75,55)}
  // It stays outside the reach of a close gun for as long as that can fire and its own guns reach further. A plan that is
  // about coming close has weighed that already.
  const {band,close}=orders
  if(!band||!s.fear||close)return orders
  const near=outside(p,s.fear)
  return !near||band[0]>=near?orders:{...orders,band:[near,max(band[1],near+10)]}
}

// `off` is for a mech whose own book has no plan for someone who comes too close.
export const off={hold:[1.6,4],say:'That is close enough.',
  want:(s,p)=>s.fear&&s.seen&&min(s.d,s.soon+4)<s.fear+2?.86:0,done:s=>!s.fear||s.d>s.fear+16,
  orders:(s,p)=>({band:[(s.fear||20)+14,(s.fear||20)+38],pace:'run',care:.7,side:.35*p.book.side,heat:88})}
export const answers=({near})=>({
  // Whoever runs wild cooks after a few seconds. Until then it is not there.
  outlast:{own:true,hold:[2,6],say:'Burn yourself out.',want:s=>s.wild&&s.met&&!s.open?.97:0,done:s=>!s.wild,
    begin:(s,p)=>{p.lair=refuge(p,near)},
    orders:(s,p)=>({...hide(p,s,p.lair,near),heat:55})},
  // Guided missiles do not fly through a wall. Too far from one, it shoots on and takes them.
  duck:{hold:[1.5,3],say:'Missiles. Behind the wall.',
    want:(s,p)=>{
      if(s.locks<LOCKED||s.heat>90)return 0
      const lair=refuge(p,near)
      p.shelter=lair.at&&flat(lair.at,p.f.drive.pos)<RUN?lair:null
      return p.shelter?.98:0
    },
    done:s=>!s.locks,
    begin:(s,p)=>{p.lair=p.shelter??refuge(p,near)},
    orders:(s,p)=>({...hide(p,s,p.lair,near),heat:70})},
  // Two small flyers. A burst takes one down, and it is an easy mark while it stops to shoot.
  swat:{fits:armed(quick),hold:[1.5,4],say:'Get those off me.',want:(s,p)=>s.flock&&s.heat<70&&!s.open&&p.kit.some(quick)&&prey(p,'drones')?.84:0,done:s=>!s.flock,
    orders:(s,p)=>({band:[max(near,s.fear+CLEAR),near*2.2],pace:'walk',side:.4*p.book.side,care:.6,prey:'drones',fire:quick,heat:88})},
  // It plants its feet against the pull and shoots the cable.
  cut:{urgent:true,hold:[1.5,4],say:'Cut that line.',want:s=>s.line?1.4:0,done:s=>!s.line,
    begin:(s,p)=>{p.at=p.f.drive.pos.clone()},
    orders:(s,p)=>({at:p.at,pace:'still',brace:true,firm:true,prey:'cable',heat:97})}
})

// What it says when it has seen this on you. Each line is a promise, and the code above keeps it. What a rival can
// promise depends on what it carries itself: with a gun for close quarters it comes in when yours are empty (`rush`,
// `dive`), and with nothing else it comes in anyway.
const storms=p=>!!p.book.plans.rush&&p.kit.some(close)
const shy=(id,name,line)=>p=>{
  const reach=bite(guns(p.foe).find(w=>w.spec.item===id)?.spec??{},p.f.mech)
  if(!reach||storms(p))return reach?name+' I come in when your guns are empty.':null
  return reach>NEAR?null:outside(p,reach)?line:name+' I come close all the same.'
}
const over=p=>p.book.plans.corner?'You shoot over walls. I will not stay at a corner.':'You shoot over walls. I will not sit still.'
const missiles='Missiles. I run for a wall when they come.'
const LINES={
  flamethrower:shy('flamethrower','A flamethrower.','A flamethrower. I stay out of its reach.'),
  breach:shy('breach','A shotgun.','A shotgun. Not up close, then.'),
  harpoon:'A harpoon. I will shoot at the cable.',
  drones:'Drones. I will shoot those down.',
  overdrive:p=>storms(p)||p.book.plans.dive?'Overdrive. I wait until your guns are empty.':'Overdrive. I can wait that out.',
  cutter:'A laser. I will turn a bare leg away from it.',
  heavy:p=>p.book.plans.flank||p.book.plans.dive?'Thick plates in front. Your back has none.':null,
  rack:missiles,swarm:missiles,mortars:over,napalm:over,grenades:over
}
export function greet(p){
  const line=p.foe.mech.items.map(({id})=>typeof LINES[id]==='function'?LINES[id](p):LINES[id]).find(line=>line&&!p.told.has(line))
  if(line)p.told.add(line)
  return line
}
