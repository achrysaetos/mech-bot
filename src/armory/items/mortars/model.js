// The mortar: six fat pipes in two ranks, tipped up behind the shoulder. A pipe slams down into its jacket when it
// fires and stays there, so everybody can see how many are left. When all are down the block tips level, its breeches
// meet the magazine behind it, six bombs go in at once, and the pipes come up again together.
import {O, PI, mix, shape, slab, pipe, stencil, chevrons, stud, ringOf, bolts, rail, eye, plaque, cylinder, far} from '../../../arsenal/gunsmith.js'
import {stand, sector} from '../shoulder/stand.js'

const {cos, sin}=Math
// The trunnions, and how far the pipes are tipped up at rest.
export const PIVOT=[0,1.14,.42],TILT=1.05
// Where a point of the level block is once it is tipped up.
export const tipped=([x,y,z],t=TILT)=>[x+PIVOT[0],PIVOT[1]+y*cos(t)+z*sin(t),PIVOT[2]-y*sin(t)+z*cos(t)]
// Axis of each pipe in the block, in the order in which they fire, and how far it reaches. The rank behind is longer.
export const PIPES=[[-.47,-.245],[0,-.245],[.47,-.245],[.47,.245],[0,.245],[-.47,.245]]
export const reach=y=>y>0?1.72:1.3
// How far a pipe goes down, and how far the bombs travel into the breeches.
export const SINK=.62,FEED=.5
const BORE=.152,WALL=.192,JACKET=.232,BREECH=-.72
const MAG=PIVOT[2]+BREECH-.05           // the front of the magazine
const block=f=>f.at(PIVOT,[-TILT,0,0])

export function base(f){
  stand(f,{y:PIVOT[1],z:PIVOT[2],wide:.8,r:.26,foot:[-.46,.62],paint:'olive'})
  // Two beams carry the magazine from the cheeks.
  for(const s of [-1,1]){
    f.plate('cast/frame','x',[[.1,.24],[.1,.6],[-.2,.7],[-1.28,.7],[-1.28,.56],[-.42,.24]],Math.min(s*.72,s*.84),Math.max(s*.72,s*.84),.014)
  }
  magazine(f.at([0,PIVOT[1],MAG]))
  // The motor that tips the block: its pinion runs on the arc at the outer trunnion.
  const m=[.99,PIVOT[1]-.47,PIVOT[2]-.12]
  f.disk('steel/mid',[m[0]+.01,m[1],m[2]],'x',.085,.1,.01,16)
  f.disk('cast/frame',[m[0]+.14,m[1],m[2]],'x',.15,.2,.02,28);f.disk('copper/bronze',[m[0]+.15,m[1],m[2]],'x',.156,.05,.006,28)
  if(!far(f))ringOf(f.face([m[0]+.24,m[1],m[2]],'x'),O,.1,6,.022)
}
// An open rack with a roof. Six bombs lie ready in the front half, the next six behind them under cover.
function magazine(f){
  const long=.96,w=.76,y=.52,mid=-long/2
  f.pad('cast/frame',[0,-y+.0,mid],2*w,.1,long,.03,.014)
  f.plate('olive','y',[[-w,-.0],[w,-.0],[w,-long+.12],[w-.12,-long],[-w+.12,-long],[-w,-long+.12]],y-.05,y+.05,.016)
  // Posts and the slab that covers the second load.
  for(const s of [-1,1]){
    f.pad('cast/frame',[s*(w-.056),0,-.075],.1,2*y,.12,.02,.012)
    const o=f.face([s*w,0,-long*.76],'x',s)
    slab(o,'olive',shape(.46,2*y-.1,.08),{t:.08,c:.03,b:.008})
    if(!far(f)){bolts(o,[[-.17,.4],[.17,.4],[-.17,-.4],[.17,-.4]],0,.024);if(s>0)stencil(o,'6',[0,.05,0],.36,'stencil')}
    f.pad('steel/mid',[s*(w-.03),0,-.31],.05,.06,.42,.012,.006)
  }
  // Each row of bombs slides on a shelf of its own.
  for(const row of [-.245,.245])f.pad('steel/mid',[0,row-.16,mid],2*w-.1,.02,long-.16,.01,.004)
  // Rear wall with the cylinders of the rammer.
  const r=f.face([0,0,-long],'z',-1)
  slab(r,'cast/frame',shape(2*w-.1,2*y-.06,.14),{t:.1,c:.035,b:.01})
  for(const x of [-.47,.47])cylinder(f,[x,0,-long+.06],[x,0,-long-.2],.12,{ports:0})
  if(!far(f)){
    r.panel('olive',shape(.5,.7,.08),-.02,.045,.022,.028,.01);bolts(r,[[-.66,.36],[.66,.36],[-.66,-.36],[.66,-.36]],0,.028)
    rail(r,[0,.18,.045],.32,.09);chevrons(r,[0,-.2,.045],.42,.1,6)
    for(const x of [-.5,.5])eye(f.at([x,y+.05,mid]),O,.62)
  }
}
// Six bombs, lying in the magazine at `z`.
export function load(f){
  const g=f.at([0,PIVOT[1],MAG])
  for(const back of [0,FEED])for(const [x,y] of PIPES)bomb(g.at([x,y,-.045-back]),back>0)
}
function bomb(f,hidden){
  const n=f.lite?10:22
  if(hidden&&far(f))return
  f.turn('bomb',O,'z',[[.06,-.44],[.1,-.42],[.142,-.36],[.142,-.16],[.12,-.075],[.075,-.02],[.03,0]],n)
  if(far(f))return
  f.disk('copper/bronze',[0,0,-.33],'z',.149,.04,.006,n);f.turn('steel/mid',O,'z',[[.052,-.035],[.03,.004],[.012,.012]],n)
}

