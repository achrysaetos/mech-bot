// The heavy machine gun. Everything follows the belt: it climbs out of the box, runs over a sprocket and goes in
// under the feed cover. The barrel glows in its cage, one bay after the other.
// The format is in src/arsenal/README.md
import {PI, O, shape, pipe, stud, ringOf, bolts, plaque, stencil, shoe, handle, umbilical, far, Shell, slab, edges} from '../../../arsenal/gunsmith.js'

const {sin,cos}=Math
export const X=-.86,TIP=4.3
const L='olive/light',A='drab/armor',S='steel/mid',C='cast/frame',D='dark'
const REAR=-1.3,FRONT=1.02
// The cage round the barrel: six flats, A0 from the middle, and the frames between its bays.
export const BAYS=[1.42,2.08,2.74,3.4]
const FLAT=.29,CORNER=FLAT/cos(PI/6)
// The belt. PITCH is from one round to the next. Twelve go round the sprocket, and three of them make its quarter turn.
export const PITCH=.15,ROUNDS=12
const WHEEL=[-.45,.17],RUN=PITCH*ROUNDS/(2*PI),BELT=.04
const hex=r=>Array.from({length:6},(_,i)=>[r*cos(i*PI/3),r*sin(i*PI/3)])

// A turned ring, and from far away the solid that it fills.
const tube=(f,mat,p,n,sides)=>{
  if(!far(f))return pipe(f,mat,p,n,sides)
  const r=Math.max(...p.map(q=>q[0])),z=p.map(q=>q[1]),a=Math.min(...z),b=Math.max(...z)
  return f.disk(mat,[0,0,(a+b)/2],'z',r,b-a,0,6)
}

// One belted round along +z with its two links, its middle at the origin.
function cartridge(f){
  const r=.063,z=-.46
  if(far(f)){f.disk('brass/bronze',[0,0,-.05],'z',r,.82,0,5);return}
  f.turn('brass/bronze',O,'z',f.lite?[[.01,z],[r,z],[r*.93,z+.53],[r*.6,z+.62]]:[[.01,z],[r,z],[r,z+.025],[r*.8,z+.04],[r*.98,z+.065],[r*.93,z+.53],[r*.6,z+.6],[r*.6,z+.66]],10)
  f.turn('copper/bronze',O,'z',[[r*.55,z+.6],[r*.54,z+.74],[r*.34,z+.86],[.005,z+.93]],10)
  if(!f.lite)f.disk('copper/bronze',[0,0,z+.001],'z',.022,.012,.002,12)
  for(const u of [-.25,.05])f.disk(D,[0,0,u],'z',r*1.12,.07,f.lite?0:.008,10)
}
// Links between this round and the next one, which lies at `to`.
const link=(f,to)=>{if(!f.lite)for(const u of [-.25,.05])f.link(D,[0,0,u],[to[0]*.98,to[1]*.98,u],.024,.004,8)}
const wheel=f=>f.at([X+WHEEL[0],WHEEL[1],BELT])
const round=i=>{const a=PI-i*2*PI/ROUNDS;return [RUN*cos(a),RUN*sin(a),0]}

export const rise=f=>{const w=wheel(f);for(let i=1;i<=(f.crowd?5:6);i++){const g=w.at([-RUN,-PITCH*i,0]);cartridge(g);link(g,[0,PITCH])}}
export function sprocket(f){
  const w=wheel(f)
  for(let i=0;i<3;i++){const g=w.at(round(i));cartridge(g);link(g,round(i+1).map((n,k)=>n-round(i)[k]))}
  for(const z of f.crowd?[]:[-.12,.17]){
    w.disk(S,[0,0,z],'z',RUN-.075,.06,.012,24)
    for(let i=0;i<ROUNDS;i++)w.at([0,0,z],[0,0,(i+.5)*2*PI/ROUNDS]).pad(S,[RUN-.055,0,0],.085,.055,.05,.018,.006)
  }
  w.disk(D,O,'z',.1,.6,.014,20);w.disk('nickel',[0,0,-.3],'z',.06,.05,.01,6)
}
export const inlet=f=>{const w=wheel(f);for(let i=0;i<2;i++){const g=w.at([PITCH*i,RUN,0]);cartridge(g);link(g,[PITCH,0])}}
export const AXLE=[X+WHEEL[0],WHEEL[1],0]

