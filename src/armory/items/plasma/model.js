// The plasma cannon: a magnetic bottle with a gas gun behind it.
// From the back: six capacitors in a drum, the breech, a glowing chamber under three ring magnets, and a square
// collar of four plates. To charge, the collar splits open and the magnets run back one after the other, so the light
// in the chamber wells up to the mouth. At the shot they slam forward and squeeze the ball out, the collar shuts
// behind it, and the drum turns a full capacitor into place while the throat cools.
import {smoothstep} from 'three/src/math/MathUtils.js'
import {PI, O, shape, slab, smith, shoe, handle, umbilical, eye, ringOf, bolts, stud, stencil, chevrons, pipe, rail, plaque, armoured, far, Shell, edges} from '../../../arsenal/gunsmith.js'

const P='violet/light',Q='shade/graphite',S='steel/mid',C='cast/frame',K='soot/dark',CU='copper/bronze',I='ceramic/light'
export const X=-1.12,MOUTH=3.3
// The magnets when they rest, and how far they run back. The plates of the collar, and how far those open.
const RINGS=[1.2,1.72,2.24],BACK=.74,OPEN=.19,DRUM={z:-1.42,r:.41,n:6}
const PLATES=[0,1,2,3].map(i=>PI/2-i*PI/2),each=(list,name,make)=>Object.fromEntries(list.map((a,i)=>[name+'.'+i,make(a,i)]))
const turned=(f,a)=>f.at([X,0,0],[0,0,a-PI/2])

export const model=row=>smith(row,{
  finishes:{
    [P]:[0x463f53,.45,.46],[Q]:[0x28252f,.5,.5],[CU]:[0x7a4a35,.85,.4],[I]:[0x9a958c,.04,.42],can:[0x5d5a66,.55,.4],
    'heart/glow':[0xe6dcff,.05,.3,0x9468ff,3.4],'throat/ember':[0x2a2629,.75,.5]
  },
  muzzle:[X,0,MOUTH],
  joints:{
    drum:{at:[X,0,DRUM.z],spin:{axis:[0,0,1],by:{case:PI/3}}},
    ...each(RINGS,'ring',(z,i)=>({at:[X,0,z],move:{z:{['ring'+i]:-BACK,recoil:.05}}})),
    ...each(PLATES,'plate',(a,i)=>({at:[X,0,2.9],move:{x:{open:OPEN*Math.cos(a)},y:{open:OPEN*Math.sin(a)}}}))
  },
  signals:{
    open:at=>smoothstep(at('raise'),0,.35),
    ...Object.fromEntries(RINGS.map((_,i)=>['ring'+i,at=>smoothstep(at('raise'),.12+i*.2,.5+i*.2)]))
  },
  heats:{throat:'load'},
  parts:{
    body:{draw:body,hit:[{box:[[X,0,-.45],[1.25,1.3,2.8]]},{box:[[X,0,2.1],[1.5,1.5,2.4]]}]},
    drum:{joint:'drum',draw:f=>drum(f.at([X,0,DRUM.z]))},
    throat:{draw:f=>throat(f.at([X,0,0]))},
    ...each(RINGS,'ring',(z,i)=>({joint:'ring.'+i,draw:f=>magnet(f.at([X,0,z]))})),
    ...each(PLATES,'plate',(a,i)=>({joint:'plate.'+i,draw:f=>plate(turned(f,a),i)}))
  }
})

function body(f,fit){
  shoe(f,-.5)
  const g=f.at([X,0,0])
  breech(g,fit);chamber(g);frame(g);bus(g)
  umbilical(f,fit,[-.64,-.44,-.72])
  if(fit)handle(f,fit,-.52)
}

