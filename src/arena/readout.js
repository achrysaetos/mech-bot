// What the player's display says about a mech, worked out from the state of the battle.
import {Vector3} from 'three'
import {loft} from '../mech/drive.js'
import {flight} from './sight.js'

const {max,min,hypot,tan}=Math
export const SLOTS=[['primary','LMB'],['secondary','RMB'],['special','Q']]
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
//   state  ready, load, wind (aiming or firing), hot (locked by heat), empty, lost
export function triggers(f){
  return SLOTS.flatMap(([slot,key])=>{
    const kit=Object.values(f.weapons).filter(w=>w.spec.slot===slot&&w.held!==false)
    if(!kit.length)return []
    const live=kit.filter(w=>!w.disabled),armed=live.filter(w=>w.shots!==0),next=armed.reduce((a,b)=>a&&a.clock<=b.clock?a:b,null)
    const main=(armed.length?armed:kit).reduce((a,b)=>b.spec.damage*b.spec.burst>a.spec.damage*a.spec.burst?b:a),{spec}=main
    const busy=armed.find(w=>w.phase!=='ready'),cost=armed.reduce((sum,w)=>sum+(w.clock||w.phase!=='ready'?0:w.spec.heat),0)
    const state=!live.length?'lost':!armed.length?'empty':busy?'wind':f.overheated||f.venting?'hot':next.clock?'load':'ready'
    const full=busy?.phase==='windup'?busy.spec.windup:next?.spec.cooldown,wait=busy?busy.phase==='windup'?busy.clock:0:next?.clock??0
    return [{slot,key,kit,main,name:title(live.length?live:kit,main),state,cost,shots:main.shots??null,full:full||1,wait,ready:state==='lost'||state==='empty'?0:1-min(1,wait/(full||1)),
      throws:!!f.kick&&armed.reduce((sum,w)=>sum+(w.spec.impulse??0),0)>f.kick.now}]
  })
}
// Where the gun in use would hit now, relative to the crosshair, and the radius of its circle in
// metres there. `reach` says whether the shot carries that far.
const want=new Vector3(),off=new Vector3()
export function impact(battle,f,sight,gun){
  const {spec}=gun,{at,dir}=f.drive.muzzle(spec.mounts[gun.turn%spec.mounts.length]),line=battle.line(f,spec,at,dir.clone())
  want.copy(sight.aim).sub(at)
  const far=want.length(),flat=hypot(want.x,want.z)
  if(spec.drop)loft(want,spec)
  off.copy(line).sub(want.normalize())
  const loose=spec.kind==='missile'?0:f.spread??0
  return {point:sight.goal.clone().addScaledVector(off,far),radius:far*tan(loose+spec.spread*(spec.kind==='missile'?.3:1)),
    reach:spec.drop?flight(spec,flat,sight.aim.y-at.y)*spec.speed<spec.range:far<spec.range,bears:off.length()<.05}
}
// The corners and rims of a volume in the world, for its outline on the screen.
export function outline(v,put){
  if(v.shape==='box'){
    for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])put(off.set(x*v.half[0],y*v.half[1],z*v.half[2]).applyQuaternion(v.turn).add(v.at))
    return
  }
  for(const p of [v.a,v.b])for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    put(off.set(p.x+Math.cos(a)*v.r,p.y+Math.sin(a)*v.r,p.z));put(off.set(p.x,p.y+Math.sin(a)*v.r,p.z+Math.cos(a)*v.r))
  }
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
