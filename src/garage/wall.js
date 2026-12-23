// The guns: a rack on the wall behind the entrance, and the hoist that brings a gun to a berth or a won one
// to its place on the rack. Every gun is the real model. A gun is made once and moves between the two.
import {Euler, Group, Matrix4, Quaternion, Vector3} from 'three'
import {annularPrism, flatShade, prism} from '../../geometry-quality-kit/procedural-mesh.js'
import {gunView} from '../arsenal/view.js'
import {RIVALS} from '../arena/rivals.js'
import {BAYS, BERTHS, WALL, beside} from './plan.js'
import {GREEN, Signs, band, bar, bulkhead, cage, cast, clad, column, gear, pipe, put, stack, strut, stripes} from './works.js'
import {O, PI} from './kit.js'
import {LAYER} from '../render/scans.js'

const R=PI/2,HALF=WALL.width/2,ROWS=[...new Set(Object.values(BAYS).map(b=>b.y))],TOP=ROWS.at(-1)+3.1
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),wide=id=>BAYS[id]??BAYS.spare
// Everything on the wall is drawn in its own frame: x to the right as you look at it, z out of it.
const LAMPS=ROWS.flatMap(y=>[-.72,0,.72].map(k=>[-k*HALF,y+1.85,WALL.z-1.5,26]))

// ---- the rack ----
const PAINTS={post:[0x2b3733,.08,.6],back:[0x0f1214,.1,.75,0,0,LAYER.CLAD],crate:[0x3b3f2c,.05,.7],pilot:[0x12291b,0,.4,0x2dff78,5,LAYER.PAINT,GREEN]}
function rack(f){
  const n=6
  for(let i=0;i<=n;i++){
    const x=(i/n-.5)*2*HALF
    column(f,'post',x,-.3,0,TOP,.34);bar(f,'deep',[x,.05,-.3],.7,.1,.7)
    strut(f,'post',[x,TOP-.4,-.3],[x,TOP-.4,-1.5],.2)
    for(const y of ROWS)bar(f,'steel',[x,y-1.1,-.05],.5,.6,.06)
  }
  for(const y of ROWS){
    // Two channels, and the slots that the arms hook into.
    for(const [h,m] of [[y+.95,'post'],[y-1.15,'post']]){bar(f,m,[0,h,-.02],2*HALF,.34,.12);bar(f,'gap',[0,h,.045],2*HALF-.3,.07,.02);for(let x=-HALF+.6;x<HALF;x+=1.2)f.disk('bright',[x,h+.11,.05],'z',.035,.03,.008,6)}
    bar(f,'ochre',[0,y-1.36,.02],2*HALF,.07,.2)
    // The lamps of a row hang on arms in front of it.
    for(const k of [-.72,-.36,0,.36,.72]){const x=k*HALF;strut(f,'deep',[x,y+2.2,-.2],[x,y+2,1.5],.07);f.pad('deep',[x,y+1.96,1.5],2.3,.12,.3,.04,.02);bar(f,'strip',[x,y+1.885,1.5],2.1,.03,.12)}
    pipe(f,'galv',[-HALF,y+2.3,-.18],[HALF,y+2.3,-.18],.035,6)
  }
  for(let i=0;i<n;i++)clad(f,[((i+.5)/n-.5)*2*HALF,(TOP+2.4)/2,-.95],2*HALF/n-.2,TOP-2.4,O,'back')
  // Lockers and a bench along the foot of it.
  for(let i=0;i<n;i++){
    const x=((i+.5)/n-.5)*2*HALF,w=2*HALF/n-.7
    if(i%2){
      f.pad('sage',[x,.74,.1],w,1.4,.78,.04,.03);for(let k=0;k<4;k++){const u=x+(k-1.5)*w/4;bar(f,'gap',[u+w/8,.76,.495],.014,1.24,.01);bar(f,'bright',[u+w/8-.1,.78,.52],.03,.2,.05);for(let j=0;j<3;j++)bar(f,'gap',[u,1.2-j*.055,.493],w/4-.3,.022,.012)}
      bar(f,'iron',[x,.02,.1],w,.08,.7)
    }else{
      bar(f,'wood',[x,.94,.25],w,.09,1);for(const s of [-1,1])for(const z of [-.1,.65])bar(f,'deep',[x+s*(w/2-.1),.45,z],.09,.9,.09)
      bar(f,'deep',[x,.24,.25],w-.2,.05,.8);for(const [u,l,h] of [[-.3,.9,.42],[.02,.9,.42],[.31,.7,.3]]){f.pad('crate',[x+w*u,.27+h/2,.25],l,h,.5,.03,.02);for(const e of [-.3,.3])bar(f,'iron',[x+w*u+e*l,.27+h/2,.505],.05,h,.012)}
      // Spare barrels and a breech lie on the bench.
      pipe(f,'iron',[x-w*.42,1.12,.42],[x+w*.12,1.12,.38],.1,12);pipe(f,'bright',[x-w*.4,1.09,.02],[x-w*.02,1.09,-.02],.07,10);for(const u of [-.36,.05])f.pad('wood',[x+w*u,1.0,.4],.12,.06,.4,.02,.01)
      f.turn('iron',[x+w/3,1,.3],'y',[[.16,0],[.16,.04],[.05,.08],[.05,.3],[.09,.3],[.09,.36]],10);bar(f,'iron',[x+w/3,1.32,.3],.1,.14,.42)
    }
  }
  stripes(f,[0,.012,2.4],2*HALF,.26,[-R,0,0])
  for(const s of [-1,1]){stack(f,[s*(HALF+.35),2.2,0]);bar(f,'deep',[s*(HALF+.35),1.1,0],.08,2.2,.08);bulkhead(f,[s*(HALF-.3),TOP+.15,.1])}
  cage(f,-HALF-1.1,-.4,0,TOP);bar(f,'sage',[-HALF-1.1,TOP+.02,-.5],1.2,.1,1.4)
  // The rail that the hoist runs on.
  bar(f,'ochre',[0,WALL.rail,1],2*HALF+4,.2,.42);bar(f,'ochre',[0,WALL.rail+.42,1],2*HALF+4,.7,.06);bar(f,'ochre',[0,WALL.rail+.8,1],2*HALF+4,.14,.42)
  for(let i=0;i<=n;i+=2){const x=(i/n-.5)*2*HALF;strut(f,'steel',[x,WALL.rail+.8,1],[x,WALL.rail+1.2,-1.5],.24)}
}
// One of the two arms that a gun lies on. The origin is under the gun, in the middle of the saddle.
function arm(f){
  const back=1.02
  bar(f,'ochre',[0,-.17,-back/2+.18],.16,.2,back+.5);strut(f,'ochre',[0,-.24,-.35],[0,-.75,-back+.05],.1);bar(f,'steel',[0,-.42,-back+.02],.3,1,.05)
  for(const y of [-.08,-.78])f.disk('bright',[0,y,-back+.07],'z',.05,.05,.01,6)
  f.pad('iron',[0,-.05,0],.26,.1,.78,.03,.01);f.pad('rubber',[0,.012,0],.22,.05,.7,.02,.01)
  for(const s of [-1,1])f.at([0,.1,s*.4],[s*.32,0,0]).pad('rubber',O,.22,.34,.06,.02,.01)
}
// The plate below a bay.
const board=f=>{f.pad('deep',O,2.9,.62,.05,.03,.012);for(const s of [-1,1])for(const y of [-.24,.24])f.disk('bright',[s*1.36,y,.03],'z',.03,.02,.006,6);bar(f,'pilot',[-1.2,0,.045],.07,.2,.03)}

