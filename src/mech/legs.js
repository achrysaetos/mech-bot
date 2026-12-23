import {Vector3, Quaternion, MathUtils} from 'three'
import {quat, turned, wrap} from './drive.js'
import {footing} from './hull.js'

const {clamp,damp}=MathUtils
const vector=(...v)=>new Vector3(...v),PI=Math.PI
const ease=t=>t*t*(3-2*t),ramp=(t,a,b)=>ease(clamp((t-a)/(b-a),0,1))

// A leg as numbers. The rest pose sets the length of the thigh and the shin, and where the knee points.
//   sole     where the flat foot stands in the world. Its y is the clearance under the lowest edge
//   was      the same, one tick earlier
//   roll     pitch of the foot over its own edge. Positive lifts the heel, negative the toes
//   load     share of the weight that this leg should carry, for the body above it
//   room     metres that the hip could still rise before the leg is straight
function limb(mech,spec){
  const [h,k,a]=spec.joints.map(n=>vector(...mech.joints[n].at)),upper=k.clone().sub(h),lower=a.clone().sub(k)
  const line=a.clone().sub(h).normalize(),l1=upper.length(),l2=lower.length(),bend=upper.clone().addScaledVector(line,-upper.dot(line)).normalize()
  return {id:spec.id,spec,s:Math.sign(a.x),h,k,a,l1,l2,bend,far:Math.sqrt((l1+l2)**2-(.6*(h.y-a.y))**2),upper:upper.normalize(),lower:lower.normalize(),
    foot:footing(mech,spec.joints[2]),home:a.clone().setY(0),sole:vector(),was:vector(),footYaw:0,ankle:vector(),hip:vector(),contact:vector(),footQ:new Quaternion(),pole:vector(),
    roll:0,fall:0,load:.5,turn:0,point:0,error:0,free:0,room:1}
}
// The knee follows this fraction of the foot's turn.
const TWIST=.34
// What a dead ankle does to its foot, in radians: it stands turned out, and in the air its toes hang down. They scrape
// over the floor and touch it first, and then the heel slaps down after them.
const SPLAY=.55,HANG=.5
// How eagerly a foot in the air follows a change of mind, per second.
const HASTE=20
const gain=(rows,s,axis)=>rows.reduce((sum,[i,signal,k])=>i===axis?sum+k*(s[signal]??0):sum,0)
const line=vector(),spot=vector(),heading=vector(),spare=new Quaternion(),hung=new Quaternion()

