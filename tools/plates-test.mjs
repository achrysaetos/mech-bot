// Whether the plates of the armory leave a mech room to move.
//   node tools/plates-test.mjs [--mech=id] [--plates=steel] [--list]
// Every mech in every kind of plate stands, walks, runs, jumps, turns, looks round, takes its stance and fires all
// its guns. Wherever a plate cuts into something that moves against it by more than LIMIT, that is a fault. --list
// shows every touch from 1 cm on, with the depth, the drill, the second and the two pieces.
// At rest every plate has to reach into the mech, and nothing of the armour under it may stand in front of it.
import {Worker, isMainThread, workerData, parentPort} from 'node:worker_threads'
import {fileURLToPath} from 'node:url'
import {availableParallelism} from 'node:os'
import {Vector3, Box3, Sphere, Triangle} from 'three'
import {design} from '../src/mech/build.js'
import {toTriangles} from '../geometry-quality-kit/procedural-mesh.js'
import {Battle} from '../src/combat/battle.js'
import {loadMech, mechIds, pick, plated} from './mechs.mjs'

const LIMIT=.05,AREA=14000,EVERY=10
const aims={front:[0,7,40],low:[0,1,9],high:[0,30,40],left:[-26,7,24],right:[26,7,24],behind:[4,7,-30]}
// What the pilot does, second by second, and where the target is.
export const DRILLS={
  stand:[1,()=>({}),'front'],walk:[3,t=>({forward:t<2?1:-1,steer:t>1&&t<1.6?1:0}),'front'],turn:[2.4,t=>({steer:t<1.2?1:-1,side:t<1.2?1:-1}),'behind'],
  run:[2.6,t=>({forward:1,boost:t<2,steer:t>1?1:0}),'left'],jump:[3,t=>({jump:t>.2&&t<.4,forward:1,boost:t>.4&&t<1.2}),'low'],
  low:[1.2,()=>({}),'low'],high:[1.2,()=>({}),'high'],left:[1.2,()=>({}),'left'],right:[1.2,()=>({}),'right'],
  brace:[6,t=>({brace:t<4,forward:t>5?1:0}),'front'],braceleft:[3.4,()=>({brace:true}),'left'],braceright:[3.4,()=>({brace:true}),'right'],
  primary:[5,()=>({primary:true}),'front'],secondary:[5,()=>({secondary:true}),'low'],special:[6,()=>({special:true}),'left'],all:[5,()=>({primary:true,secondary:true,special:true,brace:true}),'high']
}
const {min,max,round}=Math
// A piece as points along its surface and as something to be inside of.
function solid(p){
  const v=p.m.verts.map(a=>new Vector3(...a)),box=new Box3().setFromPoints(v),ball=box.getBoundingSphere(new Sphere()),planes=[]
  for(const f of p.m.faces){
    const n=new Vector3();f.forEach((i,k)=>{const a=v[i],b=v[f[(k+1)%f.length]];n.x+=(a.y-b.y)*(a.z+b.z);n.y+=(a.z-b.z)*(a.x+b.x);n.z+=(a.x-b.x)*(a.y+b.y)})
    if(n.length()>1e-9)planes.push({n:n.normalize(),d:n.dot(v[f[0]])})
  }
  const convex=planes.every(({n,d})=>v.every(q=>n.dot(q)<d+.006))
  return {unit:p.unit,name:p.name,mat:p.mat,v,ball,planes,convex,soup:p.m,box}
}
// Its corners, and a point every 12 cm along its edges.
function points(s){
  const out=[...s.v],seen=new Set()
  for(const f of s.soup.faces)f.forEach((i,k)=>{
    const j=f[(k+1)%f.length],key=i<j?i+','+j:j+','+i;if(seen.has(key))return
    seen.add(key);const n=Math.floor(s.v[i].distanceTo(s.v[j])/.12);for(let m=1;m<=n;m++)out.push(s.v[i].clone().lerp(s.v[j],m/(n+1)))
  })
  return out
}
const tri=new Triangle(),spot=new Vector3(),X=new Vector3(.9124,.2843,.2942).normalize()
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
const kit=unit=>unit.startsWith('kit.')
// The first thing that a ray meets within `far`, as its distance.
function hit(s,from,dir,far){
  s.tris??=(({positions:p})=>Array.from({length:p.length/9},(_,i)=>[0,3,6].map(k=>new Vector3().fromArray(p,i*9+k))))(toTriangles(s.soup))
  const e1=new Vector3(),e2=new Vector3(),h=new Vector3(),t=new Vector3(),c=new Vector3();let near=far
  for(const [a,b,d] of s.tris){
    e1.subVectors(b,a);e2.subVectors(d,a);h.crossVectors(dir,e2);const det=e1.dot(h);if(Math.abs(det)<1e-12)continue
    t.subVectors(from,a);const u=t.dot(h)/det;if(u<0||u>1)continue
    c.crossVectors(t,e1);const w=dir.dot(c)/det,r=e2.dot(c)/det;if(w>=0&&u+w<=1&&r>0)near=min(near,r)
  }
  return near
}
// What is wrong with the plates of a mech that stands still.
function still(mech,all){
  const faults=[]
  for(const name of Object.keys(mech.parts).filter(kit)){
    const own=all.filter(s=>s.unit===name),host=all.filter(s=>!kit(s.unit)),joint=own[0].joint,near=host.filter(h=>h.joint===joint)
    const reaches=own.some(s=>near.some(h=>h.ball.center.distanceTo(s.ball.center)<h.ball.radius+s.ball.radius&&(s.points??=points(s)).some(q=>depth(h,q)>.004)))
    if(!reaches)faults.push({key:name+' touches nothing of its joint '+joint})
    // Front faces look away from the middle of what they are bolted to.
    const mid=near.reduce((v,h)=>v.addScaledVector(h.ball.center,h.ball.radius**3),new Vector3()).divideScalar(near.reduce((n,h)=>n+h.ball.radius**3,0)),blocks=new Map();let rays=0
    for(const s of own)for(const f of s.soup.faces){
      const c=f.reduce((v,i)=>v.add(s.v[i]),new Vector3()).divideScalar(f.length),n=new Vector3()
      f.forEach((i,k)=>{const a=s.v[i],b=s.v[f[(k+1)%f.length]];n.x+=(a.y-b.y)*(a.z+b.z);n.y+=(a.z-b.z)*(a.x+b.x);n.z+=(a.x-b.x)*(a.y+b.y)})
      if(n.length()<.16||(n.normalize(),n.dot(c.clone().sub(mid).normalize())<.35))continue
      for(const q of [c,...f.map(i=>c.clone().lerp(s.v[i],.6))]){
        rays++;const from=q.clone().addScaledVector(n,.004)
        for(const h of near)if(h.ball.center.distanceTo(from)<h.ball.radius+.5&&hit(h,from,n,.4)<.4)blocks.set(h.name+' '+h.mat,(blocks.get(h.name+' '+h.mat)??0)+1)
      }
    }
    for(const [what,n] of blocks)if(n/rays>.04)faults.push({key:what+' stands in front of '+name,share:n/rays})
  }
  return faults
}

