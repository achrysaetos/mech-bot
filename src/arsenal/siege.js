// The bazooka: one gun for the hand and for the crane. A drum of three brings a fat rocket behind a short tube that is open
// at both ends. The noses of the waiting rockets stand out of the drum, so the tube has to jump forward before the drum
// can turn. That is what a shot looks like: the tube is thrown forward, the drum turns a third, a rammer drives the next
// rocket through the gap and the tube slams home behind it. The blast leaves by the bell, which goes on glowing.
import {siege as numbers, craned} from './numbers.js'
import {MathUtils} from 'three'
import {PI, O, mix, shape, slab, smith, shoe, handle, umbilical, eye, ringOf, bolts, plaque, stud, stencil, chevrons, rail, pipe, far, fine} from './gunsmith.js'

const {smoothstep,clamp}=MathUtils,{cos,sin,hypot,max,min}=Math
// The axis of the tube. The drum turns about one that lies D below it.
const X=-1.31,Y=.22,D=.455,LOW=Y-D
const R=.32,BORE=.342,SHELL=.373                       // radii of a rocket, the bore and a chamber
const BACK=-1.28,YOKE=[.62,.82],MUZZLE=2.86,TAIL=-2.44  // where along the gun
const JUMP=.52,NOSE=.5,LONG=1.18                        // metres: the tube jumps, a nose stands out, a rocket in the drum
const REACH=MUZZLE,HIDE=NOSE+.12                        // from the chamber to the muzzle, and back out of sight
const THIRD=2*PI/3
const tubeAt=(f,z=0)=>f.at([X,Y,z]),drumAt=(f,z=0)=>f.at([X,LOW,z])
const n=(f,k=40)=>f.lite?(far(f)?10:20):k
// Where chamber k sits while the drum is at rest: 0 behind the tube, the others below it.
const seat=k=>[X+D*sin(k*THIRD),LOW+D*cos(k*THIRD)]
const flats=(r,a=0,b=8)=>Array.from({length:b-a+(b-a<8)},(_,i)=>{const w=PI/8+(a+i)*PI/4;return [r/cos(PI/8)*cos(w),r/cos(PI/8)*sin(w)]})
// Frame on one of the eight flats round the tube: 0 looks inboard, 2 up and 4 outwards.
const flat=(f,k,z,r)=>f.at([X+r*cos(k*PI/4),Y+r*sin(k*PI/4),z],[0,0,k*PI/4]).face(O,'x').at(O,[0,0,k>2&&k<6?PI:0])
const circle=(r,k,a=0)=>Array.from({length:k},(_,i)=>[r*cos(a+i*2*PI/k),r*sin(a+i*2*PI/k)])

// ---- how it loads
// `n` is how many thirds the drum has turned so far, and `wait` falls from 1 at the shot to 0 when the next one can go. With
// `last` no rocket follows. Returns the drum in thirds, the tube and the three rockets in metres from where they are drawn.
export const STEPS={jump:[0,.035],turn:[.17,.33],ram:[.38,.6],rise:[.46,.66],home:[.72,.84]}
export function stage(n,wait,last=0){
  if(!wait&&!last)return {drum:n,tube:0,rounds:[0,1,2].map(k=>k===n%3?REACH:0)}
  const t=last?min(1-wait,.1):1-wait,done=step=>smoothstep(t,...STEPS[step]),[a,b]=STEPS.home,at=[0,0,0]
  at[n%3]=HIDE*(done('rise')-1);at[(n+1)%3]=REACH*done('ram')
  // The tube comes home faster and faster, and stops dead.
  return {drum:n+done('turn'),tube:JUMP*(done('jump')-clamp((t-a)/(b-a),0,1)**2.4),rounds:at}
}
const read=pick=>at=>pick(stage(at('turned'),at('wait'),at('last')))
// What it is heard to do, and when: the drum and the rammer as they start, the tube as it strikes.
const HEARD=[['turn',STEPS.turn[0]],['ram',STEPS.ram[0]],['home',STEPS.home[1]]]
function action(battle){
  const guns=battle.fighters.flatMap(f=>Object.values(f.weapons).filter(w=>w.spec.like===numbers.id).map(w=>({f,w,gun:w.gun,turned:0,open:false,heard:0})))
  return {
    fired(f,w){const g=guns.find(g=>g.w===w);if(g)Object.assign(g,{open:true,heard:0})},
    // A new round, and a gun that has just been taken from a rack, start loaded.
    restage(){for(const g of guns)g.open=false},
    after(){
      for(const g of guns){
        const {f,w}=g,{id,spec}=w,{cues}=f.drive,last=+(w.gun?.shots===0)
        if(g.gun!==w.gun)Object.assign(g,{gun:w.gun,open:false})
        const wait=!g.open?0:w.phase==='ready'?w.clock/spec.cooldown:1
        while(g.open&&!last&&g.heard<HEARD.length&&1-wait>=HEARD[g.heard][1])battle.emit('gear',{who:f.id,weapon:id,what:HEARD[g.heard++][0]})
        if(g.open&&!wait&&!last){g.open=false;g.turned++}
        cues['turned.'+id]=g.turned;cues['wait.'+id]=wait;cues['last.'+id]=g.open?last:0
      }
    }
  }
}