// ---- the load ----
const link=(f,y,turn,wire=.034)=>f.at([0,y,0],[0,turn,0]).add('iron',flatShade(annularPrism([[-.075,-.1],[-.04,-.14],[.04,-.14],[.075,-.1],[.075,.1],[.04,.14],[-.04,.14],[-.075,.1]],[[-.036,-.075],[-.018,-.095],[.018,-.095],[.036,-.075],[.036,.075],[.018,.095],[-.018,.095],[-.036,.075]],-wire/2,wire/2,0,1)))
// Two chains from the hook, at the origin, down to the lifting points of a gun.
const slings=points=>f=>{
  for(const p of points){
    const v=new Vector3(...p),l=v.length(),turn=new Quaternion().setFromUnitVectors(new Vector3(0,-1,0),v.clone().normalize()),g=f.at(O,new Euler().setFromQuaternion(turn,'XYZ').toArray().slice(0,3)),n=Math.floor((l-.3)/.2)
    for(let i=0;i<n;i++)link(g,-.16-i*.2,i%2*R)
    // A clamp with its pin holds the lug.
    const e=f.at(p);e.pad('ochre',[0,.14,0],.12,.3,.22,.03,.015);e.turn('bright',[0,.16,0],'x',[[.045,-.12],[.045,.12]],8);bar(e,'iron',[0,-.02,0],.07,.12,.3)
  }
  link(f,.02,0,.06)
}
function block(f){
  for(const s of [-1,1]){f.at([s*.17,.78,0]).add('ochre',flatShade(prism([[-.3,-.36],[.3,-.36],[.42,-.05],[.42,.3],[.24,.46],[-.24,.46],[-.42,.3],[-.42,-.05]].map(([z,y])=>[y,z]),-.03,.03)));f.disk('bright',[s*.21,.84,0],'x',.09,.05,.015,10)}
  for(const x of [-.075,.075])band(f,'iron',[x,.84,0],'x',.36,.1,16)
  f.turn('iron',[0,.42,0],'y',[[.15,-.12],[.15,0],[.08,.04],[.08,.1]],10)
  const hook=Array.from({length:9},(_,i)=>{const a=1.9-i*.52;return [0,.02+Math.sin(a)*.17,Math.cos(a)*.17]});f.hose('iron',[[0,.36,0],[0,.24,-.02],...hook],.05)
  bar(f,'iron',[.205,.72,0],.01,.16,.5)
}
const trolley=f=>{for(const x of [-.55,.55])for(const s of [-1,1])f.disk('iron',[x,.12,s*.26],'z',.17,.09,.02,12);for(const s of [-1,1])f.pad('ochre',[0,-.12,s*.34],1.6,.62,.06,.05,.015);f.turn('steel',[0,-.5,0],'x',[[.26,-.62],[.3,-.58],[.3,.58],[.26,.62]],14);f.pad('sage',[.98,-.46,0],.6,.56,.6,.05,.02);bar(f,'amber',[.98,-.77,0],.12,.06,.12)}
const rope=f=>pipe(f,'iron',O,[0,1,0],.022,5)

