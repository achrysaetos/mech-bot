// One box or machine of the armory on its own: in the crew's hands, on the floor, on a wall of the garage.
// Its frame is that of its seat: the origin is where it is bolted on, +y points away from the mech and +z to the front.
import {MechView} from '../mech/view.js'
import {Drive} from '../mech/drive.js'
import {defineMech} from '../mech/blueprint.js'
import {palette} from '../mech/palette.js'
import {bolted} from '../mech/support.js'
import {ARENA} from '../arsenal/view.js'
import {MACHINES, SYSTEM_BOXES, CHARGES} from './boxes.js'

const O=[0,0,0],made=new Map(),boxOf=id=>MACHINES[id]??SYSTEM_BOXES[id]
// A blueprint that is nothing but the box, or null when the armory has none of that name.
export function pieceMech(id){
  if(!boxOf(id))return null
  if(!made.has(id))made.set(id,blueprint(id))
  return made.get(id)
}
function blueprint(id){
  const {name,shots,...box}=boxOf(id),{parts,joints,signals,heats,zones,mounts}=bolted(id,box,{joint:'seat',at:O},box.charge?CHARGES[id]:0)
  return defineMech({id:'box-'+id,name,height:2,finishes:{...palette,...ARENA},joints:{seat:{at:O},...joints},signals,heats,mounts,
    // Its frame is that of its seat, so dust that climbs from the floor would cover all of it.
    weather:{dust:.25},parts:Object.fromEntries(Object.entries(parts).map(([name,{draw,zone,hit,...row}])=>[name,row])),
    zones:{[id]:{...zones[id],vital:true,parts:Object.keys(parts)}},hit:Object.entries(parts).flatMap(([part,{hit=[]}])=>hit.map(v=>({zone:id,part,...v}))),chassis:{walk:1,radius:1},
    shots:{main:[215,18,2.9,[0,.6,0],3.4],front:[180,6,2.6,[0,.6,0],3.2],back:[35,18,2.9,[0,.6,0],3.4],upper:[215,50,2.9,[0,.6,0],3.4],head:[120,14,2.6,[0,.6,0],3.2],legs:[-90,4,2.6,[0,.6,0],3.2],...shots},
    build(f){for(const [name,{draw}] of Object.entries(parts))draw(f.part(name))}})
}
// {root,view,materials,pose(cues,seconds),dispose()}. Give `view` to pipeline.adopt(). `cues` are what moves it, see
// src/combat/workings.js, such as {'flush.valve':1}.
export function pieceView(id,{detail='fight'}={}){
  const mech=pieceMech(id),view=new MechView(mech,{detail}),drive=new Drive(mech)
  const pose=(cues={},time=drive.time)=>{Object.assign(drive.cues,cues);drive.time=time;drive.pose();view.apply(drive,{world:false})}
  pose()
  return {id,view,root:view.root,materials:view.materials,pose,dispose:()=>view.dispose()}
}
