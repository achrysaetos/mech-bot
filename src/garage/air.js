// What floats in the air of the hangar: a halo around every small lamp, and dust that drifts through the light.
// The haze and the shafts in it belong to the renderer.
import * as T from 'three'
import {world, worldGLSL} from '../render/world.js'
import {HALL} from './plan.js'
import {air as shine, doorGLSL} from './surfaces.js'

const Z0=HALL.z[0],f=n=>n<0?'('+n.toFixed(4)+')':n.toFixed(4)
const glowing=(uniforms,vertexShader,fragmentShader)=>new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide})
const add=(parent,mesh,order)=>{mesh.frustumCulled=false;mesh.renderOrder=order;parent.add(mesh);return mesh}
const cone=`
uniform vec3 lampAt[LAMPS],lampTo[LAMPS],lampTint[LAMPS];uniform float lampWide[LAMPS];
`
export function haze(parent,light,{software=false}={}){
  const beams=light.floods.filter(l=>l.shaft),count=beams.length
  const u={...shine,...world,
    lampAt:{value:beams.map(l=>new T.Vector3(...l.at))},lampTo:{value:beams.map(l=>new T.Vector3(...l.to))},lampTint:{value:beams.map(()=>new T.Color(0,0,0))},lampWide:{value:beams.map(l=>l.angle)}}
  const define=text=>'#define LAMPS '+count+'\n'+text

  // ---- halos ----
  const dots=[];let halo=null,strength=null
  // Finds every piece of geometry that glows and hangs a halo on it. What other files built counts too.
  function collect(root){
    root.updateMatrixWorld(true)
    root.traverse(mesh=>{
      if(!mesh.isInstancedMesh||!mesh.geometry.attributes.glow)return
      const spots=glows(mesh.geometry),m=new T.Matrix4(),at=new T.Vector3()
      for(let i=0;i<mesh.count;i++)for(const s of spots){
        mesh.getMatrixAt(i,m);m.premultiply(mesh.matrixWorld);at.copy(s.at).applyMatrix4(m);const size=m.getMaxScaleOnAxis()
        if(at.z>HALL.z[0]-1&&at.y>.1)dots.push({mesh,i,at:at.toArray(),size:s.size*size,tint:s.tint,way:mesh.userData.faces?new T.Vector3().setFromMatrixColumn(m,2).normalize().toArray():[0,0,0]})
      }
    })
    if(!dots.length)return
    const g=new T.InstancedBufferGeometry();g.copy(new T.PlaneGeometry(2,2));g.instanceCount=dots.length
    g.setAttribute('at',new T.InstancedBufferAttribute(new Float32Array(dots.flatMap(d=>[...d.at,d.size])),4))
    g.setAttribute('tint',new T.InstancedBufferAttribute(new Float32Array(dots.flatMap(d=>d.tint)),3))
    g.setAttribute('way',new T.InstancedBufferAttribute(new Float32Array(dots.flatMap(d=>d.way)),3))
    g.setAttribute('level',strength=new T.InstancedBufferAttribute(new Float32Array(dots.length).fill(1),1))
    halo=add(parent,new T.Mesh(g,glowing(u,`
      attribute vec4 at;attribute vec3 tint,way;attribute float level;varying vec2 on;varying vec3 hue;varying float away;
      void main(){
        vec4 c=viewMatrix*vec4(at.xyz,1.);float far=max(.1,-c.z),r=(.22+at.w*1.9)*(1.+far*.012);
        r=max(r,far*.006/projectionMatrix[1][1]);on=position.xy;hue=tint*level*smoothstep(.6,3.,far)/(1.+far*.006);
        // A lamp in a housing has no halo from behind.
        if(dot(way,way)>.5)hue*=smoothstep(-.15,.4,dot(way,normalize(cameraPosition-at.xyz)));
        c.xyz*=1.-min(.4,(r*.35+at.w*.6+.08)/far);c.xy+=position.xy*r;away=-c.z;
        gl_Position=level<.01?vec4(2.,2.,2.,1.):projectionMatrix*c;
      }`,worldGLSL+`
      varying vec2 on;varying vec3 hue;varying float away;
      void main(){
        float d=length(on);if(d>1.)discard;
        float a=.55*exp(-d*d*46.)+.16*exp(-d*7.5)+.035*exp(-d*2.6);
        gl_FragColor=vec4(hue*max(0.,a-.0035)*smoothstep(1.,.7,d)*soften(away,.4),1.);
      }`)),5)
  }

  // ---- dust that drifts through the light near the eye ----
  const motes=software?260:900,seed=new Float32Array(motes*4);let r=7331
  for(let i=0;i<seed.length;i++){r=Math.imul(r,1664525)+1013904223|0;seed[i]=(r>>>0)/4294967296}
  const grains=new T.BufferGeometry();grains.setAttribute('position',new T.BufferAttribute(new Float32Array(motes*3),3));grains.setAttribute('seed',new T.BufferAttribute(seed,4))
  const height={value:720},dust=add(parent,new T.Points(grains,glowing({...u,height},define(doorGLSL+cone+`
    attribute vec4 seed;uniform float time,height;varying vec3 hue;
    void main(){
      vec3 box=vec3(18.,10.,18.),p=seed.xyz*box+vec3(sin(time*.11+seed.w*40.)*.7,-time*(.018+.03*seed.w)+sin(time*.23+seed.x*30.)*.2,time*.05+cos(time*.13+seed.y*50.)*.7);
      p=mod(p-cameraPosition,box)-box*.5;vec3 room=smoothstep(.5,.36,abs(p)/box);p+=cameraPosition;
      vec4 v=viewMatrix*vec4(p,1.);float far=-v.z;hue=vec3(0.);
      for(int i=0;i<LAMPS;i++){vec3 d=p-lampAt[i];float l=length(d);hue+=lampTint[i]*smoothstep(cos(lampWide[i]*1.05),cos(lampWide[i]*.5),dot(d/l,normalize(lampTo[i]-lampAt[i])))/(1.+l*l*.011);}
      float k=(p.z-source.z)/(${f(Z0-1.7)}-source.z);hue=hue*14.+dawn*opening(source.xy+(p.xy-source.xy)/k,.1)/k*1.4+vec3(.010,.013,.016);
      float size=(.0035+.009*seed.w*seed.w)*projectionMatrix[1][1]*height*.5/max(far,.2),seen=clamp(size,1.4,9.);
      hue*=min(1.,size*size/(seen*seen)*2.5)*room.x*room.y*room.z*smoothstep(.35,1.2,far)*(.6+.4*sin(time*(1.+seed.w*2.)+seed.x*60.))*step(0.,p.y);
      gl_PointSize=seen;gl_Position=projectionMatrix*v;
    }`),`
    varying vec3 hue;
    void main(){vec2 q=gl_PointCoord-.5;gl_FragColor=vec4(hue*smoothstep(.25,.02,dot(q,q)),1.);}`)),6)
  dust.onBeforeRender=r=>{height.value=r.getRenderTarget()?.height??r.domElement.height}

  return {collect,update(dt){
    shine.time.value+=dt
    beams.forEach((l,i)=>u.lampTint.value[i].copy(l.color).multiplyScalar(l.power*l.haze))
    if(!halo)return
    let changed=false
    dots.forEach((d,i)=>{const k=d.mesh.geometry.attributes.lit?.getX(d.i)??1;if(strength.getX(i)!==k){strength.setX(i,k);changed=true}})
    if(changed)strength.needsUpdate=true
  }}
}

