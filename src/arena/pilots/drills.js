// What every pilot knows, whatever its machine: how to get out of sight, how to take a gun from a
// rack, what to do with it, and how to use smoke. A book takes these plans in and changes what it likes.
// `far` is how many metres it walks for a gun that is not its own.
import {Vector3} from 'three'
import {big} from '../gunnery.js'
import {den, refuge} from '../corners.js'
import {bearing, flat, pace} from '../feet.js'
import {opening} from '../marks.js'
import {partName} from '../names.js'

const {abs,max,sin,cos,atan2,PI}=Math
export const light=w=>!big(w.spec)
// What a mech must carry for a plan to be in its book: this item, or a gun like this.
export const wears=id=>mech=>mech.items.some(row=>row.id===id),armed=test=>mech=>Object.values(mech.weapons).some(spec=>test({spec}))
// A big attack is called first. The gun it is about stays quiet for `secs` seconds of the plan, so that
// whoever hears the call and sees the stance has time to answer.
export const warned=(p,gun,secs)=>w=>!gun(w)||p.battle.time-p.plan.since>secs
const turn=a=>atan2(sin(a),cos(a))
// How far round the target a place is, seen from the line between the two mechs: 0 is this side of it,
// PI the far side. + is to the pilot's left.
export const round=(p,at,to)=>turn(to+PI-atan2(at.x-p.mind.pos.x,at.z-p.mind.pos.z))
// A place to the given side of the target, `d` metres from it.
export const beside=(p,s,side,d,angle=1.9)=>p.seek(({at,d:far,walk})=>{
  const a=round(p,at,s.to)
  return (a*side>0?1:0)-abs(abs(a)-angle)-abs(far-d)/25-walk/90
})
// Out of sight. `lair` is what refuge() of corners.js found: the spot moves round its cover as the target
// moves. When the cover is gone, or no longer hides it, it looks for another one. With nothing to hide
// behind it runs backwards and to one side, so as not to stand in the open.
export const hide=(p,s,lair,near=30)=>{
  // A wall with a hole in it is several solids under one id.
  const {pos}=p.f.drive,cover=p.battle.solids.filter(o=>o.id===lair.cover),at=cover.map(o=>den(p,o)).filter(Boolean).sort((a,b)=>flat(a,pos)-flat(b,pos))[0]
  if(at)lair.at=at
  else if(!lair.at||!cover.length||s.seen&&flat(lair.at,pos)<3)Object.assign(lair,refuge(p,near))
  return {...lair.at?{at:lair.at,step:true,leap:true}:{band:[s.d+12,s.d+40],side:.6*p.book.side},show:-1,pace:'run'}
}
// The rival has a hole in its armour on a side that looks away from here. It says so and comes round to it,
// with cold guns on the way. Whoever hears that turns that side away.
export const opened=want=>({
  hold:[2.4,5],say:(s,p)=>`Your ${partName(p.foe.mech,p.hole.zone).toLowerCase()} is open.`,
  want:(s,p)=>s.met&&s.lost<2&&s.d<75&&s.heat<60&&max(s.jets,s.legs)>.6&&opening(p)?.off>1?want:0,
  begin:(s,p)=>{
    const {mind}=p,{way}=p.hole=opening(p)
    p.at=p.seek(({at,d,walk,line})=>(line?.6:0)-abs(turn(bearing(mind.pos,at)-way))-abs(d-p.ideal)/25-walk/80)
  },
  done:(s,p)=>s.there<3||!(opening(p)?.off>.5),
  orders:(s,p)=>({at:p.at,pace:'run',heat:65})
})
// A point behind the target's back, or in front of it for a negative distance.
export const behind=(p,d)=>{const {yaw}=p.mind;return new Vector3(p.mind.pos.x-sin(yaw)*d,0,p.mind.pos.z-cos(yaw)*d)}

