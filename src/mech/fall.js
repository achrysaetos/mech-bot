// A fall: the mech as heavy bodies on joints, from the pose and the speed of that moment. The legs give
// way, the arms and the head try to save themselves, and once it lies the last joints settle one by one.
import {Ragdoll, BODIES} from './ragdoll.js'
import {turned} from './drive.js'
import {Vector3} from 'three'

const {min,max,abs,hypot,sin,cos,sign}=Math
const ramp=(t,a,b)=>{const u=min(1,max(0,(t-a)/(b-a)));return u*u*(3-2*u)}
const mix=(a,b,u)=>a+(b-a)*u
// Where the joints go when it falls that way, as turns against the drawn pose. The left side; `out`
// lifts an arm away from the body.
const SAVE={
  back:{chest:[.4,0,0],head:[.4,0,0],upper:[.75,0,.5],fore:[-.35,0,0],thigh:[-.6,0,.15],shin:[.65,0,0]},
  front:{chest:[-.05,0,0],head:[-.4,0,0],upper:[-1.25,0,.35],fore:[-.55,0,0],thigh:[-.35,0,.1],shin:[.75,0,0]},
  near:{chest:[.1,0,0],head:[0,0,0],upper:[-.35,0,1.15],fore:[-.5,0,0],thigh:[-.5,0,.45],shin:[.7,0,0]},
  far:{upper:[-.2,0,.55],fore:[-.6,0,0],thigh:[-.2,0,0],shin:[.4,0,0]}
}
// How a fall begins. `legs` is what strength they keep, `soon` how fast they lose it, `tip` how hard
// the push turns the body over, `drive` metres a second for the whole body, `up` off the ground.
const STYLES={
  topple:{legs:.55,soon:.5,tip:2.1,go:0,up:0,arms:.5},
  crumple:{legs:.04,soon:.14,tip:.8,go:0,up:0,arms:.08},
  kneel:{legs:.2,soon:.25,tip:1.9,go:0,up:0,arms:.07},
  slam:{legs:.2,soon:.22,tip:2.5,go:.4,up:0,arms:.6},
  skid:{legs:.12,soon:.12,tip:2.3,go:5.2,up:1.1,arms:.35},
  thrown:{legs:.35,soon:.2,tip:1.7,go:4.6,up:4.2,arms:.6}
}
// When each joint goes limp after the body has come down, for one that will not get up. Not all at
// once: an arm and a knee sink last.
const LAST={head:.5,chest:.3,'upper.L':.7,'upper.R':1.5,'fore.L':.9,'fore.R':1.7,'thigh.L':.5,'thigh.R':1.1,'shin.L':1.9,'shin.R':.8,'foot.L':1.2,'foot.R':1.2}

const LEAN=2.2           // seconds

export class Fall{
  constructor(mech){this.mech=mech;this.rag=new Ragdoll(mech);this.out=new Vector3()}
  // x and z point where it goes, in the world. `power` counts as in drive.stagger.
  start(drive,{x,z,power=2,style='slam',gone,final=false,weak=null,stiff=1}){
    const {rag,mech}=this,{legs,soon,tip,go,up,arms}=STYLES[style],{vel,vy,angular}=drive,size=mech.height/13.5
    rag.start(drive,{gone});Object.assign(this,{age:0,down:0,final,legs,soon,arms,weak,stiff,style,lie:0})
    // The way it falls, as the mech sees it.
    const n=turned(this.out.set(x,0,z),-drive.yaw);this.way=abs(n.x)>.75?(n.x>0?'left':'right'):n.z<0?'back':'front'
    const speed=hypot(vel.x,vel.z),k=tip*(.8+.12*min(3,power))/Math.sqrt(size)
    for(const o of rag.bodies){
      const h=o.y/(6*size),rx=o.x-drive.pos.x,rz=o.z-drive.pos.z
      o.vx+=vel.x+x*(k*h+go)+angular*rz;o.vz+=vel.z+z*(k*h+go)-angular*rx;o.vy+=vy+up
      o.wx+=z*k/(6*size);o.wz-=x*k/(6*size);o.wy+=angular
    }
    // At speed its feet catch, and the rest goes on over them.
    if(speed>9&&!up)for(const o of rag.bodies)if(/foot|shin/.test(o.kind)){o.vx-=vel.x*.55;o.vz-=vel.z*.55}
    this.goals()
    return this
  }
  goals(){
    const {rag,way}=this,near=way==='left'?'L':way==='right'?'R':null
    for(const l of rag.links){
      const [kind,s]=l.name.split('.'),pose=near&&s?SAVE[s===near?'near':'far']:near?SAVE.near:SAVE[way],g=pose[kind]
      if(!g)continue
      const m=s==='R'?-1:1
      l.goal=[g[0],g[1]*m,g[2]*m+(near&&!s?0:0)]
      if(l.hinge)l.goal=l.hinge.map(v=>v*g[0])
      l.rate=kind==='upper'||kind==='head'?5:3.2
    }
  }
  // Something hit it while it lies or falls.
  push(joint,at,dir,by){
    const body=BODIES.find(b=>b[1]===joint)?.[0]??'chest'
    this.rag.push(body,at,dir.map(n=>n*by))
  }
  step(dt,world){
    const {rag,legs,soon,arms,stiff}=this
    this.age+=dt
    // A wall can hold it up. It does not hang there: its strength goes as if it lay on the floor.
    if(!this.down&&(rag.by.pelvis.y<rag.mech.height*.24||rag.by.chest.y<rag.mech.height*.3||this.age>LEAN))this.down=this.age
    if(this.down)this.lie+=dt
    const {lie}=this
    for(const l of rag.links){
      const {kind}=l.child,s=l.name.split('.')[1]
      let k
      if(/thigh|shin|foot/.test(kind)){
        k=mix(.8,legs*(s===this.weak?.25:1),ramp(this.age,0,soon*(s===this.weak?.5:1)))
        k=mix(k,.12,ramp(lie,0,.4))
      }else if(/upper|fore/.test(kind))k=mix(mix(.25,arms,ramp(this.age,.05,.25)),.1,ramp(lie,.25,.8))
      else k=mix(mix(.6,.35,ramp(this.age,0,.4)),.16,ramp(lie,.1,.6))
      if(this.final)k*=1-ramp(lie,LAST[l.name]*.6,LAST[l.name])
      l.strength=k*stiff
    }
    // Grease and bent plates take up the last of it.
    rag.thick=3.5*ramp(lie,1.2,4)+30*ramp(lie,2.6,4.6)
    rag.step(dt,world)
  }
  // Whether it has come to rest.
  get rests(){return this.down>0&&(this.rag.still>.3||this.lie>(this.final?4.4:1.8))&&(!this.final||this.lie>2.2)}
}
