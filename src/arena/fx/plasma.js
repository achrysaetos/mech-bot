// A ball of plasma from the mouth of the gun to the plate that it softens. It grows between the magnets while small
// arcs hold it there, flies as a white ball with a violet skin, and bursts into arcs and molten steel.
// Plate that it has softened glows, and the glow is the clock: bright for as long as it is fully soft, a dull red
// while it hardens, dark when it is hard again.
import {Vector3} from 'three'
import {Tubes, LIGHT, BEAM} from '../../flight/tubes.js'
import {BURN} from '../../damage/scars.js'
import {air} from '../../render/layers.js'
import {between} from '../particles.js'
import {PUFF} from '../gas.js'

const {max,min,random,sin,cos,PI}=Math,V=()=>new Vector3()
const SKIN=[.64,.52,1],LIT=[.84,.78,1],EMBER=[1,.42,.12],STEAM=[.3,.3,.32]
const BALL=.2,TICK=1/120
const REACH=2.6,POP=.2       // metres that the arcs of a burst jump, and seconds that they last
const SPATTER=6              // smaller marks round the big one
// How hot the marks start: a wide patch of dull red steel with a small bright heart, and drops in between.
const PATCH=.19,HEART=.4,DROP=.3
const at=V(),way=V(),side=V(),up=V(),p=V(),q=V(),n=V()

