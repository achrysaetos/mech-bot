// The boxes of the support systems, drawn once for every mech: smoke canisters, an interceptor turret,
// reactive bricks and the flaps of a heat vent. A mech says where they sit with `support` in its
// blueprint, and biped() adds their parts, joints, zones and hit volumes. Guide: src/mechs/README.md
// The boxes that only the armory hands out are drawn in ../armory/boxes.js, and sit where ../armory/seats.js says.
import {frameOf, place, direct} from './blueprint.js'
import {O} from './forge.js'
import {slab} from './plating.js'
import {CHARGES, MACHINES, SYSTEM_BOXES, WORKS} from '../armory/boxes.js'
import {SEATS} from '../armory/seats.js'

const {PI,sin,cos}=Math
const HP={smoke:60,interceptor:70,brick:22}
const SYSTEMS=['smoke','bricks','interceptor','flush','mines','sounder']
const OVER=1.1                      // metres that a brick may lie inside the hit volume of the hull and still be struck first
const TURN=.3,PITCH=.36                                  // heights of the turret's two joints
const CELLS=[...Array(8)].map((_,i)=>[(i%2?-1:1)*.3+(i&2?.082:-.082),i&4?-.082:.082])
const PIVOT=[0,.2,-.24]                                   // the launcher rocks on this axle
const TUBES=[-1,0,1].map(k=>({at:[k*.215,.5,.03],turn:[-.6,k*.16,0]}))

// ---- Smoke: three canisters in open tubes ----
function base(f,{side}){
  f.pad('frame',[0,.045,-.02],.66,.09,.74,.03,.014)
  for(const x of [-.25,.25])for(const z of [-.31,.27])f.face([x,.09,z],'y').bolt(0,0,0,.034)
  f.hull('graphite','y',[[.09,0,-.24,.5,.26,.05],[.2,0,-.25,.4,.2,.05]],.02)
  for(const s of [-1,1])f.face([s*.2,PIVOT[1],PIVOT[2]],'x',s).disk('nickel',[0,0,0],'z',.075,.1,.012,20)
  if(side)bracket(f,.3,side)
}
function rack(f){
  f.hull('graphite','y',[[.19,0,-.2,.3,.3,.04],[.36,0,-.25,.56,.28,.06],[.5,0,-.27,.46,.2,.05]],.02)
  f.face([0,.25,-.385],'z',-1).grille(O,.4,.2,4,'mid',.04)
  for(const s of [-1,1]){
    const c=f.flip(s)
    c.plate('armor','x',[[-.37,.08],[-.37,.4],[-.2,.82],[.02,.9],[.36,.68],[.4,.46],[.22,.08]],.31,.36,.016)
    c.panel('light',[[-.29,.16],[-.29,.38],[-.15,.7],[.02,.77],[.27,.61],[.3,.44],[.17,.16]],.35,.385,.02,.02,.01,'x')
    const g=c.face([.386,.36,-.03],'x')
    g.slash(-.13,.02,0,.045,.15,'ivory',3)
    for(const [x,y] of [[-.21,.24],[.19,-.15],[.2,-.02]])g.bolt(x,y,0,.026)
  }
  f.at([0,.86,-.07],[.18,0,0]).pad('frame',O,.6,.05,.13,.016,.01)
  f.at([0,.89,-.07],[.18,0,0]).pad('signal',O,.2,.022,.045,.008,.004)
  for(const {at,turn} of TUBES){
    const t=f.at(at,turn)
    t.hoop('mid',[0,0,.02],'z',.106,.088,.58,.008,26)
    t.disk('gap',[0,0,-.2],'z',.09,.05,.006,24)
    t.hoop('nickel',[0,0,.29],'z',.114,.087,.05,.01,28)
    t.hoop('dark',[0,0,.05],'z',.115,.1,.1,.008,26)
    t.disk('frame',[0,0,-.3],'z',.095,.1,.016,24)
    t.hose('rubber',[[0,-.02,-.34],[0,-.08,-.42],[0,-.2,-.4],[0,-.28,-.3]],.026)
  }
}
const canister=i=>f=>{
  const t=f.at(TUBES[i].at,TUBES[i].turn)
  t.turn('ivory',O,'z',[[.03,-.16],[.081,-.15],[.081,.32],[.074,.35],[.03,.352]],24)
  t.hoop('amber',[0,0,.33],'z',.0835,.07,.036,.006,24)
  t.turn('dark',O,'z',[[.052,.34],[.052,.385],[.03,.41],[.008,.412]],20)
}
// Two arms to the body, for a box that hangs beside a hip. They reach to -x, or as far round from there as `side` says.
function bracket(box,y,side){
  const f=side===true?box:box.at(O,[0,side,0])
  for(const z of [-.2,.2]){
    f.hull('frame','x',[[-.72,z,y+.16,.12,.24,.04],[-.5,z,y+.1,.12,.2,.04],[-.33,z,y,.14,.3,.04]],.014)
    f.disk('bronze',[-.7,y+.16,z],'z',.075,.17,.012,20)
  }
}

