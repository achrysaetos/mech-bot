// The steelwork of the arena: the cover that shots stop at, and the pieces that stand around the floor.
// Every piece is a small static mech with one part, drawn with the same Forge as the real ones.
// +Z points away from the middle of the arena, X runs along the edge.
import {Matrix4, Vector3} from 'three'
import {O, PI, shape} from '../mech/forge.js'
import {compact} from '../mech/build.js'
import {annularPrism, ccw, flatShade, insetPoly, loft, prism, prismXZ, recalcNormals, smoothShade} from '../../geometry-quality-kit/procedural-mesh.js'

const D=PI/180
const finishes={
  steel:[0x4e5862,.42,.52],plate:[0x646f7a,.38,.48],deep:[0x363e48,.5,.5],iron:[0x20262d,.5,.56],gap:[0x090c10,.2,.75],
  bright:[0x949ca3,.82,.34],bronze:[0x7b5f49,.7,.46],ochre:[0xb87526,.12,.56],coal:[0x191d22,.12,.66],
  ice:[0xcfeaff,0,.4,0x6fc8ff,3.4],lamp:[0xffd2a0,0,.4,0xff9a35,4.6],ember:[0xff9a50,0,.7,0xff5a12,6.4],flood:[0xf4f8ff,0,.3,0xcfe6ff,7.6],
  // The stands and the hall are darker than the cover, so that nothing out there competes with a mech.
  shade:[0x2a323c,.35,.62],dusk:[0x1c232b,.3,.7],night:[0x12171d,.25,.78]
}
const rect=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]
const mirror=poly=>poly.map(([x,y])=>[-x,y])
const bar=(f,mat,p,w,h,d,turn=O)=>f.at(p,turn).add(mat,flatShade(prism(rect(w,h),-d/2,d/2)))
const nut=(f,x,y,z,r=.1)=>f.turn('bright',[x,y,z],'z',[[r,-.02],[r*.86,r*.6]],6,'nut')
const nuts=(f,z,r,...at)=>at.forEach(([x,y])=>nut(f,x,y,z,r))
const inlay=(f,mat,poly,z,h=.035)=>f.add(mat,flatShade(prism(ccw(poly),z-.03,z+h)))
const slant=(x,y,w,h)=>[[x-w/2-h/2,y-h/2],[x+w/2-h/2,y-h/2],[x+w/2+h/2,y+h/2],[x-w/2+h/2,y+h/2]]
// An armour panel over a dark gasket. Only the lid gets a bevel, nobody sees the rest.
function panel(f,mat,poly,z0,z1,w=.06,depth=.1,b=.05){
  const o=ccw(poly)
  f.add('gap',flatShade(prism(o,z0,z1-depth)))
  f.plate(mat,'z',insetPoly(o,w),z1-depth-.01,z1,b,'lid')
}
// A stepped bearing cap, turned in one piece.
const boss=(f,p,r,mat='steel',n=14)=>{
  const g=f.at(p,O,[r,r,r])
  g.turn(mat,O,'z',[[1,-.2],[1,.12],[.92,.2],[.74,.2],[.7,.08],[.56,.08]],n)
  g.turn('bronze',O,'z',[[.56,0],[.56,.2],[.5,.26],[.32,.26]],n)
  g.turn('deep',O,'z',[[.32,.1],[.32,.38],[.25,.44]],6)
}
const lug=(f,p,a='x',r=.4)=>f.hoop('bright',p,a,r,r*.52,r*.5,.04,10)
// A framed vent with slanted blades.
function vent(f,p,w,h,rows,mat='deep',depth=.14){
  const g=f.at(p),pitch=(h-.24)/rows
  bar(g,'gap',O,w-.1,h-.1,.04)
  const o=ccw(shape(w,h,.14))
  g.add(mat,flatShade(annularPrism(o,insetPoly(o,.12),-.02,depth,0,1)))
  for(let i=0;i<rows;i++)bar(g,'iron',[0,(i-(rows-1)/2)*pitch,depth*.4],w-.22,pitch*.62,.03,[-.62,0,0])
}

