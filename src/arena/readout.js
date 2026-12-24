// What the player's display says about a mech, worked out from the state of the battle.
import {Vector3} from 'three'
import {loft} from '../mech/drive.js'
import {pull} from '../combat/recoil.js'
import {flaw} from '../combat/wear.js'
import {RACK} from '../combat/racks.js'
import {INPUTS} from '../armory/slots.js'
import {flown, homes} from './sight.js'
import {farthest} from './reticle.js'
import {gear} from './gauges.js'

const {max,min,hypot,tan}=Math
export const HOT=100,COOLED=40,CRACK=15
const GUNS=['shell','beam','missile']
const POURS=.35                // seconds between two bursts below which a gun is a stream

const HANDS={L:'left ',R:'right '},PLAIN={spade:'heel spade',lock:'knee lock',belt:'ammo belt',chestplate:'heavy chest plate',shoulderplate:'shoulder plate',thighplate:'thigh plate',shinplate:'shin plate'}
// The words for a zone: 'armL' is the left arm, 'brick2' the third brick.
export function zoneName(key){
  const [,base,side,count]=/^(.+?)([LR]?)(\d*)$/.exec(key),name=(HANDS[side]||'')+(PLAIN[base]??base)+(count&&' '+(+count+1))
  return name[0].toUpperCase()+name.slice(1)
}

// Two of the same gun share a line: 'Howitzer right' and 'Howitzer left' are 'Howitzer ×2'.
const plain=w=>(w.spec.name||w.id).replace(/ (left|right)$/,'')
const title=(kit,main)=>{const n=kit.filter(w=>plain(w)===plain(main)).length;return plain(main)+(n>1?' ×'+n:'')}

// The guns of a trigger that fire when it is pulled now. One that needs the stance does so while the mech is in it and it
// is loaded. Until then it is up to the others.
export function answering(f,kit){
  const big=kit.find(w=>w.spec.stance&&!w.disabled&&w.shots!==0),rest=kit.filter(w=>!w.spec.stance)
  return big&&f.drive.stand.set&&!(big.clock&&big.phase==='ready')?[big]:rest.length?rest:kit
}
// A gun that somebody chose comes before one that is built into the hull.
const strongest=all=>{const held=all.filter(w=>w.spec.hand),kit=held.length?held:all;return kit.reduce((a,b)=>b.spec.damage*b.spec.burst>a.spec.damage*a.spec.burst?b:a)}
// The gun that the crosshair is for: the strongest one on a trigger that still has something to fire, or null.
export function gunOn(f,slot){
  const kit=answering(f,Object.values(f.weapons).filter(w=>w.spec.slot===slot&&w.held!==false&&!w.disabled&&w.shots!==0&&GUNS.includes(w.spec.kind)))
  return kit.length?strongest(kit):null
}

