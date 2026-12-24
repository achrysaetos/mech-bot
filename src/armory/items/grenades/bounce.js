// How a grenade flies: it bounces off walls, cover and the floor, and rolls. The first thing it touches lights the fuse. A
// mech sets it off at once. It can be shot out of the air like any other shell.
// `foresee` follows one in thought, for a sight or a computer pilot, by the same rules.
const {exp,min}=Math
export const FUSE=.95                     // seconds from the first touch to the burst
const SPRING={floor:.42,wall:.5},GRIP={floor:.55,wall:.75}  // shares that are left of the speed into a surface and along it
const DRAG=1.1                            // what rolling costs, as a share of its speed a second
const ROLL=1.6                            // slower than this off the floor, m/s, and it stays down
const LOUD=14                             // speed of a blow that sounds as loud as it can
const FLOOR=[0,1,0]

const is=spec=>spec.item==='grenades'
// One tick. `hit` is what lies in the way of `step`. Returns what the battle should go on with, or null when the grenade has
// been moved here. `burst` and `knock` are told what happens.
function roll(battle,owner,s,hit,step,dt,{burst,knock}){
  // It falls until it meets something, however far that is.
  s.left=Infinity
  if(s.fuse!==undefined&&(s.fuse-=dt)<=0){burst(s);return null}
  if(hit.t>1||hit.who!==null)return hit
  const {vel,at}=s,spot=at.clone().addScaledVector(step,hit.t),flat=spot.y<.06,touch=flat?{normal:FLOOR}:battle.met?.(spot)??{normal:FLOOR}
  s.fuse??=FUSE
  if(flat&&vel.y>-ROLL){
    // It rolls on along the floor for the rest of the tick.
    vel.y=0;vel.multiplyScalar(exp(-DRAG*dt));step.copy(vel).multiplyScalar(dt);at.y=.01
    const next=battle.trace(at,step,s.spec.radius,owner)
    return next.t<=1&&next.who===null?(turn(s,at.clone().addScaledVector(step,next.t),battle.met?.(at)??touch,knock),null):next
  }
  turn(s,spot,touch,knock)
  return null
}
// Throws it back from a surface.
function turn(s,spot,{normal,material},knock){
  const {vel}=s,out=vel.clone().set(...normal)
  // At an edge the surface may face away. Then it comes back the way it went.
  if(vel.dot(out)>=0)out.copy(vel).negate().normalize()
  const into=-vel.dot(out),on=out.y>.7?'floor':'wall'
  vel.addScaledVector(out,into).multiplyScalar(GRIP[on]).addScaledVector(out,into*SPRING[on])
  s.at.copy(spot).addScaledVector(out,.02)
  knock(s,into,material)
}
export function bounces(battle){
  return {
    path:(known,f,spec,at,dir)=>is(spec)?foresee(battle,f,spec,at,dir):known,
    flight(hit,s,step,dt){
      if(!hit||!is(s.spec))return hit
      return roll(battle,battle.fighters[s.who],s,hit,step,dt,{
        burst:s=>{
          s.spent=true;s.at.y=Math.max(.3,s.at.y)
          battle.strike(battle.fighters[s.who],s.spec,{t:0,who:null,zone:null},s.at.clone(),s.vel.clone().setY(-1).normalize(),{shot:s.id})
        },
        knock:(s,speed)=>speed>1.2&&battle.emit('gear',{who:s.who,weapon:s.weapon,what:'bounce',shot:s.id,at:s.at.toArray().map(n=>Math.round(n*1e3)/1e3),force:min(1,speed/LOUD)})
      })
    }
  }
}
// Where a grenade goes that leaves `at` along `dir`: {points:[Vector3,...] about every `gap` metres, touch, end, who, time}.
// `touch` is the point where the fuse lights and `who` the mech that it hits on the way, or null.
export function foresee(battle,f,spec,at,dir,{dt=1/60,gap=1.5}={}){
  const s={spec,who:f.id,at:at.clone(),vel:dir.clone().setLength(spec.speed)},points=[at.clone()]
  let touch=null,done=false,who=null,time=0,far=0
  const told={burst(){done=true},knock(s){touch??=s.at.clone();points.push(s.at.clone());far=0}}
  while(!done&&time<8){
    time+=dt;s.vel.y-=spec.drop*dt
    const step=s.vel.clone().multiplyScalar(dt),hit=roll(battle,f,s,battle.trace(s.at,step,spec.radius,f),step,dt,told)
    if(!hit)continue
    s.at.addScaledVector(step,min(1,hit.t));far+=step.length()
    if(hit.t<=1){who=hit.who;done=true}
    if(far>=gap){far=0;points.push(s.at.clone())}
  }
  points.push(s.at.clone())
  return {points,touch,end:s.at,who,time}
}
