// The pilot's own mech as a cutaway drawing: its real armour as light plates, and behind them, once a plate
// is open, its real frame and the machinery that runs in it. It stands, leans and lies as the mech does.
// The model is seen from the front and drawn as in a mirror, so that the left arm is on the left.
import {Matrix4, Quaternion, Vector3, MathUtils} from 'three'
import {SIDES} from '../mech/works.js'
import {survey} from '../damage/survey.js'

const {min,max,abs,ceil,floor,round,hypot,sin,cos,atan2,exp,PI}=Math,{clamp,lerp}=MathUtils
const INK='#ece8dd',YOU='#f0a63c',FOE='#ff5b3a',EDGE='#07090a'
export const TONES=[INK,INK,YOU,FOE]              // by stage
// The joints that the figure bends at. Everything else moves with the one above it.
const MAIN=/^(waist|chest|neck|(hip|knee|ankle|heel|shoulder|elbow)\.[LR])$/
const UPPER=/^(chest|neck|shoulder|elbow)/,NEXT={hip:'knee',knee:'ankle',shoulder:'elbow'}
const SKIN=.24                                    // metres that a side plate is thick in the drawing, more than it is
const RIM=6                                       // and pixels that it has at least, so that a gap can be seen
const FINE=2                                      // samples for each pixel, both ways
const SPECK=.16                                   // metres: what is smaller leaves no line
const CALM=5.5                                    // how fast the figure follows, slow enough that a step is only a sway
const SWING=2.4                                   // metres beside the figure for an arm that is thrown out
const SQUAT=.72                                   // no limb looks shorter than this share of itself
const TICK=1/24                                   // seconds between two drawings while something moves
const FALL=.85                                    // seconds that a plate takes to fall away

// ---- The model, seen from the front ----
const models=new WeakMap()
// Called while the mech is built, with the body that the arena shows. The drawing is made from its triangles.
export const keep=(mech,base)=>models.set(mech,base)

