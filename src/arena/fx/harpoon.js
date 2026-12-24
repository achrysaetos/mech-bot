// What one sees of a harpoon once it has left the gun: the harpoon itself, the cable behind it, and both ends of a
// cable that was cut. The rules are in src/combat/cable.js. A layer of the arena (src/PARTS.md): it only reads.
import * as T from 'three'
import {caseView} from '../../arsenal/view.js'
import {gunOf} from '../../arsenal/carry.js'
import {place, direct} from '../../mech/blueprint.js'
import {STEEL} from '../effects.js'
import {lit} from '../../render/lit.js'
import {dart, lead, COCKED, TIP} from '../../armory/items/harpoon/model.js'
import {RIG} from '../../armory/items/harpoon.js'

const {random,min,max,sin,cos,sqrt,exp,PI}=Math,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),{clamp,damp}=T.MathUtils,between=(a,b)=>a+random()*(b-a)
const THICK=.055,SIDES=8,NODES=36,LOOSE=22     // metres, corners, and points along a cable and along a loose end
const FINE=.0013,LAY=.42                       // how thin it may look, in metres for each metre away, and the metres in which its strands go round once
const SPREAD=.95                               // radians that the flukes stand out once they hold
const LIE=9,GRAVITY=16                         // seconds that a loose end lies about
const p=V(),q=V(),n=V(),side=V(),up=V(),way=V(),turn=new T.Quaternion(),Y=V(0,1,0),Z=V(0,0,1)

// Six strands that go round the cable.
function strands(){
  const N=48,data=new Uint8Array(N*N*4)
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const t=((x/N*6+y/N*6)%1)*2-1,round=sqrt(1-t*t*.96),c=60+195*round,i=(y*N+x)*4
    data.set([c,c,c*.985,255],i)
  }
  const map=new T.DataTexture(data,N,N);map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.anisotropy=8;map.generateMipmaps=true;map.needsUpdate=true
  return map
}
// A tube through points that move with every picture.
const seen=V()
class Rope{
  constructor(material,count){
    this.count=count;this.at=Array.from({length:count},()=>V());const n=count*(SIDES+1)
    const g=this.geometry=new T.BufferGeometry(),index=[]
    this.spots=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
    this.normals=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
    this.wrap=new T.BufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage)
    for(let i=0;i<count-1;i++)for(let k=0;k<SIDES;k++){const a=i*(SIDES+1)+k,b=a+SIDES+1;index.push(a,a+1,b,a+1,b+1,b)}
    g.setAttribute('position',this.spots);g.setAttribute('normal',this.normals);g.setAttribute('uv',this.wrap);g.setIndex(index)
    this.mesh=new T.Mesh(g,material);this.mesh.frustumCulled=false;this.mesh.castShadow=true;this.mesh.userData.quick=true;this.mesh.visible=false
  }
  draw(){
    const {at,count}=this,a=this.spots.array,b=this.normals.array,c=this.wrap.array
    // Counted from the far end, so that the strands run along with what is pulled out or in.
    let gone=0
    side.set(1,0,0)
    for(let i=count-1;i>=0;i--){
      if(i<count-1)gone+=at[i].distanceTo(at[i+1])
      const thick=max(THICK,min(.16,seen.distanceTo(at[i])*FINE))
      way.copy(at[min(count-1,i+1)]).sub(at[max(0,i-1)]);if(way.lengthSq()<1e-9)way.copy(Z);way.normalize()
      side.addScaledVector(way,-side.dot(way));if(side.lengthSq()<1e-4)side.crossVectors(way,Math.abs(way.y)>.9?Z:Y);side.normalize();up.crossVectors(way,side)
      for(let k=0;k<=SIDES;k++){
        const u=k*2*PI/SIDES,x=cos(u),y=sin(u),j=i*(SIDES+1)+k
        for(const [m,key] of [[0,'x'],[1,'y'],[2,'z']]){const d=side[key]*x+up[key]*y;b[j*3+m]=d;a[j*3+m]=at[i][key]+d*thick}
        c[j*2]=k/SIDES;c[j*2+1]=gone/LAY
      }
    }
    this.spots.needsUpdate=this.normals.needsUpdate=this.wrap.needsUpdate=true;this.mesh.visible=true
  }
}
// One end of a cut cable. It hangs from `pin`, falls, and lies on the floor.
class End{
  constructor(rope,from,to,speed){
    this.rope=rope;this.age=0;this.last=1/60;this.length=from.distanceTo(to)/(rope.count-1);this.reel=0
    this.old=rope.at.map((v,i)=>{v.copy(from).lerp(to,i/(rope.count-1));return v.clone().addScaledVector(speed,-((i/(rope.count-1))**1.5)/60).add(n.randomDirection().multiplyScalar(.05*i/rope.count))})
  }
  step(pin,dt){
    const {at,count}=this.rope,h=min(dt,1/30)
    if(!h)return this.rope.draw()
    // Whoever it hangs from was put somewhere else, for a scene.
    if(pin.distanceTo(at[0])>4){n.copy(pin).sub(at[0]);for(const v of [...at,...this.old])v.add(n)}
    this.age+=dt;this.length=max(.02,this.length-this.reel*dt/(count-1))
    for(let i=1;i<count;i++){
      const v=at[i],o=this.old[i],kept=v.y<=THICK+.01?.86:.992
      p.copy(v).sub(o).multiplyScalar(kept**(h*60)*h/this.last);o.copy(v);v.add(p);v.y-=GRAVITY*h*h
    }
    for(let k=0;k<8;k++){
      at[0].copy(pin)
      for(let i=1;i<count;i++){
        p.copy(at[i]).sub(at[i-1]);const far=p.length()||1e-6,off=(far-this.length)/far
        if(i===1)at[1].addScaledVector(p,-off);else{at[i].addScaledVector(p,-off*.5);at[i-1].addScaledVector(p,off*.5)}
      }
      for(let i=1;i<count;i++)at[i].y=max(at[i].y,THICK)
    }
    this.last=h;this.rope.draw()
  }
}
const shown=(gun,open)=>({...gun,id:gun.id+(open?'-open':'-shut'),signals:{},heats:{},casing:{draw:f=>dart(f,{open})}})

