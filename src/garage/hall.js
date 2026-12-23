// The hall: steel frames, walls, roof, spine, cranes, launch door and tunnel. Every piece is drawn once and
// repeated along the hall. y is the real height above the floor in all of them.
import {InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Object3D, PlaneGeometry, Vector3} from 'three'
import {compact} from '../mech/build.js'
import {annularPrism, ccw, flatShade, insetPoly, prism} from '../../geometry-quality-kit/procedural-mesh.js'
import {O, PI, bar, beam, finishes, nut, nuts, panel, put, rail, shape, strut, vent} from './kit.js'
import {DOOR, HALL} from './plan.js'
import {BAY, FRAMES, KIND, LAMPS, TEETH, edges, floorwork, lettering, stencils} from './surfaces.js'

const R=PI/2,[X0,X1]=HALL.x,[Z0,Z1]=HALL.z,H=HALL.height
const own={
  frame:[0x3b444b,.2,.6],plated:[0x343c43,.22,.58],crane:[0x9c6b1e,.12,.52],slab:[0x3f464c,.3,.56],
  clad:[0x4a545c,.2,.58],roof:[0x30373d,.2,.66],duct:[0x7b8187,.75,.42],concrete:[0x77746d,0,.84],tread:[0x6a6d70,.8,.48],grate:[0x565a5e,.75,.5],
  red:[0x7c2117,.1,.5],pipe:[0x4d5a58,.15,.52],grey:[0x6d7270,.1,.6],
  pane:[0x0a1016,0,.2,0x8fb2d8,.6],sky:[0x0a0d10,0,.5,0x6f93c4,.16],bulb:[0xffe6c4,0,.3,0xffa64e,8],cold:[0xffffff,0,.3,0xc4deff,8],tube:[0xffffff,0,.3,0xbfd9ff,5],arena:[0,0,.9,0xffffff,1]
}
const kinds={frame:KIND.riveted,plated:KIND.riveted,crane:KIND.riveted,slab:KIND.riveted,clad:KIND.clad,roof:KIND.clad,concrete:KIND.concrete,tread:KIND.tread,grate:KIND.grate,pane:KIND.glass,arena:KIND.dawn}
// The geometry of one piece, with the kind of surface and the distance to its edges for steelwork().
export function mould(draw){
  const {geometry,pieces}=compact({id:'hall',finishes:{...finishes,...own},parts:{body:{base:new Matrix4(),frame:new Matrix4()}},build(f){f.kit.lite=false;draw(f.part('body'))}})
  geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight')
  for(const {mat,vertices:[from,count]} of pieces)for(let i=from;i<from+count;i++)geometry.attributes.finish.setW(i,kinds[mat]??KIND.plain)
  return edges(geometry)
}
// Round things here have no bevels: there are thousands of them, and all are thin or far away.
const pipe=(f,mat,p,q,r,n=8)=>{
  const a=new Vector3(...p),v=new Vector3(...q).sub(a),l=v.length()
  f.at(p,[Math.acos(v.y/l),Math.atan2(v.x,v.z),0,'YXZ']).turn(mat,O,'y',[[r,0],[r,l]],n,'pipe')
}
const disc=(f,mat,p,a,r,l,n=10)=>f.turn(mat,p,a,[[r,-l/2],[r,l/2]],n,'disc')
const circle=(r,n)=>Array.from({length:n},(_,i)=>[r*Math.cos(i*2*PI/n),r*Math.sin(i*2*PI/n)])
const plate=(f,mat,poly,z0,z1)=>f.add(mat,flatShade(prism(ccw(poly),z0,z1)))
const at=(poly,x,y)=>poly.map(([u,v])=>[u+x,v+y])
const flange=(f,p,a,r)=>disc(f,'steel',p,a,r,.09,10)
function handwheel(f,p,r=.2){
  const g=f.at(p);g.add('signal',flatShade(annularPrism(circle(r,12),circle(r*.8,12),-.02,.02,0,1)));pipe(g,'steel',[0,0,-.24],[0,0,.03],.022,8)
  for(let i=0;i<3;i++)bar(g,'signal',O,2*r*.86,.024,.02,[0,0,i*PI/3])
}
// A ladder with a rung every 0.3 m, and its safety cage from 2.4 m up.
function ladder(f,p,height,turn=O){
  const g=f.at(p,turn)
  for(const x of [-.22,.22])bar(g,'ochre',[x,height/2,.2],.05,height,.02)
  for(let y=.3;y<height;y+=.3)bar(g,'steel',[0,y,.2],.42,.024,.024)
  for(let y=1.5;y<height;y+=3)for(const x of [-.22,.22])bar(g,'steel',[x,y,.1],.04,.05,.2)
  for(let y=2.6;y<height;y+=1.2){
    const arc=Array.from({length:7},(_,i)=>[Math.cos(i*PI/6)*.36,.2+Math.sin(i*PI/6)*.62])
    for(let i=0;i<6;i++)strut(g,'ochre',[arc[i][0],y,arc[i][1]],[arc[i+1][0],y,arc[i+1][1]],.05,.012)
  }
  for(const i of [1.5,3,4.5])bar(g,'ochre',[Math.cos(i*PI/6)*.36,height/2+1.3,.2+Math.sin(i*PI/6)*.62],.04,height-2.6,.012)
}
// A lamp in a wire cage, as on every ship and in every tunnel.
function bulkhead(f,p,mat='bulb'){
  const g=f.at(p)
  disc(g,'deep',[0,0,-.1],'z',.15,.09,10);g.turn(mat,[0,0,-.055],'z',[[.1,0],[.1,.06],[.04,.125]],8)
  for(const a of [0,R])bar(g,'steel',[0,0,.09],.25,.014,.014,[0,0,a])
}

