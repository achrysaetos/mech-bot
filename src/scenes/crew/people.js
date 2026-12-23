// The people of a crew. Each is eleven rigid pieces that are posed for every picture: where the hips are, how the
// back leans, and where the hands and the feet go. A person is 1.82 m tall in boots and helmet.
import {Color, Matrix4, Quaternion, Vector3, Euler} from 'three'
import {body, join, moved, piece, Many} from './drawing.js'

const {min,max,sin,cos,hypot,atan2,acos,abs,PI}=Math
const THIGH=.45,SHIN=.44,UPPER=.29,FORE=.27,HIP=.1,SHOULDER=.2
// Overalls are drawn pale and tinted for each person. Vests, helmets and boots keep their own colour.
const CLOTH=[0xb9b4a8,.92],VEST=[0xd9480f,.8],TAPE=[0xd8dcd6,.35,.5],BOOT=[0x17161a,.7],GLOVE=[0x2a2620,.85],SKIN=[0xd9b49c,.55],DARK=[0x101114,.4],BELT=[0x1b1a1c,.7]

const HELMET=[0xd4cfc0,.32],HAIR=[0x1c1510,.8],LIP=[0x8a5a48,.55]
// Skin is drawn pale and tinted for each person.
const head=()=>join(
  body([[.235,.07,.09,0,.002,SKIN],[.2,.075,.097,0,.006,SKIN],[.165,.073,.094,0,.01,SKIN],[.135,.069,.088,0,.013,SKIN,.95],[.105,.061,.078,0,.019,SKIN,.92],[.08,.05,.062,0,.03,SKIN,.9],[.064,.034,.042,0,.044,SKIN,.9],[.056,.02,.026,0,.042,SKIN],[.054,.001,.001,0,.036,SKIN]],20),
  // The neck comes out of a collar.
  body([[.11,.05,.054,0,-.02,SKIN],[.05,.051,.054,0,-.022,SKIN],[.012,.058,.06,0,-.022,SKIN],[.02,.07,.07,0,-.018,CLOTH],[.0,.077,.076,0,-.016,CLOTH],[-.03,.09,.085,0,-.012,CLOTH]],16),
  // Nose, mouth, hair in the neck and goggles over the eyes.
  moved(body([[.034,.007,.004,0,0,SKIN],[.012,.01,.011,0,.004,SKIN],[-.008,.0155,.017,0,.006,SKIN],[-.018,.011,.01,0,.002,SKIN],[-.021,.001,.001,0,0,SKIN]],8),[0,.13,.099]),
  moved(body([[.005,.001,.001,0,0,LIP],[.0035,.024,.006,0,0,LIP],[-.005,.022,.006,0,0,LIP],[-.007,.001,.001,0,0,LIP]],10),[0,.092,.092]),
  moved(body([[.08,.0755,.08,0,0,HAIR],[.03,.0755,.08,0,0,HAIR],[-.02,.066,.066,0,.004,HAIR],[-.045,.05,.05,0,.01,HAIR],[-.046,.001,.001,0,.01,HAIR]],14),[0,.15,-.024]),
  moved(body([[.026,.001,.001,0,0,DARK],[.026,.07,.02,0,0,DARK,.8],[.014,.074,.026,0,0,DARK,.8],[-.014,.072,.026,0,0,DARK,.8],[-.024,.064,.02,0,0,DARK,.8],[-.024,.001,.001,0,0,DARK]],14),[0,.166,.088]),
  ...[-1,1].map(s=>moved(body([[.028,.001,.001,0,0,BELT],[.024,.042,.03,0,0,BELT],[-.018,.046,.034,0,0,BELT],[-.018,.001,.001,0,0,BELT]],12),[s*.096,.145,-.004],[0,0,-s*PI/2]))
)
const helmet=()=>body([[.325,.001,.001,0,-.01,HELMET],[.318,.05,.06,0,-.01,HELMET],[.29,.09,.108,0,-.008,HELMET],[.24,.108,.132,0,-.004,HELMET],[.2,.112,.138,0,0,HELMET],[.196,.12,.16,0,.014,HELMET],[.186,.12,.16,0,.014,HELMET],[.186,.08,.1,0,0,DARK]],18)
const torso=()=>join(body([
  [.53,.05,.05,0,-.01,CLOTH],[.5,.085,.075,0,-.008,CLOTH],[.475,.15,.095,0,0,VEST,.85],[.44,.186,.112,0,.004,VEST,.8],[.36,.19,.126,0,.012,VEST,.8],
  [.27,.182,.13,0,.014,VEST,.8],[.27,.186,.134,0,.014,TAPE,.8],[.215,.182,.132,0,.012,TAPE,.8],[.215,.178,.128,0,.012,VEST,.8],[.13,.17,.122,0,.008,VEST,.8],
  [.13,.174,.126,0,.008,TAPE,.8],[.075,.172,.124,0,.004,TAPE,.8],[.075,.168,.12,0,.004,VEST,.8],[.0,.17,.122,0,0,VEST,.8],[0,.16,.11,0,0,CLOTH,.8],[-.03,.155,.108,0,0,CLOTH,.8]
],22),
  // Two tapes over the shoulders, and a set of tools on the belt.
  ...[-1,1].flatMap(s=>[moved(body([[.12,.022,.006,0,0,TAPE],[-.12,.022,.006,0,0,TAPE]],6),[s*.1,.36,.136],[-.06,0,0]),moved(body([[.12,.022,.006,0,0,TAPE],[-.12,.022,.006,0,0,TAPE]],6),[s*.1,.36,-.108],[.06,0,0])]),
  moved(body([[.03,.001,.001,0,0,BELT],[.03,.04,.03,0,0,BELT],[-.09,.036,.03,0,0,BELT],[-.09,.001,.001,0,0,BELT]],8),[.15,.0,-.08]),
  moved(body([[.05,.001,.001,0,0,DARK],[.05,.03,.02,0,0,DARK],[-.05,.03,.02,0,0,DARK],[-.05,.001,.001,0,0,DARK]],8),[-.13,.38,.135]))
