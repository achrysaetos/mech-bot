// How a mech behaves in its berth: powered down, waking up, standing by, and walking out. The motion is
// a layer of the animation system (src/mech/ANIMATION.md) on top of the walk. The poses are in poses.js.
import {DataTexture, FloatType, MathUtils, RGBAFormat} from 'three'
import {Drive, TIMESTEP, wrap} from '../mech/drive.js'
import {hull} from '../mech/hull.js'
import {Spring} from '../mech/spring.js'
import {DOOR, beside} from './plan.js'
import {SHOW, cast, progress} from './poses.js'

const {clamp,damp,smoothstep}=MathUtils,{abs,min,max,sign,hypot,atan2,sin,cos,PI,exp}=Math
// How often a joint swings in a second as it takes up its place, and how soon it rests.
const FEEL={base:[1.15,.5],chest:[1.25,.46],neck:[1.7,.5],shoulder:[1.35,.46],elbow:[1.7,.44],wrist:[2.3,.42],pauldron:[2.4,.35],gear:[1.6,.4]}
const NOTICE=8,PATIENCE=2       // metres and seconds before a dead mech feels that it is not alone
const one=x=>clamp(x,0,1),kind=n=>n.split('.')[0]
function seeded(n){return ()=>{n=n+0x6d2b79f5|0;let t=Math.imul(n^n>>>15,1|n);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/2**32}}

