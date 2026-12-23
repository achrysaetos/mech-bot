// Whether heavy armor and reactive armor leave a mech room to move.
//   node tools/plates-test.mjs [--mech=id] [heavy|bricks] [drill ...] [--list]
// Every mech stands, walks, runs, jumps, turns, looks round, takes its stance and fires all its guns. Wherever a plate cuts
// into something that moves against it by more than LIMIT for longer than SHARE of all that time, that is a fault. A touch in
// one step of a jump is none. --list shows every touch, with its share of the time, the depth, the drill, the second and
// the two pieces. At rest every plate has to reach into the mech somewhere.
import {Worker, isMainThread, workerData, parentPort} from 'node:worker_threads'
import {fileURLToPath} from 'node:url'
import {availableParallelism} from 'node:os'
import {Vector3, Box3, Sphere, Triangle} from 'three'
import {design} from '../src/mech/build.js'
import {toTriangles} from '../geometry-quality-kit/procedural-mesh.js'
import {Battle} from '../src/combat/battle.js'
import {PLATES} from '../src/armory/plates/index.js'
import {loadMech, mechIds, pick} from './mechs.mjs'

const LIMIT=.12,SHARE=.25,SEEN=.03,EVERY=12
const aims={front:[0,7,40],low:[0,1,9],high:[0,30,40],left:[-26,7,24],right:[26,7,24],behind:[4,7,-30]}
// What the pilot does, second by second, and where the target is.
const DRILLS={
  walk:[3,t=>({forward:t<2?1:-1,steer:t>1&&t<1.6?1:0}),'front'],turn:[2.4,t=>({steer:t<1.2?1:-1,side:t<1.2?1:-1}),'behind'],
  run:[2.6,t=>({forward:1,boost:t<2,steer:t>1?1:0}),'left'],jump:[3,t=>({jump:t>.2&&t<.4,forward:1,boost:t>.4&&t<1.2}),'low'],
  low:[1,()=>({}),'low'],high:[1,()=>({}),'high'],left:[1,()=>({}),'left'],right:[1,()=>({}),'right'],
  brace:[5,t=>({brace:t<3.4,forward:t>4.4?1:0}),'front'],braceleft:[3,()=>({brace:true}),'left'],braceright:[3,()=>({brace:true}),'right'],
  primary:[3,()=>({primary:true}),'front'],secondary:[4,()=>({secondary:true}),'low'],special:[5,()=>({special:true}),'left'],all:[4,()=>({primary:true,secondary:true,special:true,brace:true}),'high']
}
const {min,max,round}=Math
// A piece as points along its surface and as something to be inside of.
function solid(p){
  const v=p.m.verts.map(a=>new Vector3(...a)),box=new Box3().setFromPoints(v),ball=box.getBoundingSphere(new Sphere()),planes=[]
  for(const f of p.m.faces){
    const n=new Vector3();f.forEach((i,k)=>{const a=v[i],b=v[f[(k+1)%f.length]];n.x+=(a.y-b.y)*(a.z+b.z);n.y+=(a.z-b.z)*(a.x+b.x);n.z+=(a.x-b.x)*(a.y+b.y)})
    if(n.length()>1e-9)planes.push({n:n.normalize(),d:n.dot(v[f[0]])})
  }
  return {unit:p.unit,name:p.name,mat:p.mat,v,ball,planes,convex:planes.every(({n,d})=>v.every(q=>n.dot(q)<d+.006)),soup:p.m,box}
}
// Its corners, and a point every 15 cm along its edges.
function points(s){
  const out=[...s.v],seen=new Set()
  for(const f of s.soup.faces)f.forEach((i,k)=>{
    const j=f[(k+1)%f.length],key=i<j?i+','+j:j+','+i;if(seen.has(key))return
    seen.add(key);const n=Math.floor(s.v[i].distanceTo(s.v[j])/.15);for(let m=1;m<=n;m++)out.push(s.v[i].clone().lerp(s.v[j],m/(n+1)))
  })
  return out
}
const tri=new Triangle(),spot=new Vector3(),X=new Vector3(.9124,.2843,.2942).normalize()
// How deep a point lies inside a piece.
function depth(s,q){
  if(s.convex){let m=Infinity;for(const {n,d} of s.planes){m=min(m,d-n.dot(q));if(m<=0)return 0}return m}
  if(!s.box.containsPoint(q))return 0
  s.tris??=(({positions:p})=>Array.from({length:p.length/9},(_,i)=>[0,3,6].map(k=>new Vector3().fromArray(p,i*9+k))))(toTriangles(s.soup))
  let odd=false,near=Infinity;const e1=new Vector3(),e2=new Vector3(),h=new Vector3(),t=new Vector3(),c=new Vector3()
  for(const [a,b,d] of s.tris){
    e1.subVectors(b,a);e2.subVectors(d,a);h.crossVectors(X,e2);const det=e1.dot(h)
    if(Math.abs(det)>1e-12){t.subVectors(q,a);const u=t.dot(h)/det;if(u>=0&&u<=1){c.crossVectors(t,e1);const w=X.dot(c)/det;if(w>=0&&u+w<=1&&e2.dot(c)/det>0)odd=!odd}}
    tri.set(a,b,d);near=min(near,tri.closestPointToPoint(q,spot).distanceTo(q))
  }
  return odd?near:0
}

