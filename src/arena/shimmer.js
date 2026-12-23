// Air that bends the light: the shock wave of a blast, and the heat over fire and hot barrels. It draws
// nothing itself. Red and green say how far the picture behind it is moved, in parts of its height.
import {warp} from '../render/layers.js'
import {Rows, Sheet} from './particles.js'

const {random}=Math,SHOCK=0,HEAT=1,WIDTH=10
export class Shimmer{
  constructor(most){
    this.rows=new Rows(most,WIDTH)
    this.sheet=new Sheet(most,['place','state'],{order:0,
      vertex:`
varying vec2 at;varying vec4 now;varying float ahead;varying vec3 seen;
void main(){
  vec4 v=viewMatrix*vec4(place.xyz,1.);
  ahead=-v.z;v.xy+=position.xy*place.w;
  at=position.xy;now=state;where=place.xyz;
  gl_Position=projectionMatrix*v;seen=gl_Position.xyw;
}`,
      fragment:`
varying vec2 at;varying vec4 now;varying float ahead;varying vec3 seen;
void main(){
  float r=length(at),t=now.y;
  if(r>=1.)discard;
  vec2 bend;
  if(now.x<.5){
    // A thin shell of pressed air: it bends inwards on one side and outwards on the other.
    float d=(r-mix(.1,.93,1.-(1.-t)*(1.-t)))/.035;
    bend=at/max(r,.01)*d*exp(-d*d)*(1.-t)*.02;
  }else{
    vec2 p=at*.16+now.w;
    bend=texture2D(clouds,p-vec2(0.,clock*.31)).rg+texture2D(clouds,p*2.3-vec2(.02,.55)*clock).gr-1.;
    bend*=.011*(1.-r*r)*(1.-r*r)*min(1.,t*8.)*(1.-t);
  }
  // Only what stands behind it moves, and from far away it moves less.
  float behind=clamp((solidDepth(seen.xy/seen.z*.5+.5)-ahead)*.5,0.,1.);
  gl_FragColor=vec4(bend*now.z*min(.3,8./ahead)*behind*clearness(where)/lens.y,0.,0.);
}`})
    this.mesh=warp(this.sheet.mesh);this.clear()
  }
  add(kind,x,y,z,size,life,power,rise){
    const i=this.rows.next(),d=this.rows.data
    d[i]=x;d[i+1]=y;d[i+2]=z;d[i+3]=size;d[i+4]=0;d[i+5]=life;d[i+6]=power;d[i+7]=rise;d[i+8]=kind;d[i+9]=random()
  }
  shock(x,y,z,size,life,power=1){this.add(SHOCK,x,y,z,size,life,power,0)}
  heat(x,y,z,size,life,power=1,rise=1){this.add(HEAT,x,y,z,size,life,power,rise)}
  step(dt){
    const {rows}=this,d=rows.data
    for(let k=rows.count-1;k>=0;k--){
      const i=k*WIDTH
      if((d[i+4]+=dt)>=d[i+5])rows.drop(k)
      else d[i+1]+=d[i+7]*dt
    }
  }
  // The most that a wave moves the picture from so far away, as an angle.
  pull(d,i,far){return (d[i+8]===SHOCK?.0086:.0055)*d[i+6]*Math.min(.3,8/far)}
  // One wave under the floor, so that the first picture of a fight compiles the shader and not the first shot.
  clear(){this.rows.count=0;this.heat(0,-9,0,.1,.1,0)}
  draw(){
    const {rows,sheet}=this,d=rows.data
    sheet.begin()
    for(let k=0;k<rows.count;k++){const i=k*WIDTH;sheet.put(d[i],d[i+1],d[i+2],d[i+3],d[i+8],d[i+4]/d[i+5],d[i+6],d[i+9])}
    sheet.end()
    // The renderer skips the whole pass when nothing on its layer is visible.
    this.mesh.visible=rows.count>0
  }
}
