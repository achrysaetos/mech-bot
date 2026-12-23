// The lift truck of a crew, the tackle that parts hang from, and how they move. +Z is ahead, metres.
import {Euler, Matrix4, Quaternion, Vector3} from 'three'
import {O} from '../../mech/forge.js'
import {piece, Many} from './drawing.js'

const {min,max,sin,cos,hypot,atan2,asin,PI}=Math
const box=(f,mat,p,w,h,d,c=.05,b=.02)=>f.pad(mat,p,w,h,d,c,b)
const TURRET=[0,1.25,-1.1],PIVOT=[0,2.45,-1.1],SHORT=6.3,LONG=16.4,AXLES=[2.45,-1.45,-2.7]

function truck(f){
  for(const s of [-1,1]){
    box(f,'dark',[s*.46,.78,-.05],.2,.34,6.9,.03,.012)
    // Tool lockers under the deck, with handles.
    for(const [z,w] of [[.55,1.35],[-.45,.5]]){box(f,'paint',[s*1.02,.74,z],.44,.56,w,.04,.016);box(f,'gap',[s*1.245,.74,z],.012,.5,w-.08,.02,.002);box(f,'paint',[s*1.25,.74,z],.02,.46,w-.12,.03,.006);box(f,'chrome',[s*1.275,.86,z],.03,.05,.2,.01,.006)}
    // Mudguards.
    for(const z of AXLES)f.plate('dark','x',[[z-.74,.98],[z-.6,1.2],[z+.6,1.2],[z+.74,.98],[z+.68,.96],[z+.56,1.12],[z-.56,1.12],[z-.68,.96]],s*1.24-.24,s*1.24+.02,.008)
    box(f,'ivory',[s*1.262,1.2,-1.2],.012,.07,4.1,.005,.002)
  }
  for(const z of AXLES){f.link('iron',[-1,.56,z],[1,.56,z],.09);box(f,'iron',[0,.56,z],.42,.36,.44,.1,.03)}
  box(f,'paint',[0,1.13,-1.15],2.5,.2,4.9,.04,.02)
  box(f,'steel',[0,1.245,-1.15],2.3,.03,4.7,.03,.006)
  // Half a cab: the boom lies beside it on the road.
  const cab=[[1.75,.62],[3.62,.62],[3.7,1.55],[3.3,2.62],[3.1,2.72],[1.75,2.72]]
  f.plate('paint','x',cab,.3,1.26,.05)
  f.plate('glass','x',[[3.2,1.6],[3.715,1.6],[3.33,2.58],[3.1,2.58]],.38,1.18,.012)
  f.plate('glass','x',[[2.2,1.66],[3.42,1.66],[3.12,2.54],[2.2,2.54]],1.2,1.272,.008);f.plate('glass','x',[[2.2,1.66],[3.42,1.66],[3.12,2.54],[2.2,2.54]],.288,.36,.008)
  f.plate('gap','x',[[2.1,.72],[2.13,.72],[2.13,2.6],[2.1,2.6]],1.2,1.268,.002);box(f,'chrome',[1.275,1.5,2.32],.03,.05,.18,.01,.006)
  box(f,'dark',[1.47,2.05,3.42],.2,.44,.12,.04,.02);f.link('iron',[1.24,2.2,3.4],[1.46,2.15,3.42],.02)
  box(f,'dark',[-.52,1.02,2.7],1.3,.5,1.9,.08,.03);box(f,'steel',[-.52,1.285,2.7],1.2,.03,1.8,.03,.006)
  // The cradle that carries the boom on the road.
  for(const s of [-1,1])f.plate('dark','z',[[-.12+s*.52,1.2],[.12+s*.52,1.2],[.06+s*.42,2.06],[-.06+s*.42,2.06]],2.95,3.1,.01)
  box(f,'rubber',[0,2.06,3.02],1,.09,.2,.02,.01)
  box(f,'dark',[0,.72,3.72],2.5,.46,.24,.09,.03);for(let i=0;i<9;i++)f.at([-1.08+i*.27,.72,3.846]).slash(0,0,0,.1,.3,i%2?'black':'ivory')
  for(const s of [-1,1]){box(f,'iron',[s*.98,.78,3.84],.34,.24,.06,.04,.012);box(f,'lamp',[s*.98,.78,3.875],.26,.14,.02,.03,.004);f.disk('beacon',[s*.7,.95,3.85],'z',.05,.03,.006,14)}
  f.turn('dark',[.78,2.72,2.5],'y',[[.16,0],[.16,.05],[.12,.06]],20);f.turn('beacon',[.78,2.78,2.5],'y',[[.1,0],[.1,.12],[.07,.17],[0,.18]],20)
  // Generator, gas and the hose reel at the back.
  const g=f.at([-.62,1.68,-3.02]);box(g,'pale',O,1.05,.86,.96,.08,.03);g.face([-.53,0,0],'x',-1).grille(O,.7,.56,6,'dark');g.face([0,.05,-.49],'z',-1).grille(O,.7,.5,6,'dark')
  g.link('steel',[.3,.4,.1],[.3,.86,.1],.05);g.link('iron',[.3,.8,.1],[.3,1.02,.02],.06)
  for(let i=0;i<3;i++){const x=.32+i*.33;f.turn(i===1?'red':'bottle',[x,1.26,-3.28],'y',[[.13,0],[.14,.04],[.14,1.05],[.1,1.18],[.05,1.24]],20);f.turn('chrome',[x,2.5,-3.28],'y',[[.04,0],[.04,.1],[.02,.12]],10)}
  box(f,'iron',[.65,1.95,-3.28],1.06,.07,.36,.03,.012)
  const r=f.at([.62,1.72,-2.72]);for(const s of [-1,1])r.hoop('steel',[s*.42,0,0],'x',.42,.35,.03);r.link('rubber',[-.4,0,0],[.4,0,0],.33);for(let i=0;i<9;i++)r.hoop('rubber',[-.36+i*.09,0,0],'x',.36,.3,.075,.02,22)
  box(f,'dark',[0,.8,-3.62],2.5,.34,.14,.05,.02);for(const s of [-1,1]){box(f,'tail',[s*1.05,.84,-3.7],.24,.1,.03,.02,.004);box(f,'red',[s*.7,.84,-3.7],.3,.14,.02,.02,.004)}
  for(const s of [-1,1])for(const y of [.55,.8,1.05])f.link('chrome',[s*1.2-.02,y,-3.5],[s*1.2-.02,y,-3.2],.015)
}
function wheel(f){
  f.turn('rubber',O,'x',[[.3,-.2],[.44,-.215],[.53,-.2],[.565,-.15],[.57,0],[.565,.15],[.53,.2],[.44,.215],[.3,.2]],40)
  for(let i=0;i<26;i++)for(const s of [-1,1])box(f.at(O,[(i+(s>0?.5:0))/26*2*PI,0,0]),'rubber',[s*.085,.568,0],.13,.035,.075,.01,.004)
  for(const s of [-1,1]){f.turn('pale',O,'x',[[.32,s*.19],[.29,s*.2],[.24,s*.12],[.16,s*.12],[.14,s*.2],[0,s*.2]].sort((a,b)=>s*(b[0]-a[0])),28);for(let i=0;i<8;i++)f.disk('steel',[s*.13,.2*cos(i*PI/4),.2*sin(i*PI/4)],'x',.026,.05,.005,6)}
}
function leg(f){box(f,'paint',[-.35,.86,0],1.1,.2,.2,.03,.012);box(f,'dark',[.24,.86,0],.24,.56,.26,.04,.016);f.link('steel',[.24,.62,0],[.24,1.22,0],.08)}
function foot(f){f.link('chrome',[0,.05,0],[0,.8,0],.055);f.turn('iron',O,'y',[[.3,0],[.3,.05],[.12,.1],[.08,.16]],20)}
function turret(f){
  f.turn('dark',O,'y',[[.86,0],[.86,.1],[.78,.13]],40);f.turn('steel',O,'y',[[.7,.12],[.7,.2]],36)
  box(f,'paint',[0,.24,-.1],1.36,.12,1.7,.12,.02)
  for(const s of [-1,1]){
    f.plate('paint','x',[[-1.02,.2],[.55,.2],[.42,.8],[.16,1.32],[-.16,1.36],[-.5,1.06],[-1.02,1]],s*.47-.06,s*.47+.06,.016)
    f.disk('steel',[s*.56,1.2,0],'x',.13,.08,.012,24);f.at([s*.535,.62,-.42],[0,s*PI/2,0]).slash(-.2,0,0,.07,.3,'ivory',4)
  }
  box(f,'dark',[0,.68,-1.16],1.24,.86,.42,.14,.04);box(f,'ivory',[0,.98,-1.375],.8,.05,.012,.01,.002)
  f.link('iron',[-.4,.42,.42],[.4,.42,.42],.06)
}
const beam=(f,mat,w,h,from,to,wrap)=>{
  box(f,mat,[0,0,(from+to)/2],w,h,to-from,.07,.018)
  if(wrap)box(f,'dark',[0,0,to-.1],w+.12,h+.12,.24,.08,.02)
}
function boom1(f){
  beam(f,'paint',.54,.64,-.42,6,true)
  for(const s of [-1,1]){f.disk('steel',[s*.29,0,0],'x',.17,.05,.01,24);f.at([s*.272,.02,3.3],[0,s*PI/2,0]).code(0,0,0,.3,'black','07');box(f,'black',[s*.272,0,4.75],.008,.5,.22,.01,.001);box(f,'black',[s*.272,0,5.2],.008,.5,.22,.01,.001)}
  // The chain that carries the hoses, on top.
  for(let i=0;i<22;i++)box(f,'iron',[.1,.37,.3+i*.25],.2,.09,.22,.02,.008)
  f.link('iron',[-.16,-.42,1.7],[.16,-.42,1.7],.07);box(f,'dark',[0,-.36,1.7],.24,.14,.34,.03,.01)
  f.hose('rubber',[[-.2,.36,-.2],[-.18,.38,.6],[-.18,.37,3],[-.18,.37,5.6]],.028)
}
const boom2=f=>beam(f,'pale',.42,.5,0,5.7,true),boom3=f=>{beam(f,'steel',.3,.37,0,5.5);box(f,'dark',[0,0,5.42],.38,.46,.26,.06,.02)}
const barrel=f=>{f.link('dark',[0,0,0],[0,0,1.1],.11);f.hoop('steel',[0,0,1.08],'z',.125,.07,.08)},rod=f=>{f.link('chrome',[0,0,-1.15],[0,0,0],.065);f.disk('dark',O,'x',.11,.2,.02,18)}
// The mount is the origin: the end of the boom, at the back of the floor.
function basket(f){
  const w=2.2,d=1.15,z=.42,y=-.42
  f.disk('steel',[0,0,.12],'y',.17,.5,.02,20);box(f,'dark',[0,-.2,.26],.34,.5,.34,.05,.02)
  box(f,'steel',[0,y,z+d/2],w,.07,d,.03,.012);for(let i=0;i<9;i++)box(f,'iron',[-w/2+.15+i*(w-.3)/8,y+.04,z+d/2],.03,.02,d-.1,.004,.002)
  for(const x of [-w/2,w/2])for(const q of [z+.03,z+d-.03])f.link('paint',[x,y,q],[x,y+1.08,q],.026)
  for(const h of [.55,1.08]){
    for(const q of [z+.03,z+d-.03])f.link('paint',[-w/2,y+h,q],[w/2,y+h,q],.024)
    for(const x of [-w/2,w/2])f.link('paint',[x,y+h,z+.03],[x,y+h,z+d-.03],.024)
  }
  for(const q of [z+.02,z+d-.02])box(f,'paint',[0,y+.11,q],w,.16,.02,.01,.004)
  for(let i=0;i<7;i++)f.at([-.9+i*.3,y+.11,z+d-.008]).slash(0,0,0,.08,.13,'black')
  box(f,'pale',[-.72,y+.32,z+.32],.5,.56,.42,.05,.02);box(f,'dark',[-.72,y+.62,z+.32],.4,.04,.32,.03,.008)
  f.turn('red',[.88,y+.04,z+.22],'y',[[.1,0],[.1,.66],[.06,.76],[.03,.8]],18)
  box(f,'dark',[.35,y+1.05,z+.08],.44,.2,.2,.03,.012)
  // Work lights on the corners look where the work is.
  for(const s of [-1,1]){f.link('iron',[s*w/2,y+1.08,z+d-.03],[s*w/2,y+1.62,z+d-.03],.022);const l=f.at([s*w/2,y+1.68,z+d],[-.2,-s*.25,0]);box(l,'iron',O,.36,.24,.14,.03,.012);box(l,'lamp',[0,0,.075],.3,.18,.01,.02,.003)}
}
function hook(f){
  box(f,'paint',[0,.62,0],.62,.86,.34,.16,.03);for(const s of [-1,1])f.disk('steel',[s*.19,.8,0],'x',.36,.08,.02,28)
  for(let i=0;i<4;i++)f.at([-.21+i*.14,.5,.176]).slash(0,0,0,.05,.4,'black')
  f.link('steel',[0,.24,0],[0,.02,0],.09);f.hoop('steel',[0,-.14,0],'x',.2,.11,.1)
}
const hose=f=>f.link('rubber',[0,0,-.04],[0,0,1.04],1,.0001,8),arc=f=>f.turn('arc',O,'y',[[0,-1],[.7,-.7],[1,0],[.7,.7],[0,1]],10)
const PIECES={hose,arc,truck,wheel,leg,foot,turret,boom1,boom2,boom3,barrel,rod,basket,hook,rope:f=>f.link('iron',[0,0,0],[0,0,1],1,.0001,6)}

