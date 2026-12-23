// What the breakable cover looks like and how it moves. The rules are in src/combat/cover.js; this part reads
// battle.cover, battle.falling and battle.sinking and changes nothing. A body is one mesh: a piece that stands,
// a tower on its way down or on the floor, or a slab that has lost its hold.
import * as T from 'three'
import {KINDS} from '../../combat/cover.js'
import {Lattice, Soup, dice, draft, hash, noise, sheet, unwrap} from './shape.js'
import {SLOTS, coverMaterial, pour, room, sight, toGeometry, twofold, writeBlocks} from './material.js'
import {PUFF} from '../gas.js'
import {CHUNK, FLAKE, SHEET, WIRE, Rubble} from './rubble.js'
import {BURN, DENT, STAR, Dents} from './dents.js'
import {silo} from './silo.js'
import {SLOT, SLOTS as BAYS, WALLS} from '../place/stadium.js'
import {BLAST, CRUSH, DUST, POCK, SCRAPE, coverMark, coverSheet, floorMark, floorSheet, flushScars, tiles} from './scars.js'

const {abs,atan2,cos,sin,tan,exp,ceil,floor,hypot,max,min,round,sqrt,sign,PI,random}=Math,G=20
const clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep,between=(a,b)=>a+(b-a)*random()
// The shape changes in steps. In between only the cracks grow, which costs next to nothing.
const STEPS=[.62,.42,.22],step=h=>h<=0?0:h>STEPS[0]?1:h>STEPS[1]?.52:h>STEPS[2]?.32:.14
const LEAN=.03                                    // radians a tower leans when its foot is about to go
const TILT=.1                                    // how far the panes of the outer wall lean in
const heft=damage=>clamp(sqrt(damage/38),.34,2.6)

const turnBy=new T.Matrix4(),shift=new T.Matrix4(),v=new T.Vector3(),w=new T.Vector3(),q=new T.Quaternion(),X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1)
const spin=(axis,a)=>turnBy.makeRotationAxis(axis,a)

