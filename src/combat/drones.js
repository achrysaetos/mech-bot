// The rules of the attack drones. A press sends them off the rack, one after the other. Each takes its own side of the
// enemy that the pilot aims at, hangs still for a second, fires a burst at the part under his aim, and moves on. When
// the drum is empty, or on the next press, it comes home, sits down on its sled and loads.
//
// A drone stays a zone of its mech, so everything that can hit the mech can hit it. On the rack its joints follow the
// body. In the air this file puts them where it flies. The rest of the game reads battle.drones: the ones in the air,
// {who,team,zone,n,at,vel,r,phase,...}.
import {Vector3, Quaternion, Matrix4, Euler, MathUtils} from 'three'
import {turned} from '../mech/drive.js'
import {cast, nearest} from './shapes.js'
import {dock} from '../armory/items/drones/model.js'

const {min,max,abs,sin,cos,atan2,asin,sqrt,exp,hypot,PI}=Math,{clamp,damp,smoothstep}=MathUtils
const vector=(...v)=>new Vector3(...v),Y=vector(0,1,0),FORE=vector(0,0,1),STILL=vector(),TAU=2*PI
const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
const angles=new Euler(),spare=new Quaternion(),level=(yaw,pitch=0,roll=0,out=new Quaternion())=>out.setFromEuler(angles.set(pitch,yaw,roll,'YXZ'))

export const DRUM=60,LOAD=9            // rounds in a drum, and seconds to fill an empty one
const APART=.4                         // seconds between the two
const SPIN=.42,THROW=.2,LEAP=.42       // seconds: fans run up, the sled throws, the wing opens
const PUNCH=14                         // m/s off the end of the rail
const SPEED=24,PULL=30                 // m/s and m/s² in the air
const STEADY=.4,BURST=10,BEAT=.07      // seconds that it hangs still before a burst, rounds in it, and seconds between two
const SLEW=.5,SWING=5.5                // rad/s that it can follow with while it fires, and otherwise
const NEAR=62                          // metres from which it opens fire
const SURE=.045                        // radians off the line that are still good enough to fire
const TOUCH=1.4                        // metres beside a part in which the aim still means that part
const LOST=4                           // seconds that they remember an enemy whom nobody sees
const WAIT=1.5                         // seconds without a clear line before it looks for another place
const SETTLE=.85,STOW=.5               // seconds to sit down on the sled, and for the sled to go down with it
const FALL=1                           // and to fall as itself when it is shot down
const ROOM=1.5,CEILING=19,FLOOR=3.2    // metres of air that it wants round it, above the floor and below the roof
const SIDES=[1.2,.85,1.6,.5,2.1,.1,-.4],FAR=[19,25,14],HIGH=[8.5,12]     // places round the enemy: radians off the line to the owner, metres away and up

export const flyers=mech=>[0,1].filter(n=>mech.zones['drone'+n])

class Drone{
  constructor(f,n){
    const {mech}=f,own=name=>'drones:'+name+n,hull=mech.joints[own('hull')],base=mech.parts[own('hull')].base.clone().multiply(dock(n)),turn=new Quaternion(),size=vector()
    base.decompose(vector(),turn,size)
    Object.assign(this,{f,n,who:f.id,team:f.team,zone:'drone'+n,mount:'drones.'+(n+1),r:1.7*size.x,size:size.x,hull,rest:turn,back:turn.clone().invert(),
      joints:mech.order.filter(name=>name===hull.name||[own('barrel'),own('beam')].includes(name)||new RegExp('^drones:(duct|rotor)'+n).test(name)),
      at:vector(),vel:vector(),turn:new Quaternion(),push:vector(),home:{at:vector(),turn:new Quaternion()},goal:vector(),mark:null})
    this.dock(DRUM)
  }
  dock(rounds=this.rounds){Object.assign(this,{phase:'rest',clock:0,sent:false,recall:false,rounds,left:0,lift:0,free:0,fold:0,kick:0,rate:0,spin:0,tilt:[0,0],post:null,blind:0,way:null,look:0,hurt:0});this.vel.set(0,0,0)}
  get lost(){return this.f.zones[this.zone].lost}
  get aloft(){return AIR.has(this.phase)}
  get nose(){return FORE.clone().applyQuaternion(this.turn)}
  go(phase){this.phase=phase;this.clock=0}
}
// The phases off the rack, in which this file places it.
const AIR=new Set(['leap','fly','steady','burst','home','perch','wreck'])

