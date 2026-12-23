// What the garage remembers between visits, and what it makes of it. No browser: the storage comes in
// as an object with getItem and setItem. Whatever is stored is checked against the mechs, guns, systems
// and rivals that exist now, so an old or broken entry can never reach the game.
const KEY='mech-bot.garage'
const HOME_CALL='breach',PAIR=['smoke','interceptor']
const has=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k)

// known: {mechs, guns:{id:{home}}, systems:{id:{}}, rivals:[{id,mech}]}
export const fitsOf=(mech,{systems})=>(mech.support?.fits??[]).filter(id=>has(systems,id))
// Guns that a crane can bring to this mech: the three without a home, and the ones you won. A mech whose
// arm takes no other gun has none.
export const callsOf=(mech,won,{guns})=>!mech.hand?[]:Object.values(guns).filter(g=>g.home===null||won.includes(g.id)&&g.home!==mech.id).map(g=>g.id)
function outfit(raw,mech,won,known){
  const fits=fitsOf(mech,known),calls=callsOf(mech,won,known)
  const pair=[...new Set([...(Array.isArray(raw?.support)?raw.support:[]),...(mech.support?.carry??PAIR),...fits])].filter(id=>fits.includes(id)).slice(0,2)
  return {support:pair,call:calls.includes(raw?.call)?raw.call:calls.includes(HOME_CALL)?HOME_CALL:calls[0]??null}
}
export function parse(text,known){
  let raw={}
  try{raw=JSON.parse(text)??{}}catch{}
  const {mechs,guns,rivals}=known,list=(a,ok)=>[...new Set(Array.isArray(a)?a.filter(ok):[])],count=n=>Number.isSafeInteger(n)&&n>0?n:0
  const won=list(raw.won,id=>has(guns,id)&&guns[id].home!==null)
  const mech=mechs.find(m=>m.id===raw.mech)?.id??mechs[0].id
  const other=rivals.find(r=>r.mech!==mech)??rivals[0]
  return {mech,rival:rivals.find(r=>r.id===raw.rival)?.id??other.id,won,beaten:list(raw.beaten,id=>rivals.some(r=>r.id===id)),
    record:{won:count(raw.record?.won),lost:count(raw.record?.lost)},
    fits:Object.fromEntries(mechs.map(m=>[m.id,outfit(raw.fits?.[m.id],m,won,known)]))}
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
    // Swap a system in. It takes the place of the one that was chosen first.
    carry(id){
      const {mech,fits}=book.state,{support}=fits[mech]
      return support.includes(id)?book.state:book.change({fits:{...fits,[mech]:{...fits[mech],support:[support[1],id]}}})
    },
    ask(call){const {mech,fits}=book.state;return book.change({fits:{...fits,[mech]:{...fits[mech],call}}})},
    // The end of a duel. Returns the gun that is new on the wall, or null.
    settle({won,rival,prize}){
      const s=book.state,gun=won&&prize&&has(known.guns,prize)&&known.guns[prize].home!==null&&!s.won.includes(prize)?prize:null
      book.change({won:gun?[...s.won,gun]:s.won,beaten:won&&rival?[...s.beaten,rival]:s.beaten,
        record:{won:s.record.won+(won===true),lost:s.record.lost+(won===false)}})
      return gun
    }}
  return book
}

// What arena.start() takes. A rival leaves out what its mech has no place for.
export function seat(rival,known){
  const {id,name,mech,support,call}=rival,room=fitsOf(known.mechs.find(m=>m.id===mech),known)
  return {id:mech,name,pilot:{...rival},support:support.filter(s=>room.includes(s)),call,rival:id}
}
export const setupOf=({mech,rival,fits},known)=>({entrance:true,entries:[{id:mech,pilot:'player',...fits[mech]},seat(known.rivals.find(r=>r.id===rival),known)]})

const kmh=n=>Math.round(n*3.6)
// Everything that the fitting screen says, ready to print.
export function sheetOf({mech:id,rival,fits,won,beaten},known){
  const {mechs,guns,systems,rivals}=known,mech=mechs.find(m=>m.id===id),{support,call}=fits[id],allowed=fitsOf(mech,known)
  const armour=Object.values(mech.zones).reduce((n,z)=>n+z.hp,0)
  return {
    mech:{id,name:mech.name,line:mech.blurb},
    facts:[['Weight',Math.round((mech.chassis.mass??1)*40),'t'],['Top speed',kmh(mech.chassis.boost),'km/h'],['Armour',Math.round(armour),'']],
    weapons:[...new Set(Object.values(mech.weapons).map(w=>w.name))],
    guns:callsOf(mech,won,known).map(g=>({...guns[g],on:g===call,won:guns[g].home!==null})),
    systems:Object.entries(systems).map(([s,of])=>({id:s,...of,fits:allowed.includes(s),on:support.includes(s)})),
    rivals:rivals.map(({id:r,name,mech:m,line})=>({id:r,name,line,mech:mechs.find(x=>x.id===m).name,on:r===rival,beaten:beaten.includes(r)}))
  }
}
