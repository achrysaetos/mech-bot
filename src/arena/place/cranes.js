// What stands high over the arena: six floodlight masts, and two shipyard cranes with a jib that turns.
import {build, D, O} from './kit.js'

// ---- floodlight mast, drawn at bearing 0 ----
export const MASTS=[32,68,122,-32,-68,-122].map(a=>a*D),HEAD={r:178,y:88},FOOT=194
export const AIM=34                                                // metres from the middle that the lamps look at
const TILT=Math.atan2(HEAD.y,HEAD.r-AIM)
export const GRID={cols:6,rows:4,step:[1.75,1.7]}
function mast(k){
  const foot=[0,0,FOOT],top=[0,HEAD.y-4,HEAD.r+5]
  k.box('concrete',[0,1,FOOT],[8,2,8],{bevel:.2,skip:'y-'})
  k.girder('galvan',foot,top,4.6,2.2,18,{chord:.42,brace:.18,up:[0,0,1]})
  k.at([0,0,FOOT-.4]).ladder('galvan',[0,2,-2.6],20,{cage:true})
  const g=k.at([0,HEAD.y,HEAD.r],[0,Math.PI,0]).at(O,[TILT,0,0]),{cols,rows,step}=GRID,w=cols*step[0],h=rows*step[1]
  // The head: a frame with a catwalk behind each row of lamps.
  for(const y of [-h/2-.2,0,h/2+.2])g.box('girder',[0,y,-1.1],[w+1,.3,.3])
  for(let i=0;i<=cols;i++)g.box('girder',[-w/2+i*step[0],0,-1.1],[.18,h+.6,.18])
  for(const x of [-1,1])g.girder('girder',[x*w*.33,0,-1.2],[x*1,-1,-5.6],1.2,1.6,3,{chord:.24,brace:.12})
  for(let j=0;j<rows;j++){
    const y=(j-(rows-1)/2)*step[1]
    g.box('iron',[0,y-.86,-1.7],[w+.6,.07,1]);g.rail('galvan',[[-w/2,y-.84,-2.2],[w/2,y-.84,-2.2]],{every:2.6,h:1})
    for(let i=0;i<cols;i++){
      const l=g.at([(i-(cols-1)/2)*step[0],y,0],[Math.PI/2,0,0])
      l.lathe('iron',O,[[.4,-.95],[.78,0],[.78,.14]],10);l.lathe('flood',O,[[.72,.06],[.01,.13]],10)
    }
  }
  g.box('beacon',[0,h/2+1.1,-1.2],[.4,.4,.4])
}

