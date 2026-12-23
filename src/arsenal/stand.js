// The gun rack that a crane sets down: a steel skid with two saddles and a loader arm that hands the
// gun over. Metres, +y up. The gun lies along z over the middle, see CRADLE in src/combat/racks.js.
import {defineMech} from '../mech/blueprint.js'
import {palette} from '../mech/palette.js'
import {O, PI} from '../mech/forge.js'
import {CRADLE} from '../combat/racks.js'
import {ARENA} from './view.js'

// The loader: a turntable, a boom, an arm that telescopes, and a grab that holds a gun by its outer side.
export const LOADER={foot:[-1.28,1.42,-1.35],boom:3.1,arm:2.7,out:2.4,grab:.62}
const [X,Y,Z]=LOADER.foot,ELBOW=[X,Y+LOADER.boom,Z],WRIST=[X,ELBOW[1]+LOADER.arm,Z]
const FINISHES={...palette,...ARENA,
  yellow:[0xa67a1f,.24,.58],armor:[0x4b4a4c,.5,.5],mid:[0x5c5a59,.52,.47],light:[0x77736e,.42,.5],frame:[0x3a3a3e,.6,.46],lamp:[0xffe9c4,.05,.3,0xffd9a0,7]}
const oct=(w,h,c)=>[[-w+c,-h],[w-c,-h],[w,-h+c],[w,h-c],[w-c,h],[-w+c,h],[-w,h-c],[-w,-h+c]]