export function harpoon({root,fx,pipeline}){
  const group=new T.Group();group.name='harpoon';root.add(group)
  const steel=lit(new T.MeshStandardMaterial({color:0x9da1a4,map:strands(),metalness:.9,roughness:.36})),looks={}
  let guns=[],stuck=[],battle=null,bodies=[]
  // Each of the two shapes of the harpoon, as often as it is needed.
  const free={shut:[],open:[]}
  function take(gun,shape){
    looks[shape]??=shown(gun,shape==='open'?SPREAD:COCKED)
    const had=free[shape].pop()
    if(had)return had
    const view=caseView(looks[shape]);pipeline.adopt(view);group.add(view.root);view.root.visible=false
    return {view,root:view.root,shape}
  }
  const give=d=>{d.root.visible=false;free[d.shape].push(d)}
  const ropes=[]
  const rope=count=>{const i=ropes.findIndex(r=>r.count===count);if(i>=0)return ropes.splice(i,1)[0];const r=new Rope(steel,count);group.add(r.mesh);return r}
  const back=r=>{r.mesh.visible=false;ropes.push(r)}
  // Its tip at `at` and its shaft along `ahead`.
  function set(d,at,ahead){d.root.position.copy(at).addScaledVector(ahead,-TIP);d.root.quaternion.setFromUnitVectors(Z,ahead);d.root.visible=true}
  const ring=(d,out)=>out.copy(d.root.position)
  const heading=(e,l,out)=>e.drive.heading(l.joint,l.heading,out)
  function show(g,part,on){
    const name=g.w.id+':'+part
    if(g.seen[part]===on||g.view.loose.has(name))return
    g.seen[part]=on;g.view.hide(name,!on)
  }
  function sag(g,l,a,b,time,dt){
    const {at,count}=g.rope,far=a.distanceTo(b),slack=l.phase==='haul'?max(0,l.length-a.distanceTo(l.at)-.2):0
    g.sag=damp(g.sag,l.phase==='haul'?min(3.5,sqrt(.375*slack*far)+.02*far*(1-min(1,l.taut))):l.phase==='out'?.012*far:.05*far,l.phase==='haul'?14:9,dt);g.shake*=exp(-4.5*dt)
    n.copy(b).sub(a).normalize();side.crossVectors(n,Y).normalize();up.crossVectors(side,n);const across=V().copy(side),high=V().copy(up)
    for(let i=0;i<count;i++){
      const t=i/(count-1),belly=sin(PI*t),v=at[i].copy(a).lerp(b,t)
      v.y-=4*t*(1-t)*g.sag
      if(l.phase==='out')v.addScaledVector(across,sin(t*far*.8-time*34)*.16*belly).addScaledVector(high,cos(t*far*.65-time*29)*.12*belly)
      else if(l.phase==='haul')v.addScaledVector(high,(sin(3*PI*t)*sin(time*71)*.16*g.shake+sin(7*PI*t)*sin(time*117)*(.05*g.shake+.008*l.taut))).addScaledVector(across,sin(2*PI*t)*sin(time*59)*.12*g.shake)
      else v.addScaledVector(across,sin(t*far*.6-time*20)*.1*belly)
      v.y=max(v.y,THICK)
    }
    g.rope.draw()
  }
  // A mech that is dragged over the floor on its heels.
  function drag(l,e,dt){
    const {drive}=e,speed=drive.vel.length()
    if(drive.altitude>0||speed<2.6||(l.dust=(l.dust??0)+speed*dt)<1.1)return
    l.dust=0
    const leg=drive.legs[random()*drive.legs.length|0];if(!leg)return
    const {x,z}=leg.sole,a=-drive.vel.x/speed,c=-drive.vel.z/speed
    fx.spray(x,.08,z,a,.35,c,7,speed*1.1,.024,{wide:.55,life:.55});fx.burst('dust',p.set(x,.1,z),{size:.45+.06*speed})
  }
  // A harpoon that nobody holds any more tips over, drops and slides.
  function fall(s,dt){
    const {at,way,speed}=s
    speed.y-=GRAVITY*dt;at.addScaledVector(speed,dt)
    if(at.y<.3){at.y=.3;speed.y=0;speed.multiplyScalar(exp(-5*dt));way.y=damp(way.y,0,9,dt)}
    else way.lerp(n.copy(speed).normalize(),min(1,2*dt))
    set(s.dart,at,way.normalize())
  }
  function clear(){
    for(const g of guns){if(g.dart)give(g.dart);if(g.rope)back(g.rope);if(g.end)back(g.end.rope)}
    for(const s of stuck){give(s.dart);back(s.end.rope)}
    guns=[];stuck=[]
  }
  const drop=s=>{give(s.dart);back(s.end.rope);stuck=stuck.filter(o=>o!==s)}
  function cut(g,l,e){
    const at=V().fromArray(e.at),from=l.from.clone(),far=l.at.clone(),pull=l.target===null&&e.target===null?0:e.taut
    fx.spray(...e.at,0,.6,0,26,15,.03,{wide:1.1,life:.8});fx.shards(STEEL,...e.at,0,.5,0,3,7,.1,.5)
    if(g.end)back(g.end.rope)
    g.end=new End(rope(LOOSE),from,at,n.copy(from).sub(at).normalize().multiplyScalar(9+16*pull).addScaledVector(Y,between(2,6)).clone());g.end.reel=26
    if(g.dart){give(g.dart);g.dart=null}
    if(g.rope){back(g.rope);g.rope=null}
    // The far end stays in whoever it holds and drags its cable along, or falls to the floor.
    if(stuck.length>=4)drop(stuck[0])
    const held=e.target!==null&&l.joint!==null
    stuck.push({dart:take(g.gun,held?'open':'shut'),shot:l.phase==='out'?l.shot:null,who:held?l.target:null,zone:l.zone,l:{joint:l.joint,spot:l.spot,heading:l.heading},
      at:far,way:l.way.clone(),speed:l.way.clone().multiplyScalar(l.phase==='out'?g.w.spec.speed:-10),end:new End(rope(LOOSE),far,at,n.copy(far).sub(at).normalize().multiplyScalar(3+9*pull).addScaledVector(Y,3).clone())})
  }
  return {
    reset(match,cast){
      clear();battle=match?.battle??null;bodies=[]
      if(!battle)return
      for(const {fighter:f,view,body} of cast){
        bodies[f.id]=body
        for(const w of Object.values(f.weapons))if(w.spec.item==='harpoon'){
          const {frame,joint}=f.mech.parts[w.id],gun=gunOf(f.mech,w.id)
          guns.push({f,w,view,gun:{...gun,id:'harpoon'},joint,lead:place(frame,lead),bore:direct(frame,[0,0,1]),seen:{},rope:null,dart:null,line:null,end:null,sag:0,shake:0,grind:0})
        }
      }
      // Built behind the loading screen, not at the first shot.
      if(guns.length){for(const shape of ['shut','open'])guns.map(g=>take(g.gun,shape)).forEach(give);const all=guns.flatMap(()=>[rope(NODES),rope(LOOSE),rope(LOOSE)]);all.forEach(back)}
    },
    event(e){
      if(e.type==='restage'){for(const s of [...stuck])drop(s);return}
      if(e.type==='crew'&&e.stage==='done'){for(const s of [...stuck])if(s.who===e.who||s.who===null)drop(s);return}
      // It flew on after its gun was lost, and struck something.
      if(e.type==='impact'||e.type==='fade')for(const s of stuck)if(s.shot===e.shot&&s.who===null){s.at.fromArray(e.at);s.speed.set(0,0,0);s.shot=null}
      const g=guns.find(g=>g.f.id===e.who&&g.w.id===e.weapon)
      if(!g)return
      if(e.type==='hook'){g.shake=1;if(g.dart)give(g.dart);g.dart=take(g.gun,'open');fx.shards(STEEL,...e.at,-e.dir[0],.4,-e.dir[2],5,8,.14,.6)}
      else if(e.type==='taut'){g.shake=min(2.2,.8+e.speed*.09);const t=battle.fighters[e.target].drive;fx.burst('dust',p.copy(t.pos).setY(.1),{size:min(3,.6+e.speed*.12)})}
      else if(e.type==='fray'){g.shake=max(g.shake,.7);fx.spray(...e.at,0,.35,0,e.by===undefined?6:14,11,.024,{wide:1.2,life:.5})}
      else if(e.type==='rip'){fx.spray(...e.at,0,.4,0,40,16,.034,{wide:1,life:1});fx.shards(STEEL,...e.at,0,.7,0,9,8,.2,.5)}
      else if(e.type==='free'){if(g.dart)give(g.dart);g.dart=take(g.gun,'shut')}
      else if(e.type==='home')fx.spray(...e.at,0,.3,0,7,7,.02,{wide:1,life:.4})
      else if(e.type==='snap'&&g.line)cut(g,g.line,e)
    },
    face(camera){seen.copy(camera.position)},
    update(dt){
      if(!battle||!guns.length)return
      const {time}=battle
      for(const g of guns){
        const {f,w}=g,l=w.line,{drive}=f,a=drive.locate(g.joint,g.lead,p).clone(),rig=drive.cues['rig.'+w.id]||0
        g.line=l
        // The parts of a gun that is gone or lies in a rack are not ours to show. They are sorted out again when it comes back.
        if(w.disabled||f.stowed.has(w.id))g.seen={}
        else{show(g,'barb',!l&&(!rig||rig>=RIG.seated));show(g,'spare',!(rig>=RIG.seated&&rig<.85));show(g,'coil',!(l&&l.length>26))}
        if(g.end){g.end.step(a,dt);if(g.end.age>1.1){back(g.end.rope);g.end=null}}
        if(!l){if(g.dart){give(g.dart);g.dart=null}if(g.rope){back(g.rope);g.rope=null}continue}
        g.dart??=take(g.gun,l.phase==='haul'?'open':'shut');g.rope??=rope(NODES)
        if(l.phase==='haul'){
          const e=battle.fighters[l.target];e.drive.locate(l.joint,l.spot,q);set(g.dart,q.clone(),heading(e,l,way).clone());drag(l,e,dt)
          // The brake throws sparks when the cable is pulled out under it.
          if(l.force>640&&(g.grind+=dt)>.06){g.grind=0;const at=drive.locate(g.joint,place(f.mech.parts[w.id].frame,[-.6,.9,-.5]),p),b=drive.heading(g.joint,g.bore,q);fx.spray(at.x,at.y,at.z,-b.x*.5,.7,-b.z*.5,5,8,.02,{wide:.5,life:.45})}
        }else if(l.phase==='out')set(g.dart,l.at,l.way)
        else{
          // It comes home tail first, pulled by its ring, and turns into line with the barrel on the last metres.
          const bore=drive.heading(g.joint,g.bore,n).clone(),far=l.at.distanceTo(a),ahead=l.at.clone().sub(a).normalize().lerp(bore,1-clamp((far-3)/6,0,1)).normalize()
          ahead.y+=sin(time*17)*.12*min(1,far/12);set(g.dart,l.at,ahead.normalize())
        }
        sag(g,l,a,ring(g.dart,V()),time,dt)
      }
      for(const s of [...stuck]){
        if(s.who===null)fall(s,dt)
        else{
          const e=battle.fighters[s.who]
          if(e.stowed.has(s.zone)||e.zones[s.zone].lost&&e.mech.zones[s.zone].sheds||bodies[s.who]?.zones[s.zone]?.gone){drop(s);continue}
          e.drive.locate(s.l.joint,s.l.spot,q);set(s.dart,q,heading(e,s.l,way))
        }
        if(s.end.age<LIE)s.end.step(ring(s.dart,V()),dt);else s.end.rope.mesh.visible=false
      }
    }
  }
}
