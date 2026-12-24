// Cover that breaks. A piece is a grid of blocks of about two metres. A shot hurts the block that it
// meets, a broken block leaves a hole, and what nothing holds up any more falls. When the foot of a
// tall piece gives way on one side, all of it topples towards that side and stays there as low cover.
// The outer wall and the floor never break. Contract for the other parts: src/arena/cover/README.md
import {Vector3, Quaternion} from 'three'
import {turned} from '../mech/drive.js'
import {cast, solid} from './shapes.js'

const {abs,ceil,cos,sin,min,max,round,floor,sqrt,hypot,PI}=Math,UP=new Vector3(0,1,0)
const clamp=(n,lo,hi)=>max(lo,min(hi,n)),tidy=v=>v.map(n=>round(n*1e3)/1e3)

// block: about how big one is. hp: what it takes to break one, on the scale of a duel.
export const KINDS={
  rampart:{material:'concrete',block:[2,1.9,2.5],hp:48},
  bulwark:{material:'concrete',block:[1.85,1.6,2],hp:40},
  barrier:{material:'concrete',block:[1.9,1.7,1.7],hp:32},
  pylon:{material:'concrete',block:[2,1.9,2.5],hp:56}
}
const REACH=1            // blocks that may hang beside one with something under it
const THROUGH=.6         // share of the rest of a blow that goes on into the block behind
const BURST=.25          // share of it that tears at each block beside the broken one
const LEE=.35            // share of a blast that reaches a block behind another
const bite=({damage,breach=1,splash})=>damage*breach*(splash>3?1.5:1)     // what a shot does to concrete: big shells dig
const RUIN=.12           // a piece with less than this left falls apart
const FALL=20            // m/s²
const TALL=1.6           // a part topples in one piece when it is this many times higher than its foot is deep
const HANG=.3            // seconds that loose blocks still hang on their steel before they fall
const STUMP=2.4          // metres. Lower remains are trampled
const RAM={from:8,force:.16,wait:.5,high:.9,press:11}   // metres per second. `press`: what thrusters are worth against a wall that already stopped the mech
const TOWER={damage:80,parts:3,stun:1.4,shove:4},SLAB={damage:18,most:70,reach:1}
const RISE=6             // seconds for new cover to come up and old cover to go down

export class Piece{
  constructor({id,kind,at:[x,z],yaw=0,size,rounds},{grid,hp,lift=1,fell=null}={}){
    const {block,material,hp:full}=KINDS[kind]
    grid??=size.map((n,i)=>max(1,round(n/block[i])))
    Object.assign(this,{id,kind,material,rounds,at:[x,z],x,z,yaw,size,grid,max:full,lift,fell,by:null,cos:cos(yaw),sin:sin(yaw),solids:[],stamp:0})
    this.block=size.map((n,i)=>n/grid[i])
    this.hp=hp??new Float32Array(grid[0]*grid[1]*grid[2]).fill(full)
    this.first=this.hp.length
  }
  index(i,j,k){return i+this.grid[0]*(j+this.grid[1]*k)}
  cell(n){const [a,b]=this.grid;return [n%a,floor(n/a)%b,floor(n/(a*b))]}
  stands(i,j,k){const [a,b,c]=this.grid;return i>=0&&j>=0&&k>=0&&i<a&&j<b&&k<c&&this.hp[this.index(i,j,k)]>0}
  get standing(){let n=0;for(const h of this.hp)n+=h>0;return n}
  get left(){return this.standing/this.first}
  // Lower corner of a block in the frame of the piece: X along it, Y up from the floor, Z through it.
  corner(n){const [i,j,k]=this.cell(n),[u,v,w]=this.block;return [i*u-this.size[0]/2,j*v,k*w-this.size[2]/2]}
  middle(n){return this.corner(n).map((c,i)=>c+this.block[i]/2)}
  local(p){const x=p.x-this.x,z=p.z-this.z;return [x*this.cos-z*this.sin,p.y,x*this.sin+z*this.cos]}
  turn([x,y,z]){return [x*this.cos+z*this.sin,y,z*this.cos-x*this.sin]}
  world(p){const [x,y,z]=this.turn(p);return [x+this.x,y,z+this.z]}
  // Metres from a point in the frame of the piece to a block.
  gap(n,p){const a=this.corner(n);return hypot(...a.map((c,i)=>max(c-p[i],0,p[i]-c-this.block[i])))}
  nearest(p,most=Infinity){
    let best=-1
    this.hp.forEach((h,n)=>{if(h>0){const d=this.gap(n,p);if(d<most){most=d;best=n}}})
    return best
  }
}