// How much metal the finishes of the bell have, from the throat to the lip.
const HOT=[.5,.44,.4,.365,.3]
const loaded=k=>({joint:'round'+k,draw:f=>rocketIn(f.at([...seat(k),k?NOSE:MUZZLE+NOSE]))})
const waits=k=>({at:[...seat(k),0],parent:'drum',move:{z:{['round'+k]:1}}})
// `spare` rockets wait in the drum.
export const bazooka=(numbers,spare=2)=>smith(numbers,{
  finishes:{green:[0x36432c,.2,.58],warhead:[0x6d2a1c,.14,.5],'copper/bronze':[0x6e4530,.85,.42],body:[0x5b5a44,.14,.56],band:[0x9a7a2c,.12,.55],'throat/ember':[0x1f1c1b,.74,.58],
    ...Object.fromEntries(HOT.map((m,i)=>['cone.'+(i+1)+'/ember',[0x1d1b1a,m,.62]])),'blued/mid':[0x3f4148,.78,.38],'bright/nickel':[0x85868a,.9,.27],lens:[0x20343c,.6,.12]},
  muzzle:[X,Y,MUZZLE+NOSE+.1],tail:[X,Y,TAIL],tip:'tube',
  joints:{
    tube:{at:[X,Y,1.2],move:{z:{tube:1}}},
    drum:{at:[X,LOW,-.6],turn:{z:{drum:THIRD}}},
    ...Object.fromEntries(Array.from({length:spare+1},(_,k)=>['round'+k,waits(k)])),
    sight:{at:[X-.44,Y+.62,.72],move:{y:{sight:.17}}}
  },
  signals:{drum:read(s=>s.drum),tube:read(s=>s.tube),...Object.fromEntries([0,1,2].map(k=>['round'+k,read(s=>s.rounds[k]-(k?0:REACH))])),
    sight:at=>smoothstep(at('raise'),0,.7),heat:at=>max(.58*at('load'),.34*at('raise')**2)},
  heats:{bell:'heat'},
  parts:{
    body:{draw:body,hit:[{box:[[X+.02,Y-.05,-1.6],[1.1,1.15,1.7]]}]},
    bell:{draw:bell},
    tube:{joint:'tube',draw:tube,hit:[{box:[[X,Y,1.45],[1.1,1.1,2.85]]}]},
    drum:{joint:'drum',draw:drum,hit:[{box:[[X,LOW,-.62],[1.5,1.5,1.3]]}]},
    // The first one lies in the tube, so its name says that it belongs to it.
    ...Object.fromEntries(Array.from({length:spare+1},(_,k)=>[k?'round'+k:'tube:round',loaded(k)])),
    sight:{joint:'sight',draw:sight}
  },
  rules:action
})
// The gun that the crane brings holds the one rocket.
export default bazooka(craned(numbers),0)