// ---- the frame ----
function column(f){
  f.plate('concrete','y',at(shape(1.5,1,.14),0,.5),0,1.15,.05)
  bar(f,'steel',[0,1.18,.5],1.05,.07,.86);for(const x of [-.42,.42])for(const z of [.2,.8])f.turn('bright',[x,1.2,z],'y',[[.05,0],[.05,.09],[.02,.16]],6)
  for(const [y,h] of [[10.85,19.2],[23.6,5.6]]){
    bar(f,'frame',[0,y,.62],.64,h,.05);bar(f,'frame',[0,y,.1],.64,h,.05);bar(f,'plated',[0,y,.36],.05,h,.48)
  }
  for(let i=0;i<8;i++){
    const y=2.7+i*2.35
    bar(f,'plated',[0,y,.66],.64,.62,.035);for(const s of [-1,1])bar(f,'plated',[s*.17,y,.36],.28,.05,.5)
  }
  for(let i=0;i<14;i++)for(const s of [-1,1])strut(f,'steel',[s*.29,1.5+i*1.35,i%2?.1:.6],[s*.29,2.85+i*1.35,i%2?.6:.1],.075,.02)
  bar(f,'ochre',[0,2.02,.665],.68,1.5,.06)
  // The bracket that carries the crane rail.
  f.plate('plated','x',[[.6,18.2],[.85,18.2],[2.1,19.9],[2.1,20.3],[.6,20.3]],-.05,.05,.01)
  bar(f,'frame',[0,20.3,1.3],.62,.07,1.75);bar(f,'frame',[0,18.98,1.42],.5,.05,2.2,[-.93,0,0])
  // Lamp, conduit and switch box.
  strut(f,'steel',[0,4.5,.7],[0,4.5,1.02],.05);bar(f,'deep',[0,4.42,1],.3,.36,.05);bulkhead(f,[0,LAMPS.column[1],X1-LAMPS.column[0]])
  pipe(f,'steel',[.22,1.6,.7],[.22,20,.7],.022,6);bar(f,'grey',[.2,1.62,.75],.2,.3,.12)
  for(const y of [3.4,6.8,10.2,13.6,17])bar(f,'steel',[.22,y,.7],.1,.04,.07)
}
// One bay of the wall between two frames: concrete, then ribbed sheet on girts, then a band of windows.
function shell(f,louvre){
  const w=BAY,z=.12
  bar(f,'concrete',[0,2.6,0],w,5.2,.36);bar(f,'steel',[0,5.24,.1],w,.09,.5)
  bar(f,'clad',[0,10.9,-.08],w,11.3,.06);bar(f,'clad',[0,23.7,-.08],w,6.8,.06)
  for(const y of [7.6,10,12.4,14.8]){bar(f,'frame',[0,y,z],w,.24,.03);for(const s of [-1,1])bar(f,'frame',[0,y+s*.11,z-.09],w,.025,.2)}
  for(const y of [16.7,20.1])beam(f,'frame',[0,y,.1],w,.3,.26,.03)
  if(louvre)for(let i=0;i<14;i++)bar(f,'deep',[0,17+i*.215,.05],w-.7,.2,.02,[-.7,0,0])
  else{
    bar(f,'pane',[0,18.4,-.04],w-.7,3,.02);bar(f,'frame',[0,18.4,.03],w-.7,.07,.08)
    for(let i=0;i<=6;i++)bar(f,'frame',[(i/6-.5)*(w-.7),18.4,.03],.07,3.1,.1)
  }
  for(const x of [-1.7,1.7])bar(f,'frame',[x,10.9,z-.14],.12,11,.08)
  // The crane rail along the wall.
  beam(f,'plated',[0,20.8,1.8],w,.9,.36,.06);bar(f,'bright',[0,21.29,1.8],w,.09,.08)
  for(const x of [-1.67,1.67])bar(f,'plated',[x,20.8,1.8],.03,.8,.34)
  // Pipes run along the top of the concrete.
  for(const [y,r,m,d] of [[6.05,.17,'pipe',.52],[6.52,.1,'red',.5],[6.82,.06,'steel',.44]]){pipe(f,m,[-w/2,y,d],[w/2,y,d],r,r>.1?12:8);if(r>.08)flange(f,[-w/2+.5,y,d],'x',r*1.55)}
  for(const x of [-2.4,1.1]){bar(f,'steel',[x,6.35,.3],.07,1.2,.06);for(const y of [5.86,6.4,6.74])bar(f,'steel',[x,y,.42],.07,.05,.3)}
}
function plain(f){
  shell(f,false)
  // A handrail of pipe, a cable tray and a power cabinet.
  for(const y of [4.55,4.75])pipe(f,'iron',[-BAY/2,y,.26],[BAY/2,y,.26],.045,6)
  for(let i=0;i<5;i++)bar(f,'steel',[(i-2)*1.35,4.65,.24],.05,.36,.1)
  f.pad('grey',[-1.5,1.35,.38],1.1,2.1,.42,.03,.02);panel(f,'grey',at(shape(.98,1.9,.02),-1.5,1.35),.55,.61,.02,.03,.008)
  vent(f,[-1.5,2.05,.6],.6,.3,3,'grey',.03);bar(f,'ochre',[-1.62,1.35,.62],.2,.18,.01);bar(f,'bright',[-1.1,1.3,.63],.03,.2,.05);bar(f,'green',[-1.2,2.05,.62],.04,.04,.02)
  for(const x of [-1.8,-1.5,-1.2])pipe(f,'iron',[x,2.4,.36],[x,4.5,.3],.035,6)
  bar(f,'concrete',[-1.5,.12,.4],1.4,.24,.7)
  // A hydrant with its wheel.
  pipe(f,'red',[1.7,6.5,.5],[1.7,1.15,.5],.075,10);flange(f,[1.7,1.75,.5],'y',.14);flange(f,[1.7,1.2,.5],'y',.14);pipe(f,'red',[1.7,1.25,.5],[1.7,1.25,.82],.085,10);disc(f,'brass',[1.7,1.25,.86],'z',.1,.1,8);handwheel(f,[1.7,1.75,.82],.17)
}
function busy(f){
  shell(f,true)
  // A door for people, 2.1 m high, with its lamp, and a ladder up to the crane rail.
  bar(f,'gap',[-1.5,1.08,.18],1.04,2.16,.05);bar(f,'signal',[-1.5,1.06,.2],.94,2.06,.04)
  for(const s of [-1,1])bar(f,'steel',[-1.5+s*.54,1.1,.24],.09,2.24,.16);bar(f,'steel',[-1.5,2.2,.24],1.17,.09,.16)
  f.pad('deep',[-1.5,1.62,.225],.42,.3,.02,.03,.004);bar(f,'bright',[-1.16,1.02,.25],.14,.03,.06);bar(f,'deep',[-1.5,.02,.5],1.3,.04,.7)
  bar(f,'deep',[-1.5,2.52,.24],.56,.2,.1);bar(f,'green',[-1.5,2.52,.3],.48,.13,.02)
  ladder(f,[2.35,0,.3],20.6)
  for(const s of [-1,1])strut(f,'steel',[s*3,5.6,.02],[-s*3,16.4,.02],.1,.03)
  f.disk('steel',[0,11,.03],'z',.34,.05,.01,16)
  f.pad('signal',[.35,1.5,.3],.5,.72,.24,.03,.015);bar(f,'chalk',[.35,1.6,.425],.3,.1,.006)
  // Valves on a riser.
  pipe(f,'pipe',[1.25,6,.52],[1.25,.4,.52],.12,12);for(const y of [1.1,3.2])flange(f,[1.25,y,.52],'y',.2);f.pad('pipe',[1.25,1.35,.52],.3,.34,.3,.06,.02);handwheel(f,[1.25,1.35,.9],.23)
  bar(f,'concrete',[1.25,.2,.45],.7,.4,.6)
}
// A roof truss, and everything that hangs on it as far as the next one. The front looks to the entrance.
function truss(f){
  const n=16,step=(X1-X0)/n,x=i=>X0+i*step,lo=23.6,hi=26.35
  for(const z of [-.12,.12]){
    bar(f,'roof',[0,lo,z],X1-X0,.24,.05);bar(f,'roof',[0,hi,z],X1-X0,.24,.05)
    for(let i=0;i<n;i++)strut(f,'roof',[x(i),i%2?lo:hi,z],[x(i+1),i%2?hi:lo,z],.16,.04)
  }
  for(let i=0;i<=n;i++){
    bar(f,'roof',[x(i),(lo+hi)/2,0],.14,hi-lo,.1);bar(f,'plated',[x(i),i%2?lo+.12:hi-.12,0],1.1,.6,.03)
    bar(f,'roof',[x(i),26.62,-BAY/2],.14,.28,BAY)
  }
  bar(f,'roof',[0,26.86,-BAY/2],X1-X0,.05,BAY)
  for(const s of [-1,1]){
    bar(f,'sky',[s*8.6,26.8,-BAY/2],2.1,.03,BAY-.8)
    strut(f,'roof',[s*3.1,lo,0],[s*12.5,lo,-BAY],.1);strut(f,'roof',[s*12.5,lo,0],[s*21.8,lo,-BAY],.1)
    // Ventilation, with a grille that blows down.
    const d=s*17.2;pipe(f,'duct',[d,22.55,0],[d,22.55,-BAY],.62,16)
    for(const z of [-.05,-BAY/2])disc(f,'steel',[d,22.55,z],'z',.69,.08,16)
    bar(f,'duct',[d,21.75,-1.7],.8,.6,1.1);vent(f.at([d,21.44,-1.7],[R,0,0]),O,.76,1.05,3,'steel',.05)
    for(const o of [-.7,.7])bar(f,'steel',[d+o,23.1,0],.03,1.1,.06)
    // Cable tray.
    for(const o of [-.34,.34])bar(f,'steel',[s*10.6+o,23.2,-BAY/2],.03,.12,BAY)
    for(let i=0;i<9;i++)bar(f,'steel',[s*10.6,23.16,-(i+.5)*BAY/9],.66,.02,.05)
    for(const [o,r] of [[-.2,.055],[-.06,.045],[.07,.06],[.22,.04]])pipe(f,'iron',[s*10.6+o,23.22,0],[s*10.6+o,23.22,-BAY],r,5)
    // Sprinklers.
    for(const at of [5.4,14,21.2]){
      pipe(f,'red',[s*at,23.2,0],[s*at,23.2,-BAY],.045,6)
      for(const z of [-1.7,-5]){pipe(f,'red',[s*at,23.2,z],[s*at,22.95,z],.022,4);disc(f,'brass',[s*at,22.93,z],'y',.06,.02,6)}
    }
    // A pendant lamp, small and cold.
    pipe(f,'iron',[s*13,23.5,-BAY/2],[s*13,22.3,-BAY/2],.02,4);f.turn('deep',[s*13,22,-BAY/2],'y',[[.38,0],[.36,.06],[.1,.34]],10);f.turn('tube',[s*13,22.02,-BAY/2],'y',[[.12,-.04],[.3,0]],8)
  }
}
// The spine: a walkway under the middle of the roof with a crane rail on each side. x runs along the hall.
function spine(f){
  for(const s of [-1,1]){
    beam(f,'plated',[0,20.8,s*1.4],BAY,.9,.36,.06);bar(f,'bright',[0,21.29,s*1.4],BAY,.09,.08)
    for(const x of [-2.5,-.83,.83,2.5])bar(f,'plated',[x,20.8,s*1.4],.03,.8,.34)
    rail(f,[0,20.5,s*.96],BAY,O,'ochre',1.12)
    for(const x of [-BAY/2+.2])bar(f,'frame',[x,22.4,s*1.12],.12,2.9,.05)
    pipe(f,'iron',[-BAY/2,20.36,s*.5],[BAY/2,20.36,s*.5],.05,6)
  }
  bar(f,'grate',[0,20.47,0],BAY,.03,1.9)
  for(let i=0;i<4;i++)bar(f,'frame',[(i-1.5)*BAY/4,20.38,0],.08,.13,2.6)
  bar(f,'deep',[0,20.24,0],1.9,.1,.24);bar(f,'tube',[0,20.18,0],1.8,.035,.1)
}

