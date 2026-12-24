// What the garage remembers between visits, and what it makes of it. No browser: the storage comes in
// as an object with getItem and setItem. Whatever is stored is checked against the mechs, items and
// rivals that exist now, so an old or broken entry can never reach the game.
import {gunsOf} from '../arsenal/index.js'
import {ITEMS} from '../armory/index.js'
import {INPUTS, NAMES, SLOTS, TRIGGERS} from '../armory/slots.js'
import {cargo, choices, tidy, weigh} from '../armory/loadout.js'
import {phrases} from './matchup.js'

const KEY='mech-bot.garage'
const HOME_CALL='craneBreach'
// Guns that an earlier version stored under another name.
const OLD={rotaryR:'rotary',smgR:'smg',breach:'craneBreach',cutter:'craneCutter',siege:'craneSiege'}
const has=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k),now=id=>has(OLD,id)?OLD[id]:id

// The guns by id. The crane's have words of their own, and one that you won has those of the armory, unless they are only
// true of the mech that it was built for.
const ALONE={smg:'Small bullets in a stream, from a gun light enough for any arm.'}
const words=({name,text='',good='',cost='',mass=0})=>({name,text,good,cost,mass,lines:[text,`Good against ${good}. Beaten by ${cost}.`]})
export const stock=mechs=>Object.fromEntries(Object.entries(gunsOf(mechs)).map(([id,g])=>[id,{...g,...words({...g,...ITEMS[id],...ALONE[id]&&{text:ALONE[id]}})}]))

// known: {mechs, guns:{id:{home}}, rivals:[{id,mech}]}
// Guns that a crane can bring to this mech: the three without a home, and the ones you won.
export const callsOf=(mech,won,{guns})=>Object.values(guns).filter(g=>g.home===null||won.includes(g.id)&&g.home!==mech.id).map(g=>g.id)
function fit(raw,mech,won,known){
  const calls=callsOf(mech,won,known),given=raw?.loadout,own=given&&typeof given==='object'?Object.fromEntries(SLOTS.filter(s=>given[s]===null||has(ITEMS,given[s])).map(s=>[s,given[s]])):{}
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

const kmh=n=>Math.round(n*3.6),tenth=n=>Math.round(n*10)/10
// Everything that the fitting screen says, ready to print:
//   mech     {id,name,line}
//   weight   {tonnes,limit,over,parts:[{slot,mass}]}. `over` is how many tonnes too many, or 0
//   speed    km/h
//   foe      the name of the rival
//   rows     every place that you choose for: the slots, then `crane` and `rival`. All look alike:
//            {id,name,value,mass,fixed,input,choices}. `value` is what is there now, `fixed` says why it stays, and
//            `input` is the button that works it in a fight, by its id in slots.js
//   choices  {id,name,beside,on,text,lists,pro,con,weight,speed}. `lists` are [title,'you' or 'foe',[{text,hit}]], and
//            `hit` marks what is true of the rival. `pro` and `con` say that something in the first or second list is.
//            `weight` and `speed` are what the mech would have with it. An empty slot is the choice without an id
export function sheetOf({mech:id,rival,fits,won,beaten},known){
  const {mechs,guns,rivals}=known,mech=mechs.find(m=>m.id===id),{loadout,call}=fits[id],foe=rivals.find(r=>r.id===rival),worn=mech.wear(loadout),other=mechs.find(m=>m.id===foe.mech).wear(foe.loadout)
  const sum=own=>{const {tonnes,limit,over,pace}=weigh(mech,own);return {tonnes,limit,over:over?tenth(tonnes-limit):0,speed:kmh(mech.chassis.boost*pace/weigh(mech,{}).pace),parts:SLOTS.map(slot=>({slot,mass:cargo({slot:own[slot]})})).filter(p=>p.mass)}}
  const {speed,...weight}=sum(loadout),triggers={...TRIGGERS,...mech.armory.triggers}
  const judged=({good,cost})=>{const lists=[['Good against','you',phrases(good,other,worn)],['Beaten by','foe',phrases(cost,other,worn)]],[pro,con]=lists.map(([,,all])=>all.some(p=>p.hit));return {lists,pro,con}}
  const offer=(slot,item)=>{
    const {speed,...weight}=sum(tidy(mech,{...loadout,[slot]:item?.id??null})),on=(loadout[slot]??null)===(item?.id??null)
    return {id:item?.id??null,name:item?.name??'Nothing',beside:item?item.mass+' t':'',on,weight,speed,text:'',...item&&{text:item.text,...judged(item)}}
  }
  const row=(slot,name,all,bare)=>({id:slot,name,value:ITEMS[loadout[slot]]?.name??null,mass:ITEMS[loadout[slot]]?.mass??0,fixed:null,input:INPUTS.find(i=>i.id===triggers[slot])?.id??null,
    choices:[...bare?[offer(slot,null)]:[],...all.map(i=>offer(slot,i))]})
  const rows=SLOTS.filter(s=>mech.armory.slots[s]).map(slot=>mech.armory.slots[slot].fixed
    ?{...row(slot,NAMES[slot],[],false),fixed:`Only on ${mech.name.replace(/ \d+$/,'')}`,choices:[offer(slot,ITEMS[loadout[slot]])]}
    :row(slot,NAMES[slot],choices(mech,slot),slot!=='right'))
  const offered=callsOf(mech,won,known).map(g=>guns[g]).map(g=>({id:g.id,name:g.name,beside:g.home===null?'':'won',on:g.id===call,text:g.text,...judged(g)}))
  // What a rival carries, and which of it is made for your mech.
  const pilots=rivals.map(({id:r,name,mech:m,line,loadout:own})=>{
    const his=mechs.find(x=>x.id===m).wear(own),gear=[...new Set(Object.values(his.loadout).filter(Boolean))].map(i=>({text:ITEMS[i].name,hit:phrases(ITEMS[i].good,worn,his).some(p=>p.hit)}))
    return {id:r,name,beside:his.name,on:r===rival,beaten:beaten.includes(r),con:gear.some(g=>g.hit),text:line,lists:[['Carries','foe',gear]]}
  })
  return {mech:{id,name:mech.name,line:mech.blurb},foe:foe.name,weight,speed,rows:[...rows,
    {id:'crane',name:'Crane brings',value:guns[call].name,mass:0,fixed:null,input:null,choices:offered},
    {id:'rival',name:'Against',value:foe.name,mass:0,fixed:null,input:null,choices:pilots}]}
}