// The fewest boxes that a simple search finds for the blocks that still stand.
function merge(piece,has){
  const [a,b,c]=piece.grid,free=new Set(),boxes=[],at=(i,j,k)=>i+a*(j+b*k)
  for(let k=0;k<c;k++)for(let j=0;j<b;j++)for(let i=0;i<a;i++)if(has(i,j,k))free.add(at(i,j,k))
  const all=(i0,i1,j0,j1,k0,k1)=>{for(let k=k0;k<k1;k++)for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++)if(!free.has(at(i,j,k)))return false;return true}
  for(let k=0;k<c;k++)for(let j=0;j<b;j++)for(let i=0;i<a;i++){
    if(!free.has(at(i,j,k)))continue
    let i1=i+1,j1=j+1,k1=k+1
    while(i1<a&&all(i1,i1+1,j,j1,k,k1))i1++
    while(j1<b&&all(i,i1,j1,j1+1,k,k1))j1++
    while(k1<c&&all(i,i1,j,j1,k1,k1+1))k1++
    for(let z=k;z<k1;z++)for(let y=j;y<j1;y++)for(let x=i;x<i1;x++)free.delete(at(x,y,z))
    const [u,v,w]=piece.block,[W,,D]=piece.size
    boxes.push([i*u-W/2,j*v,k*w-D/2,i1*u-W/2,j1*v,k1*w-D/2])
  }
  return boxes
}
// The solids of a piece: one box for each stretch without a gap that is equally deep all along.
function stretches(piece){
  const {grid,block,size,yaw}=piece,long=size[0]>=size[2]?0:2,wide=2-long,runs=[],stump=top=>top*block[1]<=STUMP
  for(let n=0;n<grid[long];n++){
    let top=0,lo=Infinity,hi=0
    for(let j=0;j<grid[1];j++)for(let m=0;m<grid[wide];m++)if(long?piece.stands(m,j,n):piece.stands(n,j,m)){top=j+1;lo=min(lo,m);hi=max(hi,m+1)}
    const last=runs.at(-1)
    if(!top)continue
    // A low sill between two high parts is a way through, or a place to jump over.
    if(last?.to===n-1&&last.lo===lo&&last.hi===hi&&abs(last.top-top)<2&&stump(last.top)===stump(top)){last.to=n;last.top=max(last.top,top)}
    else runs.push({from:n,to:n,top,lo,hi})
  }
  return runs.map(({from,to,top,lo,hi})=>{
    const span=[0,0,0],mid=[0,0,0]
    for(const [axis,a,b] of [[long,from,to+1],[wide,lo,hi]]){span[axis]=(b-a)*block[axis];mid[axis]=(a+b)/2*block[axis]-size[axis]/2}
    const height=top*block[1],[x,,z]=piece.world(mid),inside=(i,k)=>{const n=long?k:i;return n>=from&&n<=to}
    return {shape:'box',id:piece.id,piece,x,z,yaw,height,half:[span[0]/2,height/2,span[2]/2],at:new Vector3(x,height/2,z),
      turn:new Quaternion().setFromAxisAngle(UP,yaw),boxes:merge(piece,(i,j,k)=>inside(i,k)&&piece.stands(i,j,k))}
  })
}

