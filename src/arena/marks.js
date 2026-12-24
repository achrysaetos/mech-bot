// What to shoot at. A good gunner asks three things: which function of the rival hurts it most right now, where
// the hull in front of that function lies open, and what its own guns can hit from here. The answer is a piece
// of machinery at its real place (mech/works.js) or the middle of the core.
import {MathUtils} from 'three'
import {wrap} from '../mech/drive.js'
import {family} from '../combat/family.js'
import {first, gap} from '../combat/shapes.js'
import {DEEP, STAGE, health} from '../combat/wear.js'
import {big, guns, lands} from './gunnery.js'
import {bearing, flat, pace} from './feet.js'

const {PI,abs,min,max,sqrt}=Math,{lerp:mix,clamp}=MathUtils
const KILL=4.2                           // what the end of the fight is worth, against one function of the rival
const WAIT=3                             // seconds that it adds to every reckoning, so that a scratch is not worth a change
const NEAR=.6                            // share of what gets through that reaches the piece which was aimed at
const ROOM=[.1,.5]                        // metres that have to be free round the line of fire, for a sure shot and for a wide one
const HOLE=1.7                           // how much more a mark counts whose armour is gone on this side
const HIDDEN=.5                          // and one behind a shield, which may go down again or can be walked round
const HELD=1.5                           // how much more a part counts that its plan is about
const PATIENCE=[.2,1.4]                  // seconds that a beginner and a master wait for a part to show itself again
const MELT=.6                            // the share of its `cut` that a beam reaches on average, on a part that lies bare
const SKIPS=.35                          // the share of a light round that bites into heavy armor
const BRICK=200                          // what a brick takes out of a big shot
const ROUND=[['front',0],['rear',PI],['side',PI/2],['side',-PI/2]] // where each side looks, from the front to the left
// What each kind of machinery does for the rival at this moment, from 0 to about 1.
const DOES={
  barrel:(w,c)=>1.1*c.fire(id=>w.spec.weapons.includes(id))*min(1,.4+c.d/70),
  feed:(w,c)=>c.fire(id=>w.spec.weapons.includes(id)),
  motor:(w,c)=>.6*c.fire(id=>c.hangs(id,w.spec.turns)),
  shoulder:(w,c)=>.6*c.fire(id=>c.arm(id)===w.spec.side),
  elbow:(w,c)=>.6*c.fire(id=>c.arm(id)===w.spec.side),
  optics:(w,c)=>.25+.5*c.fire(id=>c.foe.weapons[id].spec.kind==='missile'),
  // One that limps already loses less by the next joint.
  hip:(w,c)=>.5*c.walks,knee:(w,c)=>.8*c.walks,ankle:(w,c)=>.35*c.walks,
  // The quicker it is, the more it lives by its thrusters.
  thruster:(w,c)=>1.3*w.spec.load*c.swift,
  cooling:(w,c)=>.3+.7*c.foe.heat/100,
  reactor:()=>.7,gyro:()=>.45
}
// The radius of a volume as a shooter sees it.
const bulk=v=>v.shape==='box'?sqrt(4*v.half[1]*max(v.half[0],v.half[2])/PI):sqrt(2*v.r*(v.a.distanceTo(v.b)+1.6*v.r)/PI)

// Where a mark is now.
export const spot=(foe,{work})=>work?foe.drive.locate(work.spec.joint,work.spec.at):foe.centre
// A mark that is gone, or that has nothing left to break.
export const done=(foe,{work,zone})=>foe.zones[zone].lost||!!work&&(work.stage===3||foe.stowed.has(zone))

// Whether a mark lies bare on the side that looks to `from`, so that a beam bites into it.
export function bare(p,from){
  const {foe,part}=p,z=foe.zones[part?.zone]
  return !!z&&!z.vital&&!z.lost&&!(z.plate?.[foe.facing(part.zone,spot(foe,part).sub(from).normalize())]>0)
}

