// Broadside 12 walks at you. The rotary cannons run while it leans in, and nothing you do to it makes it
// step back. It is slow, it runs hot, and past 46 metres the cannons do not reach. So it takes what carries
// you away from it: thrusters and knees.
import {ambush} from './ambush.js'
import {drills, warned} from './drills.js'

const rotary=w=>w.spec.slot==='primary',pods=w=>w.spec.slot==='secondary',ripple=w=>w.spec.slot==='special'
export const broadside={
  side:-1,
  called:ripple,
  likes:{breach:.7,cutter:.7,siege:.4},
  needs:['armR','armL','pods'],
  hunts:{thruster:1.4,knee:1.4,hip:1.2},
  plans:{
    ...drills({near:35,cover:'Barrels are red. Wait for me.'}),
    // Straight at you, both cannons running, and rockets while you are too far away for them.
    advance:{hold:[3.5,7],say:'Walking you down.',want:s=>s.open||s.threat<.4||s.lame>.4?.85:.5,
      orders:(s,p)=>({band:[20,36],pace:s.d>52?'run':'walk',care:.05,side:.05*p.book.side,fire:w=>!pods(w)||s.d>42||s.heat<45||!p.kit.some(rotary),heat:88})},
    // Rockets from behind something solid, until you are out of breath.
    corner:ambush({near:36,far:70,say:'Rockets from here.',main:pods,out:3,cap:74}),
    // Rockets in small groups, beside you more than at you, while it closes the distance.
    pin:{hold:[2.5,5],say:'Keep your head down.',aim:['knee','hip','ankle'],want:s=>s.seen&&s.d>40&&s.heat<60?.62:0,done:s=>s.d<40,
      orders:(s,p)=>({band:[34,48],pace:s.d>58?'run':'walk',care:.2,side:.2*p.book.side,fire:w=>pods(w)||rotary(w),heat:80})},
    // Eighteen tubes. It plants its feet first.
    ripple:{hold:[2.8,4],say:'All tubes.',want:(s,p)=>s.seen&&s.d>14&&s.d<65&&s.heat<48&&p.kit.some(w=>ripple(w)&&!w.clock)?(s.open?1.1:.8):0,done:(s,p)=>!p.kit.some(w=>ripple(w)&&!w.clock&&w.phase==='ready'),
      begin:(s,p)=>{p.at=p.f.drive.pos.clone()},
      orders:(s,p)=>({at:p.at,pace:'still',firm:true,main:ripple,call:true,fire:warned(p,ripple,1),heat:98})},
    // Someone it cannot catch. It takes the middle and lets them come.
    hold:{hold:[3,6],say:'I can wait.',want:(s,p)=>s.d>55&&p.plan?.id==='advance'?.6:0,done:s=>s.d<40,
      begin:(s,p)=>{p.at=p.seek(({at,walk,wall})=>(wall?.4:0)-at.length()/60-walk/30)},
      orders:(s,p)=>({at:p.at,pace:'walk',fire:w=>!rotary(w),heat:60})},
    last:{own:true,hold:[5,10],say:'With me, then.',want:s=>s.health<.28?.9:0,
      orders:(s,p)=>({band:[16,30],pace:'run',care:0,side:0,heat:97})}
  }
}
