// Reactive bricks and the flaps of a heat vent, drawn once for every mech, and what a mech shows of its gear. A mech
// says where bricks and vents sit with `support` in its blueprint, and biped() adds their parts, joints, zones and hit
// volumes. Everything else that a mech wears is an item, see src/armory/README.md. Guide: src/mechs/README.md
import {frameOf, place, direct} from './blueprint.js'
import {O} from './forge.js'
import {slab} from './plating.js'

const {PI}=Math
const HP={brick:22}
const OVER=1.1                      // metres that a brick may lie inside the hit volume of the hull and still be struck first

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

const LIMIT='joint at turn scale'
// Turn the `support` of a blueprint into parts, joints, zones and mounts.
export function equip(spec){
  const {support}=spec
  if(!support)return spec
  const fail=message=>{throw Error('Mech '+spec.id+': support '+message)}
  // `loads` comes from src/arsenal/carry.js: the parts of each piece of gear that go one by one as it is used up.
  const {bricks=[],vents=[],loads={},...other}=support,parts={},joints={},zones={}
  if(Object.keys(other).length)fail('has no '+Object.keys(other).join(', ')+'. It takes bricks, vents')
  const seat=(kind,s)=>{
    for(const key of Object.keys(s))if(!LIMIT.split(' ').includes(key))fail(kind+' has no '+key+'. It takes '+LIMIT)
    if(!s.joint||s.at?.length!==3)fail(kind+' needs a joint and at:[x,y,z] in model coordinates')
    const {joint,at,turn=O,scale:k=1}=s,row={at,turn,scale:[k,k,k]}
    return {joint,row,frame:frameOf(row)}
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
  vents.forEach((v,n)=>{
    const {joint,row,frame}=seat('vent',v),axis=direct(frame,[1,0,0])
    parts['vent'+n]={joint,...row,draw:radiator}
    for(const [side,k] of [['Up',1],['Low',-1]]){
      const name='flap'+side+n,at=place(frame,[0,k*.41,.06])
      joints[name]={parent:joint,at,spin:{axis,by:{vent:-k*1.2}}}
      parts[name]={joint:name,...row,at,draw:flap(k)}
    }
  })
  for(const [what,mine] of Object.entries({parts,joints,zones}))for(const name of Object.keys(mine))if(spec[what]?.[name])fail('uses the name '+name+', which is already in '+what)
  return {...spec,parts:{...spec.parts,...parts},joints:{...spec.joints,...joints},zones:{...spec.zones,...zones},
    support:{fits:[...bricks.length?['bricks']:[],...Object.keys(loads)],charges:loads}}
}

// Every part of one piece of gear: its box, and the charges in it.
export const boxOf=({parts},id)=>Object.keys(parts).filter(n=>id==='bricks'?/^brick\d+$/.test(n)||n==='studs':n.split(/[:.]/)[0]===id)
// Show what a mech carries and what is left of it. `systems` are the entries of fighter.support, or ids.
export function dress(view,systems){
  const {mech}=view,{support}=mech
  if(!support)return
  const show=(name,on)=>{if(!view.loose.has(name)&&view.dressed?.[name]!==on){(view.dressed||={})[name]=on;view.hide(name,!on)}}
  for(const id of support.fits){
    const s=systems.find(s=>(s.id||s)===id),left=s?.left??Infinity,charges=support.charges[id]??[]
    // A brick is a zone of its own.
    for(const name of boxOf(mech,id))if(!charges.includes(name))show(name,!!s&&!(id==='bricks'?s.f?.zones[name]?.lost:s.lost))
    charges.forEach((name,i)=>show(name,!!s&&!s.lost&&i<left))
  }
}