// ---- hammerhead crane ----
// The tower stands still. The head turns around the y axis of the tower: its jib points along +Z of the head.
// The north crane stands inside the gate, the south one on the quay. `rest` is the bearing of the jib when it has
// nothing to do: over the wall, inside the ring of roof masts.
// Its jib is 11 m lower, so that the two can pass over the same spot.
export const CRANES=[{at:[0,146],deck:85,rest:146*D},{at:[0,-146],deck:74,rest:-34*D}],HOOK=66
export const JIB=152
function portal(k){
  // A portal of four legs over a road, a lattice tower, and the ring that the head turns on.
  for(const x of [-1,1])for(const z of [-1,1]){
    k.box('concrete',[x*9,.9,z*9],[4,1.8,4],{bevel:.15,skip:'y-'})
    k.girder('yellow',[x*9,1.8,z*9],[x*4.2,22,z*4.2],2.2,1.6,6,{chord:.34,brace:.16,up:[0,0,1]})
  }
  for(const s of [-1,1]){k.girder('yellow',[-6.6,11.8,s*6.6],[6.6,11.8,s*6.6],1.4,1.4,6,{chord:.24,brace:.12});k.girder('yellow',[s*6.6,11.8,-6.6],[s*6.6,11.8,6.6],1.4,1.4,6,{chord:.24,brace:.12})}
  k.box('yellow',[0,22.4,0],[10.4,1.2,10.4],{bevel:.15})
  k.rail('galvan',[[-5.4,23,-5.4],[5.4,23,-5.4],[5.4,23,5.4],[-5.4,23,5.4],[-5.4,23,-5.4]])
}
const shaft=(from,DECK)=>k=>{
  k.girder('yellow',[0,from,0],[0,DECK-3,0],7.6,7.6,Math.round((DECK-from)/4.2),{chord:.62,brace:.3,up:[0,0,1]})
  for(let i=0;from+4.4+i*4<DECK-2;i++)k.stairs('galvan',[i%2?2.2:-2.2,from+.4+i*4,1.6],[i%2?-2.2:2.2,from+4.4+i*4,1.6],1.1,{rail:null})
  k.box('girder',[0,DECK-2.6,0],[9.4,.9,9.4],{bevel:.12});k.rail('galvan',[[-4.8,DECK-2.1,-4.8],[4.8,DECK-2.1,-4.8],[4.8,DECK-2.1,4.8],[-4.8,DECK-2.1,4.8],[-4.8,DECK-2.1,-4.8]])
  k.lathe('iron',[0,DECK-2.1,0],[[4.1,0],[4.1,.5],[3.7,.6],[3.7,1.5],[4.2,1.6],[4.2,2.1]],28)
}
function head(k){
  const y=0,top=y+7
  k.box('girder',[0,y+.5,0],[9.4,1,11],{bevel:.12})
  // The jib: two rails below for the trolley, lattice sides, a walkway on one side.
  for(const x of [-1,1]){
    k.beam('yellow',[x*2.6,y+1.4,-36],[x*2.6,y+1.4,JIB-2],.7,.9);k.box('galvan',[x*2.6,y+.86,(JIB-2)/2],[.24,.18,JIB-2],{skip:'z- z+'})
    k.beam('yellow',[x*2.2,top,-30],[x*2.2,top-2.2,JIB-8],.5,.6)
    k.beam('yellow',[x*2.2,top-2.2,JIB-8],[x*2.6,y+1.6,JIB-2],.4);k.beam('yellow',[x*2.2,top,-30],[x*2.6,y+1.8,-36],.4)
  }
  const bay=6,from=-30,count=Math.floor((JIB-8-from)/bay),high=z=>top-2.2*Math.max(0,z)/(JIB-8)
  for(let i=0;i<=count;i++){
    const z=from+i*bay,q=z+bay,flip=i%2
    for(const x of [-1,1]){
      k.beam('yellow',[x*2.6,y+1.7,z],[x*2.2,high(z),z],.26,.26,{up:[0,0,1],skip:'z- z+'})
      if(i<count)flip?k.beam('yellow',[x*2.6,y+1.7,z],[x*2.2,high(q),q],.2,.2,{up:[1,0,0],skip:'z- z+'}):k.beam('yellow',[x*2.2,high(z),z],[x*2.6,y+1.7,q],.2,.2,{up:[1,0,0],skip:'z- z+'})
    }
    k.beam('yellow',[-2.2,high(z),z],[2.2,high(z),z],.24,.24,{skip:'z- z+'})
    if(i<count)k.beam('yellow',[flip?-2.2:2.2,high(z),z],[flip?2.2:-2.2,high(q),q],.16,.16,{skip:'z- z+'})
  }
  k.box('galvan',[3.7,y+1.5,63],[1.1,.08,JIB+24],{skip:'z- z+'});k.rail('galvan',[[4.2,y+1.54,-20],[4.2,y+1.54,JIB-6]],{every:3})
  // The A-frame and the ties that carry the weight.
  const peak=[0,y+27,-5]
  for(const x of [-1,1]){
    k.beam('yellow',[x*3.6,y+1,6],[x*.8,peak[1],peak[2]],.7);k.beam('yellow',[x*3.6,y+1,-14],[x*.8,peak[1],peak[2]],.6)
    for(const f of [.36,.66]){const w=3.6-(2.8*f);k.beam('yellow',[x*w,y+1+(peak[1]-y-1)*f,6-11*f],[x*w,y+1+(peak[1]-y-1)*f,-14+9*f],.3)}
    for(const z of [46,96])k.beam('steel',[x*.8,peak[1],peak[2]],[x*2.2,high(z),z],.36,.5)
    k.beam('steel',[x*.8,peak[1],peak[2]],[x*2.2,top,-29],.4,.6)
  }
  for(const f of [.36,.66])for(const e of [6-11*f,-14+9*f]){const w=3.6-2.8*f,h=y+1+(peak[1]-y-1)*f;k.beam('yellow',[-w,h,e],[w,h,e],.26)}
  k.box('iron',peak,[2.6,1.2,1.6],{bevel:.12});k.box('beacon',[0,peak[1]+1,peak[2]],[.5,.5,.5]);k.box('beacon',[0,top-1.4,JIB-3],[.5,.5,.5])
  // The engine house, the ballast and the cab.
  k.box('white',[0,y+4.2,-15.5],[6.6,5.2,11],{bevel:.15});for(let i=0;i<4;i++)k.box('iron',[3.33,y+4.6,-19+i*2.3],[.1,1.5,1.7],{skip:'x-'}).box(i===2?'warm':'glass',[-3.33,y+4.9,-19+i*2.3],[.1,1.2,1.5],{skip:'x+'})
  k.box('roof',[0,y+7,-15.5],[7,.3,11.4]);k.tube('iron',[1.6,y+7,-19],[1.6,y+10,-19],.3,8)
  for(let i=0;i<5;i++)k.box(i%2?'concrete':'pale',[0,y-.9,-23.6-i*2.75],[6.4,5,2.6],{bevel:.15})
  k.box('yellow',[0,y+1.7,-29],[7,.6,14.4],{bevel:.08})
  const c=k.at([-4.6,y-2.1,7])
  c.box('white',[0,0,0],[2.6,3,3.8],{bevel:.2});c.box('glass',[0,.15,1.94],[2.1,1.9,.06],{skip:'z-'});c.box('glass',[-1.33,.2,.5],[.06,1.7,2.2],{skip:'x+'});c.box('warm',[0,1.3,.4],[1.2,.05,1.4]);c.box('girder',[1.2,1.9,0],[3,.4,3])
  // Floodlights under the jib.
  for(const z of [30,68,104,140])for(const x of [-1,1]){const l=k.at([x*3.3,y+.3,z],[Math.PI/2,0,0]);l.box('iron',O,[.8,.8,.6],{bevel:.05});l.box('flood',[0,0,.32],[.55,.55,.05],{skip:'z-'})}
}
// The trolley runs under the jib, in the frame of the head. The hook block hangs from it on ropes that the scenery draws.
function trolley(k){
  k.box('girder',[0,.35,0],[6.4,.5,5],{bevel:.08})
  for(const x of [-1,1])for(const z of [-1,1]){k.at([x*2.6,.7,z*1.9],[0,0,Math.PI/2]).lathe('iron',[0,-.16,0],[[.1,0],[.42,0],[.42,.32],[.1,.32]],12)}
  k.at([0,-.3,0],[0,0,Math.PI/2]).lathe('iron',[0,-1.9,0],[[.9,0],[.9,.14],[.62,.18],[.62,3.6],[.9,3.64],[.9,3.8]],16)
  k.box('yellow',[2.6,-.3,0],[.5,1.7,2.4],{bevel:.08});k.box('yellow',[-2.6,-.3,0],[.5,1.7,2.4],{bevel:.08});k.box('blue',[2.1,1,-1.6],[1.2,.9,1.1],{bevel:.08})
}
// The hook block. It hangs with its hook at the origin.
function block(k){
  k.box('yellow',[0,2.1,0],[1.1,1.7,2.2],{bevel:.12});for(const z of [-.8,.8])k.box('iron',[0,2.1,z],[1.16,1.5,.34],{bevel:.04})
  for(const x of [-.42,.42])k.at([x,2.7,0],[0,0,Math.PI/2]).lathe('iron',[0,-.1,0],[[.1,0],[.8,0],[.8,.2],[.1,.2]],16)
  k.tube('iron',[0,1.3,0],[0,.75,0],.22,10)
  for(let i=0;i<9;i++){const a=(i/9*1.55-.28)*Math.PI,b=((i+1)/9*1.55-.28)*Math.PI,r=.52,w=.34-.022*i;k.beam('steel',[0,.18-Math.cos(a)*-r,Math.sin(a)*r],[0,.18-Math.cos(b)*-r,Math.sin(b)*r],w,w)}
}
export const parts={mast,portal,shaftN:shaft(48,85),shaftS:shaft(23,74),head,trolley,block}
export const piece=(name,fine)=>build(parts[name],name,fine)