// The plate or the frame of one limb as a small picture: how far each spot is, which piece it is on and which way it faces.
function look(geometry,index,pieces,scale,[x0,y1],w,h){
  const deep=new Float32Array(w*h).fill(-1e9),id=new Uint16Array(w*h),face=new Int8Array(w*h*2)
  const {array:at}=geometry.attributes.position,{array:way,itemSize:step}=geometry.attributes.normal
  pieces.forEach(({indices:[from,count]},n)=>{
    for(let i=from;i<from+count;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2],nx=(way[a*step]+way[b*step]+way[c*step])/3,ny=(way[a*step+1]+way[b*step+1]+way[c*step+1])/3
      const ax=(at[a*3]-x0)*scale,ay=(y1-at[a*3+1])*scale,bx=(at[b*3]-x0)*scale,by=(y1-at[b*3+1])*scale,cx=(at[c*3]-x0)*scale,cy=(y1-at[c*3+1])*scale
      const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
      if(area>-1e-6)continue
      const za=at[a*3+2],zb=at[b*3+2],zc=at[c*3+2]
      const left=max(0,ceil(min(ax,bx,cx)-.5)),right=min(w-1,floor(max(ax,bx,cx)-.5)),top=max(0,ceil(min(ay,by,cy)-.5)),foot=min(h-1,floor(max(ay,by,cy)-.5))
      for(let y=top;y<=foot;y++)for(let x=left;x<=right;x++){
        const px=x+.5,py=y+.5,u=((bx-px)*(cy-py)-(by-py)*(cx-px))/area,v=((cx-px)*(ay-py)-(cy-py)*(ax-px))/area
        if(u<0||v<0||u+v>1)continue
        const z=u*za+v*zb+(1-u-v)*zc,k=y*w+x
        if(z<=deep[k])continue
        deep[k]=z;id[k]=n+1;face[k*2]=nx;face[k*2+1]=ny
      }
    }
  })
  return {deep,id,face,w,h}
}
// Where a line goes: 1 round the outside, less where one piece ends on another or an edge is sharp.
function lines({deep,id,face,w,h}){
  const out=new Float32Array(w*h)
  const test=(k,j)=>{
    const a=id[k],b=id[j]
    if(!a&&!b)return
    const far=abs(deep[k]-deep[j]),turn=abs(face[k*2]-face[j*2])+abs(face[k*2+1]-face[j*2+1])
    const e=!a||!b?1:far>.3?.9:far>.09?.62:a!==b&&turn>26?.5:turn>58?.42:0
    if(e>out[k])out[k]=e
    if(e>out[j])out[j]=e
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x;if(x+1<w)test(k,k+1);if(y+1<h)test(k,k+w)}
  return out
}
// From FINE samples to one pixel.
function soften(w,h,read){
  const W=w/FINE,H=h/FINE,out=new Float32Array(W*H)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)out[(y/FINE|0)*W+(x/FINE|0)]+=read(y*w+x)
  return out.map(n=>n/FINE/FINE)
}
// Cracks run out from the middle of a plate. Each spot of one has the wear at which the crack has got there.
function cracks(w,h,solid,seed,size){
  const out=new Float32Array(w*h).fill(2),cells=[]
  for(let k=0;k<w*h;k++)if(solid[k]>.9)cells.push(k)
  if(!cells.length)return out
  let s=seed*7919+17
  const random=()=>{s=s*16807%2147483647;return s/2147483647}
  const start=cells[floor(cells.length*(.35+.3*random()))],x0=start%w,y0=floor(start/w),arms=5+floor(random()*2),turn=random()*2*PI
  const run=(x,y,a,from,long,wide)=>{
    for(let d=0,bend=0;d<long;d+=.5){
      if(d%4<.5)bend=(random()-.5)*1.5
      x+=cos(a+bend)*.5;y+=sin(a+bend)*.5
      const i=round(x),j=round(y),at=from+(1-from)*d/long*.8
      if(i<0||j<0||i>=w||j>=h)return
      for(let u=0;u<=(at<.75?wide:0);u++){const k=min(h-1,j)*w+min(w-1,i+u);if(at<out[k])out[k]=at}
      if(random()<.035&&d<long*.7)run(x,y,a+(random()<.5?-1:1)*(.7+random()*.5),at,long*.35,0)
    }
  }
  for(let i=0;i<arms;i++)run(x0,y0,turn+i*2*PI/arms+(random()-.5)*.6,.28,max(w,h)*(.45+.3*random()),size>1.4?1:0)
  return out
}