const hips=()=>body([[.09,.155,.108,0,0,CLOTH,.8],[.05,.163,.116,0,0,BELT,.8],[.01,.163,.116,0,0,BELT,.8],[.01,.16,.114,0,0,CLOTH,.8],[-.06,.166,.12,0,-.004,CLOTH,.85],[-.13,.13,.1,0,0,CLOTH],[-.15,.03,.05,0,0,CLOTH]],18)
// Limbs hang down from their joint.
const upper=()=>body([[.045,.02,.02,0,0,VEST],[.03,.05,.05,0,0,VEST],[-.02,.066,.064,0,0,VEST],[-.07,.062,.06,0,0,VEST],[-.07,.058,.058,0,0,CLOTH],[-.17,.052,.052,0,0,CLOTH],[-.27,.046,.047,0,-.002,CLOTH],[-.31,.02,.02,0,0,CLOTH]],12)
const fore=()=>join(body([[.02,.03,.03,0,0,CLOTH],[-.01,.045,.046,0,0,CLOTH],[-.1,.044,.044,0,0,CLOTH],[-.2,.037,.037,0,0,CLOTH],[-.2,.042,.043,0,0,GLOVE],[-.255,.036,.038,0,0,GLOVE],[-.3,.026,.045,0,.004,GLOVE],[-.36,.024,.046,0,.012,GLOVE],[-.4,.018,.03,0,.026,GLOVE],[-.41,.004,.01,0,.03,GLOVE]],12),
  moved(body([[.03,.012,.012,0,0,GLOVE],[-.04,.012,.013,0,0,GLOVE],[-.05,.004,.004,0,0,GLOVE]],7),[0,-.3,.052],[-.5,0,0]))
