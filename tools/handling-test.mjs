import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {Battle} from '../src/combat/battle.js'
import {crane} from '../src/arsenal/index.js'
import {ITEMS} from '../src/armory/index.js'
import {hull} from '../src/mech/hull.js'
import {loadMech, mechIds} from './mechs.mjs'

// What a pilot would see go wrong when a mech handles its guns: a body that jumps, a gun in the floor, a beam
// beside its target.   node tools/handling-test.mjs [words of a test]
const ids=mechIds(),mechs=Object.fromEntries(await Promise.all(ids.map(async id=>[id,await loadMech(id)]))),{longreach,thunderhead,kestrel}=mechs
const up=new Vector3(0,1,0),RATE=120,JOINTS=['base','waist','chest','neck','shoulder.L','elbow.L','shoulder.R','elbow.R']
function film(mech,{input,seconds=6,at=[0,45],foe=thunderhead,before,see}){
  const battle=new Battle({seed:1,toughness:50,arena:{radius:200,solids:[]},fighters:[{mech,team:0,at:[0,0],yaw:0},{mech:foe,team:1,at,yaw:Math.PI}]}),[f,e]=battle.fighters,marks=[]
  before?.(battle)
  for(let i=0;i<seconds*RATE;i++){
    const t=i/RATE
    for(const m of battle.step([{aim:e.centre.toArray(),...input(t)},{}]))if(m.mark==='knee')marks.push({...m,t})
    see?.({t,i,f,e,battle,drive:f.drive})
  }
  return marks
}
// The longest way that a joint goes in one tick, in metres, from half a second on.
const stride=(name,most={far:0})=>{let last=null;return {most,see:({t,drive})=>{const {p}=drive.joints[name];if(last&&t>.5){const far=p.distanceTo(last);if(far>most.far)Object.assign(most,{far,t})}last=p.clone()}}}
const hurt=works=>battle=>battle.fighters[0].wound(works),tips=(mech,side)=>Object.keys(mech.mounts).filter(n=>{for(let j=mech.mounts[n].joint;j;j=mech.joints[j].parent)if(j==='elbow.'+side)return true})
const lose=zone=>battle=>{const [f]=battle.fighters,z=f.zones[zone];Object.assign(z,{hp:0,lost:true});f.touch();f.assess();f.drive.stand.lose(zone)}