// ---- reactor cap: a hemisphere of 7 m ----
const on=(lat,lon,r)=>[Math.cos(lat)*Math.sin(lon)*r,Math.sin(lat)*r,Math.cos(lat)*Math.cos(lon)*r]
// One curved armour tile between two latitudes, with a bevelled rim and no hidden back.
function tile(lat0,lat1,lon0,lon1,r0,r1,b=.08,nu=3,nv=3){
  const verts=[],faces=[],grid=[],k=b/r1
  for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
    const lat=lat0+k+(lat1-lat0-2*k)*i/nu,w=k/Math.cos(lat)
    ;(grid[i]??=[]).push(verts.push(on(lat,lon0+w+(lon1-lon0-2*w)*j/nv,r1))-1)
  }
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++)faces.push([grid[i][j],grid[i][j+1],grid[i+1][j+1],grid[i+1][j]])
  const loop=[]
  for(let j=0;j<nv;j++)loop.push([0,j])
  for(let i=0;i<nu;i++)loop.push([i,nv])
  for(let j=nv;j>0;j--)loop.push([nu,j])
  for(let i=nu;i>0;i--)loop.push([i,0])
  const rim=r=>loop.map(([i,j])=>verts.push(on(lat0+(lat1-lat0)*i/nu,lon0+(lon1-lon0)*j/nv,r))-1)
  const top=loop.map(([i,j])=>grid[i][j]),mid=rim(r1-b),low=rim(r0)
  for(let i=0;i<loop.length;i++){
    const n=(i+1)%loop.length
    faces.push([mid[i],mid[n],top[n],top[i]],[low[i],low[n],mid[n],mid[i]])
  }
  return smoothShade({verts,faces},24)
}
// A rib that follows a meridian. Its section is `w` wide and reaches from r0 to r1.
function rib(lat0,lat1,w,r0,r1,steps=6){
  const c=.09,half=w/2
  const m=loft(Array.from({length:steps+1},(_,i)=>{
    const lat=lat0+(lat1-lat0)*i/steps,s=Math.sin(lat),k=Math.cos(lat)
    return [[-half,r0],[half,r0],[half,r1-c],[half-c,r1],[c-half,r1],[-half,r1-c]].map(([x,r])=>[x,s*r,k*r])
  }),{closeV:true})
  m.faces.push([5,4,3,2,1,0],[0,1,2,3,4,5].map(i=>i+m.verts.length-6))
  recalcNormals(m)
  return smoothShade(m,28)
}
function dome(f){
  const count=12,step=2*PI/count
  f.turn('ember',O,'y',[4,12,22,32,42,52,62,72].map(a=>[Math.cos(a*D)*6.42,Math.sin(a*D)*6.42]),36,'core')
  f.turn('deep',O,'y',[[6.3,0],[7.12,0],[7.12,.34],[6.98,.5],[6.98,.62],[6.5,.74]],48,'foot')
  for(let i=0;i<count;i++){
    const seam=.2/7,a=i*step,g=f.at(O,[0,a,0]),h=f.at(O,[0,a+step/2,0])
    g.add('deep',rib(5*D,69*D,.62,6.3,7.16),'rib')
    g.add(i%3?'steel':'ochre',rib(6*D,13*D,.8,6.5,7.24,2),'shoe')
    g.add('plate',rib(15*D,60*D,.3,7.1,7.24,5),'spine')
    for(const [lat,r] of [[10,7.22],[35,7.22],[57,7.22]])nut(g.at(on(lat*D,0,r),[-lat*D,0,0]),0,0,0,.085)
    // Three tiers of tiles. The gaps between them show the core.
    ;[[7,29,'steel'],[31.6,49,i%2?'plate':'steel'],[51.6,67,'steel']].forEach(([from,to,mat],tier)=>{
      const side=x=>Math.asin(x/(7*Math.cos((from+to)/2*D)))
      const lon=side(.31)+seam*1.1,raised=tier===1&&i%2
      f.add(mat,tile(from*D,to*D,a+lon,a+step-lon,6.4,raised?7.04:6.94,.08,3,tier<2?3:2),'tile')
      if(tier===0){
        for(const x of [-1,1])for(const lat of [10.4,25.6])nut(h.at(on(lat*D,x*(10.6-lat*.05)*D,6.94),[-lat*D,x*9.6*D,0,'YXZ']),0,0,0,.08)
        const hatch=h.at(on(18*D,0,6.9),[-18*D,0,0])
        if(i%3===0)vent(hatch,[0,0,.05],1.7,1.25,5)
        else{
          panel(hatch,i%3===1?'plate':'deep',shape(1.7,1.2,.22),-.05,.13,.05,.06,.03)
          if(i%3===1)for(const x of [-.36,0,.36])inlay(hatch,'ochre',slant(x,0,.16,.42),.13,.02)
          else nuts(hatch,.13,.07,[-.62,-.36],[.62,-.36],[.62,.36],[-.62,.36])
        }
      }
    })
    bar(h,'lamp',[0,.37,7.13],.72,.1,.06)
    bar(h,'gap',[0,.37,7.09],1,.24,.08)
  }
  // The crown: a collar with vent slots over the open throat of the core.
  f.turn('deep',O,'y',[[2.75,6.05],[2.75,6.62],[2.6,6.8],[2.15,6.94],[1.95,6.94],[1.86,6.7]],36,'collar')
  f.turn('ember',O,'y',[[1.9,6.58],[1.9,6.62],[1.05,6.66]],24,'throat')
  f.turn('steel',O,'y',[[1.12,6.5],[1.12,6.98],[1,7.1],[.62,7.1],[.56,7],[.3,7],[.26,7.2]],24,'cap')
  for(let i=0;i<count;i++){
    const g=f.at(O,[0,(i+.5)*step,0])
    bar(g,'gap',[0,6.36,2.75],.62,.24,.1)
    bar(g,'bright',[0,6.86,1.52],.13,.12,.98)
  }
}

