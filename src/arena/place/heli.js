// The camera ship: a helicopter that keeps to the harbour side and holds its searchlight on the fight. It flies
// as a real one does: to move it has to lean, and it leans back to stop.
import * as T from 'three'
import {build} from './kit.js'
import {world, worldGLSL} from '../../render/world.js'

const {sin,cos,min,max,abs,PI}=Math,FROM=118*PI/180,TO=242*PI/180,FAR=130                      // outside the reach of the camera, rotor included
// 17 m long, nose towards +Z, the hub of the rotor over the origin.
export function body(k){
  const side=[[5.4,-.7],[5.9,-.1],[5.2,.75],[3.7,1.75],[1.6,2.1],[-2.6,2.1],[-3.8,1.2],[-3.9,.2],[-2.4,-1.15],[3.9,-1.25]]
  k.prism('girder',side,'x',-1.15,1.15,{});for(const s of [-1,1]){
    const inner=side.map(([z,y])=>[z*.93+.05,y*.86+.05])
    k.prism('steel',inner,'x',s>0?1.1:-1.42,s>0?1.42:-1.1)
    k.prism('glass',[[5.25,.05],[4.7,.85],[3.5,1.45],[2.7,1.45],[2.7,.05]],'x',s>0?1.4:-1.46,s>0?1.46:-1.4)
    k.box('dark',[s*1.44,.35,.4],[.06,1.7,2.5],{skip:s>0?'x-':'x+'});k.box('warm',[s*1.1,1,.4],[.7,.06,2.1])
    // Engines, the skid with its struts, stub wing with a camera ball.
    k.box('steel',[s*.95,2.5,-1],[.95,.95,3.3],{bevel:.2});k.tube('iron',[s*.95,2.55,-2.5],[s*1.25,2.75,-3.4],.36,8,{cap:true});k.box('iron',[s*.95,2.5,.68],[.7,.7,.1])
    k.tube('iron',[s*1.55,-2.2,-2.6],[s*1.55,-2.2,3.6],.09,6,{cap:true});k.tube('iron',[s*1.55,-2.2,3.6],[s*1.55,-1.8,4.3],.09,6)
    for(const z of [-1.5,2.2])k.tube('iron',[s*1.55,-2.2,z],[s*.8,-1,z],.08,6)
    k.box('girder',[s*1.9,-.5,.6],[1.2,.14,.8]);k.box(s>0?'green':'beacon',[s*2.5,-.5,.6],[.12,.12,.2])
    k.box('steel',[s*1.05,1.7,-9.2],[1.9,.12,.9],{bevel:.04})
  }
  k.prism('glass',[[5.95,-.12],[5.25,.8],[3.8,1.8],[5.15,.7]],'x',-1.08,1.08);k.box('steel',[0,2.35,-.6],[1.3,.7,3.6],{bevel:.2})
  k.lathe('iron',[0,2.6,0],[[.42,0],[.34,.5],[.2,.75],[.2,1.15]],10)
  k.prism('steel',[[-3.2,.15],[-3.2,1.95],[-10.4,1.95],[-10.4,1.35]],'x',-.42,.42)
  k.prism('steel',[[-9.4,1.7],[-10.9,4.3],[-11.8,4.3],[-11.1,1.2],[-10.2,.4]],'x',-.12,.12);k.box('beacon',[0,4.42,-11.3],[.16,.16,.2])
  k.box('yellow',[0,1.7,-6.4],[.9,.62,.5]);k.box('yellow',[0,1.7,-7.4],[.88,.58,.5])
  k.lathe('iron',[.7,-1.55,4.1],[[.02,-.36],[.3,-.24],[.36,0],[.3,.24],[.1,.36]],10)
}
// The lamp turns on its own, so it is a piece of its own. It shines along +Z.
export function lamp(k){
  k.at([0,0,0],[PI/2,0,0]).lathe('iron',[0,0,0],[[.12,-.55],[.36,-.4],[.42,.42]],12)
  k.at([0,0,.4]).box('flood',[0,0,0],[.62,.62,.04],{skip:'z-'})
}
export function heli({steel,root}){
  const ship=new T.Group(),m4=new T.Matrix4(),add=(g,into)=>{const m=new T.Mesh(g,steel);m.castShadow=m.receiveShadow=true;into.add(m);return m}
  ship.rotation.order='YXZ';root.add(ship);add(build(body,'heli'),ship)
  const eye=add(build(lamp,'lamp'),ship);eye.position.set(-.75,-1.6,3.9)
  // The rotors turn too fast to see blades: a thin smear with four darker sectors in it that seem to creep.
  const u={...world,spin:{value:0}},blade=new T.ShaderMaterial({name:'rotor',uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:'varying vec2 p;varying vec3 where;void main(){p=uv*2.-1.;vec4 w=modelMatrix*vec4(position,1.);where=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:worldGLSL+`varying vec2 p;varying vec3 where;uniform float spin;
    void main(){float r=length(p);if(r>1.)discard;float a=atan(p.x,p.y)/6.2831853*4.+spin,f=abs(fract(a)-.5)*2.;
      float smear=(.07+.5*pow(f,7.))*smoothstep(.04,.12,r)*smoothstep(1.,.97,r)+.35*smoothstep(.02,0.,abs(r-.975));
      vec3 c=hazed(vec3(.02)+(skyColor*.5+keyColor*.12)*.12,where);gl_FragColor=vec4(c,smear*.62);}`})
  const disc=new T.Mesh(new T.PlaneGeometry(16.5,16.5).rotateX(-PI/2),blade);disc.position.y=3.75;disc.renderOrder=6;disc.frustumCulled=false;ship.add(disc)
  const tail=new T.Mesh(new T.PlaneGeometry(2.9,2.9).rotateY(PI/2),blade);tail.position.set(.34,3.1,-11);tail.renderOrder=6;ship.add(tail)
  const light={at:[0,0,0],to:[0,0,0],color:[.86,.94,1],power:0,angle:.055,shaft:true}
  const s={a:PI*1.12,v:0,want:PI*.86,wait:9,high:54,rise:0,lean:0,leanV:0,nose:0,roll:0,aim:[0,0,0],aimV:[0,0,0]},at=new T.Vector3(),to=new T.Vector3(),q=new T.Quaternion(),Z=new T.Vector3(0,0,1)
  let seed=31,clock=0
  const random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  return {ship,light,
    update(dt,{target,wind,power}){
      clock+=dt;if(!dt){place();return}
      if((s.wait-=dt)<0){s.wait=8+random()*12;s.want=FROM+(TO-FROM)*random();s.lift=46+random()*16}
      // Along the arc: it pushes no harder than its lean allows.
      const far=(s.want-s.a)*FAR,wish=max(-13,min(13,far*.35)),push=max(-3.4,min(3.4,(wish-s.v)*.8))
      s.leanV+=((push/9.8-s.lean)*14-s.leanV*6)*dt;s.lean+=s.leanV*dt
      const gust=sin(clock*1.9)*.4+sin(clock*3.1+1)*.25,blow=Math.hypot(wind[0],wind[1])*.05
      s.v+=(s.lean*9.8+gust*blow)*dt;s.a+=s.v/FAR*dt;s.rise+=(((s.lift??54)-s.high)*.12-s.rise)*min(1,dt*.7);s.high+=s.rise*dt
      s.nose=-.05+.03*sin(clock*.83)+blow*.05*sin(clock*2.3);s.roll=s.lean+gust*blow*.05
      // The operator follows the fight with a heavy lamp, a little late and a little unsteady.
      if(target)for(const [i,g] of [[0,target.x],[1,target.y],[2,target.z]]){s.aimV[i]+=((g-s.aim[i])*5-s.aimV[i]*3.6)*dt;s.aim[i]+=s.aimV[i]*dt}
      u.spin.value=(clock*1.7)%1;light.power=power;place()
    }}
  function place(){
    at.set(sin(s.a)*FAR,s.high+sin(clock*.7)*.7,cos(s.a)*FAR);ship.position.copy(at)
    ship.rotation.set(-s.nose,s.a+PI,s.roll*1.05);ship.updateMatrixWorld()
    to.fromArray(s.aim);to.x+=sin(clock*2.3)*.9;to.z+=sin(clock*1.7+1)*.9
    m4.copy(ship.matrixWorld).invert();const d=to.clone().applyMatrix4(m4).sub(eye.position).normalize();eye.quaternion.copy(q.setFromUnitVectors(Z,d))
    eye.getWorldPosition(at);light.at[0]=at.x;light.at[1]=at.y;light.at[2]=at.z;light.to[0]=to.x;light.to[1]=to.y;light.to[2]=to.z
  }
}