function skid(f){
  // Two box runners with turned-up ends and three cross beams, bolted.
  for(const s of [-1,1]){
    f.at([s*1.3,0,0]).plate('frame','x',[[-2.5,.34],[-2.28,.06],[2.28,.06],[2.5,.34],[2.5,.56],[-2.5,.56]],-.24,.24,.03)
    f.at([s*1.3,0,0]).plate('yellow','x',[[-2.42,.36],[-2.24,.16],[2.24,.16],[2.42,.36],[2.42,.5],[-2.42,.5]],s>0?.24:-.29,s>0?.29:-.24,.012)
    for(let i=0;i<9;i++)f.at([s*1.592,.33,-2+i*.5],[0,s*PI/2,0]).slash(0,0,0,.13,.2,'gap',1)
    for(const z of [-2.12,2.12]){
      // Lifting lugs that the cables hook into, and feet that took the fall.
      f.at([s*1.3,.56,z]).plate('mid','x',[[-.2,0],[.2,0],[.12,.34],[-.12,.34]],-.07,.07,.02)
      f.hoop('nickel',[s*1.3,.78,z],'x',.13,.075,.2,.012,24)
      f.disk('rubber',[s*1.3,.03,z],'y',.36,.06,.012,24);f.disk('dark',[s*1.3,.09,z],'y',.3,.07,.012,24)
      f.lens([s*1.3,.33,z+Math.sign(z)*.375],.09,'signal')
    }
  }
  for(const z of [-1.75,0,1.75]){
    f.pad('mid',[0,.34,z],2.3,.32,.42,.05,.02)
    for(const x of [-.95,-.5,.5,.95])f.at([x,.505,z],[-PI/2,0,0]).bolt(0,0,0,.045)
  }
  // Checker plate deck between the runners.
  for(const z of [-.88,.88]){
    f.pad('frame',[0,.44,z],2.05,.07,1.24,.03,.012)
    f.at([0,.48,z],[-PI/2,0,0]).grille([.55,0,0],.8,.9,6,'mid',.05)
  }
  // Power pack: a tank, a pump under a hood and its cooler.
  f.pad('armor',[.62,.86,-1.62],1.1,.7,.9,.12,.03);f.at([.62,1.215,-1.62],[-PI/2,0,0]).grille(O,.78,.62,5,'mid',.05)
  f.at([1.175,.88,-1.62],[0,PI/2,0]).code(0,.02,0,.34,'ivory','12')
  f.at([.62,.86,-2.075],[0,PI,0]).grille([-.2,0,0],.5,.46,5,'mid',.05);f.lens([.3,.94,-2.09],.07)
  f.disk('bronze',[.05,.76,-1.75],'y',.17,.56,.05,24);f.hose('rubber',[[.05,1.02,-1.75],[-.2,1.25,-1.7],[-.7,1.15,-1.5],[X+.3,1.0,Z]],.045)
  f.hose('rubber',[[.2,.6,-1.3],[-.15,.72,-1.05],[-.6,.8,-1.1],[X+.34,.86,Z+.12]],.04)
}
// A saddle: a rubber lined fork on a post that slides out of the skid in two stages, so that it can rise
// to the underside of any gun. `wide` is half the width of the fork.
function sleeve(f){
  f.plate('armor','z',[[-.66,.46],[.66,.46],[.44,.86],[.44,1.12],[-.44,1.12],[-.44,.86]],-.25,.25,.03)
  f.plate('yellow','z',[[-.54,.54],[.54,.54],[.34,.88],[-.34,.88]],-.28,.28,.012)
  f.pad('mid',[0,1.12,0],.96,.09,.58,.04,.014)
  for(const s of [-1,1]){
    for(const x of [-.36,.36])f.disk('nickel',[x,1.0,s*.262],'z',.045,.04,.01,6)
    f.at([0,.71,s*.284],[0,s>0?0:PI,0]).slash(0,0,0,.16,.3,'gap',2)
    f.lens([s*.47,1.0,.0],.05,'signal')
  }
}
function stage(f){
  f.hull('mid','y',[[-1.5,0,0,.66,.34,.06],[-.6,0,0,.66,.34,.06]],.014)
  f.pad('dark',[0,-.6,0],.76,.09,.44,.04,.014)
  // Racks for the pinions that drive it.
  for(const s of [-1,1])f.pad('nickel',[0,-1.05,s*.172],.1,.86,.02,.02,.004)
}
function fork(f,wide){
  f.hull('chrome','y',[[-1.5,0,0,.42,.2,.05],[-.46,0,0,.42,.2,.05]],.014)
  f.plate('mid','z',[[-wide,.02],[-wide,-.3],[-.3,-.52],[.3,-.52],[wide,-.3],[wide,.02],[wide-.16,.02],[wide-.16,-.2],[.24,-.36],[-.24,-.36],[-wide+.16,-.2],[-wide+.16,.02]],-.15,.15,.022)
  f.plate('rubber','z',[[-wide+.15,-.02],[-wide+.15,-.19],[-.23,-.35],[.23,-.35],[wide-.15,-.19],[wide-.15,-.02],[wide-.22,-.02],[wide-.22,-.15],[.2,-.29],[-.2,-.29],[-wide+.22,-.15],[-wide+.22,-.02]],-.17,.17,.01)
  for(const s of [-1,1])f.disk('bronze',[s*(wide-.08),-.06,0],'z',.07,.36,.012,20)
}
// Where the two saddles are along a gun, in its coupling frame, how wide they are, and between which
// heights of the rack they move. `top` is the lining of a fork over its joint, x metres from its middle.
export const SADDLES={B:{z:.2,wide:.8},F:{z:3.15,wide:.66}},TRAVEL=[1.72,3.02]
export const top=({wide},x)=>(x=Math.abs(x))>wide?-Infinity:x>wide-.22?.02:-.29+.14*Math.max(0,x-.2)/(wide-.42)
function turntable(f){
  f.disk('dark',[X,.74,Z],'y',.52,.4,.05,36);f.disk('nickel',[X,.97,Z],'y',.47,.06,.012,36)
  for(let i=0;i<10;i++){const a=i*PI/5;f.at([X+.44*Math.cos(a),1.0,Z+.44*Math.sin(a)],[-PI/2,0,0]).bolt(0,0,0,.035)}
}
function yoke(f){
  f.disk('mid',[X,1.06,Z],'y',.42,.12,.03,32)
  for(const s of [-1,1]){
    f.at([X+s*.3,Y,Z]).plate('armor','x',[[-.36,-.36],[.36,-.36],[.3,.12],[.14,.27],[-.14,.27],[-.3,.12]],-.07,.07,.02)
    f.at([X+s*.38,Y,Z],[0,s*PI/2,0]).hub(O,.19,'mid')
  }
  f.at([X,Y-.15,Z-.44]).pad('yellow',O,.5,.42,.2,.07,.02)
}
function boom(f){
  const b=LOADER.boom
  f.disk('nickel',[X,Y,Z],'x',.2,.52,.02,28)
  f.at([X,Y,Z]).hull('yellow','y',[[-.24,0,0,.36,.42,.09],[.4,0,.02,.42,.6,.1],[b*.55,0,.02,.36,.5,.09],[b-.2,0,0,.3,.36,.07]],.022)
  for(const s of [-1,1]){
    f.at([X+s*.2,Y+1.25,Z+.02],[0,s*PI/2,0]).panel('armor',oct(.17,.62,.07),-.02,.03)
    f.at([X+s*.23,Y+2.2,Z+.02],[0,s*PI/2,0]).code(0,0,-.02,.26,'gap','12')
    f.at([X+s*.24,Y+b,Z]).plate('armor','x',[[-.24,-.5],[.24,-.5],[.26,.05],[.1,.25],[-.1,.25],[-.26,.05]],-.05,.05,.016)
    f.at([X+s*.3,Y+b,Z],[0,s*PI/2,0]).hub(O,.17,'mid')
  }
  // The ram that lifts the arm, its hoses, and a work lamp.
  f.ram([X,Y+.45,Z-.42],[X,Y+b-.42,Z-.34],.1)
  f.hose('rubber',[[X+.12,Y+.1,Z-.32],[X+.15,Y+.9,Z-.36],[X+.13,Y+1.9,Z-.32],[X+.1,Y+b-.1,Z-.28]],.035)
  f.hose('rubber',[[X-.12,Y+.1,Z-.32],[X-.15,Y+1.0,Z-.38],[X-.13,Y+1.9,Z-.32],[X-.1,Y+b-.1,Z-.28]],.035)
}
function arm(f){
  const [x,y,z]=ELBOW,l=LOADER.arm
  f.disk('nickel',[x,y,z],'x',.17,.42,.02,28)
  f.at([x,y,z]).hull('yellow','y',[[-.5,0,0,.3,.34,.07],[-.1,0,0,.36,.44,.08],[l*.55,0,0,.34,.4,.08],[l*.82,0,0,.33,.38,.07]],.02)
  f.at([x,y,z]).hull('dark','y',[[l*.8,0,0,.4,.45,.08],[l*.9,0,0,.4,.45,.08]],.018)
  f.at([x,y-.42,z]).pad('armor',O,.46,.42,.5,.09,.02)
  for(const s of [-1,1])f.at([x+s*.17,y+1.0,z],[0,s*PI/2,0]).panel('armor',oct(.13,.55,.05),-.02,.028)
  f.at([x,y+.6,z+.27]).lens(O,.12,'lamp')
}
function telescope(f){
  const [x,y,z]=WRIST
  f.at([x,y,z]).hull('chrome','y',[[-LOADER.out-.1,0,0,.23,.27,.05],[-.1,0,0,.23,.27,.05]],.012)
  f.at([x,y,z]).hull('dark','y',[[-.3,0,0,.3,.34,.06],[.1,0,0,.26,.3,.06]],.014)
  f.disk('nickel',[x,y,z],'x',.13,.36,.016,24)
}
// The grab: a rotator on the wrist, a cross beam and two jaws. Drawn hanging down, then turned to +x.
function grab(f){
  const [x,y,z]=WRIST,g=f.at([x,y,z],[0,0,PI/2]),d=LOADER.grab
  for(const s of [-1,1])g.at([s*.2,-.06,0]).plate('mid','x',[[-.12,-.22],[.12,-.22],[.1,.08],[-.1,.08]],-.035,.035,.01)
  g.disk('dark',[0,-.24,0],'y',.24,.14,.03,28);g.disk('nickel',[0,-.33,0],'y',.2,.05,.01,28)
  g.pad('yellow',[0,-.42,0],.34,.16,1.1,.04,.018)
  for(const s of [-1,1]){
    g.at([0,-.42,s*.42]).plate('armor','x',[[-.1,.06],[.1,.06],[.12,-.26],[-s*.02,-d+.28],[-s*.16,-d+.3],[-.06,-.2]],-.09,.09,.016)
    g.lens([0,-.4,s*.57],.055,'signal')
  }
}