// ---- pylon, 8 x 15 x 5 m ----
function pylon(f){
  f.hull('deep','y',[[0,0,0,8,5,.6],[.9,0,0,8,5,.6],[1.35,0,0,7.45,4.45,.5]],.07)
  f.hull('iron','y',[[1.2,0,0,7.1,4.1,.4],[14.2,0,0,7.1,4.1,.4]],.05)
  f.hull('deep','y',[[13.95,0,0,7.5,4.5,.5],[14.3,0,0,8,5,.62],[14.62,0,0,8,5,.62],[14.86,0,0,7.5,4.5,.55]],.06)
  for(const x of [-1,1]){
    for(const z of [-1,1]){
      f.hull('steel','y',[[1.25,x*3.52,z*2.02,.86,.86,.24],[14,x*3.52,z*2.02,.86,.86,.24]],.05)
      f.hull('ochre','y',[[1.42,x*3.54,z*2.04,.92,.92,.26],[2.5,x*3.54,z*2.04,.92,.92,.26]],0)
      bar(f,'lamp',[x*3.53,13.55,z*2.45],.5,.13,.08)
    }
    lug(f,[x*2.7,14.88,0],'z',.44)
    bar(f,'iron',[x*2.7,14.86,0],1.3,.12,1.1)
  }
  f.pad('steel',[0,14.86,0],3.1,2.7,.2,.4,.05,'y')
  vent(f.at([0,14.97,0]).face(O,'y'),O,2.1,1.7,5,'deep')
  for(const s of [-1,1]){
    const g=f.face([0,0,s*2.05],'z',s)
    panel(g,'steel',[[-3.02,1.55],[3.02,1.55],[3.02,4.55],[2.2,5.42],[-2.2,5.42],[-3.02,4.55]],0,.4,.06,.12,.06)
    panel(g,'deep',[[-2.5,1.95],[2.5,1.95],[2.5,2.7],[-2.5,2.7]],.3,.44,.04,.05,.03)
    for(let i=0;i<7;i++)inlay(g,'ochre',slant(-1.92+i*.64,2.325,.3,.5),.44,.02)
    nuts(g,.4,.11,[-2.72,1.85],[2.72,1.85],[-2.72,4.35],[2.72,4.35],[-1.9,5.12],[1.9,5.12])
    // Two leaves around the status strip.
    const leaf=[[-3.02,5.02],[-2.28,5.74],[-.58,5.74],[-.58,8.2],[-.82,8.44],[-.82,10.3],[-2.5,10.3],[-3.02,9.8]]
    panel(g,'plate',leaf,0,.42,.06,.13,.06);panel(g,'plate',mirror(leaf),0,.42,.06,.13,.06)
    for(const x of [-1,1]){
      nuts(g,.42,.1,[x*2.74,5.6],[x*2.74,9.66],[x*.86,6.02])
      panel(g,'steel',[[x*1.1,8.62],[x*2.7,8.62],[x*2.7,9.35],[x*2.4,9.68],[x*1.1,9.68]],.34,.46,.035,.05,.025)
    }
    g.pad('gap',[0,8,.02],1.5,4.7,.16,.2,.03)
    g.border('deep',shape(.86,4.5,.16).map(([x,y])=>[x,y+8]),.04,.3,.16,.03)
    for(let i=0;i<7;i++)bar(g,'ice',[0,6.38+i*.54,.13],.26,.42,.08)
    // The head: vents left and right of a hatch.
    panel(g,'steel',[[-3.02,10.12],[-2.62,10.56],[2.62,10.56],[3.02,10.12],[3.02,13.3],[2.62,13.72],[-2.62,13.72],[-3.02,13.3]],0,.38,.06,.12,.06)
    for(const x of [-1,1])vent(g,[x*1.72,12.15,.4],1.75,2.1,6,'deep')
    panel(g,'plate',shape(1.25,2.1,.2).map(([x,y])=>[x,y+12.15]),.3,.46,.045,.06,.03)
    boss(g,[0,12.55,.44],.32);nuts(g,.46,.07,[-.42,11.4],[.42,11.4],[-.42,12.95],[.42,12.95])
    nuts(g,.38,.1,[-2.76,10.9],[2.76,10.9],[-2.76,13.12],[2.76,13.12])
  }
  // One flank carries the service ladder, the other the vents and the coolant line.
  const a=f.face([3.55,0,0],'x',1),b=f.face([3.55-7.1,0,0],'x',-1)
  panel(a,'deep',shape(2.6,12,.3).map(([x,y])=>[x,y+7.6]),0,.16,.05,.06,.04)
  for(const x of [-1,1])bar(a,'ochre',[x*.46,7.5,.36],.1,11.9,.12)
  for(let y=1.9;y<13.4;y+=.52)bar(a,'bright',[0,y,.36],.86,.07,.07)
  for(const y of [2.6,6.2,9.8,12.9])for(const x of [-1,1])bar(a,'deep',[x*.46,y,.2],.16,.2,.34)
  for(const x of [-1,1])for(const [y,h] of [[3.4,3.1],[7.6,4.2],[11.7,2.8]])a.pad('steel',[x*1.12,y,.2],.62,h,.28,.12,.05)
  panel(b,'steel',shape(2.9,3.6,.35).map(([x,y])=>[x,y+3.7]),0,.36,.06,.1,.05)
  panel(b,'steel',shape(2.9,4.1,.35).map(([x,y])=>[x,y+11.4]),0,.36,.06,.1,.05)
  for(const y of [10.4,12.4])vent(b,[0,y,.38],2.1,1.45,5,'deep')
  vent(b,[0,7.6,.12],2.5,3,8,'steel')
  boss(b,[0,3.7,.36],.72,'deep')
  for(const [x,y] of [[-1.05,2.35],[1.05,2.35],[-1.05,5.05],[1.05,5.05]])nut(b,x,y,.36,.1)
  for(const x of [-1.16,1.16]){
    b.link('deep',[x,1.3,.33],[x,13.9,.33],.19,.026,8)
    for(const y of [5.8,9.2])bar(b,'ochre',[x,y,.32],.5,.26,.46)
  }
}

