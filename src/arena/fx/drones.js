// What the attack drones show in the air: the blur of their fans, the fire of their guns, the smoke of one that has been
// hit, and the burst when one is shot down. Their bodies are parts of the mech, and the rules put them where they fly.
import * as T from 'three'
import {BLAST, JET} from '../gas.js'
import {STEEL} from '../effects.js'
import {veil} from '../../render/layers.js'
import {world, worldGLSL} from '../../render/world.js'

const {random,min,max,PI}=Math,V=(...v)=>new T.Vector3(...v),colour=(r,g,b)=>new T.Color(r,g,b)
const FLASH=colour(1,.5,.16),SOOT=[.052,.047,.043],FANS=['a','b'],UP=V(0,1,0),MOST=48
const BLUR=[34,62],WORN=.55             // rad/s between which the blades melt into a disc, and the share of its health below which it smokes
const p=V(),q=V(),turn=new T.Quaternion(),size=V(),place=new T.Matrix4()

// The disc is darkest where the blades are widest and lets the most through at the hub. Smoke in front of it hides it.
function disc(){
  const g=new T.RingGeometry(.1,.455,40,3).rotateX(-PI/2),at=g.attributes.position,c=[]
  for(let i=0;i<at.count;i++){const r=Math.hypot(at.getX(i),at.getZ(i));c.push(r<.12?.25:r>.44?.5:1)}
  g.setAttribute('dark',new T.Float32BufferAttribute(c,1))
  const m=new T.InstancedMesh(g,new T.ShaderMaterial({name:'fans',uniforms:{...world},transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:'attribute float dark;varying float cover;varying vec3 where;void main(){cover=dark;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);where=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:worldGLSL+'varying float cover;varying vec3 where;void main(){gl_FragColor=vec4(hazed(vec3(.0075,.0086,.0103),where),cover*.42*throughSmoke(where));}'}),MOST)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;m.count=0
  return veil(m)
}
export function drones({root,fx}){
  const blur=disc();root.add(blur)
  let cast=[]
  const flock=()=>cast.flatMap(c=>c.fighter.system('drones')?.drones?.map(d=>({c,d}))??[])
  // A small gun: a short flash that stays on the muzzle while the drone moves, and a case out of the drum on the outer side.
  const fire=(d,{at:[x,y,z],dir:[a,b,c]})=>{
    const {vel}=d,out=d.n?-1:1
    fx.gas.add(JET,x,y,z,vel.x+a,vel.y+b,vel.z+c,{size:1.9+.5*random(),life:.1,color:SOOT,burn:1.6,glare:9,way:[a,b,c],opacity:.45,drag:1,rise:.4})
    fx.spray(x+a*.3,y+b*.3,z+c*.3,a*1.7,b*1.7,c*1.7,3,24,.018,{wide:.35,life:.35});fx.light(x+a,y+b,z+c,FLASH,130,.05)
    p.set(out*.42,-.75,-.1).multiplyScalar(d.size).applyQuaternion(d.turn).add(d.at)
    fx.spit(p,q.set(out*(2+random()*2),1+random(),-1).applyQuaternion(d.turn).add(vel),-.38)
  }
  const show={
    // The rail throws it off with a clank and a breath of steam from the cylinder.
    throw(d){fx.burst('puff',p.copy(d.home.at).addScaledVector(q.set(0,0,-1.6).applyQuaternion(d.home.turn),1),{size:.55,v:q.set(0,0,-7).applyQuaternion(d.home.turn)})},
    catch(d){q.set(0,-.6,-.2).applyQuaternion(d.home.turn).add(d.home.at);fx.spray(q.x,q.y,q.z,0,.3,0,9,7,.02,{wide:1,life:.45})},
    // Its fuel and what is left in the drum go up. The wreck falls on by itself, see wreck.js.
    down(d){
      const {x,y,z}=d.at,{x:a,y:b,z:c}=d.vel
      fx.gas.add(BLAST,x,y,z,a*.5,b*.5+1,c*.5,{size:1.7,life:.75,color:SOOT,burn:1.35,glare:7,drag:2.4,rise:.8,turn:random()*2*PI})
      fx.spray(x,y,z,a*.05,.35,c*.05,34,17,.028,{wide:1,life:.9});fx.shards(STEEL,x,y,z,a*.1,.4,c*.1,6,8,.15,.7);fx.light(x,y,z,FLASH,320,.09)
    }
  }
  return {
    reset(_,all){cast=all;for(const {view} of cast)view.fly([])},
    event(e){
      if(e.type==='drone')show[e.stage]?.(cast[e.who].fighter.system('drones').drones[e.n])
      if(e.type==='fire'&&e.weapon==='drones')fire(cast[e.who].fighter.system('drones').drones.find(d=>d.mount===e.mount),e)
    },
    update(world){
      for(const c of cast){
        const list=c.fighter.system('drones')?.drones
        if(list)c.view.fly(list.filter(d=>d.aloft).flatMap(d=>d.joints.filter(name=>name.includes('hull')||name.includes('duct'))))
      }
      for(const {c,d} of flock()){
        const z=c.fighter.zones[d.zone],hurt=1-z.hp/(z.max*WORN)
        if(d.aloft&&!z.lost&&hurt>0&&random()<(6+16*hurt)*world)fx.burst('trail',p.copy(d.at).add(q.randomDirection().multiplyScalar(.3)),{size:.4+.35*hurt,v:q.copy(d.vel).multiplyScalar(.4)})
      }
    },
    face(){
      let n=0
      for(const {c,d} of flock()){
        const {drive}=c.fighter,k=min(1,max(0,(d.rate-BLUR[0])/(BLUR[1]-BLUR[0])))
        if(k<=0||c.fighter.zones[d.zone].lost)continue
        for(const s of FANS){
          const name='drones:rotor'+d.n+s
          if(n>=MOST)break
          drive.heading(name,p.copy(UP).applyQuaternion(d.rest).toArray(),q);turn.setFromUnitVectors(UP,q.normalize())
          drive.locate(name,drive.mech.joints[name].at,p).addScaledVector(q,.05*d.size)
          blur.setMatrixAt(n++,place.compose(p,turn,size.set(d.size,1,d.size)))
        }
      }
      blur.count=n;blur.instanceMatrix.needsUpdate=true
    }
  }
}