export const drones=battle=>{
  const teams=battle.fighters.map(f=>{
    const s=f.system('drones'),n=s?flyers(f.mech):[]
    if(!n.length)return null
    const w=f.weapons.drones,team={f,s,w,list:n.map(i=>new Drone(f,i)),shot:{...w.spec,kind:'shell'},mark:null,seen:Infinity,known:vector(),drift:vector(),count:s.rounds,was:f.drive.pos.clone(),quiet:false}
    // Of what an earlier fight has left it lost the last ones.
    team.list.slice(s.rounds).forEach(d=>Object.assign(f.zones[d.zone],{hp:0,lost:true}))
    s.on=false;s.drones=team.list;s.cease=()=>{for(const d of team.list)d.recall=true;team.quiet=true};s.home=()=>home(team)
    return team
  })
  battle.drones=[]
  const say=(d,stage,more)=>battle.emit('drone',{who:d.who,n:d.n,stage,at:round(d.at),...more})
  // Everything back on the rack at once: a new round, or a cut in a film.
  function home(t){
    for(const d of t.list)if(!d.lost)d.dock()
    t.quiet=false;t.mark=null;t.seen=Infinity;t.s.on=false;t.f.aloft.clear()
    // Coming home is not the crew bringing new ones.
    if(t.fresh!==undefined)t.fresh=false
    for(const d of t.list)cue(d)
  }
  function cue(d){
    const {cues}=d.f.drive,{n}=d
    for(const k of ['lift','free','fold','kick'])cues[k+n+'.drones']=d[k]
    cues['turn'+n+'.drones']=d.spin;cues['tilt'+n+'a.drones']=d.tilt[0];cues['tilt'+n+'b.drones']=d.tilt[1]
  }
  const open=(from,to,r=.12)=>{const step=to.clone().sub(from);return !battle.solids.some(s=>cast(from,step,s,r,1)<1)}
  const eye=f=>f.middle.setY(f.drive.altitude+f.mech.height*.8)

  // ---- what they shoot at ----
  // The enemy closest to the line of the pilot's aim, and the part of it that the aim lies on. They keep that part in
  // mind for as long as he does not point at another one, also when a wall comes between him and the enemy.
  function watch(t,dt){
    const {f}=t,{aim,target}=f.input,foes=battle.fighters.filter(e=>e.alive&&e.team!==f.team)
    t.seen+=dt
    if(aim&&foes.length){
      const from=eye(f),point=vector(...aim),line=point.clone().sub(from),off=e=>line.angleTo(e.centre.sub(from))
      const e=foes.find(e=>e.id===target)??foes.reduce((a,b)=>off(b)<off(a)?b:a)
      if(e.id!==t.mark?.who){t.mark={who:e.id,row:null};t.seen=Infinity}
      const spot=nearest(point,e.volumes)
      if(spot.near<TOUCH){
        const place=v=>e.drive.locate(v.joint,middle(v)).distanceTo(point),rows=e.mech.hit.filter(v=>v.zone===spot.zone)
        if(rows.length)t.mark.row=rows.reduce((a,b)=>place(b)<place(a)?b:a)
      }
    }
    const e=t.mark&&battle.fighters[t.mark.who]
    if(!e?.alive){t.mark=null;return}
    const see=from=>battle.sees(from,e)&&open(from,e.centre)
    if((battle.tick+f.id)%8===0&&(see(eye(f))||t.list.some(d=>d.aloft&&see(d.at))))t.seen=0
    if(t.seen<.1){
      t.known.copy(e.middle);t.drift.lerp(e.drive.vel,1-exp(-3.2*dt))
    }
  }
  const middle=v=>v.shape==='box'?v.at:v.a.map((n,i)=>(n+v.b[i])/2)
  // Where that part is now. What has come off, or is put away, leaves the middle of the body.
  function part({who,row}){
    const e=battle.fighters[who],z=row&&e.zones[row.zone]
    return row&&!e.stowed.has(row.zone)&&!e.away.has(row.zone)&&!(z.lost&&e.mech.zones[row.zone].sheds)?e.drive.locate(row.joint,middle(row)):e.centre
  }

  // ---- flying ----
  // Mechs are in the way like pillars.
  const bodies=except=>battle.fighters.filter(e=>e!==except&&e.alive).map(e=>({shape:'pillar',x:e.drive.pos.x,z:e.drive.pos.z,r:e.mech.chassis.radius,height:e.drive.altitude+e.mech.height}))
  const free=(p,r,all)=>p.y>FLOOR&&p.y<CEILING&&hypot(p.x,p.z)<battle.arena.radius-1&&!all.some(s=>cast(p,STILL,s,r,1)<1)
  // The way that it wants to go, or the nearest one to it that is clear for the next metres.
  function clear(d,want,far,all){
    const speed=want.length()
    if(speed<1||far<1)return want
    const ahead=min(far+1,max(7,speed*.75)),yaw=atan2(want.x,want.z),pitch=asin(clamp(want.y/speed,-1,1)),near=all.filter(s=>cast(d.at,STILL,s,ROOM,1)>=1)
    const side=d.way?.side||(d.n?-1:1)
    for(const [y,p] of DODGE)for(const s of y?[side,-side]:[side]){
      const a=yaw+y*s,b=clamp(pitch+p,-1.4,1.4),dir=vector(sin(a)*cos(b),sin(b),cos(a)*cos(b)),step=dir.clone().multiplyScalar(ahead)
      if(d.at.y+step.y>CEILING||near.some(o=>cast(d.at,step,o,ROOM,1)<1))continue
      d.way=y||p?{side:s}:null
      return dir.multiplyScalar(speed)
    }
    return vector(0,speed*.5,0)
  }
  const DODGE=[[0,0],[.35,0],[0,.5],[.75,0],[.4,.5],[0,1],[1.2,.2],[1.7,.3],[2.4,.4]]
  // Push it towards a place that itself moves with `drift`.
  function fly(d,goal,dt,{top=SPEED,drift=STILL,past=null,grip=5}={}){
    const to=goal.clone().sub(d.at),far=to.length(),all=[...battle.solids,...bodies(past)]
    let want=to.multiplyScalar(far>1e-6?min(top,far*2.6,sqrt(1.5*PULL*far))/far:0).add(drift)
    want=clear(d,want,far,all)
    d.push.copy(want).sub(d.vel).multiplyScalar(grip).clampLength(0,PULL)
    move(d,dt,all)
    return far
  }
  function move(d,dt,all=battle.solids){
    d.vel.addScaledVector(d.push,dt)
    const step=d.vel.clone().multiplyScalar(dt),t=min(1,...all.map(s=>cast(d.at,STILL,s,.9,1)<1?1:cast(d.at,step,s,.9,1)))
    d.at.addScaledVector(step,max(0,t-1e-3))
    if(t<1){d.vel.multiplyScalar(-.25);d.vel.y+=5}
    if(d.at.y<1.4){d.at.y=1.4;d.vel.y=max(0,d.vel.y)}
  }
  // Turn the hull, at most `most` rad/s. It leans into a curve, and the fans tilt until their thrust carries it.
  function face(d,want,dt,most,ease=9){const angle=d.turn.angleTo(want);d.turn.rotateTowards(want,min(most*dt,angle*(1-exp(-ease*dt))))}
  function trim(d,dt){
    const thrust=d.push.clone().setY(d.push.y+16).applyQuaternion(spare.copy(d.turn).invert()),tilt=d.fold<.3?0:clamp(atan2(thrust.z,max(thrust.y,1e-3)),-.75,1.7)
    d.tilt=d.tilt.map((t,i)=>damp(t,tilt+(i?-1:1)*clamp(d.look*.12,-.3,.3)*d.fold,11,dt))
    d.rate=damp(d.rate,72+min(20,d.push.length()*.7),6,dt)
  }
  const lean=d=>{const side=d.push.x*cos(d.yaw)-d.push.z*sin(d.yaw);return -clamp(atan2(side,16),-.42,.42)}
  // Point the nose at a place, as seen from the barrel.
  function gaze(d,at,dt,most,roll=true){
    const from=muzzle(d),to=at.clone().sub(from),yaw=atan2(to.x,to.z),was=d.yaw??yaw
    d.yaw=yaw;d.look=clamp(MathUtils.euclideanModulo(yaw-was+PI,TAU)-PI,-.1,.1)/dt
    face(d,level(yaw,-atan2(to.y,hypot(to.x,to.z)),roll?lean(d):0),dt,most)
    return to
  }
  const muzzle=d=>vector(0,-.6*d.size,0).applyQuaternion(d.turn).add(d.at)

  // ---- where they go ----
  // Whether a round from there meets that part first, and neither a wall nor another part of the enemy.
  const bares=(t,from,goal)=>{const {who,row}=t.mark,hit=battle.trace(from,goal.clone().sub(from).multiplyScalar(1.05),t.shot.radius,t.f);return hit.who===who&&(!row||hit.zone===row.zone)}
  // A place on its own side of the enemy with a clear line to the part, and not where it has just been.
  function post(t,d){
    const {known}=t,o=t.f.drive.pos,base=atan2(o.x-known.x,o.z-known.z),side=d.n?-1:1,all=[...battle.solids,...bodies(null)],goal=part(t.mark).sub(battle.fighters[t.mark.who].middle).add(known)
    let best=null,least=Infinity
    const other=t.list.find(e=>e!==d&&e.aloft&&e.post)
    for(const a of SIDES)for(const far of FAR)for(const high of HIGH){
      const p=vector(sin(base+side*a)*far,high,cos(base+side*a)*far).add(known)
      if(!free(p,ROOM+.4,all))continue
      const cost=abs(a-1.2)*7+abs(far-19)*.5+(high-8.5)*.5+d.at.distanceTo(p)*.12+battle.random()*5+(d.post&&d.post.distanceTo(p)<7?9:0)+(other&&other.post.distanceTo(p)<8?14:0)+(open(p,goal)?0:45)+(t.seen<LOST&&!bares(t,p,goal)?22:0)
      if(cost<least){least=cost;best=p}
    }
    d.post=best??d.at.clone().setY(clamp(d.at.y+3,FLOOR,CEILING));d.blind=0
    // It is a place beside the enemy, not on the map, and goes along with it.
    d.off=d.post.clone().sub(known)
  }
  // Without an enemy they fly beside the head of their own mech.
  const escort=(t,d)=>turned(vector((d.n?-1:1)*6.5,t.f.mech.height+1.5,4),t.f.drive.yaw).add(t.f.middle)

  // ---- what a drone does in each phase ----
  const spun=(d,dt,rate)=>{d.rate=damp(d.rate,rate,rate>d.rate?7:1.6,dt)}
  const PHASES={
    rest(t,d,dt){
      spun(d,dt,0)
      if(d.rounds<DRUM&&!t.s.lost){
        const was=d.rounds;d.rounds=min(DRUM,d.rounds+DRUM/LOAD*dt)
        if(was<DRUM&&d.rounds===DRUM)say(d,'loaded')
      }
      if(d.sent&&d.clock>=0){d.go('spin');say(d,'spin')}
    },
    spin(t,d,dt){
      spun(d,dt,60);d.free=smoothstep(d.clock,.05,.3)
      if(d.clock>=SPIN){d.go('throw');say(d,'throw')}
    },
    throw(t,d,dt){
      spun(d,dt,80);d.lift=min(1,(d.clock/THROW)**2)
      if(d.clock<THROW)return
      d.lift=1;d.at.copy(d.home.at);d.turn.copy(d.home.turn);d.vel.copy(d.nose).multiplyScalar(PUNCH).add(t.f.drive.vel);d.push.set(0,0,0);d.yaw=t.f.drive.yaw;d.post=null
      d.go('leap');say(d,'launch')
    },
    leap(t,d,dt){
      const u=d.clock/LEAP;d.lift=max(0,1-d.clock/.3);d.fold=smoothstep(d.clock,0,.26)
      d.push.set(0,-9*(1-u),0).addScaledVector(d.vel,-.8*u);move(d,dt)
      if(d.clock>.1)face(d,level(d.yaw,.12),dt,8,8)
      trim(d,dt)
      if(u>=1)d.go('fly')
    },
    fly(t,d,dt){
      if(!t.mark||t.seen>LOST){
        const goal=escort(t,d),{aim}=t.f.input;d.post=null
        fly(d,goal,dt,{drift:t.f.drive.vel,grip:4});gaze(d,aim?vector(...aim):d.at.clone().add(turned(vector(0,0,30),t.f.drive.yaw)),dt,SWING);trim(d,dt)
        return
      }
      if(!d.post)post(t,d)
      const far=fly(d,d.goal.copy(t.known).add(d.off),dt,{drift:t.drift}),at=part(t.mark);gaze(d,at,dt,SWING);trim(d,dt)
      if(far>2.2||d.vel.clone().sub(t.drift).length()>5)return
      if(open(muzzle(d),at)&&battle.sees(d.at,battle.fighters[t.mark.who])&&d.at.distanceTo(at)<NEAR&&!t.quiet){d.mark={...t.mark};d.go('steady');say(d,'aim')}
      else if((d.blind+=dt)>WAIT)post(t,d)
    },
    // It hangs still: the moment to shoot it down.
    steady(t,d,dt){aim(t,d,dt,SWING*.6);if(d.clock>=STEADY){d.left=BURST;d.go('burst')}},
    burst(t,d,dt){
      const line=aim(t,d,dt,SLEW)
      if(!line){d.post=null;d.go('fly');return}
      if(d.clock<BEAT)return
      // What is quicker than it can turn gets away.
      if(d.nose.angleTo(line)>SURE){if(d.clock>.45){d.post=null;d.go('fly')}return}
      d.clock=0;d.due=line
      if(--d.left<=0||d.rounds<=1){post(t,d);d.go('fly')}
    },
    home(t,d,dt){
      const {drive}=t.f,far=d.at.distanceTo(d.home.at),ready=!drive.fallen&&!t.f.open&&drive.altitude<.5
      // It comes in from above, behind the rack, and stands up on its fans.
      const gate=vector(0,.6,ready?2.6:6).applyQuaternion(d.home.turn).add(d.home.at),left=fly(d,gate,dt,{drift:drive.vel,past:far<14?t.f:null,grip:far<9?7:5})
      if(far<9){d.look=0;d.yaw=drive.yaw;face(d,d.home.turn,dt,4,5)}
      else gaze(d,t.mark&&t.seen<LOST?part(t.mark):gate,dt,SWING)
      if(far<30){d.lift=min(1,d.lift+dt/.5);d.free=1}
      trim(d,dt)
      // One after the other: with their wings open there is no room for two.
      if(!ready||t.list.some(e=>e!==d&&(e.phase==='perch'||e.phase==='stow'&&e.fold>.35))||left>1.1||d.vel.clone().sub(drive.vel).length()>4||d.turn.angleTo(d.home.turn)>.5)return
      d.from=d.at.clone().sub(d.home.at).applyQuaternion(spare.copy(d.home.turn).invert());d.go('perch')
    },
    // From here it moves with the mech.
    perch(t,d,dt){
      const {drive}=t.f,u=min(1,d.clock/SETTLE),aside=1-smoothstep(u,0,.6),above=1-smoothstep(u,.2,1),was=d.at.clone()
      if(drive.fallen){d.go('home');return}
      d.at.copy(d.from).multiply(vector(aside,aside,above)).applyQuaternion(d.home.turn).add(d.home.at);d.vel.copy(d.at).sub(was).divideScalar(dt)
      d.turn.rotateTowards(d.home.turn,d.turn.angleTo(d.home.turn)*min(1,dt/max(dt,.6*SETTLE-d.clock)))
      d.push.set(0,0,0);trim(d,dt)
      if(u<1)return
      d.vel.copy(drive.vel);d.go('stow');say(d,'catch')
    },
    stow(t,d,dt){
      const u=min(1,d.clock/STOW);spun(d,dt,0)
      d.lift=1-smoothstep(u,.1,.9);d.fold=1-smoothstep(u,0,.7);d.free=1-smoothstep(u,.75,1);d.tilt=d.tilt.map(a=>damp(a,0,12,dt))
      if(u<1)return
      const {rounds}=d;d.dock(rounds);d.rate=30;say(d,rounds<DRUM?'load':'loaded')
    }
  }
  // Hang in the air and keep the barrel on the part. Hands back the line that a round has to take now, or null when
  // something has come in between.
  function aim(t,d,dt,most){
    const e=battle.fighters[d.mark.who]
    d.push.copy(d.vel).multiplyScalar(-5).clampLength(0,PULL);move(d,dt)
    if(!e.alive||t.quiet){trim(d,dt);return null}
    const from=muzzle(d),to=part(d.mark),time=to.distanceTo(from)/t.shot.speed
    gaze(d,to.clone().addScaledVector(t.drift,time),dt,most,false);trim(d,dt)
    return open(from,to)&&battle.sees(d.at,e)?to.addScaledVector(t.drift,time).sub(from).normalize():null
  }
  function shoot(t,d){
    const {shot,w}=t,{at}=d.f.drive.muzzle(d.mount),line=d.due;d.due=null
    // Its scatter is its own. How the mech stands and runs makes no difference to it.
    const dir=battle.stray(line,shot.spread),id=++battle.count
    d.rounds--;d.kick=1;d.vel.addScaledVector(dir,-.35)
    battle.emit('fire',{who:d.who,weapon:w.id,mount:d.mount,shot:id,at:round(at),dir:round(dir)})
    battle.shots.push({id,who:d.who,weapon:w.id,spec:shot,kind:'shell',mount:d.mount,at,vel:dir.multiplyScalar(shot.speed),left:shot.range,seek:1,target:null,back:false,spent:false})
  }

  // Put the joints of a drone where it flies. Its beam, fans and barrel have been posed on the rack.
  function place(d){
    const {drive}=d.f,{q,p}=drive.joints[d.hull.name],from=p.clone(),yaw=spare.setFromAxisAngle(Y,-drive.yaw),by=yaw.clone().multiply(d.turn).multiply(d.back).multiply(q.clone().invert())
    const to=turned(d.at.clone().sub(drive.pos),-drive.yaw)
    for(const name of d.joints){const j=drive.joints[name];j.p.sub(from).applyQuaternion(by).add(to);j.q.premultiply(by)}
  }
  // Without its rack or its mech a drone is scrap.
  function drop(d){
    Object.assign(d.f.zones[d.zone],{hp:0,lost:true})
    battle.emit('zone',{who:d.who,by:d.who,zone:d.zone,along:'drones',sheds:true,at:round(d.at),...d.aloft&&{vel:round(d.vel)}})
    d.f.touch()
  }
  // One that was lost in the air falls on for a moment, until the page has made a piece of wreckage of it.
  function fall(d,dt){
    if(d.phase!=='wreck'){if(!d.aloft)return;d.go('wreck');say(d,'down')}
    if((d.clock+=dt)>FALL){d.dock();return}
    d.vel.y-=9.8*dt;d.at.addScaledVector(d.vel,dt);d.at.y=max(.6,d.at.y);cue(d);place(d);d.f.aloft.set(d.zone,d)
  }
  function press(t){
    const out=t.list.filter(d=>!d.lost&&d.phase!=='rest'&&d.phase!=='stow'),ready=t.list.filter(d=>waits(d))
    t.quiet=false
    if(ready.length&&!t.s.lost)ready.forEach((d,i)=>Object.assign(d,{sent:true,recall:false,clock:-i*APART}))
    else{
      const back=out.every(d=>d.recall)
      for(const d of out){d.recall=!back&&!t.s.lost;if(back&&d.phase==='home'&&d.rounds>=BURST)d.go('fly')}
      if(out.length)battle.emit('drones',{who:t.f.id,on:back})
    }
  }
  const waits=d=>!d.lost&&d.phase==='rest'&&!d.sent&&d.rounds===DRUM

  return {
    // The cover of the next round comes up while they are on their racks.
    restage(){for(const t of teams)if(t)home(t)},
    before(dt){
      battle.drones=[]
      for(const t of teams){
        if(!t)continue
        const {f,s,list}=t,{drive}=f
        // Put down somewhere else, or filled up again by the crew.
        if(t.was.distanceTo(drive.pos)>4)home(t)
        t.was.copy(drive.pos)
        if(s.rounds>t.count||t.fresh!==undefined&&s.on!==t.fresh){for(const d of list)if(d.lost)f.zones[d.zone]=f.whole(d.zone);for(const d of list)d.rounds=DRUM;home(t);f.touch()}
        f.aloft.clear()
        if(!f.alive)for(const d of list)if(!d.lost&&d.aloft)drop(d)
        for(const d of list)if(d.lost)fall(d,dt)
        if(!f.alive){s.on=t.fresh=false;continue}
        if(s.lost)for(const d of list)if(!d.lost&&!d.aloft){d.at.copy(drive.locate(d.hull.name,d.hull.at));drop(d)}
        if(battle.ended)for(const d of list)d.recall=true
        if(s.pressed)press(t)
        watch(t,dt)
        let changed=false
        for(const d of list){
          if(d.lost)continue
          const {q}=drive.joints[d.hull.name]
          drive.locate(d.hull.name,d.hull.at,d.home.at);d.home.turn.setFromAxisAngle(Y,drive.yaw).multiply(q).multiply(d.rest)
          if(!d.aloft){d.at.copy(d.home.at);d.turn.copy(d.home.turn);d.vel.copy(drive.vel)}
          d.clock+=dt;d.kick=max(0,d.kick-dt/.06)
          if(d.hurt){
            // A hit throws it off its line.
            if(['steady','burst'].includes(d.phase)){d.post=null;d.go('fly')}
            d.hurt=0
          }
          if(['fly','steady','burst'].includes(d.phase)&&(d.rounds<1||d.recall)){
            if(!s.lost){d.go('home');say(d,'home')}
            else if(d.rounds<1){drop(d);continue}
          }
          PHASES[d.phase](t,d,dt)
          d.spin=(d.spin+d.rate*dt)%TAU;cue(d)
          if(!d.aloft)continue
          place(d);changed=true;f.aloft.set(d.zone,d);battle.drones.push(d)
          if(d.due)shoot(t,d)
        }
        if(changed)f.touch()
        const left=list.filter(d=>!d.lost)
        s.rounds=t.count=left.length;s.on=t.fresh=left.some(d=>d.aloft||d.sent);s.ready=!s.lost&&left.some(waits)
        s.load=left.length?left.reduce((n,d)=>n+d.rounds,0)/left.length/DRUM:0
        // What the display says: on the way home, and seconds until they can go again.
        s.back=s.on&&left.every(d=>d.recall||d.phase==='home'||d.phase==='perch'||!d.aloft&&!d.sent);s.wait=left.length?min(...left.map(d=>(DRUM-d.rounds)/DRUM*LOAD+(d.phase==='rest'?0:STOW))):0
        t.w.disabled=!left.length||s.lost&&!left.some(d=>d.aloft)
      }
    },
    after(){
      for(const e of battle.events)if(e.type==='hit'&&e.by!==e.who){
        const d=battle.fighters[e.who].aloft.get(e.zone)
        if(d){d.hurt+=e.damage;d.vel.addScaledVector(vector(...e.dir),min(9,e.damage*.6))}
      }
    }
  }
}