function breech(f,fit){
  const out=k=>shape(1.24*k,1.22*k,.34*k)
  const b=new Shell('z',[[-1.02,out(.94)],[-.92,out(1)],[.34,out(1)],[.56,out(.86)]])
  b.piece(f,Q,-1.02,-.72,{bevel:.022}).piece(f,P,-.68,.1,{bevel:.026}).piece(f,Q,.14,.56,{bevel:.022}).piece(f,C,-.9,.5,{grow:-.04,bevel:.01})
  const e=edges(b),plain=!far(f)
  // Outer side: one big plate with the number, a hatch over the igniter behind it.
  const o=f.face([-.665,0,0],'x',-1)
  slab(o,P,[[-.62,-.26],[-.62,.14],[-.48,.28],[.0,.28],[.12,.16],[.12,-.26],[.02,-.36],[-.52,-.36]],{t:.12,c:.05,b:.012})
  if(plain)stencil(o,'16',[-.26,-.04,0],.34,'stencil')
  bolts(o,[[-.54,-.24],[-.54,.1],[.04,.14],[.04,-.26]],0,.03)
  if(plain){chevrons(o,[-.24,.2,0],.44,.055,5,'stencil');const h=f.face([-.625,0,.36],'x',-1);h.panel(C,shape(.24,.42,.05),-.04,.02,.02,.02,.007);bolts(h,[[-.07,.15],[.07,.15],[-.07,-.15],[.07,-.15]],.02,.02)}
  // Roof with its louvres and a lifting eye, and the side of the arm.
  const r=f.face([0,.67,0],'y')
  slab(r,P,[[-.28,-.02],[.28,-.02],[.34,.08],[.34,.5],[.22,.64],[-.22,.64],[-.34,.5],[-.34,.08]],{t:.13,c:.05,b:.012})
  r.grille([0,.2,0],.42,.24,3,S,.045);bolts(r,[[-.26,.08],[.26,.08],[-.24,.52],[.24,.52]],0,.028);eye(f,[0,.68,-.46],.62)
  slab(f.face([.65,0,-.3],'x'),Q,shape(.62,.6,.1),{t:.08,c:.03,b:.008})
  if(plain)for(const s of [-1,1])for(const t of [-.6,.0])b.rivets(f,s<0?e.upout:e.upin,t,[.25,.75],.024)
  // Axle of the drum and the brush that feeds it.
  f.disk(S,[0,0,-1.08],'z',.5,.12,.02,36);f.link('chrome',[0,0,-1.1],[0,0,-1.86],.09,.01,20)
  // Neck that the magnets run back over.
  f.turn('nickel',O,'z',[[0,.52],[.41,.52],[.41,1.06],[.37,1.1],[0,1.1]],40);f.disk(C,[0,0,.6],'z',.53,.08,.014,40)
}

// Six capacitors round an axle. The one on top feeds the shot.
function drum(f){
  const {r,n}=DRUM,lite=f.lite
  for(const z of [-.32,.29]){f.disk(Q,[0,0,z],'z',.6,.09,.02,far(f)?12:48);if(!lite)f.hoop(S,[0,0,z],'z',.615,.57,.04,.008,48)}
  f.disk(S,[0,0,-.02],'z',.15,.6,.01,20)
  for(let i=0;i<n;i++){
    const a=PI/2+i*2*PI/n,g=f.at([r*Math.cos(a),r*Math.sin(a),0],[0,0,a-PI/2])
    if(far(f)){g.turn('can',O,'z',[[0,-.45],[.09,-.45],[.16,-.27],[.16,.24]],6);continue}
    g.turn('can',O,'z',lite?[[0,-.27],[.16,-.27],[.16,.24]]:[[0,-.27],[.165,-.27],[.165,-.2],[.155,-.19],[.155,.16],[.165,.17],[.165,.24],[0,.24]],lite?10:24)
    // Three skirts of an insulator stick out behind, with the pole in them.
    g.turn(I,O,'z',lite?[[0,-.62],[.05,-.62],[.1,-.5],[.055,-.45],[.115,-.38],[.06,-.35]]
      :[[0,-.64],[.045,-.64],[.05,-.6],[.085,-.58],[.085,-.565],[.05,-.54],[.05,-.52],[.1,-.5],[.1,-.483],[.055,-.455],[.055,-.435],[.115,-.415],[.115,-.395],[.06,-.365],[.06,-.35],[0,-.35]],lite?8:18)
    g.disk(CU,[0,0,-.66],'z',.045,.07,.008,14)
    g.disk('dark',[0,0,-.02],'z',.163,.07,.006,lite?10:28)
    if(!lite){g.pad('stencil',[0,.158,.08],.1,.02,.11,.006,.003);g.pad('ink',[0,.166,.08],.07,.008,.02,.002,.001)}
  }
}