const UP=new Vector3(0,1,0),FORE=new Vector3(0,0,1),SIZE=new Vector3(1,1,1),q1=new Quaternion(),q2=new Quaternion(),v=new Vector3(),w=new Vector3(),m1=new Matrix4(),m2=new Matrix4(),e=new Euler()
const local=(x,y,z,rx=0,ry=0,rz=0)=>m2.compose(v.set(x,y,z),q2.setFromEuler(e.set(rx,ry,rz,'YXZ')),SIZE)

export function machines({root,look,trucks=4}){
  const many=Object.fromEntries(Object.entries({truck:1,wheel:6,leg:4,foot:4,turret:1,boom1:1,boom2:1,boom3:1,barrel:1,rod:1,basket:1,hook:1,rope:8,hose:14,arc:1}).map(([name,n])=>[name,new Many(root,piece(name,PIECES[name]),look,n*trucks)]))
  const line=(from,to,r,name='rope')=>{
    w.copy(to).sub(from);const long=w.length()
    many[name].put(m1.compose(from,q1.setFromUnitVectors(FORE,w.divideScalar(long||1)),v.set(r,r,long)))
  }
  return {
    start(){for(const m of Object.values(many))m.start()},
    draw(t){
      const at=t.matrix,put=(name,...p)=>many[name].put(m1.multiplyMatrices(at,local(...p)))
      put('truck',0,t.lift,0,t.pitch,0,t.roll)
      for(const z of AXLES)for(const s of [-1,1])put('wheel',s*1.02,.57,z,t.rolled/.57,z>0?t.steer:0,s<0?PI:0)
      for(const s of [-1,1])for(const z of [1.35,-3.05]){put('leg',s*(1.05+t.legs*.85),0,z,0,s<0?PI:0);put('foot',s*(1.29+t.legs*.85),.34*(1-Math.max(0,t.legs*2-1)),z)}
      put('turret',TURRET[0],TURRET[1]+t.lift,TURRET[2],0,t.yaw)
      const arm=t.arm.multiplyMatrices(at,m2.compose(v.set(PIVOT[0],PIVOT[1]+t.lift,PIVOT[2]),q2.setFromEuler(e.set(-t.rise,t.yaw,0,'YXZ')),SIZE)),out=(t.long-SHORT)/2
      const on=(name,z)=>many[name].put(m1.multiplyMatrices(arm,local(0,0,z)))
      on('boom1',0);on('boom2',.55+out);on('boom3',.8+out*2)
      // The ram that lifts it.
      const low=new Vector3(0,TURRET[1]+t.lift+.42,TURRET[2]).add(v.set(0,0,.42).applyAxisAngle(UP,t.yaw)).applyMatrix4(at),high=new Vector3(0,-.42,1.7).applyMatrix4(arm)
      w.copy(high).sub(low).normalize();q1.setFromUnitVectors(FORE,w);many.barrel.put(m1.compose(low,q1,SIZE));many.rod.put(m1.compose(high,q1,SIZE))
      many.basket.put(m1.compose(t.tip,q1.setFromAxisAngle(UP,t.face),SIZE))
    },
    hook(at,yaw=0){many.hook.put(m1.compose(at,q1.setFromAxisAngle(UP,yaw),SIZE))},
    line,
    // The white point of a welding torch.
    arc(at,size){many.arc.put(m1.compose(at,q1.identity(),w.setScalar(size)))},
    // A hose from a reel to a hand or a port: down to the floor, along it in a lazy bend, and up again.
    hose(from,to,side=1,parts=24){
      const across=to.clone().sub(from).setY(0),far=across.length();across.set(across.z,0,-across.x).multiplyScalar(side*.11)
      let a=from
      for(let i=1;i<=parts;i++){
        const k=i/parts,b=new Vector3().lerpVectors(from,to,k).addScaledVector(across,sin(k*PI)*(1+.5*sin(k*7)))
        b.y=max(.06,from.y*max(0,1-k*far/1.3)**2+to.y*max(0,1-(1-k)*far/1.1)**2)
        line(a,b,.05,'hose');a=b
      }
    },
    dispose(){for(const m of Object.values(many))m.dispose()}
  }
}

