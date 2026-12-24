// Thunderhead 60 digs in. It picks its ground early, with steel at its back and a long view, and stays
// there while the howitzers work. It is slow to give up a place, and helpless on the way to the next.
// It shoots at your feet: a shell that bursts there takes the legs, and who cannot walk cannot come close.
import {ambush} from './ambush.js'
import {drills} from './drills.js'

const {max,min}=Math
const howitzer=w=>w.spec.kind==='shell'&&w.spec.splash>3&&!w.spec.lob,mortar=w=>!!w.spec.lob
// Ground worth digging in on: a clear line, room to the target, a wall behind, and not where it just stood.
const ground=p=>{
  const last=p.dugAt
  p.at=p.seek(({at,d,walk,line,wall})=>(line?1:0)+(wall?.45:0)-max(0,58-d)/18-max(0,d-90)/30-walk/40-(last&&last.distanceTo(at)<14?.6:0))
}
export const thunderhead={
  side:-1,
  near:40,
  rush:{from:24,say:'Too close. For you.'},
  likes:{breach:.25,cutter:.2,siege:.8},
  needs:['gunR','gunL','armR'],
  hunts:{knee:1.2,ankle:1.1,gyro:1.2},
  plans:{
    ...drills({near:40,hot:98,cover:'Letting her breathe.'}),
    move:{hold:[2,6],say:'Moving to new ground.',want:s=>(s.d<38?.7:.5)*(.6+.4*max(s.legs,s.jets)),
      begin:(s,p)=>ground(p),
      done:s=>s.there<4&&s.d>38,
      orders:(s,p)=>({at:p.at,pace:s.there>18?'run':'walk',fire:w=>!mortar(w)||s.d>35,heat:70})},
    // Out, spades down, both howitzers, and back behind the steel while they load.
    corner:ambush({near:45,far:100,say:'Loading behind the steel.',main:howitzer,out:4.5,cap:80,brace:true,want:.74}),
    // Spades down, and both howitzers in turn. It gives up the place when you are round its side.
    dig:{hold:[4,9],say:'Digging in.',aim:['knee','hip','ankle'],
      // With bad legs it digs in where it stands.
      want:s=>s.seen&&s.d>34&&s.behind<2&&(s.there<5||s.d>42||s.legs<.7)?.64+.15*(1-s.legs):0,
      begin:(s,p)=>{p.at=p.f.drive.pos.clone();p.dugAt=p.at},
      fail:s=>s.lost>1.6||s.d<26||s.beside>1.3,done:s=>s.pain>.35,
      orders:(s,p)=>({at:p.at,pace:'still',brace:true,firm:true,main:howitzer,fire:w=>!mortar(w)||s.still,heat:96})},
    // You went behind steel. It knows where. Concrete it shoots away instead.
    shell:{hold:[2.5,5],say:'I know where you are.',want:(s,p)=>p.kit.some(w=>howitzer(w)||mortar(w))&&s.hid&&s.lost>(s.camps>1?.3:.8)&&s.lost<8&&s.heat<55?(p.wall()?.6:.8):0,done:s=>s.lost===0,
      begin:(s,p)=>{p.at=p.f.drive.pos.clone()},
      orders:(s,p)=>({at:p.at,pace:'still',brace:true,firm:true,blind:true,fire:w=>howitzer(w)||mortar(w),heat:88})},
    // Someone got close. Back away behind the small guns.
    shove:{hold:[2.4,4.5],say:'Get off me.',want:s=>min(s.d,s.soon+6)<32&&s.seen?.95:0,done:s=>s.d>50,
      orders:(s,p)=>({band:[50,80],pace:'run',care:.6,side:.15*p.book.side,heat:90})},
    // Nothing can get behind a machine with its back to a tower.
    last:{own:true,hold:[6,14],say:'Come and get me.',want:(s,p)=>s.health<.3&&!p.post(45,100)?.9:0,
      begin:(s,p)=>{p.at=p.seek(({d,walk,line,wall})=>(wall?1:0)+(line?.3:0)-walk/22-max(0,30-d)/20)},
      orders:(s,p)=>({at:p.at,pace:s.there<4?'still':'run',brace:s.there<4,firm:s.there<4,main:howitzer,heat:96})}
  }
}