// ---- the cranes ----
// The bridge, from the spine to the wall: x runs across the hall.
const SPAN=21.8
function crane(f){
  for(const z of [-.95,.95]){
    f.hull('crane','x',[[-SPAN/2,z,22.15,.52,.62],[-SPAN/2+1.8,z,22.3,.52,1.25],[SPAN/2-1.8,z,22.3,.52,1.25],[SPAN/2,z,22.15,.52,.62]].map(([t,z,y,w,h])=>[t,z,y,w,h,[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]]),.02)
    bar(f,'bright',[0,22.96,z],SPAN-1,.07,.07)
    for(let i=-4;i<=4;i++)bar(f,'crane',[i*2.2,22.3,z],.05,1.27,.6)
  }
  for(const s of [-1,1]){
    f.pad('crane',[s*(SPAN/2),21.83,0],.46,.62,3.9,.06,.03)
    for(const z of [-1.55,1.55]){f.disk('steel',[s*SPAN/2,21.6,z],'x',.27,.16,.02,18);f.pad('deep',[s*(SPAN/2-.38),21.9,z*.9],.5,.42,.6,.06,.02)}
    for(const z of [-2.02,2.02])f.disk('rubber',[s*SPAN/2,21.83,z],'z',.12,.16,.03,10)
    bar(f,'red',[s*(SPAN/2-1.2),21.55,1.25],.16,.09,.1)
  }
}
// The trolley with its hook. y=0 is the rail of the bridge, so that it can swing.
const DROP=9.4
function trolley(f){
  bar(f,'deep',[0,.12,0],2.3,.16,2.2);f.pad('crane',[-.3,.5,0],1.2,.6,1.5,.08,.03);f.disk('steel',[-.3,-.12,0],'x',.34,1.1,.02,18)
  f.disk('grey',[.75,.45,.3],'x',.24,.7,.02,14);f.pad('deep',[.75,.4,-.5],.6,.5,.5,.05,.02)
  for(const x of [-.55,-.4,-.2,-.05])pipe(f,'iron',[x,-.2,0],[-.3+(x+.3)*.7,-DROP+.5,0],.016,5)
  f.pad('crane',[-.3,-DROP,0],.62,1,.44,.12,.03);for(const x of [-.2,.2])f.disk('steel',[-.3,-DROP+.12,x],'z',.3,.05,.01,18)
  for(let i=0;i<3;i++)f.at([-.3,-DROP-.3+i*.2,.225]).plate('iron','z',[[-.3,-.05],[.3,.05],[.3,.12],[-.3,.02]],-.004,.004,.001)
  f.disk('steel',[-.3,-DROP-.62,0],'y',.1,.3,.01,12)
  const hook=Array.from({length:12},(_,i)=>{const a=1.75-i*.4,r=.34;return [-.3+Math.cos(a)*r,-DROP-1.12+Math.sin(a)*r,0]})
  hook.slice(1).forEach((p,i)=>strut(f,'steel',hook[i],p,.17-.007*i,.15-.006*i))
}

