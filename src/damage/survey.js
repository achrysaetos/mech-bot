// What damage needs to know about the pieces that a mech is drawn from: which of them are armour
// plates that can come off, what sits on each plate, which plates it carries, and what holds what.
import {Vector3, Box3} from 'three'
import {PLAIN} from '../mech/palette.js'
import {touch} from './touch.js'

const {hypot}=Math
const known=new WeakMap(),a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3(),u=new Vector3(),v=new Vector3()
// Finishes that never form a plate of their own: seals, cables, polished rods and lights.
const FILL=new Set(['gap','rubber','chrome','bronze','nickel','brass','bore',...PLAIN.filter(n=>n!=='ivory')])
const PLATE=1.5,THIN=.36      // square metres of surface, and metres of mean thickness
const DEEP=.3                 // a plate this far behind another one, in metres, is inside the body
// The side of the body that a plate guards, by the rule that combat/battle.js has for shots, and the way out there.
const guards=({x,y,z},l=hypot(x,z))=>y>.8?'top':y<-.8?'under':z>.5*l?'front':z<-.5*l?'rear':'side'
export const outward=(side,flank=1)=>new Vector3(side==='side'?flank:0,side==='top'?1:side==='under'?-1:0,side==='front'?1:side==='rear'?-1:0)

export function survey(mech,{geometry,pieces}){
  if(known.has(geometry))return known.get(geometry)
  const {position}=geometry.attributes,index=geometry.index.array,at=position.array
  const middle={},all=pieces.map((p,id)=>{
    const box=new Box3(),[first,count]=p.vertices,[from,size]=p.indices,centre=new Vector3()
    let area=0,volume=0
    for(let i=first;i<first+count;i++)box.expandByPoint(a.fromArray(at,i*3))
    for(let i=from;i<from+size;i+=3){
      a.fromArray(at,index[i]*3);b.fromArray(at,index[i+1]*3);c.fromArray(at,index[i+2]*3)
      n.crossVectors(u.subVectors(b,a),v.subVectors(c,a))
      const s=n.length()/2
      area+=s;volume+=a.dot(n)/6;centre.addScaledVector(a,s/3).addScaledVector(b,s/3).addScaledVector(c,s/3)
    }
    if(area)centre.divideScalar(area);else box.getCenter(centre)
    const m=middle[p.part]??={sum:new Vector3(),area:0}
    m.sum.addScaledVector(centre,area);m.area+=area
    return {...p,id,box,centre,area,thick:area?2*Math.abs(volume)/area:0,plate:null}
  })
  // A plate faces away from the middle of its part, along the side that has the most surface.
  const facing=p=>{
    const {sum,area}=middle[p.part],out=p.centre.clone().addScaledVector(sum,-1/area),normal=new Vector3(),[from,size]=p.indices
    if(out.lengthSq()<1e-6)out.set(0,0,1)
    out.normalize()
    for(let i=from;i<from+size;i+=3){
      a.fromArray(at,index[i]*3);b.fromArray(at,index[i+1]*3);c.fromArray(at,index[i+2]*3)
      n.crossVectors(b.sub(a),c.sub(a))
      const d=n.dot(out)
      if(d>0)normal.addScaledVector(n,d/(n.length()||1))
    }
    return normal.lengthSq()?normal.normalize():out
  }
  const plates=[]
  for(const p of all)if(p.layer==='armour'&&p.area>PLATE&&!FILL.has(p.mat)){
    p.plate=plates.length
    plates.push({id:plates.length,part:p.part,main:p.id,pieces:[p.id],box:p.box.clone(),centre:p.centre,area:p.area/2,thick:p.thick,thin:p.thick<THIN,normal:facing(p),carries:[]})
  }
  // A mech stands on the two largest plates of each foot: the sole, and what the ankle sits in.
  for(const {joints} of mech.chassis.legs)for(const p of plates.filter(p=>mech.parts[p.part].joint===joints.at(-1)).sort((p,q)=>q.area-p.area).slice(0,2)){p.thin=false;all[p.main].stands=true}
  const zoneOf={}
  for(const z of Object.values(mech.zones))for(const part of z.parts)zoneOf[part]=z.name
  for(const p of plates){
    p.side=guards(p.normal);p.flank=Math.sign(p.normal.x)||1
    const out=outward(p.side,p.flank),[u,v]=['x','y','z'].filter(k=>!out[k])
    p.inner=plates.some(({part,box,area,centre})=>zoneOf[part]===zoneOf[p.part]&&area>p.area*.5&&centre.dot(out)>p.centre.dot(out)+DEEP&&[u,v].every(k=>box.min[k]<p.centre[k]&&p.centre[k]<box.max[k]))
  }
  // Bolts, seals, stripes and digits go with the plate that they lie on.
  const near=new Vector3(),size=new Vector3()
  for(const p of all){
    if(p.plate!==null||p.layer!=='armour'||p.area>4)continue
    let best=null,least=.09
    for(const q of plates){
      if(q.part!==p.part)continue
      const {box}=all[q.main],d=box.distanceToPoint(near.copy(p.centre))+box.getSize(size).length()*.004
      if(d<least){least=d;best=q}
    }
    if(best){p.plate=best.id;best.pieces.push(p.id)}
  }
  // A plate that lies on another one falls with it.
  for(const p of plates)for(const q of plates){
    if(p===q||p.part!==q.part||q.area>p.area)continue
    const box=p.box.clone().expandByScalar(.04)
    if(box.intersectsBox(q.box)&&box.distanceToPoint(q.centre)<.12&&near.copy(q.centre).sub(p.centre).dot(p.normal)>.03)p.carries.push(q.id)
  }
  const byPart=Object.groupBy(all,p=>p.part),{links,roots}=bonds(mech,all,byPart,touch(at,index))
  const out={pieces:all,plates,byPart,links,roots,holds:[null,...limbs(mech,all)].map(limb=>({limb,up:ways(links,roots,limb)}))}
  known.set(geometry,out)
  return out
}

