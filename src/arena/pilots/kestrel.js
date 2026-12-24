// Kestrel 07 trades. A patient soldier behind a shield: light guns first, the missile rack to make you
// move, and the rifle for where you end up. It steps out to its own left. The rifle goes for the arm that
// shoots at it, and once your armour is open somewhere, it comes round to that side.
import {ambush} from './ambush.js'
import {off} from './answers.js'
import {armed, beside, drills, opened, warned} from './drills.js'

const rack=w=>w.spec.place==='shoulders'&&w.spec.kind==='missile',rifle=w=>w.spec.place==='right',loaded=p=>p.kit.some(w=>rack(w)&&!w.clock)
// Fit to run: on its legs or on its thrusters.
const fit=s=>s.jets>.6||s.legs>.8
export const kestrel={
  side:1,
  near:30,
  hand:-1,
  likes:{breach:.75,cutter:.75,siege:.5},
  needs:['armR','shield'],
  hunts:{barrel:1.15,feed:1.1,shoulder:1.1,elbow:1.1},
  plans:{
    ...drills({near:30}),off,
    // Out from behind a corner with the rifle up, a few shots, and back.
    corner:ambush({near:40,far:80,say:'Working the corner.',main:rifle,out:3.6,cap:80}),
    // Walk square to you with the shield up, and trade shot for shot.
    trade:{hold:[3,6],say:'Eyes on you.',want:s=>s.seen?.5:.3,
      orders:(s,p)=>({band:[42,64],pace:'walk',side:.3*p.book.side,care:.3,fire:w=>!rack(w),heat:72,
        // With a hole in its front it keeps the shield up all the time.
        brace:s.seen&&(s.threat>.5||s.bare>.4)})},
    // It has lost you. Round the corner at a run, wide, with the rifle up.
    hunt:{hold:[2,5],say:s=>s.met?'Where did you go?':'Let us see you.',want:s=>s.lost>.8?.6:0,fail:s=>s.lost===0,
      orders:(s,p)=>({band:[36,56],pace:'run',side:.2*p.book.side,care:.2})},
    // It stops dead and lets the rack go. You dodge, and the rifle is already waiting there.
    drive:{fits:armed(rack),hold:[3.6,4.8],say:'Rack away. Run.',want:(s,p)=>loaded(p)&&s.heat<50&&s.d<75&&s.seen?.7:0,done:(s,p)=>!loaded(p),
      begin:(s,p)=>{p.at=p.f.drive.pos.clone()},
      orders:(s,p)=>({at:p.at,pace:'still',main:rack,fire:warned(p,rack,1.5),heat:94,firm:true,brace:true})},
    // You cannot hit back just now.
    punish:{hold:[1.8,3.5],say:'There. Now.',aim:['reactor','cooling'],want:s=>s.open&&s.seen&&s.d<65&&fit(s)?1.1:0,done:s=>!s.open,
      orders:(s,p)=>({band:[26,44],pace:'run',side:.1*p.book.side,care:.05,all:true,heat:97})},
    // The armour is open on a side that it cannot see from here.
    open:opened(.72),
    // Run round a machine that turns slowly, limps or has dug itself in. The guns are quiet on the way.
    flank:{hold:[2.5,5.5],aim:['cooling','thruster'],say:(s,p)=>p.side>0?'Coming round on my left.':'Coming round on my right.',
      want:s=>s.met&&s.lost<3&&s.behind<.9&&s.heat<55&&fit(s)&&(s.camps>1||s.dug||s.thick||s.lame>.4||s.seen&&s.still&&s.d>35)?.7:0,
      done:s=>s.behind>1.7||s.there<3,
      begin:(s,p)=>{p.side=p.random()<.75?p.book.side:-p.book.side;p.at=beside(p,s,p.side,40)},
      orders:(s,p)=>({at:p.at,pace:'run',show:-1,fire:w=>!rack(w),heat:62})},
    // Close in behind the shield and settle it.
    last:{own:true,hold:[5,10],say:'Then we finish it here.',want:s=>s.health<.25&&s.edge<.1?.76:0,
      orders:(s,p)=>({band:[26,42],pace:'walk',side:.1*p.book.side,care:.05,heat:92})}
  }
}
