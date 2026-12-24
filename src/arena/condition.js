// What damage is called: every piece of machinery at each stage, every armour plate, and the core. The display, the
// calls about the rival and the break between the rounds all take their words from here. No browser.
import {are, partName, plain, single, workName} from './names.js'
import {SIDES} from '../mech/works.js'

const {abs,min}=Math,capital=s=>s[0].toUpperCase()+s.slice(1)
// For each kind: its name, what the pilot is told once it is worn, failing and dead, and what a gunner on the other side
// can see of it once it is failing and dead. In the last two, * is the name with its side.
const WORKS={
  hip:['hip',['stiff','dragging','locked'],['* is going','* is locked']],
  knee:['knee',['loose','slipping','gone'],['* is going','* is gone']],
  ankle:['ankle',['loose','twisting','broken'],['* is twisting','* is broken']],
  shoulder:['shoulder',['stiff','sticking','dead'],['* sticks','* is dead']],
  elbow:['elbow',['loose','shaking','broken'],['* shakes','* is broken']],
  motor:['mount',['stiff','sticking','stuck'],['* sticks','* is stuck']],
  barrel:['barrel',['slightly bent','bent','bent badly'],['* is bent','* is bent badly']],
  feed:['loader',['slow','jamming','broken'],['* is jamming','* is broken']],
  tubes:['',['sticking','half blocked','mostly blocked'],['* half blocked','* mostly blocked']],
  reactor:['reactor',['running hot','stuttering','dying'],['Its reactor stutters','Its reactor is dying']],
  cooling:['radiator',['leaking','holed','dead'],['Its radiator is holed','Its radiator is dead']],
  thruster:['thruster',['weak','coughing','dead'],['* coughs','* is dead']],
  gyro:['gyro',['drifting','tumbling','dead'],['It can hardly balance','Its gyro is dead']],
  optics:['sensors',['blurred','failing','blind'],['Its sensors are failing','It is half blind']]
}
const PLATES={front:'plate',side:'side plate',rear:'back plate',top:'top plate'}
const WHERE={front:'in front',side:'at the side',rear:'at the back',top:'on top'}
const CORE=['holds','cracked','breached','going'],LEFT=[.72,.45,.2]    // shares of its health above which the core has each word but the last
const THIN=.4,WEAK=.25                                                 // a plate below this share is cracked, a part below this is about to break

// How close a mech is to going down: 0 holds, 1 cracked, 2 breached, 3 going.
export const coreLevel=f=>LEFT.filter(n=>f.health<=n).length
export const coreWord=f=>f.alive?CORE[coreLevel(f)]:'gone'
const listed=words=>words.length<2?words.join(''):words.slice(0,-1).join(', ')+' and '+words.at(-1)

const row=({spec:{kind,weapons}},f)=>WORKS[kind==='feed'&&f.mech.weapons[weapons[0]].kind==='missile'?'tubes':kind]
const called=(f,w)=>workName(f.mech,w.id,row(w,f)[0])
// The way that a bent barrel throws its shots.
const aside=({bent})=>{const [x,y]=bent??[1,0];return abs(x)>=abs(y)?x>0?'left':'right':y>0?'high':'low'}
const state=(w,f)=>row(w,f)[1][w.stage-1]
// The same as a sentence without its end: 'left knee is slipping', 'sensors are blind'.
export const says=(f,w)=>{const name=called(f,w);return `${name} ${are(name)} ${state(w,f)}`}
const carried=(f,z)=>!f.stowed.has(z.name),brick=z=>/^brick/.test(z.name)
const open=z=>z.plate?SIDES.filter(s=>z.whole[s]&&z.plate[s]<=0):[]
const plateName=(f,zone,side)=>f.mech.zones[zone].vital?({front:'chest plate',rear:'back plate'})[side]??'chest '+PLATES[side]:single(partName(f.mech,zone).toLowerCase())+' '+PLATES[side]

