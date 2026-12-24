// A mech whose gear you change while you look at it. To draw a whole mech stops the picture for a moment, so the first
// body stays, and what you put on later is a small body of its own that hangs on the same joints. What is off is
// hidden, and what comes on or goes off travels on the way of its slot.
import {Vector3} from 'three'
import {MechView} from '../mech/view.js'
import {REGIONS} from '../mech/biped.js'
import {ITEMS} from '../armory/index.js'
import {SLOTS} from '../armory/slots.js'

const {min,max,sign}=Math
// The way of each slot: where a thing hangs before it goes home, and how far up it comes from. x points away from the
// body, y up, z forward, in metres.
const WAYS={hand:{from:[2.7,8.5,.2],by:[2.1,.1,.2]},shoulders:{from:[0,8,0],by:[0,1.5,-.2]},back:{from:[0,8.5,-2.4],by:[0,.15,-1.7]},hip:{from:[1.7,8.5,-1.1],by:[1.2,.1,-.6]},armor:{from:[.7,.8,5.5],by:[.1,.05,.8]}}
export const wayOf=slot=>WAYS[slot]??WAYS.hand
const COME=.74,GO=.46,WAIT=.16,HOOK=.68,GAP=.07     // seconds, the share of the way until it hangs before its seat, and from plate to plate
const slow=u=>1-(1-u)**3

// Two drawings of a part are the same when its place and its armour are. A gun that it only draws in a fight is no part of it.
const seen=new WeakMap(),named=new Map(),number=f=>{if(!named.has(f))named.set(f,named.size);return named.get(f)}
function rows(mech){
  if(!seen.has(mech)){
    const {guns={},home}=mech.hand??{},others=new Set(Object.keys(guns).flatMap(id=>id===home?[]:mech.zones[id].parts))
    seen.set(mech,new Map(Object.entries(mech.parts).filter(([n])=>!others.has(n)).map(([n,row])=>{
      const region=n.split('.')[0],art=REGIONS.includes(region)?[mech.armour?.[region],mech.bones?.[region]].map(number):''
      return [n,JSON.stringify(row)+art]
    })))
  }
  return seen.get(mech)
}
// The blueprint of these parts alone, with the painted marks that have their place on them.
const piece=(mech,names)=>({...mech,parts:Object.fromEntries(names.map(n=>[n,mech.parts[n]])),marks:{...mech.marks,emblem:null,place:(mech.marks?.place??[]).filter(m=>names.includes(m.part))},heats:[],support:null,hand:null,piece:{},build:(f,only=names)=>mech.build(f,only)})
// The room that a part takes up on the mech at rest, as its lowest and its highest corner.
const boxes=new WeakMap()
function boxOf(view,name){
  const {geometry}=view.base
  if(!boxes.has(geometry)){
    const {position:{array:p,count},skinIndex:{array:bone,itemSize}}=geometry.attributes,all=view.names.map(()=>({lo:[1/0,1/0,1/0],hi:[-1/0,-1/0,-1/0]}))
    for(let i=0;i<count;i++){const {lo,hi}=all[bone[i*itemSize]];for(let k=0;k<3;k++){const n=p[i*3+k];if(n<lo[k])lo[k]=n;if(n>hi[k])hi[k]=n}}
    boxes.set(geometry,all)
  }
  return boxes.get(geometry)[view.names.indexOf(name)]
}
const round=all=>all.reduce((a,b)=>({lo:a.lo.map((n,k)=>min(n,b.lo[k])),hi:a.hi.map((n,k)=>max(n,b.hi[k]))}))
const centre=({lo,hi})=>lo.map((n,k)=>(n+hi[k])/2)
// The middle of the upper side, where a hook holds it.
const topOf=all=>{const {lo,hi}=round(all);return new Vector3((lo[0]+hi[0])/2,hi[1],(lo[2]+hi[2])/2)}
const same=(a,b)=>a.length===b.length&&a.every((p,i)=>p.view===b[i].view&&p.name===b[i].name)