export const breakable=({root,fx,ground,pipeline,r,software})=>{
  const group=new T.Group();group.name='cover';root.add(group)
  const material=coverMaterial({get value(){return coverSheet.target.texture}}),rubble=new Rubble(group),dents=new Dents(group)
  const pieces=ground.pieces.filter(p=>KINDS[p.kind]),tile=tiles(pieces.map(p=>({id:p.id,span:sheet(p.size)})))
  // Towers and walls carry a number. It follows their place in the plan.
  const number=new Map(pieces.map((p,i)=>[p.id,p.kind==='pylon'?1+pieces.filter((o,k)=>o.kind==='pylon'&&k<i).length%9:11+i])),lattices=new Map()
  const bodies=new Set(),slots=[],queue=new Set(),pending=[],soup=new Soup(36000),spares=[],NONE=Object.assign(new T.BufferGeometry(),{most:0})
  const warming=[]
  let job=null                                    // the shape that is being worked on
  let match=null,battle=null,cast=[],age=0,stale=0,terrain=-1,clock=0,grown=false,wait=0,primed=false
  // The silos stand for the whole match. They use the last slot, whose blocks are always whole.
  ground.pieces.filter(p=>p.kind==='silo').forEach(({at:[x,z],...size},i)=>{
    const mesh=twofold(new T.Mesh(toGeometry(silo(size,i+1),{size:[2*size.r,size.height,2*size.r],grid:[1,1,1]},SLOTS-1,null),material))
    mesh.position.set(x,0,z);mesh.rotation.y=x>0?-PI/2-.4:PI/2+.4;mesh.castShadow=mesh.receiveShadow=true;mesh.userData.still=true;group.add(mesh)
  })
  // Which piece covers a square metre, for rubble that lands on it.
  const plan=new Uint8Array(256*256),standing=[null]

  class Body{
    // `shape` is the piece as it was built: its size, grid and place. `cells(n)` is what is left of block n, 1 to 0.
    constructor(shape,cells,kind='piece'){
      const {id}=shape
      Object.assign(this,{shape,cells,kind,id,tile:tile.get(id)??null,slot:slots.pop()??0,key:'',mesh:twofold(new T.Mesh(NONE,material)),
        shown:new Float32Array(shape.hp.length).fill(1),easing:true,jolt:{x:0,z:0,vx:0,vz:0,y:0,vy:0},lean:{x:0,z:0},flicker:0,bits:null,piece:null,lift:1,rush:null,drawn:0,fresh:0})
      if(!lattices.has(id))lattices.set(id,new Lattice({...shape,number:number.get(id)??0}))
      this.lat=lattices.get(id)
      const {mesh}=this
      mesh.matrixAutoUpdate=false;mesh.castShadow=mesh.receiveShadow=true;mesh.visible=false
      for(let n=0;n<this.shown.length;n++)this.shown[n]=cells(n)>0?cells(n):0
      group.add(mesh);bodies.add(this);this.look()
    }
    // Has its shape changed since it was last built?
    look(){
      let key=''
      for(let n=0;n<this.shown.length;n++){const l=step(this.cells(n));key+=l===1?'a':l?l*100|0:0}
      this.easing=true
      if(key!==this.key){this.key=key;queue.add(this)}
    }
    // Work on the new shape until this moment, in milliseconds. True once it is there.
    draw(until=Infinity){
      const {shape,lat,mesh,bits}=this
      // The lattice is shared by the bodies that were one piece once, so it is filled again each time.
      if(job?.body!==this)job={body:this,key:this.key,steps:draft(shape,n=>step(this.cells(n)),lat,soup)}
      while(!job.steps.next().done)if(performance.now()>until)return false
      const {key}=job;job=null
      if(bits)settle(soup,shape,bits)
      this.hold(soup.count);pour(mesh.geometry,soup,shape,this.slot,this.tile)
      const [W,H,D]=shape.size;mesh.geometry.boundingSphere=new T.Sphere(new T.Vector3(0,H/2,0),hypot(W,H,D)/2+2)
      if(key===this.key){queue.delete(this);this.rush=null}  // else it was hit again meanwhile
      this.drawn++;this.fresh=3
      mesh.visible=this.kind!=='slab';stale=1.2
      this.write()
      return true
    }
    // Room for that many corners: what it has, else the smallest spare that is big enough.
    hold(n){
      const {mesh}=this,fits=g=>g.most>=n
      if(mesh.geometry.most&&fits(mesh.geometry))return
      if(mesh.geometry.most)spares.push(mesh.geometry)
      const best=spares.filter(fits).sort((a,b)=>a.most-b.most)[0]
      if(best)spares.splice(spares.indexOf(best),1)
      mesh.geometry=best??room(ceil(n*1.35)+9000)
    }
    write(){writeBlocks(material.blocks,this.slot,this.shape,n=>this.shown[n])}
    ease(dt){
      if(!this.easing)return
      const k=1-exp(-dt*7);let far=0
      for(let n=0;n<this.shown.length;n++){
        const to=max(0,this.cells(n)),gap=to-this.shown[n]
        this.shown[n]=abs(gap)<.004?to:this.shown[n]+gap*k;far=max(far,abs(gap))
      }
      if(far<.004)this.easing=false
      this.write()
    }
    // A blow makes the whole piece ring.
    hit(x,z,power){
      const s=this.shape,mass=s.size[0]*s.size[1]*s.size[2]*.9,k=power/mass
      this.jolt.vx+=clamp(x*k,-.12,.12);this.jolt.vz+=clamp(z*k,-.12,.12)
    }
    swing(dt){
      const j=this.jolt
      for(const [a,b,stiff,drag] of [['x','vx',520,9],['z','vz',520,9],['y','vy',0,0]]){
        if(stiff){j[b]+=(-stiff*j[a]-drag*j[b])*dt;j[a]+=j[b]*dt}
        else if(j.y>0||j.vy>0){j.vy-=G*dt;j.y+=j.vy*dt;if(j.y<=0){j.y=0;j.vy=j.vy<-1?-j.vy*.3:0}}
      }
      return abs(j.x)+abs(j.z)+abs(j.vx)*.05+abs(j.vz)*.05+j.y>2e-4
    }
    remove(){
      group.remove(this.mesh);if(this.mesh.geometry.most)spares.push(this.mesh.geometry)
      if(job?.body===this)job=null
      bodies.delete(this);queue.delete(this);slots.push(this.slot);stale=max(stale,.4)
    }
    // From the frame of the piece to the world. A tower turns over the edge that it falls over.
    pose({angle=0,fall=null,drop=0,tilt=null}={}){
      const {shape:s,mesh:{matrix},jolt,lean}=this
      matrix.makeRotationY(s.yaw).setPosition(s.x,drop+jolt.y,s.z)
      const x=jolt.x+lean.x,z=jolt.z+lean.z,far=hypot(x,z)
      // Lean and shake about the foot, towards x and z of the piece.
      if(far>1e-6)matrix.multiply(spin(v.set(z,0,-x).divideScalar(far),far))
      if(fall){
        const {axis,sign:way,edge,low}=fall
        matrix.multiply(shift.makeTranslation(edge[0],(fall.now??low)*cos(angle),edge[2])).multiply(spin(axis?X:Z,axis?way*angle:-way*angle)).multiply(shift.makeTranslation(-edge[0],-low,-edge[2]))
      }
      if(tilt)matrix.multiply(shift.makeTranslation(...tilt.at)).multiply(spin(tilt.axis,tilt.angle)).multiply(shift.makeTranslation(-tilt.at[0],-tilt.at[1],-tilt.at[2]))
      this.mesh.matrixWorldNeedsUpdate=true
    }
  }
  // The trunk of a tower breaks across. Each length comes to rest a little askew.
  function bitsOf(shape,cells){
    const [A,B,C]=shape.grid,rows=Array.from({length:B},(_,j)=>{let n=0;for(let i=0;i<A;i++)for(let k=0;k<C;k++)n+=cells(shape.index(i,j,k))>0;return n>A*C*.3}),rnd=dice(hash(shape.id)),bits=[]
    for(let j=0;j<B;j++)if(rows[j]&&!rows[j-1])bits.push({from:j,to:j,roll:(rnd()-.5)*.11,yaw:(rnd()-.5)*.09,x:(rnd()-.5)*.5})
      else if(rows[j])bits.at(-1).to=j
    return bits.length>1?bits:null
  }
  function settle(soup,shape,bits){
    const v=shape.block[1],{position:p,normal:n,home}=soup
    for(let i=0,o=0;i<soup.count;i++,o+=3){
      const j=home[o+1]/v,b=bits.find(b=>j<=b.to+1.4)??bits.at(-1),mid=(b.from+b.to+1)/2*v
      const c=cos(b.roll),s=sin(b.roll),d=cos(b.yaw),e=sin(b.yaw)
      const turn=(x,y,z)=>{const u=x*c+z*s,t=z*c-x*s;return [u*d-y*e,y*d+u*e,t]}
      const [x,y,z]=turn(p[o],p[o+1]-mid,p[o+2]);p[o]=x+b.x;p[o+1]=y+mid;p[o+2]=z
      const m=turn(n[o],n[o+1],n[o+2]);n[o]=m[0];n[o+1]=m[1];n[o+2]=m[2]
    }
  }

  // ---- bodies follow the rules ----
  const of=piece=>{for(const b of bodies)if(b.piece===piece)return b;return null}
  // A lying tower has its blocks in another order than the tower that it was.
  function lying(body,piece){
    const back=new Int16Array(body.shape.hp.length).fill(-1)
    piece.fell.from.forEach((n,m)=>{if(piece.hp[m]>0||n>0||m===0)back[n]=back[n]<0||piece.hp[m]>0?m:back[n]})
    return n=>back[n]<0?0:piece.hp[back[n]]/piece.max
  }
  // Its events count the blocks as it lies, the drawing counts them as it stood.
  const own=({piece},blocks)=>piece?.fell?blocks.map(m=>piece.fell.from[m]):blocks
  const restOf=({row,axis,sign:way},shape)=>{const edge=[0,0,0];edge[axis]=way*shape.size[axis]/2;return {row,axis,sign:way,edge,low:(row+1)*shape.block[1]}}
  function follow(){
    for(const piece of battle.cover){
      let body=of(piece)
      if(!body){
        if(piece.fell){
          // The page has missed the fall. The foot knows where it stood.
          const foot=battle.cover.find(p=>p.id===piece.fell.piece)
          if(!foot)continue
          body=new Body(foot,()=>0,'tower');body.fall=restOf(piece.fell,foot);body.angle=PI/2
          body.cells=lying(body,piece);body.bits=bitsOf(foot,body.cells);body.look()
        }else body=new Body(piece,n=>piece.hp[n]/piece.max)
        body.piece=piece;body.stamp=piece.stamp;body.pose({drop:-99})
      }
      if(body.stamp!==piece.stamp){body.stamp=piece.stamp;body.look()}
      body.lift=piece.lift
    }
    for(const body of [...bodies]){
      // A new round has begun while this tower was on its way over: it sinks as it is.
      if(body.rule&&!battle.falling.includes(body.rule)){body.piece=body.rule.body;body.rule=null;body.sinks=true}
      if(!body.piece||battle.cover.includes(body.piece))continue
      const down=battle.sinking.find(p=>p.id===body.piece.id)
      if(down){if(body.piece!==down){body.piece=down;body.sinks=true;const hp=down.hp;body.cells=body.kind==='tower'?lying(body,down):n=>hp[n]/down.max}body.lift=down.lift}
      else body.remove()
    }
  }
  // Which piece stands on which square metre.
  function survey(){
    plan.fill(0);standing.length=1
    for(const p of battle.cover){
      const [W,,D]=p.size,i=standing.push(p)-1,reach=hypot(W,D)/2+1
      for(let z=floor(p.z-reach);z<=p.z+reach;z++)for(let x=floor(p.x-reach);x<=p.x+reach;x++){
        const [a,,b]=p.local({x:x+.5,y:0,z:z+.5})
        if(abs(a)<W/2+.9&&abs(b)<D/2+.9&&x>-128&&z>-128&&x<128&&z<128)plan[x+128+256*(z+128)]=i
      }
    }
  }
  // The top of the block that holds this point, or -1.
  rubble.inside=(x,y,z)=>{
    const p=standing[plan[floor(x)+128+256*(floor(z)+128)]??0]
    if(!p||p.lift<1)return -1
    const dx=x-p.x,dz=z-p.z,[W,,D]=p.size,[u,v,w]=p.block,i=floor((dx*p.cos-dz*p.sin+W/2)/u),j=floor(y/v),k=floor((dx*p.sin+dz*p.cos+D/2)/w)
    return p.stands(i,j,k)?(j+1)*v:-1
  }

  // ---- what flies off ----
  // Throw the blocks of a body as rubble. `push` is the way they are blown, in the world.
  function scatter(body,cells,{push=[0,0,0],speed=5,spread=3,lift=2.5,through=0,share=1,fall=0,big=false}={}){
    const {shape,mesh}=body,[u,v0,w0]=shape.block,most=(software?.6:1)*share,armoured=shape.kind==='bulwark'
    mesh.updateMatrixWorld()
    const few=min(1,46/cells.length)
    for(const n of cells){
      const c=shape.corner(n),toss=(sort,r)=>{
        v.set(c[0]+u*between(.12,.88),c[1]+v0*between(.12,.88),c[2]+w0*between(.12,.88)).applyMatrix4(mesh.matrixWorld)
        const back=random()<through?-between(.5,1.2):1,k=speed*between(.35,1.15)*back/(.6+.5*r)
        rubble.add(sort,v.x,max(v.y,r*.3),v.z,push[0]*k+between(-spread,spread),push[1]*k+between(-.4,1)*lift-fall,push[2]*k+between(-spread,spread),r,7/(.4+r))
      }
      const some=x=>{x*=most*few;return floor(x)+(random()<x%1)}
      for(let i=some(4.5);i>0;i--)toss(CHUNK,.32+1.15*random()**2.2)
      for(let i=some(4);i>0;i--)toss(FLAKE,.35+1.3*random()**2)
      for(let i=some(.7);i>0;i--)toss(WIRE,between(.9,1.7))
      if(big&&random()<.7*few)toss(FLAKE,between(1.6,2.3))
      const edge=shape.cell(n),out=edge[2]===0||edge[2]===shape.grid[2]-1
      if(out&&random()<(armoured?.8:.4)*few)toss(SHEET,armoured?between(1.3,1.7):between(.8,1.4))
    }
  }
  // The effects draw the dust of every event. This is for what happens between two of them.
  const powder=(x,y,z,size,{life=2.6,opacity=.6,...more}={})=>fx.gas.add(PUFF,x,y,z,between(-1,1),between(-1.2,.2),between(-1,1),{size,life:life*between(.8,1.2),color:[.36,.33,.29],opacity,drag:1.6,rise:-.3,swell:.8,turn:random()*2*PI,spin:between(-.1,.1),...more})
  const skirt=(x,z,...rest)=>fx.skirt(x,z,...rest)

  // ---- marks ----
  const local=new T.Matrix4(),point=new T.Vector3(),way=new T.Vector3()
  function markBody(body,at,normal,sort,size,more){
    if(!body.tile)return
    const {shape,mesh}=body
    mesh.updateMatrixWorld();local.copy(mesh.matrixWorld).invert();point.set(...at).applyMatrix4(local);way.set(...normal).transformDirection(local)
    const n=way.toArray(),axis=n.reduce((a,c,i)=>abs(c)>abs(n[a])?i:a,0)
    if(axis===1&&n[1]<0)return
    const [a,b]=unwrap(point.toArray(),axis,sign(n[axis])||1,shape.size)
    coverMark(body.tile,sort,a,b,size,more)
  }
  const find=id=>{for(const b of bodies)if(b.piece?.id===id&&!b.sinks)return b;return null}
  function impact(e){
    if(!e.normal)return
    const spec=battle.fighters[e.who]?.mech.weapons[e.weapon]
    if(!spec)return
    const power=heft(spec.damage*(spec.breach>1?1.6:1)),wide=e.splash?max(1.1,e.splash*.55):.34+.5*power,soot=e.splash?.95:.25+.2*power,sort=e.splash?BLAST:POCK
    const body=e.piece===undefined?null:find(e.piece)
    if(e.piece===undefined){
      if(e.at[1]<1&&e.normal[1]>.5)floorMark(sort,e.at[0],e.at[2],wide*1.15,{power:min(1,.35+.35*power),soot})
    }else if(body){
      markBody(body,e.at,e.normal,sort,wide,{power:min(1,.4+.35*power),soot})
      const [x,,z]=body.shape.local({x:body.shape.x-e.normal[0],y:0,z:body.shape.z-e.normal[2]})
      body.hit(x,z,power*power*(e.splash?90:26)*max(.25,e.at[1]/body.shape.size[1]))
      // Splinters.
      const [a,b,c]=e.normal
      for(let i=floor(1+power*1.6+random());i>0;i--)rubble.add(random()<.6?FLAKE:CHUNK,e.at[0]+a*.3,max(.2,e.at[1]),e.at[2]+c*.3,(a+between(-.8,.8))*between(3,9),(b+between(0,.9))*between(2,7),(c+between(-.8,.8))*between(3,9),between(.12,.3+.16*power),14)
    }
    else{
      // Steel and glass that never break. The glass of the wall begins above its armour, flat in each slot, and leans in.
      const {wall}=ground,glass=e.piece==='wall'&&e.at[1]>wall.height
      if(!glass)dents.add(e.splash?BURN:DENT,e.at,e.normal,wide*1.2,min(1,.5+.3*power),e.piece)
      else if(WALLS.includes((round(atan2(e.at[0],e.at[2])/SLOT)+BAYS)%BAYS)){
        const a=round(atan2(e.at[0],e.at[2])/SLOT)*SLOT,n=[-sin(a),0,-cos(a)],up=e.at[1]-wall.height,off=wall.r-.16-up*tan(TILT)+e.at[0]*n[0]+e.at[2]*n[2]
        dents.add(STAR,[e.at[0]-n[0]*off,e.at[1],e.at[2]-n[2]*off],[n[0]*cos(TILT),-sin(TILT),n[2]*cos(TILT)],wide*1.3)
      }
    }
    // An explosion close to the floor marks it as well.
    if(e.splash&&e.piece!==undefined&&e.at[1]<e.splash*.7)floorMark(BLAST,e.at[0]+e.normal[0]*.6,e.at[2]+e.normal[2]*.6,wide,{power:.3,soot:.7})
  }

  // ---- events ----
  const show={
    impact,
    crumble(e){
      const body=find(e.piece)
      if(!body)return
      const [a,b,c]=e.dir,ram=e.cause==='ram',low=e.cause==='trample',crash=e.cause==='crash',push=ram?[-a,.15,-c]:low?[-a*.5,.1,-c*.5]:[a,max(b,.05),c]
      if(e.cause==='shot'||ram||low||crash)scatter(body,own(body,e.blocks),{push,speed:ram?between(9,14):low?4:crash?1.5:7.5,spread:crash?2.4:ram?3.5:2.6,through:e.cause==='shot'?.42:0,lift:crash?1:3.4,share:e.count>12?.7:1})
      const [x,,z]=body.shape.local({x:body.shape.x+push[0],y:0,z:body.shape.z+push[2]})
      body.hit(x,z,(ram?420:160)*sqrt(e.count))
      floorMark(DUST,e.at[0]+push[0]*1.5,e.at[2]+push[2]*1.5,2+e.size*1.1,{power:.8})
      loosen(body.piece)
    },
    crack(e){
      const [x,y,z]=e.at,[a,,c]=e.dir
      for(let i=3;i>0;i--)rubble.add(FLAKE,x+a*1.2,y+between(-.6,.6),z+c*1.2,a*between(1,4)+between(-1,1),between(0,2),c*between(1,4)+between(-1,1),between(.18,.5),8)
    },
    drop(e){
      const from=find(e.piece)
      if(!from)return
      const mine=new Set(own(from,e.blocks)),{shape}=from,shown=from.shown,body=new Body(shape,n=>mine.has(n)?max(.3,shown[n]||.5):0,'slab')
      body.fall=from.fall??null;body.angle=from.angle??0
      // It swings about the place where it still hangs on the rest.
      const mid=[0,0,0],hold=[0,0,0];let holds=0
      for(const n of mine){
        shape.middle(n).forEach((c,i)=>mid[i]+=c/mine.size)
        const at=shape.cell(n)
        for(let a=0;a<3;a++)for(const by of [-1,1]){
          const o=[...at];o[a]+=by
          if(o[a]<0||o[a]>=shape.grid[a])continue
          const m=shape.index(...o)
          if(!mine.has(m)&&from.cells(m)>0){shape.middle(n).forEach((c,i)=>hold[i]+=c+(i===a?by*shape.block[a]/2:0));holds++}
        }
      }
      const at=holds?hold.map(c=>c/holds):[mid[0]+between(-1,1),mid[1],mid[2]+between(-.5,.5)],x=mid[0]-at[0],z=mid[2]-at[2],far=hypot(x,z)
      body.tilt={at,axis:far>.05?new T.Vector3(z/far,0,-x/far):new T.Vector3(random()-.5,0,random()-.5).normalize(),angle:0,to:between(.09,.17)*(far>.05?1:.5)}
      Object.assign(body,{age:0,hang:e.hang,left:e.left,blocks:e.blocks,mine:[...mine],mid,host:e.piece})
      // It shows as soon as the rest is drawn without it.
      if(job?.body===from)job=null
      from.look();from.rush=1;body.after=[from,from.drawn+1]
    },
    topple(e){
      const fall=battle.falling.find(f=>f.id===e.piece),from=find(e.piece)
      if(!fall||!from)return
      const {body:hp}=fall,body=new Body(from.shape,n=>hp.hp[n]/hp.max,'tower')
      Object.assign(body,{rule:fall,fall:restOf(fall,from.shape),angle:0,age:0,shed:0,lean:{...from.lean},from:hypot(from.lean.x,from.lean.z),flicker:1.4})
      body.shown.set(from.shown.map((s,n)=>hp.hp[n]>0?s:0))
      // Until the two new shapes are there, the old one falls: the foot takes the empty mesh.
      for(const part of ['mesh','slot'])[from[part],body[part]]=[body[part],from[part]]
      from.key='';from.look();from.rush=0;body.rush=1;from.lean.x=from.lean.z=0;body.write();from.write()
      // The foot is crushed on the side that carries everything now.
      const {row,axis,sign:way}=body.fall,cells=[...hp.hp.keys()].filter(n=>{const c=from.shape.cell(n);return c[1]===row&&(way>0?c[axis]===from.shape.grid[axis]-1:c[axis]===0)})
      scatter(from,cells,{push:fall.way,speed:4.5,spread:2.4,lift:1.6,share:.8})
    },
    crash(e){
      if(!e.tower){
        const body=[...bodies].find(b=>b.kind==='slab'&&b.host===e.piece&&b.blocks[0]===e.blocks[0])
        if(!body)return
        body.pose(slabPose(body,body.left))
        scatter(body,body.mine,{speed:0,spread:3.4,lift:2.2,fall:2,big:true})
        const at=v.set(...body.mid).applyMatrix4(body.mesh.matrix).toArray(),size=e.size
        floorMark(CRUSH,at[0],at[2],1.1+size*.7,{power:.75});floorMark(DUST,at[0],at[2],2.5+size*1.3,{power:.9})
        body.remove()
        return
      }
      const piece=battle.cover.find(p=>p.id===e.piece),body=[...bodies].find(b=>b.kind==='tower'&&b.rule&&b.id+'-down'===e.piece)
      if(!body)return
      const {fall,rule}=body,[x0,z0]=rule.from,{way:dir,height,width}=rule,across=[dir[2],-dir[0]]
      body.angle=PI/2;body.rule=null;body.lean.x=body.lean.z=0;body.jolt.vy=2.6;body.pose({angle:PI/2,fall})
      const {from}=piece?.fell??{from:[]},gone=e.blocks.map(m=>from[m]).filter(n=>n!==undefined)
      scatter(body,gone,{push:[dir[0]*.5,.2,dir[2]*.5],speed:6,spread:6,lift:4.5,big:true})
      if(piece){body.piece=piece;body.stamp=-1;body.cells=lying(body,piece);body.bits=bitsOf(body.shape,body.cells);body.key='';body.look();body.rush=1}
      else body.remove()
      // The strip that it hit: crushed plates, and lumps that skid out to both sides.
      for(let d=1;d<height;d+=2.2){
        const x=x0+dir[0]*d,z=z0+dir[2]*d
        floorMark(CRUSH,x+between(-1,1),z+between(-1,1),width*.55+between(.4,1.6),{power:.95});floorMark(DUST,x+across[0]*between(-3,3),z+across[1]*between(-3,3),width*.9+between(1,4),{power:1})
        for(const s of [-1,1]){
          const k=between(5,12);rubble.add(random()<.5?CHUNK:FLAKE,x+across[0]*s*width*.5,.6,z+across[1]*s*width*.5,across[0]*s*k,between(1,5),across[1]*s*k,between(.3,1),9)
        }
      }
      for(const p of battle.cover)loosen(p)
    },
    // A mech that falls breaks the plates that it lands on.
    thud(e){
      const [x,,z]=e.at,w=battle.fighters[e.who].mech.chassis.mass*sqrt(e.load)
      if(e.normal[1]<.5||e.at[1]>1||w<.3)return
      floorMark(CRUSH,x,z,1.2+3.2*w,{power:.3+.45*w});floorMark(DUST,x,z,2+4*w,{power:.35+.3*w})
    },
    scrape(e){
      const [x,,z]=e.at,dx=x-e.from[0],dz=z-e.from[2],wide=.5
      floorMark(SCRAPE,x-dx/2,z-dz/2,wide,{turn:atan2(dz,dx),long:hypot(dx,dz)/2/wide*1.7,power:1})
    },
    step(e){if(rubble.count)rubble.kick(e.at[0],e.at[2],1.7,2.2)},
    restage(){
      // Lumps that lie on a wall come down when it goes, and steel that is gone takes its holes along.
      for(const p of battle.sinking)loosen(p)
      dents.keep(new Set(battle.solids.map(s=>s.id)).add('wall'))
      for(const p of battle.cover)if(p.lift<1&&tile.has(p.id)){coverSheet.wipe(tile.get(p.id));rubble.kick(p.x,p.z,hypot(p.size[0],p.size[2])/2,5)}
    }
  }
  function loosen(p){if(p)rubble.loosen((x,y,z)=>hypot(x-p.x,z-p.z)<hypot(p.size[0],p.size[2])/2+2)}
  function slabPose({hang,tilt,fall,angle},t){
    const h=min(1,t/hang),on=max(0,t-hang),speed=2*tilt.to/hang
    // Bars give one after the other: it goes in jerks, then it is free.
    const jerk=t<hang?.82+.18*Math.round(h*4)/4:1
    tilt.angle=tilt.to*h*h*jerk+speed*on*.75+.9*on*on
    return {fall,angle,tilt,drop:-.16*h*h*jerk-G/2*on*on}
  }

  return {
    reset(next,all){
      match=next;battle=next.battle;cast=all;clock=0;terrain=-1
      for(const b of [...bodies])b.remove()
      while(warming.length)group.remove(warming.pop())
      slots.length=0;for(let i=SLOTS-2;i>=0;i--)slots.push(i)
      queue.clear();rubble.clear();dents.clear();floorSheet.clear();coverSheet.clear()
      follow();for(const b of [...queue])b.draw()
      prime()
      for(const b of bodies)place(b,0)
      warm()
      pipeline.stale()
    },
    event(e){show[e.type]?.(e)},
    update(world,_,dt){
      clock+=world
      if(clock>.5)while(warming.length)group.remove(warming.pop())
      if(battle.terrain!==terrain){terrain=battle.terrain;survey()}
      follow();sight.plain=pipeline.quality.detail===0?16:46
      // A little of the new shapes for each picture. What falls comes first, then what it fell from, then what broke and
      // what rises. What was begun gets finished.
      const until=performance.now()+(software?1e3:[...queue].some(b=>rank(b)<2)?4:queue.size>6?2.5:1.3)
      while(queue.size){const b=job?.body??[...queue].sort((a,b)=>rank(a)-rank(b))[0];if(!b.draw(until)||performance.now()>until)break}
      for(const b of [...bodies])place(b,world)
      kicks(world);rubble.update(world)
      // The shadow map of everything that stands is drawn again a while after the last change, and five times a second
      // while a tower falls or cover rises.
      if(grown&&(wait-=dt)<=0){wait=.2;pipeline.shade()}
      grown=false
      if(stale>0&&(stale-=dt)<=0)pipeline.stale()
      material.uniforms.beat.value=clock
    },
    face(){flushScars(r)},
    bodies,rubble,material
  }

  // Concrete that breaks takes other code than whole concrete, and the first time is the slowest. So the first time is
  // behind the loading screen.
  function prime(){
    if(primed)return
    primed=true
    for(const kind of ['pylon','rampart']){
      const b=[...bodies].find(b=>b.shape.kind===kind)
      if(b)for(const _ of draft(b.shape,n=>n%5?1:0,b.lat,soup));
    }
  }
  // Slabs that come down and the cover of the next round need buffers of their own. They reach the graphics card with
  // the first picture, behind triangles without a size.
  function warm(){
    const stages=match.ground.stages??[],rising=stages.map(({solids},i)=>i?solids.filter(p=>KINDS[p.kind]&&!stages[i-1].solids.includes(p)).length:0),need=3+max(0,...rising)
    while(spares.length>need+4)spares.pop().dispose()
    while(spares.length<need)spares.push(room(24000))
    for(const g of spares){const m=new T.Mesh(g,material);g.setDrawRange(0,3);g.attributes.position.array.fill(0,0,9);g.attributes.position.needsUpdate=true;m.frustumCulled=false;group.add(m);warming.push(m)}
  }
  function rank(b){return b.kind==='slab'?0:b.rush??(b.lift<1?3:2)}
  function place(b,dt){
    let moving=b.swing(dt)
    b.age=(b.age??0)+dt;b.ease(dt)
    if(b.kind==='slab'){
      const [host,n]=b.after;b.mesh.visible=b.drawn>0&&(host.drawn>=n||!bodies.has(host))
      b.pose(slabPose(b,b.age));moving=true
      if(b.age>b.hang&&random()<dt*14){v.set(...b.mid).applyMatrix4(b.mesh.matrix);powder(v.x+between(-1.5,1.5),v.y,v.z+between(-1,1),between(.9,1.7))}
      if(b.age>b.left+1)b.remove()
    }else if(b.rule){
      // On its way over. It starts from the lean that it had.
      const a=b.rule.angle,k=exp(-b.age/.5),was=b.fall.now??b.fall.low;b.angle=max(0,a-.05*k);b.fall.now=b.rule.low
      if(was>b.rule.seat&&b.rule.low<=b.rule.seat)thud(b)
      b.lean.x*=exp(-dt*5);b.lean.z*=exp(-dt*5)
      const quake=.006*exp(-b.age*1.2);b.jolt.x+=quake*between(-1,1);b.jolt.z+=quake*between(-1,1)
      b.pose({angle:b.angle,fall:b.fall});moving=true
      flicker(b);shed(b,dt);grown=true
    }else if(b.piece){
      const {size}=b.shape,h=b.kind==='tower'&&b.angle>1.5?size[b.fall.axis]:size[1],up=b.lift*b.lift*(3-2*b.lift),rising=b.lift<1
      if(b.kind==='piece'){const l=leaning(b);if(l)moving=true}
      if(rising){moving=grown=true;b.jolt.x+=between(-1,1)*4e-4;b.jolt.z+=between(-1,1)*4e-4;if(random()<dt*4)skirt(b.shape.x+between(-.4,.4)*size[0],b.shape.z+between(-.4,.4)*size[2],2,size[2]*.4,3,1.1,{opacity:.4})}
      b.pose({drop:-(h+1.2)*(1-up),fall:b.fall,angle:b.angle});
      // A new shape goes to the graphics card with its first picture, one piece after the other, while it is still below the floor.
      b.mesh.visible=b.mesh.geometry.most>0&&(up>.002||b.fresh>0);b.mesh.frustumCulled=!(b.fresh-->0)
    }
    const still=!moving,{userData}=b.mesh
    if(userData.still!==still){userData.still=still;userData.shade=b.kind!=='slab';if(still)stale=max(stale,.3)}
  }
  // A tower that has lost part of its foot leans towards the gap, a warning before it goes. It creeps in jerks.
  function leaning(b){
    const p=b.piece
    if(b.asked!==p.stamp){
      b.asked=p.stamp;b.goal={x:0,z:0}
      const [A,B,C]=p.grid,[u,v,w]=p.block
      if(p.left<1&&p.size[1]>1.2*min(p.size[0],p.size[2])){
        let worst=0
        for(let j=0;j<B-2;j++){
          let n=0,x=0,z=0,up=0,ux=0,uz=0
          for(let k=0;k<C;k++)for(let i=0;i<A;i++){
            const cx=(i+.5)*u-p.size[0]/2,cz=(k+.5)*w-p.size[2]/2
            if(p.stands(i,j,k)){const h=p.hp[p.index(i,j,k)]/p.max;n+=h;x+=cx*h;z+=cz*h}
            for(let m=j+1;m<B;m++)if(p.stands(i,m,k)){up++;ux+=cx;uz+=cz}
          }
          if(!n||!up)continue
          const dx=(ux/up-x/n)/(p.size[0]/2),dz=(uz/up-z/n)/(p.size[2]/2),far=hypot(dx,dz)
          if(far>worst){worst=far;const k=LEAN*min(1,far*1.5)/far;b.goal={x:dx*k,z:dz*k}}
        }
      }
    }
    const {lean,goal}=b,gx=goal.x-lean.x,gz=goal.z-lean.z,far=hypot(gx,gz)
    if(far<2e-4)return false
    b.creep=(b.creep??0)-.016
    if(b.creep<=0){b.creep=between(.12,.4);const k=min(1,between(.18,.4)+.0008/far);b.jolt.vx+=gx*k*3;b.jolt.vz+=gz*k*3;b.step={x:gx*k,z:gz*k}}
    const s=b.step??{x:0,z:0};lean.x+=s.x*.16;lean.z+=s.z*.16;s.x*=.84;s.z*=.84
    return true
  }
  // It slams down on what is left of its foot: dust shoots out all round, and it stands there for one more moment.
  function thud(b){
    const {shape:s}=b,[W,,D]=s.size
    b.jolt.vx+=between(-.12,.12);b.jolt.vz+=between(-.12,.12)
    for(let i=0;i<16;i++){
      const a=i/16*2*PI,x=cos(a)*W*.55,z=sin(a)*D*.6,[X,,Z]=s.world([x,0,z]),dx=X-s.x,dz=Z-s.z,k=between(4,11)/hypot(dx,dz)
      rubble.add(random()<.55?CHUNK:FLAKE,X,between(.4,b.rule.seat+1),Z,dx*k,between(1,4),dz*k,between(.25,.85),9)
    }
    skirt(s.x,s.z,11,D*.5,11,2.4,{color:[.38,.35,.31],opacity:.75,life:3.4});floorMark(CRUSH,s.x,s.z,hypot(W,D)*.62,{power:.7});floorMark(DUST,s.x,s.z,hypot(W,D)*1.1,{power:.9})
  }
  // The lamps of a tower that falls stutter and die.
  function flicker(b){
    if(b.flicker<=0)return
    b.flicker-=.016
    const on=b.flicker>0&&random()<.55
    for(let n=0;n<b.shown.length;n++)if(b.cells(n)>0)b.shown[n]=on?.8:.34
    b.easing=false;b.write()
  }
  // It breaks up on the way: pieces come off at the edge that it turns over, and dust runs down.
  function shed(b,dt){
    b.shed-=dt
    if(b.shed>0)return
    b.shed=.07
    const {axis,sign:way,edge,low}=b.fall,s=b.shape,k=(random()-.5)*s.size[2-axis],high=random()<.35?between(2,s.size[1]-low):between(0,1.2)
    v.set(edge[0],low+high,edge[2]);v.setComponent(2-axis,k);v.applyMatrix4(b.mesh.matrix)
    const [x,,z]=b.rule.way,go=b.rule.spin*high*.5
    rubble.add(random()<.5?CHUNK:FLAKE,v.x,v.y,v.z,x*go+between(-1.5,1.5),between(-1,1),z*go+between(-1.5,1.5),between(.25,.8),7)
    if(random()<.5)powder(v.x,v.y,v.z,between(1.2,2.6),{life:3})
  }
  // Mechs wade through what lies there.
  function kicks(dt){
    for(const c of cast){
      const {drive,alive,mech}=c.fighter
      c.kick=(c.kick??0)-dt
      if(!alive||c.kick>0||drive.altitude>1)continue
      const speed=hypot(drive.vel.x,drive.vel.z)
      if(speed<3)continue
      c.kick=.1;rubble.kick(drive.pos.x,drive.pos.z,mech.chassis.radius*.85,1.2+speed*.13,drive.vel.x,drive.vel.z)
    }
  }
}
