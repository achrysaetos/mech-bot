// A fit is everything that a player chooses for one mech. It is plain data:
//   {gun, barrel, rounds, frame, plates:{chest,back,armR,armL,legs}, support:[id,id], spare, class, call}
// tidy() makes any object into a fit that this mech can wear. fitted() builds the mech that wears it: a new
// blueprint, which a battle and a view take like any other. sheetOf() says what it can do, for the screens.
import {ARMS, homeGun} from './guns.js'
import {AREAS, BARRELS, BOXES, CLASSES, COVERS, FRAMES, PLATES, ROUNDS, SHARE} from './stock.js'
import {plating, PAINT} from './plating.js'
import {HEAT} from '../combat/heat.js'
import {family} from '../combat/support.js'
import {TONNE, STEADY, heft} from '../mech/brace.js'

const has=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k),{min,max,round,pow}=Math
const SPARE=1.12        // the frame of a mech carries an eighth more than it was built with
const LAG=.7            // how much of its speed a mech pays for its weight
const HELD=3.4          // rad/s, how fast an arm follows the aim if its mech says nothing else
const SIDES=['front','side','rear','top'],FACES={chest:['front','side'],back:['rear','top']},HULL=.25
const SOLID=['shell','missile'],SHOOTS=[...SOLID,'beam']

const seats=mech=>mech.support?.seats??mech.support?.fits??[]
// The mech as it left the works.
export const stockFit=mech=>{
  const carry=mech.support?.carry??[]
  return {gun:homeGun(mech),barrel:'none',rounds:'standard',frame:'none',plates:Object.fromEntries(Object.keys(AREAS).map(a=>[a,'none'])),
    support:[...carry],spare:seats(mech).find(id=>!carry.includes(id))??null,class:'marksman',call:'breach'}
}
// Whatever is missing or unknown becomes what the mech was built with. `guns` are the ids that this player owns.
export function tidy(mech,raw,guns=Object.keys(ARMS)){
  const stock=stockFit(mech),fits=seats(mech),one=(table,key)=>has(table,raw?.[key])?raw[key]:stock[key]
  const trio=[...new Set([...Array.isArray(raw?.support)?raw.support.slice(0,2):[],...raw?.spare?[raw.spare]:[],...stock.support,stock.spare,...fits])].filter(id=>fits.includes(id))
  return {gun:raw?.gun===stock.gun||has(ARMS,raw?.gun)&&guns.includes(raw.gun)?raw.gun:stock.gun,
    barrel:one(BARRELS,'barrel'),rounds:one(ROUNDS,'rounds'),frame:one(FRAMES,'frame'),
    plates:Object.fromEntries(Object.keys(AREAS).map(a=>[a,has(PLATES,raw?.plates?.[a])?raw.plates[a]:'none'])),
    support:trio.slice(0,2),spare:trio[2]??null,class:one(CLASSES,'class'),call:typeof raw?.call==='string'?raw.call:stock.call}
}

// ---- weight ----
const own=mech=>(mech.chassis.mass??1)*TONNE
// Tonnes of each thing that a fit bolts on, without the mech itself.
export function pieces(mech,fit){
  const k=own(mech)/TONNE
  return {gun:ARMS[fit.gun].tonnes,barrel:BARRELS[fit.barrel].tonnes,frame:FRAMES[fit.frame].tonnes,
    ...Object.fromEntries(Object.keys(AREAS).map(a=>['plates.'+a,PLATES[fit.plates[a]].tonnes*SHARE[a]*k])),
    ...Object.fromEntries(fit.support.map(id=>['support.'+id,BOXES[id]]))}
}
const total=(mech,fit)=>Object.values(pieces(mech,fit)).reduce((a,b)=>a+b,0)
// {tonnes, limit, over}: what the mech weighs in this fit, the most that it can carry, and by how much it is too heavy.
export function load(mech,fit){
  const base=own(mech),tonnes=base+total(mech,fit)-total(mech,stockFit(mech)),limit=base*SPARE
  return {tonnes,limit,over:max(0,round((tonnes-limit)*10)/10)}
}