// ---- bulwark, 11 x 6.4 x 4 m ----
function bulwark(f){
  f.plate('deep','x',[[-2,0],[2,0],[2,.62],[1.72,1],[-1.72,1],[-2,.62]],-5.5,5.5,.07)
  f.plate('iron','x',[[-1.62,.9],[1.62,.9],[1.62,5.55],[1.2,6.05],[-1.2,6.05],[-1.62,5.55]],-5.3,5.3,.05)
  f.plate('steel','x',[[-1.32,5.85],[1.32,5.85],[1.32,6.08],[1.02,6.36],[-1.02,6.36],[-1.32,6.08]],-5.05,5.05,.05)
  for(const x of [-4.98,-1.72,1.72,4.98]){
    const g=f.at([x,0,0])
    g.plate('steel','x',[[-2,.5],[2,.5],[2,1.9],[1.84,5.3],[1.28,6.4],[-1.28,6.4],[-1.84,5.3],[-2,1.9]],-.46,.46,.08)
    for(const s of [-1,1]){
      const b=g.face([0,0,s*2],'z',s)
      b.pad('ochre',[0,1.18,.01],.96,.84,.12,.12,.03);nuts(b,.07,.09,[-.28,1.18],[.28,1.18])
      b.at([0,3.6,-.075],[-.047,0,0]).pad('deep',O,.44,2.7,.1,.12,.03)
      nuts(b,-.1,.09,[0,5.02])
    }
  }
  for(const s of [-1,1]){
    const g=f.face([0,0,s*1.62],'z',s)
    // Three bays: armour with a cut corner on both sides, a blast vent in the middle.
    const bay=[[1.38-.2,1.25],[3.54,1.25],[3.54,4.35],[2.7,5.35],[1.18,5.35]].map(([x,y])=>[x+1.05,y])
    for(const poly of [bay,mirror(bay)]){
      panel(g,'plate',poly,-.02,.2,.06,.1,.05)
      const x=poly===bay?1:-1
      nuts(g,.2,.09,[x*2.5,1.55],[x*4.3,1.55],[x*2.5,5.05],[x*4.3,4.2])
      panel(g,'steel',shape(1.5,1.5,.24).map(([u,v])=>[u+x*3.4,v+2.35]),.1,.26,.04,.05,.03)
      g.pad('deep',[x*3.15,3.85,.2],1.1,.56,.1,.1,.02);bar(g,'ice',[x*3.15,3.85,.25],.82,.13,.06)
    }
    panel(g,'steel',shape(2.36,4.1,.3).map(([x,y])=>[x,y+3.3]),-.02,.16,.06,.08,.04)
    vent(g,[0,4.05,.18],1.9,1.9,6,'deep')
    panel(g,'deep',shape(1.9,1.1,.18).map(([x,y])=>[x,y+2.1]),.1,.24,.04,.05,.025)
    for(let i=0;i<4;i++)inlay(g,'ochre',slant(-.66+i*.44,2.1,.2,.56),.24,.02)
    for(const x of [-3.35,0,3.35])bar(g,'lamp',[x,.64,.36],.9,.1,.06)
    bar(g,'gap',[0,.64,.3],9,.22,.12)
  }
  for(const s of [-1,1]){
    const g=f.face([s*5.44,0,0],'x',s)
    panel(g,'plate',[[-1.56,1.2],[1.56,1.2],[1.56,4.3],[1.1,5.3],[-1.1,5.3],[-1.56,4.3]],-.02,.09)
    boss(g,[0,3.5,.09],.48,'deep')
    for(let i=0;i<4;i++)inlay(g,'ochre',slant(-.78+i*.52,1.75,.24,.5),.1,.02)
    nuts(g,.1,.09,[-1.24,1.5],[1.24,1.5],[-1.24,4.2],[1.24,4.2],[-.8,4.95],[.8,4.95])
    lug(f,[s*3.35,6.32,0],'z',.34)
    f.pad('deep',[s*3.35,6.34,0],1.3,1.1,.12,.2,.03,'y')
    bar(f,'lamp',[s*1.72,6.41,0],.5,.05,.3)
  }
  vent(f.at([0,6.36,0]).face(O,'y'),O,2.2,1.3,4,'deep')
}

