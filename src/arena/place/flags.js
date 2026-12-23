// Cloth in the wind: pennants on the masts of the roof, and big flags that people in the stands wave.
import * as T from 'three'
import {MAST, LOWER, UPPER, SLOT, HALF} from './stadium.js'
import {lcg} from '../materials.js'
import {decal} from '../../render/layers.js'

export function flags({bays,put,home}){
  const rand=lcg(404),COLS=10,ROWS=4,position=[],uv=[],index=[]
  for(let j=0;j<=ROWS;j++)for(let i=0;i<=COLS;i++){position.push(i/COLS,j/ROWS,0);uv.push(i/COLS,j/ROWS)}
  for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){const a=j*(COLS+1)+i;index.push(a,a+1,a+COLS+2,a,a+COLS+2,a+COLS+1)}
  // The pole of a waved flag: two thin crossed strips, with u below zero.
  for(const s of [[1,0],[0,1]]){const o=position.length/3;for(const [u,v] of [[-1,0],[1,0],[1,1],[-1,1]]){position.push(s[0]*u,v,s[1]*u);uv.push(-1,v)}index.push(o,o+1,o+2,o,o+2,o+3)}
  const g=new T.InstancedBufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('normal',new T.Float32BufferAttribute(position.map((_,i)=>i%3===2?1:0),3));g.setIndex(index)
  const at=[],look=[],tint=[],TEAL=[.03,.3,.3],RUST=[.5,.12,.025],BONE=[.5,.48,.42],DARK=[.03,.035,.045]
  for(const b of bays){
    const a=(b-.5)*SLOT,r=MAST[0]-1.5;at.push(Math.sin(a)*r,MAST[1]+.1,Math.cos(a)*r);look.push(5.2,2,rand()*9,0);tint.push(...[TEAL,BONE,RUST,DARK][b%4])
  }
  for(let i=0;i<46;i++){
    const upper=i%3===0,row=(upper?UPPER:LOWER)[1+Math.floor(rand()*14)],b=bays[Math.floor(rand()*bays.length)],r=row[0]+.5,x=(rand()-.5)*1.5*r*HALF,a=b*SLOT,px=x*Math.cos(a)+r*Math.sin(a),pz=r*Math.cos(a)-x*Math.sin(a)
    at.push(px,row[1]+1.1,pz);look.push(2.6+rand(),1.7+rand()*.4,rand()*9,1);tint.push(...(Math.abs(px)>70?px>0?TEAL:RUST:rand()<.5?BONE:px>0?TEAL:RUST))
  }
  g.setAttribute('at',new T.InstancedBufferAttribute(new Float32Array(at),3));g.setAttribute('look',new T.InstancedBufferAttribute(new Float32Array(look),4));g.setAttribute('tint',new T.InstancedBufferAttribute(new Float32Array(tint),3))
  g.instanceCount=at.length/3
  const u={time:{value:0},wind:{value:new T.Vector2(4,3)},keen:{value:.5},home},m=new T.MeshStandardMaterial({roughness:.8,metalness:0,side:T.DoubleSide})
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,u)
    s.vertexShader='attribute vec3 at,tint;attribute vec4 look;uniform float time,keen,home;uniform vec2 wind;varying vec3 dye;\n'+s.vertexShader.replace('#include <beginnormal_vertex>',`
      float speed=length(wind),bold=look.w*keen,along=max(uv.x,0.),t=time+look.z;
      vec2 dir=speed>.1?wind/speed:vec2(1.,0.);
      vec3 lean=vec3(0.,1.,0.),fly;
      if(look.w>.5){
        // A person swings the pole from side to side with the whole body. The cloth is dragged behind.
        float beat=t*3.3,swing=sin(beat)*.75*(.25+.75*bold);
        vec3 side=normalize(vec3(-at.z,0.,at.x)),in1=-normalize(vec3(at.x,0.,at.z));
        lean=normalize(vec3(0.,1.,0.)+side*swing+in1*.35);
        fly=normalize(-side*cos(beat)*(.2+bold)+vec3(dir.x,0.,dir.y)*speed*.05+vec3(0.,-.55,0.));
      }else fly=normalize(vec3(dir.x,-2.2/(speed+.5),dir.y));
      vec3 wide=normalize(cross(lean,fly));
      float w=5.+speed*.22,ph=along*7.5-t*w*1.4+uv.y*1.1,amp=along*(.05+.11*exp(-speed*.05))*look.x;
      vec3 bent=normalize(wide-fly*cos(ph)*7.5*amp/look.x);
      vec3 objectNormal=bent;`).replace('#include <begin_vertex>',`
      vec3 transformed;dye=tint;
      // Whoever waves a colour waves that of the mech at this end.
      if(home<0.&&look.w>.5&&abs(tint.r-tint.b)>.2)dye=tint.r>tint.b?vec3(.03,.3,.3):vec3(.5,.12,.025);
      if(uv.x<0.){float r=.035;transformed=at+lean*(position.y*(look.y+2.2)-.0)+vec3(position.x,0.,position.z)*r*look.w;dye=vec3(.2);}
      else transformed=at+lean*(look.w*2.2+position.y*look.y)+fly*along*look.x*(1.-.06*speed*.05)+wide*(sin(ph)*amp+sin(ph*.43+2.)*amp*.8);`)
    s.fragmentShader='varying vec3 dye;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb=dye;')
  }
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.userData.quick=true;put(decal(mesh))
  return {update(dt,wind,keen){u.time.value=(u.time.value+dt)%3600;u.wind.value.set(wind[0],wind[1]);u.keen.value+=(Math.min(1,keen)-u.keen.value)*Math.min(1,dt)}}
}
