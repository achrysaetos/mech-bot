// What you see of guns that change hands: the rack on its cables, the loader arm that hands the gun
// over, the old gun that falls and is picked up again, sparks, steam and the blast behind a tube.
// The rules are in src/combat/hands.js and racks.js.
import * as T from 'three'
import {MechView} from '../mech/view.js'
import {gunView} from '../arsenal/view.js'
import {gunOf, inRight, plain, seatOf} from '../arsenal/carry.js'
import {LOADER, SADDLES, stand, top, TRAVEL} from '../arsenal/stand.js'
import {BOWL, ROPE, tackle} from '../arsenal/tackle.js'
import {berth, CRADLE, RACK} from '../combat/racks.js'
import {Piece, anatomy} from './wreck.js'
import {cases} from './cases.js'
import {height, SLING, WAIT} from './place/moving.js'
import {JET, PUFF} from './gas.js'

const {min,max,hypot,atan2,acos,sin,cos,random,PI}=Math,{clamp,smoothstep}=T.MathUtils
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),Q=()=>new T.Quaternion(),UP=V(0,1,0),SIDE=V(1,0,0)
const between=(a,b)=>a+random()*(b-a),DOWN=Q().setFromAxisAngle(V(0,0,1),-PI/2)
const SKY=62,HOOK=9.2          // metres: how far the slings go up, and the block above the skid
const PICK=1.3                 // seconds of the loading time in which the arm goes to the gun on the floor
const NEAR=30                  // metres from which a mech counts as on its way to a rack
const LUGS=[[-1.3,.78,-2.12],[1.3,.78,-2.12],[-1.3,.78,2.12],[1.3,.78,2.12]]
const AMBER=new T.Color(1,.55,.12),SPARK=new T.Color(1,.78,.45),FIRE=new T.Color(1,.5,.2),POWDER=[.46,.45,.44]

// The coupling frame of a hand in the world, in the pose of this moment.
export function plateOf(f,at,q,hand=f.mech.hand){
  const {drive}=f
  drive.locate(hand.joint,hand.at,at)
  return q.setFromAxisAngle(UP,drive.yaw).multiply(drive.joints[hand.joint].q).multiply(seatOf(hand))
}
// The edges of a gun that a plane across its barrel cuts, as pairs of points [x, y, x, y].
function cut({view},z){
  const {attributes:{position:{array:p}},index:{array:tri}}=view.model.geometry,out=[]
  for(let i=0;i<tri.length;i+=3){
    const line=[]
    for(let k=0;k<3;k++){
      const a=tri[i+k]*3,b=tri[i+(k+1)%3]*3,u=(z-p[a+2])/(p[b+2]-p[a+2])
      if(u>=0&&u<=1)line.push(p[a]+(p[b]-p[a])*u,p[a+1]+(p[b+1]-p[a+1])*u)
    }
    if(line.length===4)out.push(line)
  }
  return out
}
const every=(lines,k)=>lines.flatMap(l=>[l[k],l[k+2]])
// Where the grab takes a gun: on its outer side across from the plate, or from above, `over`, when a left hand is to have it
// and that side is turned away from the loader. And how it lies in the rack: `sit` moves the gun in its cradle so that its
// barrel lies over the front saddle, `forks` are the heights at which the two saddles touch its underside.
const shapes=new Map(),LOW=TRAVEL[0]-CRADLE[1],HIGH=TRAVEL[1]-CRADLE[1]
function shapeOf(g){
  const {mech}=g.view
  if(!shapes.has(mech)){
    const side=cut(g,.3),known=side.length>0,f=every(cut(g,SADDLES.F.z),0),near=f.length?f:every(cut(g,SADDLES.B.z),0),x=near.length?(min(...near)+max(...near))/2:g.left?CRADLE[0]:-CRADLE[0]
    const under=Object.values(SADDLES).map(saddle=>{
      let y=Infinity
      for(const z of [-.15,0,.15])for(const [ax,ay,bx,by] of cut(g,saddle.z+z))for(let u=0;u<=1;u+=.125)y=min(y,ay+(by-ay)*u-top(saddle,ax+(bx-ax)*u-x))
      return Number.isFinite(y)?y:LOW
    })
    const lift=max(0,LOW-min(...under))+min(0,HIGH-min(...under)),xs=every(side,0),ys=every(side,1)
    const clasp=g.left?known?[(min(...xs)+max(...xs))/2,max(...ys),.3]:[.75,.6,.3]:g.gun.clasp??(known?[min(...xs),(min(...ys)+max(...ys))/2,.3]:[-1,0,.3])
    shapes.set(mech,{clasp,over:g.left,sit:V(-CRADLE[0]-x,lift,0),forks:under.map(y=>clamp(y+lift,LOW,HIGH)-LOW)})
  }
  return shapes.get(mech)
}