export class Fitted{
  // `ready(view)` gives a new body its light before it is seen, `carve(view)` makes its thinner bodies, and `changed()` is
  // called when there is one body more or less.
  constructor(mech,{detail='fight',ready=()=>{},carve=()=>{},changed=()=>{}}={}){
    Object.assign(this,{mech,ready,carve,changed,moves:[]})
    this.view=new MechView(mech,{detail});this.root=this.view.root;ready(this.view);carve(this.view)
    this.drawn=new Map([[this.view,rows(mech)]]);this.worn=new Map([...rows(mech).keys()].map(n=>[n,this.view]))
    for(const n of this.view.names)if(!this.worn.has(n))this.view.hide(n)
  }
  get views(){return [...this.drawn.keys()]}
  get busy(){return this.moves.length>0}
  // What hangs on a hook now: {load,at}, the point that the hook holds, in the world.
  get loads(){return this.moves.filter(m=>m.slot!=='armor'&&m.at).map(load=>({load,at:load.at.clone().applyQuaternion(this.root.quaternion).add(this.root.position)}))}
  #parts(slot){
    const now=rows(this.mech),bare=rows(this.mech.wear({...this.mech.loadout,[slot]:null}))
    return [...now.keys()].filter(n=>now.get(n)!==bare.get(n)).map(name=>({view:this.worn.get(name),name}))
  }
  // Where the thing in a slot sits on the mech at rest, or null for a bare one.
  where(slot){const mine=this.#parts(slot);return mine.length?centre(round(mine.map(p=>boxOf(p.view,p.name)))):null}
  // The middle of each of its parts in the world now.
  spots(slot,drive){return this.#parts(slot).map(({view,name})=>drive.locate(this.#anchor(view.mech,name),centre(boxOf(view,name))))}
  refine(detail){for(const v of this.drawn.keys())if(v.detail!==detail){v.refine(detail);this.carve(v)}}
  // Put on what this mech carries, one slot after the other. `still` does it at once.
  wear(mech,{still=false}={}){
    for(const slot of SLOTS){
      const {loadout}=this.mech,want=mech.loadout[slot]
      if((loadout[slot]??null)!==(want??null))this.#change(this.mech.wear({...loadout,[slot]:want}),slot)
    }
    if(still)for(const m of this.moves.splice(0))this.#end(m)
  }
  #change(next,slot){
    const was=rows(this.mech),now=rows(next),off=[...was.keys()].filter(n=>now.get(n)!==was.get(n)),on=[...now.keys()].filter(n=>now.get(n)!==was.get(n))
    const gone=off.map(name=>({view:this.worn.get(name),name})),mass=mech=>ITEMS[mech.loadout[slot]]?.mass??0
    for(const n of off)this.worn.delete(n)
    // What has been drawn before is taken out again.
    const known=n=>[...this.drawn].find(([,has])=>has.get(n)===now.get(n))?.[0],missing=on.filter(n=>!known(n))
    if(missing.length){
      const view=new MechView(piece(next,missing),{detail:this.view.detail})
      this.root.add(view.root);this.drawn.set(view,new Map(missing.map(n=>[n,now.get(n)])));this.ready(view);this.carve(view);this.changed()
    }
    for(const n of on)this.worn.set(n,known(n))
    this.#send(gone,-1,slot,mass(this.mech));this.#send(on.map(name=>({view:this.worn.get(name),name})),1,slot,mass(next))
    this.mech=next
  }
  // `u` runs from 0, out of sight, to 1, in its seat. Something that is under way already turns round where it is.
  #send(parts,way,slot,mass){
    if(!parts.length)return
    const old=this.moves.find(m=>same(m.parts,parts))
    if(old){old.way=way;old.wait=0;return}
    const mine=p=>parts.some(q=>q.view===p.view&&q.name===p.name)
    for(const m of this.moves)m.parts=m.parts.filter(p=>!mine(p))
    this.moves=this.moves.filter(m=>m.parts.length)
    for(const p of parts){
      const {lo,hi}=p.box=boxOf(p.view,p.name),x=(lo[0]+hi[0])/2;p.side=Math.abs(x)<.2?0:sign(x);p.anchor=this.#anchor(p.view.mech,p.name)
      p.view.loose.add(p.name);p.view.hide(p.name,false)
    }
    const hand=slot==='right'||slot==='left',one=parts.reduce((n,p)=>n+p.side,0),middle=hand||slot==='hip'?sign(one)||1:0
    this.moves.push({parts,way,slot,mass,u:way>0?0:1,wait:way>0&&this.moves.length?WAIT:0,middle,last:slot==='armor'?GAP*(parts.length-1):0,at:null,top:topOf(parts.map(p=>p.box))})
  }
  // The joint of the first body that a part hangs on. Joints of its own rest as they were drawn.
  #anchor(mech,name){
    const {joints}=this.view.mech,own=j=>joints[j]&&joints[j].at.every((n,i)=>Math.abs(n-mech.joints[j].at[i])<1e-6)
    let j=mech.parts[name].joint
    while(!own(j))j=mech.joints[j].parent
    return j
  }
  #end({parts,way}){
    for(const {view,name} of parts){view.loose.delete(name);if(way<0)view.hide(name)}
    this.stray=true
    if(way>0)return
    // A body that nobody wears any more is thrown away, but not the first one.
    const used=new Set([...this.worn.values(),...this.moves.flatMap(m=>m.parts.map(p=>p.view)),this.view])
    for(const v of this.drawn.keys())if(!used.has(v)){this.drawn.delete(v);this.changed();v.dispose()}
  }
  // After the mech itself has moved. Returns what came home or let go: {type:'seat'|'free',slot,mass,joint,side,at}.
  update(dt,drive){
    const events=[]
    for(const m of this.moves){
      const was=m.u,wait=min(m.wait,dt);m.wait-=wait
      m.u=m.way>0?min(1+m.last,m.u+(dt-wait)/COME):max(0,min(1,m.u)-(dt-wait)/GO)
      const {anchor}=m.parts[0],tell=type=>events.push({type,slot:m.slot,joint:anchor,side:m.middle||m.parts[0].side,mass:m.mass,at:drive.locate(anchor,topOf([m.parts[0].box]).toArray())})
      if(m.way>0&&was<1&&m.u>=1)tell('seat');if(m.way<0&&was>=1)tell('free')
    }
    const done=this.moves.filter(m=>m.way>0?m.u>=1+m.last:m.u<=0)
    this.moves=this.moves.filter(m=>!done.includes(m));for(const m of done)this.#end(m)
    this.#pose(drive);return events
  }
  #pose(drive){
    const put=(view,name,anchor)=>{
      const {p,q}=drive.joints[anchor],node=view.node(name)
      node.quaternion.copy(q);node.position.fromArray(this.view.mech.joints[anchor].at).applyQuaternion(q).negate().add(p)
      return node
    }
    for(const view of this.drawn.keys()){
      // The first body moves by itself, but not while the mech sleeps. What was on its way hangs where it was let go until then.
      if(view===this.view&&!this.stray)continue
      view.anchors??=new Map(view.names.map(n=>[n,this.#anchor(view.mech,n)]))
      for(const n of view.names)if(!view.loose.has(n))put(view,n,view.anchors.get(n))
    }
    this.stray=false
    for(const m of this.moves){
      const {from,by}=wayOf(m.slot);m.at=null
      m.parts.forEach(({view,name,anchor,side},i)=>{
        const u=min(1,max(0,m.u-(m.slot==='armor'?GAP*i:0))),s=m.middle||side,node=put(view,name,anchor)
        const k=u<HOOK?slow(u/HOOK):1,l=u<HOOK?0:((u-HOOK)/(1-HOOK))**2,way=from.map((n,j)=>(n+(by[j]-n)*k)*(1-l))
        node.position.x+=way[0]*s;node.position.y+=way[1];node.position.z+=way[2]
        if(!m.at){const {p,q}=drive.joints[anchor],{at}=this.view.mech.joints[anchor];m.at=m.top.clone().sub(new Vector3(...at)).applyQuaternion(q).add(p).add(new Vector3(way[0]*s,way[1],way[2]))}
      })
    }
  }
  dispose(){for(const v of this.drawn.keys())v.dispose()}
}