// ---- barrier, 15 x 5 x 3.4 m ----
function barrier(f){
  f.plate('iron','x',[[-1.4,.35],[1.4,.35],[1.4,4.3],[1,4.7],[-1,4.7],[-1.4,4.3]],-7.3,7.3,.05)
  for(const [x0,x1] of [[-7.5,-2.62],[-2.42,2.42],[2.62,7.5]]){
    f.plate('steel','x',[[-1.7,.42],[1.7,.42],[1.7,1.42],[1.46,1.72],[-1.46,1.72],[-1.7,1.42]],x0,x1,.07)
    f.plate('steel','x',[[-1.46,3.98],[1.46,3.98],[1.58,4.12],[1.58,4.5],[1.18,4.92],[-1.18,4.92],[-1.58,4.5],[-1.58,4.12]],x0,x1,.07)
    const mid=(x0+x1)/2
    for(const x of [mid-1.45,mid+1.45]){
      f.plate('deep','x',[[-1.7,0],[1.7,0],[1.7,.36],[1.5,.52],[-1.5,.52],[-1.7,.36]],x-.62,x+.62,.05)
      for(const s of [-1,1]){
        // Pockets for the forks of a loader.
        const g=f.face([x,0,s*1.7],'z',s)
        g.pad('deep',[0,.95,.01],1.15,.56,.1,.12,.03)
        bar(g,'gap',[0,.95,.05],.86,.3,.04)
      }
    }
    f.pad('deep',[mid,4.92,0],2.9,1.3,.12,.24,.03,'y')
    lug(f,[mid,4.95,0],'z',.3)
  }
  for(const s of [-1,1]){
    const g=f.face([0,0,s*1.4],'z',s)
    // Chevrons point outwards from the middle, so the way around the barrier reads at a glance.
    bar(g,'coal',[0,2.85,.02],14.7,2.3,.12)
    for(const x of [-1,1])for(let i=0;i<7;i++){
      const at=.62+i*1.02
      g.plate('ochre','z',[[at-.32,1.9],[at+.18,1.9],[at+.68,2.85],[at+.18,3.8],[at-.32,3.8],[at+.18,2.85]].map(([u,v])=>[u*x,v]),.04,.14,.03,'chevron')
    }
    for(const x of [-2.52,2.52]){
      g.pad('deep',[x,2.85,.08],.5,2.28,.26,.12,.05)
      nuts(g,.21,.09,[x,2.1],[x,3.6])
      bar(g,'lamp',[x,2.85,.22],.16,.6,.05)
    }
    for(const x of [-1,1]){
      g.pad('steel',[x*7.22,2.85,.06],.5,2.3,.3,.12,.05);nuts(g,.21,.09,[x*7.22,2.1],[x*7.22,2.85],[x*7.22,3.6])
    }
    for(const x of [-5.06,0,5.06])for(const u of [-1.9,1.9])nut(g,x+u,4.31,.18,.09)
  }
  for(const s of [-1,1]){
    const g=f.face([s*7.3,0,0],'x',s)
    g.pad('deep',[0,2.85,.02],2.5,2.2,.2,.3,.05)
    boss(g,[0,2.85,.12],.68)
    for(const x of [-1,1])g.pad('ochre',[x*1.02,2.85,.1],.26,1.7,.14,.08,.03)
    for(const z of [-1,1])bar(f,'lamp',[s*6.9,4.72,z*1.38],.56,.12,.3,[z*.78,0,0])
  }
}