// How each of the crane's guns wants to be used.
// The gun that somebody left it, by the name that this has in every hand.
const loan=p=>p.borrowed&&p.f.weapons[p.borrowed.id].spec.like
const USE={
  breach:{band:[14,30],say:'Shotgun. Coming in.',pace:'run',care:.1},
  cutter:{band:[25,60],say:'Hold still for this.',pace:'walk',care:.4},
  siege:{band:[45,110],say:'Rocket up.',pace:'walk',care:.5}
}
export const drills=({near=30,hot=68,far=Infinity,cover='Falling back.',wall='That will not save you.',fetch='That gun is mine.',veil='Smoke out.'}={})=>({
  // Too hot or hit too hard: out of sight, open the vents, come back cold. It shoots on the way. With the
  // target this close and just as quick there is no getting away, so it stays and fights.
  cover:{own:true,hold:[1.8,4.5],say:cover,want:(s,p)=>s.hot?1:s.pain>.2-.08*s.bare||s.heat>hot*(.5+.5*p.cool)?s.seen&&s.d<32&&pace(p.f).run<pace(p.foe).run*1.1?.45:.74:0,done:s=>s.heat<20&&s.pain<.08&&s.ready>.7,
    begin:(s,p)=>{p.lair=refuge(p,near)},
    orders:(s,p)=>({...hide(p,s,p.lair,near),smoke:s.seen&&s.cool,fire:w=>s.seen||light(w),heat:s.seen?80:45})},
  // You hide behind something that breaks. It stands still and takes the wall away.
  wall:{hold:[1.6,5],say:wall,want:(s,p)=>{const t=s.hid&&s.lost>.35&&s.lost<7&&s.heat<60?p.wall():0;return t&&t<4.5?.92-t*.05:0},
    done:s=>s.lost===0,fail:s=>s.lost>9,
    begin:(s,p)=>{p.at=p.f.drive.pos.clone()},
    orders:(s,p)=>({at:p.at,pace:'still',brace:true,through:true,heat:90})},
  // Go and get a gun, or its own one back. It stands still for more than a second to take it.
  fetch:{own:true,hold:[1.5,9],say:(s,p)=>p.rack()?.own?'Getting my gun back.':fetch,
    want:(s,p)=>{const r=p.rack();return !r||r.score<(p.bare?0:.4)||r.d>far&&!p.bare?0:p.bare?1:(r.d<14?1:.84)*(s.pain>.2?.5:1)*(s.seen&&s.threat>.6?.85:1)*(s.seen&&s.d<30&&!p.bare?.6:1)},
    begin:(s,p)=>{p.at=p.rack().at},
    done:(s,p)=>!p.f.swap&&(!!p.borrowed||!p.rack()),fail:(s,p)=>!p.f.swap&&!p.rack(),
    orders:(s,p)=>({at:p.at=p.rack()?.at??p.at,pace:s.there>9?'run':'walk',swap:true,smoke:s.there<14&&s.cool&&s.threat>.4,show:-1,heat:55,firm:!!p.f.swap})},
  // It holds a gun that is not its own, with a few shots in it. Those are for now.
  spend:{hold:[3,14],say:(s,p)=>USE[loan(p)]?.say??'Let us see what this does.',want:(s,p)=>!p.borrowed?0:s.open||s.threat<.5||s.d<(USE[loan(p)]?.band[1]??near*2)?.78:.55,fail:(s,p)=>!p.borrowed,
    begin:(s,p)=>{p.side=p.random()<.7?p.book.side:-p.book.side},
    orders:(s,p)=>{
      const {band,pace,care}=USE[loan(p)]||{band:[near,near*2],pace:'run',care:.4}
      return {band,pace,care,side:.2*p.side,heat:90,main:w=>w.id===p.borrowed?.id,reckless:true,blind:loan(p)==='siege'}
    }},
  // Smoke goes up in front of a loaded target, or of one that takes aim on one knee, and it comes out on the other side.
  // It shoots for as long as it sees anything.
  veil:{hold:[1.5,4],say:veil,want:(s,p)=>p.charges('smoke')&&s.cool&&s.seen?(s.sniped&&s.d>40?.86:s.threat>.6&&s.pain>.1?.76:0):0,done:s=>s.open||s.there<3||s.seen&&s.ready>.7,
    begin:(s,p)=>{p.side=-p.book.side;p.at=beside(p,s,p.side,near+8,1.2)},
    orders:(s,p)=>({at:p.at,pace:s.heat>40?'walk':'run',smoke:true,heat:75})}
})
