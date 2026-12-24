// Stiletto 05 waits for your big gun to go off, and then it is behind you. It circles to its own left,
// shows itself to draw the shot, dives in, and leaves the way it always leaves. What it wants is on your back:
// the radiator and the thrusters. With bad thrusters of its own it stops diving and fights like everybody else.
import {pace} from '../feet.js'
import {beside, behind, drills, opened} from './drills.js'

// Teasing and running only work on a machine that cannot keep up.
const quicker=p=>pace(p.f).run>pace(p.foe).run*1.05
const smg=w=>!!w.spec.hand,swarm=w=>w.spec.place==='shoulders'&&w.spec.kind==='missile'
export const stiletto={
  side:1,
  near:35,
  rush:false,
  likes:{breach:.5,cutter:.6,siege:.25},
  needs:['legL','legR','wings'],
  hunts:{cooling:1.6,thruster:1.4},
  plans:{
    // The walk to a rack costs it more than the gun gives, so it takes only what lies on its way.
    ...drills({near:35,hot:86,far:18,cover:'Cooling off.',veil:'Now you see me.'}),
    // Round and round, too close for a long gun, always the same way.
    circle:{hold:[3,5.5],say:'Round we go.',want:()=>.5,
      orders:(s,p)=>({band:[12,24],pace:s.d>30&&s.heat<70||s.heat<35?'run':'walk',side:.7*p.book.side,care:.1,heat:90})},
    // It walks into the open and waits for you to waste the shot.
    bait:{hold:[2.2,4],say:'Go on. Shoot.',want:(s,p)=>s.threat>.75&&s.d>34&&s.d<75&&s.seen&&s.heat<45&&!p.baits&&quicker(p)?.66:0,done:s=>s.open||s.threat<.5,
      begin:(s,p)=>{p.side=-p.side;p.baits=(p.baits||0)+1},
      orders:(s,p)=>({band:[38,55],pace:'walk',side:.5*p.side,care:0,fire:w=>!smg(w)&&!swarm(w),heat:50})},
    // Your guns are empty, or you did not take the bait. It goes for your back.
    dive:{hold:[2,4],say:'Behind you.',aim:['cooling','thruster','gyro'],want:(s,p)=>(s.seen||s.camps>1&&s.lost<3)&&s.d<70&&s.heat<55&&(s.open||s.camps>1||quicker(p)&&(s.threat<.45||p.baits>0||s.lame>.4))?1:0,
      begin:(s,p)=>{p.baits=0},done:s=>s.heat>85||s.threat>.8&&s.behind<1.2&&s.d<30,
      orders:(s,p)=>s.d>22||s.behind<1.6?{at:behind(p,13),pace:'run',leap:true,heat:97}:{band:[9,18],pace:s.heat>60?'walk':'run',side:.6*p.book.side,care:0,close:true,all:true,heat:97}},
    // Your armour is open somewhere. It comes round to that side.
    open:opened(.86),
    // In and out. It leaves to the same side every time.
    away:{hold:[2,3.6],say:'Catch me.',want:(s,p)=>p.plan?.id==='dive'&&s.d<35&&(s.heat>80||s.pain>.2)&&quicker(p)?1.05:0,done:s=>s.d>48||s.lost>.8,
      begin:(s,p)=>{p.at=beside(p,s,p.book.side,55,.9)},
      orders:(s,p)=>({at:p.at,pace:'run',fire:w=>!swarm(w),heat:80,face:s.d>25?'way':undefined})},
    last:{own:true,hold:[4,8],say:'One more pass.',want:s=>s.health<.25?.8:0,
      orders:(s,p)=>({band:[10,20],pace:s.heat>50?'walk':'run',side:.7*p.book.side,care:.1,heat:95})}
  }
}
