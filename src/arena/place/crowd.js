// Forty thousand people. Each row of a bay is one flat strip, and the shader decides for every seat who sits
// there, what they wear and what they do: sit, stand, clap, throw up their arms and jump with the noise.
import * as T from 'three'
import {lcg, sketch} from '../materials.js'
import {LOWER, UPPER, SLOT, HALF} from './stadium.js'
import {world, worldGLSL} from '../../render/world.js'
import {decal} from '../../render/layers.js'

const TAU=Math.PI*2,PITCH=.56,TALL=2.3,WHO=16,POSES=4,CW=64,CH=256
// One person per cell: R shade, G how much of it is coat, B how much is skin, A cover. Four poses, one above the other.
function people(){
  const c=sketch(WHO*CW,POSES*CH),rand=lcg(5150),m=CH/TALL
  c.lineCap='round';c.lineJoin='round'
  for(let who=0;who<WHO;who++){
    const tall=.93+rand()*.12,broad=.9+rand()*.25,hat=rand()<.28,hair=rand(),long=rand()<.3
    for(let pose=0;pose<POSES;pose++){
      c.save();c.beginPath();c.rect(who*CW,pose*CH,CW,CH);c.clip()
      c.translate((who+.5)*CW,(pose+1)*CH);c.scale(m,-m)
      const sit=pose===0,hip=sit?.5:.92*tall,neck=hip+.52*tall,shade=(v,coat=0,skin=0)=>`rgb(${Math.round(v*255)},${Math.round(coat*255)},${Math.round(skin*255)})`
      // Legs, then arms behind the body, the body, the head.
      if(sit){c.fillStyle=shade(.16);c.fillRect(-.17,.34,.34,.24);c.fillStyle=shade(.1);c.fillRect(-.16,0,.13,.4);c.fillRect(.03,0,.13,.4)}
      else{c.strokeStyle=shade(.14);c.lineWidth=.15;for(const s of [-1,1]){c.beginPath();c.moveTo(s*.08,hip);c.lineTo(s*(.1+rand()*.04),.05);c.stroke()}}
      const arm=(s,elbow,hand)=>{
        c.strokeStyle=shade(.55,1);c.lineWidth=.1;c.beginPath();c.moveTo(s*.17*broad,neck-.07);c.lineTo(...elbow);c.lineTo(...hand);c.stroke()
        c.fillStyle=shade(.8,0,1);c.beginPath();c.ellipse(hand[0],hand[1],.05,.06,0,0,TAU);c.fill()
      }
      const w=.19*broad,g=c.createLinearGradient(-w,0,w,0);g.addColorStop(0,shade(.5,1));g.addColorStop(.4,shade(1,1));g.addColorStop(1,shade(.55,1))
      c.fillStyle=g;c.beginPath();c.moveTo(-w*.82,hip-.05);c.lineTo(-w*1.05,neck-.1);c.quadraticCurveTo(-w*.8,neck,-.05,neck+.02);c.lineTo(.05,neck+.02);c.quadraticCurveTo(w*.8,neck,w*1.05,neck-.1);c.lineTo(w*.82,hip-.05);c.closePath();c.fill()
      c.fillStyle=shade(.32,.8);c.fillRect(-.012,hip,.024,.45)
      const head=neck+.15
      c.fillStyle=shade(.62,0,1);c.fillRect(-.045,neck-.01,.09,.08)
      const f=c.createLinearGradient(-.09,0,.09,0);f.addColorStop(0,shade(.6,0,1));f.addColorStop(.45,shade(1,0,1));f.addColorStop(1,shade(.62,0,1))
      c.fillStyle=f;c.beginPath();c.ellipse(0,head,.082,.11,0,0,TAU);c.fill()
      c.fillStyle=hat?shade(.75,.9):shade(.08+hair*.2);c.beginPath();c.ellipse(0,head+.035,.092,.1,0,0,Math.PI);c.fill();if(hat)c.fillRect(-.11,head+.02,.22,.03);if(long){c.fillRect(-.1,head-.13,.035,.17);c.fillRect(.065,head-.13,.035,.17)}
      const sway=(rand()-.5)*.05
      for(const s of [-1,1]){
        if(sit)arm(s,[s*.21,neck-.33],[s*.08,.62])
        else if(pose===1)arm(s,[s*(.23+rand()*.02),neck-.32],[s*(.2+sway),neck-.6])
        else if(pose===2)arm(s,[s*.23,neck-.26],[s*.035,neck-.1+rand()*.05])
        else arm(s,[s*(.21+rand()*.03),neck+.2],[s*(.15+rand()*.08),neck+.44+rand()*.08])
      }
      c.restore()
    }
  }
  const t=new T.CanvasTexture(c.canvas);t.anisotropy=4;t.colorSpace=T.NoColorSpace;t.premultiplyAlpha=false
  return t
}
// They are drawn with the solids, so the haze and the light beams in front of them are those of the steps.
export function crowd({bays,put,home}){
  const position=[],seat=[],index=[]
  // From the highest row to the lowest, so that whoever sits in front is drawn last.
  const add=(r,y,row,x0,x1)=>{
    const o=position.length/3
    position.push(x1,y,r,x0,y,r,x0,y+TALL,r,x1,y+TALL,r);for(const [x,v] of [[x1,0],[x0,0],[x0,1],[x1,1]])seat.push(-x/PITCH,v,row)
    index.push(o,o+1,o+2,o,o+2,o+3)
  }
  const rows=[...LOWER.map((p,i)=>[p,i]),...UPPER.map((p,i)=>[p,i+LOWER.length])].reverse()
  for(const [[r,y],i] of rows){
    const z=r+.45,w=z*HALF-.95
    if(i>=4&&i<=8){add(z,y,i,-w,-2.4);add(z,y,i,2.4,w)}else add(z,y,i,-w,w)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('seat',new T.Float32BufferAttribute(seat,3));g.setIndex(index)
  const u={...world,people:{value:people()},time:{value:0},mood:{value:0},wave:{value:-9},spill:{value:new T.Color(.1,.12,.15)},phones:{value:.05},rainy:{value:0},home,
    burst:{value:new T.Vector4(0,0,0,0)}}                          // where something happened (x, z), how loud it was, seconds ago
  const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,vertexShader:'#define VERTEX\n'+worldGLSL+`
    attribute vec3 seat;varying vec3 id,where,lamps;varying float bay;
    void main(){id=seat;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);where=w.xyz;bay=floor(atan(instanceMatrix[2].x,instanceMatrix[2].z)*7.6394+.5);
      // The floodlights reach the stands across the floor. They are worked out at the ends of each row.
      lamps=vec3(0.);vec3 d,front=normalize(vec3(-where.x,.25*length(where.xz),-where.z));
      for(int i=0;i<floodCount;i++)lamps+=floodLight(i,where,d)*max(0.,dot(front,d)*.8+.2);
      gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:worldGLSL+`
    varying vec3 id,where,lamps;varying float bay;
    uniform sampler2D people;uniform float time,mood,wave,phones,rainy,home;uniform vec3 spill;uniform vec4 burst;
    vec4 dice(float n){return fract(sin(vec4(n,n+17.3,n+41.7,n+93.1))*vec4(43758.5,22578.1,19642.3,31415.9));}
    void main(){
      float row=id.z,col=floor(id.x+.5*mod(row,2.)),x=fract(id.x+.5*mod(row,2.))-.5;
      float n=col*1.37+row*57.31+bay*311.7;
      vec4 d=dice(n),e=dice(n+7.7);
      if(d.x>.94)discard;
      float bearing=atan(where.x,where.z),r=length(where.xz);
      // How much this one is carried away: the mood of the place, a roar that runs outwards from what happened, and the wave.
      float dist=length(where.xz-burst.xy),since=burst.w-dist*.006-d.y*.35;
      float roar=burst.z*smoothstep(0.,.18,since)*exp(-max(since,0.)*(.35+.5*d.z));
      float run=bearing-wave;run=(fract(run*.1591549+.5)-.5)*6.2831853;
      float surf=exp(-run*run*26.)*step(-8.,wave);
      float hot=mood*.75+d.y*.5-.25+roar*1.25+surf*1.5;
      float pose=hot<.32?0.:hot<.52?1.:hot<.86?2.:3.;
      // A jump: crouch, push off, fly, land. Time in the air follows from its height.
      float rate=1.35+.5*d.w,t=fract(time*rate+e.x+roar*.0),fly=clamp((t-.42)/.5,0.,1.),hop=pose>2.5?4.*fly*(1.-fly)*(.12+.2*e.y)*smoothstep(.8,1.2,hot):0.;
      float crouch=pose>2.5?(smoothstep(.1,.32,t)-smoothstep(.34,.44,t))*.09+smoothstep(.93,1.,t)*.05:0.;
      float clap=pose>1.5&&pose<2.5?.5+.5*sin(time*(13.+5.*d.w)+e.x*6.28):0.;
      float v=id.y*${TALL.toFixed(2)};
      v=(v-hop)/(1.-crouch);
      float sway=sin(time*(1.1+d.w)+e.y*6.28)*(pose<.5?.012:.03)+(pose>2.5?sin(time*(2.6+2.*d.w)+e.z*6.28)*.08*smoothstep(1.2,2.,v):0.);
      vec2 q=vec2(x*${PITCH}*(e.w<.5?-1.:1.)-sway*v*.6,v);
      // Hands clap by squeezing the picture around the chest.
      if(clap>0.)q.x*=1.+.35*clap*smoothstep(1.15,1.3,v)*(1.-smoothstep(1.42,1.5,v));
      vec2 cell=vec2(clamp(q.x/${PITCH}+.5,.02,.98),clamp(q.y/${TALL.toFixed(2)},0.,.998));
      float who=floor(d.z*15.99);
      vec2 uvw=vec2((who+cell.x)/${WHO}.,1.-(pose+1.-cell.y)/${POSES}.);
      vec2 dx=vec2(dFdx(id.x),dFdy(id.x))/${WHO}.,dy=vec2(dFdx(id.y),dFdy(id.y))/${POSES}.;
      vec4 s=textureGrad(people,uvw,vec2(dx.x,dy.x),vec2(dx.y,dy.y));
      s.a*=step(0.,q.y);
      if(s.a<.08)discard;
      s.rgb/=max(s.a,.001);
      // Clothes are dull, and the ends of the arena wear the colour of their side.
      vec3 coat=d.w<.3?vec3(.035,.045,.06):d.w<.5?vec3(.09,.085,.08):d.w<.64?vec3(.16,.15,.135):d.w<.76?vec3(.05,.075,.1):d.w<.86?vec3(.17,.06,.035):d.w<.94?vec3(.1,.11,.06):vec3(.3,.29,.27);
      float fan=smoothstep(.62,.86,abs(where.x)/r)*step(e.z,.62);
      coat=mix(coat,where.x*home>0.?vec3(.035,.24,.24):vec3(.42,.1,.025),fan);
      coat=mix(coat,e.y<.5?vec3(.05,.09,.15):vec3(.28,.24,.08),rainy*step(.45,e.x)*(1.-fan*.6));
      vec3 skin=mix(vec3(.36,.22,.15),vec3(.09,.05,.035),e.w*e.w),c=mix(vec3(.05)*s.r*2.,coat*s.r*1.7,clamp(s.g,0.,1.));c=mix(c,skin*s.r*1.4,clamp(s.b,0.,1.));
      // Light: the sky in front, the sun where the roof lets it in, the floodlights that miss the floor.
      vec3 inward=normalize(vec3(-where.x,.35*r,-where.z)),up=vec3(0.,1.,0.);
      float reach=(62.5-where.y)/max(keyDir.y,.02);vec2 hit=where.xz+keyDir.xz*reach;float hr=length(hit);
      float open=1.-smoothstep(148.,152.,hr)*(1.-smoothstep(190.,194.,hr))*step(0.,reach);
      float sun=max(0.,dot(inward,keyDir)*.6+.4*max(0.,keyDir.y+.3))*open;
      float deep=mix(.3,1.,smoothstep(.1,1.1,v))*(row<17.?1.:mix(1.,.62,(row-17.)/19.));
      vec3 light=(skyColor*.55+groundColor*.3+spill)*deep+lamps*mix(.6,1.,s.r)*mix(.45,1.,deep)+keyColor*sun*mix(.6,1.,s.r);
      vec3 col3=c*light*.62;
      // Phones held up, and the flash of a camera now and then.
      vec2 hand=q-vec2(.1,pose<.5?1.0:pose>2.5?1.9:1.42);
      float phone=step(e.x,phones)*(1.-smoothstep(.02,.05,length(hand*vec2(1.,.7))));
      float tick=floor(time*9.+e.z*9.);float snap=step(.9992-.0009*clamp(hot,0.,1.),dice(n+tick*1.7).x)*(1.-smoothstep(.03,.12,length(hand)));
      col3+=phone*vec3(.8,1.1,1.5)*1.6+snap*vec3(22.);
      gl_FragColor=vec4(col3,smoothstep(.08,.5,s.a));
    }`})
  const o=new T.Object3D()
  for(let i=0;i<bays.length;i+=4){
    const list=bays.slice(i,i+4),mesh=new T.InstancedMesh(g,m,list.length)
    list.forEach((b,k)=>{o.rotation.set(0,b*SLOT,0);o.updateMatrix();mesh.setMatrixAt(k,o.matrix)})
    mesh.renderOrder=1;mesh.computeBoundingSphere();put(decal(mesh))
  }
  let tide=0,next=20
  return {
    uniforms:u,
    // Something worth a shout at (x,z), 0 to 1.
    cheer(x,z,loud){const {value:b}=u.burst;if(loud>=b.z*Math.exp(-b.w*.5))b.set(x,z,loud,0)},
    update(dt,mood){
      u.time.value=(u.time.value+dt)%3600;u.burst.value.w+=dt
      u.mood.value+=(mood-u.mood.value)*Math.min(1,dt*1.4)
      // Now and then, when little happens, a wave runs once around the stands.
      if((next-=dt)<0&&!tide&&mood<.45){tide=1;u.wave.value=Math.PI*1.45}
      if(tide){u.wave.value-=dt*.55;if(u.wave.value<-Math.PI*1.2){tide=0;next=35;u.wave.value=-9}}
    }
  }
}
