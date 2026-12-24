// Three limpet charges on a throwing wheel. Each holds on to its dish with the same three claws that it later bites
// into a wall with. The wheel whips round by a third and slings the top one off, so the next one is up at once.
// Frame of the seat: the origin is where the arm leaves the body, and the wheel turns about x at the end of it, its
// top going forwards. The arm has a long root towards -x, so that it always starts inside the body.
import {O, PI, pipe, slab, stud, ringOf, far} from '../../../arsenal/gunsmith.js'

export const HUB=[.34,0,0],ARM=.5,THIRD=2*PI/3
const R=.365,DISH=.27                                    // radius of a charge, and of the dish that it sits on
// Where the charges sit on the wheel, the last one on top: that one goes first.
export const PLACES=[-2,-1,0].map(k=>({at:[HUB[0]+.16,HUB[1]+ARM*Math.cos(k*THIRD),HUB[2]+ARM*Math.sin(k*THIRD)],turn:k*THIRD}))

const polar=(r,a)=>[r*Math.cos(a),r*Math.sin(a)]
const arc=(r,a,b,n)=>Array.from({length:n+1},(_,i)=>polar(r,a+(b-a)*i/n))
const sector=(r0,r1,a,b,n)=>[...arc(r1,a,b,n),...arc(r0,b,a,n)]

// One charge. z looks away from what it sticks to and z=0 is its foot. `open` spreads the claws, in radians.
export function charge(f,open=0){
  casing(f)
  for(let i=0;i<3;i++)talon(f.at(O,[0,0,i*THIRD+PI/2]).at(CLAW,[0,-open,0]))
}
// Where a claw turns, on the spoke that is its own x axis.
export const CLAW=[R+.03,0,.212],SPOKES=[0,1,2].map(i=>i*THIRD+PI/2)
export function casing(f){
  // From far away: the ring with its band, the lid, the lamp and the knuckles.
  if(far(f)){
    f.disk('cast/frame',[0,0,.118],'z',R,.236,.03,16);f.disk('band/light',[0,0,.145],'z',R+.014,.07,.01,16);f.disk('lid/light',[0,0,.27],'z',R-.07,.09,.04,12)
    f.disk('steel/mid',[0,0,.32],'z',.18,.06,.01,10);f.disk('lamp',[0,0,.34],'z',.1,.03,.005,8)
    for(let i=0;i<3;i++)f.at(O,[0,0,i*THIRD+PI/2]).pad('steel/mid',[R-.02,0,.24],.26,.16,.09,.026,.01)
    return
  }
  // The foot: a magnet ring round a pad of rubber.
  pipe(f,'steel/mid',[[.15,0],[.27,0],[.285,.02],[.285,.07],[.15,.07]],40,14)
  f.disk('rubber',[0,0,.035],'z',.155,.05,.008,30)
  // The body. A thick cast ring, open in the middle, with the coloured band round it that says what it is.
  pipe(f,'cast/frame',[[.17,.06],[R-.03,.06],[R,.09],[R,.2],[R-.03,.232],[.17,.232]],48,16)
  pipe(f,'band/light',[[R-.02,.105],[R+.012,.112],[R+.012,.178],[R-.02,.185]],48,14)
  // The lid is held down by the claws and carries the fuze.
  pipe(f,'lid/light',[[.13,.2],[R-.045,.2],[R-.045,.25],[.2,.318],[.13,.318]],42,14)
  pipe(f,'steel/mid',[[.118,.24],[.184,.24],[.184,.345],[.168,.362],[.13,.362],[.118,.348]],36,14)
  f.disk('dark',[0,0,.23],'z',.14,.04,.006,28)
  f.turn('lamp',O,'z',[[.1,.24],[.1,.285],[.082,.316],[.05,.33]],26);pipe(f,'nickel',[[.1,.24],[.119,.24],[.119,.29],[.1,.29]],28)
  for(let i=0;i<3;i++){
    const k=f.at(O,[0,0,i*THIRD+PI/2])
    knuckle(k)
    // Bars over the lamp, thick enough to be stepped on.
    k.at([.072,0,.348]).pad('steel/mid',O,.13,.034,.026,.008,.004)
    // Between two claws: a filler plug, or the number of the charge.
    const m=f.at(O,[0,0,i*THIRD-PI/2]),lid=m.at([.262,0,.286],[0,.43,0])
    if(i)for(const v of [-.055,0,.055])lid.pad('gap',[0,v,.001],.075,.022,.01,.008,.001)
    else{lid.disk('steel/mid',[0,0,.008],'z',.042,.03,.006,20);lid.disk('dark',[0,0,.025],'z',.024,.01,.002,6)}
    for(const s of [-1,1]){const q=f.at(O,[0,0,i*THIRD-PI/2+s*.62]).at([.262,0,.284],[0,.43,0]);stud(q,0,0,0,.024)}
    if(!f.lite)for(const s of [-1,0,1]){const q=f.at(O,[0,0,i*THIRD-PI/2+s*.42]).face([R+.012,0,.145],'x');q.pad('ink',[0,0,.0],.034,.05,.004,.004,.001)}
  }
}
// The knuckle sits on the rim.
function knuckle(k){
  const x=R+.03,z=.2
  k.pad('steel/mid',[R-.075,0,.247],.17,.15,.05,.026,.01)
  for(const s of [-1,1])k.plate('steel/mid','y',[[R-.1,.2],[R-.1,.29],[R-.02,.305],[x+.055,.24],[x+.055,.17],[R+.0,.15]],s*.072-.017,s*.072+.017,.006)
  k.disk('dark',[x,0,z+.012],'y',.034,.2,.008,18)
  stud(k.face([x,.101,z+.012],'y'),0,0,0,.022);stud(k.face([x,-.101,z+.012],'y',-1),0,0,0,.022)
}
// The hook that snaps round the edge, seen from the side: x outwards, z along the axis of the charge. It turns about y.
export function talon(h){
  h.plate('nickel','y',[[-.045,.05],[.03,.052],[.068,.01],[.074,-.09],[.05,-.19],[-.01,-.262],[-.105,-.292],[-.05,-.226],[-.02,-.17],[-.004,-.09],[-.012,-.03],[-.045,-.012]],-.05,.05,.014)
  if(!far(h))h.plate('dark','y',[[.05,.0],[.082,-.005],[.088,-.085],[.066,-.165],[.05,-.16],[.066,-.085]],-.024,.024,.005)
}

