// The guns in both hands, and changing the one on the right arm in the middle of a fight. The left hand keeps its gun
// until that gun or the arm is shot off.
//   drop   the claws open and the old gun falls
//   reach  feet planted, the arm goes out and the rack's loader brings the new gun to it
//   lock   feet planted, the claws slam shut. Until they do the arm takes double damage
//   wake   the mech may walk again, the new gun cannot fire yet
// A gun is one object that moves from hand to rack to hand: {id,name,shots,full,hp,max}. shots is null for
// a gun that never runs out, and full is what a new one holds. The hit zone of a gun in the hand has its health, and it is copied back.
// Interface: README.md, "Guns that change hands".
import {Vector3, MathUtils} from 'three'
import {Drive, TIMESTEP, turned, wrap} from '../mech/drive.js'
import {frameOf, place, direct} from '../mech/blueprint.js'
import {first} from './shapes.js'

export const SWAP={drop:.3,reach:.7,lock:.5,wake:1}
const NEXT={drop:'reach',reach:'lock',lock:'wake'}
const REACH=7           // metres from the rack. A mech wider than 2.9 m gets as much more
const SLIP=2            // metres that a mech can be shoved further away before it loses the gun
const STILL=2           // metres a second. A faster mech slides on with its old gun in the hand
const SIDE=[-2,-.7]     // where the rack stands during a swap, in radians from straight ahead. The right side is negative
const OPEN=2            // damage to an arm with open claws
const TOSS=.7           // seconds between the last shot and throwing the gun away
const {clamp,smoothstep}=MathUtils,vector=(...v)=>new Vector3(...v)
const round=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)

// Where the coupling of a mech is while it holds its arm out level, from the point where it stands: upright, and in its own stance.
const stances=new WeakMap()
function stance(mech){
  if(stances.has(mech))return stances.get(mech)
  const {hand}=mech,mount=hand.mounts[hand.home]
  const found=[false,mech.brace?.start==='hold'].map(brace=>{
    const drive=new Drive(mech),at=vector()
    Object.assign(drive.cues,{swap:1,'swap.reach':1,'swap.open':1,bare:1})
    for(let i=0;i<240;i++){
      drive.locate(hand.joint,hand.at,at)
      drive.point[mount]=[at.x,at.y,at.z+80]
      drive.step({brace});drive.pose()
    }
    return drive.locate(hand.joint,hand.at,at).clone()
  })
  stances.set(mech,found)
  return found
}
// The coupling frame of a hand as it is posed now: the plate and the line of fire.
export function plate(f,hand=f.mech.hand){
  const frame=frameOf(hand)
  return {at:f.drive.locate(hand.joint,hand.at),dir:f.drive.heading(hand.joint,direct(frame,[0,0,1]))}
}
// The levels that the joints of a changing hand move with, from the clock of the swap alone.
export function levels(cues,s){
  const part=s?s.time?1-s.left/s.time:1:0,is=p=>s?.phase===p,up=smoothstep(part,0,1)
  cues.swap=is('drop')?up:is('wake')?1-up:s?1:0
  cues['swap.open']=is('drop')?smoothstep(part,0,.6):is('reach')?1:is('lock')?1-smoothstep(part,.6,.85):Math.max(0,(cues['swap.open']||0)-TIMESTEP/.25)
  cues['swap.reach']=is('drop')?up:is('wake')?1-smoothstep(part,0,.6):s?1:0
  for(const p of ['drop','lock','wake'])cues['swap.'+p]=is(p)?part:0
}
const total=f=>Object.values(SWAP).reduce((a,b)=>a+b)*f.swap.pace