// ---- the mech in its fit ----
// What a weapon becomes with these rounds. A beam stays as it is.
function loaded(w,id){
  if(!SOLID.includes(w.kind)||id==='standard')return w
  const {damage=1,splash=1,shove=1,burns}=ROUNDS[id],out={...w,rounds:id,damage:w.damage*damage}
  if(w.splash)out.splash=w.splash*splash
  if(w.shove)out.shove=w.shove*shove
  if(burns)out.burns=burns
  return out
}
const scaled=(w,by={})=>Object.fromEntries(Object.entries(w).map(([k,v])=>[k,typeof by[k]==='number'&&typeof v==='number'?v*by[k]:v]))
const BUILT=new WeakMap()
export function fitted(mech,raw){
  if(!mech.recast)return mech
  const fit=tidy(mech,raw),key=JSON.stringify({...fit,call:null})
  if(!BUILT.has(mech))BUILT.set(mech,new Map())
  const made=BUILT.get(mech)
  if(!made.has(key))made.set(key,mech.recast(given=>change(mech,given,fit)))
  return made.get(key)
}
function change(mech,given,fit){
  const {gun,home}=ARMS[fit.gun],barrel=BARRELS[fit.barrel],frame=FRAMES[fit.frame],mine=home===mech.id
  const base=own(mech),{tonnes}=load(mech,fit),slow=pow(base/tonnes,LAG),{chassis={},zones={},support,gun:usual}=given
  const weapon={...loaded(scaled(gun.weapon,barrel.gun),fit.rounds),...barrel.quiet&&{quiet:true},...barrel.wide&&{wide:barrel.wide}}
  const aim=mine?usual.aim??{}:{},plates=Object.entries(fit.plates).filter(([,kind])=>kind!=='none')
  const kits=plates.map(([area,kind])=>[area,kind,plating(mech,area,kind)]),works={...given.works}
  // The kits go on top of what the bare hull holds, side by side. The chest and the back share the core.
  const plated={...zones}
  for(const [area,kind,parts] of kits)for(const zone of COVERS[area]){
    const bare=mech.zones[zone].plate??Object.fromEntries(SIDES.map(s=>[s,mech.zones[zone].hp*HULL])),was=plated[zone]?.plate??{...bare,kind:{},parts:{}}
    const mine=Object.entries(parts).filter(([name])=>COVERS[area].length===1||name.split('.').includes(zone.at(-1)))
    const plate={...was,kind:{...was.kind},parts:{...was.parts}}
    for(const side of FACES[area]??SIDES){
      plate[side]=bare[side]*(1+PLATES[kind].hold);plate.kind[side]=kind
      plate.parts[side]=mine.filter(([,p])=>(p.side??(FACES[area]??SIDES)[0])===side).map(([name])=>name)
    }
    plated[zone]={...plated[zone],plate}
  }
  for(const [area,kind,parts] of kits)if(PLATES[kind].cooling){
    const [part]=Object.keys(parts)
    if(part)works['skin.'+area]={kind:'cooling',part,at:[0,0,0],load:PLATES[kind].cooling*SHARE[area],name:'Cooling skin, '+AREAS[area].toLowerCase()}
  }
  return {...given,works,...plates.length&&{finishes:{...given.finishes,...PAINT}},
    gun:{...gun,weapon,name:mine?usual.name:gun.name,slot:usual.slot,kick:gun.kick*(barrel.gun?.impulse??1),mass:ARMS[fit.gun].tonnes+barrel.tonnes,hp:gun.hp*(barrel.hp??1),aim:{...aim,rate:(aim.rate??HELD)*(barrel.aim??1)}},
    weapons:Object.fromEntries(Object.entries(given.weapons??{}).map(([id,w])=>[id,loaded(w,fit.rounds)])),
    parts:Object.assign({...given.parts},...kits.map(([,,parts])=>Object.fromEntries(Object.entries(parts).map(([name,{side,...row}])=>[name,row])))),
    zones:plated,
    chassis:{...chassis,mass:tonnes/TONNE,walk:mech.chassis.walk*slow,boost:mech.chassis.boost*slow*(frame.boost??1),
      ...frame.push&&{boostAccel:heft(tonnes/TONNE).boostAccel*frame.push},...frame.steady&&{steady:max(chassis.steady??0,frame.steady)}},
    ...support&&{support:{...support,carry:fit.support,pack:[...fit.support,fit.spare].filter(Boolean),...fit.frame!=='none'&&{machine:fit.frame}}},
    fit:Object.freeze(fit)}
}

// ---- what it can do ----
const cycle=s=>(s.windup||0)+s.cooldown+((s.burst||1)-1)*(s.gap||0),punch=s=>s.damage*(s.pellets||1)*(s.burst||1)
// Everything that the screens say about a fit, as numbers. Two sheets can be compared field by field.
export function sheet(mech,raw){
  const fit=tidy(mech,raw),m=fitted(mech,fit),w=load(mech,fit),frame=FRAMES[fit.frame],{chassis:c}=m,hand=m.weapons[fit.gun]
  const guns=Object.values(m.weapons).filter(s=>SHOOTS.includes(s.kind)),speed=frame.loads??1
  const beat=s=>cycle(s)*(SOLID.includes(s.kind)?speed:1),heat=guns.reduce((n,s)=>n+s.heat/beat(s),0)
  const cooling=m.cooling*(1+(frame.cooling??0)+Object.entries(fit.plates).reduce((n,[a,k])=>n+(PLATES[k].cooling??0)*SHARE[a],0))
  const stands=c.mass*TONNE*STEADY
  return {...w,
    walk:c.walk,boost:c.boost,turn:c.turn,start:c.boostAccel,light:HEAT.boost+(frame.light??0),
    damage:punch(hand)/beat(hand),reach:hand.range,flight:hand.speed??Infinity,shake:hand.spread,
    // Seconds of firing everything until the guns stop, and to cool down from there.
    fires:heat>cooling?100/(heat-cooling):Infinity,cools:60/cooling,
    // How hard its own gun hits it: 'stands', 'braces' in a stance, or 'thrown' whatever it does.
    kick:hand.impulse,stands,footing:hand.impulse<=stands?'stands':hand.impulse<=stands*(m.brace?.limit??1)?'braces':'thrown',
    armour:Object.fromEntries(Object.keys(AREAS).map(a=>[a,1+PLATES[fit.plates[a]].hold]))}
}
// What a mech brings: the share of its damage that comes from light guns, big shots and explosives.
export function brings(mech){
  const sum={stream:0,big:0,explosive:0}
  for(const s of Object.values(mech.weapons))if(SHOOTS.includes(s.kind))sum[family(s)]+=punch(s)/cycle(s)
  const all=sum.stream+sum.big+sum.explosive||1
  return {stream:sum.stream/all,big:sum.big/all,explosive:sum.explosive/all}
}
