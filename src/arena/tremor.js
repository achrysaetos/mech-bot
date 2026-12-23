// What a blast, a footfall or a falling tower does to the camera. The floor carries it at once and the
// air at the speed of sound, so a far blast is seen before it is felt. Then it knocks the camera, which
// swings back like a heavy thing on a spring, and rattles it.
const {sin,cos,exp,hypot,min,max,PI}=Math
const SOUND=340,MOST=24                     // m/s, waves on their way at once
const SWING=2*PI*2.4,DAMP=.32               // the spring that holds the camera
const PEAK=SWING/.66                        // speed that takes the spring one metre out
const NOD=.028,LEAN=.02                     // radians for each metre it is knocked

const noise=(t,k)=>.6*sin(t*(17.3+k*3.1)+k*9)+.4*sin(t*(31.7+k*2.3)+k*4)
const slow=(t,k)=>.6*sin(t*(.83+k*.21)+k*5)+.4*sin(t*(1.9+k*.33)+k*2)

export class Tremor{
  constructor(){
    this.waves=Array.from({length:MOST},()=>({left:-1,x:0,y:0,z:0,knock:0,rattle:0,rumble:0}))
    this.at=[0,0,0,0,0,0];this.speed=[0,0,0,0,0,0]    // metres along x, y and z, then pitch, yaw and roll
    this.out={x:0,y:0,z:0,pitch:0,yaw:0,roll:0}
    this.reset()
  }
  reset(){
    for(const w of this.waves)w.left=-1
    this.at.fill(0);this.speed.fill(0);this.rattle=this.rumble=this.clock=0
  }
  // `knock` is how far it throws a camera that stands right beside it, in metres. `rattle` and `rumble`
  // go up to 1: the first is over in a moment, the second rolls on. At `reach` metres half of it is left.
  strike(eye,at,{knock=0,rattle=0,rumble=0,reach=30,floor=false}){
    const x=eye.x-at[0],y=eye.y-at[1],z=eye.z-at[2],d=hypot(x,y,z)||1,k=1/(1+(d/reach)**2)
    if(k*max(knock*4,rattle,rumble)<.02)return
    let w=this.waves[0]
    for(const v of this.waves)if(v.left<w.left)w=v
    // The floor comes up from below, the air pushes away from the blast.
    if(floor){w.x=x/d*.25;w.y=1;w.z=z/d*.25}else{w.x=x/d;w.y=y/d*.6+.25;w.z=z/d}
    w.left=floor?0:d/SOUND;w.knock=knock*k;w.rattle=rattle*k;w.rumble=rumble*k
  }
  // A push from the thing that carries the camera, in metres.
  push(x,y,z,nod=0){
    const {speed}=this
    speed[0]+=x*PEAK;speed[1]+=y*PEAK;speed[2]+=z*PEAK;speed[3]+=nod*PEAK
  }
  // `yaw` is where the camera looks, `hand` how much it sways like one that a person holds.
  step(dt,yaw,hand=0){
    const {at,speed,out}=this,rx=-cos(yaw),rz=sin(yaw),fx=sin(yaw),fz=cos(yaw)
    for(const w of this.waves){
      if(w.left<0||(w.left-=dt)>=0)continue
      const side=w.x*rx+w.z*rz,ahead=w.x*fx+w.z*fz
      this.push(w.x*w.knock,w.y*w.knock,w.z*w.knock,(w.y*.6-ahead*.6)*w.knock*NOD)
      speed[4]-=side*w.knock*LEAN*PEAK;speed[5]+=side*w.knock*LEAN*1.4*PEAK
      this.rattle=min(1,hypot(this.rattle,w.rattle));this.rumble=min(1,hypot(this.rumble,w.rumble))
      w.left=-1
    }
    for(let left=dt;left>1e-6;){
      const h=min(left,1/120);left-=h
      for(let i=0;i<6;i++){speed[i]-=(SWING*SWING*at[i]+2*DAMP*SWING*speed[i])*h;at[i]+=speed[i]*h}
    }
    this.clock+=dt;this.rattle*=exp(-dt*5.5);this.rumble*=exp(-dt*.9)
    const t=this.clock,r=this.rattle**1.4,b=this.rumble*(.7+.3*noise(t*.13,7))
    out.x=at[0];out.y=at[1]+.05*r*noise(t,4)+.06*b*noise(t*.62,5);out.z=at[2]
    out.pitch=at[3]+.0085*r*noise(t,1)+.0055*b*noise(t*.55,1)+.0016*hand*slow(t,1)
    out.yaw=at[4]+.0065*r*noise(t,2)+.003*b*noise(t*.55,2)+.0022*hand*slow(t,2)
    out.roll=at[5]+.004*r*noise(t,3)+.0045*b*noise(t*.5,3)+.0011*hand*slow(t,3)
    return out
  }
}