// ---- the launch door ----
const D=DOOR.width/2,T=DOOR.height,DEPTH=1.5
// One leaf. s is -1 for the left one.
function leaf(f,s){
  const inner=0,outer=D+.7,mid=s*(outer+inner)/2,wide=outer-inner,z=DEPTH/2
  bar(f,'slab',[mid,T/2+.1,0],wide,T-.2,DEPTH)
  for(let n=s<0?1:0;n<8;n+=2)bar(f,'gap',[s*.002,(n+.5)*TEETH.pitch,0],.02,TEETH.tall+.2,.8)
  const g=f.at([0,0,z])
  // Deep horizontal girders over plate, as on a dock gate.
  for(let i=0;i<=5;i++){const y=.55+i*(T-.9)/5;g.at([mid,y,0]).hull('plated','x',[-wide/2+.1,wide/2-.1].map(t=>[t,.2,0,.56,.72,.12]),.03)}
  for(let i=0;i<5;i++)for(let j=0;j<4;j++){
    const y=.55+(i+.5)*(T-.9)/5,x=s*(inner+.95+(j+.5)*(wide-1.4)/4),w=(wide-1.4)/4-.32,h=(T-.9)/5-.95
    panel(g,j===1||i===4?'slab':'plated',at(shape(w,h,.14),x,y),0,.17,.05,.07,.03);nuts(g,.17,.045,[x-w/2+.2,y-h/2+.2],[x+w/2-.2,y-h/2+.2],[x-w/2+.2,y+h/2-.2],[x+w/2-.2,y+h/2-.2])
  }
  for(let j=1;j<4;j++)bar(g,'plated',[s*(inner+.95+j*(wide-1.4)/4),T/2,.12],.22,T-1,.34)
  // Hazard paint along the edge that closes, and along the foot.
  for(let i=0;i<13;i++){const y=.4+i*1.45;g.plate(i%2?'ochre':'iron','z',[[s*.5,y],[s*1.12,y+.62],[s*1.12,y+2.07],[s*.5,y+1.45]].map(([a,b])=>[a,Math.min(T-.1,b)]),0,.05,.006)}
  g.code(s*6.7,T*.565,.52,5.2,'chalk',s<0?'C':'7')
  // Housings of the lock, wheels on the rail, and steps for the crew.
  for(const y of [3.1,8,12.9]){g.pad('crane',[s*1.75,y,.3],s<0?1.9:.9,.86,.62,.12,.04);g.hoop('steel',[s*.98,y,.3],'x',.34,.25,.2,.02,18);nuts(g,.62,.05,[s*2.1,y+.3],[s*2.1,y-.3],[s*1.5,y+.3],[s*1.5,y-.3])}
  for(let i=0;i<4;i++)f.disk('steel',[s*(2+i*3),.2,z+.1],'z',.2,.2,.02,18)
  for(let y=.5;y<17.8;y+=.3)bar(g,'steel',[s*11.3,y,.62],.42,.026,.026)
  for(const o of [-.22,.22])bar(g,'ochre',[s*11.3+o,9.2,.6],.04,17.4,.05)
  for(const y of [2.2,16.8])g.pad('deep',[s*3.2,y,.4],.5,.26,.1,.04,.01)
}
// The lugs of a leaf reach across to pockets in the other one. They cast no shadow: the light behind the door comes
// from a whole wall, so behind a lug it closes again after a few metres.
function lugs(f,s){
  for(let n=s<0?0:1;n<8;n+=2){
    const y=(n+.5)*TEETH.pitch,t=TEETH.tall/2,l=TEETH.reach
    f.plate('crane','z',[[s*.7,y-t-.12],[0,y-t-.12],[-s*l,y-t+.1],[-s*l,y+t-.1],[0,y+t+.12],[s*.7,y+t+.12]],-.34,.34,.05,'lug')
    bar(f,'bright',[-s*(l*.45),y,.35],l*.7,.3,.02)
  }
}
// The pins of the lock. They sit in the left leaf and hold the right one.
const pin=f=>{f.disk('bright',[-.2,0,0],'x',.215,3.1,.05,18);f.disk('ochre',[-1.6,0,0],'x',.3,.24,.02,18);f.disk('signal',[1.1,0,0],'x',.222,.16,.01,18)}
const LOCKS=[3.1,8,12.9]
function gate(f,floods){
  const g=f.at([0,0,Z0])
  for(const s of [-1,1]){
    // The end wall beside the door, on concrete up to 6 m.
    const x=s*(D+X1)/2,w=X1-D
    bar(g,'concrete',[x,3,-.3],w,6,.6);bar(g,'clad',[x,16.5,-.36],w,21,.4);bar(g,'steel',[x,6.05,.05],w,.1,.3)
    for(const y of [8.6,11.4,14.2,17])beam(g,'frame',[x,y,-.02],w,.26,.24,.03)
    for(const o of [4.4,8.6])beam(g,'frame',[s*(D+o),13.6,.1],15.2,.4,.4,.04,[0,0,R])
    // The jamb: a pier of riveted plate that the leaf runs behind.
    g.hull('plated','y',[[0,s*(D+1.1),.35,2.2,2.3,.12],[T+2.6,s*(D+1.1),.35,2.2,2.3,.12]],.05)
    const j=g.at([s*(D+1.1),0,1.5])
    for(let i=0;i<5;i++)panel(j,'frame',at(shape(1.75,3.3,.1),0,3.1+i*3.75),0,.1,.05,.05,.02)
    for(let i=0;i<12;i++)j.plate(i%2?'ochre':'iron','z',[[-1.06,.1+i*.56],[-.84,.1+i*.56+.22],[-.84,.1+i*.56+.78],[-1.06,.1+i*.56+.56]].map(([u,v])=>[u*s,v]),0,.03,.004)
    for(const y of [4.98,8.73,12.48,16.23]){bar(j,'deep',[0,y,.06],.9,.2,.12);bar(j,'tube',[0,y,.13],.72,.07,.03)}
    f.at([s*(D+1.1),0,Z0+1.52]).pad('ochre',[0,.55,.03],1.9,.9,.12,.06,.02)
    bulkhead(g,[s*(D+3.4),3.3,.2]);bulkhead(g,[s*(D+8),3.3,.2])
    // The drive of the leaf, a door for people and a ladder to the bridge over the door.
    g.pad('crane',[s*(D+4.4),.95,1],2.1,1.5,1.4,.1,.04);g.disk('grey',[s*(D+4.4),1.1,1.95],'z',.5,.6,.04,20);vent(g,[s*(D+4.4),.8,1.72],1.2,.7,5,'deep',.05);pipe(g,'pipe',[s*(D+5.2),1.7,.9],[s*(D+5.2),6.6,.35],.1,10)
    bar(g,'gap',[s*(D+7),1.08,.02],1.04,2.16,.05);bar(g,'signal',[s*(D+7),1.06,.05],.94,2.06,.04);for(const o of [-.54,.54])bar(g,'steel',[s*(D+7)+o,1.1,.1],.09,2.24,.16);bar(g,'steel',[s*(D+7),2.2,.1],1.17,.09,.16)
    bar(g,'deep',[s*(D+7),2.55,.1],.66,.24,.1);bar(g,'green',[s*(D+7),2.55,.16],.56,.16,.02)
    ladder(g,[s*(D+2.9),0,.3],21.5)
    // Lamps that wash the door.
    g.at([s*LAMPS.door[0],LAMPS.door[1],LAMPS.door[2]-Z0],[0,s*2.7,0]).at(O,[.5,0,0]).pad('deep',[0,0,-.16],1.3,.6,.3,.06,.02)
    const l=g.at([s*LAMPS.door[0],LAMPS.door[1],LAMPS.door[2]-Z0],[0,s*2.7,0]).at(O,[.5,0,0]);for(const o of [-.33,.33]){l.hoop('steel',[o,0,.02],'z',.27,.22,.1,.01,16);l.disk('cold',[o,0,0],'z',.21,.05,.01,16)}
    strut(g,'steel',[s*(D+1.1),16.6,1.5],[s*LAMPS.door[0],16.9,2.4],.12)
  }
  // The header with its walkway, the windows over it, and the rail in the floor.
  g.hull('plated','x',[-D-2.3,D+2.3].map(t=>[t,.35,T+1.4,2.4,2.6,.14]),.05)
  for(let i=0;i<9;i++){panel(g.at([(i-4)*3,T+1.4,1.55]),i%2?'frame':'slab',shape(2.7,2.1,.12),0,.1,.05,.05,.02)}
  for(let i=0;i<17;i++)g.plate(i%2?'ochre':'iron','z',[[-12+i*1.41,T+.12],[-12+i*1.41+.6,T+.12],[-12+i*1.41+.3,T+.5],[-12+i*1.41-.3,T+.5]].map(([x,y])=>[x+1.41/2,y]),1.55,1.6,.004)
  bar(g,'grate',[0,T+2.74,1.3],29,.04,1.4);rail(g,[0,T+2.76,1.95],29,O,'ochre',1.5)
  bar(g,'clad',[0,24.6,-.3],2*D+4.6,6.4,.2);bar(g,'pane',[0,23.4,-.12],22,2,.02);for(let i=0;i<=20;i++)bar(g,'frame',[(i/20-.5)*22,23.4,-.04],.09,2.1,.14);bar(g,'frame',[0,23.4,-.04],22,.08,.14)
  bar(g,'steel',[0,.04,-.55],2*D+1,.08,.5);bar(g,'bright',[0,.1,-.55],2*D+1,.05,.12);bar(g,'tread',[0,.02,1],2*D,.04,1.8)
  for(const s of [-1,1])for(let i=0;i<4;i++){g.pad('deep',[s*(3+i*2.5),T-.12,1.1],1,.24,.5,.05,.02)}
  // The big lamps hang on arms: the ones in front of the berths from the spine, the ones behind them from the wall.
  for(const {at:[x,y,z]} of floods){
    const s=Math.sign(x),far=abs(x)>15
    if(far){strut(f,'frame',[x,y+.9,z],[s*(X1-.1),y+1.7,z],.16);strut(f,'frame',[x,y+.9,z],[s*(X1-.1),y-.6,z],.1);bar(f,'plated',[s*(X1-.1),y+.6,z],.06,3,.5)}
    else{bar(f,'frame',[s*2.1,y+1.55,z],1.5,.18,.18);strut(f,'frame',[x,y+1.6,z],[x,y+.8,z],.14);strut(f,'steel',[s*1.5,y+.7,z],[x,y+1.5,z],.08)}
  }
  // The wall at the other end, behind the guns.
  const b=f.at([0,0,Z1],[0,PI,0])
  bar(b,'concrete',[0,3.2,-.2],50,6.4,.4);bar(b,'clad',[0,16.8,-.2],50,20.6,.3);for(let i=0;i<=8;i++)beam(b,'frame',[(i-4)*6.2,13.6,.1],26,.5,.5,.05,[0,0,R])
  for(const y of [9,12,15,18,21])beam(b,'frame',[0,y,0],50,.26,.24,.03)
}
// What lies behind the door: a short tunnel, and the glare of the arena at its end.
function tunnel(f){
  const z0=Z0-2.5,len=23,zc=z0-len/2
  for(const s of [-1,1]){bar(f,'concrete',[s*(D+.6),T/2,zc],1.2,T,len);for(const y of [1.2,9,17])pipe(f,'pipe',[s*(D-.3),y,z0],[s*(D-.3),y,z0-len],.16,8)}
  bar(f,'concrete',[0,T+.6,zc],2*D+2.4,1.2,len);bar(f,'concrete',[0,-.2,zc+1],2*D+2.4,.4,len+2)
  for(let i=0;i<6;i++){
    const z=z0-1-i*4.2;for(const s of [-1,1]){bar(f,'frame',[s*(D-.35),T/2,z],.7,T,.6);bar(f,'cold',[s*(D-.74),6,z],.05,3.4,.14)}
    bar(f,'frame',[0,T-.4,z],2*D,.8,.6)
  }
  bar(f,'arena',[0,T/2,z0-len],2*D,T,.1)
}

