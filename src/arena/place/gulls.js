// Gulls of the harbour. Some sit on the wall in the south until something loud happens near them. The others
// circle over the quay, keep their distance from each other, and glide more than they flap.
import * as T from 'three'
import {decal} from '../../render/layers.js'

const {sin,cos,atan2,hypot,min,max,sqrt,PI}=Math
const COUNT=34,SEATS=16,RIM=[124,9.02],SPAN=.72                    // wall, and half the span of the wings in metres. They are big gulls
// One bird along +Z: a body, a tail, and two wings of two parts each that fold around the shoulder and the wrist.
function bird(){
  const position=[],wing=[],shade=[],index=[]
  const quad=(p,w,s)=>{const o=position.length/3;for(const q of p)position.push(...q);for(let i=0;i<4;i++){wing.push(w[i]);shade.push(s[i]??s[0])}index.push(o,o+1,o+2,o,o+2,o+3)}
  const nose=[0,0,.34],back=[0,.07,.02],belly=[0,-.08,.02],end=[0,.02,-.3]
  for(const s of [-1,1]){
    const side=[s*.075,0,.04]
    quad([nose,side,end,back],[0,0,0,0],[.85]);quad([nose,belly,end,side],[0,0,0,0],[.95])
    const a=[s*.05,.03,.16],b=[s*.05,.03,-.1],c=[s*.36,.03,.2],d=[s*.36,.03,-.02],e=[s,.03,.02],f=[s*.97,.03,-.07]
    quad([a,b,d,c],[0,0,s,s],[.55]);quad([c,d,f,e],[s,s,s*2,s*2],[.5,.5,.06,.05])
  }
  quad([[-.03,.02,-.26],[.03,.02,-.26],[.1,.02,-.44],[-.1,.02,-.44]],[0,0,0,0],[.9])
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('wing',new T.Float32BufferAttribute(wing,1));g.setAttribute('shade',new T.Float32BufferAttribute(shade,1))
  g.setIndex(index);g.computeVertexNormals();g.name='gull';return g
}
export function gulls({put}){
  let seed=77
  const random=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  const g=bird(),beat=new T.InstancedBufferAttribute(new Float32Array(COUNT*3),3);beat.setUsage(T.DynamicDrawUsage);g.setAttribute('beat',beat)
  const m=new T.MeshStandardMaterial({roughness:.75,metalness:0,side:T.DoubleSide})
  m.onBeforeCompile=s=>{
    // beat: angle of the shoulder, angle of the wrist, and how far the wings are folded away.
    s.vertexShader='attribute float wing,shade;attribute vec3 beat;varying float grey;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      vec3 transformed=position;grey=shade;
      float side1=sign(wing),part=abs(wing);
      if(part>.5){
        float inner=.31*(1.-.75*beat.z),outer=part>1.5?.64*(1.-.93*beat.z):0.;
        transformed.x=side1*(.05+cos(beat.x)*inner+cos(beat.x+beat.y)*outer);
        transformed.y=.03+sin(beat.x)*inner+sin(beat.x+beat.y)*outer;
        transformed.z=position.z-beat.z*(part>1.5?.3:.12);
      }
      transformed*=${(SPAN).toFixed(2)};`)
    s.fragmentShader='varying float grey;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=vec3(.93,.95,1.)*grey*.72;')
  }
  const mesh=new T.InstancedMesh(g,m,COUNT);mesh.frustumCulled=false;mesh.userData.quick=true;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.name='gulls';put(decal(mesh))
  const flock=Array.from({length:COUNT},(_,i)=>{
    // They sit in small groups, close together, and most of them look into the wind.
    const group=i%4,a=PI+[-.42,-.13,.21,.5][group]+(i>>2)*.012*(1+random()),seat=[sin(a)*RIM[0],RIM[1],cos(a)*RIM[0]]
    const sits=i<SEATS,t=random()*2*PI
    return {seat,p:sits?[...seat]:[sin(t)*60,26+random()*26,-205+cos(t)*46],v:[cos(t)*11,0,-sin(t)*11],a:[0,0,0],sits,look:PI+random()*.8-.4,roll:0,pitch:0,phase:random()*6,flap:0,fold:sits?1:0,calm:12+random()*40,turn:random()<.5?-1:1,size:.9+random()*.25}
  })
  const o=new T.Object3D();o.rotation.order='YXZ'
  let clock=0,rain=0
  return {
    // A noise at (x,z). Loud ones lift the whole row, small ones only who sits near.
    scare(x,z,loud){
      for(const b of flock){
        const far=hypot(b.p[0]-x,b.p[2]-z)
        if(far>40+loud*150)continue
        const s=(1-far/(40+loud*150))*loud
        if(b.sits){if(random()<.35+s){b.sits=false;b.v[0]=(random()-.5)*5;b.v[1]=4.5+random()*2.5;b.v[2]=-3-random()*4}}
        else{b.v[0]+=(b.p[0]-x)/far*s*7;b.v[1]+=s*4;b.v[2]+=(b.p[2]-z)/far*s*7}
        b.calm=18+random()*50;b.flap=1
      }
    },
    update(dt,wind,storm){
      rain=storm;clock+=dt;if(dt>.1)dt=.1
      const cx=sin(clock*.05)*55,cz=-212+cos(clock*.037)*26
      for(let i=0;i<COUNT;i++){
        const b=flock[i],{p,v,a}=b
        if(b.sits){
          b.fold=min(1,b.fold+dt*2.2);b.flap=max(0,b.flap-dt*3)
          // On the wall: a look around now and then, a step, a shake.
          if(random()<dt*.35)b.look+=(random()-.5)*1.3
          p[0]=b.seat[0];p[1]=b.seat[1];p[2]=b.seat[2];v[0]=v[1]=v[2]=0
          b.head=(b.head??b.look)+(b.look-(b.head??b.look))*min(1,dt*7);b.roll*=1-min(1,dt*6);b.pitch*=1-min(1,dt*6)
        }else{
          b.fold=max(0,b.fold-dt*3.5);b.calm-=dt
          a[0]=a[1]=a[2]=0
          const home=b.calm<0&&storm<.4
          if(home){
            const dx=b.seat[0]-p[0],dy=b.seat[1]+.25-p[1],dz=b.seat[2]-p[2],far=hypot(dx,dy,dz),fast=min(12,1.2+far*.45)
            if(far<.7){b.sits=true;b.flap=.8;b.head=atan2(v[0],v[2]);continue}
            a[0]=(dx/far*fast-v[0])*1.6;a[1]=((dy+min(5,hypot(dx,dz)*.12))/far*fast-v[1])*1.8;a[2]=(dz/far*fast-v[2])*1.6
          }else{
            // Around the middle of the flock, each on its own circle, lower in the rain.
            const dx=p[0]-cx,dz=p[2]-cz,r=hypot(dx,dz)+.01,own=34+(i*17%29),tall=(rain>.4?9:19)+(i*31%23)+sin(clock*.21+i)*5,k=b.turn
            a[0]+=(k*dz/r*12-v[0])*.35-dx/r*(r-own)*.12;a[2]+=(-k*dx/r*12-v[2])*.35-dz/r*(r-own)*.12;a[1]+=(tall-p[1])*.22-v[1]*.8
          }
          for(let j=0;j<COUNT;j++){
            const q=flock[j].p,dx=p[0]-q[0],dy=p[1]-q[1],dz=p[2]-q[2],d2=dx*dx+dy*dy+dz*dz
            if(j!==i&&d2<30&&!flock[j].sits){const s=9/(d2+.6);a[0]+=dx*s;a[1]+=dy*s*.7;a[2]+=dz*s}
          }
          const push=hypot(a[0],a[1],a[2]),most=home?14:9;if(push>most)for(let k=0;k<3;k++)a[k]*=most/push
          // Air at speed: gusts carry them.
          a[0]+=wind[0]*.05*sin(clock*.9+i);a[2]+=wind[1]*.05*cos(clock*.8+i*2)
          for(let k=0;k<3;k++){v[k]+=a[k]*dt;p[k]+=v[k]*dt}
          if(p[1]<b.seat[1]+.1&&hypot(p[0],p[2])<130)p[1]=b.seat[1]+.1
          const fast=hypot(v[0],v[2])+.01,yaw=atan2(v[0],v[2]),side=(a[0]*v[2]-a[2]*v[0])/fast
          // Who climbs, brakes or has just started works hard. Who sinks or turns glides.
          const work=min(1,max(0,.16+a[1]*.13+v[1]*.24+max(0,7-fast)*.18+(sin(clock*.6+i*2.3)>.35?.5:0)))
          b.flap+=(work-b.flap)*min(1,dt*3.2);b.head=yaw
          b.roll+=(max(-1.1,min(1.1,-side/9.8))-b.roll)*min(1,dt*4);b.pitch+=(max(-.7,min(.7,-atan2(v[1],fast)*.7-max(0,6-fast)*.09))-b.pitch)*min(1,dt*4)
        }
        b.phase+=dt*(12+6*b.flap);const beat1=sin(b.phase),f=b.flap*(1-b.fold)
        beat.setXYZ(i,.14*(1-b.fold)+beat1*.72*f-.5*b.fold,-.2*(1-b.fold)+cos(b.phase)*.62*f,b.fold)
        o.position.set(p[0],p[1]+(b.sits?.06:0)-beat1*.05*f,p[2]);o.rotation.set(b.pitch-(b.sits?.12:0),b.head,b.roll);o.scale.setScalar(b.size);o.updateMatrix();mesh.setMatrixAt(i,o.matrix)
      }
      mesh.instanceMatrix.needsUpdate=true;beat.needsUpdate=true
    }
  }
}