// ---- around the floor ----
export const SLOT=10*D,EDGE=86                  // the edge is cut into 36 slots of 10 degrees
const span=r=>2*r*Math.tan(SLOT/2)
const wedge=(f,mat,r0,r1,y0,y1,cut=0)=>f.add(mat,flatShade(prismXZ([[-span(r0)/2+cut,r0],[span(r0)/2-cut,r0],[span(r1)/2-cut,r1],[-span(r1)/2+cut,r1]],y0,y1)))
// Barrier wall: the lamp kerb of the drive hall, with armour behind it.
function wall(f){
  const w=span(EDGE),g=f.face([0,0,EDGE],'z',-1)
  g.plate('shade','x',[[-1,0],[1.05,0],[1.05,.72],[.8,1],[-1,1]],-w/2,w/2,.04)
  g.plate('dusk','x',[[-1.6,.9],[.1,.9],[.3,1.5],[-.1,4.6],[-.5,5],[-1.6,5]],-w/2,w/2,.05)
  g.plate('shade','x',[[-1.8,4.8],[.12,4.8],[.12,5.2],[-.18,5.5],[-1.8,5.5]],-w/2,w/2,.04)
  for(const x of [-1,0,1]){
    const p=g.at([x*w/3,3.05,.13],[-.128,0,0])
    panel(p,'shade',[[-2.05,-1.25],[2.05,-1.25],[2.05,.7],[1.5,1.3],[-1.5,1.3],[-2.05,.7]],-.05,.2,.06,.1,.05)
    p.pad('dusk',[0,-.1,.2],2.4,1.1,.1,.2,.03)
    nuts(p,.2,.09,[-1.75,-1],[1.75,-1],[-1.3,1.05],[1.3,1.05])
    const k=g.at([x*w/3,0,0])
    k.pad('ochre',[0,.56,.98],1.2,.84,.22,.1,.03)
    k.pad('dusk',[0,1.06,.55],.72,.5,.14,.1,.03,'y')
    bar(k,'lamp',[0,1.18,.55],.42,.18,.24)
  }
  for(const x of [-.5,.5]){
    g.hull('shade','y',[[.8,x*w,-.35,1.3,1.6,.3],[4.6,x*w,-.6,1.2,1.4,.28],[6.4,x*w,-.75,.9,1,.2]],.05)
    bar(g,'ice',[x*w,3.4,.33],.16,1.5,.1,[-.1,0,0])
  }
}
export const ROWS=[...Array.from({length:8},(_,i)=>[89.6+i*1.25,6.2+i*.78]),...Array.from({length:11},(_,i)=>[104.4+i*1.2,17.6+i*.98])]
function stand(f){
  wedge(f,'dusk',87.6,89.6,0,6.6)
  for(const [r,y] of ROWS)wedge(f,'dusk',r,r+1.6,y-1.3,y)
  wedge(f,'dusk',99.6,103.6,9,11.4)
  wedge(f,'shade',103.3,104.6,10.4,18.4)
  wedge(f,'shade',102.7,103.4,16.6,17.6)
  const g=f.face([0,0,102.7],'z',-1),w=span(102.7)
  bar(g,'ice',[0,17.1,.02],w*.9,.12,.08)
  for(let i=0;i<3;i++)bar(f.face([0,0,103.3],'z',-1),'lamp',[(i-1)*w/3.4,13.6,.05],1.5,.2,.08)
  wedge(f,'dusk',117.4,119.4,14,33)
  wedge(f,'shade',117,119.8,33,33.8)
  // Rails, aisle steps and the dividers between two blocks.
  for(const [r,y] of [[89.3,7.7],[104.2,19.5]]){
    bar(f,'shade',[0,y,r],span(r),.12,.12)
    for(let i=-3;i<=3;i++)bar(f,'shade',[i*span(r)/7,y-.6,r],.1,1.2,.1)
  }
  for(const [r0,y0,r1,y1] of [[89.6,6.2,99.6,12.4],[104.4,17.6,117.6,28.4]]){
    const len=Math.hypot(r1-r0,y1-y0),a=Math.atan2(y1-y0,r1-r0),r=(r0+r1)/2
    bar(f,'shade',[0,(y0+y1)/2+.35,r],1.5,.5,len,[-a,0,0])
    for(const x of [-.8,.8])bar(f,'dusk',[x,(y0+y1)/2+1,r],.12,.9,len,[-a,0,0])
  }
}
// The hall that the arena is sunk into. Only its outline shows through the haze.
function hall(f){
  const g=f.face([0,0,132],'z',-1),w=span(132)
  wedge(f,'night',132,135,0,84)
  g.hull('dusk','y',[[0,w/2,2,3.4,5,.5],[52,w/2,2,3.4,5,.5],[84,w/2,14,2.4,4,.4]],.1)
  for(const y of [38,50,62])g.pad('dusk',[0,y,.8],w,1.4,2.6,.2,.05)
  for(let i=-2;i<=2;i++)g.pad('dusk',[i*4.1,44,.3],3.3,9.4,.6,.4,.05)
  bar(g,'ice',[w/2,45,4.55],.3,8,.12)
  for(let i=-1;i<=1;i++)bar(g,'lamp',[i*6,37,1.6],1.6,.16,.1)
  bar(g,'dusk',[0,66,9],w,.7,.7);bar(g,'dusk',[0,82,24],w,.8,.8)
  bar(g,'dusk',[w/2,74,16],1,1.6,30,[-.5,0,0])
}
// Floodlight tower: a lattice mast behind the stands that leans in over the top row.
export const HEAD=[56,106]                          // height and radius of the lamps
export const TILT=Math.atan2(HEAD[0],HEAD[1]-34)    // they look at the floor 34 m from the middle
function tower(f){
  const foot=[0,0,122],lean=-Math.atan2(foot[2]-HEAD[1],HEAD[0]),len=Math.hypot(foot[2]-HEAD[1],HEAD[0])
  const m=f.at(foot,[lean,0,0]),wide=y=>1.9-y/len*.9,bays=13
  for(const x of [-1,1])for(const z of [-1,1])m.hull('shade','y',[[0,x*wide(0),z*wide(0),.5,.5,.12],[len,x*wide(len),z*wide(len),.34,.34,.08]],0)
  for(let i=0;i<bays;i++){
    const y=i*len/bays,h=len/bays,k=wide(y+h/2),slope=Math.atan2(h,2*k),l=Math.hypot(h,2*k)
    for(const s of [-1,1]){
      const flip=i%2?1:-1
      bar(m,'shade',[0,y,s*wide(y)],2*wide(y),.2,.2);bar(m,'shade',[s*wide(y),y,0],.2,.2,2*wide(y))
      bar(m,'dusk',[0,y+h/2,s*k],l,.16,.16,[0,0,flip*slope]);bar(m,'dusk',[s*k,y+h/2,0],.16,.16,l,[flip*slope,0,0])
    }
  }
  const g=f.at([0,HEAD[0],HEAD[1]],[0,PI,0]).at(O,[TILT,0,0])
  g.pad('dusk',[0,0,-.9],10.6,6.4,.5,.7,.08)
  for(const x of [-1,1])g.pad('shade',[x*5.5,0,-.5],.5,6.6,1.5,.15,.06)
  for(const y of [-3.2,0,3.2])bar(g,'shade',[0,y,-.5],10.6,.3,1.3)
  for(let i=0;i<4;i++)for(const y of [-1.6,1.6]){
    const at=[(i-1.5)*2.5,y,0]
    g.turn('shade',at,'z',[[.6,-.6],[1.12,.1],[1.12,.32],[1.02,.32],[.98,.16]],18)
    g.turn('ice',at,'z',[[.98,.1],[.98,.17],[.8,.19]],18)
    g.turn('flood',at,'z',[[.8,.17],[.8,.21],[.5,.25]],18)
  }
  g.pad('ochre',[0,-3.6,-.4],3,.5,.6,.1,.04)
}
// Gate with the big screen over it. It fills three slots.
export const SCREEN={at:[0,30.6,99],size:[40,20],tilt:.12}
function gate(f){
  const g=f.face([0,0,90],'z',-1)
  for(const s of [-1,1]){
    // Piers beside the door, stepped back towards the stands.
    g.hull('shade','y',[[0,s*14.6,-1,5.4,7,.8],[14.4,s*14.6,-1,5.4,7,.8],[17,s*14.6,-2.2,4.4,5,.7]],.12)
    g.hull('dusk','y',[[0,s*20.6,-3.6,7.4,9,.8],[11.5,s*20.6,-3.6,7.4,9,.8],[13,s*20.6,-4.2,6.6,7.6,.7]],.12)
    const p=g.at([s*14.6,0,2.5])
    panel(p,'dusk',shape(3.9,6.6,.6).map(([x,y])=>[x,y+9.6]),-.05,.25,.08,.12,.06)
    p.pad('ochre',[0,1.5,.05],4.2,2.4,.3,.3,.05)
    for(let i=0;i<4;i++)inlay(p,'coal',slant(-1.35+i*.9,1.5,.42,1.7),.2,.03)
    for(let i=0;i<3;i++)bar(p,'lamp',[0,3.6+i*.8,.12],2.4,.2,.12)
    nuts(p,.25,.12,[-1.5,6.8],[1.5,6.8],[-1.5,12.4],[1.5,12.4])
    // The columns that carry the screen, with lamp stacks.
    g.hull('dusk','y',[[8,s*22.4,-9.5,3,4,.5],[42,s*22.4,-8.5,2.4,3,.4]],.1)
    for(let i=0;i<4;i++)bar(g,'ice',[s*22.4,24+i*4.2,-6.9],.26,2.6,.14)
    g.pad('shade',[s*22.4,43,-8.4],4.2,1.6,4.4,.4,.08)
  }
  g.pad('shade',[0,15.6,-1.4],25,4,6,.7,.12)
  bar(g,'ice',[0,14,1.66],22,.16,.1)
  for(let i=0;i<9;i++)g.pad('dusk',[0,.8+i*1.5,-3],24,1.42,.6,.24,.06)
  g.pad('ochre',[0,.4,-2.6],23.6,.7,.5,.1,.04)
  g.pad('dusk',[0,17.8,-5.6],38,.5,5,.1,.05)
  for(let i=0;i<=12;i++)bar(g,'shade',[-18+i*3,18.6,-3.4],.12,1.3,.12)
  bar(g,'shade',[0,19.2,-3.4],36.2,.14,.14)
  // Frame of the screen.
  const [w,h]=SCREEN.size,s=f.at(SCREEN.at,[0,PI,0]).at(O,[SCREEN.tilt,0,0])
  s.pad('night',[0,0,-1],w+2.4,h+2.4,1.6,1,.1)
  s.border('shade',shape(w+3,h+3,1.3),-.6,.45,1.32,.1)
  for(const x of [-1,1])for(const y of [-1,1])s.pad('dusk',[x*(w/2+.4),y*(h/2+.4),.3],3.4,2.2,.7,.5,.08)
  for(let i=-3;i<=3;i++)s.pad('dusk',[i*5.2,-h/2-1.2,.5],3,.9,.6,.2,.06)
  for(let i=-1;i<=1;i++)bar(s,'lamp',[i*9,h/2+1.55,.1],2.4,.18,.5)
}