const thigh=()=>body([[.06,.05,.06,0,0,CLOTH],[.02,.088,.095,0,0,CLOTH],[-.1,.088,.095,0,0,CLOTH],[-.25,.074,.08,0,.004,CLOTH],[-.4,.062,.066,0,.008,CLOTH],[-.45,.058,.064,0,.008,CLOTH],[-.49,.03,.04,0,0,CLOTH]],13)
const shin=()=>join(body([[.03,.03,.035,0,0,CLOTH],[-.01,.058,.064,0,.004,CLOTH],[-.1,.06,.068,0,-.008,CLOTH],[-.18,.058,.064,0,-.008,CLOTH],[-.18,.061,.067,0,-.008,TAPE],[-.225,.06,.066,0,-.008,TAPE],[-.225,.057,.062,0,-.008,CLOTH],[-.31,.054,.058,0,-.004,CLOTH],[-.31,.05,.056,0,-.004,BOOT],[-.4,.047,.06,0,.002,BOOT]],13))
const boot=()=>body([[.09,.045,.055,0,-.01,BOOT],[.03,.05,.09,0,.02,BOOT,.8],[-.01,.053,.135,0,.05,BOOT,.7],[-.05,.056,.15,0,.056,BOOT,.65],[-.052,.06,.155,0,.056,[0x0b0b0c,.9],.65],[-.075,.06,.155,0,.056,[0x0b0b0c,.9],.65],[-.075,.001,.001,0,.05,[0x0b0b0c,.9]]],16)
const mask=()=>join(body([[.13,.001,.001,0,.03,DARK],[.13,.085,.07,0,.05,DARK,.8],[-.02,.09,.085,0,.05,DARK,.7],[-.13,.06,.07,0,.05,DARK,.7],[-.13,.001,.001,0,.03,DARK]],16),moved(body([[.028,.001,.001,0,0,[0x0a2015,.08]],[.028,.052,.008,0,0,[0x0a2015,.08],.6],[-.028,.052,.008,0,0,[0x0a2015,.08],.6],[-.028,.001,.001,0,0,[0x0a2015,.08]]],10),[0,.035,.128]))
const wand=()=>body([[.02,.016,.016,0,0,DARK],[-.12,.016,.016,0,0,DARK],[-.12,.024,.024,0,0,[0xff5a1e,.4,9]],[-.44,.02,.02,0,0,[0xff5a1e,.4,9]],[-.46,.004,.004,0,0,[0xff5a1e,.4,9]]],10)
const torch=f=>{f.link('dark',[0,0,-.12],[0,0,.12],.02);f.link('steel',[0,0,.12],[0,.02,.26],.011);f.hose('rubber',[[0,0,-.12],[0,-.1,-.24],[.1,-.5,-.2],[.2,-1,-.1]],.012)}
const spanner=f=>{f.link('chrome',[0,0,-.1],[0,0,.36],.016);f.disk('chrome',[0,0,.4],'y',.05,.03,.008,16)}
const slate=f=>{f.pad('black',[0,0,0],.2,.28,.015,.02,.004);f.pad('glass',[0,0,.009],.18,.25,.004,.01,.001)}

const DRAW={head,helmet,torso,hips,upper,fore,thigh,shin,boot,mask,wand},TOOLS={torch,spanner,slate}
const SUITS=[0x2c3a4d,0x33383c,0x3d3a30,0x24303a,0x4a4238].map(h=>new Color(h).multiplyScalar(1.9)),HATS=[0xffffff,0xf0b030,0xe0662a,0xffffff,0x4b79a8].map(h=>new Color(h))

const TONES=[0xe0b090,0x8a5638,0xc98f6b,0x5d3a28,0xd6a27e,0xa56f4b].map(h=>new Color(h).multiplyScalar(1.15))
const SIZE=new Vector3(1,1,1),X=new Vector3(1,0,0),v=new Vector3(),w=new Vector3(),u=new Vector3(),n=new Vector3(),q=new Quaternion(),p=new Quaternion(),e=new Euler(),m=new Matrix4(),basis=new Matrix4()
const mix=(a,b,k)=>a+(b-a)*k,mixed=(a,b,k)=>a.map((x,i)=>mix(x,b[i],k)),smooth=k=>{k=min(1,max(0,k));return k*k*(3-2*k)}

