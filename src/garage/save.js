// What the garage remembers between visits, and what it makes of it. No browser: the storage comes in
// as an object with getItem and setItem. Whatever is stored is checked against the mechs, items and
// rivals that exist now, so an old or broken entry can never reach the game.
import {gunsOf} from '../arsenal/index.js'
import {ITEMS} from '../armory/index.js'
import {NAMES, SLOTS} from '../armory/slots.js'
import {choices, tidy, weigh} from '../armory/loadout.js'

const KEY='mech-bot.garage'
const HOME_CALL='breach'
const OLD={rotaryR:'rotary',smgR:'smg'}   // guns that an earlier version stored under another name
const has=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k),now=id=>has(OLD,id)?OLD[id]:id

// The guns by id.
export const stock=mechs=>gunsOf(mechs)

// known: {mechs, guns:{id:{home}}, rivals:[{id,mech}]}
// Guns that a crane can bring to this mech: the three without a home, and the ones you won.
export const callsOf=(mech,won,{guns})=>Object.values(guns).filter(g=>g.home===null||won.includes(g.id)&&g.home!==mech.id).map(g=>g.id)
function fit(raw,mech,won,known){
  const calls=callsOf(mech,won,known),given=raw?.loadout,own=given&&typeof given==='object'?Object.fromEntries([...SLOTS,'spare'].filter(s=>given[s]===null||has(ITEMS,given[s])).map(s=>[s,given[s]])):{}
  return {loadout:tidy(mech,own),call:calls.includes(now(raw?.call))?now(raw.call):HOME_CALL}
}
export function parse(text,known){
  let raw={}
  try{raw=JSON.parse(text)??{}}catch{}
  const {mechs,guns,rivals}=known,list=(a,ok)=>[...new Set(Array.isArray(a)?a.map(now).filter(ok):[])],count=n=>Number.isSafeInteger(n)&&n>0?n:0
  const won=list(raw.won,id=>has(guns,id)&&guns[id].home!==null)
  const mech=mechs.find(m=>m.id===raw.mech)?.id??mechs[0].id
  const other=rivals.find(r=>r.mech!==mech)??rivals[0]
  return {mech,rival:rivals.find(r=>r.id===raw.rival)?.id??other.id,won,beaten:list(raw.beaten,id=>rivals.some(r=>r.id===id)),
    record:{won:count(raw.record?.won),lost:count(raw.record?.lost)},
    fits:Object.fromEntries(mechs.map(m=>[m.id,fit(raw.fits?.[m.id],m,won,known)]))}
}

export function garageBook(storage,known){
  const read=()=>{try{return storage?.getItem(KEY)}catch{return null}}
  const book={state:parse(read(),known),
    // Every change goes through here, so what is stored has always passed the same checks.
    change(part){
      book.state=parse(JSON.stringify({...book.state,...part}),known)
      try{storage?.setItem(KEY,JSON.stringify(book.state))}catch{}
      return book.state
    },
    set(part){const {mech,fits}=book.state;return book.change({fits:{...fits,[mech]:{...fits[mech],...part}}})},
    // Put an item into a slot of the chosen mech, or null to leave the slot empty. More than it can carry is allowed
    // here, so that you can swap one thing after the other. It cannot walk out like that.
    wear(slot,item){return book.set({loadout:{...book.state.fits[book.state.mech].loadout,[slot]:item}})},
    ask(call){return book.set({call})},
    // The end of a duel. Returns the gun that is new on the wall, or null.
    settle({won,rival,prize}){
      const s=book.state,gun=won&&prize&&has(known.guns,prize)&&known.guns[prize].home!==null&&!s.won.includes(prize)?prize:null
      book.change({won:gun?[...s.won,gun]:s.won,beaten:won&&rival?[...s.beaten,rival]:s.beaten,
        record:{won:s.record.won+(won===true),lost:s.record.lost+(won===false)}})
      return gun
    }}
  return book
}

// What arena.start() takes.
export const seat=rival=>({id:rival.mech,name:rival.name,pilot:{...rival},loadout:rival.loadout,call:rival.call,rival:rival.id})
// A mech that carries too much goes out as its class comes.
export function setupOf({mech:id,rival,fits},{mechs,rivals}){
  const {loadout,call}=fits[id],{over}=weigh(mechs.find(m=>m.id===id),loadout)
  return {entrance:true,entries:[{id,pilot:'player',loadout:over?{}:loadout,call},seat(rivals.find(r=>r.id===rival))]}
}

const kmh=n=>Math.round(n*3.6)
const card=({id,name,text='',good='',cost='',mass=0})=>({id,name,text,good,cost,mass})
// Everything that the fitting screen says, ready to print. `slots` are the places that this class leaves open:
// {id,name,item,choices:[{id,name,text,good,cost,mass,on,over}]}. `over` is how many tonnes too many it would be. An
// empty slot is the choice without an id.
export function sheetOf({mech:id,rival,fits,won,beaten},known){
  const {mechs,guns,rivals}=known,mech=mechs.find(m=>m.id===id),{loadout,call}=fits[id],{tonnes,limit,over,pace}=weigh(mech,loadout),worn=mech.wear(loadout)
  const armour=Object.values(worn.zones).reduce((n,z)=>n+z.hp,0)
  const row=(slot,name,all,bare)=>({id:slot,name,item:ITEMS[loadout[slot]]?card(ITEMS[loadout[slot]]):null,choices:[...bare?[{id:null,name:'Nothing',text:'',good:'',cost:'',mass:0}]:[],...all.map(card)].map(i=>{
    const next=weigh(mech,{...loadout,[slot]:i.id});return {...i,on:(loadout[slot]??null)===i.id,over:Math.max(0,Math.round((next.tonnes-limit)*10)/10)}
  })})
  const slots=SLOTS.filter(s=>mech.armory.slots[s]&&!mech.armory.slots[s].fixed).map(s=>row(s,NAMES[s],choices(mech,s),s!=='right'))
  if('spare' in loadout)slots.push(row('spare','Gun rack',choices({...mech,armory:{...mech.armory,slots:{right:{}}}},'right').filter(i=>i.id!==loadout.right),true))
  return {
    mech:{id,name:mech.name,line:mech.blurb},over,limit,tonnes,
    facts:[['Weight',Math.round(tonnes),'t of '+limit],['Top speed',kmh(mech.chassis.boost*pace/weigh(mech,{}).pace),'km/h'],['Armour',Math.round(armour),'']],
    weapons:[...new Set(Object.values(worn.weapons).map(w=>w.name))],slots,
    guns:callsOf(mech,won,known).map(g=>({...guns[g],on:g===call,won:guns[g].home!==null})),
    rivals:rivals.map(({id:r,name,mech:m,line})=>({id:r,name,line,mech:mechs.find(x=>x.id===m).name,on:r===rival,beaten:beaten.includes(r)}))
  }
}
