// What damage needs to know about the pieces that a mech is drawn from: which of them are armour
// plates that can come off, what sits on each plate, and which plates it carries.
import {Vector3, Box3} from 'three'
import {PLAIN} from '../mech/palette.js'

const known=new WeakMap(),a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3()
// Finishes that never form a plate of their own: seals, cables, polished rods and lights.
const FILL=new Set(['gap','rubber','chrome','bronze','nickel','brass','bore',...PLAIN.filter(n=>n!=='ivory')])
const PLATE=1.5,THIN=.36      // square metres of surface, and metres of mean thickness

export function survey(mech,{geometry,pieces}){
  if(known.has(geometry))return known.get(geometry)
  const {position}=geometry.attributes,index=geometry.index.array,at=position.array
  const middle={},all=pieces.map((p,id)=>{
    const box=new Box3(),[first,count]=p.vertices,[from,size]=p.indices,centre=new Vector3()
    let area=0,volume=0
    for(let i=first;i<first+count;i++)box.expandByPoint(a.fromArray(at,i*3))
    for(let i=from;i<from+size;i+=3){
      a.fromArray(at,index[i]*3);b.fromArray(at,index[i+1]*3);c.fromArray(at,index[i+2]*3)
      n.crossVectors(b.clone().sub(a),c.clone().sub(a))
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
  const out={pieces:all,plates,byPart:Object.groupBy(all,p=>p.part)}
  known.set(geometry,out)
  return out
}