// Every limb of a mech as two pictures, what covers it and what is in it, for `scale` pixels a metre.
function draft(mech,scale){
  const base=models.get(mech),{geometry}=base,{pieces,plates}=survey(mech,base),index=geometry.index.array,{array:at}=geometry.attributes.position,rows={}
  const owner={};for(const z of Object.values(mech.zones))for(const p of z.parts)owner[p]=z.name
  for(const p of pieces){
    const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
    for(let i=p.indices[0];i<p.indices[0]+p.indices[1];i++)for(let c=0;c<3;c++){const v=at[index[i]*3+c];lo[c]=min(lo[c],v);hi[c]=max(hi[c],v)}
    const long=hypot(hi[0]-lo[0],hi[1]-lo[1])
    if(long<SPECK||min(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])<.012)continue
    const joint=above(mech,mech.parts[p.part].joint),zone=owner[p.part]??'core',key=zone+'|'+joint
    const g=rows[key]??={zone,joint,lo:[1e9,1e9],hi:[-1e9,-1e9],near:0,mass:0,plate:[],frame:[]}
    if(p.layer!=='bone')g.plate.push(p)
    // Not every limb has a frame of its own. Then the solid blocks, the rods and the seals under its plates are the frame.
    if(p.layer==='bone'||!plates[p.plate]?.thin)g.frame.push(p)
    g.near+=(lo[2]+hi[2])/2*long;g.mass+=long
    for(const c of [0,1]){g.lo[c]=min(g.lo[c],lo[c]);g.hi[c]=max(g.hi[c],hi[c])}
  }
  const fine=scale*FINE,front={}
  for(const g of Object.values(rows)){g.near/=g.mass;front[g.joint]=max(front[g.joint]??-1e9,g.near)}
  return Object.values(rows).map((g,seed)=>{
    // Room for the dark edge round it.
    const pad=2,w=(ceil((g.hi[0]-g.lo[0])*scale)+2*pad),h=(ceil((g.hi[1]-g.lo[1])*scale)+2*pad),x0=g.lo[0]-pad/scale,y1=g.hi[1]+pad/scale,W=w*FINE,H=h*FINE
    const sheet=list=>{
      if(!list.length)return null
      const s=look(geometry,index,list,fine,[x0,y1],W,H),e=lines(s)
      return {solid:soften(W,H,k=>s.id[k]?1:0),line:soften(W,H,k=>e[k]),light:soften(W,H,k=>s.id[k]?clamp(.8+(s.face[k*2]*-.0016+s.face[k*2+1]*.0022),.55,1):0)}
    }
    const plate=sheet(g.plate),frame=sheet(g.frame)
    return {...g,w,h,x0,y1,plate,frame,...plate&&{skin:edges(w,h,plate.solid,min(max(RIM,SKIN*scale),w*.22)),crack:cracks(w,h,plate.solid,seed+3,scale/14)}}
    // Limb by limb from the back to the front, and in each the frame before what is bolted on it.
  }).sort((a,b)=>front[a.joint]-front[b.joint]||!!a.plate-!!b.plate||a.near-b.near)
}
const above=(mech,joint)=>{for(let j=joint;j;j=mech.joints[j].parent)if(MAIN.test(j)||!mech.joints[j].parent)return j}
// Which plate a spot shows: the front one, or near the outline the side or the top one, seen on edge. `rim` is
// how deep in the edge it lies, from 0 outside to 1.
function edges(w,h,solid,thick){
  const side=new Uint8Array(w*h),rim=new Float32Array(w*h).fill(1),across=new Float32Array(w*h).fill(1e9),down=new Float32Array(w*h).fill(1e9),on=k=>solid[k]>.5
  for(let y=0;y<h;y++){
    let d=0;for(let x=0;x<w;x++){const k=y*w+x;d=on(k)?d+1:0;across[k]=d-.5}
    d=0;for(let x=w-1;x>=0;x--){const k=y*w+x;d=on(k)?d+1:0;across[k]=min(across[k],d-.5)}
  }
  for(let x=0;x<w;x++){let d=0;for(let y=0;y<h;y++){const k=y*w+x;d=on(k)?d+1:0;down[k]=d-.5}}
  for(let k=0;k<w*h;k++){
    if(!on(k))continue
    if(across[k]<thick&&across[k]<=down[k]){side[k]=1;rim[k]=across[k]/thick}
    else if(down[k]<thick){side[k]=2;rim[k]=down[k]/thick}
  }
  return {side,rim}
}

