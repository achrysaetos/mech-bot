// The light and the weather of the three rounds, and everything that falls from the sky: a low sun through dust,
// a storm with lightning, and a night that burns.
import * as T from 'three'
import {world, worldGLSL} from '../../render/world.js'
import {lcg} from '../materials.js'
import {D} from './kit.js'
import {HEAD, MASTS, AIM} from './cranes.js'

const toward=(bearing,high)=>[Math.sin(bearing*D)*Math.cos(high*D),Math.sin(high*D),Math.cos(bearing*D)*Math.cos(high*D)]
// key: the light that casts shadows. `floods` is how bright each mast burns that lights the floor.
export const MOODS=[
  // From the raised camera the floor fills the picture, so all colour comes from the warm sun against a blue sky.
  {name:'dusk',key:{dir:toward(184,16.6),color:[1,.72,.46],power:6.6,size:.0095},
    sky:{zenith:[.042,.11,.27],horizon:[.25,.28,.33],ground:[.05,.05,.055],power:1,clouds:.62},
    haze:{color:[.05,.063,.085],density:.0017,floor:26,sun:.13,high:.00018},exposure:.95,adapt:.3,floods:0,tone:[1,.93,.82],
    weather:{wet:.42,rain:0,wind:[2.5,4.5],gust:.35,heat:0},spill:[.02,.02,.02],phones:.03,
    kick:{color:[.62,.78,1],power:.5},grade:{contrast:1.26,saturation:1.26,warm:[1.04,1,.94],cool:[.86,.98,1.16]}},
  {name:'storm',key:{dir:toward(203,52),color:[.7,.86,1],power:.55,size:.09},
    sky:{zenith:[.035,.05,.066],horizon:[.1,.135,.16],ground:[.012,.016,.019],power:1,clouds:.97},
    haze:{color:[.03,.042,.052],density:.0042,floor:46,sun:.2,high:.0006},exposure:1.05,adapt:.22,floods:7600,search:2300,tone:[.82,.93,1],
    weather:{wet:1,rain:1,wind:[7,11],gust:.6,heat:0},spill:[.01,.013,.016],phones:.08,
    kick:{color:[.6,.82,1],power:1.3},grade:{contrast:1.22,saturation:1.3,warm:[1,1.01,1],cool:[.84,1,1.15]}},
  {name:'night',key:{dir:toward(32,30),color:[.75,.87,1],power:.5,size:.02},
    sky:{zenith:[.004,.0065,.012],horizon:[.03,.024,.024],ground:[.009,.008,.008],power:1,clouds:.6},
    haze:{color:[.007,.0068,.008],density:.004,floor:38,sun:.1,high:.0004},exposure:1.25,adapt:.18,floods:11000,search:2800,tone:[.84,.93,1],
    weather:{wet:.7,rain:0,wind:[1.5,3],gust:.3,heat:1},spill:[.006,.008,.011],phones:.16,
    kick:{color:[.62,.8,1],power:1.1},grade:{contrast:1.22,saturation:1.24,warm:[1.04,1,.94],cool:[.84,.97,1.2]}}
]
const mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*(3-2*t),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
// Every light costs time on every surface in view, so four of the six masts carry the light of all. The heads of the others only glow.
const CARRY=[0,2,3,5]
export function sky({root,far,software}){
  const masts=CARRY.map((n,i)=>[MASTS[n],i]).map(([a,i])=>({at:[Math.sin(a)*(HEAD.r-1),HEAD.y,Math.cos(a)*(HEAD.r-1)],to:[Math.sin(a)*-AIM*.4,0,Math.cos(a)*-AIM*.4],color:[1,1,1],power:0,angle:.36,shaft:true,own:.86+.28*((i*.37)%1)}))
  const light={key:{dir:[0,1,0],color:[1,1,1],power:1,size:.01},sky:{zenith:[0,0,0],horizon:[0,0,0],ground:[0,0,0],power:1,clouds:.5},haze:{color:[0,0,0],density:0,floor:30,sun:.3,high:0},floods:[],lamps:[],exposure:1,adapt:.3,room:150,
    kick:{color:[1,1,1],power:0},grade:{contrast:1,saturation:1,warm:[1,1,1],cool:[1,1,1]}}
  const weather={wet:0,rain:0,wind:[0,0],flash:0,heat:0},mood={spill:[0,0,0],phones:0,floods:0}
  let from=MOODS[0],to=MOODS[0],t=1,span=1,clock=0,strike=4,bolt=null
  const rand=lcg(8086)
  const lerp=(out,a,b,k)=>{for(const i in a)if(typeof a[i]==='number'&&typeof out[i]==='number')out[i]=mix(a[i],b[i],k)}
  function blend(){
    const k=ease(t),{key}=light
    // The sun goes down before the next light comes up, so no shadow ever slides across the floor.
    const first=k<.5,m=first?from:to,p=from===to?1:Math.abs(1-2*k)
    lerp(key.dir,m.key.dir,m.key.dir,0);lerp(key.color,m.key.color,m.key.color,0);key.power=m.key.power*p;key.size=m.key.size
    if(from===MOODS[0]&&first&&from!==to){const s=toward(184,16.6*mix(1,.35,k*2));key.dir.splice(0,3,...s)}
    lerp(light.sky.zenith,from.sky.zenith,to.sky.zenith,k);lerp(light.sky.horizon,from.sky.horizon,to.sky.horizon,k);lerp(light.sky.ground,from.sky.ground,to.sky.ground,k);light.sky.clouds=mix(from.sky.clouds,to.sky.clouds,k)
    lerp(light.haze.color,from.haze.color,to.haze.color,k);lerp(light.haze,from.haze,to.haze,k)
    lerp(light.kick.color,from.kick.color,to.kick.color,k);lerp(light.kick,from.kick,to.kick,k)
    lerp(light.grade,from.grade,to.grade,k);lerp(light.grade.warm,from.grade.warm,to.grade.warm,k);lerp(light.grade.cool,from.grade.cool,to.grade.cool,k)
    light.exposure=mix(from.exposure,to.exposure,k);light.adapt=mix(from.adapt,to.adapt,k);lerp(mood.spill,from.spill,to.spill,k);mood.phones=mix(from.phones,to.phones,k)
    // The mechs switch theirs on once the masts burn.
    light.search=(from.search??0)*(from===to?1:clamp(1-t*4))+(from===to?0:(to.search??0)*(t>.8?1:0))
    // Lamps of this size do not fade. They strike one after the other and flicker until they are hot.
    mood.floods=0
    // A lamp that is off costs nothing: only the lit ones are in the list.
    light.floods.length=0
    masts.forEach((f,i)=>{
      const a=clamp((t*1.25-.35-i*.07)/.14),lit=from===to?1:a,spark=a>0&&a<1?.35+.65*Math.abs(Math.sin(clock*31+i*7)*Math.sin(clock*13+i)):1
      f.power=mix(from.floods,to.floods,lit)*spark*f.own;lerp(f.color,from.tone,to.tone,k);mood.floods+=f.power/masts.length;if(f.power>0)light.floods.push(f)
    })
    const w=from.weather,x=to.weather,wetting=x.wet>w.wet?clamp(t*1.4-.3):clamp(t*.8)
    weather.wet=mix(w.wet,x.wet,wetting);weather.rain=mix(w.rain,x.rain,x.rain>w.rain?clamp(t*2-.5):clamp(t*2.4));weather.heat=mix(w.heat,x.heat,clamp(t*1.6-.6))
    const gust=1+mix(w.gust,x.gust,k)*(Math.sin(clock*.61)*.5+Math.sin(clock*1.37+2)*.32+Math.sin(clock*2.9+1)*.18)
    weather.wind[0]=mix(w.wind[0],x.wind[0],k)*gust;weather.wind[1]=mix(w.wind[1],x.wind[1],k)*gust
  }
  // ---- rain: streaks in a box that travels with the eye. The near ones are thin and sharp, the far ones are sheets ----
  const drops=falling(software);root.add(drops.mesh)
  // ---- lightning over the sea ----
  const spark=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:new T.Color(30,36,48),side:T.DoubleSide,forceSinglePass:true,depthWrite:false,transparent:true,blending:T.AdditiveBlending}));spark.frustumCulled=false;spark.visible=false
  const room=new Float32Array(3*6*220);spark.geometry.setAttribute('position',new T.BufferAttribute(room,3));spark.userData.quick=true;far.add(spark)
  function fork(){
    let n=0
    const a=(150+rand()*66)*D,r=1500+rand()*1300,cx=Math.sin(a)*r,cz=Math.cos(a)*r,side=[Math.cos(a),-Math.sin(a)]
    const run=(x,y,wide,end,lean)=>{
      while(y>end&&n<room.length-18){
        const l=26+rand()*44,nx=x+(rand()-.5)*l*1.5+lean*l,ny=y-l*(.55+rand()*.5),w=wide*(.6+.4*y/800)
        const P=(u,v,s)=>{room[n++]=cx+side[0]*(u+s*w);room[n++]=v;room[n++]=cz+side[1]*(u+s*w)}
        P(x,y,-1);P(x,y,1);P(nx,ny,1);P(x,y,-1);P(nx,ny,1);P(nx,ny,-1)
        if(wide>1.5&&rand()<.22)run(nx,ny,wide*.4,ny-120-rand()*220,(rand()-.5)*2.2)
        x=nx;y=ny
      }
    }
    run((rand()-.5)*200,760+rand()*160,3.2,0,(rand()-.5)*.3);room.fill(0,n);spark.geometry.attributes.position.needsUpdate=true
  }
  return {
    light,weather,mood,
    get now(){return t<1?null:to.name},
    // Change to the weather of round 1, 2 or 3 over some seconds.
    go(round,seconds=0){
      const next=MOODS[clamp(round,1,3)-1]
      if(next===to&&t>0&&seconds)return
      if(seconds&&t<1&&t>.02){from={...to};t=1}
      from=seconds?to:next;to=next;t=seconds?0:1;span=seconds||1;blend()
    },
    update(dt,world1){
      clock+=dt;if(t<1)t=Math.min(1,t+dt/span)
      blend()
      // A stroke is a few flashes in a third of a second, and the clouds keep glowing for a moment.
      const storm=weather.rain
      if(storm>.5&&(strike-=dt)<0){strike=5+rand()*11;bolt={age:0,beats:[0,.07+rand()*.05,.17+rand()*.08,.3+rand()*.1].slice(0,2+rand()*3|0),near:.45+rand()*.55};fork()}
      let flash=0
      if(bolt){
        bolt.age+=dt;for(const b of bolt.beats)if(bolt.age>=b)flash=Math.max(flash,Math.exp(-(bolt.age-b)*15))
        flash=(flash+.25*Math.exp(-bolt.age*3))*bolt.near;if(bolt.age>1.4)bolt=null
      }
      weather.flash=Math.min(1,flash);spark.visible=flash>.12;spark.material.opacity=Math.min(1,flash*1.3)
      drops.update(world1,weather)
    }
  }
}
function falling(software){
  const count=software?5000:12000,rand=lcg(33),seat=new Float32Array(count*4)
  for(let i=0;i<count;i++){seat[i*4]=rand();seat[i*4+1]=rand();seat[i*4+2]=rand();seat[i*4+3]=i%3<2?rand()*.999:1+rand()*.999}
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3])
  g.setAttribute('seat',new T.InstancedBufferAttribute(seat,4));g.instanceCount=0
  const u={...world,drift:{value:new T.Vector3()},wind:{value:new T.Vector2()}}
  const m=new T.ShaderMaterial({name:'rain',uniforms:u,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,defines:{},
    vertexShader:'#define VERTEX\n'+worldGLSL+`
    attribute vec4 seat;uniform vec3 drift;uniform vec2 wind;varying vec4 c;varying float across;varying vec3 where;
    void main(){
      bool sheet=seat.w>=1.;float own=fract(seat.w);
      vec3 box=sheet?vec3(120.,46.,120.):vec3(30.,20.,30.);
      // Big drops fall faster and give less to the wind.
      vec3 v=vec3(wind.x*(.75-.25*own),-(8.+3.*own),wind.y*(.75-.25*own));
      vec3 p=mod(seat.xyz*box+drift*vec3(.75-.25*own,-(8.+3.*own),.75-.25*own)-eyeAt,box)-box*.5+eyeAt;
      if(!sheet)p.y+=2.;else p.y+=10.;
      float tall=sheet?2.6+1.6*own:.5+.35*own;
      vec3 a=p,b=p-v/length(v)*tall,mid=(a+b)*.5,look=mid-eyeAt;float far=length(look);
      vec3 side=normalize(cross(b-a,look));
      // Never thinner than two pixels, with a soft edge, so that a slanted streak has no steps.
      float px=2.*lens.y*far*pixel.y,w=max(sheet?.014:.0042,px),thin=(sheet?.014:.0042)/w;
      vec3 at=mix(a,b,position.y)+side*position.x*w;
      vec4 e=viewMatrix*vec4(at,1.);gl_Position=projectionMatrix*e;
      // A drop shows the sky behind it, and lights up against the lamps.
      vec3 l=skyColor*3.4+.03+keyColor*(.25+2.*pow(max(dot(look/far,keyDir),0.),6.)),d;
      for(int i=0;i<floodCount;i++)l+=floodLight(i,mid,d)*(.35+3.*pow(max(dot(look/far,d),0.),5.));
      for(int i=0;i<poolCount;i++)l+=poolLight(i,mid,d)*.5;
      l*=.4;
      float a1=(sheet?.28:.33)*pow(thin,.75)*smoothstep(2.,5.,far)*(sheet?smoothstep(14.,26.,far)*(1.-smoothstep(48.,60.,far)):1.-smoothstep(11.,15.,far))*step(0.,p.y);
      c=vec4(l*1.25,a1*clearness(mid));across=position.x;where=e.xyz;
    }`,fragmentShader:'varying vec4 c;varying float across;varying vec3 where;\n'+worldGLSL+`
    void main(){float a=c.a*(1.-abs(across))*soften(-where.z,.4);gl_FragColor=vec4(c.rgb*a,a);}`})
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=40
  return {mesh,update(dt,{rain,wind}){
    const {value:d}=u.drift;d.x=(d.x+wind[0]*dt)%72000;d.y=(d.y+dt)%7200;d.z=(d.z+wind[1]*dt)%72000
    u.wind.value.set(wind[0],wind[1]);g.instanceCount=Math.round(count*Math.min(1,rain));mesh.visible=rain>.01
  }}
}