export const armoury=({root,fx,place,pipeline})=>{
  const group=new T.Group();group.name='armoury';root.add(group)
  const steel=new T.MeshStandardMaterial({color:0x2a2b2e,metalness:.7,roughness:.45}),rope=new T.CylinderGeometry(.045,.045,1,6).translate(0,.5,0)
  const brass=cases({group,fx,pipeline})
  const at=V(),to=V(),turn=Q(),spare=V()
  let match=null,cast=[],stands=new Map(),loose=[],shown=new Map(),pool=[]

  const mechs=()=>match.battle.fighters.map(f=>f.mech)
  function take(id){
    const i=pool.findIndex(g=>g.id===id)
    if(i>=0){const [g]=pool.splice(i,1);g.root.visible=true;return g}
    const g=gunView(id,mechs())
    pipeline.adopt(g.view);group.add(g.root)
    return g
  }
  const give=g=>{g.view.restore();g.root.visible=false;g.pose({used:0,open:0,spent:0});pool.push(g)}
  const used=(g,gun)=>g.pose({used:gun?.shots==null?0:g.gun.shots-gun.shots,spent:gun?.shots===0?1:0})
  const put=(g,at,q)=>{g.root.position.copy(at);g.root.quaternion.copy(q)}

  // ---- the rack ----
  const rackView=()=>{
    const [view,hook]=[stand,tackle].map(m=>{const v=new MechView(m);pipeline.adopt(v);v.root.visible=false;group.add(v.root);return v})
    view.root.name='rack';view.hook=hook
    return view
  }
  // A fight has up to two racks. The crane brings the first one in the middle of it, so both are built and drawn
  // behind the loading screen, with their hooks and a rope.
  for(let i=0;i<2;i++)pool.push({stand:true,view:rackView(),gun:{}})
  {const m=new T.Mesh(rope,steel);m.visible=false;group.add(m)}
  function raise(rack){
    const s={rack,at:rack.at,view:null,gun:null,grab:V(),turn:Q(),held:false,cables:[],hook:null,away:0,pick:null,lift:[0,0],joints:Object.fromEntries(Object.keys(stand.joints).map(n=>[n,{p:V(...stand.joints[n].at),q:Q()}]))}
    if(!rack.bare){
      s.view=pool.find(p=>p.stand)?.view??rackView();pool=pool.filter(p=>p.view!==s.view)
      s.view.root.visible=true
      s.hook=s.view.hook.root
      s.cables=[...LUGS.map(()=>1),2.2].map(w=>{const m=new T.Mesh(rope,steel);m.scale.set(w,1,w);group.add(m);return m})
      s.grab.copy(rest(rack))
    }
    stands.set(rack.id,s)
    return s
  }
  // The gun that the loader was after is gone, also if it still lies on the floor.
  function leave(s){
    if(!s.pick)return
    const {g}=s.pick
    loose=loose.filter(o=>o!==g);g.piece=null;give(g);s.pick=null
  }
  function strike(s){
    if(s.gun)give(s.gun)
    leave(s)
    if(s.view){s.view.root.visible=s.hook.visible=false;pool.push({stand:true,view:s.view,gun:{}})}
    for(const c of s.cables)c.removeFromParent()
    stands.delete(s.rack.id)
  }
  const local=(s,p)=>p.sub(spare.set(s.at[0],0,s.at[1])).applyAxisAngle(UP,-s.rack.yaw)
  // Where the empty grab waits, in the frame of the rack.
  const rest=()=>V(-1.7,CRADLE[1]+.4,CRADLE[2]+.4)
  // Bring the grab to a point in the frame of the rack: turntable, boom and an arm that telescopes.
  function reach(s,p){
    const {joints}=s,[x,y,z]=LOADER.foot,dx=p.x-x,dz=p.z-z,h=p.y-y,r=hypot(dx,dz),D=max(.5,hypot(r,h)),a=LOADER.boom
    const b=clamp(D*.74,LOADER.arm,LOADER.arm+LOADER.out),d=clamp(D,Math.abs(a-b)+.05,a+b-.01),pan=turn.setFromAxisAngle(UP,atan2(dx,dz)).clone()
    const lean=atan2(r,h)-acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1)),er=a*sin(lean),eh=a*cos(lean),k=d/D,next=atan2(r*k-er,h*k-eh)
    const tilt=t=>pan.clone().multiply(turn.setFromAxisAngle(SIDE,t))
    joints.pan.q.copy(pan)
    joints.boom.q.copy(tilt(lean))
    joints.arm.p.set(0,eh,er).applyQuaternion(pan).add(at.set(x,y,z));joints.arm.q.copy(tilt(next))
    joints.telescope.p.set(0,h*k,r*k).applyQuaternion(pan).add(at.set(x,y,z));joints.telescope.q.copy(joints.arm.q)
    joints.grab.p.copy(joints.telescope.p);joints.grab.q.copy(s.turn)
  }
  // The saddles rise to a gun that is on its way, and sink once it is gone. A rack comes down with them set.
  function seat(s,g,dt){
    Object.keys(SADDLES).forEach((n,i)=>{
      const goal=g?shapeOf(g).forks[i]:0,step=dt*1.4
      s.lift[i]=s.rack.phase==='falling'?goal:s.lift[i]+clamp(goal-s.lift[i],-step,step)
      s.joints['saddle.'+n].p.y=TRAVEL[0]+s.lift[i];s.joints['stage.'+n].p.y=TRAVEL[0]+s.lift[i]/2
    })
  }
  // The grab on a gun: the place of the wrist, and the turn of the jaws, in the frame of the rack.
  function clasp(s,g,out){
    const {clasp,over}=shapeOf(g)
    s.turn.setFromAxisAngle(UP,-s.rack.yaw).multiply(g.root.quaternion)
    if(over)s.turn.multiply(DOWN)
    return local(s,out.set(...clasp).add(over?spare.set(0,LOADER.grab,0):spare.set(-LOADER.grab,0,0)).applyQuaternion(g.root.quaternion).add(g.root.position))
  }
  function line(mesh,a,b){
    mesh.position.copy(a);to.copy(b).sub(a);mesh.scale.y=max(.01,to.length())
    mesh.quaternion.setFromUnitVectors(UP,to.normalize())
  }
  // The slings between the rack and the hook of its crane, or a rope from the sky when no crane is free.
  function rig(s,y,dt,crane){
    const {rack,hook,cables}=s,hangs=rack.phase==='falling'||rack.phase==='called'||rack.phase==='leaving'&&(rack.from>0||rack.left/RACK.leaving<.75)
    // Let go, the slings go up with the hook. Before a rack is taken away they come down to it.
    s.away=hangs?0:crane?crane.hook.position.y-SLING:rack.phase==='leaving'?max(0,(rack.left/RACK.leaving-.75)*4)*26:min(SKY,s.away+dt*(9+s.away*1.6))
    const show=crane?hangs?crane.holds:s.away<WAIT-2:rack.phase!=='called'&&(hangs||s.away<SKY-HOOK)
    hook.visible=show;for(const c of cables)c.visible=show
    if(!show)return
    const [x,z]=crane?[crane.hook.position.x,crane.hook.position.z]:s.at
    hook.position.set(x,y+(crane?SLING-BOWL:HOOK)+s.away,z);hook.rotation.y=rack.yaw
    LUGS.forEach((lug,i)=>{
      const slack=!hangs&&s.away>.2
      at.set(...lug)
      // Slack slings hang straight down from the block.
      if(slack)at.set(Math.sign(lug[0])*.3,HOOK-8.2+s.away,Math.sign(lug[2])*.3)
      at.applyAxisAngle(UP,rack.yaw).add(spare.set(slack?x:s.at[0],y,slack?z:s.at[1]))
      line(cables[i],at,hook.position)
    })
    // The crane has a hook of its own, and the link lies in its bowl.
    const {hook:view}=s.view
    view.hide('ball',!!crane);view.node('ring').rotation.y=crane?crane.hook.rotation.y-rack.yaw:0
    cables[4].visible=!crane
    if(!crane)line(cables[4],spare.set(x,hook.position.y+ROPE,z),at.set(x,SKY+HOOK+20,z).clone())
  }
  // A gun has its locking plate on one side. It lies in the rack as the mech needs it that comes for it.
  function facing(s){
    const {rack}=s,{id}=rack.gun,{fighters}=match.battle,far=f=>hypot(rack.at[0]-f.drive.pos.x,rack.at[1]-f.drive.pos.z)
    const [f]=rack.taker!==null?[fighters[rack.taker]]:fighters.filter(f=>f.alive&&f.mech.hand?.takes[id]&&far(f)<NEAR).sort((a,b)=>far(a)-far(b))
    return f?f.mech.hand.takes[id]:s.gun?.gun.id===id?s.gun.id:id
  }
  function serve(s,dt){
    const {rack}=s,{battle}=match,crane=place.cranes?.find(c=>c.rack===rack),carried=crane?.holds,p=crane?.hook.position,y=rack.bare?0:carried?p.y-SLING:height(rack)
    const taker=battle.fighters[rack.taker],there=rack.phase!=='called'||carried,holding=rack.gun&&there
    s.at=carried?[p.x,p.z]:rack.at
    if(s.view){
      s.view.root.visible=there
      rig(s,y,dt,crane)
    }
    if(!holding&&s.gun&&!(s.gun.kept>0)){give(s.gun);s.gun=null}
    if(s.pick&&s.pick.gun!==rack.spare)leave(s)
    if(holding){
      const id=facing(s)
      if(s.gun?.id!==id){if(s.gun)give(s.gun);s.gun=take(id)}
      used(s.gun,rack.gun)
      const b=berth(rack,taker);b.at.x+=s.at[0]-rack.at[0];b.at.y+=y;b.at.z+=s.at[1]-rack.at[1];turn.setFromAxisAngle(UP,b.yaw)
      const swap=taker?.swap,part=swap?.phase==='lock'?1:swap?.phase==='reach'?1-swap.left/swap.time:0,home=smoothstep(part,.5,1)
      if(!rack.bare)b.at.add(spare.copy(shapeOf(s.gun).sit).multiplyScalar(1-smoothstep(part,0,.3)).applyQuaternion(turn))
      if(home){const p=V(),q=Q();plateOf(taker,p,q);b.at.lerp(p,home);turn.slerp(q,home)}
      // A swap that is cut leaves the gun halfway, and the loader takes half a second to carry it back.
      const {position,quaternion}=s.gun.root
      if(home)s.out=true
      else if(s.out&&rack.phase==='ready'&&position.distanceTo(b.at)>.03){const k=1-Math.exp(-dt*6);b.at.lerpVectors(position,b.at,k);turn.slerpQuaternions(quaternion,turn,k)}
      else s.out=false
      put(s.gun,b.at,turn)
      s.grab.copy(clasp(s,s.gun,V()));s.grab.y-=y
    }else if(s.pick){
      // The old gun goes from the floor into the cradle.
      const {g,from,q}=s.pick,t=rack.load
      if(!g.piece&&t>PICK){
        const u=smoothstep(t,PICK,RACK.load),b=berth(rack)
        b.at.add(spare.copy(shapeOf(g).sit).applyAxisAngle(UP,rack.yaw))
        g.root.position.copy(from).lerp(b.at,u).y+=sin(u*PI)*1.4+y
        g.root.quaternion.copy(q).slerp(turn.setFromAxisAngle(UP,rack.yaw),smoothstep(t,PICK,PICK+1))
        s.grab.copy(clasp(s,g,V()));s.grab.y-=y
      }else{
        pose(g,V(),Q());const goal=clasp(s,g,V());goal.y=max(goal.y,.9)
        s.grab.lerp(goal,1-Math.exp(-dt*4.5))
        if(g.piece&&t>PICK-.05){settle(g);s.pick.from=g.root.position.clone();s.pick.q=g.root.quaternion.clone()}
      }
    }else s.grab.lerp(rest(),1-Math.exp(-dt*2.5))
    if(!s.view)return
    reach(s,s.grab);seat(s,holding?s.gun:s.pick?.g,dt)
    s.view.apply({joints:s.joints,yaw:rack.yaw,pos:at.set(s.at[0],y,s.at[1])})
    // Beacons turn on the skid while it moves.
    if(rack.phase==='falling'||rack.phase==='leaving'){
      const beat=max(0,sin(match.battle.time*9))
      pipeline.glow?.(at.set(s.at[0],y+1.2,s.at[1]),AMBER,24*beat,14)
      if(rack.phase==='falling'&&rack.left<1.4&&random()<dt*30)fx.burst('dust',at.set(rack.at[0]+between(-4,4),.2,rack.at[1]+between(-4,4)),{size:1.2})
    }
  }

  // ---- guns that lie about ----
  function toss(id,gun,f,push){
    const g=take(id),p=V(),q=Q()
    used(g,gun);plateOf(f,p,q);put(g,p,q)
    g.hot=g.view.mech.heats.map(([part,signal])=>[part,f.drive.levels[signal]||0])
    g.root.updateMatrixWorld(true)
    g.piece=new Piece(g.view,Object.values(anatomy(g.view)))
    g.view.model.frustumCulled=false
    g.piece.v.copy(f.drive.vel).add(push);g.piece.w.set(between(-.8,.8),between(-.6,.6),between(-.8,.8))
    loose.push(g)
    return g
  }
  // Where a gun is: that of the part that sits on its plate.
  function pose(g,p,q){
    if(!g.piece)return
    const node=g.view.node(g.gun.id)
    g.root.position.copy(node.position);g.root.quaternion.copy(node.quaternion)
    p.copy(node.position);q.copy(node.quaternion)
  }
  function settle(g){
    const p=V(),q=Q();pose(g,p,q)
    g.view.restore();g.piece=null;g.pose();put(g,p,q)
    loose=loose.filter(o=>o!==g)
  }
  // What was glowing when it was thrown away cools on the floor.
  function cool(g,dt){
    for(const h of g.hot)if(h[1]){h[1]=max(0,h[1]-dt*.1);g.view.mark({hot:h[1]},[h[0]])}
  }
  function fall(g,dt){
    const {piece}=g
    piece.rouse(match.battle.terrain)
    if(piece.asleep)return
    const steps=Math.ceil(dt*110)
    piece.quiet-=dt;piece.age+=dt
    for(let i=0;i<steps&&!piece.asleep;i++){
      const knock=piece.step(dt/steps,match.battle.solids,match.battle.arena.radius)
      if(knock<2||piece.quiet>0)continue
      piece.quiet=.16
      fx.burst('sparks',at.copy(piece.pos).setY(max(.1,piece.pos.y-.5)),{size:min(3,knock*.4),v:to.set(0,.5,0)})
      if(piece.pos.y<2)fx.burst('dust',at,{size:min(3,knock*.4)})
    }
    piece.place()
  }

  // ---- hands ----
  // The gun behind a weapon that a mech holds in one of its hands.
  // Show the gun that the hand holds, and only that one.
  function hands(c){
    const f=c.fighter,{view,body}=c
    for(const id of Object.keys(f.mech.hand.guns)){
      const gone=f.stowed.has(id),key=f.id+id,parts=f.mech.zones[id].parts
      if(shown.get(key)===!gone||body.fallen)continue
      shown.set(key,!gone)
      if(!gone&&parts.some(p=>view.loose.has(p))){
        // It was shot off once, and this mech has found another one like it.
        body.pieces=body.pieces.filter(p=>!p.parts.some(q=>parts.includes(q.name)))
        for(const p of parts)if(view.loose.delete(p))view.root.add(view.node(p))
        body.zones[id].gone=false
        view.apply(f.drive)
      }
      // As scarred as this gun is, not as the one before it.
      const {hp,max:whole}=f.zones[id],char=gone?0:.45*(1-hp/whole)
      body.zones[id].char=char
      view.mark({char,flash:0},parts.filter(p=>!view.loose.has(p)))
      for(const p of parts){if(!view.loose.has(p))view.hide(p,gone);view.cut(p)}
    }
  }
  function event(e){
    const f=match.battle.fighters[e.who],s=stands.get(e.rack)
    if(e.type==='swap'){
      const p=V(),q=Q();plateOf(f,p,q)
      const side=V(f.mech.hand.mirror?1:-1,0,0).applyQuaternion(q)
      if(e.stage==='drop'){
        f.dropped=e.from
        if(e.from){fx.burst('steam',p,{size:.7,v:side.multiplyScalar(3)});fx.burst('sparks',p,{size:.8})}
      }else if(e.stage==='reach'&&f.dropped){
        // Nothing falls if the gun was shot to pieces while the claws opened.
        const old=stands.get(e.rack),gun=old?.rack.spare
        if(gun?.id===inRight(f.dropped)){leave(old);old.pick={gun,g:toss(f.dropped,gun,f,side.multiplyScalar(1.8).setY(-6)),from:null,q:null}}
        f.dropped=null
      }else if(e.stage==='lock'){fx.burst('sparks',p,{size:1,v:side})}
      else if(e.stage==='wake'){
        // The claws are shut and the loader lets go.
        fx.burst('sparks',p,{size:3.2,v:side});fx.burst('sparks',p,{size:2,v:to.set(0,1,0)});fx.burst('steam',p,{size:1.1,v:side.multiplyScalar(5)})
        pipeline.flash?.(p,SPARK,220,.12)
      }
    }else if(e.type==='rack'&&s){
      at.set(e.at[0],.2,e.at[1])
      if(e.stage==='down'&&!s.rack.bare){
        fx.burst('dust',at,{size:5});fx.burst('dust',at,{size:9})
        for(const lug of LUGS)fx.burst('sparks',at.set(lug[0],.15,lug[2]).applyAxisAngle(UP,s.rack.yaw).add(to.set(e.at[0],0,e.at[1])),{size:2.4,v:to.set(0,.4,0)})
      }else if(e.stage==='loaded'&&s.pick){
        if(s.gun)give(s.gun)
        if(s.pick.g.piece)settle(s.pick.g)
        s.gun=s.pick.g;s.pick=null
        fx.burst('sparks',s.gun.root.position,{size:1.2})
      }else if(e.stage==='broken'&&s.gun)fx.burst('pop',s.gun.root.position,{size:3})
    }else if(e.type==='discard'){
      const p=V(),q=Q();plateOf(f,p,q)
      toss(e.weapon,{shots:0},f,e.push?V(...e.push):V(f.mech.hand.mirror?3.6:-3.6,2.4,1.2).applyQuaternion(q))
      fx.burst('steam',p,{size:.8});fx.burst('sparks',p,{size:1.4})
    }else if(e.type==='fire'&&gunOf(f.mech,e.weapon)?.casing){
      const {mounts,hand}=f.weapons[e.weapon].spec,c=cast.find(c=>c.fighter===f)
      brass.spend(gunOf(f.mech,e.weapon),c.view,e.weapon,mounts.indexOf(e.mount),f.drive,f.mech.hands[hand])
    }else if(e.type==='backblast'){
      // The motor lights in the tube: tongues of fire tear out of the back, smoke rolls on behind them and the floor is swept.
      const [x,y,z]=e.at,[a,b,c]=e.dir,l=e.length,out=(d,up=0)=>[x+a*d,y+b*d+up,z+c*d]
      const wide=v=>[a+between(-v,v),b+between(-v,v)*.5,c+between(-v,v)]
      for(const [delay,reach,glare] of [[0,.42,10],[.03,.62,7],[.09,.74,4],[.17,.55,3]])
        fx.gas.add(JET,...out(-.4),a*3,b*3,c*3,{size:l*reach*between(.95,1.05),way:wide(.05),life:between(.5,.65),burn:2.1,glare,color:POWDER,opacity:.85,drag:3,delay})
      for(let i=0;i<8;i++){
        const u=i/7,v=between(5,9)*(1-.4*u)
        fx.gas.add(PUFF,...out(l*(.06+.82*u),between(-.3,.5)),a*v+between(-1,1),b*v+between(0,1),c*v+between(-1,1),{size:1.5+3.3*u,life:between(1.3,2),color:POWDER,opacity:.6-.25*u,drag:1.5,rise:.9,delay:.05+u*.16})
      }
      fx.spray(x,y,z,a*2,b*2,c*2,40,46,.03,{wide:.5,heat:1,life:1})
      if(y<9)for(const d of [.25,.5,.8])fx.skirt(x+a*l*d,z+c*l*d,5,1,12-d*6,1.2,{opacity:.6,life:1.4,delay:.06+d*.16})
      fx.light(...out(3),FIRE,900,.2);fx.light(...out(l*.35),FIRE,800,.4)
    }
  }
  return {
    reset(next,crew){
      for(const s of [...stands.values()])strike(s)
      for(const g of loose){g.piece=null;give(g)}
      loose=[];shown=new Map();match=next;cast=crew
      // Everything that may turn up is built behind the loading screen, not in the fight.
      const ids=new Set(cast.flatMap(c=>Object.keys(c.fighter.mech.hand?.guns||{}))),asked=match.supply?.wishes??[]
      for(const g of pool.filter(p=>!p.stand&&!ids.has(p.id))){g.dispose();pool=pool.filter(p=>p!==g)}
      for(const id of ids){
        const ready=Array.from({length:Math.max(1,asked.filter(w=>w===inRight(id)).length)},()=>take(id))
        for(const g of ready)give(g)
      }
      for(const p of pool)if(!p.stand)shapeOf(p)
      brass.reset(cast.flatMap(c=>Object.values(c.fighter.mech.hands)).flatMap(h=>Object.values(h?.guns??{}).map(plain)))
      for(const c of cast)if(c.fighter.hand)hands(c)
    },
    event,
    update(world){
      const {battle}=match
      for(const c of cast)if(c.fighter.hand)hands(c)
      for(const rack of battle.racks)if(!stands.has(rack.id))raise(rack)
      for(const s of [...stands.values()])battle.racks.includes(s.rack)?serve(s,world):strike(s)
      for(const g of loose){cool(g,world);fall(g,world)}
      brass.update(world)
      // The beam gun blows off its heat through its flaps, during each burn and after it.
      for(const {fighter:f} of cast)for(const w of Object.values(f.weapons)){
        const vents=gunOf(f.mech,w.id)?.vents,hand=f.mech.hands[w.spec.hand],m=hand?.mirror?-1:1
        if(!vents||w.held===false||w.disabled||!f.alive||!(w.phase==='firing'||w.phase==='ready'&&w.clock>w.spec.cooldown-1.1)||random()>world*22)continue
        const p=V(),q=Q();plateOf(f,p,q,hand)
        const [x,y,z]=vents[Math.floor(random()*vents.length)],out=V(m*(x+1.06),y,0).normalize()
        fx.burst('steam',V(m*x,y,z).applyQuaternion(q).add(p),{size:.5,v:out.multiplyScalar(3.4).add(to.set(0,0,-1.5)).applyQuaternion(q)})
      }
    }
  }
}