const pieces={dome,pylon,bulwark,barrier,wall,stand,hall,tower,gate}
// compact() builds the fight version of a mech, which has no bevels. These pieces fill the screen
// when a camera passes them, so they keep theirs.
export function cast(id){
  const {geometry}=compact({id,finishes,parts:{body:{base:new Matrix4(),frame:new Matrix4()}},build(f){f.kit.lite=false;pieces[id](f.part('body'))}})
  geometry.deleteAttribute('skinIndex');geometry.deleteAttribute('skinWeight')
  // The last channel of the finish marks bevels, where paint wears off first: thin slanted faces that
  // share no corner with a wide one.
  const {position,normal,finish}=geometry.attributes,ids=geometry.index.array,p=[0,1,2].map(()=>new Vector3())
  for(let i=0;i<finish.count;i++)finish.setW(i,Math.max(Math.abs(normal.getX(i)),Math.abs(normal.getY(i)),Math.abs(normal.getZ(i)))<.95?1:0)
  for(let i=0;i<ids.length;i+=3){
    p.forEach((v,k)=>v.fromBufferAttribute(position,ids[i+k]))
    const long=Math.max(...p.map((v,k)=>v.distanceTo(p[(k+1)%3])))
    if(p[1].sub(p[0]).cross(p[2].sub(p[0])).length()>long*.13)for(let k=0;k<3;k++)finish.setW(ids[i+k],0)
  }
  return geometry
}
