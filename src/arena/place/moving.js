// The two cranes at work. A motor turns 300 tonnes of jib, so it starts and stops slowly, the jib bends
// behind it, and the hook swings on its ropes until the motion has died away. A gun that is on its way
// hangs under the hook from the moment the siren sounds.
import * as T from 'three'
import {CRANES, HOOK, JIB, piece} from './cranes.js'
import {RACK} from '../../combat/racks.js'
import {TIMESTEP, ticker} from '../../mech/drive.js'

const {sin,cos,abs,min,max,sign,sqrt,PI}=Math
const TURN=.3,PUSH=.2,RUN=17,HAUL=9                                // rad/s, rad/s², and the trolley in m/s and m/s²
export const CARRY=55,SLING=9.8                                    // how high a rack is carried, and the hook above its skid
export const WAIT=26                                                     // the hook waits this far above a rack that stands
const ease=(x,a,b)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// How high a rack hangs over the floor. It comes in fast, slows down and drops the last metre.
const fallen=u=>u<.06?(u/.06)**.5*.9:.9+(CARRY-.9)*((u-.06)/.94)**1.7
export function height(rack){
  const u=rack.left/(RACK[rack.phase]||1)
  if(rack.phase==='called')return CARRY
  if(rack.phase==='falling')return fallen(u)
  // One that is called back on its way down goes up from where it hangs.
  if(rack.phase==='leaving')return fallen(rack.from)+(CARRY-fallen(rack.from))*ease(1-u,rack.from?0:.25,1)
  return 0
}
// Move x towards a goal with a motor that has a top speed and a limited push.
const drive=(m,goal,top,push,dt)=>{
  const err=goal-m.x,want=sign(err)*min(top,sqrt(2*push*.86*abs(err)))
  const a=max(-push,min(push,(want-m.v)/dt));m.v+=a*dt;m.x+=m.v*dt;m.a=a
  if(abs(err)<push*.004&&abs(m.v)<push*dt*1.5){m.v=m.a=0;m.x=goal}
}
export function fleet({steel,root}){
  const rope=new T.InstancedMesh(new T.CylinderGeometry(.055,.055,1,6).translate(0,-.5,0),new T.MeshStandardMaterial({color:0x17191b,roughness:.6,metalness:.5}),8)
  rope.frustumCulled=false;root.add(rope)
  const down=new T.Vector3(0,-1,0),way=new T.Vector3(),top=new T.Vector3(),low=new T.Vector3(),q=new T.Quaternion(),size=new T.Vector3(),m4=new T.Matrix4()
  const headG=piece('head'),trolleyG=piece('trolley'),blockG=piece('block')
  const add=(g,into)=>{const m=new T.Mesh(g,steel);m.castShadow=m.receiveShadow=true;into.add(m);return m}
  const cranes=CRANES.map((spec,i)=>{
    const [cx,cz]=spec.at,head=add(headG,root);head.position.set(cx,spec.deck,cz);head.rotation.order='YXZ'
    const trolley=add(trolleyG,head),hook=new T.Object3D(),block=add(blockG,hook);root.add(hook)
    const c={hook,head,trolley,block,level:0,yaw:{x:spec.rest,v:0,a:0},reach:{x:92+i*10,v:0,a:0},lift:{x:HOOK,v:0,a:0},rack:null,from:0,pull:[0,0],hurry:1,bend:0,bendV:0,nod:0,nodV:0,sway:[0,0],swayV:[0,0],was:null,wasV:[0,0],idle:4+i*9,rest:[spec.rest,92+i*10]}
    const point=()=>{const a=c.yaw.x+c.bend;return [cx+sin(a)*c.reach.x,cz+cos(a)*c.reach.x]}
    c.kick=power=>{c.nodV-=power}
    c.reaches=([x,z])=>Math.hypot(x-cx,z-cz)<JIB-3
    c.step=(wind,dt)=>{
      let [yaw,reach]=c.rest
      const {rack}=c,goal=rack?.at,fast=goal?c.hurry:.4
      if(goal){yaw=Math.atan2(goal[0]-cx,goal[1]-cz);reach=min(JIB-4,Math.hypot(goal[0]-cx,goal[1]-cz))}
      // The short way round.
      yaw=c.yaw.x+Math.atan2(sin(yaw-c.yaw.x),cos(yaw-c.yaw.x))
      drive(c.yaw,yaw,TURN*fast,PUSH*fast*fast,dt);drive(c.reach,reach,RUN*fast,HAUL*fast*fast,dt)
      c.bendV+=(-c.yaw.a*1.1-9*c.bend-.9*c.bendV+wind[0]*.00016*sin(c.yaw.x*3))*dt;c.bend+=c.bendV*dt
      c.nodV+=(-c.reach.a*.0009-14*c.nod-1.1*c.nodV)*dt;c.nod+=c.nodV*dt
      // The winch. A rack that hangs on the hook says how high it is.
      if(rack?.phase!=='leaving')c.from=c.lift.x
      const down=rack?.phase==='leaving'&&!rack.from?rack.left/RACK.leaving-.75:0
      if(down>0)c.lift.x=SLING+(c.from-SLING)*ease(down*4,0,1)
      else if(rack?.phase==='falling'||rack?.phase==='leaving'){const y=height(rack)+SLING;c.lift.v=(y-c.lift.x)/dt;c.lift.x=y}
      // The floor takes the weight, and the winch stops: the hook does not follow the rack down into it.
      else if(c.holds&&rack?.phase==='ready')c.lift.v=0
      else drive(c.lift,!rack?HOOK:rack.phase==='called'?CARRY+SLING:SLING+WAIT,15,13,dt)
      // The hook hangs from a point that speeds up and slows down.
      const p=point(),v=c.was?[(p[0]-c.was[0])/dt,(p[1]-c.was[1])/dt]:[0,0],long=spec.deck-c.lift.x+5
      for(let k=0;k<2;k++){
        // A good driver takes most of the swing out. What is left gets stiffer the further it goes.
        const push=c.was?max(-24,min(24,(v[k]-c.wasV[k])/dt))*.42:0,s=c.sway[k]
        c.swayV[k]+=(-9.8/long*s*(1+s*s*.09)-.62*c.swayV[k]-push+wind[k]*.02)*dt;c.sway[k]+=c.swayV[k]*dt
      }
      c.was=p;c.wasV=v
      // What it sets down has to stand on its place when it touches the floor, however late the jib is.
      const low=rack&&rack.phase!=='called'?1-ease(c.lift.x-SLING,0,CARRY-4):0,follow=min(1,dt*(3+60*low*low))
      for(let k=0;k<2;k++)c.pull[k]+=((goal?goal[k]-p[k]-c.sway[k]:0)*low-c.pull[k])*follow
      // The rack hangs on this hook, and is not standing or still on its way to it.
      c.holds=!!rack&&(rack.phase==='called'?c.lift.x>CARRY+SLING-5:rack.phase==='falling'||rack.phase==='leaving'&&down<=0)
      c.level=min(1,abs(c.yaw.v)/TURN+abs(c.reach.v)/RUN*.6+min(1,abs(c.lift.v)/15)*.5)
    }
    c.pose=()=>{
      const p=point();head.rotation.set(c.nod,c.yaw.x+c.bend,0);trolley.position.z=c.reach.x
      hook.position.set(p[0]+c.sway[0]+c.pull[0],c.lift.x,p[1]+c.sway[1]+c.pull[1])
      hook.rotation.y=c.yaw.x;block.rotation.set(0,0,0)
      for(let k=0;k<4;k++){
        const a=c.yaw.x+c.bend,side=k&1?.42:-.42,along=k&2?.55:-.55
        top.set(p[0]+cos(a)*side+sin(a)*along,spec.deck-1.1+c.reach.x*-sin(c.nod),p[1]-sin(a)*side+cos(a)*along)
        low.set(hook.position.x+cos(a)*side+sin(a)*along*.8,c.lift.x+2.8,hook.position.z-sin(a)*side+cos(a)*along*.8)
        way.subVectors(low,top);const l=way.length();rope.setMatrixAt(i*4+k,m4.compose(top,q.setFromUnitVectors(down,way.divideScalar(l)),size.set(1,l,1)))
      }
      rope.instanceMatrix.needsUpdate=true
    }
    return c
  })
  // Each crane serves one rack at a time, first of all those in its own half. It stays over a rack that stands
  // until another one is called. A rack that finds no free crane comes down without one.
  const share=(r,limit)=>r.left/RACK[r.phase]>limit
  function assign(racks){
    const live=racks.filter(r=>r.phase!=='gone'&&!r.bare)
    for(const c of cranes)if(!live.includes(c.rack))c.rack=null
    for(const r of live){
      if(cranes.some(c=>c.rack===r))continue
      const own=r.at[1]<-1?1:0,c=[cranes[own],cranes[1-own]].find(c=>(!c.rack||c.rack.phase==='ready')&&c.reaches(r.at))
      if(!c||(r.phase==='ready'?c.rack:r.phase!=='called'&&!share(r,.9)))continue
      c.rack=r;c.hurry=r.phase==='called'?min(1.8,max(1,RACK.called/max(1,r.left))):1;c.nodV+=.004
    }
  }
  // Until somebody calls, a crane now and then looks for another place to wait.
  let seed=7
  const ticks=ticker(),random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  return {
    list:cranes,
    update(dt,racks=[],wind=[0,0]){
      assign(racks)
      for(let n=ticks(dt);n>0;n--){
        cranes.forEach((c,i)=>{
          if(!c.rack&&(c.idle-=TIMESTEP)<0){c.idle=16+random()*20;c.rest=[CRANES[i].rest+(random()-.5)*.36,88+random()*34]}
          c.step(wind,TIMESTEP)
        })
      }
      for(const c of cranes)c.pose()
    }
  }
}