// Planted feet that step in turn. A step is a swing of gait.time seconds and a beat of gait.rest with
// both feet down, in which the weight comes over and the back heel peels off the floor.
export class Legs{
  constructor(drive){
    const {mech}=drive,{gait}=mech.chassis
    this.drive=drive;this.gait=gait
    this.legs=mech.chassis.legs.map(spec=>limb(mech,spec))
    this.size=drive.size
    // How far the body may travel sideways in one step, before the trailing foot would come down in the other one.
    const wide=Math.max(0,...mech.hit.filter(h=>h.shape==='box'&&this.legs.some(l=>l.spec.joints[2]===h.joint)).map(h=>2*h.half[0]))
    this.room=Math.max(.5,Math.abs(this.legs[0].home.x-this.legs[1].home.x)-wide-.2)
  }
  leg(side){return this.legs.find(l=>l.id===side)}
  reset(){
    this.active=null;this.next=0;this.gliding=this.fell=false;this.rest=0;this.beat={id:0,elapsed:0,total:1};this.walking=false;this.asked=[];this.narrow=this.drop=this.shift=this.clear=this.taut=0;this.still=1;this.at=this.drive.pos.clone()
    for(const l of this.legs){l.sole.copy(this.anchor(l));l.was.copy(l.sole);l.footYaw=this.facing(l);l.roll=l.fall=0;l.load=.5}
  }
  // Short steps are quicker. So are steps faster than a walk, on the way down from the thrusters or while
  // turning at speed, and those of a mech that runs because it has no thrusters to glide on.
  // With `slow` legs a step takes longer than it should.
  hurry(slow=1){
    const {vel,angular,mech:{chassis:c}}=this.drive,pace=(vel.length()+Math.abs(angular)*this.gait.stance)/c.walk
    // A foot that turns more than half round in one step would go the wrong way.
    const cycle=(this.gait.time+this.gait.rest)*slow,round=1.2/Math.max(.01,Math.abs(angular)*cycle)
    // Nor may the body go further aside than there is room between the feet.
    const aside=Math.abs(turned(line.copy(vel),-this.drive.yaw).x)*cycle
    return Math.min((.6+.4*Math.min(1,pace))*Math.min(1,(c.hover>0?1:1.3)/pace,round),this.room/Math.max(aside,1e-6))
  }
  // Where a foot belongs dt seconds from now: under the hip, or where the stance puts it.
  anchor(leg,dt=0){
    const {yaw,angular,pos,stand,ails}=this.drive,place=stand.foot(leg.id)
    const at=turned(place?vector(place.at[0],0,place.at[2]):leg.home.clone(),yaw+dt*angular)
    // Feet come closer to the line of travel in a walk.
    // Standing they have places of their own.
    if(!place){
      const [x=0,z=0]=this.gait.stand?.[leg.id]?.at||[],bad=Math.max(0,-leg.s*ails.away),still=this.still*this.size
      // A leg that is spared stands out to the side and a little ahead.
      at.add(turned(line.set(still*(x+.3*leg.s*bad)-leg.home.x*this.narrow*(1-ails.both)+leg.s*ails.wide+ails.catch,0,still*(z+.35*bad)),yaw+dt*angular))
    }
    at.x+=pos.x;at.z+=pos.z
    return dt?at.add(this.drive.coast(dt)):at
  }
  facing(leg){const place=this.drive.stand.foot(leg.id);return this.drive.yaw+(place?.yaw??(this.gait.stand?.[leg.id]?.yaw||0)*this.still)+(place?0:this.splay(leg))}
  splay(leg){return leg.s*SPLAY*this.drive.ails.leg[leg.id].ankle}
  off(l){return Math.hypot(l.sole.x-this.anchor(l).x,l.sole.z-this.anchor(l).z)}
  // How far a foot may stand from its place. A stance is exact.
  get slack(){const {stand}=this.drive;return this.legs.some(l=>stand.foot(l.id))?Math.min(this.gait.slack,.08*this.size):this.gait.slack}
  // A foot is on its way, or not yet where the stance wants it.
  get busy(){return !!this.active||this.gliding||!!this.drive.stand.spec?.feet&&this.legs.some(l=>this.off(l)>this.slack*1.5)}
  // Something moved the mech faster than it can step. Reaching for the old footprint would pull the
  // hips down to the ankles.
  get stranded(){return this.legs.some((l,i)=>i!==this.active?.id&&this.off(l)>l.far)}
  // A hit caught a foot in the air. It comes down before the mech steps again.
  get aloft(){return this.gliding&&this.legs.some(l=>l.sole.y>.03*this.size)}
  // How far the trail table puts a foot from its place, off the floor.
  reach({id,spec:{trail}}){const s=this.drive.levels;return spot.set(gain(trail,s,0),0,gain(trail,s,2)-this.drive.ails.leg[id].trail)}
  // Seconds to stand on both feet, but no longer than the body needs for so many metres.
  hold(time,far){return Math.min(time*this.drive.tempo,far*this.size/Math.max(1e-3,this.drive.vel.length()))}
  // Ask for one step to a place in the world: a stumble, or a foot that has to be somewhere. It goes
  // before the walk's own steps. A foot that is in the air for another reason comes down first.
  ask(side,{at,yaw=this.drive.yaw,time=this.gait.time*.6,lift=.4*this.size}){this.asked.push({id:this.legs.findIndex(l=>l.id===side),at:vector(at[0],0,at.at(-1)),yaw,time,lift})}
  // Say where a foot stands, after a motion that put it there.
  plant(side,{at,yaw=this.drive.yaw}){
    const id=this.legs.findIndex(l=>l.id===side),l=this.legs[id]
    if(this.active?.id===id)this.active=null
    l.sole.set(at[0],0,at.at(-1));l.was.copy(l.sole);l.footYaw=yaw;l.roll=l.fall=0;this.gliding=false
  }
  step(dt,free){
    const {drive,gait}=this,{yaw,stand,ails}=drive,moved=drive.pos.clone().sub(this.at).setY(0)
    this.at.copy(drive.pos)
    this.narrow=damp(this.narrow,(gait.narrow||0)*Math.max(0,drive.forward-2*Math.abs(drive.strafe))*drive.move,3,dt)
    // The last step of a stop already lands where the mech will stand.
    this.still=damp(this.still,drive.want.length()+Math.abs(drive.angular)*gait.stance>.31?0:1,5,dt)
    // Off the floor a foot turns about its ankle again, and not over its edge.
    this.clear=damp(this.clear,+free,8,dt)
    if(free||this.aloft||this.stranded&&!this.asked.length&&!this.active?.goal){
      this.active=null;this.rest=0;this.walking=false;this.asked.length=0
      this.next=0
      const {slide}=drive,way=turned(heading.copy(drive.vel),-yaw);way.setY(0).normalize()
      for(const l of this.legs){
        const seat=turned(this.anchor(l).sub(drive.pos).setY(0),-yaw)
        // Its place has moved because the mech goes into its stance or out of it. The foot has not.
        if(this.gliding)l.residual.add(l.seat).sub(seat)
        l.seat=seat
        if(!this.gliding){
          l.residual=turned(l.sole.clone().sub(this.anchor(l)),-yaw).sub(this.reach(l)).clampLength(0,l.far)
          // It goes on as it went. A foot that stood leaves the body behind for a moment.
          l.drift=turned(l.sole.clone().sub(l.was).divideScalar(dt).sub(drive.vel),-yaw).multiplyScalar(.6).clampLength(0,12*this.size)
        }
        // Braking on its feet it slides with one of them far ahead.
        const lead=(way.x*l.s*.8+way.z*l.s>0?gait.brake??1.15:-.7)*slide*this.size,w=gait.gather??11,{residual:r,drift}=l
        for(const [axis,to] of [['x',way.x*lead],['y',0],['z',way.z*lead]]){drift[axis]+=(w*w*(to-r[axis])-2*w*drift[axis])*dt;r[axis]+=drift[axis]*dt}
        if(r.y<0)r.y=drift.y=0
        spot.copy(l.residual);const up=Math.max(0,spot.y);spot.y=0
        l.sole.copy(this.anchor(l)).add(turned(spot,yaw));l.sole.y=up
        const out=yaw+this.splay(l);l.footYaw=out+wrap(l.footYaw-out)*Math.exp(-dt*11)
        l.roll=damp(l.roll,way.z*(lead>0?-.17:.3)*slide+HANG*ails.leg[l.id].ankle*Math.max(drive.fly,drive.boost)*(1-slide),9,dt);l.slap=l.roll>.1;l.fall=0;l.load=.5
      }
      this.gliding=true
      return
    }
    if(this.gliding){
      // It stands where it came down. Both feet take the blow of a fall, and stay while the knees give.
      for(const l of this.legs)l.sole.add(turned(this.reach(l),yaw)).setY(0)
      this.fell=drive.impact>.5;this.rest=this.fell?this.hold(.3,.8):0
      this.beat={id:this.next,elapsed:0,total:this.rest+gait.time}
    }
    for(const l of this.legs)l.was.copy(l.sole)
    this.gliding=false
    // Feet that are locked go along with a body that is shoved by a hit, another mech or a wall.
    if(stand.locked)for(const l of this.legs)if(l.id!==this.active?.id)l.sole.add(moved)
    const {beat}=this
    // A leg near its full stretch would pull the hips down, so its foot leaves sooner and moves faster.
    this.taut=damp(this.taut,this.walking?ramp(.4-Math.min(...this.legs.map(l=>l.room))/this.size,0,.3):0,22,dt)
    this.rest=Math.max(0,this.rest-dt*(1+4*this.taut))
    if(this.active||this.rest){beat.elapsed+=dt;drive.phase=PI*(Math.min(1,beat.elapsed/beat.total)+beat.id)}
    if(this.asked.length&&this.active&&!this.active.goal)this.active.duration=Math.min(this.active.duration,this.active.elapsed+.12)
    if(!this.active&&this.asked.length){
      const {id,at,yaw:to,time,lift}=this.asked.shift(),l=this.legs[id]
      this.active={id,elapsed:0,duration:time,rest:0,from:l.sole.clone(),yaw:l.footYaw,roll:l.roll,goal:at,to,lift};this.beat={id,elapsed:0,total:time}
      this.next=(id+1)%this.legs.length;this.rest=0
    }
    const travel=drive.vel.length()+Math.abs(drive.angular)*gait.stance,moving=travel>.31
    if(!this.active&&!this.rest&&!stand.locked){
      const errors=this.legs.map(l=>this.off(l)+.33*Math.abs(wrap(this.facing(l)-l.footYaw)))
      const worst=Math.max(...errors)
      if(moving&&!this.walking){
        const way=drive.strafe*2+drive.angular*(1-Math.abs(drive.forward)),pace=Math.min(1,drive.vel.length()/drive.mech.chassis.walk)
        this.walking=true
        if(pace>.5||worst>.7*this.size){
          // Already on the move, from a landing, the thrusters or a last step: the foot that is left behind goes at once.
          const back=this.legs.map(l=>line.copy(l.sole).sub(drive.pos).setY(0).dot(drive.vel))
          this.next=back.indexOf(Math.min(...back));this.quick=pace>.5&&!this.fell;this.fell=false
          this.rest=pace>.5?this.hold(.2,.6):.5*gait.rest
        }else{
          // From standing: the foot on the side it goes to leaves first, and the weight has to be off it.
          this.next=Math.abs(way)>.12?this.legs.findIndex(l=>l.s===Math.sign(way)):errors.indexOf(worst)
          this.rest=(gait.start??.3*gait.time)*(1-pace)*(1-.6*Math.abs(drive.strafe))
        }
        this.beat={id:this.next,elapsed:0,total:this.rest+gait.time*this.hurry()}
      }
      if(!this.rest&&(moving||worst>this.slack)){
        const first=this.legs.findIndex((l,i)=>stand.foot(l.id)?.first&&errors[i]>this.slack)
        const id=first>=0?first:moving?this.next:errors.lastIndexOf(worst),l=this.legs[id],other=this.legs[(id+1)%this.legs.length]
        // After each step both feet stay down while the weight comes over. A bad leg swings slowly and is stood on
        // briefly: the good one hurries past it, and then the mech takes its time. With two of them it wades.
        const ill=ails.leg[l.id],prop=ails.leg[other.id],spare=ill.bad-prop.bad,{both}=ails
        // To the side there is no time for that: the foot that stays behind would stretch the leg.
        const calm=1-.9*Math.abs(drive.strafe),slow=1+(.25*ill.bad+.3*ill.hip+.25*both)*calm,hurt=slow*(1+.42*Math.min(0,spare)),brisk=this.hurry(slow)*(this.quick?.72:1)
        const duration=(moving?gait.time*brisk:stand.stepping||gait.settle*(1+.3*worst))*hurt,rest=moving?brisk*(gait.rest*(1-.8*Math.max(0,spare))+gait.time*(.14*Math.max(0,-spare)+.2*both)*calm):stand.stepping?0:.6*gait.rest
        // Into a stance the foot goes low over the floor.
        const lift=stand.foot(l.id)?.at?Math.min(gait.lift+gait.arch,.4*this.size):undefined
        this.active={id,elapsed:0,duration,rest,from:l.sole.clone(),yaw:l.footYaw,roll:l.roll,lift}
        this.beat={id,elapsed:0,total:duration+rest}
        this.next=(id+1)%this.legs.length;this.quick=false
      }
      if(!moving)this.walking=false
    }
    const a=this.active
    this.weigh(a,moving)
    for(const [i,l] of this.legs.entries())if(i!==a?.id)this.ground(l,dt)
    if(a)this.swing(a,dt)
  }
  // Which leg the weight goes to. In the beat between two steps it moves on to the foot that has just landed.
  weigh(a,moving){
    const next=this.legs[this.next],off=a?this.legs[a.id]:moving&&this.walking?next:null
    for(const l of this.legs)l.load=off?+(l!==off):.5+.5*l.s*this.shift
  }
  // A foot on the floor. Its toes come down after the heel, and its heel peels off as the body moves on.
  // Backwards it lands on the toes, the heel sinks, and the toes leave last.
  ground(l,dt){
    const {drive,size}=this
    const held=drive.stand.foot(l.id)?.heel||0
    l.sole.y=0
    // An ankle that no longer presses the foot down lets it slide on while the body brakes.
    const slip=drive.stand.locked?0:drive.ails.leg[l.id].ankle*clamp(-2.4*drive.surge*drive.forward-.1,0,1)
    l.slides=slip>.2
    if(slip)l.sole.addScaledVector(drive.vel,.65*slip*dt)
    if(l.slap){
      l.fall+=dt*46/Math.max(.6,drive.tempo**2);l.roll=l.roll<0?Math.min(0,l.roll+l.fall*dt):Math.max(0,l.roll-l.fall*dt)
      if(l.roll===0){l.slap=false;l.fall=0;drive.mark('slap',{leg:l.id})}
      return
    }
    // How far the hip has left the foot behind, along the foot.
    heading.set(Math.sin(l.footYaw),0,Math.cos(l.footYaw))
    const behind=spot.copy(this.anchor(l)).sub(l.sole).setY(0).dot(heading)/size,peel=this.gait.peel??1,back=clamp(-1.5*drive.vel.dot(heading)-.2,0,1)
    // A leg that rests stands on its toes.
    const easy=this.walking?0:.2*clamp(1-3*l.load,0,1),push=1-.8*drive.ails.leg[l.id].ankle,want=held||push*(behind>.75&&back<1?Math.min(.62,(behind-.75)*.34)*peel*(1-back):behind<-1.1&&back?Math.max(-.3,(behind+1.1)*.2)*peel*back:easy)
    l.roll=damp(l.roll,want,held?6:!this.walking?3:back>.5&&l.roll>0?5:14,dt)
  }
  swing(a,dt){
    const {drive,gait,size}=this,{stand,ails,yaw}=drive,l=this.legs[a.id],{knee,hip,ankle,drag}=ails.leg[l.id]
    l.slides=false
    a.elapsed+=dt*(a.goal?1:1+.9*this.taut)
    // The foot is off the floor before it goes anywhere. It rises gently and falls with its weight.
    // A worn hip is slow to bring the thigh along, and a worn knee folds late and lets the foot drop.
    const t=Math.min(1,a.elapsed/a.duration),easing=ramp(t,.04+.2*hip*(1-Math.abs(drive.strafe)),1),top=.5+.18*knee,u=t<top?.5*t/top:1-.5*(1-t)/(1-top)
    const lift=u<.5||gait.stamp<=1?Math.sin(u*PI)**2:1-(2*u-1)**(gait.stamp*(1+.8*knee))
    // Nor do such legs reach as far ahead.
    const horizon=(1-t)*a.duration+gait.lead*(a.duration+2*a.rest)*(1-.5*hip-.2*knee)
    // Forecast the touchdown, reducing lead while decelerating. A change of mind reaches the foot over a tenth of a second.
    const soon=1-Math.exp(-dt*13),due=a.goal||this.anchor(l,horizon),goal=a.due??=due.clone(),veer=a.veer??=vector()
    veer.addScaledVector(spot.copy(due).sub(goal),HASTE*HASTE*dt).multiplyScalar(1/(1+HASTE*dt)**2);goal.addScaledVector(veer,dt)
    const way=a.goal?a.to:this.facing(l)+drive.angular*horizon,held=stand.foot(l.id)?.heel||0
    a.way=a.way===undefined?way:a.way+wrap(way-a.way)*soon;a.held=a.held===undefined?+!!held:a.held+(!!held-a.held)*soon
    // A hurried step stays low.
    const span=Math.hypot(a.from.x-goal.x,a.from.z-goal.z),stride=Math.min(1,span*gait.reach)*Math.min(1,a.duration/(.55*gait.time))
    l.sole.lerpVectors(a.from,goal,easing)
    // A wide mech carries its feet round in a bow. So does one that cannot fold the leg.
    const bow=((gait.bow||0)+.4*hip+.22*knee)*size*stride*Math.sin(PI*t)*l.s
    if(bow)l.sole.add(turned(spot.set(bow,0,0),yaw))
    l.sole.y=a.from.y*(1-easing)+(a.lift??(gait.lift+gait.arch*stride))*lift*(1-.9*drag)
    l.footYaw=a.yaw+wrap(a.way-a.yaw)*easing
    // Toes trail as the foot leaves the floor and come up to land on the heel. Backwards it is the other way round.
    heading.set(Math.sin(l.footYaw),0,Math.cos(l.footYaw))
    const along=clamp(spot.copy(goal).sub(a.from).setY(0).dot(heading)/(2.4*size),-1,1)
    const strike=-(along>0?gait.toe:Math.abs(gait.toe))*along*(1-Math.max(ankle,.7*drag)),trail=.16*Math.max(0,along)*Math.sin(PI*Math.min(1,t*1.9))**2
    l.roll=a.roll*(1-ramp(t,.08,.62))+trail+strike*ramp(t,.42,.92)+HANG*ankle*ramp(t,0,.3)+.12*knee*Math.sin(PI*t)
    // The heel that a stance holds up.
    l.roll+=(a.roll+(held-a.roll)*easing-l.roll)*a.held
    if(t===1){
      l.sole.y=0;l.slap=l.roll<0||ankle>.1&&!held;l.fall=1.5
      this.active=null;this.rest=a.rest;drive.steps++
      drive.landed=[{id:l.id,at:vector(l.sole.x,drive.deck,l.sole.z)}]
    }
  }
  // Place the feet, lower the body until every leg can reach, then solve the links.
  pose(s){
    const {drive}=this,{joints,early,rig}=drive,hips=joints[drive.mech.joints[this.legs[0].spec.joints[0]].parent]
    const soft=.09*this.size
    let sum=1
    for(const l of this.legs){
      const {trail,tilt,joints:[hip]}=l.spec,goal=rig.goals.foot[l.id],loose=rig.loose[l.id]||0
      l.free=loose
      l.turn=wrap(l.footYaw-drive.yaw)
      const roll=l.roll+gain(tilt,s,0),{x,z}=this.gliding?this.reach(l):spot.set(0,0,0)
      // The foot turns over its own edge, so the ankle rises and comes forward with it.
      const flat=Math.min(clamp(s.lift/.4,0,1),this.clear),fore=l.foot.fore(roll)*(1-flat),rise=l.foot.rise(roll),deep=l.a.y+l.sole.y+rise
      l.ankle.copy(l.sole).sub(spot.set(drive.pos.x,0,drive.pos.z))
      turned(l.ankle,-drive.yaw)
      l.ankle.x+=x+Math.sin(l.turn)*fore;l.ankle.y=Math.max(deep,l.a.y+l.sole.y+s.lift+gain(trail,s,1)+rise*(1-flat));l.ankle.z+=z+Math.cos(l.turn)*fore
      quat(roll,l.turn,0,l.footQ)
      l.point=(drive.stand.spec?.feet?.[l.spec.id]?.knee||0)*drive.stand.eased-l.s*drive.ails.leg[l.id].cave
      drive.solve(hip,s)
      l.hip.copy(joints[hip].p)
      // Knees point where the hips do, and partly where the foot does.
      turned(l.pole.copy(l.bend),l.turn*TWIST+l.point).applyQuaternion(hips.q)
      if(goal?.w){
        l.ankle.lerp(goal.at,goal.w)
        if(goal.aims)l.footQ.slerp(goal.q,goal.w*goal.aims)
        if(goal.bends)l.pole.lerp(goal.bend,goal.w).normalize()
      }
      if(loose===1)continue
      // How far the hips would have to come down for this leg, rounded off so that a knee never snaps straight.
      const level=(l.ankle.x-l.hip.x)**2+(l.ankle.z-l.hip.z)**2,room=l.ankle.y+Math.sqrt(Math.max(.01,(.996*(l.l1+l.l2))**2-level))-l.hip.y
      sum+=(1-loose)*Math.exp(Math.min(40,-room/soft));l.room=room
    }
    // How far the legs pulled the body down, for whatever has to clear the floor.
    const drop=this.drop=-soft*Math.log(sum)
    for(const n of early){joints[n].p.y+=drop;if(joints[n].calm)joints[n].calm.p.y+=drop}
    for(const l of this.legs){l.hip.y+=drop;bend(drive,l,hips.q)}
  }
}
// Bend one leg from l.hip to l.ankle and write its joints. A loose leg hangs from the hip instead.
function bend({joints,rig},l,hips){
  const {hip,ankle,l1,l2,upper,lower,pole}=l,[hn,kn,an]=l.spec.joints,[h,k,a]=[hn,kn,an].map(n=>joints[n])
  const way=line.copy(ankle).sub(hip),distance=way.length()
  way.normalize()
  pole.addScaledVector(way,-pole.dot(way)).normalize()
  const along=clamp((l1*l1-l2*l2+distance*distance)/(2*distance),-l1,l1)
  const rise=Math.sqrt(Math.max(0,l1*l1-along*along))
  const knee=hip.clone().addScaledVector(way,along).addScaledVector(pole,rise)
  h.p.copy(hip);h.q.setFromUnitVectors(upper,spot.copy(knee).sub(hip).normalize())
  k.q.setFromUnitVectors(lower,spot.copy(ankle).sub(knee).normalize())
  a.q.copy(l.footQ)
  if(l.free){
    // Each joint keeps the turn that the layers gave it, from the hips down.
    hung.copy(hips)
    for(const [n,joint] of [[hn,h],[kn,k],[an,a]]){hung.multiply(rig.finish(n,spare.identity()));joint.q.slerp(hung,l.free)}
    k.p.copy(l.k).sub(l.h).applyQuaternion(h.q).add(hip)
    a.p.copy(l.a).sub(l.k).applyQuaternion(k.q).add(k.p);ankle.copy(a.p)
    l.error=0
  }else{
    k.p.copy(l.k).sub(l.a).applyQuaternion(k.q).add(ankle);a.p.copy(ankle)
    l.error=Math.abs(knee.distanceTo(ankle)-l2)
  }
  l.contact.fromArray(l.spec.sole).applyQuaternion(l.footQ).add(ankle)
}
