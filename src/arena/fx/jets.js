// What the machines on the back do to the air and the floor: the flames of the leap jets and the side thrusters, the
// stacks and the open core of the overdrive, scorched and cracked concrete, and the tracks of a mech that skids. The
// rules (src/armory/items/) set the cues that it follows, such as `burn.leapjets`.
import * as T from 'three'
import {Jet} from '../../mech/jet.js'
import {place, direct} from '../../mech/blueprint.js'
import {TRUNNION} from '../../armory/items/leapjets/model.js'
import {CORE, MOUTH} from '../../armory/items/sidejets/model.js'
import {STACK, AXIS, LOW, HIGH} from '../../armory/items/overdrive/model.js'
import {floorMark, BLAST, SCRAPE, CRUSH} from '../cover/scars.js'
import {JET} from '../gas.js'
import {between, some} from '../particles.js'

const {min,max,sin,cos,hypot,atan2,PI,sqrt,cbrt}=Math
const FIRE=new T.Color(1,.5,.19),CORE_LIGHT=new T.Color(1,.42,.12),DUST=[.21,.2,.19]
const vector=()=>new T.Vector3(),SIDES=[1,-1]
// The nozzles of each item in its own metres: the part that carries one, its middle, where it points, its radius, the
// length of its flame, how much wider than high it is, and how hard it burns now.
const NOZZLES={
  leapjets:SIDES.map(s=>({part:s>0?'bellA':'bellB',at:[s*TRUNNION[0],TRUNNION[1]-1.3,TRUNNION[2]],dir:[0,-1,0],r:.5,long:8.5,push:cue=>cue('burn')})),
  sidejets:SIDES.flatMap(s=>SIDES.map(v=>({part:'block',at:[s*(MOUTH.out-.15),CORE[1]+v*MOUTH.apart,CORE[2]],dir:[s,0,0],r:.21,long:7,wide:2.4,push:cue=>cue(s>0?'leftBurn':'rightBurn')}))),
  // One stack after the other, faster than anything should run.
  overdrive:STACK.map(([x,y,z],i)=>({part:'body',at:[x,y-.05,z],dir:[0,1,0],r:.15,long:3.6,push:(cue,t)=>cue('wild')*(.42+.5*max(0,sin(t*41+i*PI))**3)}))
}
const LIGHT={leapjets:{tone:FIRE,power:26,reach:17,out:1.6,bright:2.2},sidejets:{tone:FIRE,power:20,reach:13,out:1.2,bright:2},overdrive:{tone:CORE_LIGHT,power:15,reach:11,out:0,bright:2}}
const SKID=5           // m/s sideways from which the soles scrape