const section=(w,lo,hi,c=.08)=>[[-w+c,lo],[w-c,lo],[w,lo+c],[w,hi-c],[w-c,hi],[-w+c,hi],[-w,hi-c],[-w,lo+c]]
const side=(g,mat,s,x,poly,o)=>slab(g.at([s*x,0,0],[0,s*PI/2,0]),mat,poly.map(([z,y])=>[-s*z,y]),{t:.09,c:.04,back:.02,b:.012,...o})

function receiver(f,g){
  // The dark box that takes the load, and olive plates bolted over it.
  const B=new Shell('z',[[REAR,section(.3,-.38,.36)],[REAR+.05,section(.32,-.41,.39)],[FRONT-.05,section(.32,-.41,.39)],[FRONT,section(.3,-.38,.36)]])
  B.piece(g,C,REAR,FRONT,{bevel:.022})
  for(const s of [-1,1]){
    side(g,L,s,.375,[[-1.24,-.3],[-1.24,.22],[-1.16,.3],[-.62,.3],[-.56,.24],[-.56,-.36],[-1.18,-.36]])
    if(s>0)side(g,L,s,.375,[[.5,-.36],[.5,.24],[.56,.3],[.9,.3],[.97,.22],[.97,-.28],[.89,-.36]])
  }
  // Trunnion block that the barrel is locked into, with its ring of studs and the catch that lets it go.
  const T=section(.42,-.46,.46,.17)
  g.hull(C,'z',[[FRONT-.06,0,0,0,0,T],[FRONT+.24,0,0,0,0,T],[FRONT+.3,0,0,0,0,T.map(p=>p.map(n=>n*.86))]],.02)
  g.hull(S,'z',[[FRONT+.29,0,0,0,0,hex(.36)],[BAYS[0]+.02,0,0,0,0,hex(.36)]],.012)
  ringOf(g.at([0,0,FRONT+.3]),O,.375,12,.024,PI/12)
  for(const s of [-1,1]){const k=g.at([s*.42,0,FRONT+.09],[0,s*PI/2,0]);k.pad(S,[0,0,.012],.17,.44,.05,.05,.012);bolts(k,[[0,.16],[0,-.16]],.036,.028)}
  if(!far(g))g.link(S,[.2,.44,FRONT+.1],[.2,.56,FRONT+.1],.045,.01,16);g.hull(S,'z',[[FRONT-.22,.2,.575,.09,.05,.015],[FRONT+.16,.2,.575,.13,.06,.02]],.01)
  // Back plate and the buffer that catches the bolt.
  g.hull(D,'z',[[REAR-.14,0,0,0,0,section(.29,-.36,.34,.1)],[REAR+.02,0,0,0,0,section(.35,-.43,.41,.1)]],.02)
  bolts(g.at([0,0,REAR-.13],[0,PI,0]),[[-.21,.25],[.21,.25],[-.21,-.27],[.21,-.27]],0,.03)
  tube(g,C,[[.13,REAR-.1],[.21,REAR-.1],[.21,REAR-.24],[.185,REAR-.27],[.185,REAR-.44],[.165,REAR-.47],[.13,REAR-.47]],28,10)
  if(!far(g))for(let i=0;i<3;i++)g.disk(D,[0,0,REAR-.3-i*.055],'z',.195,.025,.006,22)
  if(far(g))return
  // Slot of the cocking handle on the outer side, and the plaque.
  const o=g.at([-.33,0,0],[0,-PI/2,0])
  o.pad('bore',[-.86,-.1,.05],.6,.09,.02,.03,.003);o.border(S,shape(.7,.19,.06).map(([x,y])=>[x-.86,y-.1]),.03,.064,.05,.008)
  plaque(g.at([.376,0,0],[0,PI/2,0]),[.9,.12,0],.24,.15)
  // Where the empty cases fall, in front of the box: a chute with a lip, open at the bottom.
  g.hull(D,'y',[[-.66,.05,.86,.34,.26,.04],[-.38,.02,.84,.42,.32,.05]],.012);g.at([.05,-.662,.86]).pad('bore',O,.25,.02,.17,.03,.003,'z')
}
// The tray that the belt runs into, under the cover. Its mouth is on the outer side of the gun.
function tray(f,g){
  if(far(f))return
  const m=g.at([-.33,WHEEL[1]+RUN-.02,BELT],[0,-PI/2,0])
  g.pad('bore',[0,.392,.02],.5,1.12,.02,.04,.003,'y')
  for(const z of [-.47,.53])g.pad(S,[.02,.42,z],.54,.07,.07,.015,.008)
  for(const x of [-.12,.12])g.pad(S,[x,.41,.03],.05,.9,.03,.01,.005,'y')
  m.pad('bore',O,1.02,.2,.03,.03,.003);m.border(S,shape(1.14,.29,.05),-.04,.05,.05,f.lite?0:.01)
}
// The cover over the feed. It is hinged at the front and opens when the crew has to clear a round.
export const HINGE=[X,.42,1]
export function lid(f){
  const g=f.at([X,0,0]),s=(w,h)=>{const c=Math.min(.09,(h-.36)*.4);return [[-w,.36],[-w,h-c],[-w+c*1.1,h],[w-c*1.1,h],[w,h-c],[w,.36]]},y=WHEEL[1]+RUN
  const H=new Shell('z',[[-.62,s(.27,.47)],[-.5,s(.31,.62)],[.62,s(.31,.62)],[.98,s(.25,.47)]]),e=edges(H)
  H.piece(g,L,-.62,.62,{bevel:.022}).piece(g,A,.655,.98,{bevel:.018})
  // A lip over the mouth keeps rain and splinters out.
  g.hull(L,'x',[[-.62,BELT,y+.1,1.0,.035,.012],[-.5,BELT,y+.145,1.1,.05,.015],[-.27,BELT,y+.155,1.1,.06,.015]],.01)
  if(far(f))return
  const u=H.on(g,e.up,.06,.5)
  for(const k of [-1,1]){u.pad(A,[k*.115,0,.012],.075,.92,.05,.03,.014);stud(u,k*.17,.5,0,.028)}
  g.link(S,[-.3,.42,1],[.3,.42,1],.05,.01,18);for(const x of [-.17,.17])g.disk(D,[x,.42,1],'x',.064,.1,.01,18)
  // The latch, with a finger loop, and the pawls that hold the belt down.
  g.pad(S,[0,.46,-.66],.2,.12,.08,.025,.012);g.link(C,[-.13,.5,-.7],[.13,.5,-.7],.028,.006,12)
  for(const x of [-.1,.1])g.pad(D,[x,.35,.03],.09,.5,.06,.02,.01,'y')
}
// The box under the receiver, hung on two brackets. The slot at the back shows the brass inside.
function box(f,g){
  const w=.94,h=.74,l=1.3,b=g.at([-.4,-.96,BELT+.02])
  const P=[[-w/2+.05,h/2],[w/2-.05,h/2],[w/2,h/2-.05],[w/2,-h/2+.22],[w/2-.2,-h/2],[-w/2+.2,-h/2],[-w/2,-h/2+.22],[-w/2,h/2-.05]]
  const K=new Shell('z',[[-l/2,P],[l/2,P]]),e=edges(K)
  K.piece(b,L,-l/2+.05,l/2-.05,{bevel:.03})
  for(const k of [-1,1])K.piece(b,A,k>0?l/2-.09:-l/2-.01,k>0?l/2+.01:-l/2+.09,{bevel:.016,grow:.022})
  // Brackets with their pins.
  for(const z of [-.42,.46]){
    g.plate(C,'z',[[-.28,-.36],[.28,-.36],[.28,-.5],[.2,-.62],[-.34,-.62],[-.34,-.5]],z-.045,z+.045,.014)
    if(!f.lite)for(const x of [-.2,.16])g.disk('nickel',[x,-.5,z],'z',.045,.13,.01,16)
  }
  if(far(f))return
  K.band(b,D,-.34,-.29,.014).band(b,D,.29,.34,.014)
  stencil(K.on(b,e.in,0,.5),'BELT',[0,.03,.004],.17,'stencil')
  // Its back wall.
  const r=b.at([0,0,-l/2-.01],[0,PI,0])
  r.pad('bore',[.05,0,0],.52,.4,.02,.05,.003);r.border(S,shape(.62,.5,.09).map(([x,y])=>[x+.05,y]),-.02,.04,.055,f.lite?0:.012)
  for(let j=0;j<3;j++)for(let i=0;i<4;i++)r.disk('brass/bronze',[.05+(i-1.5)*.125+(j%2?.03:-.03),(j-1)*.125,0],'z',.056,.05,f.lite?0:.008,12)
  // The way out, with a steel lip that the belt climbs over.
  const m=[WHEEL[0]+.4-RUN,h/2,-.02]
  b.pad('bore',[m[0],m[1]+.005,m[2]],.26,1.04,.02,.03,.003,'y');b.border(S,shape(.36,1.14,.05).map(([x,z])=>[x+m[0],z+m[2]]),h/2-.02,h/2+.055,.05,f.lite?0:.01,'y')
  b.pad(A,[.17,h/2+.02,0],.5,l-.24,.06,.05,.014,'y')
}
// The cheek that carries the sprocket, on the muzzle side, so that the belt stays in sight.
function cheek(f,g){
  const z=BELT+.36,[x,y]=WHEEL
  g.plate(C,'z',[[-.28,y+.16],[x+.02,y+.17],[x-.13,y+.08],[x-.13,y-.1],[x+.02,y-.18],[-.28,-.26]],z,z+.07,.014)
  g.disk(S,[x,y,z+.05],'z',.13,.12,.016,24);g.disk(D,[x,y,z+.12],'z',.075,.05,.012,6)
  g.link(S,[x,y,BELT-.33],[x,y,z],.045,.008,14)
}
function cage(f,g){
  for(const z of BAYS.slice(1)){g.plate(C,'z',hex(CORNER+.045),z-.045,z+.045,.014);if(!f.lite)for(const [x,y] of hex(CORNER+.002).filter((_,i)=>i%2))stud(g,x,y,z+.045,.022)}
  for(const [x,y] of hex(CORNER-.012))g.link(S,[x,y,BAYS[0]-.02],[x,y,BAYS.at(-1)],.032,.006,10)
  for(let b=0;b<3;b++)for(let k=0;k<6;k++){
    const t=g.at(O,[0,0,k*PI/3]).at([0,FLAT,(BAYS[b]+BAYS[b+1])/2],[-PI/2,0,0]),bay=BAYS[b+1]-BAYS[b]-.09
    // The underside is a closed trough that shields the gas tube.
    if(k===3)t.pad(A,[0,0,-.03],.3,bay,.06,.02,.01)
    else if(!f.crowd)t.border(L,shape(.315,bay,.06),-.07,0,.05,f.lite?0:.012)
  }
  // Gas tube, from the block at the end of the cage back to the receiver.
  g.link(S,[0,-.42,FRONT+.2],[0,-.42,BAYS.at(-1)-.02],.075,.01,18)
  g.hull(C,'z',[[BAYS.at(-1)-.2,0,-.38,.26,.28,.06],[BAYS.at(-1)+.05,0,-.36,.24,.24,.06]],.014)
  g.disk(D,[0,-.42,BAYS.at(-1)-.22],'z',.095,.06,.012,20);g.disk(D,[0,-.42,FRONT+.32],'z',.1,.08,.012,20)
  if(far(f))return
  // Front sight between two ears.
  const z=BAYS.at(-1)
  g.pad(C,[0,FLAT+.075,z],.24,.09,.16,.02,.01)
  for(const s of [-1,1])g.plate(C,'x',[[z-.08,FLAT+.1],[z-.05,FLAT+.3],[z+.03,FLAT+.3],[z+.08,FLAT+.1]],s*.085-.016,s*.085+.016,.005)
  g.pad(S,[0,FLAT+.2,z],.025,.2,.035,.005,.003)
  // Rear sight and a handle to lift the barrel out by.
  g.link(S,[0,FLAT+.02,BAYS[1]],[0,FLAT+.26,BAYS[1]-.08],.035,.008,14);g.link('rubber',[0,FLAT+.25,BAYS[1]-.04],[0,FLAT+.25,BAYS[1]-.52],.055,.014,16)
}
export function body(f,fit){
  const g=f.at([X,0,0])
  shoe(f,-.52)
  receiver(f,g);tray(f,g);box(f,g);cheek(f,g);cage(f,g)
  if(!far(f))umbilical(f,fit,[X+.124,-.41,-.98])
  if(fit)handle(f,fit,-.5)
}
// The barrel in pieces, one for each bay, so that the heat can move along it.
const core=.125,fin=.205
export const bay=i=>f=>{
  const g=f.at([X,0,0]),a=i?BAYS[i]:BAYS[0]-.2,b=BAYS[i+1],n=f.crowd?0:f.lite?4:8,start=BAYS[i]+.05,pitch=(b-.05-start)/(n||1)
  const p=[[core,a]]
  for(let k=0;k<n;k++){const z=start+(k+.5)*pitch;p.push([core,z-pitch*.3],[fin,z-pitch*.2],[fin,z+pitch*.2],[core,z+pitch*.3])}
  p.push([core,b])
  if(f.crowd)g.disk('ember',[0,0,(a+b)/2],'z',fin*.9,b-a,0,6)
  else g.turn('ember',O,'z',p,20)
}
export function muzzle(f){
  const g=f.at([X,0,0]),a=BAYS.at(-1),z=a+.34
  tube(g,'ember',[[.066,a-.01],[.13,a-.01],[.13,z+.02],[.066,z+.02]],28,10)
  tube(g,D,[[.125,a+.11],[.165,a+.11],[.165,a+.19],[.125,a+.19]],28)
  // Booster: the gas that it catches throws the barrel back, and the belt runs on that. Six ribs hold a heavy
  // ring in front of the mouth, and the fire comes out between them.
  tube(g,S,[[.07,z],[.19,z],[.215,z+.03],[.215,z+.13],[.19,z+.16],[.07,z+.16]],32,12)
  tube(g,C,[[.15,TIP-.21],[.25,TIP-.21],[.285,TIP-.17],[.285,TIP-.015],[.27,TIP],[.2,TIP],[.15,TIP-.09]],32,12)
  tube(g,'soot/dark',[[.075,z+.14],[.115,z+.14],[.135,TIP-.1],[.11,TIP-.1]],28,10)
  if(far(f))return
  for(let i=0;i<6;i++)g.at(O,[0,0,i*PI/3]).plate(S,'x',[[z+.1,.14],[z+.1,.2],[TIP-.15,.26],[TIP-.15,.16]],-.032,.032,.008)
  g.disk('bore',[0,0,z+.02],'z',.1,.02,.003,20)
  for(let i=0;i<8;i++)g.at([0,0,z+.08],[0,0,(i+.5)*PI/4]).pad(D,[.217,0,0],.02,.05,.07,.01,.004)
}
// What runs with every shot: the cocking handle in its slot and the rod of the buffer.
export function bolt(f){
  const g=f.at([X,0,0]),o=g.at([-.33,-.1,-.62],[0,-PI/2,0])
  o.disk(S,[0,0,.1],'z',.04,.2,.008,16);o.disk(C,[0,0,.22],'z',.075,.09,.016,20)
  tube(g,'chrome',[[.02,REAR-.3],[.115,REAR-.3],[.115,REAR-.56],[.09,REAR-.585],[.02,REAR-.585]],24,10)
  g.disk('hazard',[0,0,REAR-.53],'z',.12,.035,.006,24)
}
