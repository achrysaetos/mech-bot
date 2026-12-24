// The three launchers of the shoulders. `gear` events of their rules play every sound that is not charge, shot or after.
import {fade, high, low, stack, shape, between, scatter, clip, level, ring, fall} from '../dsp.js'
import {clack, launch, ram} from '../parts.js'

const {min}=Math
const cut=(rnd,name,rate,from=0,to=Infinity)=>level(clip(name,{rate:rate*between(rnd,.95,1.05),from,to}))
// Half a tonne of steel hits a stop: a shed door for the slam, a dropped forging for the bite, a gate for the body.
const slam=(rnd,rate)=>stack([[cut(rnd,'metal-drop',rate),0,1],[high(cut(rnd,'metal-shed',rate,0,.6),110),.006,.5],[cut(rnd,'metal-gate',rate*1.3,.315,1),0,.25]])
// A rocket leaves its tube: a pop, the motor lights and tears away. The real launch brings the air it moves.
const rocket=(rnd,{size,top,rate})=>stack([[level(launch(rnd,{size,top})),0,.75],[fade(cut(rnd,'blast-field',rate,.022,1.2),.3),0,.8],[fade(cut(rnd,'rocket-woosh',rate*.85,.25),.3,.03),.03,.4]],1)
// A dart of a missile: it is gone before the pop is over.
const dart=(rnd,{size,seconds,top,rate})=>stack([[level(launch(rnd,{size,seconds,top})),0,.7],[fade(high(cut(rnd,'blast-field',rate,.022,1),160),.14),0,.7],[fade(cut(rnd,'rocket-woosh',rate,.3),.2,.02),.015,.6]],seconds)
// Two thin steel lids that a spring moves.
const shutter=(rnd,rate)=>stack([[fade(cut(rnd,'metal-shutter',rate,.3,.9),.05),0,.35],[clack(rnd,{size:1.2,life:.05}),.05,.9],[clack(rnd,{size:1.5,life:.06}),.075,.7]])

export const missiles={
  rockets:{
    shot:{db:-4,takes:5,make:rnd=>rocket(rnd,{size:1.3,top:3000,rate:1.05})},
    // The empty drawer flies back in its own smoke, and is driven home with a new load.
    back:{db:-9,takes:3,make:rnd=>stack([[slam(rnd,.72),0,1],[clack(rnd,{size:3,life:.1}),0,.6],[fade(cut(rnd,'steam-burst',.8),.3),.02,.4]])},
    home:{db:-6,takes:3,make:rnd=>stack([[slam(rnd,.55),0,1],[clack(rnd,{size:4.2,life:.16}),0,.9],[fade(fall(.5,140,48,.05),.09,.002),0,.5],[clack(rnd,{size:1.9}),between(rnd,.09,.12),.45]])}
  },
  rack:{
    // A charge coughs the missile out. A blink later its motor lights in the open air.
    shot:{db:-4,takes:4,make:rnd=>stack([[fade(cut(rnd,'blast-field',1.3,.022,.6),.08),0,.7],[ring(.35,[[170,.1,1],[345,.07,.5]],cut(rnd,'metal-drop',1.2,0,.05)),0,.25],[level(launch(rnd,{size:1.1})),.16,1]])},
    load:{db:-19,takes:3,make:rnd=>stack([[ram(rnd,.16,{pitch:170}),0,.35],[clack(rnd,{size:1.7,life:.07}),.13,1]])},
    // The eye opens on its target with a chirp of glass and gears, and slams shut without one.
    sees:{db:-15,takes:2,make:rnd=>stack([[shutter(rnd,1.3),0,.8],[shape(level(high(clip('motor-servo',{rate:between(rnd,.8,.9),from:.13,to:.42}),300)),t=>min(1,t/.02)*min(1,(.32-t)/.05)),.05,.5],[ring(.22,[[1480,.09,1],[2210,.05,.4]],cut(rnd,'metal-drop',2,0,.02)),.3,.3]])},
    blind:{db:-12,takes:2,make:rnd=>stack([[shutter(rnd,.85),0,1],[clack(rnd,{size:2.2,life:.09}),.07,.6]])}
  },
  swarm:{
    // Two pairs of wing cases fly open against their stops.
    charge:{db:-8,takes:2,seconds:.35,make:(rnd,_,s=.35)=>stack([[clack(rnd,{size:1.4,life:.05}),0,.6],[low(fade(cut(rnd,'metal-slide',1.4,.4,.7),.12,.02),5200),.01,.4],[slam(rnd,1.05),s*.66,1],[slam(rnd,1.18),s*.66+.022,.6]],s+.25)},
    shot:{db:-10,takes:6,make:rnd=>dart(rnd,{size:.42,seconds:.5,top:6000,rate:1.8})},
    after:{db:-24,takes:1,make:rnd=>scatter(rnd,.8,7,{make:()=>clack(rnd,{size:.5,life:.03}),when:i=>.1+i*.08,level:()=>between(rnd,.3,.8)})},
    shut:{db:-12,takes:2,make:rnd=>stack([[slam(rnd,.9),0,1],[slam(rnd,1),.03,.7],[clack(rnd,{size:2,life:.07}),.07,.5]])}
  }
}