// All that can come off at once: an arm with what it carries, a gun, a launcher. One list of marks for each,
// with a mark for every piece that goes. After those, for each of them and for the bare body, the list of all that can be
// gone while it is still there.
function limbs(mech,all){
  const {parts,joints,zones}=mech
  const own=Object.values(zones).filter(z=>!z.vital&&(z.sheds||z.parts.some(ARM))).map(z=>{
    const own=new Set(z.parts),on=new Set(z.parts.some(ARM)?z.parts.map(n=>parts[n].joint):[]),hangs=j=>!!j&&(on.has(j)||hangs(joints[j].parent))
    return Uint8Array.from(all,p=>own.has(p.part)||hangs(parts[p.part].joint))
  }),without=limb=>{const rest=own.filter(l=>!limb?.some((mark,id)=>mark&&l[id]));return Uint8Array.from(all,({id})=>rest.some(l=>l[id]))}
  return [...own,...[null,...own].map(without)]
}
const ARM=part=>part.startsWith('upperarm')

// Which pieces hold each other in the rest pose: `links[id]` lists those whose metal is close to a piece. Whatever has
// no way to one of the `roots`, the frame of the body, would hang in the air.
const TOUCH=.03
function bonds(mech,all,byPart,close){
  const links=all.map(()=>[]),tie=(p,q)=>{links[p.id].push(q.id);links[q.id].push(p.id)},own=new Set(Object.values(mech.zones).find(z=>z.vital).parts),order=all.toSorted((p,q)=>p.box.min.y-q.box.min.y)
  // Of all guns that one hand may hold, only one is there. So none of them holds a piece of another.
  const grip={};for(const hand of Object.values(mech.hands??{}))for(const gun of Object.keys(hand?.guns??{}))for(const part of mech.zones[gun]?.parts??[])grip[part]=[hand,gun]
  const apart=({part:p},{part:q})=>grip[p]&&grip[p][0]===grip[q]?.[0]&&grip[p][1]!==grip[q][1]
  const near=(gap,wanted)=>{
    const meets=({box:p},{box:q})=>p.min.x<q.max.x+gap&&q.min.x<p.max.x+gap&&p.min.z<q.max.z+gap&&q.min.z<p.max.z+gap
    order.forEach((p,i)=>{for(let k=i+1;k<order.length&&order[k].box.min.y<p.box.max.y+gap;k++)if(wanted(p,order[k])&&meets(p,order[k])&&!apart(p,order[k])&&close(p,order[k],gap))tie(p,order[k])})
  }
  near(TOUCH,()=>true)
  // The links of a belt hold each other, however slack it hangs.
  for(const {links} of mech.chains)links.slice(1).forEach(({joint},i)=>tie(byPart[links[i].joint][0],byPart[joint][0]))
  const frame=all.filter(p=>own.has(p.part)).sort((p,q)=>(q.layer==='bone')-(p.layer==='bone')||q.area-p.area),roots=frame.slice(0,3).map(p=>p.id)
  // Some pieces touch nothing even on a whole mech. What is nearest to them holds them.
  for(let gap=TOUCH*1.5;;gap*=1.5){
    const held=reach(links,roots)
    if(held.every(Boolean))break
    near(gap,(p,q)=>held[p.id]!==held[q.id])
  }
  return {links,roots}
}
// The short way from every piece to a root: the piece that comes next, itself for a root, -1 where there is
// no way that spares the marks in `cut`.
function ways(links,roots,cut){
  const up=new Int32Array(links.length).fill(-1),next=[]
  for(const id of roots)if(!cut?.[id]){up[id]=id;next.push(id)}
  for(let i=0;i<next.length;i++)for(const id of links[next[i]])if(up[id]<0&&!cut?.[id]){up[id]=next[i];next.push(id)}
  return up
}
// Marks every piece with a way to the roots that does not lead through one with a mark in `cut`.
export function reach(links,roots,cut=null){
  const held=new Uint8Array(links.length),next=[]
  for(const id of roots)if(!cut?.[id]&&!held[id]){held[id]=1;next.push(id)}
  while(next.length)for(const id of links[next.pop()])if(!held[id]&&!cut?.[id]){held[id]=1;next.push(id)}
  return held
}