// The lamps of a mech, part by part: how dim they are, and 1 where only the lamps on the left side burn.
function lamps(view){
  const {materials:[m],names}=view,{onBeforeCompile,customProgramCacheKey}=m
  const data=new Float32Array(names.length*4),dims=new DataTexture(data,names.length,1,RGBAFormat,FloatType);dims.needsUpdate=true
  m.onBeforeCompile=(s,r)=>{
    onBeforeCompile.call(m,s,r)
    s.uniforms.dims={value:dims}
    s.vertexShader='uniform highp sampler2D dims;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vec2 lamp=texelFetch(dims,ivec2(int(skinIndex.x),0),0).xy;
      partGlow*=(1.-lamp.x)*mix(1.,step(.12,position.x),lamp.y);`)
  }
  m.customProgramCacheKey=()=>'berth '+customProgramCacheKey.call(m);m.needsUpdate=true
  return (part,level,side=0)=>{
    const i=names.indexOf(part)*4,dim=Math.round((1-level)*64)/64
    if(data[i]===dim&&data[i+1]===side)return
    data[i]=dim;data[i+1]=side;dims.needsUpdate=true
  }
}

export function life(view,berth){
  const {mech}=view,who=cast(mech),rand=seeded(berth.n*7919),between=(a,b)=>a+(b-a)*rand(),mass=mech.chassis.mass
  const names=Object.keys(who.limp),events=[],lamp=lamps(view)
  // The bodies of what was put on later. Their lamps burn as the chest does.
  let others=new Map()
  const lit=view.names.map(part=>({part,joint:mech.parts[part].joint,after:between(0,.5),beat:rand()*99|0}))
  // Where the person who chose this mech looks from, and the door it walks to.
  const you=beside(berth,-5.5,6,25),door=[DOOR.at[0],8,DOOR.at[1]],face=sign(wrap(PI-berth.yaw))
  let power=false,clock=99,haste=1,spare=0,out=null,person=null,near=0,stare=0,still=0
  let limp={},goal={},turns={},low,sway,gaze,look,run=null,rested=0,next={},side=1,glance=null,arm={L:[0,0,0,0],R:[0,0,0,0]},spin=0,steps=0,numb=1,pushes=[],prop={},shown=null,facing=1,open={}

  const say=(type,detail)=>events.push({type,...detail})
  const servo=(joint,speed=1)=>say('servo',{joint,speed})
  const clank=(joint,drive,level=1)=>say('clank',{at:drive.locate(joint,mech.joints[joint].at),level})
  const tilt=n=>turns[n].map(s=>s.at)
  // A shove that takes a moment, so that nothing changes its speed at once.
  const push=(spring,v,over=.07)=>spring&&pushes.push({spring,v,over,left:over})

  function layer(drive){
    const {tempo,size}=drive
    const spring=n=>{const [hz,rest]=FEEL[n]||FEEL.gear;return new Spring({hz:hz/tempo,damp:rest})}
    turns=Object.fromEntries(names.map(n=>[n,[0,1,2].map(()=>spring(kind(n)))]));low=[0,1,2].map(()=>spring('base'))
    sway={yaw:new Spring({hz:.55/tempo,damp:.7}),lean:new Spring({hz:.6/tempo,damp:.6}),over:new Spring({hz:.36/tempo,damp:.72})}
    gaze={yaw:new Spring({hz:.8*who.scan[2],damp:.72}),pitch:new Spring({hz:.7*who.scan[2],damp:.7})}
    const rigged=(joint,s)=>drive.rig.groups['arm'+s].includes(joint)&&!/^(shoulder|pauldron)/.test(joint)
    const all=['hips','torso','head','armL','armR','gear']

    const add=(n,x,y=0,z=0)=>{const g=goal[n];if(g){g[0]+=x;g[1]+=y;g[2]+=z}}

    // ---- the parts of the motion ----
    // Weight that no joint holds up any more. An arm without power hangs down, however the chest leans.
    function weight(dt){
      const when=who.when(power)
      for(const n of names){
        const [a,b,rows=[[1,0,1]]]=when(n),l=limp[n],was=l.at
        l.at=l.from+(l.to-l.from)*progress(rows,(clock-a)/(b-a))
        // Hydraulics that work at their limit tremble.
        l.strain=damp(l.strain,power?one(abs(l.at-was)/dt*1.6)*one(l.at):0,8,dt)
        who.limp[n].forEach((v,i)=>goal[n][i]=v*l.at)
      }
      const [x,,z]=['base','chest'].map(tilt).reduce((a,b)=>a.map((v,i)=>v+b[i]))
      for(const s of ['L','R'])if(goal['shoulder.'+s]){const l=limp['shoulder.'+s].at;goal['shoulder.'+s][0]-=x*l;goal['shoulder.'+s][2]-=z*l}
      // To get up it leans into the push, with its shoulders drawn in.
      const hard=limp.base.strain;add('chest',.13*hard);add('shoulder.L',-.06*hard,0,.05*hard);add('shoulder.R',-.06*hard,0,-.05*hard)
      low.forEach((s,i)=>s.goal=who.low[i]*limp.base.at)
    }
    // Standing by: the weight goes from foot to foot, the arms are set again, the head looks round.
    function idle(dt,awake){
      if(!awake){sway.over.step(rested=0,dt);return}
      const due=(what,a,b)=>(next[what]-=dt)<0&&(next[what]=between(a,b)*tempo,true)
      if(due('shift',5,13)){
        side=rand()<.8?-side:side;rested=side*between(.45,1)
        // First a little to the wrong side, and down into the knees.
        push(low[0],-side*.22*size,.3);push(low[1],-.22*size,.35);if(abs(rested)>.7)servo('base',.4)
      }
      for(const s of ['L','R'])if(due('arm'+s,2.5,8))arm[s].splice(0,2,between(-.05,.035),between(-.045,.045))
      if(due('glance',.45*who.scan[0],1.7*who.scan[0]))glance=rand()<.42?null:[between(-1,1)*who.scan[1],between(-.16,.12)]
      if(!run&&who.habits.length&&due('habit',12,26))run={clip:who.habits[rand()*who.habits.length|0].start({tempo:tempo*between(.9,1.2),size}),w:between(.6,1)}
      const w=sway.over.step(rested,dt)*awake
      low[0].goal+=.46*size*w;low[1].goal+=.05*size*abs(w)
      add('chest',0,-.04*w,-.085*w);add('neck',0,0,.03*w);sway.lean.goal=.08*w
      for(const [s,k] of [['L',1],['R',-1]]){const a=arm[s],[x,y]=[2,3].map(i=>a[i]=damp(a[i],a[i-2],1.9/tempo,dt));add('shoulder.'+s,x*awake,k*.5*y*awake,-.03*w);add('elbow.'+s,(y-.5*x)*awake);add('wrist.'+s,-.6*x*awake,k*y*awake)}
    }
    // It turns the place to you that you are fitting out, and holds it there.
    function show(dt,awake){
      for(const slot of Object.keys(SHOW)){
        const k=open[slot]=damp(open[slot]??0,shown===slot?awake:0,3.4/tempo,dt)
        if(k<.001)continue
        const flip=facing<0&&(slot==='back'||slot==='hip'),s=flip?-1:1,over={L:'R',R:'L'}
        for(const [n,[x,y,z]] of Object.entries(SHOW[slot]))add(flip?n.replace(/(?<=\.)[LR]$/,c=>over[c]):n,x*k,y*k*s,z*k*s)
      }
    }
    // Where the head turns. It holds still until the thing it looks at has moved away far enough.
    function eyes(dt,awake){
      const head=drive.locate('neck',mech.joints.neck.at),ahead=out!==null
      const to=ahead?door:person||you,most=who.look
      const dx=to[0]-head.x,dz=to[2]-head.z,yaw=wrap(atan2(dx,dz)-drive.yaw),pitch=atan2(head.y-to[1],hypot(dx,dz))
      const want=!awake?[yaw*.45,0]:person||ahead||!glance||clock<who.found?[yaw,pitch]:[glance[0],glance[1]]
      want[0]=clamp(want[0],-most[0],most[0]);want[1]=clamp(want[1],-most[1],most[1])
      const off=hypot(want[0]-look[0],want[1]-look[1])
      if(off>(person?.07:.02))look.moving=true
      if(off<.012)look.moving=false
      if(look.moving){look[0]=want[0];look[1]=want[1]}
      const turn=gaze.yaw.step(look[0],dt),nod=gaze.pitch.step(look[1],dt),held=limp.neck.at,up=one(1-held)
      sway.yaw.goal=look[0]*(ahead?.3:.22)*awake
      const [bx,by]=['base','chest'].map(tilt).reduce((a,b)=>a.map((v,i)=>v+b[i]))
      // The neck makes up for what the chest does below it.
      return [(nod-.85*bx)*up,(turn-by-sway.yaw.at*.9)*up+turn*stare*(1-up),0]
    }
    // Somebody has stood here for a while. No power, and yet.
    function notice(dt){
      const d=person?hypot(person[0]-berth.at[0],person[2]-berth.at[1]):99,calm=person&&near.at&&hypot(person[0]-near.at[0],person[2]-near.at[2])<.6*dt
      near.time=!power&&d<NOTICE+(stare>.1?1.5:0)&&(calm||near.time>PATIENCE)?near.time+dt:max(0,min(near.time,PATIENCE)-3*dt)
      near.at=person
      const on=!power&&near.time>PATIENCE
      if(on&&!near.on)servo('neck',.25)
      if(!on&&near.on&&!power)servo('neck',.15)
      near.on=on;stare=near.lift.step(on?1:0,dt)
      // It comes up in two small jerks, and sinks back in one.
      return on?.55+.45*smoothstep(near.time-PATIENCE,1.1,1.5):0
    }
    // A gun that hangs down to the floor lies on it: the joint that carries it gives way.
    function floor(){
      for(const s of ['L','R']){
        const arm=prop[s];let under=0,rise=0
        if(numb>.02)for(const {points} of arm.parts){
          const {p,q:{x,y,z,w}}=drive.joints[arm.joint],a=2*(x*y+w*z),b=1-2*(x*x+z*z),c=2*(y*z-w*x)
          for(let i=0;i<points.length;i+=3){
            const u=points[i],v=points[i+1],n=points[i+2],h=p.y+a*u+b*v+c*n
            if(h>=under)continue
            // How much this point rises when the joint turns.
            under=h;rise=(1-2*(y*y+z*z))*(2*(x*z-w*y)*u+2*(y*z+w*x)*v+(1-2*(x*x+y*y))*n)-2*(x*z-w*y)*((1-2*(y*y+z*z))*u+2*(x*y-w*z)*v+2*(x*z+w*y)*n)
          }
        }
        if(under<-.005&&!arm.down&&!power)clank(arm.joint,drive,.6)
        arm.down=under<0||arm.down&&abs(arm.at)>.004
        arm.at=under<0&&abs(rise)>1?clamp(arm.at-under/rise,-.4,.4):arm.at*.94
      }
    }
    // Small sounds and movements of cold steel.
    function settle(dt){
      if(power||(next.tick-=dt)>0)return
      next.tick=between(4,14);still=0
      const n=['base','chest','neck','shoulder.L','shoulder.R','elbow.R'][rand()*6|0]
      if(n==='base')push(low[1],-.3*size);else push(turns[n]?.[rand()<.6?0:2],between(-.24,.24))
      clank(n,drive,.15)
    }
    // Out of the berth: the weight over one foot, the other over the shoe, then real steps to the door.
    function march(dt){
      out+=dt
      const lean=smoothstep(out,.05,who.gather)*(1-smoothstep(out,who.gather+.4,who.gather+1.3))
      low[0].goal+=.42*size*lean;low[1].goal-=.1*size*lean;low[2].goal+=.16*size*lean;sway.lean.goal=.05*lean
      add('base',.05*lean);add('chest',.06*lean,0,-.05*lean)
      const a=drive.walker.active
      if(a&&!a.over){a.over=true;if(++steps<3)a.lift=(steps<2?1.15:.95)*size}
    }

    return {
      reset(){
        power=false;clock=99;haste=1;out=null;run=null;numb=1;pushes=[];stare=0;still=0;spin=0;steps=0;rested=0;glance=null;near={time:0,on:false,at:null,lift:new Spring({hz:.9,damp:.62})};look=Object.assign([0,0],{moving:false})
        for(const n of names){limp[n]={at:1,from:1,to:1,strain:0};goal[n]=[0,0,0]}
        for(const s of ['L','R']){
          // The longest thing on an arm is its gun, or a shield.
          const long=({points})=>points.reduce((far,_,i)=>i%3?far:max(far,hypot(points[i],points[i+1],points[i+2])),0),parts=Object.values(hull(mech)).filter(({joint})=>rigged(joint,s))
          const {joint}=parts.reduce((a,b)=>long(b)>long(a)?b:a);prop[s]={at:0,down:true,joint,parts:parts.filter(p=>p.joint===joint)}
        }
        for(const what of ['shift','armL','armR','glance','habit','tick'])next[what]=between(2,7)
        // Two passes, because the arms hang from a chest that has to lean first.
        for(let i=0;i<2;i++){weight(TIMESTEP);for(const n of names)turns[n].forEach((s,k)=>s.reset(goal[n][k]))}
        for(const s of low)s.reset(s.goal)
        for(const s of [...Object.values(sway),...Object.values(gaze)])s.reset(0)
      },
      step(dt){
        const was=clock
        clock+=dt*haste
        const awake=power?smoothstep(clock,who.up*.72,who.up+.6):0
        sway.lean.goal=0
        weight(dt)
        numb=damp(numb,power?1-smoothstep(clock,who.up*.4,who.up):smoothstep(limp.chest.at,0,1),5,dt)
        const lift=notice(dt)
        still=power||stare>.003?0:still+dt
        idle(dt,out===null?awake:0);show(dt,out===null?awake:0)
        if(out!==null)march(dt)
        settle(dt)
        const [x,y]=eyes(dt,awake);add('neck',x-.17*lift*(1-awake),y)
        for(const e of who.cues)if(power===e.on&&was<e.t&&clock>=e.t)e.clank?clank(e.joint,drive,e.level):servo(e.joint,e.speed)
        if(power&&!run&&was<who.up+.15&&clock>=who.up+.15&&who.tests&&out===null)run={clip:who.tests.start({tempo,size}),w:1}
        if(run){
          for(const m of run.clip.step(dt*haste))if(m.startsWith('clank:'))clank(m.slice(6),drive,.6);else servo(m,.5)
          if(!power||out!==null)run.over=(run.over||0)+dt
          if(run.clip.done||run.over>.5)run=null
        }
        for(const p of pushes){const part=min(dt,p.left);p.spring.kick(p.v*part/p.over);p.left-=part}
        pushes=pushes.filter(p=>p.left>0)
        for(const n of names)turns[n].forEach((s,i)=>s.step(goal[n][i],dt))
        for(const s of low)s.step(s.goal,dt)
        sway.yaw.step(sway.yaw.goal,dt);sway.lean.step(sway.lean.goal,dt)
        if(who.spins){
          // Barrels run up once as a test, and tick round by themselves now and then.
          const rate=power&&clock>who.up+.4&&clock<who.up+1.5?.5:0
          spin=damp(spin,rate,rate?3:1.1,dt);for(const [id,k] of [['rotary',-.86],['rotaryL',1]])if(mech.weapons[id])drive.cues['spun.'+id]=(drive.cues['spun.'+id]??0)+k*spin*dt
        }
      },
      pose(rig){
        rig.take(all,numb)
        rig.move('base',...low.map(s=>s.at))
        const shake=(n,hz,size)=>limp[n].strain*size*rig.noise(n.length*3+hz,hz)
        rig.move('base',shake('base',5,.01),shake('base',6,.014),0)
        for(const n of names){const [x,y,z]=tilt(n);rig.turn(n,x+shake(n,5.5,.006),y,z+shake(n,4.6,.005))}
        rig.turn('waist',0,sway.yaw.at*.25,sway.lean.at);rig.turn('chest',0,sway.yaw.at*.75,0)
        if(run)run.clip.pose(rig,run.w*(1-smoothstep(run.over||0,0,.5)))
        for(const s of ['L','R'])if(prop[s].at)rig.turn(prop[s].joint,-prop[s].at)
        const sag=clamp(limp.base.at,0,1)
        // The ankles stay where the walk has put them while the hips hang low. The dead knees fall outward.
        if(sag>.001&&out===null)for(const {id,s,a,sole,footYaw,bend:b} of drive.legs){
          const t=who.knees[s>0?0:1]*s,x=sole.x-drive.pos.x,z=sole.z-drive.pos.z,c=cos(drive.yaw),d=sin(drive.yaw)
          rig.foot(id,{at:[x*c-z*d,a.y,x*d+z*c],turn:[0,wrap(footYaw-drive.yaw),0],knee:[b.x*cos(t)+b.z*sin(t),b.y,b.z*cos(t)-b.x*sin(t)]},sag)
        }
      },
      solved:floor
    }
  }

  // ---- lights ----
  // They stutter on from the chest outward, the eyes last. Without power they die in the same order.
  function shine(){
    const step=clock*13|0
    for(const {part,joint,after,beat} of lit){
      const eye=joint==='neck',on=eye?who.eyes:.12+after*who.up*.5+(joint==='chest'?0:.35)
      let k
      if(power){
        const t=clock-on,wild=((beat+step*37)*2654435761>>>0)%97/97
        k=clock<.09&&!eye?.45:t<0?0:t<.6?(wild>.5?.35+.65*wild:0):one(.55+(t-.6)*1.2)
      }else{
        const t=clock-(eye?.5:after*.9)
        k=t<0?1:t<.35?((beat+step)%3?.5:.12):exp(-(t-.35)*(eye?1.6:4))
        if(k<.02)k=0
        if(eye&&stare>.05){lamp(part,clamp(stare,0,1)*(.34+.1*sin(clock*1.9)*sin(clock*.7)),1);continue}
      }
      lamp(part,k)
      if(joint==='chest')for(const [v,set] of others)for(const n of v.names)set(n,k)
    }
  }

  who.up=max(...Object.values(who.rise).map(([,b])=>b));who.found=who.up+2;who.eyes=who.rise.neck[0]-.1
  const gun='shoulder.R',{base,chest,neck}=who.rise
  who.cues=[
    {on:true,t:base[0]+.02,joint:'base',speed:1},{on:true,t:base[0]+(base[1]-base[0])*.52,joint:'base',speed:.9},{on:true,t:base[1]+.05,joint:'waist',clank:true,level:.8},
    {on:true,t:chest[0],joint:'chest',speed:.7},{on:true,t:(who.rise[gun]||chest)[0],joint:gun,speed:.6},{on:true,t:neck[0],joint:'neck',speed:.5},{on:true,t:neck[1]-.1,joint:'neck',clank:true,level:.35},
    {on:false,t:who.fall.base[0],joint:'base',speed:.8},{on:false,t:who.fall.neck[1]-.02,joint:'neck',clank:true,level:.35},{on:false,t:who.fall[gun][1],joint:gun,clank:true,level:.4},{on:false,t:who.fall.base[1]-.02,joint:'waist',clank:true,level:1}
  ].filter(e=>e.joint in mech.joints)

  // The walk may have habits of its own for the open field. In the berth this layer has them.
  const drive=new Drive({...mech,manner:{...mech.manner,habits:[]}},{layers:[layer]});drive.limit=1e9
  function home(){drive.reset({at:berth.at,yaw:berth.yaw});for(const {part} of lit)lamp(part,0)}
  home()
  // What it does with its legs on the way out.
  function legs(){
    if(out===null||limp.base.at>.1||out<who.gather)return {}
    const s=sin(berth.yaw),ahead=(drive.pos.x-berth.at[0])*s+(drive.pos.z-berth.at[1])*cos(berth.yaw),{chassis:c}=mech
    const left=wrap(PI-drive.yaw),wide=drive.vel.length()/6/c.turn
    return {forward:1,steer:ahead>who.wide-3?clamp(left*2,-1,1)*min(1,wide):0}
  }
  return {drive,home,
    wake(on){
      if(on===power)return
      power=on;clock=0;haste=1
      for(const n of names){limp[n].from=limp[n].at;limp[n].to=on?0:1}
      say('power',{on})
      // The current hits every joint at once. Without it everything lets go.
      if(!on)return
      push(low[1],1.5*drive.size,.05);push(low[2],-.5*drive.size,.05);push(turns.chest[0],-.9);push(turns.neck[0],-1.7,.1);push(turns.chest[2],between(-.4,.4))
      for(const n of names)if(!/base|chest|neck/.test(n))push(turns[n][rand()<.7?0:2],between(-1,.3),between(.05,.12))
      glance=[-.3*face,.02];next.glance=who.up+.6;clank('waist',drive,.7)
    },
    // Awake at once, for a mech that has just been fitted out again.
    rouse(){this.wake(true);for(let t=0;t<who.up+.7;t+=.1)this.update(.1)},
    dress(views){others=new Map(views.filter(v=>v!==view).map(v=>[v,others.get(v)??lamps(v)]))},
    // Which slot it shows you, by its name, or none, and on which side of the body that is: 1 left, -1 right.
    show(slot,s=1){shown=slot;facing=s},
    // Tonnes that come down on a joint, or that leave it when they are less than none. The arm gives way under them first,
    // then the back and the knees. It looks at what happened.
    bear(joint,tonnes,s=0){
      const k=clamp(tonnes/(mass*40)*7,-1.4,1.4),[part,side]=joint.split('.'),{size}=drive
      if(/shoulder|elbow|wrist|pauldron/.test(part)){push(turns['shoulder.'+side]?.[0],.9*k,.05);push(turns['elbow.'+side]?.[0],1.5*k,.05)}
      push(turns.chest?.[0],.35*k*(part==='chest'?1.6:1),.08);push(turns.chest?.[2],-.55*k*s,.08);push(low[1],-.95*k*size,.1);push(low[0],.4*k*s*size,.12)
      if(s){glance=[s*.55,.12];next.glance=1.6}
      clank(joint,drive,clamp(.35+abs(k)*.5,0,1))
    },
    watch(point){person=point?point.toArray?.()??point:null},
    launch(){
      if(out!==null)return
      if(!power)this.wake(true)
      out=0;haste=limp.base.at>.1?2.6:1;clank('ankle.L',drive,1);clank('ankle.R',drive,1)
    },
    // Returns what happened, for sound, dust and the camera:
    //   {type:'step',at,mass}  {type:'power',on}  {type:'servo',joint,speed}  {type:'clank',at,level}
    update(dt){
      // A dead mech that has come to rest costs nothing until it ticks again or somebody comes near.
      if(!power&&clock>6&&still>2.5&&next.tick>dt&&!(person&&hypot(person[0]-berth.at[0],person[2]-berth.at[1])<NOTICE+2)){next.tick-=dt;return events.splice(0)}
      for(spare=min(.1,spare+dt);spare>=TIMESTEP;spare-=TIMESTEP){
        drive.step(legs())
        for(const s of drive.landed)say('step',{at:s.at,mass})
      }
      drive.pose();view.apply(drive);shine()
      return events.splice(0)
    }}
}