// ---- what stands still
function body(f,fit){
  shoe(f,-.3)
  beam(f);yokes(f);breech(f);roof(f);pullers(f)
  umbilical(f,fit,[-.35,-.2,-.86],{r:.075})
  if(fit)handle(f,fit,-.42)
}
// One forged beam carries everything. It passes between the arm and the drum, and the tube slides along it.
function beam(f){
  f.hull('cast/frame','z',[[-1.62,-.36,.06,.14,.46,.04],[-1.3,-.36,.04,.15,.52,.05],[.5,-.36,.04,.15,.52,.05],[.9,-.42,.06,.26,.5,.05],[1.7,-.42,.08,.24,.36,.05],[1.92,-.44,.1,.17,.24,.04]],.014)
  if(far(f))return
  const p=f.face([-.28,0,0],'x')
  if(!f.lite)for(const z of [-1.1,-.72,.72])p.pad('gap',[-z,.05,-.004],.26,.24,.03,.05,.004)
  // The key way: a bright strip on which the shoe of the tube slides.
  f.pad('bright/nickel',[-.565,Y-.06,1.36],.05,.12,1.0,.012,.004)
  if(!f.lite)for(const z of [.94,1.36,1.78])stud(f.face([-.55,Y+.045,z],'x',-1),0,0,0,.022)
}
// Two yokes hold the tube, the axle of the drum and the breech.
function yokes(f){
  const g=tubeAt(f),full=!f.lite
  // Front: a ring round the tube, and a short arm down to the axle. It leaves the way free for the waiting noses.
  const [a,b]=YOKE
  pipe(g,'cast/frame',[[.415,a],[.55,a],[.57,a+.02],[.57,b-.02],[.55,b],[.415,b]],n(f,36),20)
  pipe(g,'copper/bronze',[[.402,a-.03],[.43,a-.03],[.43,b+.03],[.402,b+.03]],n(f,32))
  g.plate('cast/frame','z',[[-.2,-.42],[-.13,-D-.1],[-.06,-D-.15],[.06,-D-.15],[.13,-D-.1],[.2,-.42]],a+.01,b-.02,.02)
  g.plate('cast/frame','z',[[.3,-.4],[.42,-.36],[.9,-.24],[.9,.2],[.42,.36],[.3,.4],[.5,.0]],a+.01,b-.02,.02)
  f.link('steel/mid',[X,LOW,.02],[X,LOW,a+.04],.075,.01,20)
  drumAt(f,b).disk('steel/mid',[0,0,.02],'z',.1,.06,.012,24);if(full)drumAt(f,b+.05).disk('dark',O,'z',.055,.03,.006,6)
  // Rear: a thick heel plate. It keeps the waiting rockets in their chambers and carries the motor that turns the drum.
  const [c,d]=[BACK-.28,BACK-.08],heel=Array.from({length:17},(_,i)=>{const a=(150+i*15)*PI/180;return [.8*cos(a),.8*sin(a)-D]})
  g.plate('cast/frame','z',[[1.0,-.16],[1.0,.24],[.46,.36],[.32,.48],[-.32,.48],[-.46,.36],[-.52,.1],...heel],c,d,.024)
  if(!far(f))for(const s of [-1,1]){
    const p=drumAt(f,c).face([s*D*sin(THIRD),D*cos(THIRD),0],'z',-1)
    p.hoop('steel/mid',[0,0,.0],'z',.25,.17,.05,.012,n(f,32));p.disk('soot/dark',[0,0,-.004],'z',.18,.02,.004,n(f,28));p.disk('copper/bronze',[0,0,.0],'z',.06,.05,.01,18)
    if(full)for(let i=0;i<3;i++)p.at(O,[0,0,i*THIRD+PI/2]).pad('steel/mid',[.12,0,.006],.13,.04,.03,.01,.004)
  }
  f.link('steel/mid',[X,LOW,d-.03],[X,LOW,BACK+.02],.16,.012,28)
  const m=drumAt(f,c);m.disk('steel/mid',[0,0,-.035],'z',.19,.09,.014,28);m.disk('cast/frame',[0,0,-.2],'z',.155,.3,.02,28);m.disk('dark',[0,0,-.36],'z',.1,.05,.01,20)
  if(far(f))return
  for(const z of [-.12,-.2,-.28])m.disk('steel/mid',[0,0,z],'z',.172,.028,.006,20)
  if(!full)return
  const q=g.face([0,0,c],'z',-1);bolts(q,[[-.36,.32],[.36,.32],[-.5,-.12],[.5,-.12],[-.22,-1.14],[.22,-1.14],[-.7,-.66],[.7,-.66]],0,.03)
  bolts(g.face([0,0,b],'z'),[[.47,.24],[.47,-.22],[-.0,-.49]],-.02,.026)
  ringOf(g,[0,0,b-.004],.495,10,.02,.3)
  m.hose('rubber',[[.1,.08,-.3],[.3,.14,-.34],[.6,.2,-.24],[.82,.2,-.04]],.024)
}
// The breech, the throat and the bell that the blast leaves by. Ribs keep the bell round.
function breech(f){
  const g=tubeAt(f),k=n(f,40),full=!f.lite
  pipe(g,'steel/mid',[[BORE,BACK-.46],[.45,BACK-.46],[.47,BACK-.44],[.47,BACK-.26],[BORE,BACK-.26]],k,20)
  pipe(g,'copper/bronze',[[.4,BACK-.375],[.492,BACK-.375],[.492,BACK-.315],[.4,BACK-.315]],k,20)
  pipe(g,'blued/mid',[[.36,-1.72],[.41,-1.72],[.41,-1.79],[.455,-1.88],[.56,-2.08],[.71,-2.36],[.725,-2.4],[.69,-2.4],[.52,-2.08],[.4,-1.86],[.36,-1.78]],k,24)
  // The lip: a rolled copper bead, gone blue and brown from the heat.
  pipe(g,'copper/bronze',[[.68,TAIL],[.735,TAIL],[.752,TAIL+.02],[.752,TAIL+.075],[.735,TAIL+.095],[.68,TAIL+.095]],k,24)
  const ribs=far(f)?0:f.lite?6:12
  for(let i=0;i<ribs;i++)g.at(O,[0,0,(i+.5)*2*PI/ribs]).plate('cast/frame','y',[[.42,-1.73],[.53,-1.73],[.545,-1.8],[.6,-1.98],[.75,-2.27],[.745,-2.345],[.68,-2.33],[.45,-1.9]],-.02,.02,.006)
  if(full){g.hoop('blued/mid',[0,0,-2.06],'z',.592,.52,.045,.008,k);ringOf(g.face([0,0,BACK-.46],'z',-1),[0,0,0],.425,12,.017)}
  // Lug behind the beam, and the sign for whoever stands there.
  const s=flat(f,4,-1.98,.7),tag=s.at([.06,0,-.02],[0,-.36,0])
  if(!f.lite){
    g.plate('cast/frame','x',[[-1.6,.42],[-1.6,.56],[-1.52,.6],[-1.4,.6],[-1.4,.42]],-.12,.12,.012)
    slab(tag,'green',shape(.44,.27,.05),{t:.05,c:.02,b:.006});stencil(tag,'BACK',[0,.052,0],.075,'stencil');stencil(tag,'BLAST',[0,-.052,0],.075,'stencil')
  }
}
// Armour over the loaded chamber, open at the side and below where the drum turns.
function roof(f){
  const g=tubeAt(f),z0=BACK-.2,z1=.78,full=!f.lite
  const cap=[[-.6,.16],[-.6,.36],[-.4,.55],[.4,.55],[.6,.36],[.6,.16],[.53,.16],[.53,.33],[.37,.48],[-.37,.48],[-.53,.33],[-.53,.16]]
  g.plate('green','z',cap,z0,-.02,.014)
  // It narrows in front, where the gap has to stay open to the eye.
  g.plate('green','y',[[-.36,-.02],[-.2,.34],[-.2,z1],[.2,z1],[.2,.34],[.36,-.02]],.5,.585,.014)
  const t=f.face([X,Y+.54,-.72],'y').at(O,[0,0,PI])
  slab(t,'green',[[-.24,-.66],[-.3,-.56],[-.3,.5],[-.22,.64],[.22,.64],[.3,.5],[.3,-.56],[.24,-.66]],{t:.09,c:.035,b:.01})
  if(far(f))return
  t.grille([0,.3,.012],.34,.36,4,'steel/mid',.035)
  chevrons(t,[0,-.5,0],.4,.09,4,'band')
  if(!full){stencil(flat(f,4,-.62,.6).at([0,.12,0]),'SIEGE',O,.16,'stencil');return}
  bolts(t,[[-.24,-.34],[.24,-.34],[-.24,.02],[.24,.02]],0,.026)
  rail(t,[0,-.16,0],.3,.11)
  // Its outer cheek carries the name, bolts and the maker's plate.
  const c=flat(f,4,-.72,.6).at([0,.0,0])
  stencil(c.at([.12,.262,0]),'SIEGE',O,.135,'stencil')
  bolts(c,[[-.6,.3],[-.6,.21],[.62,.3],[.62,.21]],0,.022);plaque(c,[-.4,.26,0],.17,.1)
  eye(f,[X,Y+.585,.22],.62)
}
// Two cylinders beside the tube catch it at the end of its jump and pull it home. Their rods are part of the tube.
const PULL=[[-.5,-.3],[-.5,.32]]
function pullers(f){
  for(const [x,y] of PULL){
    const g=tubeAt(f).at([x,y,0])
    g.link('cast/frame',[0,0,.5],[0,0,1.24],.075,.014,24);g.link('steel/mid',[0,0,1.16],[0,0,1.27],.088,.012,24)
    if(far(f))continue
    g.link('dark',[0,0,.46],[0,0,.53],.083,.01,24);if(!f.lite){for(const z of [.88,1.02])g.link('dark',[0,0,z],[0,0,z+.03],.081,.006,24);g.link('copper/bronze',[0,0,1.265],[0,0,1.29],.055,.004,18)}
    g.pad('cast/frame',[-x*.12,-Math.sign(y)*.05,(YOKE[0]+YOKE[1])/2],.16,.18,.16,.03,.01)
  }
}
// Hooded sight on the outer side. It rises while the rocket is armed.
function sight(f){
  const g=f.at([X-.47,Y+.66,.72])
  for(const z of [-.1,.1])g.link('steel/mid',[.02,-.34,z],[.02,-.06,z],.032,.004,12)
  g.hull('cast/frame','z',[[-.3,0,0,.17,.17,.04],[-.24,0,0,.23,.24,.05],[.2,0,0,.23,.24,.05],[.25,0,0,.2,.22,.04]],.012)
  g.plate('green','x',[[-.24,.115],[-.24,.17],[.4,.17],[.35,.115]],-.13,.13,.01)
  g.hoop('steel/mid',[0,0,.27],'z',.1,.078,.09,.008,n(f,26));g.disk('lens',[0,0,.25],'z',.08,.04,.006,n(f,24))
  g.disk('rubber',[0,0,-.33],'z',.07,.1,.014,n(f,20));g.disk('hot',[0,0,-.384],'z',.036,.012,.003,12)
  if(!f.lite){bolts(g.face([-.115,0,0],'x',-1),[[-.16,.07],[.12,.07],[-.16,-.07],[.12,-.07]],0,.014);g.disk('copper/bronze',[-.13,0,0],'x',.05,.05,.008,20);g.disk('dark',[-.16,0,0],'x',.028,.03,.004,6)}
}
// The outside of the bell only holds this liner, which is all that the blast heats. The less metal a finish has, the less it
// glows, so the throat is hottest and the lip stays dark.
function bell(f){
  const g=tubeAt(f),k=n(f,36)
  const inside=[[.31,-1.7],[.3,-1.76],[.325,-1.84],[.37,-1.93],[.42,-2.02],[.475,-2.12],[.535,-2.22],[.595,-2.32],[.672,TAIL+.012]]
  const outside=inside.map(([r,z])=>[r+.03,z+(r>.36?.012:0)])
  const band=(finish,from,to)=>pipe(g,finish+'/ember',[...inside.slice(from,to+1),...outside.slice(from,to+1).reverse()],k,24)
  band('throat',0,3)
  if(far(f)){band('cone.2',3,5);band('cone.4',5,8)}
  else for(let i=1;i<=HOT.length;i++)band('cone.'+i,2+i,3+i)
}