const parts={skid:{joint:'base',draw:skid},
  ...Object.fromEntries(Object.entries(SADDLES).flatMap(([n,{z,wide}])=>{const at=[0,TRAVEL[0],CRADLE[2]+z];return [
    ['sleeve.'+n,{joint:'base',at:[0,0,at[2]],draw:sleeve}],['stage.'+n,{joint:'stage.'+n,at,draw:stage}],['saddle.'+n,{joint:'saddle.'+n,at,draw:f=>fork(f,wide)}]]})),
  turntable:{joint:'base',draw:turntable},yoke:{joint:'pan',draw:yoke},boom:{joint:'boom',draw:boom},arm:{joint:'arm',draw:arm},telescope:{joint:'telescope',draw:telescope},grab:{joint:'grab',draw:grab}}
export const stand=defineMech({id:'gun-rack',name:'Gun rack',height:7,finishes:FINISHES,
  joints:{base:{at:O},...Object.fromEntries(Object.keys(SADDLES).flatMap(n=>['stage.'+n,'saddle.'+n].map(j=>[j,{at:parts[j].at,parent:'base'}]))),pan:{at:[X,1,Z],parent:'base'},boom:{at:LOADER.foot,parent:'pan'},arm:{at:ELBOW,parent:'boom'},telescope:{at:WRIST,parent:'arm'},grab:{at:WRIST,parent:'telescope'}},
  parts:Object.fromEntries(Object.entries(parts).map(([name,{joint,at=O}])=>[name,{joint,at}])),
  zones:{core:{hp:1,vital:true}},hit:[{zone:'core',part:'skid',box:[[0,.4,0],[3,.8,5]]}],chassis:{walk:1,radius:2},
  shots:{main:[-38,14,8.6,[-.2,3.6,0],8],front:[28,10,8.6,[-.2,3.6,0],8],back:[150,16,8.6,[-.2,3.6,0],8],upper:[-60,12,3.4,[-1,5.2,-1.2],3.4],head:[-40,20,3,[.4,1,-1.4],3],legs:[-30,12,4.4,[0,1.4,.6],5.6]},
  build(f){for(const [name,{draw}] of Object.entries(parts))draw(f.part(name))}})