export const plasma=({root,fx,pipeline})=>{
  const tubes=new Tubes(500);root.add(air(tubes.mesh))
  let cast=[],guns=[],balls=new Map(),pops=[],soft=[],now=0,ahead=0,flick=0
  const line=(a,ar,b,br,[r,g,l],pa,pb,heat)=>tubes.put(a.x,a.y,a.z,ar,b.x,b.y,b.z,br,r,g,l,LIGHT,pa,pb,heat,0,0,0,0,0)
  const dot=(v,w,tone,power,heat)=>{p.copy(v).y-=w*.8;q.copy(v).y+=w*.8;line(p,w,q,w,tone,power,power,heat)}
  // A small arc that jumps from one place to another. `loose` is how far it strays, in metres.
  function arc(a,b,loose,width,power){
    const from=V().copy(a),next=V(),steps=loose>.2?7:4
    for(let i=1;i<=steps;i++){
      next.lerpVectors(a,b,i/steps)
      if(i<steps)next.add(n.randomDirection().multiplyScalar(loose*between(.3,1)))
      line(from,width,next,width,SKIN,power,power,.7);from.copy(next)
    }
  }
  function ball(v,k){
    dot(v,BALL*k,SKIN,34*k,1);dot(v,BALL*2.6*k,SKIN,1.5*k,0)
    for(let i=0;i<3;i++){
      const r=BALL*2.1*k,a=side.randomDirection().multiplyScalar(r).add(v),b=up.randomDirection().multiplyScalar(r).add(v)
      arc(a,b,r*.6,.012,20*k)
    }
    pipeline?.glow(v,LIT,130*k,14)
  }
  function burst([x,y,z],dir){
    const i=-dir.x,j=-dir.y,k=-dir.z
    pops.push({at:V().set(x,y,z),born:now,ways:Array.from({length:6},()=>V().randomDirection().addScaledVector(dir,-.5).normalize().multiplyScalar(REACH*between(.55,1)))})
    fx.light(x+i,y+j,z+k,LIT,800,.12);fx.light(x+i,y+j,z+k,EMBER,170,.8)
    fx.spray(x+i*.3,y+j*.3,z+k*.3,i,j+.35,k,64,18,.036,{wide:.95,life:1.1})
    fx.spray(x+i*.3,y+j*.3,z+k*.3,i*.8,j+.5,k*.8,30,10,.085,{wide:.9,heat:.9,life:2})
    fx.gas.add(PUFF,x+i*.6,y+j*.6+.3,z+k*.6,i*2,1.8,k*2,{size:1.3,life:1.1,color:STEAM,opacity:.32,burn:.5,rise:1.6,swell:1,turn:random()*6})
    if(y<1.4){fx.scorch(x,z,2.1,16);fx.skirt(x,z,5,.8,7,.7,{life:.8,opacity:.25})}
  }
  // The glowing marks on one side of a zone: a big one where it burst, and drops around it.
  function melt(e){
    const {hull,scale}=cast[e.who].body,dir=way.fromArray(e.dir),marks=[]
    const mark=(point,r,hot)=>{
      const found=hull.find(e.zone,point,dir)
      if(!found)return null
      const m=hull.scars.add({part:hull.index[found.part],at:found.at.toArray(),normal:found.normal.toArray(),dir:[0,0,0],r:r*scale,kind:BURN,stretch:1,seed:random(),born:1e9,heat:hot*e.share,wide:r*scale*1.5,soot:.3,strip:.4})
      marks.push([m,hot]);return found
    }
    const main=mark(at.fromArray(e.at),.45+.75*e.share,PATCH)
    if(!main)return
    const s={hull,part:main.part,at:main.at.clone(),normal:main.normal.clone(),marks,share:e.share,born:e.time,lasts:e.seconds}
    soft.push(s)
    // Each mark is a search over the armor, so the small ones come with the next pictures. The mech moves meanwhile: they
    // are kept as the part sees them.
    const own=hull.into(main.part,way,V(),false)
    const later=(point,r,hot)=>{
      hull.into(main.part,point,point)
      hull.later(()=>{if(!s.over&&!hull.view.loose.has(main.part)){hull.out(main.part,own,dir,false);mark(hull.out(main.part,point,at),r,hot)}})
    }
    later(V().fromArray(e.at),.3*e.share,HEART)
    side.set(dir.z,0,-dir.x).normalize();up.crossVectors(dir,side)
    for(let i=0;i<SPATTER*e.share;i++){
      const a=random()*PI*2,r=between(.9,2)
      later(V().fromArray(e.at).addScaledVector(side,cos(a)*r).addScaledVector(up,sin(a)*r),between(.12,.34)*e.share,DROP)
    }
  }
  // Between two rounds the crews cool everything.
  const cool=()=>{for(const s of soft){s.over=true;for(const [m] of s.marks)if(m)s.hull.scars.heat(m,0)}soft=[]}
  const heat=s=>s.share*max(0,1-(now-s.born)/s.lasts)**.6
  return {
    reset(match,next){
      for(const s of soft)s.over=true
      cast=next??[];balls.clear();pops=[];soft=[];tubes.clear();now=match?.battle.time??0
      guns=cast.flatMap(({fighter:f})=>Object.values(f.weapons).filter(w=>w.spec.round==='plasma').map(w=>({f,w,mount:f.mech.mounts[w.spec.mounts[0]]})))
    },
    event(e,match){
      if(e.type==='soften')return melt(e)
      if(match.battle.fighters[e.who]?.mech.weapons[e.weapon]?.round!=='plasma')return
      if(e.type==='fire'){
        balls.set(e.shot,{at:V().fromArray(e.at),dir:V().fromArray(e.dir),gone:0,speed:0})
        fx.light(...e.at,LIT,240,.1)
        fx.spray(...e.at,...e.dir,10,14,.02,{wide:.5,life:.4})
      }else if(e.type==='impact'||e.type==='fade'){
        const b=balls.get(e.shot)
        if(b&&e.type==='impact')burst(e.at,b.dir)
        balls.delete(e.shot)
      }
    },
    update(dt,match){
      const {battle}=match
      if(match.phase==='break')cool()
      now=min(max(now+dt,battle.time),battle.time+TICK);ahead=now-battle.time;flick+=dt
      const live=new Map(battle.shots.map(s=>[s.id,s]))
      for(const [id,b] of balls){
        const s=live.get(id)
        if(!s){balls.delete(id);continue}
        b.gone+=b.at.distanceTo(s.at);b.at.copy(s.at);b.speed=s.vel.length();b.dir.copy(s.vel).divideScalar(b.speed)
      }
      pops=pops.filter(b=>now-b.born<POP)
      for(const s of soft){
        const k=heat(s)
        for(const [m,hot] of s.marks)if(m)s.hull.scars.heat(m,Math.round(k*hot*80)/80)
        s.over=k<=0
        // What has been torn off goes on cooling where it lies.
        s.lost=s.hull.view.loose.has(s.part)
        if(s.over||s.lost||!dt||k<.55)continue
        s.hull.out(s.part,s.at,at);s.hull.out(s.part,s.normal,way,false)
        fx.spray(at.x+way.x*.1,at.y,at.z+way.z*.1,way.x*.5,-.2,way.z*.5,dt*16*(k-.4),1.8,.055,{wide:.5,heat:.84,life:1.5})
      }
      soft=soft.filter(s=>!s.over)
    },
    face(camera){
      tubes.count=0
      for(const {f,w,mount} of guns){
        const k=w.phase==='windup'?f.drive.cues['raise.'+w.id]||0:0
        if(k<.04)continue
        f.drive.locate(mount.joint,mount.at,at);f.drive.heading(mount.joint,mount.dir,way)
        const centre=V().copy(at).addScaledVector(way,-.12)
        ball(centre,.15+.85*k*k)
        // Arcs from the four plates of the mouth pull it into shape.
        side.set(way.z,0,-way.x).normalize();const over=V().crossVectors(way,side),out=V().copy(side)
        for(let i=0;i<4;i++){
          if(random()>.35+.5*k)continue
          const a=PI/4+i*PI/2
          arc(V().copy(centre).addScaledVector(out,cos(a)*.62).addScaledVector(over,sin(a)*.62).addScaledVector(way,-.1),centre,.09,.011,9+14*k)
        }
      }
      for(const b of balls.values()){
        const v=V().copy(b.at).addScaledVector(b.dir,b.speed*ahead),tail=V().copy(v).addScaledVector(b.dir,-min(b.gone,7))
        ball(v,1)
        line(tail,.03,v,BALL*.8,SKIN,0,7,.4)
        tubes.put(tail.x,tail.y,tail.z,.12,v.x,v.y,v.z,BALL*1.3,...SKIN,BEAM,0,2.4,.3,0,0,0,random(),.2)
      }
      for(const b of pops){
        const t=(now-b.born)/POP,left=(1-t)**2
        dot(b.at,.28+.75*Math.sqrt(t),SKIN,22*left,1)
        for(const w of b.ways)arc(b.at,V().copy(b.at).addScaledVector(w,min(1,.25+t*2.6)),.26,.011,26*left)
      }
      // One light for each mech, from the hottest place on it.
      const hottest=new Map()
      for(const s of soft)if(!s.lost&&!(hottest.get(s.hull)?.power>=(s.power=s.share*heat(s)**2)))hottest.set(s.hull,s)
      for(const s of hottest.values()){
        s.hull.out(s.part,s.at,at);s.hull.out(s.part,s.normal,way,false)
        pipeline?.glow(at.addScaledVector(way,.7),EMBER,16*s.power,6)
      }
      tubes.end(camera)
    }
  }
}
