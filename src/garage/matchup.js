// What the words on an item mean against one mech. An item says in plain words what it is good against and what beats
// it. This finds the words that are true of a mech: of its size, its speed, how far it fights from, and what it
// carries. Needs no browser. A word that is not in the list below is still shown, but never marked.

const KMH=3.6
// {slow,fast,light,big,heavier,far,close} and `has(id,...)`, from the numbers of a mech in its loadout. `mine` is the mech it meets.
export function nature(mech,mine=mech){
  const {chassis,pilot,loadout}=mech,speed=chassis.boost*KMH,[near,far]=pilot?.range??[20,60],carried=new Set(Object.values(loadout))
  return {slow:speed<56,fast:speed>70,light:chassis.mass<.9,big:chassis.mass>1.3,heavier:chassis.mass>mine.chassis.mass*1.05,far:near>=45,close:far<=45,has:(...ids)=>ids.some(id=>carried.has(id))}
}
const FLYING=['rockets','rack','swarm'],BURSTS=['siege','grenades','howitzers','mortars']
const WORDS=[
  [/\bslow mech/,m=>m.slow],[/\bfast mech|\brunner/,m=>m.fast],[/\blight mech/,m=>m.light],[/\bbig mech/,m=>m.big],[/\bheavier mech/,m=>m.heavier],
  [/\bsniper|\bcamper|stays put|in cover/,m=>m.far],[/^distance/,m=>m.far],[/\brushes|\brusher|\bchaser|gets close|pushing/,m=>m.close],
  [/\bshield\b/,m=>m.has('shield')],[/^bricks/,m=>m.has('bricks')],[/^(fresh |thick )?armor$/,m=>m.has('heavy','bricks')],
  [/\brockets?\b/,m=>m.has('siege',...FLYING)],[/\bmissiles?\b/,m=>m.has(...FLYING)],[/\bgrenades?\b/,m=>m.has('grenades')],[/\bmortar/,m=>m.has('mortars')],
  [/\bexplodes/,m=>m.has(...FLYING,...BURSTS)],[/\brailgun/,m=>m.has('rail')],[/\bheavy cannon/,m=>m.has('pike')],[/\bbazooka/,m=>m.has('siege')],[/\bshotgun/,m=>m.has('breach')],
  [/\blasers?\b/,m=>m.has('cutter')],[/\bplasma/,m=>m.has('plasma')],[/\bflames?\b|\bflamethrower/,m=>m.has('flamethrower','napalm')],
  [/\bmachine guns?\b/,m=>m.has('machinegun','rotary','smg')],[/\bbullets\b/,m=>m.has('machinegun','rotary','smg','autocannon')],
  [/\bflak/,m=>m.has('flak')],[/\bsmoke/,m=>m.has('smoke')],[/\bdrones?\b/,m=>m.has('drones')],[/\bleap(ers?| jets)/,m=>m.has('leapjets')]
]
// 'slow mechs, worn parts' as [{text,hit}]. `hit` is true for what fits this mech.
export function phrases(text,mech,mine){
  const is=nature(mech,mine)
  return text.split(/,(?!\s*(?:or|and) )\s*/).filter(Boolean).map(t=>({text:t[0].toUpperCase()+t.slice(1),hit:WORDS.some(([word,test])=>word.test(t)&&test(is))}))
}