// The lamps in a piece: middle, size and colour of each body that glows.
function glows(g){
  const {position:P,finish,glow}=g.attributes,ids=g.index.array,group=new Map(),of=new Map()
  const root=k=>{while(group.get(k)!==k)k=group.get(k);return k},key=i=>[P.getX(i),P.getY(i),P.getZ(i)].map(n=>Math.round(n*200)).join()
  for(let t=0;t<ids.length;t+=3){
    if(finish.getZ(ids[t])<.04)continue
    const k=[0,1,2].map(j=>{const s=key(ids[t+j]);if(!group.has(s)){group.set(s,s);of.set(s,ids[t+j])}return root(s)})
    group.set(k[1],k[0]);group.set(root(k[2]),root(k[0]))
  }
  const bodies=new Map()
  for(const [s,i] of of){const b=bodies.get(root(s))??bodies.set(root(s),{box:new T.Box3(),i}).get(root(s));b.box.expandByPoint(new T.Vector3().fromBufferAttribute(P,i))}
  return [...bodies.values()].flatMap(({box,i})=>{
    const at=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3()),long=Math.max(s.x,s.y,s.z),axis=s.x===long?'x':s.y===long?'y':'z',thick=[s.x,s.y,s.z].sort((a,b)=>a-b)[1]
    if(long>4||finish.getZ(i)<.1)return []                 // windows and walls of light are no lamps
    const n=Math.min(5,Math.max(1,Math.round(long/Math.max(.35,thick*2.5)))),power=Math.min(1,finish.getZ(i))**.8/Math.sqrt(n)
    return Array.from({length:n},(_,k)=>{const p=at.clone();p[axis]+=((k+.5)/n-.5)*long;return {at:p,size:Math.min(.5,Math.max(thick,long/n)*.5),tint:[glow.getX(i)*power,glow.getY(i)*power,glow.getZ(i)*power]}})
  })
}