// Blocks that nothing holds: there is no way down from them with at most REACH steps to the side.
function loose(piece){
  const {hp,grid}=piece,cost=new Uint8Array(hp.length).fill(99)
  for(let again=true;again;){
    again=false
    for(let n=0;n<hp.length;n++){
      if(hp[n]<=0)continue
      const [i,j,k]=piece.cell(n),from=(a,b,c,more)=>piece.stands(a,b,c)?cost[piece.index(a,b,c)]+more:99
      const best=j?min(from(i,j-1,k,0),from(i,j+1,k,1),from(i-1,j,k,1),from(i+1,j,k,1),from(i,j,k-1,1),from(i,j,k+1,1)):0
      if(best<cost[n]){cost[n]=best;again=true}
    }
  }
  return [...hp.keys()].filter(n=>hp[n]>0&&cost[n]>REACH)
}
// Blocks that touch each other come down as one.
function groups(piece,cells){
  const rest=new Set(cells),out=[]
  for(const first of rest){
    const group=[first];rest.delete(first)
    for(const n of group){
      const at=piece.cell(n)
      for(const axis of [0,1,2])for(const by of [-1,1]){
        const c=at.map((v,a)=>a===axis?v+by:v),m=piece.index(...c)
        if(c[axis]>=0&&c[axis]<piece.grid[axis]&&rest.has(m)){rest.delete(m);group.push(m)}
      }
    }
    out.push(group)
  }
  return out
}
// Metres that a group can fall until one of its blocks meets something that stands, or the floor.
function room(piece,group){
  return min(...group.map(n=>{const [i,j,k]=piece.cell(n);let b=j;while(b>0&&!piece.stands(i,b-1,k))b--;return (j-b)*piece.block[1]}))
}
// Where a tall piece gives way: the lowest row that does not reach under the middle of what it carries.
// Returns {row,axis,sign,edge}: the way it falls and the line that it turns over.
function weak(piece){
  const {grid:[a,b,c],block:[u,v,w],size}=piece
  for(let row=0;row<b-1;row++){
    const foot={n:0,x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity,x:0,z:0},load={n:0,x:0,z:0,top:0}
    for(let n=0;n<piece.hp.length;n++){
      if(piece.hp[n]<=0)continue
      const [i,j,k]=piece.cell(n),x=(i+.5)*u-size[0]/2,z=(k+.5)*w-size[2]/2
      if(j===row){foot.n++;foot.x+=x;foot.z+=z;foot.x0=min(foot.x0,x-u/2);foot.x1=max(foot.x1,x+u/2);foot.z0=min(foot.z0,z-w/2);foot.z1=max(foot.z1,z+w/2)}
      if(j>row){load.n++;load.x+=x;load.z+=z;load.top=max(load.top,(j+1)*v)}
    }
    if(!load.n)return null
    const high=load.top-(row+1)*v,mx=load.x/load.n,mz=load.z/load.n
    if(high<TALL*min(size[0],size[2]))return null
    if(!foot.n)return {row,axis:null}
    // Nothing goes over a side that is longer than the part is high: a wall does not stand up on its end.
    const may=([axis])=>size[axis]<=high
    // Signed room between the middle of the load and each edge of the foot.
    const ways=[[2,-1,mz-foot.z0],[2,1,foot.z1-mz],[0,-1,mx-foot.x0],[0,1,foot.x1-mx]].filter(may)
    const [axis,sign,room]=ways.reduce((x,y)=>y[2]<x[2]-1e-3?y:x)
    if(room<.1)return {row,axis,sign}
    // Too little is left to carry it. It goes over to the side where more is missing.
    if(foot.n<a*c*.34){
      const lean=[[2,mz-foot.z/foot.n],[0,mx-foot.x/foot.n]].filter(may).reduce((x,y)=>abs(y[1])>abs(x[1])?y:x)
      return abs(lean[1])>.05?{row,axis:lean[0],sign:Math.sign(lean[1])}:{row,axis:null}
    }
  }
  return null
}