// ---- Interceptor: a ring, a yoke with a radar, and two blocks of four cells ----
function ring(f,{side}){
  f.pad('frame',[0,.04,0],.74,.08,.74,.12,.016)
  f.turn('armor',O,'y',[[.3,.05],[.36,.09],[.36,.19],[.32,.24],[.2,.25]],44)
  f.hoop('bronze',[0,.255,0],'y',.34,.24,.05,.01,44)
  for(let i=0;i<10;i++){const a=i*PI/5;f.face([.335*sin(a),.215,.335*cos(a)],'y').bolt(0,0,0,.022)}
  f.hull('graphite','y',[[.06,0,-.39,.34,.14,.04],[.24,0,-.38,.3,.1,.03]],.014)
  f.hose('rubber',[[.12,.14,-.44],[.24,.1,-.46],[.36,.06,-.34]],.03)
  if(side)bracket(f,.1,side)
}
function yoke(f){
  f.disk('graphite',[0,.02,0],'y',.33,.08,.018,44)
  f.disk('nickel',[0,.065,0],'y',.27,.02,.006,40)
  f.hull('armor','y',[[.06,0,-.02,.2,.5,.05],[.26,0,-.02,.2,.46,.06],[.44,0,-.05,.19,.32,.05],[.52,0,-.07,.16,.22,.04]],.018)
  f.disk('nickel',[0,PITCH,0],'x',.085,.27,.012,28)
  for(const s of [-1,1])f.face([s*.101,.2,.08],'x',s).bolt(0,0,0,.026)
  // The search radar, with its feed and two lamps.
  f.link('frame',[0,.5,-.08],[0,.6,-.03],.05,.008,16)
  const r=f.at([0,.68,.03],[-.16,0,0])
  slab(r,'graphite',[[-.2,-.09],[-.13,-.15],[.13,-.15],[.2,-.09],[.2,.09],[.13,.15],[-.13,.15],[-.2,.09]],{t:.09,c:.03})
  for(let i=-2;i<=2;i++)for(const y of [-.06,0,.06])r.pad('mid',[i*.062,y,.004],.044,.042,.02,.008,.004)
  r.face([0,0,-.1],'z',-1).grille(O,.24,.18,4,'mid',.03)
  for(const s of [-1,1])r.disk('hot',[s*.165,.105,0],'z',.016,.03,.003,12)
}
function block(f){
  f.disk('frame',O,'x',.07,.34,.01,24)
  for(const s of [-1,1]){
    const c=f.flip(s).at([.3,0,0])
    c.hull('light','z',[[-.3,0,0,.26,.28,.06],[-.24,0,0,.34,.36,.07],[.24,0,0,.34,.36,.07]],.016)
    c.pad('dark',[0,0,.26],.32,.34,.06,.06,.01)
    for(const x of [-.082,.082])for(const y of [-.082,.082])c.hoop('mid',[x,y,.3],'z',.072,.057,.05,.006,22)
    const o=c.face([.171,0,-.02],'x')
    o.panel('armor',[[-.19,-.12],[-.19,.07],[-.13,.12],[.19,.12],[.19,-.07],[.13,-.12]],-.02,.014,.014,.012,.006)
    o.slash(-.1,0,.014,.03,.12,'ivory',2);o.grille([.08,0,.018],.13,.14,3,'mid',.02)
    c.face([0,.182,0],'y').warning([-.02,0,.001],.7)
    c.face([0,0,-.31],'z',-1).grille(O,.18,.18,3,'mid',.03)
    c.disk('bronze',[-.176,0,0],'x',.1,.04,.006,24)
  }
}
const dart=i=>f=>f.at([...CELLS[i],0]).turn('ivory',O,'z',[[.02,-.1],[.052,-.09],[.052,.3],[.044,.34],[.016,.372]],16)