// The chamber, always hot inside. Four rails hold the magnets, and the light shows where those are not.
function chamber(f){
  // Each magnet pinches the column.
  const n=f.lite?6:18
  f.turn('heart/glow',O,'z',[[0,1.02],[.3,1.02],...Array.from({length:n},(_,i)=>{const z=1.04+i*1.56/(n-1);return [.315+.035*Math.cos((z-1.46)*2*PI/.52),z]}),[.3,2.64],[0,2.64]],far(f)?10:36)
  for(let i=0;i<4;i++){const a=PI/4+i*PI/2,c=Math.cos(a),s=Math.sin(a);f.link('chrome',[.71*c,.71*s,.42],[.71*c,.71*s,2.62],.05,.008,16)}
  if(far(f))return
  // Thin ribs of the quartz tube, and a collar at each end.
  for(let i=0;i<4;i++)f.hoop(S,[0,0,1.18+i*.42],'z',.405,.35,.03,.006,f.lite?14:40)
  for(let i=0;i<8;i++)f.at(O,[0,0,i*PI/4]).pad(C,[0,.385,1.86],.035,.03,1.56,.008,.004)
  pipe(f,I,[[.36,2.5],[.52,2.5],[.52,2.56],[.46,2.62],[.36,2.62]],f.lite?20:44)
}
// One magnet: a copper winding between two thick flanges, in clamps that run on the rails.
function magnet(f){
  const lite=f.lite,crowd=far(f)
  if(crowd)pipe(f,P,[[.43,-.215],[.7,-.19],[.7,.19],[.43,.215]],11)
  else for(const k of [-1,1]){
    const g=k>0?f:f.at(O,[0,PI,0])
    pipe(g,P,lite?[[.43,.09],[.7,.09],[.7,.17],[.655,.215],[.43,.215]]:[[.43,.09],[.68,.09],[.7,.11],[.7,.17],[.655,.215],[.5,.215],[.43,.18]],lite?20:44)
    if(lite)continue
    pipe(g,S,[[.42,.12],[.47,.12],[.47,.225],[.45,.238],[.42,.238]],40);ringOf(g,[0,0,.213],.585,8,.028,PI/8)
  }
  // Four turns of flat copper.
  pipe(f,CU,crowd?[[.5,-.08],[.715,-.08],[.715,.08],[.5,.08]]:lite?[[.44,-.11],[.63,-.11],[.63,.11],[.44,.11]]
    :[[.44,-.11],...[-.075,-.025,.025,.075].flatMap(z=>[[.62,z-.024],[.645,z-.016],[.645,z+.016],[.62,z+.024]]),[.44,.11]],crowd?10:lite?20:44)
  for(let i=0;i<4;i++){
    const u=f.at(O,[0,0,i*PI/2+PI/4])
    if(crowd){u.pad(Q,[0,.76,0],.26,.13,.36,.02,0);continue}
    const g=u.face([0,.795,0],'y');slab(g,Q,shape(.3,.38,.06),{t:.17,c:.035,b:lite?.006:.009,back:.01})
    if(!lite)for(const y of [-.11,.11])stud(g,0,y,0,.032)
    f.at(O,[0,0,i*PI/2]).pad(Q,[0,.68,0],.17,.1,.34,.025,.01)
  }
}