// ---- what moves
function tube(f){
  const g=tubeAt(f),full=!f.lite,k=n(f,40)
  // Bare ground steel behind, where it slides in the yoke. Its back end is a cone that finds the chamber.
  pipe(g,'bright/nickel',[[BORE+.012,.05],[.375,.03],[.4,.075],[.4,1.44],[BORE+.012,1.44]],k,20)
  pipe(g,'steel/mid',[[BORE+.012,1.4],[.425,1.4],[.425,2.5],[BORE+.012,2.5]],n(f,28))
  pipe(g,'soot/dark',[[BORE,.06],[BORE+.014,.06],[BORE+.014,2.72],[BORE,2.72]],n(f,30))
  // The collar that the two rods pull on, with the shoe that keeps the tube from turning.
  pipe(g,'cast/frame',[[.39,1.36],[.47,1.36],[.5,1.39],[.5,1.5],[.47,1.53],[.39,1.53]],k,20)
  for(const [x,y] of PULL){
    const l=hypot(x,y),q=g.at([0,0,1.445],[0,0,Math.atan2(y,x)])
    q.pad('cast/frame',[(l+.42)/2,0,0],l-.3,.17,.13,.03,.01)
    const r=g.at([x,y,0]);r.link('chrome',[0,0,.62],[0,0,1.52],.042,.006,20);r.disk('steel/mid',[0,0,1.54],'z',.062,.06,.01,6)
  }
  f.pad('steel/mid',[-.72,Y-.06,1.45],.3,.2,.15,.03,.01)
  // Painted jacket of six plates between two straps, and a carrying handle under it for the crane's hook.
  for(let i=0;i<8;i++){
    if(i===6)continue
    slab(flat(f,i,2.03,.49).at(O,[0,0,PI/2]),'green',[[-.12,-.36],[-.165,-.3],[-.165,.3],[-.12,.36],[.12,.36],[.165,.3],[.165,-.3],[.12,-.36]],{t:.06,c:.022,b:.007})
  }
  if(!far(f))pipe(g,'band',[[.42,1.6],[.5,1.6],[.5,1.63],[.42,1.63]],k,20)
  // The crown: a thick cast ring with a deep lip that is worn bright, and six lugs that take the wrench.
  pipe(g,'cast/frame',[[BORE+.008,2.42],[.5,2.42],[.585,2.5],[.6,2.52],[.6,2.76],[.575,2.81],[.5,2.84],[BORE+.05,2.84],[BORE+.008,2.8]],k,28)
  pipe(g,'bright/nickel',[[BORE-.004,2.68],[BORE-.004,2.83],[BORE+.022,MUZZLE],[.455,MUZZLE],[.47,2.845],[.47,2.8],[BORE+.01,2.68]],k,28)
  if(!far(f))for(let i=0;i<6;i++)g.at(O,[0,0,i*PI/3+PI/6]).pad('steel/mid',[.605,0,2.645],.05,.2,.2,.016,.01)
  if(!full)return
  for(const i of [3,4,5,2,1])bolts(flat(f,i,2.03,.49),[[-.3,0],[.3,0]],0,.022)
  const c=flat(f,4,2.03,.49);chevrons(c,[0,.0,0],.3,.12,3,'band')
  for(let i=0;i<12;i++){const a=(i+.5)*PI/6;g.disk('bore',[.53*cos(a),.53*sin(a),2.832],'z',.024,.02,.003,12)}
  // Scraper rings on the ground steel.
  for(const z of [.98,1.28])pipe(g,'dark',[[.39,z-.01],[.404,z-.01],[.404,z+.01],[.39,z+.01]],k)
  // Firing line under the jacket to the igniter in the crown.
  g.hose('rubber',[[.12,-.46,1.54],[.14,-.5,1.7],[.14,-.5,2.1],[.14,-.5,2.4],[.1,-.57,2.52]],.026)
  for(const z of [1.78,2.3])g.pad('steel/mid',[.14,-.47,z],.1,.1,.06,.016,.005)
}
// Three chambers on an axle, tied together by star plates. The back plate has a notch for every stop.
function drum(f){
  const g=drumAt(f),full=!f.lite,k=n(f,30)
  g.disk('cast/frame',[0,0,BACK/2+.006],'z',.13,-BACK-.012,.02,20)
  for(let i=0;i<3;i++){
    const [x,y]=seat(i),c=f.at([x,y,0])
    if(far(f)){pipe(c,'green',[[BORE,BACK],[SHELL,BACK],[SHELL,-.004],[BORE,-.004]],k);continue}
    pipe(c,'green',[[BORE,BACK+.1],[SHELL,BACK+.1],[SHELL,-.12],[BORE,-.12]],k,18)
    pipe(c,'soot/dark',[[BORE-.004,BACK+.02],[BORE+.004,BACK+.02],[BORE+.004,-.02],[BORE-.004,-.02]],n(f,24))
    // Mouth and heel: steel rings that the tube and the breech bear against.
    pipe(c,'steel/mid',[[BORE-.006,-.13],[SHELL+.018,-.13],[SHELL+.018,-.03],[SHELL-.002,-.004],[BORE+.012,-.004],[BORE-.006,-.02]],k,20)
    pipe(c,'steel/mid',[[BORE-.006,BACK],[SHELL+.018,BACK],[SHELL+.018,BACK+.12],[BORE-.006,BACK+.12]],k,20)
    pipe(c,'cast/frame',[[SHELL-.02,-.74],[SHELL+.02,-.74],[SHELL+.02,-.56],[SHELL-.02,-.56]],k,18)
    if(!full)continue
    pipe(c,'band',[[SHELL-.02,-.24],[SHELL+.006,-.24],[SHELL+.006,-.2],[SHELL-.02,-.2]],k)
    // Two latches on the outer side of each chamber hold its rocket.
    const out=g.at(O,[0,0,-i*THIRD]).at([0,D+SHELL,0]).face(O,'y');out.pad('steel/mid',[0,.65,.03],.13,.24,.05,.02,.007);out.pad('dark',[0,.65,.06],.05,.14,.03,.01,.004);stud(out,0,.92,.0,.022);stud(out,0,.38,0,.022)
  }
  for(let i=0;i<3;i++){
    const w=g.at(O,[0,0,-(i+.5)*THIRD]);w.pad('soot/dark',[0,.3,BACK/2],.3,.24,-BACK-.12,.05,.02)
    if(!far(f))for(const z of [-1.0,-.3])w.pad('cast/frame',[0,.41,z],.17,.07,.13,.02,.008)
  }
  g.plate('cast/frame','z',circle(.33,full?30:12),-.12,-.03,.012)
  if(far(f))return
  // Index plate, seen edge on in front of the rear yoke.
  g.plate('steel/mid','z',circle(1,36).map(([x,y],i)=>{const r=i%12===6?.5:.6;return [r*x,r*y]}),BACK-.05,BACK+.0,.008)
}