// ---- lamps ----
// Four discharge lamps in a frame. The light leaves along +z.
function flood(f){
  for(const y of [-.8,.8])bar(f,'frame',[0,y,-.04],2.5,.1,.52);for(const x of [-1.2,0,1.2])bar(f,'frame',[x,0,-.04],.1,1.5,.52);bar(f,'deep',[0,0,-.36],2.3,1.5,.08)
  for(const x of [-.56,.56])for(const y of [-.38,.38]){
    f.turn('deep',[x,y,0],'z',[[.18,-.5],[.36,-.05],[.36,.12],[.32,.02]],12);f.turn('flood',[x,y,.02],'z',[[.32,0],[.1,.04]],10)
    for(let i=0;i<2;i++)disc(f,'steel',[x,y,-.42+i*.12],'z',.27+i*.03,.02,10)
  }
  for(const s of [-1,1]){bar(f,'steel',[s*1.34,.55,-.1],.06,1.5,.16);disc(f,'bright',[s*1.38,0,-.1],'x',.1,.08,8)}
  bar(f,'steel',[0,1.3,-.1],2.74,.08,.2);f.at([0,.9,.32],[.5,0,0]).pad('deep',O,2.4,.5,.02,.03,.004)
}
function beacon(f){
  f.disk('deep',[0,.08,0],'y',.24,.16,.02,14);f.turn('red',[0,.16,0],'y',[[.17,0],[.17,.22],[.12,.32],[.03,.35]],14)
  f.disk('alarm',[0,.3,0],'y',.12,.2,.02,10);for(const a of [0,R])for(const s of [-1,1])bar(f,'steel',[Math.cos(a)*s*.21,.34,Math.sin(a)*s*.21],.02,.42,.02)
  f.hoop('steel',[0,.56,0],'y',.22,.19,.02,.004,14)
}
own.alarm=[0xff8a7a,0,.4,0xff2a10,8]