// Everything that is wrong with a mech, the worst first: {id, text, stage, seen}. `seen` is what a gunner would call out, or
// nothing where nothing shows from outside. In `zone` only what is wrong with that part.
export function faults(f,zone=null){
  const list=[]
  for(const z of Object.values(f.zones)){
    if(zone&&z.name!==zone||!carried(f,z)||brick(z))continue
    const name=partName(f.mech,z.name)
    if(z.lost){if(!f.mech.zones[z.name].sheds)list.push({id:z.name,zone:z.name,stage:3.2,text:name+' dead',seen:name+' is dead'});continue}
    if(!z.vital&&z.hp<z.max*WEAK)list.push({id:z.name,zone:z.name,stage:2.6,text:name+' about to break',seen:name+' is about to break'})
    for(const w of f.inside(z.name)){
      if(!w.stage)continue
      const name=capital(called(f,w)),seen=row(w,f)[2][w.stage-2]
      list.push({id:w.id,zone:z.name,stage:w.stage+.1*w.wear,text:name+' '+state(w,f)+(w.spec.kind==='barrel'&&w.stage>1?', shoots '+aside(w):''),seen:seen?.replace('*',name)})
    }
    for(const side of open(z)){const text=capital(plateName(f,z.name,side))+' gone';list.push({id:z.name+' '+side,zone:z.name,side,stage:z.vital?1.9:1.7,text,seen:text})}
  }
  const level=coreLevel(f)
  if(!zone&&level>1&&f.alive)list.push({id:'core',zone:'core',stage:level+1,text:'Core '+CORE[level],seen:'Its core is '+CORE[level]})
  return list.sort((a,b)=>b.stage-a.stage)
}
// What does not work any more, by name: 'left knee, radiator, chest plate and 2 more', or 'nothing'. For the break and the result.
export function broken(f,most=3){
  // Its own gun counts as put away once it is shot off.
  const gone=Object.values(f.zones).filter(z=>z.lost&&(carried(f,z)||z.name===f.hand?.home)&&!brick(z)&&!/^drone\d/.test(z.name)).map(z=>partName(f.mech,z.name).toLowerCase())
  const works=Object.values(f.works).filter(w=>w.stage>1&&!f.zones[w.zone].lost&&!f.stowed.has(w.zone)).sort((a,b)=>b.wear-a.wear).map(w=>called(f,w))
  const plates=Object.values(f.zones).filter(z=>!z.lost&&carried(f,z)).flatMap(z=>open(z).map(side=>plateName(f,z.name,side)))
  const all=[...new Set([...gone,...works,...plates])],more=all.length-most
  return all.length?more>1?all.slice(0,most).join(', ')+' and '+more+' more':listed(all):'nothing'
}
// One part in a few words, such as "Armour open in front, knee slipping", or '' for one that is whole.
export function condition(f,zone){
  const z=f.zones[zone],bare=open(z),inside=f.inside(zone).filter(w=>w.stage).sort((a,b)=>b.wear-a.wear)[0]
  if(z.lost)return 'Destroyed'
  const thin=z.plate&&min(...SIDES.map(s=>z.whole[s]?z.plate[s]/z.whole[s]:1))<THIN
  const words=[...bare.length?['armour '+(bare.length>2?'gone':'open '+listed(bare.map(s=>WHERE[s])))]:thin?['armour cracked']:[],
    ...!z.vital&&z.hp<z.max*WEAK?['about to break']:inside?[(row(inside,f)[0]+' '+state(inside,f)).trim()]:[]]
  return words.length?capital(words.join(', ')):''
}
// The same as it shows from the side that a shot would meet: "Armour open, knee slipping". `open` is true where a shot from
// there gets in. What is only worn cannot be seen.
export function outlook(f,zone,side){
  const z=f.zones[zone];if(z.lost)return {text:'Dead',open:false}
  const left=s=>z.plate&&z.whole[s]?z.plate[s]/z.whole[s]:1,bare=open(z),inside=f.inside(zone).filter(w=>w.stage>1).sort((a,b)=>b.wear-a.wear)[0],here=left(side)<=0
  const words=[here?'armour open':bare.length?'armour open '+WHERE[bare[0]]:left(side)<THIN?'armour cracked':'',
    !z.vital&&z.hp<z.max*WEAK?'about to break':inside?(row(inside,f)[0]+' '+state(inside,f)).trim():''].filter(Boolean)
  return {text:words.length?capital(words.join(', ')):'',open:here}
}
// What an event means for the mech it happened to, in one short line: as its own pilot hears it, and as its rival's gunner
// calls it out. Null for what neither has to be told, or what the display shows in its place.
export function news(e,f){
  const knee=()=>(e.leg==='L'?'left':'right')+' knee gave way'
  if(e.type==='zone'){
    const spec=f.mech.zones[e.zone];if(spec.vital||e.along||/^brick/.test(e.zone))return null
    const text=partName(f.mech,e.zone)+(spec.sheds?' gone':' dead');return {own:text,seen:text}
  }
  if(e.type==='breach'){const text=capital(plateName(f,e.zone,e.side))+' gone';return {own:text,seen:text}}
  if(e.type==='buckle')return {own:capital(knee()),seen:'Its '+knee()}
  if(e.type==='stick'){const at=partName(f.mech,e.on.zone).toLowerCase();return {own:'Charge on your '+at,seen:'Charge on its '+at}}
  if(e.type==='stutter')return {own:'Reactor cut out',seen:'Its thrusters cut out'}
  if(e.type==='jam')return {seen:`Its ${plain(f.mech.weapons[e.weapon].name)} is jammed`}
  if(e.type==='fail'&&e.stage>1){const w=f.works[e.work],name=capital(called(f,w));return {seen:row(w,f)[2][e.stage-2].replace('*',name)}}
  return null
}