async function trial(id,kind){
  const bare=await loadMech(id),mech=plated(bare,kind),dummy=bare
  const count=(m,level)=>design(m,level).reduce((sum,p)=>{if(kit(p.unit)){const a=p.unit.split('.')[1];sum[a]=(sum[a]??0)+toTriangles(p.m).positions.length/9}return sum},{})
  const fight=count(mech,'fight'),names=Object.keys(mech.parts).filter(kit),found=new Map()
  if(!names.length)return {id,kind,names:0,fight,found:[],faults:[]}
  const all=design(mech).filter(p=>p.tag!=='seat'&&p.tag!=='fastener'&&p.tag!=='socket'&&p.tag!=='inlay'&&p.tag!=='seam'&&p.tag!=='line').map(solid).filter(s=>s.ball.radius>.05)
  const joint=u=>mech.parts[u].joint,mine=all.filter(s=>kit(s.unit)),rest=mech.joints
  for(const s of all)s.joint=joint(s.unit)
  const faults=still(mech,all)
  for(const [drill,[seconds,input,to]] of Object.entries(DRILLS)){
    const battle=new Battle({seed:2,toughness:1e5,arena:{radius:300,solids:[]},fighters:[{mech,at:[0,0]},{mech:dummy,at:[200,0]}]}),[me]=battle.fighters,{drive}=me
    for(let i=0;i<seconds*120;i++){
      const t=i/120,at=new Vector3(...aims[to]).add(drive.pos);me.heat=0
      battle.step([{aim:at.toArray(),target:1,...input(t)},{}])
      if(i%EVERY)continue
      // Where every joint is, and every piece's ball.
      const frame={};for(const n in drive.joints){const {p,q}=drive.joints[n];frame[n]={p,q,o:new Vector3(...rest[n].at),back:q.clone().invert()}}
      const place=(f,v,out=new Vector3())=>out.copy(v).sub(f.o).applyQuaternion(f.q).add(f.p),into=(f,v)=>v.sub(f.p).applyQuaternion(f.back).add(f.o)
      for(const s of all)s.mid=place(frame[s.joint],s.ball.center,s.mid)
      for(const a of mine)for(const b of all){
        if(a.joint===b.joint||a.mid.distanceToSquared(b.mid)>(a.ball.radius+b.ball.radius)**2||kit(b.unit)&&a.unit>b.unit)continue
        const key=a.unit+' / '+b.unit,old=found.get(key)
        for(const [s,o] of [[a,b],[b,a]]){
          let deep=0
          for(const v of s.points??=points(s)){const q=into(frame[o.joint],place(frame[s.joint],v));if(q.distanceToSquared(o.ball.center)<o.ball.radius**2)deep=max(deep,depth(o,q))}
          if(deep>.01&&deep>(found.get(key)?.deep??0))found.set(key,{key,deep,drill,t:round(t*100)/100,a:s.name+' '+s.mat,b:o.name+' '+o.mat,at:s.ball.center.toArray().map(n=>round(n*100)/100)})
        }
      }
    }
  }
  return {id,kind,names:names.length,fight,faults,found:[...found.values()].sort((a,b)=>b.deep-a.deep)}
}