// ---- What people do. Each returns a pose in the frame of the feet, metres, +z ahead, +x to the left:
//   {hips:[x,y,z], lean, twist, tilt, look:[yaw,pitch], hands:{L,R}, feet:{L,R}, toes:{L,R}} ----
const STAND={hips:[0,.94,0],lean:.03,twist:0,tilt:0,look:[0,0],hands:{L:[.27,.86,.08],R:[-.27,.86,.08]},feet:{L:[.13,0,.02],R:[-.13,0,-.03]},toes:{L:0,R:0}}
// Legs are nearly straight on someone who stands: heights below are for soft knees.
const pose=o=>({...STAND,...o,hips:o.hips[1]>.8?[o.hips[0],o.hips[1]+.045,o.hips[2]]:o.hips,hands:{...STAND.hands,...o.hands},feet:{...STAND.feet,...o.feet},toes:{...STAND.toes,...o.toes}})
export const DOES={
  // Weight goes from one leg to the other. Nobody stands still.
  stand(t,i){const s=sin(t*.7+i*2.1),b=sin(t*1.7+i);return pose({hips:[.035*s,.935-.008*abs(s),0],tilt:-.03*s,lean:.03+.008*b,look:[.5*sin(t*.43+i*3),-.25+.12*sin(t*.31+i)],hands:{L:[.28,.88+.01*b,.1],R:[-.28,.88,.1]}})},
  // The chief watches the mech and taps on a slate.
  chief(t,i){const tap=max(0,sin(t*5.2+sin(t*.9)*3)),up=smooth(sin(t*.55+i)*2);return pose({hips:[.03*sin(t*.6),.935,0],lean:.05,look:[.12*sin(t*.5),mix(.5,-.65,up)],hands:{L:[.1,1.13,.3],R:[-.05,1.16+.02*tap,.28+.03*tap]}})},
  // On one knee, both hands at a hatch: turning, pulling, now and then a look over the shoulder.
  kneel(t,i){const pull=sin(t*3.1+i),look=smooth(sin(t*.6+i*2)*3-1.6);return pose({hips:[0,.5,-.06],lean:.24+.05*pull,twist:.1*pull,look:[look*1.1,-.1],hands:{L:[.12+.03*pull,1.02+.06*pull,.5],R:[-.14+.05*pull,.92-.08*pull,.48]},feet:{L:[.16,0,.26],R:[-.14,.08,-.42]},toes:{R:.95}})},
  // Both arms up at something over the head.
  reach(t,i){const s=sin(t*2.6+i);return pose({hips:[.02*s,.95,0],lean:-.06,look:[.1*s,-.7],hands:{L:[.16,1.75+.04*s,.32],R:[-.16+.04*s,1.7-.05*s,.34]},feet:{L:[.17,0,.1],R:[-.17,0,-.1]}})},
  // A steady hand with the torch, the other one on the plate, and the head follows the seam.
  weld(t,i){const s=sin(t*1.3+i),c=cos(t*.9+i);return pose({hips:[.03*s,.93,0],lean:.17,twist:.12,look:[-.05*s,.1],hands:{L:[.2+.02*c,1.36,.5],R:[-.06+.07*s,1.38+.05*c,.52]},feet:{L:[.17,0,.16],R:[-.15,0,-.14]}})},
  // Both hands on a load that goes in.
  load(t,i,k=0){const s=smooth(k);return pose({hips:[0,.92,.02*s],lean:.1+.12*s,look:[0,.05],hands:{L:[.16,1.32+.1*s,.36+.18*s],R:[-.16,1.32+.1*s,.36+.18*s]},feet:{L:[.16,0,.18*s],R:[-.16,0,-.1]}})},
  // Wave the trucks in: both wands swing to the shoulders and back.
  beckon(t){const s=.5+.5*sin(t*4.4);return pose({hips:[0,.94,0],lean:-.02,look:[0,-.15],hands:{L:[.34,1.2+.42*s,.42-.2*s],R:[-.34,1.2+.42*s,.42-.2*s]},feet:{L:[.2,0,0],R:[-.2,0,0]}})},
  // Cross them over the head: stop.
  stop(t){const s=.5+.5*sin(t*3.2);return pose({hips:[0,.945,0],lean:-.05,look:[0,-.4],hands:{L:[-.1+.16*s,2,.12],R:[.1-.16*s,2,.16]},feet:{L:[.2,0,0],R:[-.2,0,0]}})},
  // The all-clear: one wand straight up, the other points at the way out.
  clear(t){const s=sin(t*9)*.02;return pose({hips:[-.04,.945,0],lean:-.05,tilt:.05,twist:-.15,look:[0,-.5],hands:{L:[.22,2.02+s,.1],R:[-.72,1.42,.12]},feet:{L:[.2,0,0],R:[-.2,0,0]}})}
}
// Walk and run. `k` is how far through a step pair, `speed` in m/s.
function stride(k,speed){
  const run=smooth((speed-1.8)/2),long=min(.95,.32+speed*.13),down=mix(.6,.36,run),high=mix(.12,.34,run)
  const foot=c=>{c-=Math.floor(c);if(c<down)return [mix(.5,-.5,c/down)*long,0,mix(-.12,.35,smooth(c/down*2-1))];const s=(c-down)/(1-down);return [mix(-.5,.5,smooth(s))*long,sin(PI*min(1,s*1.08))*high*(1-.5*s),mix(.9*run+.35,-.25,smooth(s*1.25))]}
  const a=foot(k),b=foot(k+.5),s=sin(k*2*PI+.7),reach=mix(.2,.36,run)
  return {hips:[.02*cos(k*2*PI),mix(.965,.915,run)+mix(.015,.045,run)*sin(k*4*PI),0],lean:mix(.05,.2,run),twist:.16*s,tilt:0,look:[0,-.02],
    hands:{L:[.27,mix(.9,1.12,run)+.1*run*-s,.06-reach*s],R:[-.27,mix(.9,1.12,run)+.1*run*s,.06+reach*s]},feet:{L:[.09,a[1],a[0]],R:[-.09,b[1],b[0]]},toes:{L:a[2],R:b[2]}}
}
function blend(a,b,k){
  if(k<=0)return a;if(k>=1)return b
  const two=(x,y)=>({L:mixed(x.L,y.L,k),R:mixed(x.R,y.R,k)})
  return {hips:mixed(a.hips,b.hips,k),lean:mix(a.lean,b.lean,k),twist:mix(a.twist,b.twist,k),tilt:mix(a.tilt,b.tilt,k),look:mixed(a.look,b.look,k),hands:two(a.hands,b.hands),feet:two(a.feet,b.feet),toes:{L:mix(a.toes.L,b.toes.L,k),R:mix(a.toes.R,b.toes.R,k)}}
}