// One line for each trigger: the guns on it, how far the next shot is, and what it will cost.
//   state  ready, load, wind (aiming or firing), jam (every gun on it is stuck), on (its cable is out),
//          hot (locked by heat), empty, lost
//   wait   seconds until then, as they pass for a loader that is worn
//   line   its cable while that is out, see combat/cable.js, and torn while it brings up another one
//   big    a loaded gun on it that waits for the stance
//   glow   how hot its barrel is, and supply how much is left in its tank, for a gun that keeps count of `warm` or `pressure`
export function triggers(f){
  return INPUTS.flatMap(({id:slot,key})=>{
    // Gear that hurts, such as a thrown charge, has an entry among the weapons too, but it is no gun.
    const own=Object.values(f.weapons).filter(w=>w.spec.slot===slot&&w.spec.kind!=='gear'),held=own.filter(w=>w.held!==false)
    // An empty hand still shows the gun that was shot out of it.
    const all=held.length?held:own.filter(w=>w.id===f.hand?.home),kit=answering(f,all)
    if(!kit.length)return []
    const live=kit.filter(w=>!w.disabled),armed=live.filter(w=>w.shots!==0),free=armed.filter(w=>!w.jam)
    const slow=w=>w.phase==='ready'?flaw(f,w.spec).slow:1,due=w=>max(w.rig??0,w.clock*slow(w)),next=free.reduce((a,b)=>a&&due(a)<=due(b)?a:b,null)
    const stuck=free.length?null:armed.reduce((a,{jam})=>a&&a.left<=jam.left?a:jam,null),main=strongest(armed.length?armed:kit)
    const busy=free.find(w=>w.phase!=='ready'),cost=free.reduce((sum,w)=>sum+(w.clock||w.phase!=='ready'?0:w.spec.heat*(w.spec.row?w.spec.row/w.spec.burst:1)),0)
    // A gun that pours is not told to load between two bursts.
    const pours=next?.clock&&next.spec.cooldown<POURS
    // A cable that is out keeps its gun busy until it is home. It is worth what is left of it.
    const line=stuck?null:next?.line??null,rest=line&&min(line.hp/line.full,1-(line.sawn??0))
    const state=!live.length?'lost':!armed.length?'empty':stuck?'jam':line?'on':busy||pours&&f.input[slot]?'wind':f.overheated||f.venting?'hot':next.clock&&!pours?'load':'ready'
    const full=stuck?stuck.time:busy?.phase==='windup'?busy.spec.windup:next?.rig?next.rig/(1-(f.drive.cues['rig.'+next.id]??0)):next&&next.spec.cooldown*slow(next),wait=stuck?stuck.left:busy?busy.phase==='windup'?busy.clock:0:next&&!pours?due(next):0
    return [{slot,key,kit,main,name:title(live.length?live:kit,main),state,cost,shots:main.shots??null,full:full||1,wait,ready:state==='lost'||state==='empty'?0:line?max(0,rest):1-min(1,wait/(full||1)),
      throws:pull(f,armed)>1,big:all.find(w=>w.spec.stance&&!kit.includes(w)&&!w.disabled&&!w.clock&&w.shots!==0)??null,glow:main.warm??0,supply:main.pressure??1,line,torn:!line&&!!next?.rig}]
  })
}
// All five buttons in their order: the guns, and between them the gear that a mech wears, see gauges.js.
export function controls(f,battle){
  const guns=triggers(f)
  return INPUTS.flatMap(({id,key})=>{
    const gun=guns.find(t=>t.slot===id),s=f.support.find(s=>s.trigger===id)
    return gun?[gun]:s?[{...gear(f,s,battle),slot:id,key}]:[]
  })
}
// Seconds until a rack that is on its way stands on the floor.
export const landing=r=>r.phase==='called'?r.left+RACK.falling:r.phase==='falling'?r.left:0
// A mech without a weapon that works is counted out: the seconds it has left, and the gun that would save it.
// Null while it is armed. `own` is its own gun on the way, and until that lies there nobody counts.
export function unarmed(match,f){
  const {battle,phase}=match,spent=match.tally[f.id].unarmed
  if(!f.alive||f.swap||phase!=='fight'&&phase!=='overtime'||!spent&&f.armed)return null
  const arm=f.hand&&f.zones[f.mech.hand.zone],fits=!arm||arm.lost?[]:battle.racks.filter(r=>r.gun&&f.mech.hand.takes[r.gun.id]&&r.taker===null&&r.phase!=='leaving')
  const far=r=>hypot(r.at[0]-f.drive.pos.x,r.at[1]-f.drive.pos.z),own=fits.find(r=>r.gun===f.hand.own&&landing(r))
  return {left:max(0,match.rules.count-spent),own,rack:own??fits.filter(r=>!landing(r)).sort((a,b)=>far(a)-far(b))[0]??null}
}
// Where the gun in use would hit now, relative to the crosshair, and the radius of its circle in
// metres there: the line and the scatter that Battle.fire would give the shot, with all that is
// wrong with the gun. `reach` says whether the shot carries that far, and `over` how
// many metres are missing.
const want=new Vector3(),off=new Vector3()
export function impact(battle,f,sight,gun){
  const {spec}=gun,mount=spec.pick==='aimed'?battle.barrel(f,gun):spec.mounts[gun.turn%spec.mounts.length],{at,dir}=f.drive.bore(mount),line=battle.line(f,spec,at,dir)
  want.copy(sight.aim).sub(at)
  const far=want.length(),flat=hypot(want.x,want.z),way=flown(spec,flat,want.y)
  if(spec.drop)loft(want,spec)
  // What steers itself may leave its tube in any direction.
  const bears=homes(spec)||off.copy(line).sub(want.normalize()).length()<.05
  off.copy(battle.ask('line',line,f,spec,mount)).sub(want.normalize())
  if(homes(spec))off.set(0,0,0)
  return {point:sight.goal.clone().addScaledVector(off,far),radius:far*tan(battle.ask('spread',spec.spread,f,spec,mount)*(homes(spec)?.3:1)),
    reach:way<spec.range,over:flat-farthest(spec),bears}
}
// Convex outline of points on the screen, as [x,y].
export function hull(points){
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const half=list=>{
    const out=[]
    for(const p of list){
      while(out.length>1){
        const a=out.at(-2),b=out.at(-1)
        if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0,-1)
  }
  return [...half(points),...half(points.toReversed())]
}