const aim=new Object3D()
// Instances that look along a direction instead of a yaw.
function hang(mesh,list){list.forEach(({at,to,size=1},i)=>{aim.position.set(...at);aim.scale.setScalar(size);aim.lookAt(...to);aim.updateMatrix();mesh.setMatrixAt(i,aim.matrix)});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere()}

// Words on the steel: [text, at, yaw, height, colour, pitch].
const CHALK=[.46,.46,.42],OCHRE=[.56,.27,.04],COAL=[.02,.02,.02],SIGNAL=[.42,.05,.03]
function words(){
  const list=[]
  for(const s of [-1,1]){
    const wall=s*(X1-.02),yaw=-s*R
    list.push(['SERVICE HALL',[s*18.6,15.6,Z0+.3],0,1.7,CHALK],['C7',[s*18.6,12.4,Z0+.3],0,4.2,CHALK])
    for(const [i,z] of FRAMES.entries()){
      if(i%2)list.push([['NO ENTRY','EAR PROTECTION','CRANE OVERHEAD','HIGH VOLTAGE'][(i>>1)%4],[s*(X1-.2),3.7,z-BAY*.5+(s>0?1.2:-1.2)],yaw,.34,i%4===1?SIGNAL:OCHRE])
    }
    list.push(['CLEAR HEIGHT 19 M',[s*6.4,T+1.5,Z0+1.68],0,1.15,CHALK])
    list.push(['STAND CLEAR OF DOORS',[s*(D+5.6),4.9,Z0+.06],0,.62,OCHRE])
    for(const n of [0,1,2]){
      const z=-4-20*n
      list.push([String(n*2+(s<0?1:2)),[wall-s*.12,11.4,z],yaw,6.2,CHALK],['BERTH',[wall-s*.12,15.6,z],yaw,1.2,CHALK])
    }
  }
  return list
}
function signs(parent){
  const {at}=stencils(),list=words(),plane=new PlaneGeometry(),mesh=new InstancedMesh(plane,lettering(),list.length),o=new Object3D(),cell=[],tint=[]
  list.forEach(([text,p,yaw,h,colour],i)=>{
    const {rect,aspect}=at[text];o.position.set(...p);o.rotation.set(0,yaw,0);o.scale.set(h*aspect,h,1);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);cell.push(...rect);tint.push(...colour)
  })
  plane.setAttribute('cell',new InstancedBufferAttribute(new Float32Array(cell),4));plane.setAttribute('tint',new InstancedBufferAttribute(new Float32Array(tint),3))
  mesh.receiveShadow=true;mesh.userData.still=true;mesh.computeBoundingSphere();parent.add(mesh)
}

