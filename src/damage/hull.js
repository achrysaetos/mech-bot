// How one mech wears down in a fight. The hull listens to the hits that the battle reports, finds the
// real spot on the armour, and shows there what the rules say is left of it: a mark, a dent, a hole, a
// plate that hangs by its last bolt, or a plate on the floor. It changes nothing in the rules.
//
//   hit(e,spec,worn)  a hit from the battle. worn(side) is how much of the armour on a side of the zone is
//                     gone, from 0 to 1. Returns {at,normal,bare} on the real surface, in the world.
//                     The view must be in the pose of the hit
//   breach(e)         the rules count no armour on this side any more: its plates come off. Returns how many it has
//   mouth(work,side)  the metal in front of a piece of machinery, seen from this side: {part,piece,at,normal}
//   course(m,zone,far)  the way that oil runs down from there
//   strip(zone,k)     a zone is lost: tear off a share k of its plates
//   sever(part)       cut a limb in two, and leave a stump. A generator: go on until it is done
//   seat()            put back the metal under parts that have just come onto the mech
//   mend(parts)       the crew has worked on these parts: whole again, in bare primer
//   thud(e)           a part of a falling mech has struck something hard
//   save(), load()    everything that lasts, as plain data
//   leaks             places that burn, spark or bleed: {part,at,normal,kind,level,left}, and `on`, the
//                     piece that they sit on. The arena draws them
import * as T from 'three'
import {survey, reach, outward} from './survey.js'
import {Shell} from './shell.js'
import {Scars, POCK, CRATER, BURN, TEAR, GOUGE, DENT, WIDE} from './scars.js'
import {soup, tube, strip} from './kit.js'

export {survey, Shell, Scars}
const {min,max,sqrt,abs,PI,floor}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),clamp=T.MathUtils.clamp
const WHOLE=0,BENT=1,HOLED=2,LOOSE=3,GONE=4
const BITE=30          // damage that one shot needs to bend a plate by itself
const DENTS=.25,HOLES=.55,HANGS=.85 // how much of the armour of a side is gone when its plates bend, tear open, and hang loose
const CLOSE=1.3        // metres around the hit in which every plate flies off at once when a side breaks open
const JUMP=16          // square metres. A mech that moves further than that in one picture was put there, and nothing on it swings from that
const CABLES=12          // most torn cables that hang on a mech. The hoses of its joints come on top
// Barrels, and what grips a gun. They stay as long as their gun or their arm does.
const BARE=/^(tube|barrel|brake|rail|coupler|claw)|:barrel/
const LENS=new Set(['signal','hot','glow','glass','lamp'])