// ---- Reactive bricks: a tile on studs that stay behind ----
const TILE=[[-.36,-.17],[-.29,-.23],[.29,-.23],[.36,-.17],[.36,.17],[.29,.23],[-.29,.23],[-.36,.17]]
const tile=i=>f=>{
  const g=f.at([0,0,.26])
  slab(g,'armor',TILE,{t:.18,c:.055})
  g.panel('light',[[-.25,-.1],[-.2,-.14],[.2,-.14],[.25,-.1],[.25,.1],[.2,.14],[-.2,.14],[-.25,.1]],-.03,.012,.014,.02,.007)
  g.code(-.13,0,.013,.17,'ivory',String(i+1))
  g.slash(.05,0,.013,.042,.17,'amber',3)
  for(const x of [-.295,.295])g.bolt(x,0,-.016,.028)
  for(const x of [-.2,.2])f.hoop('nickel',[x,.245,.16],'x',.045,.026,.03,.006,16)
}
const studs=seats=>f=>{
  for(const {at,turn=O,scale=1} of seats){
    const g=f.at(at,turn,[scale,scale,scale])
    g.pad('dark',[0,0,.006],.66,.42,.03,.06,.008)
    for(const y of [-.12,.12])g.pad('frame',[0,y,.028],.6,.055,.03,.012,.006)
    for(const x of [-.25,.25])for(const y of [-.12,.12])g.disk('nickel',[x,y,.05],'z',.03,.05,.006,12)
    // Posts down into the armour, because the hull under a flat tile is rarely flat.
    for(const x of [-.2,.2])g.disk('frame',[x,0,-.16],'z',.07,.34,.012,16)
  }
}

// ---- Heat vent: two flaps over a radiator that glows ----
function radiator(f){
  f.border('frame',[[-.42,-.4],[-.34,-.48],[.34,-.48],[.42,-.4],[.42,.4],[.34,.48],[-.34,.48],[-.42,.4]],-.05,.09,.075,.012)
  f.pad('gap',[0,0,-.02],.76,.88,.05,.06,.006)
  for(let i=0;i<7;i++){
    const y=(i-3)*.115
    f.pad('hot',[0,y,.012],.6,.03,.02,.008,.004)
    f.at([0,y+.057,.03],[-.5,0,0]).pad('dark',O,.64,.02,.09,.006,.004)
  }
  for(const x of [-.38,.38])for(const y of [-.36,.36])f.bolt(x,y,.09,.024)
}
const flap=k=>f=>{
  // Drawn from its hinge: k is 1 for the upper flap, which hangs down, and -1 for the lower one.
  f.disk('nickel',O,'x',.03,.74,.006,14)
  const g=f.at([0,-k*.2,.04],[0,0,k>0?0:PI])
  slab(g,'armor',[[-.35,-.19],[-.35,.17],[-.31,.2],[.31,.2],[.35,.17],[.35,-.19]],{t:.05,c:.02,back:.02})
  g.grille([0,.02,.004],.44,.2,3,'mid',.02)
  for(const x of [-.29,.29])g.bolt(x,-.12,0,.022)
}

// A box of the armory in its seat, with its charges and whatever moves on it: the rows of a blueprint. The format is in ../armory/boxes.js.
export function bolted(id,{hp,hit,draw,charge,on,moves={},mount,signals={},heats={},jets=[]},s,full=0){
  const {joint,at,turn=O,mirror=false,scale:k=1}=s,row={at,turn,mirror,scale:[k,k,k]},frame=frameOf(row),way=axis=>direct(frame,[+(axis==='x'),+(axis==='y'),+(axis==='z')])
  const own={...row,zone:id},name=part=>part?id+'.'+part:id,charges=Array.from({length:full},(_,i)=>id+'#'+i)
  const out={parts:{[id]:{joint,...own,draw:f=>draw(f,s),hit}},joints:{},zones:{[id]:{hp,sheds:true}},mounts:mount?{[id]:{...mount,part:name(mount.part)}}:{},signals,charges,
    heats:Object.fromEntries(Object.entries(heats).map(([part,signal])=>[name(part),signal])),jets:jets.map(j=>({...j,part:name(j.part)}))}
  for(const [move,{at,turn:by,slide,on,draw,hit}] of Object.entries(moves)){
    const [axis,gains]=Object.entries(by??{})[0]??[],to=place(frame,at),push={x:{},y:{},z:{}}
    for(const [axis,row] of Object.entries(slide??{}))way(axis).forEach((n,i)=>{for(const [signal,gain] of Object.entries(row))push['xyz'[i]][signal]=(push['xyz'[i]][signal]||0)+gain*n*k})
    out.joints[name(move)]={parent:on?name(on):joint,at:to,...slide&&{move:push},...axis&&{spin:{axis:way(axis).map(n=>mirror?-n:n),by:gains}}}
    out.parts[name(move)]={joint:name(move),...own,at:to,draw,hit}
  }
  charges.forEach((part,i)=>out.parts[part]={...own,joint:on?name(on):joint,...on&&{at:out.parts[name(on)].at},draw:charge(i)})
  return out
}