// ---- One limb in its present state ----
const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),[ink,edge,foe]=[INK,EDGE,FOE].map(rgb)
function paint(w,h,colour){
  const node=canvas(w,h),c=node.getContext('2d'),image=c.createImageData(w,h)
  for(let k=0;k<w*h;k++)colour(k,image.data,k*4)
  c.putImageData(image,0,0)
  return node
}
const spot=(d,i,from,to,u,alpha)=>{for(let c=0;c<3;c++)d[i+c]=from[c]+(to[c]-from[c])*u;d[i+3]=alpha*255}
// A dark edge of one pixel, so that a limb stands out from the one behind it and from the sky.
const halo=(solid,w,h,k)=>{const x=k%w;return max(solid[k],x?solid[k-1]:0,x<w-1?solid[k+1]:0,solid[k-w]??0,solid[k+w]??0)}
// left: what each side has of its plate, from 0 to 1.
const armour=({w,h,plate:{solid,line,light},skin:{side,rim},crack},left)=>paint(w,h,(k,d,i)=>{
  const cover=halo(solid,w,h,k)
  if(!cover)return
  const s=side[k],share=[left.front,left.side,left.top][s]
  // Side and top get thinner from the outside. The front, seen flat, gets darker and cracks.
  if(!share||s&&rim[k]<1-share)return
  const edgy=s&&rim[k]>.82,split=1-share>=crack[k]*.92?.92:0
  spot(d,i,ink,edge,max(1-solid[k],line[k]*(s?.55:.8),split,edgy?.7:0,1-light[k]*(s?.96:.46+.4*share)),(solid[k]>.5?1:cover*.6))
})
// The frame inside. Without a back plate there is nothing behind it.
const inside=({w,h,plate,frame},{rear},weak)=>paint(w,h,(k,d,i)=>{
  const shell=plate?plate.solid[k]:0,body=frame?frame.solid[k]:0,all=max(shell,body)
  const cover=halo(plate?.solid??frame.solid,w,h,k)
  if(!cover&&!all)return
  const rim=plate&&shell>.5&&(plate.solid[k-1]<.5||plate.solid[k+1]<.5||plate.solid[k-w]<.5||plate.solid[k+w]<.5)
  const drawn=max(frame?max(frame.line[k]*.66,frame.light[k]*frame.solid[k]*.2):0,rim?.55:0)
  spot(d,i,edge,[0,1,2].map(c=>lerp(ink[c],foe[c],weak)),drawn,max(drawn,max(body*.86,(rear?.72:.2)*all,cover*.4)))
})

