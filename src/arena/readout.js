// What the player's display says about a mech, worked out from the state of the battle.
import {Vector3} from 'three'
import {loft} from '../mech/drive.js'
import {pull} from '../combat/recoil.js'
import {flaw} from '../combat/wear.js'
import {RACK} from '../combat/racks.js'
import {flown} from './sight.js'

const {max,min,hypot,tan}=Math
export const SLOTS=[['primary','LMB'],['secondary','RMB'],['special','F']]
export const HOT=100,COOLED=40,CRACK=15
const GUNS=['shell','beam','missile']

const HANDS={L:'left ',R:'right '},PLAIN={rack:'missile rack',pods:'rocket pods',wings:'missile wings',spade:'heel spade',smoke:'smoke launcher',brick:'brick'}
// The words for a zone: 'armL' is the left arm, 'brick2' the third brick.
export function zoneName(key){
  const [,base,side,count]=/^(.+?)([LR]?)(\d*)$/.exec(key),name=(HANDS[side]||'')+(PLAIN[base]??base)+(count&&' '+(+count+1))
  return name[0].toUpperCase()+name.slice(1)
}

// Two of the same gun share a line: 'Howitzer right' and 'Howitzer left' are 'Howitzer ×2'.
const plain=w=>(w.spec.name||w.id).replace(/ (left|right)$/,'')
const title=(kit,main)=>{const n=kit.filter(w=>plain(w)===plain(main)).length;return plain(main)+(n>1?' ×'+n:'')}

// One line for each trigger: the guns on it, how far the next shot is, and what it will cost.
//   state  ready, load, wind (aiming or firing), jam (every gun on it is stuck), hot (locked by heat), empty, lost
//   wait   seconds until then, as they pass for a loader that is worn
export function triggers(f){
  return SLOTS.flatMap(([slot,key])=>{
    const kit=Object.values(f.weapons).filter(w=>w.spec.slot===slot&&w.held!==false)
    if(!kit.length)return []
    const live=kit.filter(w=>!w.disabled),armed=live.filter(w=>w.shots!==0),free=armed.filter(w=>!w.jam)
    const slow=w=>w.phase==='ready'?flaw(f,w.spec).slow:1,due=w=>w.clock*slow(w),next=free.reduce((a,b)=>a&&due(a)<=due(b)?a:b,null)
    const stuck=free.length?null:armed.reduce((a,{jam})=>a&&a.left<=jam.left?a:jam,null)
    const main=(armed.length?armed:kit).reduce((a,b)=>b.spec.damage*b.spec.burst>a.spec.damage*a.spec.burst?b:a),{spec}=main
    const busy=armed.find(w=>w.phase!=='ready'),cost=free.reduce((sum,w)=>sum+(w.clock||w.phase!=='ready'?0:w.spec.heat),0)
    const state=!live.length?'lost':!armed.length?'empty':busy?'wind':stuck?'jam':f.overheated||f.venting?'hot':next.clock?'load':'ready'
    const full=busy?.phase==='windup'?busy.spec.windup:stuck?stuck.time:next&&next.spec.cooldown*slow(next),wait=busy?busy.phase==='windup'?busy.clock:0:stuck?stuck.left:next?due(next):0
    return [{slot,key,kit,main,name:title(live.length?live:kit,main),state,cost,shots:main.shots??null,full:full||1,wait,ready:state==='lost'||state==='empty'?0:1-min(1,wait/(full||1)),
      throws:pull(f,armed)>1}]
  })
}
// Seconds until a rack that is on its way stands on the floor.
export const landing=r=>r.phase==='called'?r.left+RACK.falling:r.phase==='falling'?r.left:0
// A mech without a weapon that works is counted out: the seconds it has left, and the gun that would save it.
// Null while it is armed. `own` is its own gun on the way, and until that lies there nobody counts.
export function unarmed(match,f){
  const {battle,phase}=match,spent=match.tally[f.id].unarmed
  if(!f.alive||f.swap||phase!=='fight'&&phase!=='overtime'||!spent&&Object.values(f.weapons).some(w=>!w.disabled))return null
  const arm=f.hand&&f.zones[f.mech.hand.zone],fits=!arm||arm.lost?[]:battle.racks.filter(r=>r.gun&&f.weapons[r.gun.id]&&r.taker===null&&r.phase!=='leaving')
  const far=r=>hypot(r.at[0]-f.drive.pos.x,r.at[1]-f.drive.pos.z),own=fits.find(r=>r.gun===f.hand.own&&landing(r))
  return {left:max(0,match.rules.count-spent),own,rack:own??fits.filter(r=>!landing(r)).sort((a,b)=>far(a)-far(b))[0]??null}
}
// Where the gun in use would hit now, relative to the crosshair, and the radius of its circle in
// metres there: the line and the scatter that Battle.fire would give the shot, with all that is
// wrong with the gun. `reach` says whether the shot carries that far.
const want=new Vector3(),off=new Vector3()
export function impact(battle,f,sight,gun){
  const {spec}=gun,mount=spec.pick==='aimed'?battle.barrel(f,gun):spec.mounts[gun.turn%spec.mounts.length],{at,dir}=f.drive.bore(mount),line=battle.line(f,spec,at,dir)
  want.copy(sight.aim).sub(at)
  const far=want.length(),way=flown(spec,hypot(want.x,want.z),want.y)
  if(spec.drop)loft(want,spec)
  const bears=off.copy(line).sub(want.normalize()).length()<.05
  off.copy(battle.ask('line',line,f,spec,mount)).sub(want)
  return {point:sight.goal.clone().addScaledVector(off,far),radius:far*tan(battle.ask('spread',spec.spread,f,spec,mount)*(spec.kind==='missile'?.3:1)),reach:way<spec.range,bears}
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
