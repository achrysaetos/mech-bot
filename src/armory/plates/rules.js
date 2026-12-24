// What armor over the hull does in a fight. The items heavy and bricks bring these rules along.
import {Vector3, Quaternion} from 'three'
import {family, BIG} from '../../combat/family.js'

const {min,max,abs}=Math,flat=v=>v.toArray().map(n=>Math.round(n*1e3)/1e3)

// What lies on a limb goes with it when that breaks off.
const follow=battle=>{
  for(const f of battle.fighters)for(const host of f.gone)if(f.mech.zones[host].sheds)for(const {name,on} of Object.values(f.mech.zones)){
    if(on!==host||f.zones[name].lost)continue
    const {at}=f.volumes.find(v=>v.zone===name)
    Object.assign(f.zones[name],{hp:0,lost:true});f.assess();f.touch()
    battle.emit('zone',{who:f.id,by:f.id,zone:name,along:host,sheds:true,at:flat(at)})
  }
}

// ---- Heavy armor ----
// Light rounds skip off thick steel, and the flatter they come in the less they leave. One big round goes in unless it comes in
// very flat. What explodes doesn't care. So turn your plates away from a machine gun, and look for the square hit yourself.
const SQUARE=.5,SKIM=.15           // the share of a light round that bites when it hits square on, and when it only grazes
const TURNS=.42                    // the cosine of the angle from which on a big round slides off, about 65 degrees
export const bites=(spec,square)=>{
  const kind=spec?family(spec):'explosive'
  return kind==='stream'?SKIM+(SQUARE-SKIM)*square*square:kind==='big'?min(1,max(SQUARE,square/TURNS)):1
}
// How square a shot meets the plate, from 0 to 1, and the way out of it. A plate has several faces, and it is the one at that point.
const p=new Vector3(),turn=new Quaternion()
function meets(f,zone,at,dir){
  let best=null
  for(const v of f.volumes)if(v.zone===zone){
    p.copy(at).sub(v.at).applyQuaternion(turn.copy(v.turn).invert());const [w,h,d]=v.half
    const out=new Vector3(0,0,1).applyQuaternion(v.turn),square=-dir.dot(out)/dir.length()
    // Rounds come from outside, so a face that looks away from them is not the one.
    const far=abs(p.z-d)+max(0,abs(p.x)-w)+max(0,abs(p.y)-h)+(square<0?2:0)
    if(!best||far<best.far)best={far,square:max(0,square),out}
  }
  return best
}
export const plates=battle=>({
  blow(amount,{who,by,zone,struck,spec,at,dir}){
    if(zone.name!==struck||zone.lost||!who.mech.zones[struck].bolted||!who.mech.zones[struck].on)return amount
    const {square,out}=meets(who,struck,at,dir),share=bites(spec,square)
    if(share<1&&spec.kind!=='pool')battle.emit('glance',{who:who.id,by:by.id,weapon:spec.id,zone:struck,share:Math.round(share*100)/100,power:spec.damage,at:flat(at),dir:flat(dir.clone().normalize()),normal:flat(out)})
    return amount*share
  },
  after(){follow(battle)}
})

// ---- Reactive armor ----
const SPARK=5                      // damage that sets off a brick when it explodes
const LEAK=.15,MOST=200            // the share of it that goes on into the hull, and the most that a brick can stop
const COVER=2.4,HOLD=1             // metres around a brick that it guards, and seconds in which its blast still stops the rest of a volley
// What sets off a brick: anything that explodes, and one big shot (half of that is enough for one heavy round).
const sparks=(s,damage)=>{const kind=s&&family(s);return kind==='explosive'&&damage>=SPARK||kind==='big'&&damage>=BIG/2}
const BRICK=/^brick\d+$/
// The part of the body that a brick lies on, and guards.
const hull=(f,brick)=>f.mech.zones[brick].on??Object.values(f.zones).find(z=>z.vital).name
export const bricks=battle=>({
  // Whatever sets a brick off is a blow on the hull behind it. Light fire only knocks the brick itself about.
  zone:(name,{who,spec,amount})=>BRICK.test(name)&&sparks(spec,amount)?hull(who,name):name,
  // A brick on the spot or next to it goes off then, and takes most of the blow with it. Its blast has a second left
  // for the rest of a volley, up to what one brick can stop.
  blow(amount,{by,who,zone,struck,spec,side,at,source}){
    const s=who.system('bricks')
    if(!s||!sparks(spec,amount/(who.mech.zones[zone.name].armor[side]||1)))return amount
    s.blasts=(s.blasts??[]).filter(b=>battle.time-b.time<HOLD)
    let blast=s.blasts.find(b=>b.on===zone.name&&b.left>=amount*(1-LEAK)&&at.distanceTo(who.drive.locate(...b.place))<COVER)
    if(!blast){
      const far=v=>v.zone===struck?0:v.at.distanceTo(at)
      const [near]=who.volumes.filter(v=>BRICK.test(v.zone)&&hull(who,v.zone)===zone.name&&far(v)<COVER).sort((a,b)=>far(a)-far(b))
      if(!near)return amount
      const {joint,at:middle}=who.mech.hit.find(v=>v.zone===near.zone)
      Object.assign(who.zones[near.zone],{hp:0,lost:true});who.touch()
      s.blasts.push(blast={time:battle.time,on:zone.name,place:[joint,middle],left:MOST})
      battle.emit('brick',{who:who.id,by:by.id,...source,zone:near.zone,at:flat(near.zone===struck?at:near.at),left:s.left})
      if(!s.left)battle.emit('empty',{who:who.id,system:s.id})
    }
    const stopped=min(amount*(1-LEAK),blast.left)
    blast.left-=stopped
    return amount-stopped
  },
  after(){follow(battle)}
})
