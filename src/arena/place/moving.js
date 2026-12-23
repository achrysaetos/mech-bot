// The two cranes at work. A motor turns 300 tonnes of jib, so it starts and stops slowly, the jib bends
// behind it, and the hook swings on its ropes until the motion has died away.
import * as T from 'three'
import {CRANES, HOOK, JIB, piece} from './cranes.js'

const {sin,cos,abs,min,max,sign,sqrt,PI}=Math
const TURN=.27,PUSH=.17,RUN=13,HAUL=7,STEP=1/60                    // rad/s, rad/s², and the trolley in m/s and m/s²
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
    const c={hook,head,trolley,block,busy:false,level:0,yaw:{x:spec.rest,v:0,a:0},reach:{x:62+i*22,v:0,a:0},bend:0,bendV:0,nod:0,nodV:0,sway:[0,0],swayV:[0,0],was:null,wasV:[0,0],idle:4+i*9,rest:[spec.rest,62+i*22]}
    const point=()=>{const a=c.yaw.x+c.bend;return [cx+sin(a)*c.reach.x,cz+cos(a)*c.reach.x]}
    c.kick=power=>{c.nodV-=power}
    c.step=(goal,wind,dt)=>{
      let [yaw,reach]=c.rest
      if(goal){yaw=Math.atan2(goal[0]-cx,goal[1]-cz);reach=min(JIB-4,Math.hypot(goal[0]-cx,goal[1]-cz))}
      // The short way round.
      yaw=c.yaw.x+Math.atan2(sin(yaw-c.yaw.x),cos(yaw-c.yaw.x))
      drive(c.yaw,yaw,goal?TURN:TURN*.4,goal?PUSH:PUSH*.5,dt);drive(c.reach,reach,goal?RUN:RUN*.4,goal?HAUL:HAUL*.4,dt)
      c.bendV+=(-c.yaw.a*1.1-9*c.bend-.9*c.bendV+wind[0]*.00016*sin(c.yaw.x*3))*dt;c.bend+=c.bendV*dt
      c.nodV+=(-c.reach.a*.0009-14*c.nod-1.1*c.nodV)*dt;c.nod+=c.nodV*dt
      // The hook hangs from a point that speeds up and slows down.
      const p=point(),v=c.was?[(p[0]-c.was[0])/dt,(p[1]-c.was[1])/dt]:[0,0],long=spec.deck-HOOK+5
      for(let k=0;k<2;k++){
        const push=c.was?max(-9,min(9,(v[k]-c.wasV[k])/dt)):0
        c.swayV[k]+=(-9.8/long*c.sway[k]-.42*c.swayV[k]-push+wind[k]*.02)*dt;c.sway[k]=max(-3.6,min(3.6,c.sway[k]+c.swayV[k]*dt))
      }
      c.was=p;c.wasV=v
      c.level=min(1,abs(c.yaw.v)/TURN+abs(c.reach.v)/RUN*.6)
    }
    c.pose=()=>{
      const p=point();head.rotation.set(c.nod,c.yaw.x+c.bend,0);trolley.position.z=c.reach.x
      hook.position.set(p[0]+c.sway[0],HOOK,p[1]+c.sway[1]);hook.rotation.y=c.yaw.x;block.rotation.set(0,0,0)
      for(let k=0;k<4;k++){
        const a=c.yaw.x+c.bend,side=k&1?.42:-.42,along=k&2?.55:-.55
        top.set(p[0]+cos(a)*side+sin(a)*along,spec.deck-1.1+c.reach.x*-sin(c.nod),p[1]-sin(a)*side+cos(a)*along)
        low.set(hook.position.x+cos(a)*side+sin(a)*along*.8,HOOK+2.8,hook.position.z-sin(a)*side+cos(a)*along*.8)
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
          if(!goal&&(c.idle-=STEP)<0){c.idle=16+random()*20;c.rest=[CRANES[i].rest+(random()-.5)*.36,50+random()*66]}
          c.step(goal?.at,wind,STEP)
        })
      }
      for(const c of cranes)c.pose()
    }
  }
}
