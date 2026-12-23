// Forty thousand people. Each row of a bay is one flat strip, and the shader decides for every seat who sits
// there, what they wear and what they do: sit, stand, clap, throw up their arms and jump with the noise.
import * as T from 'three'
import {LOWER, UPPER, LOUNGES, SLOT, HALF} from './stadium.js'
import {world, worldGLSL} from '../../render/world.js'
import {decal} from '../../render/layers.js'
import {photograph, WHO, POSES, WIDE as PITCH, TALL} from './people.js'

// They are drawn with the solids, so the haze and the light beams in front of them are those of the steps.
export function crowd({bays,put,home,alarm}){
  const position=[],seat=[],index=[]
  // From the highest row to the lowest, so that whoever sits in front is drawn last.
  const add=(r,y,row,x0,x1)=>{
    const o=position.length/3
    position.push(x1,y,r,x0,y,r,x0,y+TALL,r,x1,y+TALL,r);for(const [x,v] of [[x1,0],[x0,0],[x0,1],[x1,1]])seat.push(-x/PITCH,v,row)
    index.push(o,o+1,o+2,o,o+2,o+3)
  }
  // The guests stand right at the front of the lounges, and dark panes hide some of them. A few people stand in
  // the corridor that leads to the seats.
  const TIERS=LOWER.length+UPPER.length
  const hall=[LOWER[9][0]+1.6,LOWER[5][1]-.82]
  const rows=[...LOWER.map((p,i)=>[p,i]),[hall,TIERS+2],...LOUNGES.map(([y,,r],i)=>[[r+.3,y+.02],TIERS+i]),...UPPER.map((p,i)=>[p,i+LOWER.length])].reverse()
  for(const [[r,y],i] of rows){
    const z=r+.45,w=z*HALF-.95
    if(i===TIERS+2)add(z,y,i,-1.2,1.2)
    else if(i>=4&&i<=8){add(z,y,i,-w,-2.4);add(z,y,i,2.4,w)}else add(z,y,i,-w,w)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('seat',new T.Float32BufferAttribute(seat,3));g.setIndex(index)
  const film=photograph(),u={...world,people:{value:film.tone},facing:{value:film.side},time:{value:0},mood:{value:0},wave:{value:-9},spill:{value:new T.Color(.1,.12,.15)},phones:{value:.05},rainy:{value:0},home,alarm,
    burst:{value:new T.Vector4(0,0,0,0)}}                          // where something happened (x, z), how loud it was, seconds ago
  const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,vertexShader:'#define VERTEX\n'+worldGLSL+`
    attribute vec3 seat;varying vec3 id,where,lamps,toward;varying float bay;
    void main(){id=seat;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);where=w.xyz;bay=floor(atan(instanceMatrix[2].x,instanceMatrix[2].z)*7.6394+.5);
      // The floodlights reach the stands across the floor. They are worked out at the ends of each row.
      lamps=toward=vec3(0.);vec3 d;
      for(int i=0;i<floodCount;i++){vec3 l=floodLight(i,where,d);lamps+=l;toward+=d*(l.r+l.g+l.b);}
      toward/=max(1e-6,lamps.r+lamps.g+lamps.b);
      gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:worldGLSL+`
    varying vec3 id,where,lamps,toward;varying float bay;
    uniform sampler2D people,facing;uniform float time,mood,wave,phones,rainy,home,alarm;uniform vec3 spill;uniform vec4 burst;
    vec4 dice(float n){return fract(sin(vec4(n,n+17.3,n+41.7,n+93.1))*vec4(43758.5,22578.1,19642.3,31415.9));}
    void main(){
      // What says who sits here has to be exact, and values that come from the corners are not quite.
      float row=floor(id.z+.5),block=floor(bay+.5),col=floor(id.x+.5*mod(row,2.)),x=fract(id.x+.5*mod(row,2.))-.5;
      float n=col*1.37+row*57.31+block*311.7;
      vec4 d=dice(n),e=dice(n+7.7);
      bool guest=row>${TIERS-.5};
      if(d.x>(guest?.36:.94))discard;
      float bearing=atan(where.x,where.z),r=length(where.xz);
      // How much this one is carried away: the mood of the place, a roar that runs outwards from what happened, and the wave.
      float dist=length(where.xz-burst.xy),since=burst.w-dist*.006-d.y*.35;
      float roar=burst.z*smoothstep(0.,.18,since)*exp(-max(since,0.)*(.35+.5*d.z));
      float run=bearing-wave;run=(fract(run*.1591549+.5)-.5)*6.2831853;
      float surf=exp(-run*run*26.)*step(-8.,wave);
      float hot=mood*.75+d.y*.5-.25+roar*1.25+surf*1.5;
      float pose=hot<.32&&!guest?0.:hot<.52?1.:hot<.86?2.:3.;
      // A jump: crouch, push off, fly, land. Time in the air follows from its height.
      float rate=1.35+.5*d.w,t=fract(time*rate+e.x+roar*.0),fly=clamp((t-.42)/.5,0.,1.),hop=pose>2.5?4.*fly*(1.-fly)*(.12+.2*e.y)*smoothstep(.8,1.2,hot):0.;
      float crouch=pose>2.5?(smoothstep(.1,.32,t)-smoothstep(.34,.44,t))*.09+smoothstep(.93,1.,t)*.05:0.;
      float clap=pose>1.5&&pose<2.5?.5+.5*sin(time*(13.+5.*d.w)+e.x*6.28):0.;
      float v=id.y*${TALL.toFixed(2)};
      v=(v-hop)/(1.-crouch);
      float sway=sin(time*(1.1+d.w)+e.y*6.28)*(pose<.5?.012:.03)+(pose>2.5?sin(time*(2.6+2.*d.w)+e.z*6.28)*.08*smoothstep(1.2,2.,v):0.);
      vec2 q=vec2(x*${PITCH}*(e.w<.5?-1.:1.)-sway*v*.6,v);
      // Hands clap in front of the chest: only the middle of the picture is pulled apart.
      q.x/=1.+1.3*clap*(1.-smoothstep(.06,.17,abs(q.x)))*smoothstep(1.16,1.28,v)*(1.-smoothstep(1.4,1.48,v));
      vec2 cell=vec2(clamp(q.x/${PITCH}+.5,.02,.98),clamp(q.y/${TALL.toFixed(2)},0.,.998));
      float who=floor(d.z*${WHO-.01});
      vec2 uvw=vec2((who+cell.x)/${WHO}.,1.-(pose+1.-cell.y)/${POSES}.);
      vec2 dx=vec2(dFdx(id.x),dFdy(id.x))/${WHO}.,dy=vec2(dFdx(id.y),dFdy(id.y))/${POSES}.;
      vec4 s=textureGrad(people,uvw,vec2(dx.x,dy.x),vec2(dx.y,dy.y));
      s.a*=step(0.,q.y);
      if(s.a<.08)discard;
      s.rgb/=s.a;s.r*=1.67;
      vec3 bump=textureGrad(facing,uvw,vec2(dx.x,dy.x),vec2(dx.y,dy.y)).xyz/s.a*2.-1.;
      if(e.w>=.5)bump.x=-bump.x;
      vec3 out_=vec3(where.x,0.,where.z)/r,N=normalize(vec3(-out_.z,0.,out_.x)*bump.x+vec3(0.,bump.y,0.)-out_*bump.z);
      // Most people come in dark and dull clothes. A few stand out, and the ends of the arena wear the colour of their side.
      float w=d.w;
      vec3 coat=w<.3?vec3(.014,.016,.021):w<.48?vec3(.045,.046,.05):w<.6?vec3(.035,.055,.095):w<.71?vec3(.1,.085,.06):w<.79?vec3(.16,.16,.155):w<.86?vec3(.1,.024,.022):w<.93?vec3(.055,.062,.038):w<.965?vec3(.38,.37,.35):w<.985?vec3(.2,.125,.04):vec3(.25,.03,.027);
      float fan=smoothstep(.62,.86,abs(where.x)/r)*step(e.z,.42);
      coat=mix(coat,(where.x*home>0.?vec3(.02,.15,.16):vec3(.32,.075,.018))*(.45+.9*e.y),fan);
      coat=mix(coat,e.y<.6?vec3(.036,.045,.062):e.y<.88?vec3(.07,.075,.075):vec3(.24,.19,.055),guest?0.:rainy*step(.45,e.x)*(1.-fan*.6));
      vec3 skin=mix(vec3(.4,.23,.155),vec3(.085,.043,.028),e.w<.5?e.w*.7:e.w),dull=v>(pose<.5?1.06:1.46)?vec3(.075,.05,.036):e.x<.5?vec3(.03,.042,.07):vec3(.05,.046,.042);
      vec3 c=mix(mix(dull,coat,clamp(s.g,0.,1.)),skin,clamp(s.b,0.,1.))*s.r;
      // Light: the sky over the arena, the sun where the roof lets it in, the floodlights that miss the floor.
      float reach=(62.5-where.y)/max(keyDir.y,.02);vec2 hit=where.xz+keyDir.xz*reach;float hr=length(hit);
      float open=1.-smoothstep(148.,152.,hr)*(1.-smoothstep(190.,194.,hr))*step(0.,reach);
      float sun=max(0.,dot(N,keyDir))*open;
      float deep=mix(.3,1.,smoothstep(.1,1.1,v))*(row<17.?1.:mix(1.,.62,(row-17.)/19.));
      vec3 light=(mix(groundColor*.6,skyColor,N.y*.4+.5)*(.6+.4*dot(N,-out_))+spill)*deep+(lamps*max(0.,dot(N,toward)+.12*(1.-length(toward)))+keyColor*sun)*mix(.35,1.,deep);
      if(guest)light=mix(vec3(.62,.38,.2),vec3(.71,.023,.02),alarm)*(.3+.7*max(0.,N.y));
      vec3 col3=c*light;
      // Phones held up, and the flash of a camera now and then.
      vec2 hand=q-vec2(.1,pose<.5?1.0:pose>2.5?1.9:1.42);
      float rim=max(abs(hand.x)*1.9,abs(hand.y)),soft=max(.006,fwidth(id.y)*1.2),phone=step(e.x,phones)*(1.-smoothstep(.06-soft,.06+soft,rim));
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
    uniforms:u,develop:film.develop,dispose:film.dispose,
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