// ---- ammunition
// The rocket as it shows in the gun, with the tip of its fuze at the origin and its back end LONG behind it.
function rocketIn(f){warhead(f);f.turn('body',O,'z',[[0,-LONG],[R-.03,-LONG],[R-.004,-LONG+.04],[R-.004,-.78],[0,-.78]],n(f,32))}
// Fat ogive with a steel fuze, a yellow band for high explosive and a driving band behind.
function warhead(f){
  const k=n(f,36)
  f.turn('warhead',O,'z',[[0,-.1],[.082,-.1],[.15,-.19],[.225,-.31],[.28,-.44],[.31,-.56],[R,-.68],[R,-.8],[0,-.8]],k)
  f.turn('steel/mid',O,'z',[[0,0],[.03,0],[.044,-.012],[.05,-.045],[.078,-.06],[.092,-.12],[.092,-.145],[0,-.145]],f.lite?10:24)
  if(!far(f))f.turn('band',O,'z',[[.2,-.352],[.2475,-.352],[.2705,-.41],[.2,-.41]],k)
  if(f.lite)return
  f.disk('copper/bronze',[0,0,-.075],'z',.0835,.02,.004,24)
  pipe(f,'steel/mid',[[R-.03,-.808],[R+.006,-.808],[R+.006,-.745],[R-.03,-.745]],k)
  for(let i=0;i<3;i++)f.at(O,[0,0,i*THIRD]).at([0,.262,-.445],[-.32,0,0]).disk('dark',O,'y',.022,.04,.004,6)
}