export function battery(root){
  const f=block(root)
  // The casting that takes the kick: breeches behind, a clamp in front, and the side walls with the trunnions.
  f.hull('cast/frame','z',[[BREECH,0,0,1.4,.98,.16],[BREECH+.08,0,0,1.5,1.06,.17],[-.44,0,0,1.5,1.06,.17]],.016)
  f.hull('olive','z',[[-.1,0,0,1.5,1.06,.17],[.2,0,0,1.5,1.06,.17]],.02)
  for(const s of [-1,1]){
    f.plate('cast/frame','x',[[-.6,-.34],[-.5,-.46],[.12,-.46],[.12,.46],[-.5,.46],[-.6,.34]],Math.min(s*.7,s*.76),Math.max(s*.7,s*.76),.012)
    f.disk('steel/mid',[s*.8,0,0],'x',.19,.27,.016,28)
  }
  sector(f,[.99,0,0],.42,-2.75+.35,-.35)
  for(const [i,[x,y]] of PIPES.entries()){
    const q=f.at([x,y,0]),top=(y>0?.78:.42)+(x?0:.012)
    // Jacket, open in front, with the gland that wipes the pipe. Those in the middle stand out a little, over their neighbours.
    pipe(q,'cast/frame',[[WALL+.006,-.5],[JACKET,-.5],[JACKET,top],[WALL+.006,top]],32)
    pipe(q,'steel/mid',[[WALL+.004,top-.1],[JACKET+.028,top-.1],[JACKET+.028,top-.02],[JACKET+.01,top+.03],[WALL+.004,top+.03]],32)
    if(!far(f)){
      pipe(q,'copper/bronze',[[WALL+.003,top+.02],[WALL+.026,top+.02],[WALL+.02,top+.05],[WALL+.003,top+.05]],28)
      ringOf(q,[0,0,top-.02],JACKET+.0,0,.02,i)
    }
    // Breech ring.
    const b=q.face([0,0,BREECH],'z',-1)
    b.hoop('steel/mid',[0,0,.01],'z',.215,.155,.06,.01,28);b.disk('bore',[0,0,-.012],'z',.156,.04,.004,24)
  }
  // The rank behind is tied to the front one, and a rail for the crew runs along the top.
  f.pad('cast/frame',[0,.245,.66],1.24,.12,.1,.03,.01)
  if(!far(f)){
    const u=f.face([0,.53,.05],'y');chevrons(u,[0,0,0],1.1,.12,12);bolts(u,[[-.62,.08],[.62,.08],[-.62,-.08],[.62,-.08]],0,.026)
    const d=f.face([0,-.53,.05],'y',-1);bolts(d,[[-.62,.08],[.62,.08],[-.62,-.08],[.62,-.08]],0,.026);plaque(d,[0,0,0],.26,.14)
  }
}
// One pipe: polished where it slides, a thick lip in front, and soot.
export function tube(root,i){
  const [x,y]=PIPES[i],f=block(root).at([x,y,0]),end=reach(y),start=y>0?.5:.14
  pipe(f,'steel/mid',[[BORE,start-.3],[WALL,start-.3],[WALL,end-.34],[WALL,end-.02],[BORE,end-.02]],34,14)
  pipe(f,'soot/dark',[[BORE-.004,end-.36],[WALL+.018,end-.36],[WALL+.045,end-.3],[WALL+.045,end-.04],[WALL+.028,end],[BORE+.022,end],[BORE-.004,end-.03]],34,14)
  f.disk('bore',[0,0,end-.95],'z',BORE+.01,.04,.004,24)
  if(far(f))return
  pipe(f,'hazard',[[WALL-.002,end-.47],[WALL+.008,end-.47],[WALL+.008,end-.4],[WALL-.002,end-.4]],30)
}