export const jets=({root,fx,eye,software})=>{
  const group=new T.Group(),full=software?.7:1,basis=new T.Matrix4(),x=vector(),y=vector(),z=vector(),p=vector(),mean=vector()
  let rigs=[]
  root.add(group)
  const clear=()=>{
    for(const r of rigs){r.lamp.over=true;for(const {jet:{group:g}} of r.nozzles){g.removeFromParent();g.geometry.dispose();g.material.dispose()}}
    rigs=[]
  }
  const rigOf=(who,id)=>rigs.find(r=>r.f.id===who&&r.id===id)
  // The size of what a mech does to the floor.
  const weight=f=>min(2,max(.5,cbrt(f.mech.chassis.mass)*sqrt(f.mech.height/13.5)))
  // Fire that hits the floor and runs out over it in tongues, with no smoke in it.
  function splash(x,z,size,n,delay=0){
    for(let i=some(n*full);i>0;i--){
      const a=Math.random()*2*PI,s=sin(a),c=cos(a),long=between(.5,1.25)*size,out=between(.2,1.1)*size
      fx.gas.add(JET,x+s*out,.3,z+c*out,s*7*long,.2,c*7*long,{size:4*long,life:between(.16,.34)*sqrt(long),way:[s,.05,c],burn:between(.7,1.6),glare:5,opacity:.1,color:DUST,drag:3,delay:delay+Math.random()*.07})
    }
  }
  const events={
    leap({who,at:[x,,z]},r){
      const w=weight(r.f)
      splash(x,z,w,12);splash(x,z,.75*w,8,.1)
      fx.skirt(x,z,5+3*w,1.2*w,11+4*w,.7+.4*w,{opacity:.3,life:.9});fx.spray(x,.3,z,0,.4,0,16*full,15,.03,{wide:1.3})
      fx.burst('sheen',{x,y:0,z},{size:4*w});fx.light(x,1.4,z,FIRE,620*w,.22)
      floorMark(BLAST,x,z,2.6*w,{power:.18,soot:.85});floorMark(CRUSH,x,z,1.3*w,{power:.35})
      eye.event({type:'thud',who,at:[x,0,z],load:.45})
    },
    touchdown({who,at:[x,,z],power=1},r){
      const w=weight(r.f)*min(1.35,sqrt(power))
      floorMark(CRUSH,x,z,1.8+2.6*w,{power:min(1,.45+.4*power)});floorMark(CRUSH,x,z,1.4*w,{power:min(1,.6+.3*power)})
      fx.skirt(x,z,8+5*w,1.6*w,15+8*w,.8+.5*w,{opacity:.4,life:1.1})
      fx.shards(1,x,.2,z,0,1,0,(8+12*w)*full,7+4*w,.24+.12*w);fx.spray(x,.2,z,0,.3,0,22*w*full,17,.032,{wide:1.4})
      eye.event({type:'thud',who,at:[x,0,z],load:min(1.3,.8*power)})
    },
    kick({who,way,brake},r){
      const {drive}=r.f,nozzle=r.nozzles.find(n=>n.dir[0]*way<0)
      drive.locate(nozzle.joint,nozzle.spot,p);drive.heading(nozzle.joint,nozzle.way,y)
      const s=brake?.5:1
      fx.light(p.x+y.x*1.5,p.y,p.z+y.z*1.5,FIRE,520*s,.1);fx.spray(p.x,p.y,p.z,y.x*1.6,y.y*1.6,y.z*1.6,12*s*full,24,.022,{wide:.4,life:.5})
      if(!brake){
        r.skid={left:.75,from:{}}
        eye.event({type:'thud',who,at:[drive.pos.x,0,drive.pos.z],load:.22})
      }
    },
    overdrive({on},r){
      for(const n of r.nozzles){
        r.f.drive.locate(n.joint,n.spot,p);r.f.drive.heading(n.joint,n.way,y)
        fx.gas.add(JET,p.x,p.y,p.z,y.x*3,y.y*3,y.z*3,{size:on?3.2:1.8,life:on?.45:.7,way:y.toArray(),burn:on?1.7:.9,glare:on?7:2,opacity:on?.1:.3,color:DUST,drag:2.5})
        fx.spray(p.x,p.y,p.z,y.x,y.y,y.z,(on?14:5)*full,on?13:6,.022,{wide:.5})
      }
      fx.light(p.x,p.y+.5,p.z,FIRE,on?240:60,.16)
    }
  }
  // Soles that slide leave sparks, a little dust and bare tracks.
  function skid(r,dt){
    const {skid:k,f:{drive}}=r
    k.left-=dt
    const speed=hypot(drive.vel.x,drive.vel.z)
    for(const leg of drive.legs){
      const {x,y,z}=leg.sole,on=k.left>0&&drive.altitude<.2&&y<.12&&speed>SKID,from=k.from[leg.id]
      if(!on){k.from[leg.id]=null;continue}
      if(!from){k.from[leg.id]={x,z};continue}
      const a=x-from.x,b=z-from.z,far=hypot(a,b)
      if(far<.9)continue
      // The foot took a step: that leaves no track.
      if(far<4)floorMark(SCRAPE,(x+from.x)/2,(z+from.z)/2,.5,{turn:atan2(b,a),long:far*1.35,power:1})
      fx.spray(x,.08,z,-a/far,.35,-b/far,5*full,11,.022,{wide:.6,life:.6});fx.skirt(x,z,1,.4,2.5,.55,{opacity:.24,life:.7})
      k.from[leg.id]={x,z}
    }
    if(k.left<=0)r.skid=null
  }
  return {
    reset(match,cast){
      clear()
      for(const {fighter:f,view} of cast)for(const {id} of f.mech.items||[]){
        if(!NOZZLES[id])continue
        const nozzles=NOZZLES[id].map((n,i)=>{
          const {frame,joint}=f.mech.parts[id+':'+n.part]??f.mech.parts[id],k=frame.getMaxScaleOnAxis(),jet=new Jet(n.r*k,n.long*k,i*.37+f.id)
          jet.group.visible=false;jet.group.scale.set(1,1,n.wide||1);group.add(jet.group)
          return {...n,joint,spot:place(frame,n.at),way:direct(frame,n.dir),side:direct(frame,[0,0,1]),jet}
        })
        const lamp=fx.lamp(LIGHT[id].tone),{frame,joint}=f.mech.parts[id]
        rigs.push({id,f,view,nozzles,lamp,core:id==='overdrive'&&{joint,spot:place(frame,[AXIS[0],(LOW+HIGH)/2,AXIS[2]-.9])},skid:null})
      }
    },
    event(e){
      const act=events[e.type],r=act&&rigs.find(r=>r.f.id===e.who&&(e.type==='overdrive'?r.id==='overdrive':e.type==='kick'?r.id==='sidejets':r.id==='leapjets'))
      if(r&&r.view.root.visible)act(e,r)
    },
    update(world){
      for(const r of rigs){
        const {f,id,lamp,nozzles}=r,{drive}=f,here=f.alive&&r.view.root.visible&&!f.system(id)?.lost,cue=name=>here?drive.cues[name+'.'+id]||0:0,light=LIGHT[id]
        let power=0;mean.set(0,0,0)
        for(const n of nozzles){
          const push=n.push(cue,drive.time),{group:g}=n.jet
          if(!(g.visible=push>.02))continue
          drive.locate(n.joint,n.spot,g.position);drive.heading(n.joint,n.way,y);drive.heading(n.joint,n.side,z)
          g.quaternion.setFromRotationMatrix(basis.makeBasis(x.crossVectors(y,z),y,z))
          n.jet.burn(push,drive.time+n.at[0]);n.jet.uniforms.heat.value*=light.bright
          power+=push;mean.addScaledVector(g.position,push).addScaledVector(y,push*light.out)
        }
        if(r.core){
          const w=cue('open')
          drive.locate(r.core.joint,r.core.spot,p);lamp.power=light.power*w*(.9+.1*sin(drive.time*67))
        }else if(power){p.copy(mean).divideScalar(power);lamp.power=light.power*min(1,power)}else lamp.power=0
        lamp.x=p.x;lamp.y=p.y;lamp.z=p.z;lamp.reach=light.reach
        if(r.skid)skid(r,world)
      }
    }
  }
}