const tests={
  'a knee comes down once, hard, and stays on the floor'(){
    let high=0
    const [knee,...more]=film(longreach,{input:t=>({brace:t>.5}),see:({drive})=>{if(drive.stand.set)high=Math.max(high,drive.rig.above('lock'))}})
    assert.equal(more.length,0);assert.ok(knee.speed>4,'it lands at '+knee.speed);assert.ok(high<.01,high+' m over the floor')
  },
  'it finds the floor wherever the target is'(){
    for(const at of [[45,0],[-45,10],[0,-45]]){
      let high=0
      const marks=film(longreach,{at,input:t=>({brace:t>.5}),see:({t,drive})=>{if(t>3)high=Math.max(high,drive.rig.above('lock'))}})
      assert.equal(marks.length,1,'target at '+at);assert.ok(high<.01,high+' m over the floor with a target at '+at)
    }
  },
  'kneeling again before it stands does not drop the body'(){
    for(const gap of [.3,.5,.65,.85]){
      const {most,see}=stride('base')
      film(longreach,{input:t=>({brace:t>.5&&t<3||t>3+gap}),see});assert.ok(most.far<.2,most.far+' m in one tick, after '+gap+' s')
    }
  },
  'it kneels on its bare knee once the lock is gone'(){
    let high=0
    film(longreach,{before:lose('lock'),input:t=>({brace:t>.5}),see:({t,drive})=>{if(t>3)high=Math.max(high,drive.rig.above('knee.R'))}});assert.ok(high<.01,high+' m over the floor')
  },
  'the gun in the hand stays out of the floor'(){
    const low={y:9},see=({t,f})=>{const id=Object.keys(f.weapons).find(id=>f.weapons[id].held),{y}=f.drive.muzzle([f.mech.weapons[id].mount].flat()[0]).at;if(y<low.y)Object.assign(low,{y,t,id:f.mech.id+' '+id})}
    for(const zone of ['lock','legR'])film(longreach,{seconds:8,before:lose(zone),input:t=>({brace:t>.5,special:t>3}),see})
    for(const id of ids)film(mechs[id].refit([],{instead:crane.craneBreach}),{input:t=>({primary:t>1,secondary:t>1}),see})
    assert.ok(low.y>.05,low.id+' is at '+low.y+' m after '+low.t+' s')
  },
  'a beam stays on its target from the first pulse to the last'(){
    for(const id of ids){
      const mech=mechs[id].refit([],{instead:crane.craneCutter}),{id:gun,slot,mount}=mech.weapons[mech.hand.home];let most=0
      film(mech,{at:[0,30],seconds:4,input:t=>({[slot]:t>1&&t<1.5}),see:({f,e})=>{
        if(f.weapons[gun].phase!=='firing')return
        const {at,dir}=f.drive.bore([mount].flat()[0]);most=Math.max(most,dir.angleTo(e.centre.sub(at))*180/Math.PI)
      }})
      assert.ok(most>0&&most<3,id+' is '+most+' degrees off')
    }
  },
  "Kestrel carries its shield upright while it aims, whatever its legs do"(){
    for(const go of [{},{forward:1},{forward:-1},{side:1},{side:-1},{forward:1,boost:true}]){
      let low=1
      film(kestrel,{seconds:4,at:[0,90],input:()=>go,see:({t,drive})=>{if(t>1.2)low=Math.min(low,new Vector3(0,1,0).applyQuaternion(drive.joints.slab.q).y)}})
      assert.ok(low>.45,JSON.stringify(go)+' tips it to '+low)
    }
  },
  'with its guns up it walks with less than half of its sway, and a limp still shows'(){
    const sway=(mech,aims,works={})=>{
      let low=9,high=-9
      film(mech,{seconds:5,at:[0,150],before:hurt(works),input:()=>({forward:1,...!aims&&{aim:null}}),see:({t,drive})=>{if(t>2){const {x}=drive.joints.neck.p;low=Math.min(low,x);high=Math.max(high,x)}}})
      return high-low
    }
    for(const id of ids){
      const free=sway(mechs[id],false),aims=sway(mechs[id],true);assert.ok(aims<.5*free,`${id}: ${aims} m with its guns up, ${free} m with them down`)
      for(const works of [{'knee.L':.8,'hip.L':.8},{'knee.L':.8,'hip.L':.8,'knee.R':.8,'hip.R':.8}]){
        const up=sway(mechs[id],true,works),down=sway(mechs[id],false,works);assert.ok(up>.8*down,`${id} on ${Object.keys(works)}: ${up} m with its guns up, ${down} m with them down`)
      }
    }
  },
  'a short burst of the thrusters hardly tips the body, a long one does'(){
    const tilt=(q,axis)=>{const up=new Vector3(0,1,0).applyQuaternion(q);return Math.atan2(up[axis],up.y)*180/Math.PI}
    // How far a joint goes over from the way it stood, after `ran` seconds on the thrusters and one second off them.
    const tip=(id,long,{joint='chest',axis='z',go={},ran=0}={})=>{
      let most=0,rest=null;const from=ran?ran+2:1
      film(mechs[id],{seconds:from+long+1,at:[0,190],input:t=>t>1&&t<1+ran||t>from&&t<from+long?{forward:1,boost:true,...go}:{forward:ran?1:0},see:({t,drive})=>{if(t<from)return;const now=tilt(drive.joints[joint].q,axis);rest??=now;most=Math.max(most,axis==='x'?Math.abs(now-rest):now-rest)}})
      return most
    }
    for(const id of ids.filter(id=>id!=='stiletto')){
      const short=tip(id,.5),long=tip(id,2.5);assert.ok(short<.7*long&&short<8,`${id} tips ${short} degrees in .5 s and ${long} in 2.5 s`)
      for(const steer of [1,-1]){const over=tip(id,.5,{joint:'base',axis:'x',go:{steer}});assert.ok(over<8,`${id} rolls ${over} degrees in a short burst round a corner`)}
      const cold=tip(id,.4,{joint:'base',ran:1.5}),warm=tip(id,.4,{joint:'base',ran:6});assert.ok(warm<cold+2,`${id} tips ${warm} degrees soon after a long run and ${cold} after a short one`)
    }
  },
  'Stiletto leans into its slide and out of it as one body, with its head level'(){
    for(const [axis,way,go] of [['x',1,{side:1}],['x',-1,{side:-1}],['z',1,{forward:1}]]){
      const lean=(drive,joint)=>{const up=new Vector3(0,1,0).applyQuaternion(drive.joints[joint].q);return way*Math.atan2(up[axis],up.y)*180/Math.PI}
      let into=0,out={base:0}
      film(mechs.stiletto,{seconds:3,at:[0,150],input:t=>t>1&&t<1.5?{...go,boost:true}:{},see:({t,drive})=>{if(t<1)return;const base=lean(drive,'base');into=Math.max(into,base);if(base<out.base)out={base,chest:lean(drive,'chest'),head:lean(drive,'neck')}}})
      const all=JSON.stringify({go,into,out});assert.ok(into>8&&into<25&&out.base<-5&&out.base>-15,all);assert.ok(axis==='z'||out.chest<0&&Math.abs(out.head)<5,all)
    }
  },
  'plates, pods and barrels sit firmly in a walk: a jolt moves them once, and they do not jiggle on'(){
    for(const id of ids){
      const {joints}=mechs[id],parts=Object.keys(joints).filter(n=>/^(pauldron|pod|pods|tube|turret|fin|vane|tubes|mortars)\b/.test(n)&&!(id==='longreach'&&/^vane/.test(n))),turns={}
      film(mechs[id],{seconds:7,at:[0,180],input:()=>({forward:1}),see:({t,drive})=>{if(t<2)return;for(const n of parts){
        const q=drive.joints[joints[n].parent].q.clone().invert().multiply(drive.joints[n].q);(turns[n]??=[]).push([q.x,q.y,q.z].map(v=>Math.sign(q.w)*v*360/Math.PI))
      }}})
      for(const n of parts){
        // How often it swings back by more than a degree, about any axis.
        const back=axis=>{let top=turns[n][0][axis],way=1,times=0;for(const row of turns[n]){const v=row[axis];if((v-top)*way>0)top=v;else if(Math.abs(v-top)>1){way*=-1;top=v;times++}}return times/5}
        const often=Math.max(...[0,1,2].map(back));assert.ok(often<2.6,`${n} of ${id} turns back ${often} times a second`)
      }
    }
  },
  'the guns of Stiletto stay on the target while it slides off and stops'(){
    for(const go of [{side:1},{side:-1},{forward:1},{forward:-1},{forward:.7,side:.7},{forward:-.7,side:.7}]){
      const {stiletto}=mechs,off=[]
      film(stiletto,{seconds:3,at:[0,60],input:t=>t>1&&t<2?{...go,boost:true}:{},see:({t,drive,e})=>{
        if(t>1)for(const gun of ['smgL','smg']){const {at,dir}=drive.bore([stiletto.weapons[gun].mount].flat()[0]);off.push(dir.angleTo(e.centre.sub(at))*180/Math.PI)}
      }})
      const most=Math.max(...off);assert.ok(most<14,JSON.stringify(go)+' takes them '+most+' degrees off')
    }
  },
  'no shot and no reload tears a joint round in one tick'(){
    for(const id of ids){
      const own=mechs[id],{slot:hand}=own.weapons[own.hand.home]
      const shots=[...Object.entries(own.weapons).map(([gun,{slot}])=>[own,gun,slot]),...Object.values(crane).map(gun=>{const mech=own.refit([],{instead:gun});return [mech,mech.hand.home,hand]})]
      for(const [mech,gun,slot] of shots)for(const brace of [false,true]){
        let last=null;const top={by:0}
        film(mech,{seconds:5,input:t=>({brace,[slot]:t>2&&t<2.1}),see:({t,drive})=>{
          const now=JOINTS.map(n=>drive.joints[n].q.clone())
          if(t>1.8)now.forEach((q,i)=>{const by=q.angleTo(last[i])*180/Math.PI;if(by>top.by)Object.assign(top,{by,t,name:JOINTS[i]})})
          last=now
        }})
        assert.ok(top.by<12,`${id}${brace?' in its stance':''}, ${gun}: ${top.name} turns ${top.by} degrees in one tick, at ${top.t} s`)
      }
    }
  },
  'what is cut off half way does not tear a joint round'(){
    // The largest turn in one tick, in the tenth of a second after `cut` has gone off.
    const after=(mech,options,cut)=>{
      let last=null,done=null;const top={by:0}
      film(mech,{...options,see:s=>{
        const now=JOINTS.map(n=>s.drive.joints[n].q.clone())
        if(done!==null&&s.t<done+.1)now.forEach((q,i)=>{const by=q.angleTo(last[i])*180/Math.PI;if(by>top.by)Object.assign(top,{by,name:JOINTS[i]})})
        last=now
        if(done===null&&cut(s))done=s.t
      }})
      assert.ok(done!==null,mech.id+' is not cut off');assert.ok(top.by<12,`${mech.id}: ${top.name} turns ${top.by} degrees in one tick`)
    }
    for(const id of ids)for(const [phase,part] of [['reach',.8],['lock',.5]])after(mechs[id].refit([crane.craneBreach]),{seconds:4,before:b=>b.racks.push(b.rack({at:[-6,2],gun:'craneBreach'})),input:t=>({swap:t>1.5&&t<1.6})},({f})=>{
      if(f.swap?.phase!==phase||1-f.swap.left/f.swap.time<part)return false
      f.stun=.5;return true
    })
    // The gun is shot off while the other hand is busy at it.
    for(const [mech,gun] of [[longreach,'rail'],[thunderhead,'howitzerR'],[kestrel,'pike']])after(mech,{seconds:4,input:t=>({[mech.weapons[gun].slot]:t>1&&t<1.1})},({battle,f,t})=>{
      const w=f.weapons[gun]
      if(t<1.2||w.phase!=='ready'||1-w.clock/w.spec.cooldown<.4)return false
      lose(gun==='howitzerR'?'gunR':gun)(battle);return true
    })
  },
  'a wind-up that a stun breaks off is no reload'(){
    let shots=0,least=1,stunned=null
    film(longreach,{seconds:3,input:t=>({primary:t>1&&stunned===null}),see:({t,f,drive})=>{
      const {rail}=f.weapons
      if(rail.phase==='firing')shots++
      if(stunned===null&&rail.phase==='windup'&&rail.clock<rail.spec.windup*.5){stunned=t;f.stun=.4}
      if(stunned!==null&&t>stunned)least=Math.min(least,drive.cues['reload.rail'])
    }})
    assert.ok(stunned!==null&&!shots);assert.equal(least,1)
  },
  'a worn shoulder lets its arm sink bit by bit, and never into the floor'(){
    for(const id of ids)for(const side of ['L','R']){
      const mech=mechs[id],low=[]
      for(const k of [0,.25,.5,.75,1]){
        film(mech,{seconds:2.5,before:hurt({['shoulder.'+side]:k}),input:()=>({aim:null}),see:({t,drive})=>{if(t>2.4)low[k*4]=Math.min(low[k*4]??99,...tips(mech,side).map(n=>drive.muzzle(n).at.y),drive.joints['wrist.'+side].p.y)}})
      }
      // Half a metre above the floor the mech holds it up.
      const steps=low.slice(1).map((y,i)=>Math.max(low[i],.5)-Math.max(y,.5));const all=low[0]-low[4]
      assert.ok(all>.5&&steps.every(n=>n>-.02&&n<.5*all),`${id} ${side}: ${low}`)
    }
    const parts=kestrel.zones.shield.parts
    for(const go of [{},{forward:1},{side:1},{side:-1},{forward:1,boost:true},{brace:true},{jump:true}])for(const k of [.6,1]){
      let low=9
      film(kestrel,{seconds:4,at:[0,90],before:hurt({'shoulder.L':k}),input:t=>t<3?go:{},see:({t,drive})=>{if(t>.5)low=Math.min(low,...parts.map(p=>drive.rig.above(p)))}})
      assert.ok(low>-.05,`${JSON.stringify(go)} takes the shield of a shoulder worn ${k} to ${low}`)
    }
  },
  'behind a dead shield arm Kestrel is open'(){
    const seen=k=>{
      const n={}
      film(kestrel,{seconds:3,foe:kestrel,before:hurt({'shoulder.L':k}),input:()=>({}),see:({t,i,f,e,battle})=>{
        if(t<2||i%24)return
        for(let x=0;x<=4.4;x+=.4)for(let y=1.5;y<=8;y+=.5){const {zone}=battle.trace(new Vector3(f.drive.pos.x+x,y,f.drive.pos.z+20),new Vector3(0,0,-30),.1,e);n[zone]=(n[zone]??0)+1}
      }})
      return n
    }
    const whole=seen(0),half=seen(.5),dead=seen(1)
    assert.ok(half.shield<.9*whole.shield&&dead.shield<.6*whole.shield,[whole.shield,half.shield,dead.shield].join());assert.ok(dead.armL>1.25*whole.armL,dead.armL+' of '+whole.armL)
  },
  'a bent barrel shows it, its shots leave the drawn muzzle, and the aim does not make up for it'(){
    for(const id of ids)for(const [mech,name] of [...Object.keys(mechs[id].works).filter(n=>n.startsWith('barrel.')).map(n=>[mechs[id],n]),...[crane.craneBreach,crane.craneCutter].map(g=>mechs[id].refit([],{instead:g})).map(m=>[m,'barrel.'+m.hand.home])]){
      const mount=mech.works[name].mounts[0],weapon=mech.works[name].weapons[0],{slot}=mech.weapons[weapon],shots=[]
      film(mech,{seconds:3,before:hurt({[name]:1}),input:t=>({[slot]:t>2.4}),see:({t,f,e,drive})=>{
        if(t<2.2||t>2.4)return
        const {at,dir}=drive.bore(mount),drawn=drive.muzzle(mount),line=e.centre.sub(at),[x,y]=f.strain.bend[mount],by=drawn.dir.angleTo(dir)/Math.hypot(x,y)
        assert.ok(by>5.5&&by<7.6,`${id} ${name}: ${by} times`);assert.ok(at.distanceTo(drawn.at)<1e-6)
        if(!mech.mounts[mount].arc)assert.ok(dir.angleTo(line)<.06,`${id} ${name}: aims ${dir.angleTo(line)} off`)
        const left=new Vector3(0,1,0).cross(dir).normalize(),way=drawn.dir.clone().sub(dir);assert.ok(Math.sign(way.dot(left))===Math.sign(x)&&Math.sign(way.dot(new Vector3().crossVectors(dir,left)))===Math.sign(y),id+' '+name+' the way that it shoots')
      }})
    }
  },
  'a jammed gun is worked free, and is on its target when it is'(){
    for(const id of ids){
      const own=mechs[id],jobs=[own,...Object.values(crane).map(g=>own.refit([],{instead:g}))].flatMap((mech,i)=>Object.values(mech.works).filter(w=>w.kind==='feed'&&mech.weapons[w.weapons[0]].kind!=='missile'&&(!i||w.id==='feed.'+mech.hand.home)).map(w=>[mech,mech.weapons[w.id.slice(5)]]))
      for(const [mech,w] of jobs){
        let most=0,end=null
        film(mech,{seconds:4,input:()=>({}),see:({t,i,f,e,drive})=>{
          const gun=f.weapons[w.id],mount=w.mounts[0],arc=mech.mounts[mount].arc,off=()=>drive.muzzle(mount).dir.angleTo(arc?drive.bore(mount).dir:e.centre.sub(drive.muzzle(mount).at))*180/Math.PI
          if(i===2*RATE)gun.jam={left:1.6,time:1.6}
          if(gun.jam)most=Math.max(most,off())
          else if(t>2.2)end??=off()
        }})
        assert.ok(most>12,`${mech.id} ${w.id} moves ${most} degrees`);assert.ok(end<4,`${mech.id} ${w.id} is ${end} degrees off when it is free`)
      }
    }
  },
  'any gun is worked free in either hand, clear of the floor, and the gun in the other hand stays on the target'(){
    const guns=Object.values(ITEMS).filter(g=>g.slot==='hand').map(g=>g.id)
    for(const id of ids)for(const [slot,side,far] of [['right','R','L'],['left','L','R']])for(const gun of mechs[id].armory.slots[slot]?.fixed?[null]:guns){
      const mech=gun?mechs[id].wear({[slot]:gun}):mechs[id],hand=mech.hands[side],w=mech.weapons[gun?hand?.takes[gun]:hand?.home]
      // A gun that belongs to one class alone does not go on the others, and a shield is no gun.
      if(!w)continue
      const other=mech.weapons[mech.hands[far]?.home]?.mounts[0],[mount]=w.mounts,seen={moves:0,strays:0,low:9,end:null,by:0};let last=null
      film(mech,{seconds:3,input:()=>({}),see:({t,i,f,e,drive})=>{
        const own=f.weapons[w.id],off=n=>drive.muzzle(n).dir.angleTo(mech.mounts[n].arc?drive.bore(n).dir:e.centre.sub(drive.muzzle(n).at))*180/Math.PI,now=JOINTS.map(n=>drive.joints[n].q.clone())
        if(i===RATE)own.jam={left:1.6,time:1.6}
        if(own.jam)seen.moves=Math.max(seen.moves,off(mount));else if(t>1.2)seen.end??=off(mount)
        if(t>.9){
          seen.low=Math.min(seen.low,...w.mounts.map(n=>drive.muzzle(n).at.y));if(other)seen.strays=Math.max(seen.strays,off(other))
          if(last)now.forEach((q,j)=>{seen.by=Math.max(seen.by,q.angleTo(last[j])*180/Math.PI)})
        }
        last=now
      }})
      assert.ok(seen.moves>12&&seen.end<4&&seen.low>1&&seen.strays<10&&seen.by<8,`${id} ${w.id}: ${JSON.stringify(seen)}`)
    }
  },
  'a jam that a swap or a hit cuts short does not tear a joint round'(){
    for(const id of ids)for(const cut of [f=>{f.weapons[f.mech.hand.home].jam=null},f=>{f.stun=.5},(f,b)=>lose(f.mech.hand.home)(b)])for(const at of [.35,.5,.62]){
      let last=null;const top={by:0}
      film(mechs[id],{seconds:3.5,input:()=>({}),see:({t,i,f,battle,drive})=>{
        const gun=f.weapons[f.mech.hand.home]
        if(i===RATE)gun.jam={left:1.6,time:1.6}
        if(i===Math.round((1+at*1.6)*RATE))cut(f,battle)
        const now=JOINTS.map(n=>drive.joints[n].q.clone())
        if(last)now.forEach((q,j)=>{const by=q.angleTo(last[j])*180/Math.PI;if(t>1&&by>top.by)Object.assign(top,{by,t,name:JOINTS[j]})})
        last=now
      }})
      assert.ok(top.by<12,`${id}: ${top.name} turns ${top.by} degrees in one tick, at ${top.t} s`)
    }
  },
  'Longreach stands up from its knee while its free hand still works the slide'(){
    const mech=longreach.wear({left:null})
    for(const wait of [0,.2,.5,.6,1.2,1.8]){
      let last=null;const top={by:0}
      film(mech,{seconds:7,input:t=>({brace:t>1&&t<4+wait}),see:({t,i,f,drive})=>{
        if(i===4*RATE)f.weapons.rail.jam={left:1.6,time:1.6}
        const now=['chest','shoulder.L','elbow.L'].map(n=>drive.joints[n].q.clone()),bend=now.slice(1).map((q,j)=>now[j].clone().invert().multiply(q))
        if(last&&t>1)bend.forEach((q,j)=>{const by=q.angleTo(last[j])*180/Math.PI;if(by>top.by)Object.assign(top,{by,t})})
        last=bend
      }})
      assert.ok(top.by<12,`its left arm turns ${top.by} degrees in one tick, at ${top.t} s`)
    }
  },
  'a worn loader stretches the whole reload'(){
    const shut=k=>{
      const mech=kestrel.refit([],{instead:crane.craneBreach});let shot=null,closed=null,next=null
      film(mech,{seconds:9,before:hurt({'feed.craneBreach':k}),input:t=>({primary:t>1}),see:({t,f,drive})=>{
        const w=f.weapons.craneBreach
        if(shot===null&&w.at!==undefined)shot=t
        if(shot!==null&&closed===null&&t>shot+.6&&drive.cues['open.craneBreach']<.01)closed=t-shot
        if(shot!==null&&closed!==null&&next===null&&w.phase==='ready'&&!w.clock)next=t-shot
        if(next===null&&closed!==null&&w.phase!=='ready')next=t-shot
      }})
      return [closed,next]
    }
    const [a,b]=shut(0),[c,d]=shut(1);assert.ok(d>1.5*b,d+' s after '+b);assert.ok(Math.abs(c/d-a/b)<.05,`it shuts at ${a/b} and ${c/d} of the wait`)
  },
  'a mended mech moves as if nothing had been'(){
    for(const id of ids){
      const works=Object.keys(mechs[id].works).filter(n=>/^(shoulder|elbow|motor|barrel|feed)/.test(n)),poses=[]
      for(const bad of [false,true]){
        film(mechs[id],{seconds:9,before:bad?hurt(Object.fromEntries(works.map(n=>[n,.9]))):undefined,input:()=>({}),see:({i,f,drive})=>{
          if(bad&&i===2*RATE)for(const n of works){f.wound({[n]:0});f.works[n].bent=null}
          if(i===9*RATE-1)poses.push(Object.fromEntries(Object.entries(drive.joints).filter(([n])=>!/hip|knee|ankle|heel|toe/.test(n)).map(([n,j])=>[n,j.q.clone()])))
        }})
      }
      for(const n in poses[0]){const by=poses[0][n].angleTo(poses[1][n]);assert.ok(by<.02,`${id} ${n} stays ${by} off`)}
    }
  },
  'a gun kicks the side that it hangs on'(){
    for(const [mech,gun,pods] of [[mechs.broadside,'rockets',['rockets.L:pods','rockets.R:pods']],[mechs.stiletto,'swarm',['swarm.L:drum','swarm.R:drum']]]){
      const most=[0,0]
      film(mech,{seconds:3,input:t=>({[mech.weapons[gun].slot]:t>1&&t<1.1}),see:({drive})=>pods.forEach((n,i)=>most[i]=Math.max(most[i],Math.hypot(...drive.kickback.links[n]?.run.x??[0])))})
      assert.ok(Math.min(...most)>.3*Math.max(...most),mech.id+' '+most)
    }
  },
  'a salvo does not throw a worn body over'(){
    for(const [mech,slots] of [[mechs.broadside,['primary']],[kestrel,['primary','secondary']]]){
      let most=0
      film(mech,{seconds:5,at:[0,40],foe:mechs.stiletto,before:hurt({'knee.L':1,'knee.R':1,gyro:1}),input:t=>Object.fromEntries(slots.map(s=>[s,t>1])),see:({drive})=>{if(!drive.reactions.act)most=Math.max(most,up.clone().applyQuaternion(drive.joints.base.q).angleTo(up)*180/Math.PI)}})
      assert.ok(most<25,mech.id+' tips '+most+' degrees')
    }
  },
  'a gun on a dead arm stays out of the floor, and the hips do not hop on it'(){
    for(const [mech,works] of [[longreach,['shoulder.R']],[longreach,['shoulder.R','knee.L','knee.R']],[kestrel,['shoulder.R','reactor']]]){
      const {most,see}=stride('base'),arm=Object.values(hull(mech)).filter(p=>/^(elbow|wrist)\.R$/.test(p.joint));let low=9
      film(mech,{seconds:7,at:[0,90],foe:mechs.stiletto,before:hurt(Object.fromEntries(works.map(n=>[n,1]))),input:t=>t<3?{aim:null}:{aim:null,forward:1},see:s=>{see(s);if(s.t>1.5&&s.i%4===0)low=Math.min(low,...arm.map(p=>s.drive.rig.lowest(p)))}})
      assert.ok(low>-.05,`${mech.id} ${works}: ${low} m`);assert.ok(most.far<.2,`${mech.id} ${works}: the hips go ${most.far} m in one tick, at ${most.t} s`)
    }
  },
  'dead arms do not jolt when a stumble begins, and no gun goes into the floor while its mech gets up'(){
    const arms=['shoulder.L','elbow.L','shoulder.R','elbow.R'],dead=hurt(Object.fromEntries([...arms,'knee.L','knee.R','gyro','reactor'].map(n=>[n,1])))
    for(const id of ids)for(const [from,x,z] of [[1,0,-1],[1.6,0,1]])for(const power of [1.3,2]){
      const mech=mechs[id],{joints}=mech,hangs=n=>!!n&&(/^elbow/.test(n)||hangs(joints[n].parent)),top={by:0},far={by:0};let last=null,low=9
      film(mech,{seconds:from+(power<2?.4:4),before:dead,input:()=>({aim:null}),see:({t,i,drive})=>{
        if(i===Math.round(from*RATE))drive.stagger({x,z,power})
        if(t<from)return
        const now=arms.map(n=>drive.joints[joints[n].parent].q.clone().invert().multiply(drive.joints[n].q)),{y}=drive.joints.base.p
        if(last){now.forEach((q,k)=>{const by=q.angleTo(last.now[k])*180/Math.PI;if(by>top.by)Object.assign(top,{by,n:arms[k],t})});if(Math.abs(y-last.y)>far.by)Object.assign(far,{by:Math.abs(y-last.y),t})}
        last={now,y};if(power===2)low=Math.min(low,...drive.rig.steel.filter(o=>hangs(o.part.joint)).map(o=>drive.rig.lowest(o.part)))
      }})
      const what=`${id}, shoved after ${from} s with ${power}: `
      assert.ok(top.by<12,`${what}${top.n} turns ${top.by} degrees in one tick, at ${top.t} s`);assert.ok(low>-.15,`${what}a gun goes to ${low} m`);assert.ok(far.by<.5,`${what}the hips go ${far.by} m in one tick, at ${far.t} s`)
    }
  },
  'a shield stands on the floor on a bad knee too'(){
    const rim=hull(kestrel).skirt
    for(const knee of ['knee.L','knee.R']){
      let high=0
      film(kestrel,{seconds:5,at:[0,60],before:hurt({[knee]:1}),input:()=>({brace:true}),see:({t,drive})=>{if(t>3)high=Math.max(high,drive.rig.lowest(rim))}});assert.ok(high<.15,knee+': '+high+' m over the floor')
    }
  },
  'no joint snaps: a jam in a reload, a dead head, a gun change on worn arms'(){
    const spin=(names,from,top={by:0})=>{let last=null;return {top,see:({t,f,drive})=>{
      if(t<from)return
      const now=names.map(n=>drive.joints[f.mech.joints[n].parent].q.clone().invert().multiply(drive.joints[n].q))
      if(last)now.forEach((q,i)=>{const by=q.angleTo(last[i])*180/Math.PI;if(by>top.by)Object.assign(top,{by,n:names[i],t})});last=now
    }}}
    const arms=['shoulder.L','elbow.L','shoulder.R','elbow.R','chest'],still=(what,{by,n,t},most)=>assert.ok(by<most,`${what}: ${n} turns ${by} degrees in one tick, at ${t} s`)
    for(const part of [.3,.7]){
      const a=spin(arms,1);let hit=false
      film(kestrel,{seconds:7,at:[0,60],input:t=>({[kestrel.weapons.pike.slot]:t>1&&t<2}),see:s=>{const g=s.f.weapons.pike;if(!hit&&s.t>1.5&&g.phase==='ready'&&g.clock>0&&1-g.clock/g.spec.cooldown>part){hit=true;g.jam={left:1.6,time:1.6};g.left=0}a.see(s)}})
      assert.ok(hit);still('a jam at '+part,a.top,12)
    }
    for(const mech of [thunderhead,longreach]){const a=spin(['neck'],1);film(mech,{seconds:9,at:[0,60],before:hurt({optics:1}),input:()=>({}),see:a.see});still(mech.id+' without its head',a.top,6)}
    const a=spin(arms,2)
    film(longreach.refit([crane.craneBreach]),{seconds:6,before:b=>{hurt({'knee.L':1,'knee.R':1,gyro:1,reactor:1})(b);b.racks.push(b.rack({at:[-6,2],gun:'craneBreach'}))},input:t=>({swap:t>2}),see:a.see});still('a gun change',a.top,15)
  },
  'no hand and no hip jumps while it changes guns'(){
    for(const id of ids){
      const most={'wrist.L':.45,'wrist.R':.35,base:.15},all=Object.keys(most).map(name=>[name,stride(name)]);let swapped=false
      film(mechs[id].refit([crane.craneBreach]),{seconds:5,before:b=>b.racks.push(b.rack({at:[mechs[id].hand.mirror?6:-6,2],gun:'craneBreach'})),input:t=>({swap:t>1.5}),see:s=>{swapped||=!!s.f.swap;for(const [,{see}] of all)see(s)}})
      assert.ok(swapped,id+' takes no gun')
      for(const [name,{most:{far,t}}] of all)assert.ok(far<most[name],`${id}: ${name} goes ${far} m in one tick, at ${t} s`)
    }
  }
}
const only=process.argv.slice(2).join(' ');let bad=0
for(const [name,test] of Object.entries(tests)){
  if(!name.includes(only))continue
  try{test();console.log('ok   '+name)}catch(e){bad++;console.log('FAIL '+name+'\n     '+(e.message||e).split('\n').slice(0,6).join('\n     ')+(e.code?'':'\n'+e.stack))}
}
process.exit(bad?1:0)