const LIMIT={box:'joint at turn mirror scale side',smoke:'joint at turn mirror scale side',interceptor:'joint at mirror scale side',brick:'joint at turn scale',vent:'joint at turn scale'}
// Turn the `support` of a blueprint into parts, joints, zones and mounts.
export function equip(spec){
  if(!spec.support)return spec
  const support={...SEATS[spec.id],...spec.support}
  const fail=message=>{throw Error('Mech '+spec.id+': support '+message)}
  // `pack` are the systems that this mech has boxes for: the usual three, or those of its fit.
  const seats=SYSTEMS.filter(id=>id==='bricks'?support.bricks?.length:support[id]),pack=support.pack??seats.filter(id=>!SYSTEM_BOXES[id]),packed=id=>pack.includes(id)
  const {carry,pack:_,machine,frame:back,vents=[],...boxes}=support,hidden={},works={}
  const added={parts:{},joints:{},zones:{},mounts:{},signals:{},heats:{},jets:[]},{parts,joints,zones,mounts,signals,heats,jets}=added
  for(const key of Object.keys(boxes))if(!SYSTEMS.includes(key))fail('has no '+key+'. It takes carry, vents, frame, '+SYSTEMS.join(', '))
  const smoke=packed('smoke')&&support.smoke,interceptor=packed('interceptor')&&support.interceptor,bricks=packed('bricks')&&support.bricks||[]
  const seat=(kind,s)=>{
    if(!s)fail('has no seat for '+kind)
    for(const key of Object.keys(s))if(!LIMIT[kind].split(' ').includes(key))fail(kind+' has no '+key+'. It takes '+LIMIT[kind])
    if(!s.joint||s.at?.length!==3)fail(kind+' needs a joint and at:[x,y,z] in model coordinates')
    const {joint,at,turn=O,mirror=false,scale:k=1}=s,row={at,turn,mirror,scale:[k,k,k]}
    return {...row,joint,row,frame:frameOf(row),up:(...p)=>place(frameOf(row),p)}
  }
  if(smoke){
    const {joint,row,frame,up}=seat('smoke',smoke),own={joint:'rack',...row,zone:'smoke'}
    zones.smoke={hp:HP.smoke,sheds:true}
    joints.rack={parent:joint,at:up(...PIVOT),spin:{axis:direct(frame,[1,0,0]),by:{'smoke.recoil':-.5}}}
    parts.smoke={...own,joint,draw:f=>base(f,smoke),hit:[{box:[[0,.46,0],[.76,.94,.84]]}]}
    parts.rack={...own,draw:rack}
    TUBES.forEach(({at,turn},i)=>{
      parts['canister'+i]={...own,draw:canister(i)}
      mounts['canister'+i]={part:'canister'+i,at:[at[0],at[1]+.36*sin(.6),at[2]+.36*cos(.6)],dir:[sin(turn[1])*cos(.6),sin(.6),cos(turn[1])*cos(.6)]}
    })
    hidden.smoke=TUBES.map((_,i)=>'canister'+i)
  }
  if(interceptor){
    const {joint,row,up}=seat('interceptor',interceptor),own={...row,zone:'interceptor'}
    const head=up(0,TURN,0),axis=up(0,TURN+PITCH,0)
    zones.interceptor={hp:HP.interceptor,sheds:true}
    joints.turret={parent:joint,at:head,turn:{y:{'guard.yaw':1}}}
    joints.cells={parent:'turret',at:axis,turn:{x:{'guard.pitch':1,'guard.recoil':-.06}},move:{z:{'guard.recoil':-.07}}}
    parts.interceptor={joint,...own,draw:f=>ring(f,interceptor),hit:[{box:[[0,.14,0],[.76,.28,.8]]}]}
    parts.turret={joint:'turret',...own,at:head,draw:yoke,hit:[{box:[[0,.55,0],[.4,.55,.3]]}]}
    parts.cells={joint:'cells',...own,at:axis,draw:block,hit:[{box:[[0,0,0],[.96,.38,.66]]}]}
    CELLS.forEach((_,i)=>parts['dart'+i]={joint:'cells',...own,at:axis,draw:dart(i)})
    mounts.interceptor={part:'cells',at:[0,0,.36]}
    hidden.interceptor=CELLS.map((_,i)=>'dart'+i)
  }
  if(bricks.length){
    bricks.forEach((b,i)=>{
      const {joint,row}=seat('brick',b),zone='brick'+i
      zones[zone]={hp:HP.brick,sheds:true,over:OVER}
      // A little wider than the tile, so that no gap between two of them lets a shot through.
      parts[zone]={joint,...row,zone,draw:tile(i),hit:[{box:[[0,0,.12],[.86,.6,.3]]}]}
    })
    parts.studs={joint:bricks[0].joint,at:O,draw:studs(bricks)}
    if(bricks.some(b=>b.joint!==bricks[0].joint))fail('bricks all hang from one joint')
  }
  const bolt=(id,box,s,full)=>{
    seat('box',s)
    const {charges,...more}=bolted(id,box,s,full)
    for(const what in added)Array.isArray(added[what])?added[what].push(...more[what]):Object.assign(added[what],more[what])
    if(charges.length)hidden[id]=charges
  }
  for(const [id,box] of Object.entries(SYSTEM_BOXES))if(packed(id))bolt(id,box,support[id],box.charge?CHARGES[id]:0)
  if(machine){bolt('machine',MACHINES[machine],back);works.machine={part:'machine',at:[0,.4,0],...WORKS[machine]}}
  vents.forEach((v,n)=>{
    const {joint,row,frame}=seat('vent',v),axis=direct(frame,[1,0,0])
    parts['vent'+n]={joint,...row,draw:radiator}
    for(const [side,k] of [['Up',1],['Low',-1]]){
      const name='flap'+side+n,at=place(frame,[0,k*.41,.06])
      joints[name]={parent:joint,at,spin:{axis,by:{vent:-k*1.2}}}
      parts[name]={joint:name,...row,at,draw:flap(k)}
    }
  })
  for(const [what,mine] of Object.entries({parts,joints,zones,mounts}))for(const name of Object.keys(mine))if(spec[what]?.[name])fail('uses the name '+name+', which is already in '+what)
  const fits=SYSTEMS.filter(id=>packed(id)&&seats.includes(id))
  return {...spec,...Object.keys(works).length&&{works:{...spec.works,...works}},signals:{...spec.signals,...signals},heats:{...spec.heats,...heats},jets:[...spec.jets??[],...jets],parts:{...spec.parts,...parts},joints:{...spec.joints,...joints},zones:{...spec.zones,...zones},mounts:{...spec.mounts,...mounts},
    support:{carry:carry||fits.slice(0,2),fits,seats,machine:machine??null,charges:hidden}}
}