export const cover=battle=>{
  const {arena}=battle,{wall}=arena
  const pieces=battle.cover=[],hits=[],drops=[]
  battle.falling=[];battle.sinking=[];battle.terrain=0
  const rammed=new Map(),speed=new Map()
  const blame=by=>battle.fighters[by]??null

  // Put the solids of the pieces back into the list that everybody reads. The list stays the same object.
  function publish(piece){
    const old=piece.solids,now=piece.solids=piece.standing?stretches(piece):[]
    // Keep the box of a stretch that was there before: a mech may be standing over it.
    now.forEach((s,i)=>{
      const was=old.find(o=>!o.used&&cast(new Vector3(s.x,0,s.z),new Vector3(0,.1,0),{...o,boxes:null})<=1)
      if(was){was.used=true;now[i]=Object.assign(was,s)}
      else for(const f of battle.fighters)if(old.some(o=>f.over.has(o)))f.over.add(s)
    })
    for(const o of old)if(!o.used)for(const f of battle.fighters)f.over.delete(o)
    for(const s of now)delete s.used
    piece.stamp++;list()
  }
  // Other systems keep their own boxes in the list, such as the racks of the crane.
  function list(){const all=battle.solids;battle.terrain++;all.splice(0,Infinity,...all.filter(s=>!s.piece),...pieces.flatMap(p=>p.solids))}
  function add(spec,options){
    const piece=new Piece(spec,options)
    piece.id??=pieces.length
    pieces.push(piece);publish(piece)
    return piece
  }
  function remove(piece){pieces.splice(pieces.indexOf(piece),1);piece.hp.fill(0);publish(piece)}

  const steel=(spec,i)=>Object.assign(solid(spec),{id:spec.id??i,kind:spec.kind,fixed:true}),place=(spec,i)=>KINDS[spec.kind]?null:steel(spec,i)
  battle.solids.splice(0,Infinity,...arena.solids.map(place).filter(Boolean))
  arena.solids.forEach((spec,i)=>{if(KINDS[spec.kind])add({id:i,...spec})})

  const tell=(type,piece,cells,more)=>{
    const mid=[0,0,0]
    for(const n of cells)piece.middle(n).forEach((c,i)=>mid[i]+=c/cells.length)
    battle.emit(type,{piece:piece.id,kind:piece.kind,material:piece.material,by:piece.by,at:tidy(piece.world(mid)),count:cells.length,
      size:tidy([Math.cbrt(cells.length*piece.block[0]*piece.block[1]*piece.block[2])])[0],blocks:cells,...more})
  }
  // Hurt some blocks: [[index,amount]]. Then see what comes down with them.
  function hurt(piece,list,{by=null,dir=[0,-1,0],cause='shot'}={}){
    const broken=[]
    if(by!==null)piece.by=by
    for(const [n,amount] of list){
      const was=piece.hp[n]
      if(was<=0||!(amount>0))continue
      const now=piece.hp[n]=max(0,was-amount)
      if(now<=0)broken.push(n)
      else if(was>piece.max/2&&now<=piece.max/2)tell('crack',piece,[n],{dir:tidy(dir)})
    }
    piece.stamp++
    if(!broken.length)return
    tell('crumble',piece,broken,{dir:tidy(dir),cause})
    collapse(piece,dir)
  }
  function collapse(piece,dir){
    const lean=weak(piece)
    if(lean)topple(piece,lean,dir)
    const down=loose(piece)
    if(down.length){
      for(const n of down)piece.hp[n]=0
      for(const cells of groups(piece,down)){
        const fall=room(piece,cells),left=HANG+sqrt(2*max(.1,fall)/FALL)
        drops.push({piece,cells,left,by:piece.by});tell('drop',piece,cells,{left:tidy([left])[0],hang:HANG,fall:tidy([fall])[0]})
      }
    }
    const rest=[...piece.hp.keys()].filter(n=>piece.hp[n]>0)
    if(rest.length&&rest.length<piece.first*RUIN){
      for(const n of rest)piece.hp[n]=0
      tell('crumble',piece,rest,{dir:[0,-1,0],cause:'crash'})
    }
    publish(piece)
    if(!piece.solids.length&&piece.fell)pieces.splice(pieces.indexOf(piece),1)
  }

  // ---- towers ----
  function topple(piece,{row,axis,sign},dir){
    // Without a foot at all it goes the way the last shot went.
    if(axis===null){
      const [x,,z]=piece.local({x:dir[0]+piece.x,y:0,z:dir[2]+piece.z})
      axis=abs(x)>abs(z)?0:2;if(piece.size[axis]>piece.size[2-axis]&&piece.size[axis]>piece.size[1]-(row+1)*piece.block[1])axis=2-axis
      sign=Math.sign(axis?z:x)||1
    }
    const {block,grid,size}=piece,hp=new Float32Array(piece.hp.length),cells=[]
    for(let n=0;n<hp.length;n++)if(piece.hp[n]>0&&piece.cell(n)[1]>row){hp[n]=piece.hp[n];piece.hp[n]=0;cells.push(n)}
    const body=new Piece({...piece,at:piece.at},{grid,hp}),low=(row+1)*block[1],top=max(...cells.map(n=>piece.corner(n)[1]))+block[1]
    const height=top-low,out=[0,0,0];out[axis]=sign
    const way=piece.turn(out),edge=out.map(n=>n*size[axis]/2),from=piece.world(edge),to=from.map((n,i)=>n+way[i]*height)
    const fall={id:piece.id,piece,body,row,axis,sign,low,height,way,edge,angle:.05,spin:0,width:size[2-axis],from:[from[0],from[2]],to:[to[0],to[2]],left:0,by:piece.by}
    // Its weight crushes what is left of the row under it. It drops by that much, slams down on the rest and goes over.
    const crushed=[...piece.hp.keys()].filter(n=>piece.hp[n]>0&&piece.cell(n)[1]===row)
    for(const n of crushed)piece.hp[n]=0
    Object.assign(fall,{seat:row*block[1]+.35,sink:0,thud:sqrt(2*(block[1]-.35)/FALL)})
    const trial={...fall}
    while(trial.angle<PI/2){swing(trial,1/120);fall.left+=1/120}
    battle.falling.push(fall)
    tell('topple',piece,cells,{to:tidy(fall.to),height:tidy([height])[0],left:tidy([fall.left])[0],thud:tidy([fall.thud])[0]})
    if(crushed.length)tell('crumble',piece,crushed,{dir:[0,-1,0],cause:'crash'})
  }
  const swing=(fall,dt)=>{
    fall.spin+=1.5*FALL/fall.height*sin(fall.angle)*dt;fall.angle+=fall.spin*dt
    if(fall.low>fall.seat){fall.sink+=FALL*dt;fall.low=max(fall.seat,fall.low-fall.sink*dt)}
  }
  // The falling body as a tilted box, for shots.
  function tilted({body,axis,sign,low,height,edge,angle,width}){
    const half=[0,0,0],mid=[0,0,0],lean=min(angle,PI/2),s=sin(lean),c=cos(lean),deep=body.size[axis]/2
    half[1]=height/2;half[axis]=deep;half[2-axis]=width/2
    // It turns over the lower edge on that side, which slides to the floor on the way.
    const y=low*c
    mid[axis]=edge[axis]+sign*(height/2*s-deep*c);mid[1]=y+height/2*c+deep*s
    const [x,h,z]=body.world(mid),tilt=axis?new Vector3(sign,0,0):new Vector3(0,0,-sign)
    return {shape:'box',at:new Vector3(x,h,z),half,turn:new Quaternion().setFromAxisAngle(UP,body.yaw).multiply(new Quaternion().setFromAxisAngle(tilt,lean))}
  }
  // The same blocks lying down. What was up is now away from the foot, and the side it fell on is below.
  function lying({piece,body,row,axis,sign,height,edge}){
    const [a,,c]=body.grid,rows=round(height/body.block[1]),grid=axis?[a,c,rows]:[rows,a,c]
    const mid=[0,0,0];mid[axis]=edge[axis]+sign*height/2
    const [x,,z]=body.world(mid),size=[0,0,0]
    size[axis]=height;size[1]=body.size[axis];size[2-axis]=body.size[2-axis]
    const hp=new Float32Array(grid[0]*grid[1]*grid[2]),from=new Int16Array(hp.length)
    const next=new Piece({id:piece.id+'-down',kind:piece.kind,at:[x,z],yaw:piece.yaw,size,rounds:piece.rounds},{grid,hp,fell:{piece:piece.id,from,row,axis,sign}})
    for(let n=0;n<body.hp.length;n++){
      const [i,j,k]=body.cell(n),up=j-row-1
      if(up<0||up>=rows)continue
      const far=sign>0?up:rows-1-up,under=axis?(sign>0?c-1-k:k):(sign>0?a-1-i:i)
      const to=axis?next.index(i,under,far):next.index(far,under,k)
      hp[to]=body.hp[n];from[to]=n
    }
    return next
  }
  function crash(fall){
    const {piece,height,width,way,by}=fall,next=lying(fall),rows=round(height/piece.block[1]),along=fall.axis,{grid}=next
    // The far end hits hardest, and the trunk snaps across in one or two places.
    const snap=new Set([round(rows*(.3+.2*battle.random())),round(rows*(.62+.2*battle.random()))]),gone=[]
    for(let n=0;n<next.hp.length;n++){
      if(next.hp[n]<=0)continue
      const at=next.cell(n)[along],far=fall.sign>0?at:grid[along]-1-at
      const blow=snap.has(far)&&battle.random()<.8?2:.15+battle.random()*(.45+.75*far/rows)
      next.hp[n]-=blow*next.max
      const [x,,z]=next.world(next.middle(n))
      if(next.hp[n]<=0||hypot(x,z)>arena.radius+4){next.hp[n]=0;gone.push(n)}
    }
    next.first=max(1,next.standing);next.by=by
    const strip={piece:next.id,tower:true,from:tidy(fall.from),to:tidy(fall.to),count:piece.hp.length,height:tidy([height])[0]}
    pieces.push(next)
    tell('crash',next,[...next.hp.keys()],{...strip,blocks:gone})
    collapse(next,way)
    if(piece.standing)hurt(piece,[...piece.hp.keys()].map(n=>[n,piece.max*(.3+.7*battle.random())]),{dir:way,cause:'crash'})
    // Inside the strip: how far along it and how far off its middle.
    const place=(x,z)=>{const u=x-fall.from[0],w=z-fall.from[1];return [u*way[0]+w*way[2],abs(u*way[2]-w*way[0])]}
    for(const other of [...pieces])if(other!==next&&other!==piece){
      const list=[]
      other.hp.forEach((h,n)=>{
        if(h<=0)return
        const [x,y,z]=other.world(other.middle(n)),[u,w]=place(x,z)
        if(u>0&&u<height&&w<width/2+.5&&y<9)list.push([n,other.max*(.5+battle.random())])
      })
      if(list.length)hurt(other,list,{by,dir:[0,-1,0],cause:'crash'})
    }
    for(const f of battle.fighters){
      const {pos,altitude}=f.drive,r=f.mech.chassis.radius,[u,w]=place(pos.x,pos.z)
      if(!f.alive||u<-r*.5||u>height+r||w>width/2+r||altitude>piece.size[fall.axis])continue
      for(const s of next.solids)f.over.add(s)
      crush(f,by,TOWER,'tower')
      battle.shove(f,new Vector3(pos.x-fall.from[0]-way[0]*u,0,pos.z-fall.from[1]-way[2]*u).add(new Vector3(way[0]*.01,0,way[2]*.01)),TOWER.shove)
    }
  }
  // Something heavy comes down on a mech: it lands on the highest parts that it still has.
  function crush(f,by,{damage,parts=1,stun=0},name){
    const from=blame(by)??f,top=v=>v.shape==='box'?v.at.y+v.half[1]:max(v.a.y,v.b.y)+v.r
    const high=[...new Map(f.volumes.filter(v=>!f.aloft.has(v.zone)).sort((a,b)=>top(a)-top(b)).map(v=>[v.zone,v])).values()].sort((a,b)=>top(b)-top(a)).slice(0,parts)
    for(const v of high)battle.damage(from,f,v.zone,damage,name,v.shape==='box'?v.at:v.b,new Vector3(0,-1,0))
    if(stun)battle.hinder(from,f,{stun})
  }
  function land({piece,cells,by}){
    tell('crash',piece,cells,{tower:false,to:null})
    const box=cells.map(n=>piece.middle(n)),reach=k=>[min(...box.map(b=>b[k]))-piece.block[k]/2,max(...box.map(b=>b[k]))+piece.block[k]/2],[x0,x1]=reach(0),[z0,z1]=reach(2)
    for(const f of battle.fighters){
      const [x,,z]=piece.local(f.drive.pos),r=f.mech.chassis.radius+SLAB.reach
      if(f.alive&&x>x0-r&&x<x1+r&&z>z0-r&&z<z1+r&&!f.over.size)crush(f,by,{damage:min(SLAB.most,SLAB.damage*sqrt(cells.length)*2)},'slab')
    }
  }

  // ---- what a shot met ----
  // Also for shots that bounce, see src/armory/items/grenades/bounce.js.
  battle.met=met
  function met(at){
    if(at.y<.06)return {normal:[0,1,0]}
    let best={gap:1}
    for(const s of battle.solids){
      if(s.piece){
        const p=s.piece.local(at),n=s.piece.nearest(p,best.gap)
        if(n<0)continue
        const mid=s.piece.middle(n),off=p.map((c,i)=>(c-mid[i])/(s.piece.block[i]/2)),axis=off.reduce((a,c,i)=>abs(c)>abs(off[a])?i:a,0),out=[0,0,0]
        out[axis]=Math.sign(off[axis])||1
        best={gap:s.piece.gap(n,p),piece:s.piece,cell:n,id:s.id,normal:s.piece.turn(out),material:s.piece.material}
      }else{
        const x=at.x-s.x,z=at.z-s.z,flat=hypot(x,z)||1
        if(s.shape==='box'){
          const c=cos(s.yaw),n=sin(s.yaw),u=x*c-z*n,w=x*n+z*c,ways=[[abs(u)-s.half[0],[c*Math.sign(u),0,-n*Math.sign(u)]],[abs(w)-s.half[2],[n*Math.sign(w),0,c*Math.sign(w)]],[at.y-s.height,[0,1,0]]].sort((a,b)=>b[0]-a[0])
          if(ways[0][0]<best.gap)best={gap:ways[0][0],id:s.id,normal:ways[0][1],material:'steel'}
        }else if(max(flat-s.r,at.y-s.height)<best.gap)best={gap:max(flat-s.r,at.y-s.height),id:s.id,normal:at.y-s.height>flat-s.r?[0,1,0]:[x/flat,0,z/flat],material:'steel'}
      }
    }
    if(best.normal)return best
    const r=hypot(at.x,at.z)
    return wall&&r>wall.r-2?{normal:[-at.x/r,0,-at.z/r],id:'wall',material:at.y>wall.height?'glass':'steel'}:{normal:[0,1,0]}
  }
  function blast(at,spec,by,skip){
    const {splash}=spec,power=bite(spec)
    for(const piece of [...pieces]){
      const p=piece.local(at)
      if(hypot(max(0,abs(p[0])-piece.size[0]/2),max(0,abs(p[2])-piece.size[2]/2))>splash)continue
      const list=[]
      piece.hp.forEach((h,n)=>{
        const near=h>0&&n!==skip?piece.gap(n,p):Infinity
        if(near>=splash)return
        const mid=piece.middle(n),off=p.map((c,i)=>(c-mid[i])/piece.block[i]),axis=off.reduce((a,c,i)=>abs(c)>abs(off[a])?i:a,0),next=piece.cell(n)
        next[axis]+=Math.sign(off[axis])
        list.push([n,power*(1-near/splash)*(piece.stands(...next)?LEE:1)])
      })
      if(!list.length)continue
      const mid=piece.middle(piece.nearest(p)),out=new Vector3(...piece.turn(p.map((c,i)=>c-mid[i]))).normalize()
      hurt(piece,list,{by,dir:out.toArray()})
    }
  }
  function resolve({by,spec,at,dir,spot}){
    const power=bite(spec)
    if(spot?.piece&&pieces.includes(spot.piece)){
      const {piece}=spot,list=[],p=piece.local(at),d=piece.local({x:dir.x+piece.x,y:dir.y,z:dir.z+piece.z})
      let rest=power,n=spot.cell
      if(piece.hp[n]<=0)n=piece.nearest(p,1.5)
      // What a block does not take goes on into the next one along the line of fire.
      for(let far=0;rest>1&&n>=0&&far<12;){
        const was=n,over=rest-piece.hp[n],at=piece.cell(n)
        list.push([n,rest]);rest=over*THROUGH
        if(over>0)for(const [axis,by] of [[0,-1],[0,1],[1,-1],[1,1]]){
          const [i,j,k]=at.map((c,a)=>a===axis?c+by:c)
          if(piece.stands(i,j,k))list.push([piece.index(i,j,k),over*BURST])
        }
        for(n=-1;n<0&&far<12;far+=.5){
          const q=p.map((c,i)=>c+d[i]*far),m=piece.hp.findIndex((h,m)=>h>0&&m!==was&&!list.some(l=>l[0]===m)&&piece.gap(m,q)<.05)
          if(m>=0)n=m
        }
      }
      hurt(piece,list,{by,dir:spot.normal})
    }
    if(spec.splash)blast(at,spec,by,spot?.piece?spot.cell:-1)
  }

  // Mechs that run into cover.
  function bump(f){
    const {pos,altitude}=f.drive,r=f.mech.chassis.radius
    if(!f.alive)return
    for(const s of [...battle.solids]){
      const {piece}=s
      if(!piece||!piece.solids.includes(s)||altitude>=s.height||hypot(pos.x-s.x,pos.z-s.z)>r+1+hypot(s.half[0],s.half[2]))continue
      const c=piece.cos,n=piece.sin,dx=pos.x-s.x,dz=pos.z-s.z,u=dx*c-dz*n,w=dx*n+dz*c
      const a=u-clamp(u,-s.half[0],s.half[0]),b=w-clamp(w,-s.half[2],s.half[2]),gap=hypot(a,b)
      if(gap>r+.12)continue
      // Blocks within some metres of a mech that goes on for `far` metres that way.
      const cells=(wide,far=0,dir=null)=>[...piece.hp.keys()].filter(m=>{
        if(piece.hp[m]<=0)return false
        const q=piece.corner(m)
        for(let t=0;t<=far;t+=.5){
          const p=piece.local(dir?{x:pos.x+dir[0]*t,z:pos.z+dir[2]*t}:pos)
          if(hypot(max(q[0]-p[0],0,p[0]-q[0]-piece.block[0]),max(q[2]-p[2],0,p[2]-q[2]-piece.block[2]))<wide)return true
        }
      })
      // Only what is as low as this stretch: the wall beside it has to stop a mech that walks.
      const low=m=>{const [i,,k]=piece.cell(m);for(let j=ceil(STUMP/piece.block[1]);j<piece.grid[1];j++)if(piece.stands(i,j,k))return false;return true}
      if(s.height<=STUMP&&piece.left<1){hurt(piece,cells(r+.8).filter(low).map(m=>[m,Infinity]),{by:f.id,dir:piece.turn([-a/(gap||1),0,-b/(gap||1)]),cause:'trample'});continue}
      if(!speed.has(f)||gap<1e-6||(rammed.get(f)??-9)>battle.time-RAM.wait)continue
      const out=piece.turn([a/gap,0,b/gap]),onto=v=>-(v.x*out[0]+v.z*out[2])
      let was=speed.get(f),into=onto(was)
      if(into<RAM.from){
        // Stopped by the wall with the thrusters still lit: it leans in and shoves, again and again.
        const {forward=0,side=0,boost}=f.input,go=turned(new Vector3(side,0,forward||(side?0:1)),f.drive.yaw).normalize().multiplyScalar(RAM.press)
        if(!boost||f.drive.boost<.6||onto(go)<RAM.from)continue
        was=go;into=onto(go)
      }
      rammed.set(f,battle.time)
      const power=RAM.force*f.mech.chassis.mass*into*into,high=altitude+f.mech.height*RAM.high
      // The blow spends itself layer by layer. Where it gets all the way through, the mech keeps the speed that is left.
      const go=[was.x/was.length(),0,was.z/was.length()],deep=min(piece.size[0],piece.size[2]),rest=new Map(),axis=piece.size[0]>piece.size[2]?0:2
      const front=cells(r,deep+1,go).filter(m=>{const y=piece.corner(m)[1];return y<high&&y+piece.block[1]>altitude})
      const far=m=>{const [x,,z]=piece.world(piece.middle(m));return x*go[0]+z*go[2]},list=[]
      for(const m of front.sort((a,b)=>far(a)-far(b)||a-b)){
        const c=piece.cell(m),row=c[axis]+99*c[1],left=rest.get(row)??power
        if(left>0)list.push([m,left])
        rest.set(row,left-piece.hp[m])
      }
      const spare=min(...rest.values())
      hurt(piece,list,{by:f.id,dir:out,cause:'ram'})
      if(front.length&&spare>0){f.drive.vel.copy(was).multiplyScalar(sqrt(spare/power));rammed.delete(f)}
    }
  }

  // The cover of the next round. A piece that stays keeps its damage, the others sink or rise.
  function restage(specs,before){
    const next=new Map(specs.map((s,i)=>[s.id??i,s])),others=before.filter(s=>!s.piece&&!s.fixed)
    battle.solids.splice(0,Infinity,...others,...specs.map(place).filter(Boolean))
    // What is on its way down and does not belong to the next round never lands.
    battle.falling=battle.falling.filter(f=>next.has(f.id)||(battle.sinking.push(Object.assign(f.body,{id:f.id+'-fall',lift:1})),false))
    for(const p of [...pieces])if(!next.has(p.fell?.piece??p.id)){battle.sinking.push(Object.assign(new Piece({...p},{grid:p.grid,hp:p.hp.slice(),fell:p.fell}),{lift:p.lift}));remove(p)}
    for(const [id,s] of next)if(KINDS[s.kind]&&!pieces.some(p=>p.id===id))add({...s,id},{lift:0})
    for(const d of [...drops])if(!pieces.includes(d.piece))drops.splice(drops.indexOf(d),1)
    list()
  }

  // What stands on a line, for whoever wants to shoot through it: the first piece, how many blocks it
  // takes to get through everything, and their health together. Infinity for steel. Null if the line is free.
  battle.barrier=(from,to,r=.25)=>{
    const step=to.clone().sub(from),found=[]
    for(const s of battle.solids){const t=cast(from,step,s,r,1);if(t<1)found.push([t,s])}
    if(!found.length)return null
    found.sort((a,b)=>a[0]-b[0])
    const [t,first]=found[0],at=from.clone().addScaledVector(step,t),far=step.length(),seen=new Set()
    let hp=0,blocks=0
    if(found.some(([,s])=>!s.piece))hp=Infinity
    else for(let d=t*far;d<far;d+=.4){
      const p=from.clone().addScaledVector(step,d/far)
      for(const piece of new Set(found.map(f=>f[1].piece))){
        const {size,block}=piece,q=piece.local(p),c=q.map((v,a)=>floor((a===1?v:v+size[a]/2)/block[a]))
        if(!piece.stands(...c)||seen.has(piece.id+c))continue
        seen.add(piece.id+c);hp+=piece.hp[piece.index(...c)];blocks++
      }
    }
    return {at,hp,blocks,piece:first.piece?.id??null}
  }

  return {
    restage,
    before(){for(const f of battle.fighters)bump(f)},
    trace(hit,from,step,r){
      for(const fall of battle.falling){
        const t=cast(from,step,tilted(fall),r,hit.t)
        if(t<hit.t)hit={t,who:null,zone:null}
      }
      if(!wall)return hit
      // Out through the ring of the outer wall.
      const k=step.x*step.x+step.z*step.z,h=from.x*step.x+from.z*step.z,l=from.x*from.x+from.z*from.z-(wall.r-r)**2
      if(k<1e-9||l>0)return hit
      const t=(-h+sqrt(h*h-k*l))/k,y=from.y+step.y*t
      if(t>=hit.t||t>1)return hit
      const bearing=(Math.atan2(from.x+step.x*t,from.z+step.z*t)*180/PI+360)%360,open=wall.open&&bearing>wall.open[0]&&bearing<wall.open[1]
      return y<(open?wall.height:wall.glass??wall.height)?{t,who:null,zone:null}:hit
    },
    // A shot landed: say what it met, and remember the blow until everybody's shots are in.
    landed(f,spec,hit,at,dir){
      const spot=hit.who===null?met(at):null,e=battle.events.at(-1)
      if(spot||spec.splash)hits.push({by:f.id,spec,at:at.clone(),dir:dir.clone(),spot})
      if(spot&&e?.type==='impact')Object.assign(e,{normal:tidy(spot.normal)},spot.id===undefined?null:{piece:spot.id,material:spot.material})
    },
    after(dt){
      for(const h of hits.splice(0))resolve(h)
      for(const d of drops)d.left-=dt
      for(const d of drops.filter(d=>d.left<=0)){drops.splice(drops.indexOf(d),1);land(d)}
      for(const fall of battle.falling){swing(fall,dt);fall.left=max(0,fall.left-dt)}
      const down=battle.falling.filter(f=>f.angle>=PI/2)
      if(down.length){
        battle.falling=battle.falling.filter(f=>f.angle<PI/2)
        down.forEach(crash)
      }
      for(const p of pieces)p.lift=min(1,p.lift+dt/RISE)
      for(const p of battle.sinking)p.lift-=dt/RISE
      battle.sinking=battle.sinking.filter(p=>p.lift>0)
      for(const f of battle.fighters)speed.set(f,f.drive.vel.clone())
    }
  }
}