// The frame round the mouth, and the keel that ties it to the breech.
function frame(f){
  f.border(C,shape(1.3,1.3,.32),2.56,2.72,.24,.016);f.border(S,shape(1.18,1.18,.3),2.7,3.18,.12,.014)
  f.hull(C,'z',[[-.86,0,-.62,.46,.22,.05],[-.5,0,-.8,.46,.22,.05],[.3,0,-.98,.42,.2,.05],[2.3,0,-.98,.42,.2,.05],[2.66,0,-.8,.42,.24,.05]],.016)
  for(const z of [.66,2.46])f.pad(P,[0,-.97,z],.54,.27,.24,.05,.018)
  if(far(f))return
  for(const z of [.66,2.46])for(const s of [-1,1])stud(f.face([s*.27,-.97,z],'x',s),0,0,0,.036)
  const o=f.face([-.211,-.98,1.5],'x',-1);chevrons(o,O,.8,.09,7,'stencil')
}
// Four plates, drawn on top. Shut they meet at their corners.
function plate(f,i){
  const g=f.face([0,.77,0],'y'),w=.56
  slab(g,P,[[-w,-2.66],[w,-2.66],[w,-3.2],[w-.16,-3.4],[-w+.16,-3.4],[-w,-3.2]],{t:.2,c:.07,b:.014,back:.02})
  if(far(f))return
  // The inner lip that shields the magnets from the ball.
  f.hull(K,'z',[[2.76,0,.53,.86,.1,.03],[3.24,0,.53,.8,.1,.03],[3.36,0,.56,.7,.06,.02]],.01)
  for(const s of [-1,1])f.hull(Q,'z',[[2.72+i%2*.012,s*.5,.62,.1,.26,.03],[3.2,s*.5,.62,.1,.26,.03],[3.3,s*.47,.64,.08,.16,.02]],.01)
  bolts(g,[[-w+.12,-2.78],[w-.12,-2.78],[-w+.2,-3.26],[w-.2,-3.26]],0,.034)
  for(const x of [-.17,0,.17])g.pad('gap',[x,-3.02,.001],.07,.3,.03,.03,.005)
  // Ram that pushes it out.
  for(const s of [-1,1])f.link('chrome',[s*.3,.4,2.64],[s*.3,.62,2.64],.035,.004,10)
  if(i===0&&!f.lite)g.at([0,-2.76,0]).slash(-.05,0,0,.035,.07,'stencil',3)
}
// The lining of the mouth. It takes the heat of every ball.
function throat(f){
  // The nozzle at its foot keeps the light in. The ball comes out of the hole.
  pipe(f,'throat/ember',[[.13,2.65],[.42,2.65],[.42,2.72],[.3,2.76],[.17,2.86],[.13,2.86]],far(f)?8:f.lite?18:36)
  pipe(f,'throat/ember',[[.36,2.62],[.47,2.62],[.47,3.2],[.44,3.24],[.4,3.2],[.36,2.9]],far(f)?10:f.lite?20:48)
  if(!far(f))for(let i=0;i<8;i++)f.at(O,[0,0,i*PI/4+PI/8]).pad('throat/ember',[0,.36,2.98],.05,.1,.36,...f.lite?[0,0]:[.016,.008])
}
// Current reaches the moving magnets over a copper bar on three insulators.
function bus(f){
  f.pad(CU,[0,.92,1.5],.09,.045,2.3,.012,.006)
  for(const z of [.5,2.6])f.turn(I,[0,0,z],'y',f.lite?[[0,.6],[.07,.6],[.1,.7],[.05,.78],[.08,.84],[.04,.9],[0,.9]]:[[0,.6],[.06,.6],[.06,.64],[.11,.66],[.11,.68],[.06,.71],[.06,.73],[.1,.75],[.1,.77],[.055,.8],[.055,.82],[.085,.84],[.085,.86],[.04,.9],[0,.9]],f.lite?9:20)
  if(far(f))return
  armoured(f,[[0,.92,.42],[0,.95,.3],[-.08,.95,.12],[-.2,.84,-.02],[-.28,.66,-.06]],.055)
}