// One of the crew. It runs to where it is sent and does what it is told there.
export class Person{
  constructor(i,{at,yaw=0,tool=null,mask=false,hat=i}){Object.assign(this,{i,home:at,first:yaw,tool,mask,hat});this.reset()}
  reset(){Object.assign(this,{x:this.home[0],z:this.home[1],y:0,yaw:this.first,speed:0,k:this.i*.37,goal:null,does:'stand',was:'stand',mix:1,t:this.i*1.7,share:0,ride:null,eyes:null})}
  send(at,does,yaw=null,pace=4.6){this.goal={at,yaw,pace};this.next=does;return this}
  // It is on its way already when the picture starts.
  running(pace=4.6){const [x,z]=this.goal.at;this.yaw=atan2(x-this.x,z-this.z);this.speed=pace;return this}
  do(does){if(does!==this.does){this.was=this.does;this.does=does;this.mix=0}}
  get there(){return !this.goal}
  step(dt){
    this.t+=dt;this.mix=min(1,this.mix+dt*3.2)
    const g=this.goal
    let want=0
    if(g){
      const dx=g.at[0]-this.x,dz=g.at[1]-this.z,d=hypot(dx,dz),turn=atan2(sin(atan2(dx,dz)-this.yaw),cos(atan2(dx,dz)-this.yaw))
      if(d<.12||d<.3&&this.speed<.6){this.goal=null;this.end=g.yaw;this.do(this.next)}
      else{want=min(g.pace,Math.sqrt(2*5*d))*max(.15,cos(min(1.4,abs(turn))));this.yaw+=turn*(1-Math.exp(-dt*9))}
    }else if(this.end!==null&&this.end!==undefined)this.yaw+=atan2(sin(this.end-this.yaw),cos(this.end-this.yaw))*(1-Math.exp(-dt*6))
    this.speed+=max(-7*dt,min(6*dt,want-this.speed));if(!g&&this.speed<.05)this.speed=0
    this.x+=sin(this.yaw)*this.speed*dt;this.z+=cos(this.yaw)*this.speed*dt;this.k+=this.speed*dt/(.7+this.speed*.33)
  }
  get pose(){
    const {t,i,share}=this,now=DOES[this.does](t,i,share),a=this.mix<1?blend(DOES[this.was](t,i,share),now,smooth(this.mix)):now
    return blend(a,stride(this.k,this.speed),smooth(this.speed/1.2))
  }
}