const ease=k=>{k=min(1,max(0,k));return k*k*(3-2*k)}
// A truck drives in on a curve, puts its feet down, and lifts its basket to where the work is.
export class Truck{
  // `path` runs from where it comes from to where it works: [x,z,yaw] twice.
  constructor(path){
    this.path=path;this.matrix=new Matrix4();this.arm=new Matrix4();this.tip=new Vector3();this.want=new Vector3();this.speed=new Vector3()
    this.reset()
  }
  reset(){
    Object.assign(this,{u:0,v:8,rolled:0,steer:0,legs:0,pitch:0,dip:0,roll:0,lift:0,yaw:0,rise:0,long:SHORT,face:0,goal:null,away:false,on:0})
    this.place();this.stow(this.tip);this.speed.set(0,0,0);this.solve(0)
  }
  place(){
    const [[x0,z0,a0],[x1,z1,a1]]=this.path,u=this.u,far=hypot(x1-x0,z1-z0),h=[2*u**3-3*u*u+1,u**3-2*u*u+u,3*u*u-2*u**3,u**3-u*u],d=[6*u*u-6*u,3*u*u-4*u+1,6*u-6*u*u,3*u*u-2*u]
    const mixed=(k,p0,t0,p1,t1)=>k[0]*p0+k[1]*t0*far+k[2]*p1+k[3]*t1*far
    this.x=mixed(h,x0,sin(a0),x1,sin(a1));this.z=mixed(h,z0,cos(a0),z1,cos(a1))
    const dx=mixed(d,x0,sin(a0),x1,sin(a1)),dz=mixed(d,z0,cos(a0),z1,cos(a1)),was=this.head
    this.head=atan2(dx,dz);this.pace=hypot(dx,dz)
    this.steer=was===undefined?0:max(-.5,min(.5,this.steer*.8+(this.head-was)*6))
    this.matrix.compose(v.set(this.x,0,this.z),q1.setFromAxisAngle(UP,this.head),SIZE)
  }
  // Where the basket hangs on the road: over the nose.
  stow(out){return out.set(0,PIVOT[1]-.04,PIVOT[2]+SHORT).applyMatrix4(this.matrix)}
  get there(){return this.u>=1&&this.legs>=1}
  // Send the basket to a mount point in the world, or home with null. `face` is the way it looks.
  reach(goal,face){this.goal=goal;if(goal)this.facing=face}
  step(dt){
    // It stops in time, and the nose dips when it does.
    const go=this.away?-1:1,left=(this.away?this.u:1-this.u)*this.pace,most=this.away?5.5:9,still=!this.away||this.legs<=0
    const want=still?go*min(most,Math.sqrt(2*6.5*max(0,left))):0,a=max(-9,min(6.5,(want-this.v)/dt));this.v+=a*dt
    if(this.v){this.u=min(1,max(0,this.u+this.v*dt/this.pace));this.rolled+=this.v*dt;this.place()}
    if(!this.away&&this.u>=.999&&Math.abs(this.v)<.12){this.u=1;this.v=0}
    this.dip+=(-a*.0042-this.pitch)*70*dt-this.dip*6*dt;this.pitch+=this.dip*dt
    const parked=this.u>=1&&!this.away
    this.legs=min(1,max(0,this.legs+(parked?1.7:-2.4)*dt));this.lift=.05*max(0,this.legs*2-1)
    // The basket swings out only when it stands firm, and never faster than its rams can push.
    const home=!this.goal||!this.there&&!this.on
    if(!home)this.on=1
    home?this.stow(this.want):this.want.copy(this.goal)
    if(home&&this.tip.distanceTo(this.want)<.3||!this.on){this.tip.copy(this.stow(this.want));this.speed.set(0,0,0);this.on=0}
    else{
      w.copy(this.want).sub(this.tip);const d=w.length(),top=home?7:4.6
      w.multiplyScalar(min(top,Math.sqrt(2*3.4*d))/max(d,1e-6)).sub(this.speed).clampLength(0,dt*(home?14:7));this.speed.add(w)
      this.tip.addScaledVector(this.speed,dt)
      // Never through the floor, and never nearer than the boom is short.
      this.tip.y=max(this.tip.y,1.4)
      w.set(PIVOT[0],PIVOT[1]+this.lift,PIVOT[2]).applyMatrix4(this.matrix);v.copy(this.tip).sub(w)
      const near=v.length();if(near<SHORT)this.tip.copy(w).addScaledVector(v,SHORT/near)
    }
    const face=home?this.head:this.facing;this.face+=atan2(sin(face-this.face),cos(face-this.face))*(1-Math.exp(-dt*3))
    this.solve()
  }
  // The angles of the boom for where the basket is.
  solve(){
    w.copy(this.tip).applyMatrix4(m1.copy(this.matrix).invert()).sub(v.set(PIVOT[0],PIVOT[1]+this.lift,PIVOT[2]))
    const long=w.length();this.yaw=atan2(w.x,w.z);this.rise=asin(w.y/long);this.long=min(LONG,max(SHORT,long))
  }
}
export {ease}