// What it would be worth to this pilot to take a piece of machinery away from the rival just now.
function stakes(p){
  const {f,foe,mind,skill,book,plan}=p,{mech}=foe,d=flat(mind.pos,f.drive.pos),{aim}=book.plans[plan?.id]??{}
  const power=guns(foe).map(w=>[w.id,lands(foe,w,d,f.mech,.022)+.3*lands(foe,w,min(d,w.spec.range*.6),f.mech,.022)]),all=power.reduce((sum,[,n])=>sum+n,0)||1
  const under=(joint,top)=>!!joint&&(joint===top||under(mech.joints[joint].parent,top))
  const c={foe,d,walks:min(1,foe.strain.speed)**3,swift:clamp(pace(foe).run/pace(f).run,.4,1.5),fire:fits=>power.reduce((sum,[id,n])=>sum+(fits(id)?n:0),0)/all,
    arm:id=>foe.armOf[mech.weapons[id].mounts[0]],hangs:(id,joint)=>under(mech.mounts[mech.weapons[id].mounts[0]].joint,joint)}
  const likes=kind=>(book.hunts?.[kind]??1)*(aim?.includes(kind)?HELD:1)
  // A beginner thinks of the whole machine.
  return w=>DOES[w.spec.kind](w,c)*likes(w.spec.kind)*(1-(foe.strain.k[w.id]??0))*mix(.35,1,skill)
}
const inside=(foe,seen)=>Object.values(foe.works).filter(w=>!done(foe,{work:w,zone:w.zone})&&seen(w.zone))
// The best hole in the armour of the rival: {zone,way,off}. `way` is the bearing from the rival that looks into it, and
// `off` how many radians round the rival that is from here.
export function opening(p){
  const {f,foe,mind}=p,here=bearing(mind.pos,f.drive.pos),worth=stakes(p),values={}
  for(const w of inside(foe,zone=>!!foe.zones[zone].plate))values[w.zone]=(values[w.zone]??0)+worth(w)
  let best=.3,hole=null
  for(const [zone,value] of Object.entries(values))for(const [side,turn] of ROUND){
    if(foe.zones[zone].plate[side]>0||/^(arm|leg)L$/.test(zone)&&turn<0||/^(arm|leg)R$/.test(zone)&&turn>0&&side==='side')continue
    const way=(foe.upper.has(zone)?mind.chest:mind.yaw)+turn,off=abs(wrap(way-here)),score=value*(1.3-.3*off)
    if(score>best){best=score;hole={zone,way,off}}
  }
  return hole
}
// The best mark from `from`: {work,zone}. `work` is null for the core itself. A good pilot stays with a part for as
// long as that pays: until it is dead, or until the rival turns another side of it this way.
export function pick(p,from){
  const {f,foe,mind,skill,battle:{time}}=p,{volumes,mech}=foe,d=flat(mind.pos,f.drive.pos),kit=p.kit.filter(w=>p.may(w)),worth=stakes(p)
  // Everybody misjudges a little, and sticks to that.
  const taste=id=>p.taste[id]??=1+p.normal()*mix(.45,.07,skill)
  const rates={},values={},room=clamp(.15*d*(p.sway+f.spread),...ROOM)
  const works=inside(foe,zone=>volumes.some(v=>v.zone===zone))
  for(const w of works)values[w.zone]=(values[w.zone]??0)+worth(w)
  // Damage per second that it lands on a volume of this size. Missiles go for the middle of the target by themselves.
  const rate=(size,core,on='')=>rates[size+core+on]??=kit.reduce((sum,w)=>sum+(core||w.spec.kind!=='missile'?lands(f,w,d,mech,p.sway+f.spread,size)*(on==='bare'&&w.spec.cut?MELT*w.spec.cut:on==='thick'&&family(w.spec)==='stream'?SKIPS:1):0),0)
  const held=p.part&&!done(foe,p.part)?p.part:null
  const weigh=mark=>{
    const {work,zone}=mark,z=foe.zones[zone],at=spot(foe,mark),own=volumes.filter(v=>v.zone===zone),core=!!z.vital
    const step=at.clone().sub(from),hit=first(from,step,volumes,room),skin=first(from,step,own,.1)?.t??1
    // Too deep inside to be reached from this side.
    if(work&&step.length()*(1-skin)>DEEP*mech.height/13.5)return 0
    let before=0,luck=1,thick=false
    if(hit&&hit.zone!==zone){
      // Whatever hangs in front has to go first. An arm or a leg in the way does not go.
      if(!mech.zones[hit.zone].sheds)return 0
      before=/^brick/.test(hit.zone)&&p.gun&&big(p.gun.spec)?BRICK:foe.zones[hit.zone].hp
      // Heavy armor stays where it is, a shield does not.
      const {bolted,on}=mech.zones[hit.zone]
      thick=bolted&&!!on;if(bolted&&!on)luck=HIDDEN
    }
    if(!p.sees(from,at))return 0
    const near=own.reduce((a,v)=>{const g=gap(at,v);return !a||g<a.g?{g,v}:a},null).v,side=foe.facing(zone,step.normalize()),plate=(z.plate?.[side]??0)*p.battle.ask('hard',1,foe,z,side),size=+bulk(near).toFixed(1),dps=max(.01,rate(size,core)),deeper=core?dps:max(.01,rate(size,core,'bare'))
    if(z.plate&&!plate)luck*=HOLE
    // Damage through the plate, and then what is left without it, where a beam bites deeper.
    const seconds=(through,then)=>before/(thick?max(.01,rate(size,core,'thick')):dps)+through/dps+then/deeper+WAIT
    let score=(core?KILL:.7*(values[zone]??0))/seconds(min(z.hp,plate),max(0,z.hp-plate))
    if(work)score+=worth(work)/seconds(plate,max(0,STAGE[2]-work.wear)*health(foe,work)/NEAR)
    // It stays with a part that it has begun, but not once something is held in front of it.
    return score*luck*taste(work?.id??zone)*(mark===held&&!before?1+.9*skill:1)
  }
  let mark=held,best=held?weigh(held):0
  if(best)p.shown=time
  else if(held&&time-p.shown<mix(...PATIENCE,skill))return held
  for(const other of [...Object.values(foe.zones).filter(z=>z.vital).map(z=>({work:null,zone:z.name})),...works.map(work=>({work,zone:work.zone}))]){
    const score=weigh(other)
    if(score>best){best=score;mark=other}
  }
  if(mark!==held)p.shown=time
  return mark
}
