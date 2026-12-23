// The two cranes at work. A motor turns 300 tonnes of jib, so it starts and stops slowly, the jib bends
// behind it, and the hook swings on its ropes until the motion has died away. A gun that is on its way
// hangs under the hook from the moment the siren sounds.
import * as T from 'three'
import {CRANES, HOOK, JIB, piece} from './cranes.js'
import {RACK} from '../../combat/racks.js'

const {sin,cos,abs,min,max,sign,sqrt,PI}=Math
const TURN=.3,PUSH=.2,RUN=17,HAUL=9,STEP=1/60                      // rad/s, rad/s², and the trolley in m/s and m/s²
export const CARRY=55,SLING=9.8                                    // how high a rack is carried, and the hook above its skid
const WAIT=26                                                      // the hook waits this far above a rack that stands
const ease=(x,a,b)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
// How high a rack hangs over the floor. It comes in fast, slows down and drops the last metre.
export function height(rack){
  const u=rack.left/(RACK[rack.phase]||1)
  if(rack.phase==='called')return CARRY
  if(rack.phase==='falling')return u<.06?(u/.06)**.5*.9:.9+(CARRY-.9)*((u-.06)/.94)**1.7
  if(rack.phase==='leaving'){const t=max(0,1-u-.25)/.75;return CARRY*t*t*(3-2*t)}
  return 0
}
// Move x towards a goal with a motor that has a top speed and a limited push.
const drive=(m,goal,top,push,dt)=>{
  const err=goal-m.x,want=sign(err)*min(top,sqrt(2*push*.86*abs(err)))
  const a=max(-push,min(push,(want-m.v)/dt));m.v+=a*dt;m.x+=m.v*dt;m.a=a
  if(abs(err)<.002&&abs(m.v)<.01){m.v=0;m.x=goal}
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
    const c={hook,head,trolley,block,busy:false,level:0,yaw:{x:spec.rest,v:0,a:0},reach:{x:92+i*10,v:0,a:0},lift:{x:HOOK,v:0,a:0},rack:null,from:0,bend:0,bendV:0,nod:0,nodV:0,sway:[0,0],swayV:[0,0],was:null,wasV:[0,0],idle:4+i*9,rest:[spec.rest,92+i*10]}
    const point=()=>{const a=c.yaw.x+c.bend;return [cx+sin(a)*c.reach.x,cz+cos(a)*c.reach.x]}
    c.kick=power=>{c.nodV-=power}
    c.step=(rack,wind,dt)=>{
      let [yaw,reach]=c.rest
      const goal=rack?.at
      if(goal){yaw=Math.atan2(goal[0]-cx,goal[1]-cz);reach=min(JIB-4,Math.hypot(goal[0]-cx,goal[1]-cz))}
      // The short way round.
      yaw=c.yaw.x+Math.atan2(sin(yaw-c.yaw.x),cos(yaw-c.yaw.x))
      drive(c.yaw,yaw,goal?TURN:TURN*.4,goal?PUSH:PUSH*.5,dt);drive(c.reach,reach,goal?RUN:RUN*.4,goal?HAUL:HAUL*.4,dt)
      c.bendV+=(-c.yaw.a*1.1-9*c.bend-.9*c.bendV+wind[0]*.00016*sin(c.yaw.x*3))*dt;c.bend+=c.bendV*dt
      c.nodV+=(-c.reach.a*.0009-14*c.nod-1.1*c.nodV)*dt;c.nod+=c.nodV*dt
      // The winch. A rack that hangs on the hook says how high it is.
      if(rack?.phase!=='leaving')c.from=c.lift.x
      const down=rack?.phase==='leaving'?rack.left/RACK.leaving-.75:0
      if(down>0)c.lift.x=SLING+(c.from-SLING)*ease(down*4,0,1)
      else if(rack?.phase==='falling'||rack?.phase==='leaving'){const y=height(rack)+SLING;c.lift.v=(y-c.lift.x)/dt;c.lift.x=y}
      else drive(c.lift,!rack?HOOK:rack.phase==='called'?CARRY+SLING:SLING+WAIT,15,13,dt)
      // The hook hangs from a point that speeds up and slows down.
      const p=point(),v=c.was?[(p[0]-c.was[0])/dt,(p[1]-c.was[1])/dt]:[0,0],long=spec.deck-c.lift.x+5
      for(let k=0;k<2;k++){
        const push=c.was?max(-9,min(9,(v[k]-c.wasV[k])/dt)):0
        c.swayV[k]+=(-9.8/long*c.sway[k]-.5*c.swayV[k]-push+wind[k]*.02)*dt;c.sway[k]=max(-3.6,min(3.6,c.sway[k]+c.swayV[k]*dt))
      }
      c.was=p;c.wasV=v
      c.rack=rack??null;c.level=min(1,abs(c.yaw.v)/TURN+abs(c.reach.v)/RUN*.6+min(1,abs(c.lift.v)/15)*.5)
    }
    c.pose=()=>{
      const p=point();head.rotation.set(c.nod,c.yaw.x+c.bend,0);trolley.position.z=c.reach.x
      hook.position.set(p[0]+c.sway[0],c.lift.x,p[1]+c.sway[1])
      // What it sets down stands still when it touches the floor.
      if(c.rack){const free=ease(c.lift.x-SLING,0,34),[x,z]=c.rack.at;hook.position.x=x+(hook.position.x-x)*free;hook.position.z=z+(hook.position.z-z)*free}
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
  // Until somebody calls, a crane now and then looks for another place to wait.
  let spare=0,seed=7
  const random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  return {
    list:cranes,
    update(dt,racks=[],wind=[0,0]){
      spare=min(.1,spare+dt)
      const goals=cranes.map((c,i)=>racks.find(r=>r.phase!=='gone'&&(r.at[1]<-1?1:0)===i&&!r.bare))
      while(spare>=STEP){
        spare-=STEP
        cranes.forEach((c,i)=>{
          const goal=goals[i];if(goal&&!c.busy)c.nodV+=.004;c.busy=!!goal
          if(!goal&&(c.idle-=STEP)<0){c.idle=16+random()*20;c.rest=[CRANES[i].rest+(random()-.5)*.36,88+random()*34]}
          c.step(goal,wind,STEP)
        })
      }
      for(const c of cranes)c.pose()
    }
  }
}
