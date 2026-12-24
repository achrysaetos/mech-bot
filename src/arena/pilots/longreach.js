// Longreach 44 kneels, shoots once and leaves. The shot is seldom wrong. The time to get to it is while
// it runs to its next firing spot and while it gets back up from its knee. Each shot is meant for one
// thing: the gun that could answer, or the reactor.
import {Vector3} from 'three'
import {ambush} from './ambush.js'
import {drills, light, warned} from './drills.js'

const {abs,max,min}=Math
const LEAVE=24                           // metres to the target at which it gets up from its knee
// On its knee the first shot is the overcharge, and while that cools down the rifle fires plain ones.
const over=w=>!!w.spec.stance,rail=w=>w.spec.damage>=100
// A rival that stands still and does it no harm gets it closer, to where its wrist guns reach.
const spot=(s,p)=>{
  const last=p.nestAt,far=s.still&&s.pain<.02?46:64
  p.at=p.seek(({at,d,walk,line,wall})=>(line?1.2:0)+(wall?.15:0)-abs(d-far)/35-walk/55-(last&&last.distanceTo(at)<22?1:0))
}
// Whether the rifle has a line from down on the knee. The eye may still look over what is right in front of the muzzle.
const KNEE=.46
const free=p=>{
  const {f,foe,mind}=p,gun=p.kit.find(rail)
  if(!gun)return true
  const {at}=f.drive.bore(gun.spec.mounts[0])
  return p.sees(at.setY(f.drive.altitude+f.mech.height*KNEE),new Vector3(mind.pos.x,foe.mech.height*.5,mind.pos.z))
}
// It does not kneel for somebody who can be on top of it before the shot.
const room=(s,p)=>min(s.soon,s.d-1.5*p.mind.vel.length())>LEAVE+6
export const longreach={
  side:1,
  near:50,
  rush:false,
  hand:-1,
  likes:{breach:.2,cutter:.1,siege:.3},
  needs:['rail','legL','legR'],
  hunts:{barrel:1.4,feed:1.4,reactor:1.4},
  plans:{
    ...drills({near:50,cover:'Out of the glass.'}),
    // From one firing spot to the next, low and fast, with the light guns only. Without the rifle nothing else
    // marks a spot as used, and it would choose the one that it stands on.
    stalk:{hold:[2,6],say:'Changing windows.',want:()=>.5,
      begin:(s,p)=>{spot(s,p);if(!p.kit.some(rail))p.nestAt=p.at},done:s=>s.there<4,
      orders:(s,p)=>({at:p.at,pace:s.there>14?'run':'walk',leap:true,fire:light,heat:50})},
    // Out on one knee, one shot, and gone again while the rifle loads.
    corner:ambush({near:50,far:115,say:'One window, one shot.',main:rail,out:4,cap:60,brace:true,want:.84}),
    // On one knee. One breath, one shot, and a second one if nobody answers.
    nest:{hold:[3.4,6.2],say:'Holding my breath.',aim:['barrel','feed'],want:(s,p)=>s.seen&&s.d>34&&free(p)&&(s.ready>0||p.plan?.id==='nest')&&s.heat<70&&(s.there<5||s.d>50)&&room(s,p)?.66:0,
      begin:(s,p)=>{p.at=p.f.drive.pos.clone();p.nestAt=p.at},
      fail:(s,p)=>s.soon<LEAVE||s.lost>2||s.seen&&!free(p),done:s=>s.pain>.04,
      orders:(s,p)=>({at:p.at,pace:'still',brace:true,firm:true,main:rail,fire:warned(p,rail,1),heat:80})},
    // Everything into one round. It has to stand still for it for more than three seconds, so a good pilot
    // seldom does it in front of loaded guns.
    long:{hold:[3.8,6],say:'One round. Hold still.',aim:['reactor'],want:(s,p)=>s.seen&&s.d>38&&room(s,p)&&free(p)&&s.heat<32&&p.kit.some(w=>over(w)&&!w.clock)&&(s.open||s.dug||p.mind.vel.length()<4)?.86*(s.open?1:1-p.skill*.5*s.threat):0,
      begin:(s,p)=>{p.at=p.f.drive.pos.clone();p.nestAt=p.at},
      fail:(s,p)=>s.soon<LEAVE||s.seen&&!free(p),done:s=>s.heat>55,
      orders:(s,p)=>({at:p.at,pace:'still',brace:true,firm:true,call:true,fire:w=>over(w)&&warned(p,over,1.9)(w),heat:99})},
    // Too close for a rifle that long.
    fend:{hold:[2,4.5],say:'Too close.',want:s=>min(s.d,s.soon)<38&&s.seen?.95:0,done:s=>s.d>58,
      orders:(s,p)=>({band:[60,95],pace:'run',care:.8,side:.35*p.book.side,fire:w=>light(w)||s.open,heat:85})},
    // No more running.
    last:{own:true,hold:[6,12],say:'No more running.',want:(s,p)=>s.health<.25&&s.d>25&&!p.post(50,115)?.88:0,
      begin:(s,p)=>{p.at=p.seek(({d,walk,line,wall})=>(line?.6:0)+(wall?.8:0)-walk/25-max(0,45-d)/20)},
      orders:(s,p)=>({at:p.at,pace:s.there<4?'still':'run',brace:s.there<4,firm:s.there<4,heat:96})}
  }
}
