// Stiletto 05 waits for your big gun to go off, and then it is behind you. It circles to its own left,
// shows itself to draw the shot, dives in, and leaves the way it always leaves.
import {beside, behind, drills} from './drills.js'

const smg=w=>w.spec.slot==='primary',swarm=w=>w.spec.slot==='special'
export const stiletto={
  side:1,
  likes:{breach:.8,cutter:.4,siege:.3},
  needs:['wings','legL','legR'],
  plans:{
    ...drills({near:35,cover:'Cooling off.',veil:'Now you see me.'}),
    // Round and round at the edge of its range, always the same way.
    circle:{hold:[3,5.5],say:'Round we go.',want:()=>.5,
      orders:(s,p)=>({band:[26,42],pace:s.heat>65?'walk':'run',side:.8*p.book.side,care:.5,fire:w=>!swarm(w),heat:68})},
    // It walks into the open and waits for you to waste the shot.
    bait:{hold:[2.2,4],say:'Go on. Shoot.',want:s=>s.threat>.75&&s.d>30&&s.d<75&&s.seen&&s.heat<45?.66:0,done:s=>s.open||s.threat<.5,
      begin:(s,p)=>{p.side=-p.side;p.baits=(p.baits||0)+1},
      orders:(s,p)=>({band:[38,55],pace:'walk',side:.5*p.side,care:0,fire:w=>!smg(w)&&!swarm(w),heat:50})},
    // Your guns are empty, or you did not take the bait twice. It goes for your back.
    dive:{hold:[2,4],say:'Behind you.',want:(s,p)=>(s.seen||s.camps>1&&s.lost<3)&&s.d<70&&s.heat<55&&(s.open||s.threat<.45||s.camps>1||p.baits>1)?1:0,
      begin:(s,p)=>{p.baits=0},done:s=>s.heat>85||s.threat>.8&&s.behind<1.2&&s.d<30,
      orders:(s,p)=>s.d>22||s.behind<1.6?{at:behind(p,13),pace:'run',heat:97}:{band:[9,18],pace:'run',side:.6*p.book.side,care:0,heat:97}},
    // In and out. It leaves to the same side every time.
    away:{hold:[2,3.6],say:'Catch me.',want:(s,p)=>p.plan?.id==='dive'&&s.d<35?1.05:s.d<18&&s.threat>.6?.8:0,done:s=>s.d>48||s.lost>.8,
      begin:(s,p)=>{p.at=beside(p,s,p.book.side,55,.9)},
      orders:(s,p)=>({at:p.at,pace:'run',fire:w=>!swarm(w),heat:80,face:s.d>25?'way':undefined})},
    last:{own:true,hold:[4,8],say:'One more pass.',want:s=>s.health<.25?.8:0,
      orders:(s,p)=>({band:[10,20],pace:'run',side:.7*p.book.side,care:.1,heat:95})}
  }
}