async function trial(id,item,drills){
  const given=await loadMech(id),bare=given.wear({armor:null}),mech=given.wear({armor:item}),own=n=>!bare.parts[n],found=new Map();let frames=0
  if(!Object.keys(mech.parts).some(own))return null
  const SMALL=['seat','fastener','socket','inlay','seam','line','weld','digit']
  const all=design(mech,'fight').filter(p=>!SMALL.includes(p.tag)).map(solid).filter(s=>s.ball.radius>(own(s.unit)?.3:.12))
  for(const s of all)s.joint=mech.parts[s.unit].joint
  const mine=all.filter(s=>own(s.unit)),rest=mech.joints,loose=[]
  if(drills[0]===Object.keys(DRILLS)[0])for(const name of new Set(mine.map(s=>s.unit))){
    const pieces=design(mech).filter(p=>p.unit===name).map(solid),near=all.filter(h=>h.unit!==name)
    if(!pieces.some(s=>near.some(h=>h.ball.center.distanceTo(s.ball.center)<h.ball.radius+s.ball.radius&&points(s).some(q=>depth(h,q)>.004))))loose.push(name)
  }
  for(const drill of drills){
    const [seconds,input,to]=DRILLS[drill],battle=new Battle({seed:2,toughness:1e5,arena:{radius:300,solids:[]},fighters:[{mech,at:[0,0]},{mech:bare,at:[200,0]}]}),[me]=battle.fighters,{drive}=me
    for(let i=0;i<seconds*120;i++){
      const t=i/120,at=new Vector3(...aims[to]).add(drive.pos);me.heat=0
      battle.step([{aim:at.toArray(),target:1,...input(t)},{}])
      if(i%EVERY)continue
      frames++
      // Where every joint is, and every piece's ball.
      const frame={};for(const n in drive.joints){const {p,q}=drive.joints[n];frame[n]={p,q,o:new Vector3(...rest[n].at),back:q.clone().invert()}}
      const place=(f,v,out=new Vector3())=>out.copy(v).sub(f.o).applyQuaternion(f.q).add(f.p),into=(f,v)=>v.sub(f.p).applyQuaternion(f.back).add(f.o)
      for(const s of all)s.mid=place(frame[s.joint],s.ball.center,s.mid)
      for(const a of mine)for(const b of all){
        if(a.joint===b.joint||PLATES[id].opens?.includes(b.unit)||a.mid.distanceToSquared(b.mid)>(a.ball.radius+b.ball.radius)**2||own(b.unit)&&a.unit>b.unit)continue
        const key=a.unit+' / '+b.unit,row=found.get(key)??{key,deep:0,times:new Set()}
        for(const [s,o] of [[a,b],[b,a]]){
          let deep=0
          for(const v of s.points??=points(s)){const q=into(frame[o.joint],place(frame[s.joint],v));if(q.distanceToSquared(o.ball.center)<o.ball.radius**2)deep=max(deep,depth(o,q))}
          if(deep>LIMIT)row.times.add(frames)
          if(deep>SEEN&&deep>row.deep)found.set(key,Object.assign(row,{deep,drill,t:round(t*100)/100,a:s.name+' '+s.mat,b:o.name+' '+o.mat,at:s.ball.center.toArray().map(n=>round(n*100)/100)}))
        }
      }
    }
  }
  return {found:[...found.values()].map(f=>({...f,times:f.times.size})),loose,frames}
}

if(!isMainThread)parentPort.postMessage(await trial(...workerData))
else{
  const {id,rest}=pick(),one=process.argv.some(a=>a.startsWith('--mech=')),list=process.argv.includes('--list'),items=['heavy','bricks'].filter(n=>rest.includes(n)),named=Object.keys(DRILLS).filter(n=>rest.includes(n))
  const drills=named.length?named:Object.keys(DRILLS),pairs=(one?[id]:mechIds()).flatMap(m=>(items.length?items:['heavy','bricks']).map(item=>m+' '+item)),results=Object.fromEntries(pairs.map(p=>[p,{found:new Map(),loose:[],frames:0}]))
  const jobs=pairs.flatMap(p=>[0,1,2,3].map(k=>[...p.split(' '),drills.filter((_,i)=>i%4===k)])).filter(j=>j[2].length)
  await Promise.all(Array.from({length:min(jobs.length,availableParallelism())},async()=>{
    while(jobs.length){
      const job=jobs.shift(),out=await new Promise((ok,no)=>new Worker(fileURLToPath(import.meta.url),{workerData:job}).once('message',ok).once('error',no)),row=results[job[0]+' '+job[1]]
      if(!out){row.none=true;continue}
      row.loose.push(...out.loose);row.frames+=out.frames
      for(const f of out.found){const old=row.found.get(f.key),times=f.times+(old?.times??0);row.found.set(f.key,{...f.deep>(old?.deep??0)?f:old,times})}
    }
  }))
  let bad=0
  for(const [name,{found,loose,frames,none}] of Object.entries(results)){
    const all=[...found.values()].sort((a,b)=>b.times-a.times||b.deep-a.deep),cuts=all.filter(f=>f.times/frames>SHARE)
    if(none){console.log('--   '+name+': nothing to wear');continue}
    if(cuts.length||loose.length)bad++
    console.log((cuts.length||loose.length?'FAIL ':'ok   ')+name+(cuts.length?': '+cuts.length+' cut into something':''))
    for(const n of loose)console.log('     '+n+' touches nothing')
    for(const f of list?all:cuts)console.log('     '+f.key+': '+round(100*f.times/frames)+'% of the time, '+(f.deep*100).toFixed(0)+' cm in '+f.drill+' at '+f.t+' s, '+f.a+' | '+f.b+' round '+f.at.join(' '))
  }
  process.exitCode=bad?1:0
}