const spin=new T.Quaternion(),inverse=new T.Quaternion(),away=V(),g=V(),spare=V()
// The same numbers for the same seed, so that saved damage comes back in the same shape.
const dice=seed=>()=>{seed=seed+0x6D2B79F5>>>0;let t=Math.imul(seed^seed>>>15,seed|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296}
let rehearsed=false

export class Hull{
  // `zones` are {name,parts:[{name}],gone}. drop(outline,{normal,dir,power,plate,part}) gets every plate that
  // comes off, with its `node`, and reclaim() should give back a bone when all of them are in use.
  constructor({mech,view,zones,drop,reclaim}){
    Object.assign(this,{mech,view,zones,drop,reclaim,clock:0,shudder:0,leaks:[],swings:[],ropes:[],stumps:[],log:[],tasks:[],task:null,cargo:new Map(),shell:null})
    this.facts=survey(view.mech,view.base)
    this.plates=this.facts.plates.map(p=>({...p,stage:WHOLE,since:0,cuts:0}))
    this.scars=new Scars(view.wear,view.materials[0].userData.scars,view.base.geometry.boundingBox??(view.base.geometry.computeBoundingBox(),view.base.geometry.boundingBox),
      part=>(this.facts.byPart[view.names[part]]||[]).map(p=>p.box))
    this.free=view.spares.map((_,i)=>i)
    this.index=Object.fromEntries(view.names.map((n,i)=>[n,i]))
    this.zoneOf={}
    for(const z of Object.values(zones))for(const p of z.parts)this.zoneOf[p.name]=z.name
    for(const z of Object.values(zones))z.plates=this.plates.filter(p=>this.zoneOf[p.part]===z.name)
  }
  // The geometry is copied when the first plate bends, not before.
  get skin(){return this.shell??=new Shell(this.view,this.view.base,this.facts)}
  // Do the slow work of the first wound now. The browser makes code fast only after it has run a few times,
  // so the first mech of a page is cut to pieces once, where nobody sees it.
  ready(){
    if(!rehearsed){rehearsed=true;this.rehearse()}
    this.skin;this.scars.volumes()
  }
  rehearse(){
    const {skin,facts,mech}=this,steel=w=>this.steel(w),arm=Object.keys(facts.byPart).find(n=>n.startsWith('upperarm')),{centre,normal}=this.plates[0]
    const rings=[{r:.8,h:0},{r:.6,h:-.05,jag:.12},{r:.4,h:.06,jag:.2,out:.03,wild:1.6},{r:.3,h:-.1,jag:.38,wild:1.8,out:.05}]
    this.plates.slice().sort((a,b)=>b.area-a.area).slice(0,16).forEach((p,i)=>{for(const _ of skin.carve(p.pieces,{at:p.centre,normal:p.normal,rings,open:i%2>0,reach:.6,sides:i%2?18:12,raw:steel}));})
    if(arm)for(const _ of skin.sever(this.ids(arm),{at:this.view.centres[arm],axis:V(0,1,0),bone:mech&&this.bones(),ragged:.22,raw:steel}));
    for(let i=0;i<6;i++){skin.closest(facts.byPart[arm??this.plates[0].part].map(p=>p.id),centre);skin.graft(0,this.bones(),tube(soup(),[centre,centre.clone().add(normal)],.05),this.tint([.5,.2,.075],1,.35))}
    for(const n of Object.keys(facts.byPart).slice(0,8))this.outline(n)
    skin.dispose();this.shell=null
  }
  bones(){return this.view.names.length}
  // Whether metal still waits to be cut.
  get busy(){return !!(this.task||this.tasks.length)}
  // World -> rest pose of a part, for points and for directions.
  into(part,p,out,point=true){
    const node=this.view.node(part),{root}=this.view
    out.copy(p)
    if(point)out.sub(root.position)
    out.applyQuaternion(inverse.copy(root.quaternion).invert())
    if(point)out.sub(node.position)
    return out.applyQuaternion(inverse.copy(node.quaternion).invert())
  }
  out(part,p,out,point=true){
    const node=this.view.node(part),{root}=this.view,on=node.parent===root
    out.copy(p).applyQuaternion(node.quaternion)
    if(point)out.add(node.position)
    if(on){out.applyQuaternion(root.quaternion);if(point)out.add(root.position)}
    return out
  }
  // The real armour on the line of a shot, within the zone that the battle says it struck.
  find(zone,at,dir){
    const from=V(),way=V(),names=this.zones[zone].parts.map(p=>p.name).filter(n=>!this.view.loose.has(n)&&!this.view.hidden.has(n))
    const start=at.clone().addScaledVector(dir,-1.7)
    let hit=null
    for(const name of names){
      const ids=this.ids(name)
      this.into(name,start,from);this.into(name,dir,way,false)
      const next=this.skin.cast(ids,from,way,4.6,hit)
      if(next!==hit)hit={...next,part:name}
    }
    if(hit)return hit
    let least=Infinity
    for(const name of names){
      const near=this.skin.closest(this.ids(name),this.into(name,at,from))
      if(near&&near.t<least){least=near.t;hit={...near,part:name}}
    }
    return hit
  }
  // Pieces of a part that still sit on it.
  ids(part){
    const own=this.index[part]
    return (this.facts.byPart[part]||[]).filter(p=>!this.skin.owned[p.id].gone&&this.skin.boneOf(p.id)===own).map(p=>p.id)
  }
  hit(e,spec,worn){
    const at=V().fromArray(e.at),dir=V().fromArray(e.dir)
    if(dir.lengthSq()<.5)dir.set(0,-1,0)
    dir.normalize()
    const found=this.find(e.struck,at,dir)
    if(!found)return null
    const way=this.into(found.part,dir,V(),false),surface={at:this.out(found.part,found.at,V()),normal:this.out(found.part,found.normal,V(),false),part:found.part}
    if(surface.normal.dot(dir)>0)surface.normal.negate()
    if(way.dot(found.normal)>0)found.normal.negate()
    // Fire on the ground only blackens the legs.
    if(e.field!==undefined){
      if(Math.random()<.4)this.scars.add({part:this.index[found.part],at:found.at.toArray(),r:.5,wide:between(.6,1.1),soot:.22,strip:.04,mark:false})
      surface.bare=false
    }else surface.bare=this.wound(found,way,e,spec,worn)
    surface.at=surface.at.toArray();surface.normal=surface.normal.toArray()
    return surface
  }
  // Leave the mark of one shot, and let the plate under it give way.
  wound({part,piece,at,normal},dir,{damage,side},spec,worn){
    const {scars,plates}=this,slant=-dir.dot(normal),burst=spec&&(spec.splash>0||spec.kind==='missile'),beam=spec?.kind==='beam'
    const blunt=!spec||['ram','melee','slam'].includes(spec.kind),heavy=damage>=BITE||burst&&damage>=12
    const size=.085*sqrt(max(1,damage)),along=dir.clone().addScaledVector(normal,slant)
    if(along.lengthSq()<1e-4)along.set(0,0,0);else along.normalize()
    const graze=slant<.34&&!burst&&!beam
    const kind=blunt?DENT:beam?BURN:graze?GOUGE:heavy?CRATER:POCK
    const mark={part:this.index[part],at:at.toArray(),normal:normal.toArray(),dir:along.toArray(),seed:Math.random(),born:this.clock,kind,
      r:clamp(size*(beam?1.15:burst?1.25:graze?.8:1)*(.62+.75*Math.random()),.12,1.15),stretch:graze?4.2:beam?1:1+1.1*(1-slant),heat:beam?1:graze?.5:heavy?.9:.55,
      wide:burst?1.1+size*2.6:.35+size*1.7,soot:burst?.36:beam?.3:.08+min(.24,damage*.005),strip:burst?.3:.16+min(.3,damage*.008)}
    const own=this.facts.pieces[piece],plate=plates[own.plate??-1]
    if(!plate||plate.stage>=GONE){scars.add(mark);return own.layer==='bone'}
    plate.since+=damage
    // Metal that really gives way needs no painted hole, unless there is no room to cut it.
    if(this.stress(plate,{at,normal,dir,damage,burst,beam},worn(side),worn(plate.side)??0,()=>scars.add({...mark,soot:0,strip:0})))scars.add({...mark,mark:false})
    else scars.add(mark)
    return worn(side)>=1
  }
  // Cutting metal takes a few milliseconds. A blow that ruins many plates at once spreads them over the
  // next pictures, which also looks like a chain of breaking bolts.
  // Work that can wait. A task may be a generator: then it goes on from picture to picture.
  later(task){this.tasks.push(task)}
  // One step of it. False when nothing is left.
  step(){
    if(!this.task){
      if(!this.tasks.length)return false
      const run=this.tasks.shift().call(this)
      this.task=run?.next?run:null
    }
    if(this.task?.next().done)this.task=null
    return true
  }
  work(limit=Infinity){
    const start=performance.now()
    while(performance.now()-start<limit&&this.step());
  }
  // What the plate does under its load. It never looks worse than the rules say: `worn` is how much is gone of the side
  // that was hit, and `own` of the side that the plate guards.
  stress(plate,blow,worn,own,failed){
    if(plate.stage>=LOOSE||worn<DENTS)return false
    // What was behind other plates goes with the next hit.
    if(own>=1&&plate.thin&&!this.bolted(plate)){this.later(()=>this.tear(plate,blow));return false}
    if(own>=HANGS&&plate.thin&&plate.area>.8&&!this.bolted(plate)&&!this.swings.some(s=>this.zoneOf[s.part]===this.zoneOf[plate.part])&&this.sag(plate,blow))return false
    const torn=worn>=HOLES
    // A plate takes only so many dents, or it would end as a crumpled ball.
    if(plate.stage>=(torn?HOLED:BENT)&&!(torn&&plate.cuts<=1+plate.area/(plate.thin?3:5))||plate.since<BITE*(plate.stage+.7)&&blow.damage<BITE)return false
    plate.since=0
    const {bite}=this
    this.later(function*(){if(!(yield* bite.call(this,plate,blow,torn))&&plate.stage<GONE)failed()})
    return true
  }
  // Armour that is one piece in the rules is one piece here, and leaves as a whole. A barrel goes with its gun, and the claws with their arm.
  bolted(plate){return BARE.test(plate.part)||!!this.mech.zones[this.zoneOf[plate.part]]?.bolted}
  // Nothing is left of the armour on one side of a zone. What is near the hit flies off there and then. The rest
  // lets go after it, and some of that hangs on by a last bolt for a moment. Metal that holds up the mech is blown open.
  breach({zone,side,at,dir,damage=60}){
    const {root}=this.view,from=V().fromArray(at),way=V().fromArray(dir),flank=-Math.sign(way.clone().applyQuaternion(inverse.copy(root.quaternion).invert()).x)||1
    // The rules count both flanks as one side. Here the one that was hit goes first.
    if(side==='side')this.zones[zone].flank=flank
    const all=this.zones[zone].plates.filter(p=>p.side===side&&!p.inner&&!BARE.test(p.part)&&p.stage<GONE&&!this.view.loose.has(p.part)&&!this.view.hidden.has(p.part)),here=all.filter(p=>p.flank===flank)
    const own=(side==='side'&&here.length?here:all)
      .map(p=>({p,far:this.out(p.part,p.centre,V()).distanceTo(from)})).sort((a,b)=>a.far-b.far)
    own.forEach(({p,far},i)=>this.later(function*(){
      const blow={at:this.face(p),normal:p.normal,dir:this.into(p.part,way,V(),false),damage:damage*(i?.6:1.2),burst:true}
      if(p.thin&&i&&far>CLOSE&&p.stage<LOOSE&&p.area>.8&&Math.random()<.4&&this.sag(p,blow,between(.8,3)))return
      if(!this.tear(p,blow)&&p.stage<LOOSE)yield* this.bite(p,{...blow,damage:140},true)
    }))
    if(!all.length)this.pierce(zone,side)
    return own.length
  }
  // A head or a barrel is a shell without plates to lose. It is torn open in front of what sits in it.
  pierce(zone,side){
    const work=Object.values(this.mech.works).find(w=>w.zone===zone&&w.kind!=='barrel'),m=work&&this.mouth(work,side)
    if(!m)return
    const {at,normal}=m,plate=this.plates[this.facts.pieces[m.piece].plate??-1]
    this.later(function*(){
      if(plate&&(yield* this.bite(plate,{at,normal,damage:140,burst:true},true)))return
      this.scars.add({part:this.index[m.part],at:at.toArray(),normal:normal.toArray(),dir:[0,0,0],seed:Math.random(),born:this.clock,kind:TEAR,r:.42,stretch:1,heat:1,wide:1,soot:.6,strip:.45})
    })
  }
  // The outermost metal in front of a piece of machinery, seen from one side of its zone.
  mouth({at,zone,joint},side){
    const own=V().fromArray(at),out=outward(side,this.zones[zone].flank??(Math.sign(at[0])||1)),from=own.clone().addScaledVector(out,4)
    const ids=this.zones[zone].parts.filter(p=>!this.view.loose.has(p.name)&&!this.view.hidden.has(p.name)).flatMap(p=>this.ids(p.name)),near=this.skin.cast(ids,from,out.clone().negate(),4.6)??this.skin.closest(ids,own)
    return near&&{...near,out,part:this.facts.pieces[near.piece].part}
  }
  // The way of what runs out there: straight down over the metal below, and then over the foot. One strip for each part, with
  // the metres that it has come `from` its hole.
  course({at,out},zone,far){
    const face=out.y?V(0,0,1):out,top=V(0,1,0),strips=[],from=V(),way=V(),spot=V()
    const ids=this.zones[zone].parts.filter(p=>!this.view.loose.has(p.name)&&!this.view.hidden.has(p.name)).flatMap(p=>this.ids(p.name))
    // One step further, seen against `up` from 1.2 m above it.
    const meet=(x,up,d)=>{
      const hit=this.skin.cast(ids,from.copy(x).addScaledVector(up,1.2),way.copy(up).negate(),2.4)
      if(!hit)return false
      const {part}=this.facts.pieces[hit.piece],last=strips.at(-1)
      if(last?.part===part&&last.up===up)last.end=hit.at
      else strips.push({part,up,from:d-.2,top:hit.at,end:hit.at})
      return true
    }
    let d=.2
    while(d<far&&d<at.y-.2&&meet(spot.copy(at).setY(at.y-d),face,d))d+=.4
    const low=strips.at(-1)?.end.clone()
    // It keeps to the middle of the foot.
    if(low&&!face.x)low.x=this.view.centres[strips.at(-1).part].x
    if(low?.y<1.2)for(let k=.3;k<2&&d<far&&meet(spot.copy(low).addScaledVector(face,k),top,d);k+=.4)d+=.4
    return strips.map(({part,up,from,top:start,end})=>{
      const way=end.clone().sub(start),long=way.length()/2+.2;if(long<.3)way.copy(up===face?top:face).multiplyScalar(up===face?-1:1);way.normalize()
      return {part,from,long,way,at:start.clone().add(end).multiplyScalar(.5),normal:up.clone().addScaledVector(way,-up.dot(way)).normalize()}
    })
  }
  // One eye of this zone is shot out. The middle one, where there is no pair.
  blind(zone){
    const {pieces}=this.facts,names=new Set(this.zones[zone].parts.map(p=>p.name)),eyes=pieces.filter(p=>names.has(p.part)&&LENS.has(p.mat)&&!this.skin.owned[p.id].gone)
    if(!eyes.length||this.log.some(l=>l.lose&&names.has(l.part)))return
    const flank=Math.random()<.5?-1:1,pair=eyes.filter(p=>p.centre.x*flank>.15),lose=(pair.length?pair:eyes).map(p=>p.id),{part}=pieces[lose[0]]
    this.lose(lose);this.log.push({lose,part})
  }
  // Dent it, or go through it.
  *bite(plate,{at,normal,damage,beam,burst},torn){
    if(plate.stage>=LOOSE||this.view.loose.has(plate.part))return false
    const reach=sqrt(plate.area),power=clamp(sqrt(max(damage,14)/60),.45,1.5)
    let rings,open=false,r
    if(plate.thin){
      open=torn&&(plate.stage>=BENT||beam||damage>70)
      if(open){
        r=clamp(.42*power*(.8+.4*Math.random()),.22,.4*reach)
        // Blown inwards, with some tongues of metal bent out.
        rings=[{r:r*1.9,h:0},{r:r*1.35,h:-.05*power,jag:.12},{r:r*1.02,h:.06,jag:.2,out:.03,wild:1.6},{r:r*.78,h:-.1*power,jag:.38,wild:1.8,out:.05}]
      }else{
        r=clamp(.8*power,.4,.62*reach)
        rings=[{r,h:0},{r:r*.74,h:-.05*power,jag:.2,wild:.8},{r:r*.4,h:-.17*power,jag:.25},{r:r*.14,h:-.22*power,jag:.3}]
      }
    }else{
      r=clamp((plate.stage?.62:.5)*power*(.85+.4*Math.random()),.3,.36*reach)
      const depth=(.2+.16*plate.stage)*power
      rings=[{r:r*1.55,h:0},{r:r*1.14,h:-.03,jag:.12},{r:r*.95,h:.045,jag:.16,out:.03,wild:1.5},{r:r*.7,h:-.62*depth,jag:.24},{r:r*.36,h:-depth,jag:.35}]
    }
    const recipe={plate:plate.id,at:at.toArray(),normal:normal.toArray(),rings,open,reach:plate.thin?.6:max(.5,rings.at(-1).h*-2.4),seed:floor(Math.random()*2**31)}
    if(!(yield* this.carve(recipe)))return false
    this.log.push(recipe);plate.cuts++
    // Another blow may have torn it off while this one was being cut.
    if(plate.stage>=LOOSE)return true
    plate.stage=max(plate.stage,torn?HOLED:BENT)
    const deep=!plate.thin||open
    this.scars.add({part:this.index[plate.part],at:at.toArray(),normal:normal.toArray(),dir:[0,0,0],seed:Math.random(),born:this.clock,kind:deep?TEAR:DENT,
      r:deep?r*1.35:r,stretch:1,heat:beam||burst?1:.55,wide:r*2.4,soot:deep?.4:.12,strip:deep?.45:.3})
    return true
  }
  *carve(recipe){
    const {plate,at,normal,rings,open,reach,seed}=recipe
    const p=this.plates[plate],ids=p.pieces.filter(id=>!this.skin.owned[id].gone)
    const inner=rings.at(-1).r,centre=V().fromArray(at)
    // Bolts and digits in the middle of a hole go with it, and the little that only they held.
    if(!recipe.lost){
      const lost=open?ids.filter(id=>id!==p.main&&this.facts.pieces[id].centre.distanceTo(centre)<inner):[],also=lost.length?this.orphans(lost):[]
      recipe.lost=also.reduce((sum,id)=>sum+this.facts.pieces[id].area,0)<.4?[...lost,...also]:[]
    }
    const {lost}=recipe
    const cut=list=>this.skin.carve(list,{at:centre,normal:V().fromArray(normal),rings,open,reach,random:dice(seed),sides:open?18:12,raw:open?null:w=>this.steel(w)})
    const done=yield* cut(ids.filter(id=>id===p.main))
    // What sits on the plate follows in the next pictures, a few pieces at a time.
    const near=ids.filter(id=>id!==p.main&&!lost.includes(id)&&this.facts.pieces[id].box.distanceToPoint(centre)<rings[0].r)
    if(done)for(let i=near.length;i>0;){
      const list=[];let size=0
      while(i>0&&list.length<6&&size<360){list.push(near[--i]);size+=this.facts.pieces[near[i]].indices[1]}
      this.tasks.unshift(()=>cut(list.filter(id=>!this.skin.owned[id].gone)))
    }
    if(done)this.lose(lost)
    return done
  }
  // Numbers of a corner that is raw steel now.
  steel(w){
    for(const f of this.skin.fields){
      if(f.name==='color'){const k=f.whole?65535:1;w[f.at]=.05*k;w[f.at+1]=.045*k;w[f.at+2]=.042*k}
      else if(f.name==='finish'){const k=f.whole?255:1;w[f.at]=.75*k;w[f.at+1]=.6*k;w[f.at+2]=0;w[f.at+3]=0}
      else if(f.name==='glow')w[f.at]=w[f.at+1]=w[f.at+2]=0
      else if(f.name==='rim')for(let i=0;i<f.size;i++)w[f.at+i]=f.whole?65535:1
    }
  }
  tint(rgb,metal,rough){
    return w=>{
      this.steel(w)
      for(const f of this.skin.fields){
        if(f.name==='color')rgb.forEach((n,i)=>{w[f.at+i]=n*(f.whole?65535:1)})
        else if(f.name==='finish'){w[f.at]=metal*(f.whole?255:1);w[f.at+1]=rough*(f.whole?255:1)}
      }
    }
  }
  // Pieces that leave with a plate: its own, and the plates that lie on it.
  crowd(plate,least=WHOLE){
    const out=[],add=p=>{if(p.stage>=GONE||p.stage<least||out.includes(p))return;out.push(p);p.carries.forEach(id=>add(this.plates[id]))}
    add(plate)
    return out
  }
  bone(part){
    if(!this.free.length)this.reclaim?.()
    const i=this.free.shift()
    if(i===undefined)return -1
    const {data}=this.view.wear.image,own=this.index[part],bone=this.bones()+i,node=this.view.spares[i],from=this.view.nodes[own]
    // It has the marks, the heat and the paint of the part it comes from.
    for(let k=0;k<4;k++)data[bone*4+k]=k===1?0:data[own*4+k]+(k===3?.25:0)
    this.view.wear.needsUpdate=true
    this.view.root.add(node);node.position.copy(from.position);node.quaternion.copy(from.quaternion);node.scale.setScalar(1)
    return bone
  }
  node(bone){return this.view.spares[bone-this.bones()]}
  // Takes the number of a bone or its node.
  give(bone){
    const i=typeof bone==='number'?bone-this.bones():this.view.spares.indexOf(bone)
    this.view.spares[i].scale.setScalar(0);if(!this.free.includes(i))this.free.push(i)
    // What it carried is gone with it, or it would show up again on the next plate.
    this.skin.drop(this.cargo.get(i)??[]);this.cargo.delete(i)
  }
  // Pieces belong to the last bone that they were hung on.
  // Metal that is gone, or that hangs loose, holds no cable and no fire. The fires of a wreck eat on.
  lose(ids){this.skin.drop(ids);this.unhook(ids)}
  unhook(ids){
    for(const l of this.leaks)if(l.stays&&ids.includes(l.on)){const near=this.behind(l.part,l.at,Infinity);l.on=near?.piece;if(near)l.at.copy(near.at)}
    this.cut(x=>!x.stays&&ids.includes(x.on))
  }
  hang(ids,bone){
    this.forget(ids);this.skin.hang(ids,bone);this.unhook(ids);this.cargo.set(bone-this.bones(),ids)
    // A plate that swung on one of these goes along with it.
    for(const s of this.swings.filter(s=>!this.cargo.get(s.bone-this.bones()).length)){this.swings.splice(this.swings.indexOf(s),1);this.give(s.bone)}
  }
  forget(ids){const own=new Set(ids);for(const [i,list] of this.cargo)if(list.some(id=>own.has(id)))this.cargo.set(i,list.filter(id=>!own.has(id)))}
  // Pieces that would hang in the air without these: what only they hold. A limb may come off at any time, so
  // what is not part of it must have a hold elsewhere.
  orphans(ids){
    const {view,facts:{pieces,links,roots,holds},skin}=this,away=new Set([...view.hidden,...view.loose]),was=new Uint8Array(pieces.length),out=new Set()
    for(const p of pieces)if(skin.owned[p.id].gone||away.has(p.part))was[p.id]=1
    // Plates that swing or lie on the floor hold nothing.
    for(const list of this.cargo.values())for(const id of list)was[id]=1
    const cut=was.slice()
    for(const id of ids)cut[id]=1
    const next=new Set(ids.flatMap(id=>links[id]).filter(id=>!cut[id]))
    for(const {limb,up} of holds){
      if(limb&&ids.every(id=>limb[id]))continue
      const HELD=1,OPEN=2,state=new Uint8Array(pieces.length),gone=id=>cut[id]||limb?.[id]
      // Most pieces still have the short way to the frame that they had on the whole mech.
      const stands=id=>{
        let k=id
        while(!gone(k)&&!state[k]&&up[k]!==k)k=up[k]
        if(gone(k)||state[k]===OPEN)return false
        for(k=id;!state[k];k=up[k])state[k]=HELD
        return true
      }
      // The others look for one through all that they touch.
      const search=id=>{
        const all=[id];state[id]=OPEN
        for(let i=0;i<all.length;i++)for(const n of links[all[i]]){
          if(gone(n)||state[n]===OPEN)continue
          if(stands(n)){for(const k of all)state[k]=HELD;return []}
          state[n]=OPEN;all.push(n)
        }
        return all
      }
      const lost=[]
      for(const id of next)if(up[id]>=0&&!gone(id)&&!state[id]&&!stands(id))lost.push(...search(id))
      if(!lost.length)continue
      const before=reach(links,roots,limb?was.map((c,id)=>c|limb[id]):was)
      for(const id of lost)if(before[id])out.add(id)
    }
    // What leaves for the sake of one limb may have held something on that limb, or for another one.
    return out.size?[...out,...this.orphans([...ids,...out])]:[]
  }
  // All that leaves with a plate, or null for one that stays, whatever it looks like: it holds up half a limb, a
  // barrel, the claws around a gun, or something that the rules count by itself. What went along in a saved fight goes along again.
  takes(plate,also){
    const saved=!!also,bare=BARE.test(plate.part),stays=id=>{const {stands,part}=this.facts.pieces[id];return stands||!bare&&BARE.test(part)||this.zoneOf[part]!==this.zoneOf[plate.part]}
    // A saved fight names every plate that has gone, so none takes its neighbours along again: the crew may have put them back.
    const crew=saved?[plate]:this.crowd(plate),swung=this.swings.filter(s=>crew.includes(this.plates[s.plate])).flatMap(s=>this.cargo.get(s.bone-this.bones()))
    const own=[...new Set([...crew.flatMap(p=>p.pieces),...swung])].filter(id=>!this.skin.owned[id].gone),size=ids=>ids.reduce((sum,id)=>sum+this.facts.pieces[id].area,0)
    if(!own.length)return null
    also??=this.orphans(own)
    if(saved||size(also)<=max(2,1.2*size(own))&&!own.some(stays)&&!also.some(stays))return {crew,also,ids:[...own,...also]}
    plate.thin=false
    return null
  }
  // Swing a plate on the edge that is furthest from the blow, or on its top edge.
  sag(plate,{at},left=Infinity){
    const load=this.takes(plate),bone=load?this.bone(plate.part):-1
    if(bone<0)return false
    const {crew,ids}=load,{centre}=plate,face=plate.normal
    this.hang(ids,bone)
    for(const p of crew)p.stage=LOOSE
    // The hinge lies in the plate, level more often than not, at its upper or its far edge.
    const down=V(0,-1,0).addScaledVector(face,face.y).normalize(),far=centre.clone().sub(at).addScaledVector(face,-centre.clone().sub(at).dot(face))
    const to=Math.random()<.6||far.lengthSq()<.01?down.negate():far.normalize(),axis=V().crossVectors(to,face).normalize()
    const box=plate.box,half=min(...['x','y','z'].map(k=>abs(to[k])>1e-3?(box.max[k]-box.min[k])/2/abs(to[k]):Infinity))
    const hinge=centre.clone().addScaledVector(to,half*.88)
    this.swings.push({bone,plate:plate.id,part:plate.part,hinge,axis,arm:centre.clone().sub(hinge),face:face.clone(),angle:.02,speed:2.4,open:.35+Math.random()*1.1,left,was:null,went:V()})
    this.log.push({sag:plate.id})
    this.cables(plate,1)
    return true
  }
  // Off it goes. False for one that stays.
  tear(plate,{dir,damage=20,also=null}={}){
    if(plate.stage>=GONE)return true
    const held=this.swings.find(s=>s.plate===plate.id)
    // One that swings has already taken along what it takes.
    const own=held&&this.crowd(plate,LOOSE),load=own?{crew:own,ids:this.cargo.get(held.bone-this.bones())}:this.view.loose.has(plate.part)?null:this.takes(plate,also)
    if(!load)return false
    const {crew,ids}=load,mine=new Set(crew.flatMap(p=>p.pieces))
    also=ids.filter(id=>!mine.has(id))
    let bone=held?held.bone:this.bone(plate.part)
    if(held)this.swings.splice(this.swings.indexOf(held),1)
    for(const p of crew){p.stage=GONE;this.log.push({tear:p.id,also:p===plate?also:[]})}
    for(const p of this.plates)if(p.stage<GONE&&also.includes(p.main))p.stage=GONE
    // Everything that swung here was blown away meanwhile, so nothing is left to fall.
    if(held&&!ids.length){this.give(bone);return}
    // The places of its bolts, and the soot that was blown behind it.
    const {box,centre,normal:face,area}=plate,part=this.index[plate.part],inside=centre.clone().addScaledVector(face,-plate.thick)
    this.scars.add({part,at:inside.toArray(),r:sqrt(area),wide:sqrt(area)*1.1,soot:.8,strip:.4,mark:false})
    if(bone<0){this.lose(ids);return true}
    this.hang(ids,bone)
    this.cables(plate,area>1.6?2:area>.9&&Math.random()<.6?1:0)
    this.drop?.(this.loose(ids,bone),{normal:this.out(plate.part,face,V(),false),dir:dir?this.out(plate.part,dir,V(),false):null,power:clamp(sqrt(damage/40),.6,1.7),plate:plate.id,part:plate.part})
    return true
  }
  // Whether all that hangs there still touches metal that is on the mech, or something that does.
  moored({bone}){
    const {view,skin,facts:{links,pieces}}=this,rest=new Set(this.cargo.get(bone-this.bones()))
    const here=id=>{const {part}=pieces[id];return !skin.owned[id].gone&&skin.boneOf(id)<this.bones()&&!view.hidden.has(part)&&!view.loose.has(part)}
    const held=[...rest].filter(id=>links[id].some(here))
    for(const id of held)rest.delete(id)
    for(const id of held)for(const n of links[id])if(rest.delete(n))held.push(n)
    return !rest.size
  }
  // What a loose plate needs to fall: its node and its real shape.
  loose(ids,bone){
    const all=[]
    for(const id of ids)for(const [from,count] of this.skin.owned[id].vertices)for(let i=from;i<from+count;i++)if(this.skin.bone[i*4]===bone)all.push(i)
    return {...outlined(this.skin.position,all),node:this.node(bone)}
  }
  // Torn cables under a plate that has gone. They swing with the mech. There are none in a barrel.
  cables(plate,count){
    if(BARE.test(plate.part))return
    const {centre,normal:face,box}=plate,size=box.getSize(V())
    for(let i=0;i<count;i++){
      const root=centre.clone().addScaledVector(face,-plate.thick*.7-.05).add(V(between(-.35,.35)*size.x,between(.05,.4)*size.y,between(-.35,.35)*size.z).projectOnPlane(face)),end=this.behind(plate.part,root)
      if(end)this.rope(plate.part,plate.main,end.at,face,between(.7,1.5),{on:end.piece})
    }
  }
  // The metal that is left behind a plate, or null: the end of a barrel takes all with it that could
  // hold a cable or burn.
  behind(part,at,far=.7){
    const near=this.skin.closest(this.ids(part),at)
    return near&&near.t<far?near:null
  }
  // `from` is the part that was torn off here, if it was one. Its repair takes the cable away.
  // `on` is the piece that holds it.
  rope(part,piece,root,face,length,{from=null,on,r=between(.028,.05),most=CABLES}={}){
    // No more than hang free: not into the floor, and not a whole curtain.
    length=min(length,root.y*.75)
    if(length<.35||this.ropes.length>=most)return
    const bone=this.bone(part)
    if(bone<0)return
    // Out of the hole, over its edge and down. The tip is bare copper.
    const side=V().crossVectors(face,V(0,1,0));if(side.lengthSq()<.05)side.set(1,0,0);side.normalize()
    const bend=between(-.18,.18),line=t=>root.clone().addScaledVector(face,.28*Math.sin(min(1,t*1.6)*PI*.6)*length*.6).addScaledVector(side,bend*Math.sin(t*PI)*length).add(V(0,-(t**1.5)*length*.92,0))
    const path=n=>Array.from({length:n+1},(_,i)=>line(i/n)),sleeve=path(7)
    const {skin}=this,graft=skin.graft(piece,bone,tube(soup(),sleeve,r),this.tint([.012,.012,.014],.05,.62))
    if(!graft){this.give(bone);return}
    for(let k=0;k<3;k++){
      const end=sleeve.at(-1),t=k*2.1+bend*9,fray=[end.clone().addScaledVector(side,Math.cos(t)*r*.4),end.clone().add(V(Math.cos(t)*r*2.6,-.07-.04*k,Math.sin(t)*r*2.6))]
      skin.graft(piece,bone,tube(soup(),fray,r*.3,{sides:3}),this.tint([.5,.2,.075],1,.35),graft)
    }
    const rope={bone,part,graft,from,on,root,rest:line(1).sub(root).normalize(),length:length*.8,face:face.clone(),top:V(),bob:null,last:null,whip:0}
    this.ropes.push(rope)
    return rope
  }
  // Nothing hangs on a part that is out of the picture, and nothing leaks from it.
  unseen(){
    const {hidden}=this.view,out=x=>hidden.has(x.part)&&x.stump===undefined&&!x.rides
    if(hidden.size&&(this.ropes.some(out)||this.swings.some(out)||this.leaks.some(out)))this.cut(out)
  }
  // A gun, a box or an arm that is new here needs the metal that it sits on. The crew puts that back as well. True if it had to.
  seat(){
    const {view,facts:{pieces,links,roots,byPart,holds:[{up}]},skin,plates}=this,was=this.shown,out=n=>view.hidden.has(n)||view.loose.has(n)
    this.shown=new Set(view.names.filter(n=>!out(n)))
    const come=was?[...this.shown].filter(n=>!was.has(n)).flatMap(n=>byPart[n]??[]):[]
    if(!come.length)return false
    const gone=id=>skin.owned[id].gone||skin.boneOf(id)>=this.bones()
    let any=false,held=null
    for(const {id} of come){
      held??=reach(links,roots,pieces.map(p=>+(gone(p.id)||out(p.part))))
      if(held[id]||gone(id))continue
      const way=[];let k=id
      while(!held[k]&&up[k]!==k)way.push(k=up[k])
      const lost=way.filter(gone)
      if(!lost.length||way.some(id=>out(pieces[id].part)))continue
      const back=lost.map(id=>plates[pieces[id].plate??-1]).filter(Boolean),ids=[...new Set([...lost,...back.flatMap(p=>p.pieces)])],mine=new Set(back.map(p=>p.id))
      this.cut(x=>mine.has(x.plate));this.forget(ids);skin.restore(ids)
      for(const p of back)Object.assign(p,{stage:WHOLE,since:0,cuts:0})
      this.log=this.log.filter(l=>!mine.has(l.plate??l.sag??l.tear)).map(l=>l.also?{...l,also:l.also.filter(id=>!ids.includes(id))}:l)
      // A bolt of a plate that is back may sit on the next plate.
      come.push(...ids.map(id=>pieces[id]))
      held=null;any=true
    }
    return any
  }
  // Take cables, hanging plates and leaks away.
  cut(gone){
    for(const r of this.ropes)if(gone(r)){this.give(r.bone);this.skin.prune(r.graft)}
    for(const s of this.swings)if(gone(s)){
      const crew=this.crowd(this.plates[s.plate],LOOSE),mine=new Set(crew.flatMap(p=>p.pieces)),also=(this.cargo.get(s.bone-this.bones())??[]).filter(id=>!mine.has(id))
      this.give(s.bone)
      for(const p of crew){p.stage=GONE;this.log.push({tear:p.id,also:p.id===s.plate?also:[]})}
    }
    for(const list of ['ropes','swings','leaks'])this[list]=this[list].filter(x=>!gone(x))
  }
  // Which way a leak points, and the place, or one close to it, in the world.
  way({part,normal,rides},out){return rides?out.copy(normal).applyQuaternion(this.node(rides).quaternion).applyQuaternion(this.view.root.quaternion):this.out(part,normal,out,false)}
  spot({part,at,rides},out,wide=.12){
    if(rides)out.copy(at).applyQuaternion(this.node(rides).quaternion).add(this.node(rides).position).applyQuaternion(this.view.root.quaternion).add(this.view.root.position)
    else this.out(part,at,out)
    out.x+=between(-wide,wide);out.z+=between(-wide,wide)
    return out
  }
  leak(part,at,normal,kind,level,{from=null,on}={}){
    if(this.leaks.filter(l=>!l.stays).length>9)this.leaks.splice(this.leaks.findIndex(l=>!l.stays),1)
    this.leaks.push({part,from,on,at:at.clone(),normal:normal.clone(),kind,level,left:kind==='spark'?between(8,40):between(8,18)})
    return this.leaks.at(-1)
  }
  // A zone is lost. Its limb stays, without a share of its armour.
  strip(zone,share,{at=null,power=1}={}){
    const own=this.zones[zone].plates.filter(p=>p.thin&&p.stage<GONE).sort((a,b)=>b.stage-a.stage+(Math.random()-.5)*2)
    for(const p of own.slice(0,Math.ceil(own.length*share)))this.later(()=>{this.tear(p,{damage:40*power})})
    const thick=this.zones[zone].plates.filter(p=>!p.thin&&p.stage<HOLED).sort((a,b)=>b.area-a.area).slice(0,3)
    for(const p of thick)this.later(()=>this.bite(p,{at:this.face(p),normal:p.normal,damage:55*power,burst:true},true))
  }
  // The core has burst: a plate of this part is blown open from the inside.
  open(part,power){
    const own=this.plates.filter(p=>p.part===part&&p.stage<GONE).sort((a,b)=>b.area*(1+b.normal.z)-a.area*(1+a.normal.z))
    for(const p of own.slice(0,2))this.later(()=>this.bite(p,{at:this.face(p),normal:p.normal,damage:150*power,burst:true},true))
    for(const p of this.facts.byPart[part]?[part]:[])this.scars.add({part:this.index[p],at:this.view.centres[p].toArray(),r:1,wide:3.4,soot:.85,strip:.6,mark:false})
  }
  // It burns for a minute or two, from the worst holes: one great fire, and smaller ones far from it.
  burn(part,count,scale=1){
    const own=this.plates.filter(p=>p.part===part),fires=[],room=p=>fires.length?min(3,...fires.map(f=>f.distanceTo(p.centre))):0
    // The great fire comes out where one can see it, in front or on top. On the sides the arms are in the way.
    const open=p=>fires.length?p.stage:p.stage*.5+2*(p.normal.y+p.normal.z)-2*abs(p.normal.x)
    for(let i=0;i<count;i++){
      const p=own.reduce((best,p)=>!best||open(p)+room(p)>open(best)+room(best)?p:best,null)
      const {at,piece:on}=this.behind(part,p?p.centre:this.view.centres[part],Infinity)??{at:this.view.centres[part]}
      fires.push(at)
      Object.assign(this.leak(part,at,p?p.normal:V(0,1,0),'fire',i?.9:1.9*scale,{on}),{left:between(45,100)-i*8,stays:true})
    }
  }
  // Something heavy met the ground or a wall: {part,at,speed,load,normal}.
  thud(e){
    const at=V().fromArray(e.at),names=this.view.names.filter(n=>!this.view.loose.has(n)&&!this.view.hidden.has(n)&&(!e.part||n===e.part)),from=V()
    let best=null
    for(const n of names){const near=this.skin.closest(this.ids(n),this.into(n,at,from));if(near&&(!best||near.t<best.t))best={...near,part:n}}
    if(!best||best.t>1.6)return
    const {plate}=this.facts.pieces[best.piece],p=this.plates[plate??-1],hard=clamp((e.speed||3)/6,.3,1.8)
    const slid=V(0,1,0).projectOnPlane(best.normal)
    this.scars.add({part:this.index[best.part],at:best.at.toArray(),normal:best.normal.toArray(),dir:(slid.lengthSq()<.01?slid.set(0,0,0):slid.normalize()).toArray(),r:.5*hard+.2,wide:1.1*hard,kind:GOUGE,stretch:2.4,seed:Math.random(),born:this.clock,heat:0,soot:.1,strip:.4})
    if(p&&p.stage<LOOSE)this.later(()=>this.bite(p,{at:best.at,normal:best.normal,damage:40*hard},false))
  }
  // The middle of the outer side of a plate.
  face(p){
    const from=p.centre.clone().addScaledVector(p.normal,2.5),hit=this.skin.cast([p.main],from,p.normal.clone().negate(),5)
    return hit?hit.at:p.centre.clone()
  }
  // Cut a limb in two. The upper end stays on the mech as a stump and follows its joint. This takes a few
  // pictures: call next() until it is done. Metal that still waits to be cut comes first.
  *sever(part,keep=.42){
    while(this.step())yield
    const j=this.view.mech.joints,joint=this.view.mech.parts[part].joint,next=Object.values(j).find(k=>k.parent===joint)
    const a=V().fromArray(j[joint].at),b=next?V().fromArray(next.at):a.clone().add(V(0,-1.4,0)),axis=a.clone().sub(b).normalize(),at=a.clone().lerp(b,keep)
    const bone=this.bone(part)
    if(bone<0)return
    const ids=this.ids(part)
    this.log.push({sever:part,keep})
    const stump={bone,part,graft:null},stays=p=>p.clone().sub(at).dot(axis)>0
    this.stumps.push(stump)
    const rim=yield* this.skin.sever(ids,{at,axis,bone,ragged:.22,raw:w=>this.steel(w)}),r=clamp(sqrt(rim.reduce((s,p)=>s+p.distanceToSquared(at),0)/(rim.length||1)),.2,.7)
    // What hung or burned above the cut stays on the stump. The rest goes with the limb.
    for(const rope of this.ropes)if(rope.part===part&&!rope.lost&&stays(rope.root))Object.assign(rope,{stump:bone,on:undefined})
    for(const leak of this.leaks)if(leak.part===part&&!leak.rides&&stays(leak.at))Object.assign(leak,{rides:bone,on:undefined})
    const old=new Set(this.ropes)
    const down=axis.clone().negate(),index=this.index[part]
    this.scars.add({part:index,at:at.toArray(),r:r*2,wide:r*2.6,soot:.8,strip:.6,mark:false})
    // Bent struts and torn cables out of both ends.
    const id=this.facts.byPart[part].find(p=>p.layer==='bone')?.id??ids[0]
    for(const [end,way] of [[bone,down],[index,axis]])for(let i=0;i<4;i++){
      const t=i*PI/2+between(-.4,.4),u=V(Math.cos(t),0,Math.sin(t)),from=at.clone().addScaledVector(u,r*between(.25,.8)).addScaledVector(way,-.25),long=between(.35,.75)
      const points=[0,.4,.75,1].map(k=>from.clone().addScaledVector(way,k*long).addScaledVector(u,k*k*between(-.12,.3)))
      stump.graft=i%2?this.skin.graft(id,end,strip(soup(),points,V().crossVectors(way,u),between(.1,.2)),this.tint([.06,.055,.05],.8,.5),stump.graft)
        :this.skin.graft(id,end,tube(soup(),points,between(.035,.07),{sides:6,tip:.8}),this.tint([.09,.085,.08],.9,.42),stump.graft)
    }
    yield
    for(let i=0;i<3;i++)this.rope(part,id,at.clone().add(V(between(-.5,.5)*r,.05,between(-.5,.5)*r)),down.clone().add(V(between(-.6,.6),0,between(-.6,.6))).normalize(),between(.8,1.7))
    for(const rope of this.ropes)if(!old.has(rope))rope.stump=bone
    for(const kind of ['oil','spark'])this.leak(part,at,down,kind,1).rides=bone
    return bone
  }
  // Before some parts leave: what swings on them comes off, or it would hang in the air.
  settle(parts){for(const s of [...this.swings])if(parts.includes(s.part))this.tear(this.plates[s.plate],{damage:8})}
  // Parts are torn from their mount: cables hang out of the place where they sat. Once for each joint.
  unplug(parts){
    const {parts:all,joints}=this.mech,gone=new Set(parts),{view}=this,here=n=>!gone.has(n)&&!view.loose.has(n)&&!view.hidden.has(n),lost=new Set(parts.map(n=>all[n].joint))
    for(const joint of lost){
      if(lost.has(joints[joint].parent))continue
      let home=null
      for(let j=joint;j&&!home;j=joints[j].parent)home=view.names.find(m=>all[m].joint===j&&here(m))
      if(!home)continue
      const own=parts.filter(n=>all[n].joint===joint),middle=own.reduce((sum,n)=>sum.addScaledVector(view.centres[n],1/own.length),V())
      // A part without a joint of its own sat where the rest of the mech is closest to it.
      const mount=V().fromArray(joints[joint].at),{at,piece:on}=(all[home].joint===joint?null:this.behind(home,mount,.5))??this.behind(home,middle,Infinity)??{at:mount},way=middle.sub(at),{id}=this.facts.byPart[home][0],[from]=own
      if(way.lengthSq()<.01)way.set(0,1,0)
      way.normalize()
      this.scars.add({part:this.index[home],at:at.toArray(),r:.7,wide:1.5,soot:.7,strip:.6,mark:false})
      for(let i=0;i<2;i++)this.rope(home,id,at.clone().addScaledVector(way,.15).add(V(between(-.25,.25),0,between(-.25,.25))),way,between(.7,1.4),{from,on})
      this.leak(home,at,way,'spark',.9,{from,on})
    }
  }
  // The outline of a part as it is now, for its fall.
  outline(part){
    const own=this.index[part],all=[]
    for(const {id} of this.facts.byPart[part]||[]){
      const o=this.skin.owned[id]
      if(!o.gone)for(const [from,count] of o.vertices)for(let i=from;i<from+count;i++)if(this.skin.bone[i*4]===own)all.push(i)
    }
    return outlined(this.skin.position,all,part)
  }
  dim(parts,level){this.tell(parts,{dim:level})}
  // Follow the pose of the mech, and swing what hangs on it.
  update(dt,clock,drive,limit=3){
    const {view,mech}=this,{root}=view
    this.clock=clock
    this.work(limit)
    this.unseen()
    for(const {bone,part} of this.stumps){
      const {joint}=mech.parts[part],{p,q}=drive.joints[joint],node=this.node(bone)
      node.quaternion.copy(q);node.position.fromArray(mech.joints[joint].at).applyQuaternion(q).negate().add(p)
    }
    const base=(part,stump)=>stump!==undefined?this.node(stump):view.node(part)
    for(const s of [...this.swings]){
      const from=base(s.part),node=this.node(s.bone)
      if(view.loose.has(s.part)||!this.swings.includes(s))continue
      if(!this.moored(s)){this.tear(this.plates[s.plate],{damage:6});continue}
      const hinge=this.out(s.part,s.hinge,V());if(s.was?.distanceToSquared(hinge)>JUMP){s.was=null;s.went.set(0,0,0)}
      const speed=s.was&&dt?hinge.clone().sub(s.was).divideScalar(dt):V()
      const pull=dt?speed.clone().sub(s.went).divideScalar(max(dt,1/120)).clampLength(0,60):V();s.went.copy(speed);s.was=hinge
      // Gravity and the jolts of the walk turn the plate about its hinge. It stops against the hull.
      g.set(0,-18,0).sub(pull)
      const axis=this.out(s.part,s.axis,V(),false),arm=this.out(s.part,spare.copy(s.arm).applyAxisAngle(s.axis,s.angle),V(),false),L2=arm.lengthSq()||.1
      s.speed+=dt*(away.crossVectors(arm,g).dot(axis)*.8/L2-s.speed*1.1+between(-60,60)*this.shudder);s.angle+=s.speed*dt
      if(s.angle<.04){s.angle=.04;s.speed=abs(s.speed)*.25}
      if(s.angle>s.open+.9){s.angle=s.open+.9;s.speed*=-.3}
      place(node,from,s.hinge,spin.setFromAxisAngle(s.axis,s.angle))
      if((s.left-=dt*(1+pull.length()*.12))<0)this.tear(this.plates[s.plate],{damage:6})
    }
    for(const r of this.ropes){
      if(r.stump===undefined&&view.loose.has(r.part)&&!r.lost){r.lost=true}
      const from=base(r.part,r.stump),node=this.node(r.bone),on=from.parent===root
      const top=r.top.copy(r.root).applyQuaternion(from.quaternion).add(from.position)
      if(on)top.applyQuaternion(root.quaternion).add(root.position)
      if(r.bob?.distanceToSquared(top)>JUMP)r.bob=null
      const normal=spare.copy(r.face).applyQuaternion(from.quaternion);if(on)normal.applyQuaternion(root.quaternion)
      if(!r.bob){r.bob=V().copy(r.rest).applyQuaternion(from.quaternion);if(on)r.bob.applyQuaternion(root.quaternion);r.bob.multiplyScalar(r.length).add(top);r.last=r.bob.clone()}
      if(dt){
        const v=g.copy(r.bob).sub(r.last).multiplyScalar(.985),t=clock*19+r.bone;r.last.copy(r.bob)
        // Pressure throws the loose end of a hose about.
        if(r.whip>.02){v.x+=Math.cos(t)*r.whip*1.8*dt;v.y+=(.1+Math.sin(t*.7))*r.whip*1.1*dt;v.z+=Math.sin(t*1.3)*r.whip*1.8*dt;r.whip*=Math.exp(-5*dt)}
        r.bob.add(v.clampLength(0,.6));r.bob.y-=18*dt*dt
      }
      r.bob.sub(top)
      const flat=r.bob.dot(normal);if(flat<.06*r.length)r.bob.addScaledVector(normal,.06*r.length-flat)
      r.bob.setLength(r.length).add(top)
      if(r.bob.y<.05)r.bob.y=.05
      // Turn the rope from its rest direction to the bob, inside the frame of the mech.
      const want=g.copy(r.bob).sub(top).normalize()
      if(on)want.applyQuaternion(inverse.copy(root.quaternion).invert())
      want.applyQuaternion(inverse.copy(from.quaternion).invert())
      if(node.parent!==from.parent)from.parent.add(node)
      place(node,from,r.root,spin.setFromUnitVectors(r.rest,want))
    }
    // What leaks out of a part that lies on the floor burns down sooner.
    this.leaks=this.leaks.filter(l=>(l.left-=dt*(view.loose.has(l.part)&&!l.rides?2:1))>0)
    this.scars.update(clock);this.shell?.flush()
  }
  // Row 1 of the wear texture: bare primer, and lights that are out.
  tell(parts,{primer,dim}){
    const {data}=this.view.wear.image
    for(const p of parts){
      const i=(WIDE+this.index[p])*4
      if(primer!==undefined)data[i]=primer
      if(dim!==undefined)data[i+1]=dim
    }
    this.view.wear.needsUpdate=true
  }
  mend(parts,{primer=.9}={}){
    this.work()
    const names=new Set(parts),own=this.plates.filter(p=>names.has(p.part)),ids=parts.flatMap(n=>(this.facts.byPart[n]||[]).map(p=>p.id))
    this.cut(x=>names.has(x.part)||names.has(x.from))
    for(const s of this.stumps)if(names.has(s.part)){this.give(s.bone);if(s.graft)this.skin.prune(s.graft)}
    this.stumps=this.stumps.filter(s=>!names.has(s.part))
    // A plate of another part may have taken some of these along. It has to let go of them.
    this.forget(ids);this.shell?.restore(ids)
    const mine=new Set(own.map(p=>p.id))
    for(const p of own)Object.assign(p,{stage:WHOLE,since:0,cuts:0})
    this.log=this.log.filter(l=>!mine.has(l.plate??l.sag??l.tear)&&!names.has(l.sever??l.part))
    for(const z of Object.values(this.zones))if(z.parts.some(p=>names.has(p.name)))z.flank=undefined
    this.scars.renew(parts.map(n=>this.index[n]))
    this.tell(parts,{primer,dim:0})
    this.view.mark({char:0,flash:0},parts)
  }
  save(){
    this.work()
    const {data}=this.view.wear.image
    return {marks:this.scars.list.filter(w=>!w.sore).map(({id,...w})=>w.renew?w:{...w,born:-99}),log:structuredClone(this.log),plates:this.plates.map(p=>[p.stage,p.since,p.cuts]),
      primer:this.view.names.map((_,i)=>data[(WIDE+i)*4])}
  }
  // On a hull that is still whole.
  load({marks,log,plates,primer}){
    const drop=this.drop
    this.drop=({node})=>this.give(node)
    for(const l of log){
      if(l.rings){this.later(()=>this.carve(l));this.work()}
      else if(l.tear!==undefined){if(this.plates[l.tear].stage<GONE)this.tear(this.plates[l.tear],{also:l.also})}
      else if(l.lose)this.skin.drop(l.lose)
      else if(l.sever)for(const _ of this.sever(l.sever,l.keep));
    }
    this.work();this.drop=drop;this.log=structuredClone(log);this.leaks=[]
    plates.forEach(([stage,since,cuts],i)=>Object.assign(this.plates[i],{stage:stage===LOOSE?HOLED:stage,since,cuts}))
    this.scars.load(marks)
    primer.forEach((n,i)=>{if(n)this.tell([this.view.names[i]],{primer:n})})
  }
  dispose(){this.shell?.dispose();this.scars.dispose()}
}
const between=(a,b)=>a+Math.random()*(b-a)
// Put a node where its part is, turned about a point of the rest pose.
function place(node,from,pivot,turn){
  node.quaternion.copy(from.quaternion).multiply(turn)
  node.position.copy(pivot).applyQuaternion(from.quaternion).add(from.position).sub(spare.copy(pivot).applyQuaternion(node.quaternion))
}
// The outermost points of a shape in evenly spread directions. They stand for its hull.
export const compass=Array.from({length:44},(_,i)=>{const y=1-(i+.5)/22,r=sqrt(max(0,1-y*y)),a=i*2.39996;return V(Math.cos(a)*r,y,Math.sin(a)*r)})
export function outlined(at,all,name=null){
  const box=new T.Box3(),far=compass.map(()=>-Infinity),pick=compass.map(()=>0),step=all.length>6000?3:all.length>2500?2:1
  for(let n=0;n<all.length;n+=step){
    const i=all[n],x=at[i*3],y=at[i*3+1],z=at[i*3+2]
    box.expandByPoint(spare.set(x,y,z))
    for(let k=0;k<compass.length;k++){const d=compass[k],h=x*d.x+y*d.y+z*d.z;if(h>far[k]){far[k]=h;pick[k]=i}}
  }
  const size=box.getSize(V()).addScalar(.05)
  // The buffers of the skin change while the piece still falls, so it takes its points along.
  const own=new Float32Array(all.length*3)
  all.forEach((i,n)=>{own[n*3]=at[i*3];own[n*3+1]=at[i*3+1];own[n*3+2]=at[i*3+2]})
  return {name,box,mid:box.getCenter(V()),reach:size.length()/2,at:own,all:Uint32Array.from(all,(_,n)=>n),points:[...new Set(pick)].map(i=>V().fromArray(at,i*3)),mass:size.x*size.y*size.z}
}