// The arm that carries it: a cast beam out of the body, the motor of the wheel round its end, and a stay below that
// takes the kick of a throw.
function arm(f){
  f.hull('cast/frame','x',[[-1.05,0,0,.3,.34,.07],[-.5,0,0,.36,.44,.09],[-.16,0,0,.34,.42,.09]],.022)
  for(const s of [-1,1]){
    f.at([0,s*.236,0]).pad('steel/mid',[-.42,0,0],.52,.05,.2,.02,.012)
    for(const x of [-.6,-.42,-.24])stud(f.face([x,s*.26,0],'y',s),0,0,0,.034)
  }
  // The motor: a finned drum, with the cable in its back.
  f.disk('cast/frame',[-.02,0,0],'x',.27,.34,.03,40)
  if(!far(f))for(let i=0;i<5;i++)f.disk('steel/mid',[-.14+i*.05,0,0],'x',.292,.02,.006,40)
  const o=f.face([-.03,0,-.27],'z',-1);o.pad('steel/mid',[0,0,.0],.17,.24,.1,.03,.012);o.disk('copper/bronze',[0,-.03,.06],'z',.06,.05,.01,20)
  f.hose('rubber',[[-.03,-.03,-.32],[-.05,-.05,-.43],[-.2,-.06,-.47],[-.4,-.05,-.38],[-.62,-.03,-.2],[-.8,0,-.1]],.036)
  // The bearing on the side of the wheel, and the pawl: the wheel can only stand in three places.
  f.disk('steel/mid',[.165,0,0],'x',.23,.05,.012,40);f.disk('copper/bronze',[.2,0,0],'x',.18,.035,.008,32)
  f.at([.12,.255,.12],[.42,0,0]).pad('steel/mid',O,.12,.13,.24,.03,.012);f.disk('dark',[.12,.29,.02],'x',.04,.16,.008,18)
  f.ram([-.66,-.24,0],[-.1,-.36,0],.052)
  f.at([-.06,-.34,0]).pad('cast/frame',O,.14,.18,.14,.03,.012)
}
// The wheel. Three spokes, a dish on the end of each, and in the middle the drum with the spring that throws.
function wheel(f){
  const [x,y,z]=HUB,g=f.face([x,y,z],'x')
  g.disk('cast/frame',[0,0,-.04],'z',.2,.14,.03,40)
  pipe(g,'steel/mid',[[.1,.02],[.215,.02],[.215,.085],[.195,.105],[.1,.105]],40,12)
  g.disk('dark',[0,0,.05],'z',.11,.07,.01,28);g.disk('copper/bronze',[0,0,.09],'z',.075,.05,.012,26);g.disk('steel/mid',[0,0,.125],'z',.045,.04,.008,6)
  ringOf(g,[0,0,.105],.158,9,.022)
  for(const {turn} of PLACES){
    // In the frame of one spoke: u outwards from the hub, v across it.
    const s=g.at(O,[0,0,PI/2-turn+PI]).at(O,[0,0,PI])
    s.plate('steel/mid','z',[[.12,-.13],[.12,.13],[ARM-.1,.085],[ARM+.06,.085],[ARM+.06,-.085],[ARM-.1,-.085]],-.06,.02,.016)
    s.plate('lid/light','z',[[.17,-.072],[.17,.072],[ARM-.2,.05],[ARM-.2,-.05]],.0,.042,.012)
    dish(s.at([ARM,0,.0]))
  }
}
// What a charge holds on to. The rim is cut away where the claws come round.
function dish(d){
  d.disk('steel/mid',[0,0,.05],'z',DISH*.62,.12,.02,32)
  d.hoop('cast/frame',[0,0,.105],'z',DISH,.13,.075,.014,36)
  d.disk('dark',[0,0,.12],'z',.12,.03,.006,26)
  if(d.lite)return
  ringOf(d,[0,0,.142],.2,6,.02,PI/6)
  // Without a charge it shows bright scratches where the magnet sat.
  d.hoop('nickel',[0,0,.139],'z',.262,.232,.012,.003,36)
}

export const model={
  joints:{wheel:{at:HUB,turn:{x:{spun:1}}}},
  parts:{
    body:{draw:arm,hit:[{box:[[-.35,0,0],[.9,.6,.6]]}]},
    wheel:{joint:'wheel',draw:wheel,hit:[{capsule:[[HUB[0]-.02,HUB[1],HUB[2]],[HUB[0]+.4,HUB[1],HUB[2]]],r:.8}]},
    ...Object.fromEntries(PLACES.map(({at,turn},i)=>['bomb'+i,{joint:'wheel',draw:f=>charge(f.face(at,'x').at(O,[0,0,-turn]))}]))
  },
  finishes:{'band/light':[0xa8521c,.18,.55],'lid/light':[0x6a6440,.22,.55],lamp:[0x6e1210,.1,.2,0xff160e,.12],pale:[0xb9b3a2,.08,.6]}
}