// ---- The signs of the machinery ----
// Each is drawn round 0, 0 with a radius of 1. g is how far the piece is gone, j the jolt that it just got, and a
// what its machine does right now. What is broken looks broken without its colour.
const arc=(c,r,from,to,x=0,y=0)=>{c.moveTo(x+cos(from)*r,y+sin(from)*r);c.arc(x,y,r,from,to)}
const joint=(c,g,j)=>{
  // A bearing. Its race opens, and the axle drops out of the middle.
  const open=.2+g*1.35
  arc(c,1,PI/2+open/2,PI*2.5-open/2);const x=g*.34+j*.3,y=g*.5+j*.35
  arc(c,.3,0,2*PI,x,y)
  if(g>.5){c.moveTo(-1.3,-.5);c.lineTo(-.55,-.1);c.lineTo(-.75,.25);c.lineTo(-.2,.55)}
}
const SIGNS={
  hip:joint,knee:joint,ankle:joint,shoulder:joint,elbow:joint,motor:joint,
  // The barrel seen from its end: the bore is off to the side that it shoots to.
  barrel(c,g,j,a,w){const [x,y]=w.bent??[0,0];arc(c,1,0,2*PI);arc(c,.42,0,2*PI,x*g*.62,-y*g*.62);if(g>.5){const t=atan2(-y,x);for(const u of [-.45,.45]){c.moveTo(cos(t+PI+u)*.6,sin(t+PI+u)*.6);c.lineTo(cos(t+PI+u*1.2)*1.35,sin(t+PI+u*1.2)*1.35)}}},
  // Three rounds in a rack that no longer lie straight.
  feed(c,g,j){for(let i=-1;i<2;i++){const t=(i===0?-1:i*.6)*(g*.75+j*.5),x=i===1?g*.5:0,y=i*.72;c.moveTo(x-cos(t)*.9,y-sin(t)*.9);c.lineTo(x+cos(t)*.9,y+sin(t)*.9)}},
  // A ring of six blocks round the fire. One after the other breaks and only a stump of it is left.
  reactor(c,g,j){const n=6-round(g*5);for(let i=0;i<6;i++){const at=(i+.5)*PI/3-PI/2,half=i<n?PI/6-.14:.07;arc(c,1,at-half,at+half)}arc(c,.42*(1-j*.7)*(1-.55*g),0,2*PI)},
  // Fins in a frame. One after the other breaks and hangs, and the frame opens at the foot.
  cooling(c,g){
    c.moveTo(g>.5?-.35:0,.95);c.lineTo(-1.1,.95);c.lineTo(-1.1,-.95);c.lineTo(1.1,-.95);c.lineTo(1.1,.95);c.lineTo(g>.5?.45:0,.95)
    for(let i=0;i<3;i++){const y=-.48+i*.48,cut=clamp(g*3.4-[1,0,2][i],0,1);c.moveTo(-.75,y);c.lineTo(-.75+1.5*(1-.55*cut),y+.42*cut)}
  },
  // A nozzle with its flame, as long as the thruster burns.
  thruster(c,g,j,a){c.moveTo(-.45,-.9);c.lineTo(.45,-.9);c.lineTo(.85,.1);c.lineTo(g>.5?.2:-.85,.1);if(g>.5){c.moveTo(-.2,.35);c.lineTo(-.85,.1)}c.lineTo(-.45,-.9);const f=a*(1-g);if(f>.05){c.moveTo(-.45,.4);c.lineTo(0,.5+f);c.lineTo(.45,.4)}},
  // A wheel in its frame that has lost the upright.
  gyro(c,g,j){const t=g*1.2+j*.4;arc(c,1,0,2*PI);c.moveTo(-sin(t)*1.35,-cos(t)*1.35);c.lineTo(sin(t)*1.35,cos(t)*1.35);c.moveTo(-cos(t)*.62,sin(t)*.62);c.lineTo(cos(t)*.62,-sin(t)*.62)},
  // A lens with a shutter that stays shut.
  optics(c,g){c.moveTo(-1.2,0);c.quadraticCurveTo(0,-1.3,1.2,0);c.quadraticCurveTo(0,1.3,-1.2,0);if(g<.95)arc(c,.42*(1-.5*g),0,2*PI);if(g>.5){c.moveTo(-.95,.75);c.lineTo(.95,-.75)}}
}
const SIZE={reactor:.5,cooling:.42,gyro:.42,optics:.42,feed:.36,barrel:.38,thruster:.38},sizeOf=w=>SIZE[w.kind]??.38
// Where the signs of a mech stand, in metres from the front. What lies behind each other in the machine stands side by side.
const marks=new WeakMap()
function signs(mech){
  if(!marks.has(mech)){
    const list=Object.values(mech.works).map(w=>({w,x:w.at[0],y:w.at[1]})),guns=mech.hand?.guns??{}
    for(let n=0;n<40;n++)for(const a of list)for(const b of list){
      // Of the guns for one hand only one is ever there.
      if(a===b||a.w.zone!==b.w.zone&&a.w.zone in guns&&b.w.zone in guns)continue
      const x=b.x-a.x,y=b.y-a.y+(a.w.id<b.w.id?.01:-.01),d=hypot(x,y),gap=1.62*(sizeOf(a.w)+sizeOf(b.w))-d
      if(gap>0){const k=gap*.26/d;a.x-=x*k*.4;b.x+=x*k*.4;a.y-=y*k;b.y+=y*k}
    }
    marks.set(mech,Object.fromEntries(list.map(({w,x,y})=>[w.id,[x,y]])))
  }
  return marks.get(mech)
}