// The parts of one system without its charges.
const shellOf=(parts,id)=>id==='bricks'?Object.keys(parts).filter(n=>/^brick\d+$/.test(n)||n==='studs'):id==='smoke'?['smoke','rack']:id==='interceptor'?['interceptor','turret','cells']:Object.keys(parts).filter(n=>n===id||n.startsWith(id+'.'))
// Every part of one system: its box, and the charges in it.
export const boxOf=({parts,support},id)=>[...shellOf(parts,id).filter(n=>n!=='rack'),...support.charges[id]||[]]
// Show what a mech carries and what is left of it. `systems` are the entries of fighter.support, or ids.
export function dress(view,systems){
  const {support,parts}=view.mech
  if(!support)return
  const show=(name,on)=>{if(!view.loose.has(name)&&view.dressed?.[name]!==on){(view.dressed||={})[name]=on;view.hide(name,!on)}}
  for(const id of support.fits){
    const s=systems.find(s=>(s.id||s)===id),left=s?.left??Infinity
    // A brick is a zone of its own. A part of a box can have the name of a zone that is something else.
    for(const name of shellOf(parts,id))show(name,!!s&&!(id==='bricks'?s.f?.zones[name]?.lost:s.lost))
    support.charges[id]?.forEach((name,i)=>show(name,!!s&&i<left))
  }
}
