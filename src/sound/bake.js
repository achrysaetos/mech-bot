// The list of every sound that a match needs, and the oven that turns recipes into samples.
// It runs in a worker, in the page, or in Node. Plain data goes in and samples come out.
import {dice, seedOf, finish} from './dsp.js'
import {GUNS, guess} from './guns.js'
import {burn} from './guns/energy.js'
import {GEAR} from './guns/gear.js'
import {CHARACTERS, machine} from './machines.js'
import {IMPACTS, FLIGHT} from './impacts.js'
import {PLACE, room} from './place.js'
import {STANDS} from './stands.js'
import {COCKPIT} from './cockpit.js'
import {UI} from './ui.js'
import {SUPPORT} from './support.js'
import {WOUNDS} from './wounds.js'
import {JETS} from './guns/jets.js'
import {breach, cutter, siege, kindOf} from '../arsenal/numbers.js'

// The left and the right gun of a pair sound the same, and so do the guns of the crane and of the armory.
export const voiceOf=id=>GUNS[id]?id:kindOf(id.replace(/[LR]$/,''))

// What the recipes need to know about the mechs of a match, small enough to send to a worker.
export function order(mechs,{radius=80}={}){
  // The guns that the crane brings are not in any blueprint.
  const guns=new Map([breach,cutter,siege].map(({id,weapon})=>[id,{id,windups:[weapon.windup]}]))
  for(const m of mechs)for(const w of Object.values(m.weapons)){
    const id=voiceOf(w.id),known=guns.get(id),{kind,damage,burst,gap,speed,lob,windup,cooldown}=w
    if(known)known.windups=[...new Set([...known.windups||[],windup])]
    else guns.set(id,{id,kind,damage,burst,gap,speed,lob,windup,cooldown,windups:[windup]})
  }
  return {radius,guns:[...guns.values()],mechs:[...new Map(mechs.map(m=>[m.id,{id:m.id,chassis:{mass:m.chassis.mass},brace:m.brace&&{kind:m.brace.kind}}])).values()]}
}

// The guns with a recipe that none of these mechs carries, to look at every recipe there is.
export const others=({guns})=>Object.keys(GUNS).filter(id=>!guns.some(g=>g.id===id)).map(id=>({id,windups:[]}))
// name -> {db, takes, loops, wide, seconds, make}. Names read as group.sound, or gun.id.moment.
export function recipes({mechs,guns,radius}){
  const all={},add=(group,set)=>{for(const n in set)if(set[n])all[group+'.'+n]=set[n]}
  add('ui',UI);add('place',STANDS);add('place',PLACE)
  all['place.echo']={db:0,takes:1,wide:true,raw:true,make:(_,take,__,both)=>(both.sides??=room({radius}))[take]}
  for(const m of mechs)add(m.id,machine(m))
  // The garage has no fight, but the mechs in it wake, move a little, and one of them walks out.
  if(!mechs.length)for(const id in CHARACTERS){const {step,creak,wake,dead}=machine({id});add(id,{step,creak,wake,dead})}
  for(const g of guns){
    const {charge,more,...voices}=GUNS[g.id]||guess(g)
    add('gun.'+g.id,{...voices,...more})
    // One pair of guns may wait for different times before the shot.
    if(charge)for(const s of (g.windups||[charge.seconds]).filter(Boolean))all[`gun.${g.id}.charge.${s}`]={...charge,seconds:s}
  }
  all['gun.cutter.burn']={db:-6,loops:true,make:burn}
  add('hit',IMPACTS);add('hurt',WOUNDS);add('fly',FLIGHT);add('aid',SUPPORT);add('aid',GEAR);add('pit',COCKPIT);add('jets',JETS)
  return all
}
// What a fight needs in its first seconds comes first.
const EARLY=[/^ui\./,/^place\.(echo|hall|wind|count|go|air)$/,/\.(engine|servo|step)$/,/\.shot$/,/^hit\.(ping|hit|clang|bang|dirt|rubble)$/,/\.charge/,/\.(thrust|ignite|land|after)$/,/^(hit|hurt|fly|jets)\./,/^pit\./]
const rank=name=>{const i=EARLY.findIndex(r=>r.test(name));return i<0?EARLY.length:i}
export const inOrder=names=>[...names].sort((a,b)=>rank(a)-rank(b))

// One finished sound: {name, db, loops, wide, seconds, takes:[Float32Array]}.
export function cook(name,recipe){
  const {db,loops=false,wide=false,raw=false,seconds,make}=recipe,count=(recipe.takes||1)*(wide?2:1),both={}
  const takes=Array.from({length:count},(_,k)=>{
    const x=make(dice(seedOf(name+':'+k)),k,seconds,both)
    return raw?x:finish(x,{loops})
  })
  return {name,db,loops,wide,seconds,takes}
}
// Bake what is missing, one sound at a time, so that the caller can breathe in between.
export function* bake(wanted,skip=[]){
  const all=recipes(wanted),have=new Set(skip)
  for(const name of inOrder(Object.keys(all)))if(!have.has(name))yield cook(name,all[name])
}