// The figure. `mirror` for the own mech.
export function cutaway({mirror=true}={}){
  const node=canvas(0,0),c=node.getContext('2d'),drafts=new WeakMap()
  let f=null,scale=0,sheets=[],box=null,since=0,clock=0,seen='',falling=[],told=[]
  const jolt={},pose={},turned=new Matrix4(),q=new Quaternion(),p=new Vector3(),n=new Vector3(),seat=new Vector3(),UP=new Vector3(0,1,0)
  node.setAttribute('aria-hidden','true')

  // Where each limb is, as seen from the front without the way the body turns: six numbers, as for a canvas.
  const yawOf=({q:{x,y,z,w}})=>atan2(2*(x*z+w*y),1-2*(x*x+y*y))
  function stand(dt){
    const {joints}=f.drive,{mech}=f,soft=dt===null?1:1-exp(-dt*CALM);let most=0
    const root=joints.waist??joints[mech.root],low=yawOf(root),high=joints.chest?yawOf(joints.chest):low,upper=name=>UPPER.test(name)&&joints.chest
    const back=(out,yaw)=>out.applyQuaternion(q.setFromAxisAngle(UP,-yaw))
    // The body under the chest turns with the hips, what hangs on the chest with the chest.
    const spot=(name,out)=>{const hub=upper(name);back(out.copy(joints[name].p).sub((hub||root).p),hub?high:low);return hub?out.add(back(seat.copy(hub.p).sub(root.p),low)):out}
    const goals=sheets.map(s=>{
      const j=joints[s.joint],{at}=mech.joints[s.joint]
      spot(s.joint,p);turned.makeRotationFromQuaternion(q.setFromAxisAngle(UP,-(upper(s.joint)?high:low)).multiply(j.q))
      let [a,b,,,u,v]=turned.elements
      const wide=hypot(a,b)||1,long=hypot(u,v)||1
      if(wide<SQUAT){a*=SQUAT/wide;b*=SQUAT/wide}
      if(long<SQUAT){u*=SQUAT/long;v*=SQUAT/long}
      // A limb reaches the next joint, also where that one lies in front of it or behind.
      const next=s.joint.replace(/^\w+/,k=>NEXT[k]??'')
      if(joints[next]){
        const x=mech.joints[next].at[0]-at[0],y=mech.joints[next].at[1]-at[1],rest=hypot(x,y)
        spot(next,n).sub(p);const k=max(1,SQUAT*rest/(hypot(n.x,n.y)||1)),dx=(n.x*k-a*x-u*y)/rest**2,dy=(n.y*k-b*x-v*y)/rest**2
        a+=dx*x;u+=dx*y;b+=dy*x;v+=dy*y
      }
      const x=p.x+root.p.x,y=p.y+root.p.y
      return [a,b,u,v,x-a*at[0]-u*at[1],y-b*at[0]-v*at[1]]
    })
    // Limbs that are drawn longer than they look from the front lift the body, and not one foot into the floor.
    const deep=min(0,...sheets.flatMap(({joint,lo,hi},i)=>/^(knee|ankle)/.test(joint)?[lo[0],hi[0]].flatMap(x=>[lo[1],hi[1]].map(y=>place(goals[i],x,y)[1]+.1)):[]))
    for(const [i,s] of sheets.entries()){
      const to=goals[i]
      if(!f.drive.altitude)to[5]-=deep
      const now=pose[s.joint]??=[...to]
      for(let i=0;i<6;i++){const step=(to[i]-now[i])*soft;now[i]+=step;most=max(most,abs(to[i]-now[i])*(i<4?4:1))}
    }
    return most
  }
  const place=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]]
  // A shield, a box or a wing is all armour, and wears as such.
  const share=z=>{const k=z.hp/z.max;return z.plate?Object.fromEntries(SIDES.map(s=>[s,z.whole[s]?z.plate[s]/z.whole[s]:1])):{front:k,side:k,rear:1,top:k}}
  // Draw a limb again when its armour has changed by a step that can be seen.
  function dress(s){
    const z=f.zones[s.zone],left=share(z),weak=clamp((.4-z.hp/z.max)/.25,0,1),key=[...SIDES.map(n=>ceil(left[n]*12)),round(weak*3)].join()
    if(s.key===key)return
    s.key=key;s.back=inside(s,left,round(weak*3)/3);s.front=s.plate&&armour(s,left)
  }
  const shown=s=>f.zones[s.zone]&&!f.stowed.has(s.zone)&&!(f.zones[s.zone].lost&&f.mech.zones[s.zone].sheds)
  const sprite=(s,picture,m)=>{c.save();c.transform(m[0],-m[1],-m[2],m[3],m[4],-m[5]);c.drawImage(picture,s.x0,-s.y1,s.w/scale,s.h/scale);c.restore()}

  function draw(){
    const {width,height}=node,W=width/scale
    c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,width,height)
    c.setTransform(mirror?-scale:scale,0,0,scale,width/2+(box.x*scale)*(mirror?1:-1),height-box.foot*scale)
    for(const s of sheets){
      if(!shown(s))continue
      const m=pose[s.joint];dress(s)
      sprite(s,s.back,m);if(s.front)sprite(s,s.front,m)
    }
    for(const e of falling){
      const u=e.time/FALL,m=pose[e.sheet.joint]
      c.save();c.globalAlpha=min(1,2.2*(1-u));c.translate(e.way*u*.9,1.2*u+5.5*u*u);c.transform(m[0],-m[1],-m[2],m[3],m[4],-m[5])
      const [x,y]=e.middle;c.translate(x,-y);c.rotate(e.way*u*.9);c.translate(-x,y)
      c.drawImage(e.picture,e.sheet.x0,-e.sheet.y1,e.sheet.w/scale,e.sheet.h/scale);c.restore()
    }
    for(const w of Object.values(f.works)){
      if(SIGNS[w.spec.kind]&&shown(w))sign(w)
    }
    c.setTransform(1,0,0,1,0,0);told.forEach(lead)
  }
  function sign(w){
    const {kind,joint:name}=w.spec,g=f.strain.k[w.id]??0,[x,y]=place(pose[above(f.mech,name)],...signs(f.mech)[w.id]),z=f.zones[w.zone]
    // Whole machinery behind whole plate can only be guessed.
    const bare=z.plate&&z.plate.front<=0,{stage}=w
    if(!stage&&!bare)return
    const r=sizeOf(w.spec)*(stage?1:.75)*max(1,13/scale),j=jolt[w.id]??0
    c.save();c.translate(x,-y);if(mirror&&kind!=='barrel')c.scale(-1,1);c.scale(r,r);c.lineCap='round';c.lineJoin='round'
    // What is only worn stays quiet, what fails has a dark ground of its own.
    if(stage){c.beginPath();c.arc(0,0,stage>1?1.55:1.2,0,2*PI);c.fillStyle=EDGE;c.globalAlpha=stage>1?.82:.45;c.fill();c.globalAlpha=1}
    c.beginPath();SIGNS[kind](c,g,j,f.drive.boost??0,w)
    const px=1/(r*scale)
    c.strokeStyle=EDGE;c.globalAlpha=stage?1:.5;c.lineWidth=3.6*px;c.stroke()
    c.strokeStyle=TONES[stage];c.globalAlpha=stage?1:.5;c.lineWidth=(stage>1?2.1:1.4)*px;c.stroke()
    c.restore()
  }

  // Every mech is drawn once for a size, and that takes a moment.
  function prepare(mech,to){
    const known=drafts.get(mech)
    if(known?.scale===to)return known.sheets
    const made=draft(mech,to);drafts.set(mech,{scale:to,sheets:made})
    return made
  }
  // A line from a sign to the words beside the figure.
  function lead({id,y,stage}){
    const [x0,y0]=find(id),r=sizeOf(f.works[id]?.spec??{})*1.55*scale*max(1,13/scale),end=node.width-round((SWING-.6)*scale),bend=min(end-6,max(x0+r+abs(y-y0)*.7,end-22)),a=atan2(y-y0,bend-x0)
    c.beginPath();c.moveTo(x0+cos(a)*r,y0+sin(a)*r);c.lineTo(bend,y);c.lineTo(end,y)
    const px=max(1,scale/15)
    c.strokeStyle=EDGE;c.globalAlpha=.5;c.lineWidth=3*px;c.stroke();c.strokeStyle=TONES[stage]??FOE;c.globalAlpha=.75;c.lineWidth=px;c.stroke();c.globalAlpha=1
  }
  // Where the sign of a piece, or the middle of a zone, is on the canvas, in pixels.
  function find(id){
    const w=f.works[id],s=!w&&sheets.filter(s=>s.zone===id).sort((a,b)=>b.w*b.h-a.w*a.h)[0]
    const [x,y]=w?place(pose[above(f.mech,w.spec.joint)],...signs(f.mech)[id]):s?place(pose[s.joint],s.x0+s.w/scale/2,s.y1-s.h/scale/2):[box.x,box.high/2]
    return [node.width/2+(box.x-x)*scale*(mirror?1:-1),node.height-(box.foot+y)*scale]
  }

  return {node,prepare,find,
    // The words beside the figure: [{id, y, stage}], with y in pixels of the canvas.
    point(list){told=list;seen=''},
    // The drawing of this mech at so many pixels a metre.
    seat(next,to){
      const same=f===next&&scale===to
      f=next
      if(same)return
      scale=to;falling=[];for(const k in jolt)delete jolt[k];for(const k in pose)delete pose[k]
      told=[];sheets=prepare(f.mech,to).map(s=>({...s}))
      const own=sheets.filter(shown),x0=min(...own.map(s=>s.x0)),x1=max(...own.map(s=>s.x0+s.w/to)),top=max(...own.map(s=>s.y1))
      // Room to lean and to let a plate drop.
      box={x:(x0+x1)/2,foot:.25,wide:x1-x0+2*SWING,high:max(top+.7,13.6)}
      node.width=round(box.wide*to);node.height=round(box.high*to)
      stand(null);seen='';draw()
    },
    // Its width and height in pixels, and how much of the width on each side is only there for arms that swing out.
    get size(){return [node.width,node.height,round((SWING-.6)*scale)]},
    event(e){
      if(!f||e.who!==f.id)return
      const shake=(id,n)=>{if(f.works[id]?.stage)jolt[id]=max(jolt[id]??0,n)}
      if(e.type==='hit')for(const w of f.inside(e.zone))shake(w.id,.8)
      if(e.type==='step')for(const k of ['hip.','knee.','ankle.'])shake(k+e.leg,.8)
      if(e.type==='land')for(const w of Object.values(f.works))if(/hip|knee|ankle/.test(w.spec.kind))shake(w.id,1)
      if(e.type==='fire'||e.type==='misfire'||e.type==='jam')for(const w of Object.values(f.works))if(w.spec.weapons?.includes(e.weapon)&&w.spec.kind==='feed')shake(w.id,1)
      if(e.type==='stutter')shake('reactor',1.4)
      // The plate falls off the drawing as it was, cracks and all.
      if(e.type==='breach'&&e.side==='front')for(const s of sheets)if(s.zone===e.zone&&s.front)falling.push({sheet:s,picture:armour(s,{front:.06,side:0,top:0}),time:0,way:falling.length%2?1:-1,middle:[s.x0+s.w/scale/2,s.y1-s.h/scale/2]})
    },
    // Draws only when something has moved or changed.
    update(dt){
      clock+=dt;since+=dt
      if(!f||since<TICK)return
      const moved=stand(since)*scale;let busy=falling.length>0
      for(const id in jolt)if(jolt[id]>.02){jolt[id]*=exp(-since*7);busy=true}else delete jolt[id]
      for(const e of falling)e.time+=since
      falling=falling.filter(e=>e.time<FALL)
      since=0
      let state=''
      for(const n in f.zones){const z=f.zones[n];state+=ceil(8*z.hp/z.max)+(f.stowed.has(n)?'s':'');if(z.plate)for(const s of SIDES)state+=ceil(12*z.plate[s]/(z.whole[s]||1))}
      for(const id in f.works)state+=round((f.strain.k[id]??0)*20)+'.'
      if(state===seen&&!busy&&moved<.35)return
      seen=state;draw()
      return true
    }
  }
}