export const hands=battle=>{
  // A gun that nobody holds yet. The rack and every new fight start with one.
  battle.forge=(spec,shots=spec.shots??null)=>({id:spec.id,name:spec.name,shots,full:shots,hp:spec.hp*battle.parts,max:spec.hp*battle.parts})
  // A mech's own gun. Its crew keeps it when a crane carries it off.
  battle.owned=gun=>battle.fighters.some(f=>f.hand?.own===gun)
  // Longreach's overcharge leaves the barrel of its rifle. Such a weapon of the mech works only with that gun in the hand.
  const riders=f=>Object.values(f.weapons).flatMap(w=>{
    const {hand,mounts,zones}=f.mech,part=!hand.guns[w.id]&&w.spec.mounts?.length&&mounts[w.spec.mounts[0]].part
    const gun=part&&Object.keys(hand.guns).find(id=>zones[id]?.parts.includes(part))
    return gun?[[w,gun]]:[]
  })
  // Put a gun, or nothing, into the hand. Every other gun that this mech could carry is hidden.
  const hold=(f,gun)=>{
    const {home,guns,mounts}=f.mech.hand
    for(const id of Object.keys(guns)){
      const mine=gun?.id===id,w=f.weapons[id],z=f.zones[id]
      Object.assign(w,{gun:mine?gun:null,held:mine,shots:mine?gun.shots:0,disabled:!mine,phase:'ready',clock:0,left:0})
      if(mine){Object.assign(z,{hp:gun.hp,max:gun.max,lost:false});f.restore(id,gun.state);f.stowed.delete(id)}
      else f.stowed.add(id)
      for(const cue of ['recoil.','strike.','raise.'])f.drive.cues[cue+id]=0
    }
    for(const [w,id] of f.hand.riders)Object.assign(w,{held:gun?.id===id,disabled:gun?.id!==id,phase:'ready',left:0})
    f.hand.gun=gun;f.drive.hold[mounts[home]]=mounts[gun?.id??home];f.touch()
  }
  // Take the gun out of the hand and return it.
  const release=f=>{const {gun}=f.hand;if(gun){gun.hp=f.zones[gun.id].hp;gun.state=f.condition(gun.id)}hold(f,null);return gun}
  battle.disarm=f=>f.hand&&release(f)
  const arm=f=>f.mech.hand.zone
  const say=(f,stage,extra)=>battle.emit('swap',{who:f.id,weapon:f.swap?.gun??null,stage,left:f.swap?.left??0,at:round(plate(f).at),rack:f.swap?.rack??null,...extra})

  // Seconds of a swap as a factor. A shield to stand behind or a braced stance makes it quicker.
  const pace=f=>{const own=f.mech.swap;return Math.min(f.given?.('swap')??1,own&&!f.zones[own.zone]?.lost?own.pace:1)}
  // The rack that this mech could take a gun from now, or null.
  battle.offer=f=>{
    if(!f.alive||!f.hand||f.swap||f.stun>0||f.zones[arm(f)]?.lost||f.drive.altitude>0||f.drive.prelaunch)return null
    const far=r=>Math.hypot(r.at[0]-f.drive.pos.x,r.at[1]-f.drive.pos.z)
    return battle.racks.filter(r=>r.phase==='ready'&&r.gun&&r.taker===null&&f.weapons[r.gun.id]&&far(r)<=REACH+Math.max(0,f.mech.chassis.radius-2.9)).sort((a,b)=>far(a)-far(b))[0]??null
  }
  // The mech gets a new gun of its own. Another mech may still have the old one, but nobody brings that back any more.
  battle.rearm=f=>{
    if(!f.hand)return
    const {home,guns}=f.mech.hand
    if(f.swap)end(f)
    if(f.hand.gun!==f.hand.own||f.hand.gun.hp<f.hand.gun.max)hold(f,f.hand.own=battle.forge(guns[home]))
  }
  // All shots back into the gun in the hand.
  battle.reload=f=>{
    const {gun}=f.hand
    delete gun.toss;gun.shots=f.weapons[gun.id].shots=gun.full
  }
  // An empty hand gets its own gun back, as it was, if the crew has it. True if it did.
  battle.rehang=f=>{
    if(!f.hand||f.hand.gun||f.zones[arm(f)].lost)return false
    const gun=battle.recall(f)
    if(!gun)return false
    for(const r of battle.racks)for(const place of ['gun','spare'])if(r[place]===gun)r[place]=null
    hold(f,gun)
    return true
  }
  const begin=(f,rack)=>{
    const {pos,yaw}=f.drive,to=Math.atan2(rack.at[0]-pos.x,rack.at[1]-pos.z),side=wrap(to-yaw)
    const turn=side>SIDE[0]&&side<SIDE[1]?0:SIDE.map(s=>wrap(side-s)).sort((a,b)=>Math.abs(a)-Math.abs(b))[0]
    f.swap={phase:'drop',pace:pace(f),left:0,time:0,gun:rack.gun.id,rack:rack.id,yaw:rack.pose?Math.atan2(rack.pose.dir[0],rack.pose.dir[2]):yaw+turn,late:0,far:pos.distanceTo(vector(rack.at[0],pos.y,rack.at[1])),dock:null}
    f.swap.left=f.swap.time=SWAP.drop*f.swap.pace
    rack.taker=f.id;f.hand.done=true
    aim(f);say(f,'drop',{from:f.hand.gun?.id??null})
  }
  const rackOf=f=>battle.racks.find(r=>r.id===f.swap.rack)
  // Where the new gun is held out, and with it where the arm points.
  const aim=f=>{
    const {swap,drive}=f,{pose}=rackOf(f)??{},dir=turned(vector(0,0,1),swap.yaw)
    const at=pose?vector(...pose.at):turned(stance(f.mech)[0].clone().lerp(stance(f.mech)[1],drive.stand.eased),swap.yaw).add(drive.pos)
    swap.dock={at:at.toArray(),dir:pose?.dir??dir.toArray(),up:[0,1,0]}
    drive.point[f.mech.hand.mounts[f.mech.hand.home]]=at.addScaledVector(dir,80).toArray()
  }
  const end=f=>{
    const rack=rackOf(f)
    if(rack)rack.taker=null
    delete f.drive.point[f.mech.hand.mounts[f.mech.hand.home]]
    f.swap=null
  }
  // The round is over. A gun that has left its rack goes into the hand, and the swap ends.
  battle.settle=f=>{
    if(!f.swap)return
    const rack=rackOf(f),{phase}=f.swap
    if(rack?.gun&&(phase==='reach'||phase==='lock')){hold(f,rack.gun);rack.gun=null;say(f,'ready')}
    else if(phase==='drop')say(f,'cut')
    end(f)
  }
  const cut=f=>{say(f,'cut');end(f)}
  // Its crew looks after a mech's own gun that would be lost in a rack.
  const keep=gun=>{if(gun&&battle.owned(gun))battle.store.push(gun)}
  const advance=(f,dt)=>{
    const s=f.swap,rack=rackOf(f),{pos,yaw}=f.drive
    if(s.phase!=='wake'){
      const far=rack&&Math.hypot(rack.at[0]-pos.x,rack.at[1]-pos.z)
      // The kick of its own guns does not spoil a swap, a stun by somebody else does.
      if(!rack?.gun||rack.phase!=='ready'||f.stun>f.recoil.left+.02||f.zones[arm(f)].lost||far>Math.max(s.far,REACH)+SLIP){cut(f);return}
      aim(f)
      // A mech that has dug in cannot turn, so it faces the right way first.
      if(Math.abs(wrap(s.yaw-yaw))<.12)f.askBrace?.(.1)
    }
    s.left=Math.max(0,s.left-dt)
    if(s.left>1e-6)return
    if(s.phase==='drop'&&Math.hypot(f.drive.vel.x,f.drive.vel.z)>STILL)return
    // The body has to face the right way before the claws can close.
    if(s.phase==='reach'&&Math.abs(wrap(s.yaw-yaw))>.12&&s.late<4){s.late+=dt;return}
    if(s.phase==='drop'){
      const old=release(f)
      // From here on only a shove counts, not the way that it still slides.
      s.far=Math.max(s.far,Math.hypot(rack.at[0]-pos.x,rack.at[1]-pos.z))
      // Nobody lays an empty gun into a rack.
      if(old?.shots===0)battle.emit('discard',{who:f.id,weapon:old.id,at:round(plate(f).at)})
      else if(old){keep(rack.spare);rack.spare=old}
    }
    if(s.phase==='lock'){hold(f,rack.gun);rack.gun=null;rack.taker=null;delete f.drive.point[f.mech.hand.mounts[f.mech.hand.home]]}
    if(s.phase==='wake'){s.left=0;say(f,'ready');f.swap=null;return}
    s.phase=NEXT[s.phase];s.left=s.time=SWAP[s.phase]*s.pace
    say(f,s.phase)
  }
  // The levels that the joints move with.
  const pose=f=>{
    const {cues}=f.drive
    levels(cues,f.swap)
    cues.bare=f.hand.gun?0:1
    for(const [id,item] of f.shown){
      const w=f.weapons[id],burning=w.held!==false&&w.phase==='firing'
      cues['burn.'+id]=MathUtils.damp(cues['burn.'+id]||0,burning?1:0,burning?14:5,TIMESTEP)
      cues['spent.'+id]=w.gun?.shots===0&&w.phase==='ready'?1:0
      // Counted in shots, not from 0 to 1: a counter on the gun follows it.
      cues['used.'+id]=w.gun?.shots!=null?MathUtils.damp(cues['used.'+id]||0,w.gun.full-w.gun.shots,20,TIMESTEP):0
      for(const [level,keys] of Object.entries(item.after||{}))cues[level+'.'+id]=curve(keys,battle.time-(w.at??-99))
    }
  }

  for(const f of battle.fighters){
    f.stowed=new Set();f.swap=null;f.hand=null
    // Every weapon that came as an item: in both hands, on the shoulders and on the back.
    f.shown=[...Object.entries(f.mech.hand?.guns??{}),...Object.entries(f.mech.left?.guns??{}),...f.mech.items.filter(i=>f.weapons[i.id]&&!f.mech.hand?.guns[i.id]).map(i=>[i.id,i.item])]
    if(!f.mech.hand)continue
    f.hand={home:f.mech.hand.home,gun:null,own:null,riders:null}
    f.hand.riders=riders(f)
    // It takes a tenth of a second, so not in the middle of the first gun change.
    stance(f.mech)
    hold(f,f.hand.own=battle.forge(f.mech.hand.guns[f.mech.hand.home]));pose(f)
  }
  const armed=battle.fighters.filter(f=>f.hand)
  return {
    input(input,f){
      const s=f.swap
      if(!s)return input
      const planted=s.phase!=='wake'
      // Spades in the floor would hold it. It lets go, turns and digs in again.
      const turning=(s.phase==='drop'||s.phase==='reach')&&Math.abs(wrap(s.yaw-f.drive.yaw))>=.12
      return {...input,boost:false,jump:false,...turning&&{brace:false},...s.phase!=='wake'&&{steer:clamp(wrap(s.yaw-f.drive.yaw)*5,-1,1)},...planted&&{forward:0,side:0}}
    },
    before(dt){
      for(const f of armed)if(f.swap)f.alive?advance(f,dt):end(f)
      // Two mechs can ask for the same gun in one tick. The nearer one gets it.
      // Whoever keeps the button down gets one gun, not one after the other.
      for(const f of armed)if(!f.input.swap)f.hand.done=false
      const wants=armed.filter(f=>f.input.swap&&!f.hand.done).map(f=>({f,rack:battle.offer(f)})).filter(w=>w.rack)
      const far=({f,rack})=>Math.hypot(rack.at[0]-f.drive.pos.x,rack.at[1]-f.drive.pos.z)
      for(const w of wants)if(!wants.some(o=>o!==w&&o.rack===w.rack&&far(o)<=far(w)&&(far(o)<far(w)||o.f.id<w.f.id)))begin(w.f,w.rack)
    },
    ready:(yes,f,w)=>yes&&(!w.gun||w.gun.shots!==0&&!f.swap)&&(!f.swap||w.held===undefined),
    fired(f,w){
      const {gun,spec}=w
      // One pull of the trigger is one shot, however many times the gun barks.
      if(w.left===spec.burst){w.at=battle.time;if(gun&&gun.shots!==null)w.shots=--gun.shots}
      if(spec.blast)behind(f,w)
    },
    blow:(amount,{who,zone})=>who.swap&&who.swap.phase!=='wake'&&zone?.name===arm(who)?amount*OPEN:amount,
    after(dt){
      for(const f of armed){
        const {gun}=f.hand,{left}=f.mech
        // An arm takes its gun along.
        if(left?.home&&f.alive&&f.zones[left.zone].lost&&!f.zones[left.home].lost){
          f.zones[left.home].lost=true;f.weapons[left.home].disabled=true;f.touch()
          battle.emit('zone',{who:f.id,by:f.id,zone:left.home,along:left.zone,sheds:true,at:round(plate(f,left).at)})
        }
        if(gun){
          gun.hp=f.zones[gun.id].hp
          const at=()=>round(plate(f).at)
          // Its own hits already said that the gun is gone.
          if(f.zones[gun.id].lost){gun.broken=true;hold(f,null)}
          else if(f.zones[arm(f)].lost&&f.alive){gun.broken=true;battle.emit('discard',{who:f.id,weapon:gun.id,at:at()});hold(f,null)}
          else if(gun.shots===0&&f.weapons[gun.id].phase==='ready'&&f.alive){
            if(gun.toss===undefined){gun.toss=TOSS;battle.emit('spent',{who:f.id,weapon:gun.id})}
            else if((gun.toss-=dt)<=0&&!f.swap){battle.emit('discard',{who:f.id,weapon:gun.id,at:at()});hold(f,null)}
          }
        }
        pose(f)
      }
    }
  }
  // What comes out of the back of a tube burns whoever stands there.
  function behind(f,w){
    const {blast}=w.spec,hand=w.spec.hand==='L'?f.mech.left:f.mech.hand,tail=hand?.guns[w.id]?.tail
    if(!tail)return
    const at=f.drive.locate(hand.joint,place(frameOf(hand),tail)),dir=plate(f,hand).dir.negate()
    battle.emit('backblast',{who:f.id,weapon:w.id,at:round(at),dir:round(dir),length:blast.length})
    for(const e of battle.fighters){
      if(!e.alive||e.team===f.team)continue
      const to=e.centre.sub(at),d=to.length(),{radius}=e.mech.chassis
      // A body reaches into the fire well before its middle does.
      if(d>blast.length+radius||to.angleTo(dir)>blast.angle+Math.atan2(radius,d))continue
      const hit=first(at,to,e.volumes,.6,1),wall=battle.trace(at,to,.1,f)
      if(hit&&wall.who===e.id)battle.strike(f,{...w.spec,damage:blast.damage*clamp(1-d/(blast.length*1.4),.2,1),splash:0,stun:0,shove:.8},{...hit,who:e.id},at.clone().addScaledVector(to,hit.t),to.normalize())
    }
  }
}
// The level at a time, on straight lines between [time, level] keys.
function curve(keys,t){
  if(t<=keys[0][0])return keys[0][1]
  for(let i=1;i<keys.length;i++){
    const [a,u]=keys[i-1],[b,v]=keys[i]
    if(t<=b)return u+(v-u)*smoothstep(t,a,b)
  }
  return keys.at(-1)[1]
}
