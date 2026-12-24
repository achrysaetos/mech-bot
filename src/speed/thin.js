// Draws each mech with fewer triangles while it is far away. From the raised camera the fight model has several of them
// for each pixel, and the thinner bodies leave out what is no larger than a pixel.
import {BufferAttribute, BufferGeometry, DynamicDrawUsage, Vector3} from 'three'
import {STEPS, carve, ready} from './carve.js'

const {ceil,max,min}=Math
const MOST=1,HOLD=1.08                            // pixels that an error may be wide on the screen, and how firmly a body is kept
const bodies=new WeakMap(),at=new Vector3()

export function thinner(){
  let views=[],only=null
  return {
    ready,
    // Make the thinner bodies of a mech, before anything copies its geometry. A mech of a crowd is thin already.
    prepare({base,detail}){if(detail==='fight'&&!bodies.has(base.geometry))bodies.set(base.geometry,carve(base))},
    // cast: {view, skin()}. skin, if there is one, gives the Shell of a mech that is hurt, or nothing.
    reset(cast){
      const old=views
      views=cast.map(({view,skin})=>Object.assign(old.find(v=>v.view===view)??new Thin(view),{skin}))
      for(const v of old)if(!views.includes(v))v.dispose()
    },
    // Every mech takes the body for its distance while `draw` runs. `rows` is how many lines of pixels the solids get.
    during(camera,rows,draw){
      const pixel=2/(camera.projectionMatrix.elements[5]*rows)
      for(const v of views)v.wear(camera,pixel,only)
      try{return draw()}finally{for(const v of views)v.back()}
    },
    // Draws every body once behind the loading screen, or the card would get each in the middle of a fight.
    warm(paint){for(only=-1;only<STEPS.length;only++)paint();only=null}
  }
}
class Thin{
  constructor(view){Object.assign(this,{view,skin:null,level:-1,full:null,hurt:[],worn:STEPS.map(()=>new BufferGeometry())})}
  wear(camera,pixel,only){
    const {view}=this,{model,mech}=view,levels=bodies.get(view.base.geometry)
    this.full=model.geometry
    if(!levels)return
    let away=max(.1,at.setFromMatrixPosition(view.root.matrixWorld).setY(at.y+mech.height*.5).distanceTo(camera.position)-mech.height*.5)
    // An arm on the floor, or a drone in the air, may be much closer than its mech.
    for(const name of [...view.loose,...view.flying])if(!view.hidden.has(name))away=min(away,max(.1,at.copy(view.centres[name]).applyMatrix4(view.node(name).matrixWorld).distanceTo(camera.position)))
    const room=MOST*pixel*away
    this.level=only??STEPS.findLastIndex(({error},k)=>error*(k>this.level?HOLD:1)<=room)
    if(this.level<0)return
    const g=this.worn[this.level],skin=this.skin?.(),{index,starts}=skin?this.patched(this.level,skin,levels[this.level]):levels[this.level]
    const from=starts[this.first()]
    g.attributes=this.full.attributes;g.boundingSphere=this.full.boundingSphere;g.index=index
    g.setDrawRange(from,starts.at(-1)-from)
    model.geometry=g
  }
  back(){this.view.model.geometry=this.full}
  // The body of a mech that is hurt: its own triangles wherever a piece has changed, the thin pieces of its kind,
  // and what the damage has added, like torn cables.
  patched(level,skin,{index:{array:thin},starts}){
    const {version}=skin.geometry.index,h=this.hurt[level]??={version:-1,starts:[0],index:null}
    if(h.version===version)return h
    h.version=version
    const {owned,grafts=[],index:own}=skin,all=list=>list.reduce((n,[,count])=>n+count,0)
    const size=owned.reduce((n,{changed,indices},id)=>n+(changed?all(indices):starts[id+1]-starts[id]),0)+[...grafts].reduce((n,{indices})=>n+all(indices),0)
    if(!(h.index?.count>=size))h.index=new BufferAttribute(new Uint32Array(ceil(size*1.3)),1).setUsage(DynamicDrawUsage)
    const {array}=h.index
    let used=0
    const copy=indices=>{for(const [from,count] of indices)for(let i=from;i<from+count;i+=3)if(own[i]!==own[i+1]){array[used++]=own[i];array[used++]=own[i+1];array[used++]=own[i+2]}}
    owned.forEach(({changed,gone,indices},id)=>{
      if(!changed){array.set(thin.subarray(starts[id],starts[id+1]),used);used+=starts[id+1]-starts[id]}
      else if(!gone)copy(indices)
      h.starts[id+1]=used
    })
    for(const {indices} of grafts)copy(indices)
    h.starts[owned.length+1]=used
    h.index.clearUpdateRanges();h.index.addUpdateRange(0,used);h.index.needsUpdate=true
    return h
  }
  // The first piece that is not one of the hidden guns, which lie at the start of the index.
  first(){
    const {start}=this.full.drawRange,{pieces}=this.view.base
    if(this.start!==start||this.pieces!==pieces)Object.assign(this,{start,pieces,piece:max(0,pieces.findIndex(p=>p.indices[0]>=start))})
    return this.piece
  }
  // The corners belong to the view, and the pieces of an unhurt mech to its kind.
  dispose(){this.worn.forEach((g,k)=>Object.assign(g,{index:this.hurt[k]?.index??null,attributes:{}}).dispose())}
}