export function people({root,look,most=14}){
  const many={}
  for(const [name,draw] of Object.entries(DRAW))many[name]=new Many(root,draw(),look,most*(['upper','fore','thigh','shin','boot','wand'].includes(name)?2:1))
  for(const [name,draw] of Object.entries(TOOLS))many[name]=new Many(root,piece(name,draw),look,most)
  const floor=new Matrix4(),pelvis=new Matrix4(),chest=new Matrix4(),nape=new Matrix4(),grip={L:new Matrix4(),R:new Matrix4()}
  // Two bones from a to b, bent towards `pole`. Returns the matrix of the second one.
  const joint=new Vector3(),qa=new Quaternion(),end=new Matrix4()
  function limb(first,second,a,b,l1,l2,pole,tint){
    w.copy(b).sub(a);let d=w.length();const most=(l1+l2)*.998;if(d>most){w.multiplyScalar(most/d);d=most}
    const dir=w.clone().divideScalar(d||1),k=acos(max(-1,min(1,(l1*l1+d*d-l2*l2)/(2*l1*d))))
    n.copy(pole).addScaledVector(dir,-pole.dot(dir));if(n.lengthSq()<1e-6)n.set(0,0,1);n.normalize()
    joint.copy(a).addScaledVector(dir,cos(k)*l1).addScaledVector(n,sin(k)*l1);const tip=a.clone().add(w)
    const put=(name,from,to)=>{
      // Local -y runs along the bone, and +z is the side of the pole.
      const y=v.copy(from).sub(to).normalize(),z=u.copy(n).addScaledVector(y,-n.dot(y)).normalize(),x=new Vector3().crossVectors(y,z)
      basis.makeBasis(x,y,z);qa.setFromRotationMatrix(basis);end.compose(from,qa,SIZE);many[name].put(end,tint);return end
    }
    put(first,a,joint);return put(second,joint,tip)
  }
  return {
    start(){for(const k of Object.values(many))k.start()},
    // `ride` is the matrix of what it stands on, such as a basket.
    draw(person,ride=null){
      const {i,yaw}=person,{hips:h,lean,twist,tilt,look:[turn,nod],hands,feet,toes}=person.pose,suit=SUITS[i%SUITS.length],size=.96+.07*((i*7)%5)/4
      floor.compose(v.set(person.x,person.y,person.z),q.setFromAxisAngle(w.set(0,1,0),yaw),u.setScalar(size));if(ride)floor.premultiply(ride)
      const world=(p,out=new Vector3())=>out.fromArray(p).applyMatrix4(floor)
      pelvis.multiplyMatrices(floor,m.compose(v.fromArray(h),q.setFromEuler(e.set(lean*.35,twist*-.3,tilt,'YXZ')),SIZE));many.hips.put(pelvis,suit)
      chest.multiplyMatrices(pelvis,m.compose(v.set(0,.06,0),q.setFromEuler(e.set(lean*.65,twist*1.3,-tilt*1.6,'YXZ')),SIZE));many.torso.put(chest)
      nape.multiplyMatrices(chest,m.compose(v.set(0,.52,0),q.setFromEuler(e.set(nod-lean*.7,turn-twist,0,'YXZ')),SIZE));many.head.put(nape,TONES[i%TONES.length]);many.helmet.put(nape,HATS[person.hat%HATS.length])
      if(person.mask)many.mask.put(m.multiplyMatrices(nape,basis.makeTranslation(0,.13,.02)))
      const back=new Vector3(0,-.5,-1).transformDirection(floor),fore=new Vector3(0,0,1).transformDirection(floor)
      for(const s of ['L','R']){
        const side=s==='L'?1:-1
        grip[s].copy(limb('upper','fore',new Vector3(side*SHOULDER,.42,0).applyMatrix4(chest),world(hands[s]),UPPER*size,(FORE+.07)*size,back.clone().addScaledVector(X.clone().set(side*.6,0,0).transformDirection(floor),.5),suit))
        const sole=world(feet[s]),ankle=sole.clone();ankle.y+=.085*size
        limb('thigh','shin',new Vector3(side*HIP,-.03,0).applyMatrix4(pelvis),ankle,THIGH*size,SHIN*size,fore,suit)
        many.boot.put(m.multiplyMatrices(floor,basis.compose(v.set(feet[s][0],feet[s][1]+.08,feet[s][2]),p.setFromAxisAngle(X,toes[s]),SIZE)))
      }
      const hold=(name,s,at,rx,ry=0)=>many[name].put(m.multiplyMatrices(grip[s],basis.compose(v.fromArray(at),q.setFromEuler(e.set(rx,ry,0)),SIZE)))
      if(person.tool==='wands')for(const s of ['L','R'])hold('wand',s,[0,-.34,.02],.25)
      else if(person.tool&&person.speed<1)hold(person.tool,person.tool==='slate'?'L':'R',person.tool==='slate'?[0,-.36,.06]:[0,-.35,.03],person.tool==='slate'?-1.9:1.2)
      return floor
    },
    dispose(){for(const k of Object.values(many))k.dispose()}
  }
}