// ---- the hall ----
const {sin,cos,exp,min,max,abs}=Math,clamp=t=>min(1,max(0,t)),smooth=t=>t*t*(3-2*t)
export const AJAR=.4,WIDE=2*D
export function hall(root,floods){
  const quiet={shadow:false},sides=(list,x)=>[-1,1].flatMap(s=>list.map(z=>[[s*x,0,z],-s*R])),middles=FRAMES.map(z=>z-BAY/2)
  put(root,mould(column),sides(FRAMES.slice(1),X1),quiet)
  const full=(z,i,s)=>(i*2+(s>0?1:0))%5===1,bays=[-1,1].flatMap(s=>middles.map((z,i)=>[[s*X1,0,z],-s*R,full(z,i,s)]))
  put(root,mould(plain),bays.filter(b=>!b[2]).map(b=>b.slice(0,2)),quiet);put(root,mould(busy),bays.filter(b=>b[2]).map(b=>b.slice(0,2)),quiet)
  put(root,mould(truss),FRAMES.map(z=>[[0,0,z]]),quiet);put(root,mould(spine),middles.map(z=>[[0,0,z],R]),quiet)
  put(root,mould(f=>gate(f,floods)),[[O]]);put(root,mould(tunnel),[[O]],quiet)
  signs(root)
  const floor=new Mesh(new PlaneGeometry(X1-X0,Z1-Z0+1.6).rotateX(-R),floorwork());floor.position.z=(Z0+Z1)/2-.8;floor.receiveShadow=true;floor.userData.still=true;floor.renderOrder=1;root.add(floor)

  const heads=put(root,mould(flood),floods.map(()=>[O]),quiet);hang(heads,floods.map((l,i)=>({...l,size:i<6?1:.62})));heads.userData.faces=true
  put(root,mould(f=>{for(const x of [-.5,.5])bar(f,'steel',[x,2.3,0],.09,2.1,.09);bar(f,'steel',[0,1.32,0],1.2,.1,.14)}),floods.slice(0,6).map(l=>[l.at]),quiet)
  // Things that move.
  const loose=m=>{m.userData.still=false;return m}
  const leaves=[-1,1].map(s=>loose(put(root,mould(f=>leaf(f,s)),[[[0,0,Z0-1.7]]])))
  leaves.forEach((m,i)=>loose(put(m,mould(f=>lugs(f,i*2-1)),[[[0,0,Z0-1.7]]],quiet)))
  const pins=loose(put(root,mould(pin),LOCKS.map(y=>[[0,y,Z0-.65]]),quiet))
  const beacons=put(root,mould(beacon),[[-D-1.1,T+2.76,Z0+1.1],[D+1.1,T+2.76,Z0+1.1],[-D-1.1,20.9,Z0+16],[D+1.1,20.9,Z0+16]].slice(0,2).map(p=>[p]),quiet)
  // Two cranes. The one over the empty berth is at work, the other waits.
  const cranes=[{x:-1,z:-14,out:.1},{x:1,z:-40,out:-1}],middle=(1.4+X1-1.8)/2
  const bridges=loose(put(root,mould(crane),cranes.map(c=>[[c.x*middle,0,c.z]]),quiet)),hooks=loose(put(root,mould(trolley),cranes.map(c=>[[c.x*middle,21.9,c.z]]),quiet))
  const sway=cranes.map(()=>({x:0,z:0,vx:0,vz:0})),frame=new Object3D(),old=cranes.map(()=>[0,0])
  let clock=0

  let to=0,since=9,gap=AJAR,start=AJAR,pinned=1,ring=0
  function door(dt){
    since+=dt
    if(to){
      // Pins out, a moment of nothing, then two slabs of 200 tonnes get going, and stop against their buffers.
      pinned=1-smooth(clamp(since/.42));const t=clamp((since-.66)/2.3),run=t<.36?t*t/(.36*1.36):t<.64?(2*t-.36)/1.36:1-(1-t)**2/(.36*1.36)
      const after=since-2.96,jolt=since>.42?.035*exp(-(since-.42)*16)*sin((since-.42)*70):0
      gap=start+(WIDE-start)*run+jolt-(after>0?.32*exp(-after*7)*sin(after*20):0)
    }else{
      const t=clamp(since/2.4);gap=start+(AJAR-start)*(t<.5?4*t**3:1-(2-2*t)**3/2);pinned=smooth(clamp((since-2.45)/.4))
    }
    ring+=((to&&since<4||!to&&since<2.6?1:0)-ring)*min(1,dt*7)
    leaves[0].position.x=-gap/2;leaves[1].position.x=gap/2
    pins.position.x=-gap/2-(1-pinned)*1.95
    // The lamp in each beacon turns.
    for(const i of [0,1])beacons.lit(i,.05+ring*max(0,sin(clock*7.5+i*2.4))**6*1.6)
  }
  function lift(dt){
    cranes.forEach((c,i)=>{
      const work=i?1:.0,z=c.z+work*4.6*sin(clock*.11),x=c.x*(middle+(c.out+work*(1+.9*sin(clock*.083+1)))*3.6),s=sway[i],[ox,oz]=old[i],h=max(dt,.001)
      if(clock>dt*1.5&&dt>0){
        // The hook lags behind the trolley like a pendulum of nine metres.
        const w=9.81/DROP,ax=(x-ox)/h,az=(z-oz)/h
        s.vx+=(-w*s.x-.18*s.vx-(ax-(s.ax??ax))/h/DROP)*h;s.vz+=(-w*s.z-.18*s.vz-(az-(s.az??az))/h/DROP)*h;s.x+=s.vx*h;s.z+=s.vz*h;s.ax=ax;s.az=az
      }
      old[i]=[x,z];const idle=.006*sin(clock*1.02+i*2)
      frame.position.set(c.x*middle,0,z);frame.rotation.set(0,0,0);frame.scale.setScalar(1);frame.updateMatrix();bridges.setMatrixAt(i,frame.matrix)
      frame.position.set(x,21.9,z);frame.rotation.set(-s.z+idle,0,s.x+idle*.7);frame.updateMatrix();hooks.setMatrixAt(i,frame.matrix)
    })
    bridges.instanceMatrix.needsUpdate=hooks.instanceMatrix.needsUpdate=true
  }
  door(0);lift(0);bridges.computeBoundingSphere();hooks.computeBoundingSphere();for(const m of [bridges,hooks]){m.boundingSphere.radius+=10}
  return {heads,beacons,get gap(){return max(.02,gap)},get ringing(){return ring},
    door(open){if(!!open!==!!to){to=open?1:0;since=0;start=gap}},
    update(dt){clock+=dt;door(dt);lift(dt)}}
}
