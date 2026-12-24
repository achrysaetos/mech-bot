// Fighting from behind a corner. It waits out of sight until its guns are loaded and cool, steps out,
// shoots, and is back before the answer comes. It does that three times at one corner, always to the
// same side, and then it goes somewhere else. Nobody hides from a target that does not shoot.
import {spots} from '../corners.js'
import {flat} from '../feet.js'
import {skips} from '../gunnery.js'

const TIMES=3,BLANK=1                    // turns at one corner, and turns without a shot after which it gives up
const CALM=12                            // seconds without a shot from the target
const EMPTY=1.2                          // seconds of loading that are worth a step back
//   near, far  metres to the target      main   the guns that it steps out for
//   out        most seconds in the open  cap    the heat that it goes back at
//   brace      takes its stance out there
export const ambush=({near,far,say,main,out=3,cap=72,brace=false,want=.82,fire=()=>true})=>{
  // Has it done what it came out for, or is it time to come out?
  const back=(n,s,guns,since)=>since>out||since>.6&&(n.fired&&guns.every(w=>w.phase==='ready'&&w.clock>EMPTY)||s.heat>cap||s.pain>n.pain+.12)
  const go=(p,s,guns,since)=>s.there<3.5&&(since>6||since>1&&!p.vent&&s.heat<cap*.55&&s.pain<.2&&guns.length>0&&guns.every(w=>w.phase!=='ready'||w.clock<.25))
  // One turn is all it gets from somebody who shoots over the wall.
  const over=(s,p)=>!p.nook.open&&(p.nook.times>=(s.over?1:TIMES)||p.nook.blank>=BLANK),lost=(s,p)=>s.d<near*.65||p.nook.lost>.8
  return {
    hold:[3,14],say,done:over,fail:lost,
    want:(s,p)=>{
      if(s.calm>CALM||!p.kit.some(w=>main(w,p)||w.id===p.borrowed?.id))return 0
      // Once it is there it stays for its turns, unless something better than good comes up.
      if(p.nook&&!over(s,p)&&!lost(s,p)&&p.battle.time-p.plan.since<p.plan.most)return .82
      const reach=p.borrowed?p.f.weapons[p.borrowed.id].spec.range:Math.min(far,Math.max(...p.kit.filter(w=>main(w,p)).map(w=>w.spec.range))),post=reach>=near*1.4&&s.met&&s.lost<2&&s.d>near*.9&&s.d<far*1.25&&p.post(near,far)
      // With its armour open it would rather not stand in the open.
      return post?want+(s.pain>.1?.1:0)+.12*s.bare-Math.max(0,flat(post.hide,p.f.drive.pos)-8)/140:0
    },
    begin:(s,p)=>{p.nook={...p.post(near,far),open:false,since:p.battle.time,pain:0,fired:false,times:0,blank:0,lost:0};p.at=p.nook.hide},
    orders:(s,p)=>{
      const {nook:n,battle}=p,cover=battle.solids.find(c=>c.id===n.cover),now=cover&&spots(p,cover,n.side)
      const mine=w=>main(w,p)||w.id===p.borrowed?.id,guns=p.kit.filter(w=>mine(w)&&!skips(p.f,w)),since=battle.time-n.since
      // The cover is gone, or somebody came round it.
      n.lost=now&&(n.open||!s.seen||since<1.5||s.there>4)?0:n.lost+.1
      if(now)Object.assign(n,now)
      // With the target in view it plants its feet. The spot moves on with the target, and who follows it never aims.
      n.set=n.open&&s.seen&&(n.set||s.there<2.5)
      if(n.open)n.fired||=guns.some(w=>w.phase!=='ready'||w.clock>.4)
      if(n.open?back(n,s,guns,since):go(p,s,guns,since)){
        if(n.open){n.times++;n.blank+=!n.fired;p.left=n.cover}
        Object.assign(n,{open:!n.open,since:battle.time,pain:s.pain,fired:false})
      }
      p.at=n.open?n.out:n.hide
      return n.open?{at:p.at,pace:n.set?'still':'run',step:true,main:mine,fire,heat:cap+12,brace:brace&&n.set,firm:brace&&n.set,home:n.hide}
        :{at:p.at,pace:'run',step:true,show:-1,fire,heat:cap*.8}
    }
  }
}
