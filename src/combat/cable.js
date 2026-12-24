// A cable between two mechs. A shot of the weapon carries it out. Where the shot bites, the drum on the gun hauls for as
// long as the trigger is held, and lets go when it is not. The pull is one force on both of them, so weight, feet,
// thrusters and stance decide who comes to whom. Both ends and what is left of it stand in `battle.cables`, for the
// pilots and the picture. Interface: README.md, "Cables".
import {Vector3, Quaternion, MathUtils} from 'three'
import {turned} from '../mech/drive.js'
import {place} from '../mech/blueprint.js'
import {cast, gap} from './shapes.js'

const {min,max,abs,sin,PI}=Math,{clamp,lerp,damp}=MathUtils,vector=(...v)=>new Vector3(...v)
const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)
export const TONNES=40           // that a chassis of mass 1 weighs
export const CABLE={
  haul:620,brake:950,            // kN that the winch pulls, and that its brake holds before the cable slips out under it
  reel:14,home:44,               // m/s that it winds in under load, and with only the harpoon on it
  yank:.35,                      // seconds of hauling that even a tap of the trigger gives
  dug:8.5,stance:14,             // kN for each tonne that the feet of the one who hauls hold, and that a stance holds
  caught:[24,1080],              // the same for the one who is hauled, less what it loses because it is pulled off its feet
  drag:4,                        // m/s that it drags a mech of mass 1 that is staggering or on its knees
  jerk:.75,upset:3.7,again:.4,   // share of the speed apart that it takes off when it goes taut, the m/s of it that make a mech stumble, and how much of that is left after the first time
  legs:1.6,trip:.7,              // how much worse that is with the hook in a leg, and seconds of hauling that take the leg away
  unseat:.6,                     // seconds in which the haul pulls a light mech out of its stance
  loose:.35,tear:.5,             // a part with this share of its health left comes off after so many seconds
  near:3,length:68,              // metres between the hulls at which it lets go, and all the cable there is
  halt:1.15,run:10,              // how hard it stops there, and the metres it has to come for all of that
  hp:30,thick:.14,saw:1.1,       // what it takes to cut it, how close the skin of a shot has to pass, and the seconds that an edge needs
  heat:30,easy:22,tug:30,        // heat for each second of hauling, while the other one comes, and for whoever pulls cable out with its thrusters
  lost:6.2,                      // seconds that a new harpoon takes
  sink:.32                       // metres that the head goes in
}
const DRUM=.66,TURNS=8           // radius of the drum in metres, and its turns from one end to the other

// The closest that two stretches come to each other, and where on the second one, from 0 to 1.
const u=vector(),v=vector(),r=vector()
export function between(a,b,c,d){
  u.copy(b).sub(a);v.copy(d).sub(c);r.copy(a).sub(c)
  const uu=u.lengthSq()||1e-9,vv=v.lengthSq()||1e-9,uv=u.dot(v),ur=u.dot(r),vr=v.dot(r),flat=uu*vv-uv*uv
  let s=flat>1e-9?clamp((uv*vr-ur*vv)/flat,0,1):0
  const t=clamp((uv*s+vr)/vv,0,1);s=clamp((uv*t-ur)/uu,0,1)
  return {near:r.addScaledVector(u,s).addScaledVector(v,-t).length(),t}
}
// A point of the world in the rest pose of a joint: the way back of drive.locate().
function rest(drive,joint,at){
  const {p,q}=drive.joints[joint]
  return turned(at.clone().sub(drive.pos),-drive.yaw).sub(p).applyQuaternion(new Quaternion().copy(q).invert()).add(vector(...drive.mech.joints[joint].at)).toArray()
}
// The joint that carries the spot where it went in.
function holder(e,zone,at){
  let best=null,near=Infinity
  for(const h of e.mech.hit)if(h.zone===zone){
    const {drive}=e,d=h.shape==='capsule'?gap(at,{shape:'capsule',a:drive.locate(h.joint,h.a),b:drive.locate(h.joint,h.b),r:h.r}):drive.locate(h.joint,h.at).distanceTo(at)-max(...h.half)
    if(d<near){near=d;best=h.joint}
  }
  return best
}