if(!isMainThread)parentPort.postMessage(await trial(...workerData))
else{
  const {id,plates,rest}=pick(),one=process.argv.some(a=>a.startsWith('--mech=')),list=rest.includes('--list')
  const jobs=(one?[id]:mechIds()).flatMap(m=>(plates?[plates]:['steel','cage','skin']).map(kind=>[m,kind])),results=[]
  await Promise.all(Array.from({length:min(jobs.length,availableParallelism())},async()=>{
    while(jobs.length){const job=jobs.shift();results.push(await new Promise((ok,no)=>new Worker(fileURLToPath(import.meta.url),{workerData:job}).once('message',ok).once('error',no)))}
  }))
  let bad=0
  for(const {id,kind,names,fight,faults,found} of results.sort((a,b)=>(a.id+a.kind).localeCompare(b.id+b.kind))){
    const sum=Object.values(fight).reduce((a,b)=>a+b,0),cuts=found.filter(f=>f.deep>LIMIT),heavy=sum>AREA
    if(!names){console.log('--   '+id+' has no '+kind+' yet');continue}
    if(cuts.length||heavy||faults.length)bad++
    console.log((cuts.length||heavy||faults.length?'FAIL ':'ok   ')+id+' in '+kind+': '+names+' plates, '+sum+' triangles in a fight ('+Object.entries(fight).map(([a,n])=>a+' '+n).join(', ')+')'+(heavy?', more than '+AREA:'')+(cuts.length?', '+cuts.length+' cut into something':''))
    for(const {key,share} of faults)console.log('     '+key+(share?', over '+round(share*100)+'% of it':''))
    for(const f of list?found:cuts)console.log('     '+f.key+': '+(f.deep*100).toFixed(0)+' cm in '+f.drill+' at '+f.t+' s, '+f.a+' | '+f.b+' round '+f.at.join(' '))
  }
  process.exitCode=bad?1:0
}