// Where a gun lies: how low and how high it is at each point of its length.
function outline(view){
  const {model}=view,{position}=model.geometry.attributes,v=new Vector3(),step=.15,cells=new Map()
  view.root.updateMatrixWorld(true)
  let from=Infinity,to=-Infinity
  for(let i=0;i<position.count;i++){
    model.getVertexPosition(i,v);from=Math.min(from,v.z);to=Math.max(to,v.z)
    if(Math.abs(v.x)>.3)continue
    const k=Math.floor(v.z/step),c=cells.get(k);if(c){c[0]=Math.min(c[0],v.y);c[1]=Math.max(c[1],v.y)}else cells.set(k,[v.y,v.y])
  }
  const reach=(z,w,side)=>{let best=side?-Infinity:Infinity;for(let k=Math.floor((z-w)/step);k<=Math.floor((z+w)/step);k++){const c=cells.get(k);if(c)best=side?Math.max(best,c[1]):Math.min(best,c[0])}return Number.isFinite(best)?best:0}
  return {from,to,low:z=>reach(z,.13,0),high:z=>reach(z,.05,1)}
}

export function gunWall(parent,known,adopt){
  const {guns,mechs}=known,front=new Group(),steel=gear({near:LAMPS,fold:'at=w;back=mat3(1.);'}),ids=Object.keys(guns)
  front.position.z=WALL.z;front.rotation.y=PI;parent.add(front)
  put(front,cast(rack,PAINTS),[new Matrix4()],{material:steel}).name='gun rack'
  const at=id=>[-wide(id).x,wide(id).y,1],made=new Map(),m=new Matrix4()
  const arms=put(front,cast(arm),ids.flatMap(()=>[new Matrix4(),new Matrix4()]),{material:steel});arms.name='gun arms'
  const boards=put(front,cast(board,PAINTS),ids.map(id=>new Matrix4().makeRotationX(-.12).setPosition(at(id)[0],wide(id).y-1.62,.34)),{material:steel});boards.name='gun boards'
  const lay=(id,a,b)=>{ids.indexOf(id)<0||[a,b].forEach(([x,y],k)=>arms.setMatrixAt(ids.indexOf(id)*2+k,m.makeTranslation(at(id)[0]+x,at(id)[1]+y,1)));arms.instanceMatrix.needsUpdate=true}
  for(const id of ids)lay(id,[-wide(id).w*.22,-.55],[wide(id).w*.22,-.55])
  arms.computeBoundingSphere()

  // ---- names ----
  const signs=new Signs([1024,1024]),ink='#c9c6b8',holder=g=>RIVALS.find(r=>r.mech===g.home)?.name??mechs.find(q=>q.id===g.home)?.name
  const text=id=>{const g=guns[id];return {name:signs.text(g.name.toUpperCase(),{ground:null,ink,px:54,pad:.2}),here:signs.text(g.home?'WON FROM '+holder(g).toUpperCase():'CRANE STOCK',{ground:null,ink:'#d99a3c',px:30,pad:.2}),away:g.home?signs.text('HELD BY '+holder(g).toUpperCase(),{ground:null,ink:'#8f8c80',px:30,pad:.2}):null}}
  const words=new Map(ids.map(id=>[id,text(id)])),names=()=>signs.geometry(ids.flatMap(id=>{
    const w=words.get(id),{y}=wide(id),x=at(id)[0]+.12,put=(name,up,h)=>{const [,,cw,ch]=signs.cells.get(name);return {name,w:Math.min(2.5,h*cw/ch),h,glow:.3,m:new Matrix4().makeRotationX(-.12).setPosition(x,y-1.62+up,.372+up*.12)}}
    return [put(w.name,.09,.3),put(made.has(id)||!guns[id].home?w.here:w.away,-.17,.19)]
  }))
  const plates=signs.build(front);plates.name='gun names'
  const rename=()=>{plates.geometry.dispose();plates.geometry=names();ids.forEach((id,i)=>boards.lamps(i,1,made.has(id)?1:0,0,0))}
  rename()

  // ---- the hoist ----
  const lift=new Group(),load=new Group(),head=put(load,cast(block),[new Matrix4()]),cab=put(lift,cast(trolley),[new Matrix4()]),falls=put(lift,cast(rope),[0,1,2,3].map(()=>new Matrix4()))
  for(const o of [head,cab,falls]){o.userData.still=false;o.frustumCulled=false}
  lift.add(load);lift.visible=false;parent.add(lift)
  // `y` is the height of the hook, `goal` where the winch wants it. The rope is a stiff spring between the two.
  const h={at:new Vector3(),yaw:0,y:WALL.rail,goal:WALL.rail,pace:0,v:0,swing:[0,0],turn:[0,0],spin:0,spun:0,has:null,want:null,release:0,done:true}
  const pose=(id,where)=>{
    const g=made.get(id)
    if(where==='wall'){front.add(g.view.root);g.view.root.position.set(at(id)[0]-g.middle,at(id)[1]-g.rest,1);g.view.root.rotation.set(0,R,0)}
    else{load.add(g.view.root);g.view.root.position.set(0,-g.drop,-g.middle);g.view.root.rotation.set(0,0,0)}
    g.where=where;g.view.root.updateMatrixWorld(true)
  }
  // Where the hook hangs for a gun: beside a berth, or over its place on the wall.
  const target=({berth,id})=>{
    const g=made.get(id)
    if(berth===undefined)return {at:[-at(id)[0],WALL.z-1],yaw:-R,y:wide(id).y-g.rest+g.drop}
    const b=BERTHS[berth],[x,,z]=beside(b,-5.6,0,4.2);return {at:[x,z],yaw:b.yaw+.4,y:8.3+g.drop+.2}
  }
  function tie(want){
    const t=target(want);Object.assign(h,{has:want,yaw:t.yaw,to:t.y,y:WALL.rail-2.4,goal:WALL.rail-2.4,pace:0,v:0,swing:[.035,-.05],turn:[0,0],spin:.35,spun:-.1,done:false})
    h.at.set(t.at[0],WALL.rail,t.at[1]);pose(want.id,'hoist');lift.visible=true
    for(const [id,{chain}] of made)chain.visible=id===want.id
  }
  function untie(){const {id}=h.has;h.has=null;lift.visible=false;if(made.get(id).where==='hoist')pose(id,'wall')}
  const same=(a,b)=>a?.id===b?.id&&a?.berth===b?.berth
  function hoist(dt,events){
    if(!h.has){
      if(h.want&&made.has(h.want.id))tie(h.want)
      if(!h.has)return
    }
    const up=!same(h.has,h.want),end=up?WALL.rail-2.4:h.to,left=end-h.goal,fast=up?9:6.4,sign=Math.sign(left)
    // The winch gathers speed, and slows down in time to stop at its mark.
    const most=Math.min(fast,Math.sqrt(2*6.5*Math.max(0,Math.abs(left)-.01))+.05);h.pace+=clamp(sign*most-h.pace,-(up?9:13)*dt,(up?9:13)*dt)
    const was=h.goal;h.goal=Math.abs(left)<.02?end:h.goal+h.pace*dt;if((end-was)*(end-h.goal)<0){h.goal=end;h.pace=0}
    const settled=h.has.berth===undefined&&h.goal===h.to&&!up
    for(let n=Math.max(1,Math.ceil(dt/.012)),s=dt/n;n--;){
      const w=15;h.v+=(w*w*(h.goal-h.y)-2*.14*w*h.v)*s;h.y+=h.v*s
      const l=Math.max(3,WALL.rail-h.y+1.5),still=settled?6:.16
      h.turn[0]+=(-9.8/l*h.swing[0]-still*h.turn[0])*s;h.swing[0]+=h.turn[0]*s
      h.turn[1]+=(-9.8/l*h.swing[1]-still*h.turn[1])*s;h.swing[1]+=h.turn[1]*s
      h.spun+=(-1.1*h.spin-(settled?5:.35)*h.spun)*s;h.spin+=h.spun*s
    }
    if(!h.done&&Math.abs(h.goal-end)<.001&&!up){h.done=true;events.push({type:'clank',at:[h.at.x,h.y,h.at.z],level:.7})
      if(h.has.berth===undefined)h.release=1.1}
    // On the wall the gun stays, the chains let go and the hook goes back up.
    if(h.release>0&&(h.release-=dt)<=0){pose(h.has.id,'wall');events.push({type:'clank',at:[h.at.x,h.y,h.at.z],level:.4});h.want=null}
    if(up&&h.goal===end&&Math.abs(h.y-end)<.4){untie();return}
    lift.position.copy(h.at);const rest=settled&&h.done?0:1
    load.position.set(Math.sin(h.swing[0])*(WALL.rail-h.y),h.y-WALL.rail,Math.sin(h.swing[1])*(WALL.rail-h.y))
    load.rotation.set(-h.swing[1]*rest,h.yaw+h.spin*rest*.35,h.swing[0]*rest,'YXZ');cab.rotation.y=h.has.berth===undefined?0:R
    ;[[-.075,-.33],[.075,-.33],[-.075,.33],[.075,.33]].forEach(([x,z],i)=>{
      const c=Math.cos(load.rotation.y),s=Math.sin(load.rotation.y),off=new Vector3(x*c+z*s,.9,z*c-x*s),to=new Vector3(off.x,-.5,off.z),from=off.add(load.position),l=to.sub(from).length()
      falls.setMatrixAt(i,m.compose(from,new Quaternion().setFromUnitVectors(new Vector3(0,1,0),to.normalize()),new Vector3(1,l,1)))
    });falls.instanceMatrix.needsUpdate=true
  }
  // Make a gun and put it on the wall.
  function add(id){
    if(made.has(id))return
    const {view}=gunView(id,mechs),o=outline(view),l=o.to-o.from,middle=(o.from+o.to)/2;adopt(view)
    // It rests on two arms, and hangs from two points on the same line, over its weight.
    const a=[o.from+l*.24,o.from+l*.62],low=a.map(o.low),rest=(Math.max(o.high(a[0]),o.high(a[1]))+Math.min(...low))/2
    const pins=[o.from+l*.16,o.from+l*.6],top=pins.map(o.high),drop=Math.max(...top)+Math.min(2.6,l*.36)
    const chain=put(load,cast(slings(pins.map((z,i)=>[0,top[i]-drop,z-middle]))),[new Matrix4()]);chain.userData.still=chain.visible=false;chain.name='gun chains'
    made.set(id,{view,middle,rest,drop,chain,length:l,where:'wall'})
    lay(id,...a.map((z,i)=>[z-middle,low[i]-rest-.03]));view.model.userData.still=false;pose(id,'wall');rename()
  }
  return {add,
    has:id=>made.has(id),
    // Hang a gun beside a berth. Without a gun the hoist goes up.
    hang(berth,id){h.want=id?{berth,id}:null},
    // Lower a gun that was just won into its place.
    win(id){add(id);if(h.has)untie();h.release=0;h.want={id};tie(h.want)},
    // Put everything back at once.
    home(){if(h.has)untie();h.want=null},
    // The gun whose bay a look from `eye` along `way` meets.
    at(eye,way){
      if(way.z<=.1)return null
      const t=(WALL.z-1-eye.z)/way.z,x=eye.x+way.x*t,y=eye.y+way.y*t
      return t>0&&t<19?ids.find(id=>{const b=wide(id);return Math.abs(x-b.x)<b.w/2+.3&&Math.abs(y-b.y+.4)<2})??null:null
    },
    middle:id=>[wide(id).x,wide(id).y,WALL.z-1],
    update(dt){const events=[];hoist(dt,events);return events},
    get hangs(){return h.has&&{...h.has,y:h.y,done:h.done}},
    // The lockers, the posts and the ladder.
    blocks:[[-HALF-2,WALL.z-1,HALF+2,WALL.z+1.6]]
  }
}