// `lead` is where the cable leaves the gun and `seat` where the harpoon sits, both in the frame of the gun.
export const cable=(item,{lead,seat})=>battle=>{
  const C=CABLE,lines=battle.cables??=[]
  const guns=battle.fighters.flatMap(f=>Object.values(f.weapons).filter(w=>w.spec.item===item).map(w=>{
    const {frame,joint}=f.mech.parts[w.id]
    Object.assign(w,{line:null,rig:0,spool:0,scorch:0})
    return {f,w,joint,lead:place(frame,lead),seat:place(frame,seat)}
  }))
  const spot=(g,name)=>g.f.drive.locate(g.joint,g[name])
  const say=(type,l,more)=>battle.emit(type,{who:l.who,weapon:l.weapon,target:l.target,at:round(l.at),...more})
  // The barbs fold and the harpoon comes home.
  function free(l,why){if(l.phase==='home')return;say('free',l,{why});Object.assign(l,{phase:'home',target:null,zone:null,joint:null,taut:0})}
  function drop(g){lines.splice(lines.indexOf(g.w.line),1);g.w.line=null}
  // Cut in two. The harpoon stays out there, and whoever leaned into the cable goes over backwards.
  function snap(g,at,by=null){
    const {f,w}=g,l=w.line,e=battle.fighters[l.target]
    say('snap',l,{at:round(at),by,taut:l.taut})
    if(e&&l.taut>.4){upset(f,l.way.clone().negate(),1.05*C.haul/(13*tonnes(f)));upset(e,l.way,.6*C.haul/(13*tonnes(e)))}
    drop(g);w.rig=C.lost
  }
  const tonnes=f=>TONNES*f.mech.chassis.mass,level=v=>v.clone().setY(0)
  function upset(f,way,power){const b=f.balance;if(!b||!f.alive)return;const flat=Math.hypot(way.x,way.z)||1;b.load+=power;b.x+=way.x/flat*power;b.z+=way.z/flat*power}
  // How hard its feet hold against the pull, in kN.
  function hold(f,own){
    const {drive}=f,{stand}=drive
    if(!f.alive||drive.altitude>0||drive.boost>.3||drive.staggered||drive.fallen)return 0
    return stand.spec&&stand.set?tonnes(f)*C.stance:own?tonnes(f)*C.dug:tonnes(f)*C.caught[0]-C.caught[1]
  }
  function lean(f,way,much,dt){
    const {stand,yaw}=f.drive
    stand.recoil(much*stand.beat*stand.limit/1.9*dt,turned(way.clone().setY(0),-yaw))
  }
  const grown=(f,way,force,dt)=>{
    const by=force/tonnes(f)*dt
    // A motion has the body and takes its speed away, so it is dragged over the floor as it is.
    if(f.drive.staggered||f.drive.fallen){f.drive.pos.addScaledVector(level(way),C.drag*min(1,force/C.haul)/f.mech.chassis.mass*dt);return}
    f.drive.vel.x+=way.x*by;f.drive.vel.z+=way.z*by
    if(f.drive.altitude>0)f.drive.vy+=way.y*by
  }
  function haul(g,l,dt){
    const {f,w}=g,e=battle.fighters[l.target],to=l.at.clone().sub(l.from),far=to.length(),way=l.way.copy(to).divideScalar(far||1),back=way.clone().negate()
    const apart=e.drive.vel.clone().sub(f.drive.vel).dot(way)
    l.time+=dt
    // Slack is wound in at once. What is taut pulls less the faster it comes, and slips under the brake when it is pulled out.
    if(far<l.length-C.reel*dt){l.length=max(far,l.length-C.home*dt);l.taut=damp(l.taut,0,12,dt);l.force=0;return}
    const fresh=!l.force
    l.force=apart>0?lerp(C.haul,C.brake,min(1,apart/2)):C.haul*(1-min(1,(apart/C.reel)**4))
    if(far>C.length){snap(g,l.from.clone().lerp(l.at,.1));return}
    l.length=far;l.taut=damp(l.taut,l.force/C.haul,18,dt)
    if(fresh&&apart>2){
      const own=f.mech.chassis.mass*(hold(f,true)?2.2:1),its=e.mech.chassis.mass,lost=C.jerk*apart
      const theirs=lost*own/(own+its),mine=lost*its/(own+its)
      e.drive.vel.addScaledVector(level(back),theirs);f.drive.vel.addScaledVector(level(way),mine)
      // The first time it comes as a surprise.
      const much=l.jerked?C.again:1;l.jerked=true
      upset(e,back,much*theirs/C.upset*(l.leg?C.legs:1));upset(f,way,much*1.1*mine/C.upset)
      say('taut',l,{speed:Math.round(apart*10)/10})
    }
    const holds=hold(e,false)
    grown(e,back,max(0,l.force-holds),dt);grown(f,way,max(0,l.force-hold(f,true)),dt)
    if(!e.drive.fallen)lean(e,back,.9*l.taut,dt)
    lean(f,back,.5*l.taut,dt)
    battle.warm(f,(apart<-1?C.easy:C.heat)*dt)
    if(apart>0&&e.drive.boost>.3)battle.warm(e,C.tug*e.drive.boost*dt)
    if(e.drive.stand.spec&&e.drive.stand.level>.3&&holds<1.15*min(l.force,C.haul)&&(l.unseat+=dt)>C.unseat){l.unseat=0;e.drive.stand.fall();upset(e,back,1.1)}
    if(l.leg&&!l.tripped&&(l.pull+=dt)>C.trip&&e.drive.vel.dot(back)>2){l.tripped=true;upset(e,back,1.9)}
    const z=e.zones[l.zone]
    if(e.mech.zones[l.zone].sheds&&!z.lost&&z.hp<=C.loose*z.max&&(l.rip+=dt)>C.tear)tear(g,l,e,z,back)
  }
  // The part comes off, and flies the way it is pulled.
  function tear(g,l,e,z,back){
    say('rip',l,{zone:z.name})
    z.hp=0
    const way=back.clone().setY(.35).normalize()
    battle.damage(g.f,e,z.name,1,l.weapon,l.at,way,{torn:true,dir:round(way),power:1.7})
    upset(e,back,.8);free(l,'torn')
  }
  // An edge between them saws through it.
  function rub(g,l,dt){
    const step=l.at.clone().sub(l.from),far=step.length()
    let t=1
    for(const s of battle.solids)t=min(t,cast(l.from,step,s,.02,t))
    // The harpoon itself may lie against a wall.
    if(t>=1||(1-t)*far<1.2||t*far<.6){l.sawn=max(0,l.sawn-.5*dt);l.edge=null;return}
    l.edge=l.from.clone().addScaledVector(step,t)
    if(l.taut<.2)return
    l.sawn+=dt/C.saw
    if((l.spark-=dt)<=0){l.spark=.12;say('fray',l,{at:round(l.edge),left:Math.round((1-l.sawn)*100)/100})}
    if(l.sawn>=1)snap(g,l.edge)
  }
  function hurt(l,amount,t,by){
    if(l.phase!=='haul'||amount<=0)return
    l.hp-=amount
    const g=guns.find(g=>g.w.line===l),at=l.from.clone().lerp(l.at,t)
    say('fray',l,{at:round(at),by,left:max(0,Math.round(l.hp/l.full*100)/100)})
    if(l.hp<=0)snap(g,at,by)
  }
  // What strikes it squarely does all its damage, and what grazes it only frays it.
  const full=(near,reach)=>min(1,4*(1-near/reach))
  const foe=(l,who)=>battle.fighters[who].team!==battle.fighters[l.who].team
  const bitten=(g,l)=>{
    const {who,zone,at,dir}=l.bite,e=battle.fighters[who],{f}=g
    l.bite=null
    const joint=holder(e,zone,at)
    // Reactive armour throws it off, and nothing holds in a part that the blow itself took away, or in a drone that flies.
    if(!e.alive||!joint||e.aloft.has(zone)||battle.events.some(x=>x.type==='brick'&&x.shot===l.shot)||e.zones[zone].lost&&e.mech.zones[zone].sheds){l.at.copy(at);free(l,'slipped');return}
    const {drive}=e,deep=at.clone().addScaledVector(dir,C.sink)
    Object.assign(l,{phase:'haul',target:who,zone,joint,base:drive.pos.clone(),leg:/^leg/.test(zone),spot:rest(drive,joint,deep),time:0,
      heading:turned(dir.clone(),-drive.yaw).applyQuaternion(new Quaternion().copy(drive.joints[joint].q).invert()).toArray()})
    l.at.copy(deep);l.from.copy(spot(g,'lead'));l.length=l.at.distanceTo(l.from)+.6
    say('hook',l,{zone,dir:round(dir)})
    upset(e,l.at.clone().sub(l.from).negate(),.25)
  }
  return {
    ready:(yes,f,w)=>yes&&!w.line&&!w.rig,
    fired(f,w,at,dir){
      if(w.spec.item!==item)return
      w.line={who:f.id,weapon:w.id,phase:'out',shot:battle.count,target:null,zone:null,joint:null,leg:false,spot:null,heading:null,bite:null,base:null,
        from:at.clone(),at:at.clone(),way:dir.clone(),length:0,taut:0,force:0,hp:C.hp*battle.parts,full:C.hp*battle.parts,time:0,pull:0,rip:0,unseat:0,sawn:0,spark:0,edge:null,tripped:false,jerked:false}
      lines.push(w.line)
    },
    // Where the harpoon is, and which shots pass through a cable.
    flight(hit,s,step){
      for(const l of [...lines]){
        if(l.shot===s.id){if(hit)l.at.copy(s.at).addScaledVector(step,min(1,hit.t));l.way.copy(step).normalize()}
        else if(foe(l,s.who)&&hit&&!(l.seen??=new Set()).has(s.id)){
          const {near,t}=between(s.at,s.at.clone().addScaledVector(step,min(1,hit.t)),l.from,l.at)
          if(near<C.thick+s.spec.radius){l.seen.add(s.id);hurt(l,s.spec.damage*full(near,C.thick+s.spec.radius),t,s.who)}
        }
      }
      return hit
    },
    landed(f,spec,hit,at,dir,{shot}){
      const l=lines.find(l=>shot&&l.shot===shot)
      if(!l||l.phase!=='out')return
      l.at.copy(at)
      if(hit.who===null)free(l,'missed')
      else l.bite={who:hit.who,zone:hit.zone,at:at.clone(),dir:dir.clone()}
    },
    before(dt){
      for(const g of guns){
        const {f,w}=g,l=w.line,{cues}=f.drive,was=l?l.length:0
        w.rig=max(0,w.rig-dt);w.scorch=max(0,w.scorch-dt/2.6)
        // The arm of the mech and the display go by the clock, and the last seconds of this are a reload.
        if(w.rig)w.clock=max(w.clock,min(w.rig,w.spec.cooldown))
        if(l){
          w.clock=w.spec.cooldown;l.from.copy(spot(g,'lead'))
          if(w.disabled||!f.alive||f.stowed.has(w.id)){snap(g,l.from);w.rig=0}
          else if(l.phase==='out')l.length=l.from.distanceTo(l.at)
          else if(l.phase==='haul'){
            const e=battle.fighters[l.target],{drive}=e,line=level(drive.pos.clone().sub(f.drive.pos)),room=line.length();line.divideScalar(room||1)
            drive.locate(l.joint,l.spot,l.at)
            if(!e.alive)free(l,'dead')
            // A gun that a right hand gave up is not lost, it lies on the floor or in a rack.
            else if(e.stowed.has(l.zone)||e.away.has(l.zone)||e.aloft.has(l.zone)||e.zones[l.zone].lost&&e.mech.zones[l.zone].sheds)free(l,'torn')
            else if(f.overheated||f.venting||f.drive.fallen||f.stun>0||drive.loose||!f.input[w.spec.slot]&&l.time>=C.yank)free(l,'let go')
            // In front of the gun, or with the end of a long barrel right at the drum. It stops the harder the further it was hauled.
            else if(room<f.mech.chassis.radius+e.mech.chassis.radius+C.near||l.at.clone().sub(l.from).dot(line)<1){
              upset(e,l.way.clone().negate(),C.halt*clamp(-drive.pos.clone().sub(l.base).dot(line)/C.run,0,1));free(l,'close')
            }
            else{haul(g,l,dt);if(w.line&&l.phase==='haul')rub(g,l,dt)}
          }else{
            const seat=spot(g,'seat'),step=C.home*dt,far=l.at.distanceTo(seat)
            l.length=l.from.distanceTo(l.at)
            if(far<=step){say('home',l,{at:round(seat)});cues['recoil.'+w.id]=.35;drop(g)}
            else{l.at.lerp(seat,step/far);l.at.y=max(l.at.y,.3)}
          }
        }
        // What the drum, the brake and the arm with the next harpoon show.
        const out=w.line?.length??0,run=(out-(l===w.line?was:out))/DRUM
        w.spool+=run
        if(run>0)w.scorch=min(1,w.scorch+run*.02*(l?.phase==='haul'?3:1))
        cues['spool.'+w.id]=w.spool;cues['wind.'+w.id]=sin(w.spool/TURNS);cues['burned.'+w.id]=w.scorch
        cues['taut.'+w.id]=w.line?.taut??0;cues['rig.'+w.id]=w.rig?1-w.rig/C.lost:0
      }
    },
    spread(radians,f,spec,mount){
      // An arm with a cable in it can't be held still.
      for(const l of lines)if(l.phase==='haul'&&l.target===f.id&&(l.zone===spec.id||l.zone==='arm'+f.armOf[mount]))radians+=.03*l.taut
      return radians
    },
    after(){
      for(const g of guns)if(g.w.line?.bite)bitten(g,g.w.line)
      // The harpoon ran to the end of its range.
      for(const l of lines)if(l.phase==='out'&&!battle.shots.some(s=>s.id===l.shot&&!s.spent))free(l,'missed')
      if(!lines.length)return
      for(const e of [...battle.events]){
        if(e.type==='beam')for(const l of [...lines]){
          if(!foe(l,e.who))continue
          const {near,t}=between(vector(...e.from),vector(...e.to),l.from,l.at)
          if(near<C.thick)hurt(l,battle.fighters[e.who].weapons[e.weapon].spec.damage*full(near,C.thick),t,e.who)
        }
        if(e.type==='impact'&&e.splash)for(const l of [...lines]){
          if(!foe(l,e.who))continue
          const at=vector(...e.at),{near,t}=between(at,at,l.from,l.at)
          hurt(l,battle.fighters[e.who].weapons[e.weapon].spec.damage*(1-near/e.splash),t,e.who)
        }
      }
    },
    restage(){for(const g of guns){if(g.w.line)drop(g);g.w.rig=0}}
  }
}
