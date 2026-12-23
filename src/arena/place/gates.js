// The three gates: a tower three slots wide with a blast door 14 m wide and 18 m high, a tunnel behind it
// and a big screen above. +Z points outwards. The doors are pieces of their own, because they move.
import {build, D, O} from './kit.js'

export const DOOR={wide:14,high:18,at:127.4,run:7.1}               // the leaves part sideways by `run`
export const SCREEN={at:[0,35.6,129.6],size:[37.8,18.9],tilt:.11}
export const TUNNEL=[128,154]
const W=24.66                                                      // half the width at the wall, r 124

export function tower(k){
  const g=k.at([0,0,124],[0,Math.PI,0]),w=DOOR.wide/2,h=DOOR.high  // +Z looks at the fight
  const [z0,z1]=TUNNEL
  // Concrete round the opening, thick at the foot.
  for(const s of [-1,1]){
    g.prism('concrete',[[s*(w+1.3),0],[s*(w+6.2),0],[s*(w+5.4),h+4],[s*(w+1.3),h+4]],'z',-9,1.9)
    g.box('pale',[s*(w+3.6),h+4.5,-3.6],[6.4,1,11.6],{bevel:.12})
    // Steel round the door, hung in plates, with a yellow bumper.
    g.box('girder',[s*(w+.75),h/2,.4],[1.5,h,3.6],{bevel:.12,skip:'y-'})
    for(let i=0;i<5;i++)g.box(i%2?'steel':'galvan',[s*(w+.75),2+i*3.5,2.26],[1.3,3.2,.2],{bevel:.05,skip:'z-'})
    for(let i=0;i<4;i++)g.box(i%2?'iron':'yellow',[s*(w+.75),.62+i*.8,2.45],[1.56,.76,.3],{bevel:.06,skip:'z-'})
    // A guard house at the foot with a lit window, a ladder and a lamp.
    const b=g.at([s*(w+10.4),0,0])
    b.box('concrete',[0,4.6,-1.4],[7.6,9.2,6],{bevel:.12,skip:'y-'})
    b.box('warm',[0,6.5,1.62],[4.6,1.1,.06],{skip:'z-'});for(let i=0;i<4;i++)b.box('iron',[-2.3+i*1.533,6.5,1.7],[.1,1.3,.14],{skip:'z-'})
    b.box('iron',[0,7.3,1.9],[5.2,.16,.7]);b.box('girder',[-2.3,1.15,1.62],[1.2,2.3,.1],{skip:'z-'});b.box('lamp',[-2.3,2.62,1.8],[.36,.12,.3])
    for(let i=0;i<3;i++)b.box(i===1?'primer':'steel',[.9+i*1.12,2.1,1.7],[1,3.1,.18],{bevel:.05,skip:'z-'})
    b.ladder('galvan',[3.2,0,1.9],9.4,{cage:true})
    b.box('girder',[0,9.35,-1.4],[8,.3,6.4]);b.rail('yellow',[[-3.9,9.5,-4.4],[-3.9,9.5,1.7],[3.9,9.5,1.7],[3.9,9.5,-4.4]])
    // Panels of armour out to the end of the wall.
    const x0=w+14.2,x1=W
    g.box('concrete',[s*(x0+x1)/2,4.4,-1.2],[x1-x0,8.8,3],{skip:'y-'})
    // The wall of the neighbour comes in at an angle, so a pillar closes the corner.
    g.prism('concrete',[[s*(W-1.5),-3],[s*(W-1.5),.5],[s*(W-.5),3],[s*(W+.5),2.4],[s*(W+2.4),-3]],'y',0,9.4)
    g.box('yellow',[s*(W-1),.6,1.9],[1.3,1.2,.3],{turn:[0,-s*1.2,0]})
    g.box('steel',[s*(x0+x1)/2,4.6,.36],[x1-x0-.3,6.2,.3],{bevel:.07,skip:'z-'})
    g.box('concrete',[s*25,6.2,-6],[4.4,12.6,7],{skip:'y-'})
    // The tower that carries the screen: a lattice leg with a stair in it.
    g.girder('girder',[s*21.6,9.2,-6],[s*21.6,50,-6],5,5,10,{chord:.5,brace:.2,up:[0,0,1]})
    for(let i=0;i<10;i++)g.stairs('iron',[s*21.6+(i%2?1.7:-1.7),9.6+i*4.05,-5.2],[s*21.6+(i%2?-1.7:1.7),13.65+i*4.05,-5.2],1,{rail:null})
    for(const y of [22,36])g.box('lamp',[s*21.6,y,-3.4],[.5,.16,.16])
    // The hall behind, up to the roof.
    g.prism('concrete',[[s*8.2,0],[s*27.4,0],[s*27.4,52],[s*8.2,52]],'z',-36,-9.4)
    // Buttresses, the joints of the formwork, pipes and a duct, so that the big faces read as poured concrete.
    for(const x of [8.9,15.1,26.7])g.prism('concrete',[[-9.4,0],[-8.1,0],[-8.7,51],[-9.4,51]],'x',s*x-.55,s*x+.55)
    for(let y=7.6;y<50;y+=7.6)g.box('dark',[s*17.8,y-.1,-9.37],[19,.16,.06],{skip:'z-'})
    for(const x of [16.2,16.7,17.3])g.tube(x===17.3?'red':'galvan',[s*x,9,-9.1],[s*x,45,-9.1],x===17.3?.2:.13,6)
    for(let y=12;y<46;y+=5.4)g.box('iron',[s*16.7,y,-9.2],[1.9,.22,.3],{skip:'z-'})
    // The outer face looks at the neighbouring stand.
    for(let i=0;i<4;i++)g.box('concrete',[s*27.7,26,-13.6-i*6.4],[.7,52,1.2],{skip:'y- '+(s>0?'x-':'x+')})
    for(let y=7.6;y<50;y+=7.6)g.box('dark',[s*27.43,y-.1,-22.7],[.06,.16,26.4],{skip:s>0?'x-':'x+'})
    for(let i=0;i<3;i++)for(let j=0;j<4;j++)g.box((i*3+j*5)%7===1?'warm':'glass',[s*27.45,18+i*7.6,-16.8-j*6.4],[.1,1.7,2.4],{skip:s>0?'x-':'x+'})
    for(let i=0;i<5;i++)for(let j=0;j<3;j++)g.box((i*7+j*5+(s>0?1:0))%4?'glass':'warm',[s*(17.2+j*4),14+i*7.6,-9.34],[2.6,1.7,.1],{skip:'z-'})
  }
  k.face('iron',[[-w-1.4,.01,121.8],[w+1.4,.01,121.8],[w+1.4,.01,z0+.1],[-w-1.4,.01,z0+.1]].reverse())
  // The lintel, its letter plate and two warning lights.
  g.box('concrete',[0,h+2.7,-3.4],[DOOR.wide+2.7,4.2,10.6],{skip:'x- x+'})
  g.box('girder',[0,h+.35,.4],[DOOR.wide+2.9,1.5,3.6],{bevel:.12})
  g.box('steel',[0,h+2.95,2],[9,3,.3],{bevel:.08,skip:'z-'})
  for(const s of [-1,1]){g.box('iron',[s*6.4,h+2.9,2.1],[1.5,1.5,.5],{bevel:.1});g.box('beacon',[s*6.4,h+2.9,2.42],[.72,.72,.2],{skip:'z-'})}
  for(let i=0;i<13;i++)g.box(i%2?'iron':'yellow',[-w-.4+(i+.5)*(DOOR.wide+.8)/13,h+.28,2.26],[(DOOR.wide+.8)/13-.04,.7,.12],{skip:'z-'})
  // Balcony over the door, with floodlights that look down at the way in.
  g.box('concrete',[0,h+5.1,-1.6],[41,.6,8],{bevel:.08});g.rail('galvan',[[-20.4,h+5.4,2.3],[20.4,h+5.4,2.3]],{every:2})
  for(const x of [-11,-4,4,11]){const l=g.at([x,h+4.5,2.7],[.95,0,0]);l.box('iron',O,[1.3,.9,.7],{bevel:.08});l.box('flood',[0,0,.38],[.95,.56,.05],{skip:'z-'})}
  // Frame of the screen: a real steel cabinet with rails, vents and cables.
  const [sw,sh]=SCREEN.size,s=k.at(SCREEN.at,[0,Math.PI,0]).at(O,[SCREEN.tilt,0,0])
  s.box('iron',[0,0,-1],[sw+1.6,sh+1.6,1.4],{bevel:.12})
  for(const y of [-1,1])s.box('girder',[0,y*(sh/2+.62),.1],[sw+2.4,1.1,1.5],{bevel:.12})
  for(const x of [-1,1])s.box('girder',[x*(sw/2+.62),0,.1],[1.1,sh+2.4,1.5],{bevel:.12})
  s.box('iron',[0,-sh/2-2,.5],[sw,.12,1.3]);s.rail('galvan',[[-sw/2,-sh/2-1.94,1.1],[sw/2,-sh/2-1.94,1.1]],{every:2.2})
  for(let i=-4;i<=4;i++){const l=s.at([i*4.2,sh/2+1.5,1.4],[2.5,0,0]);s.beam('iron',[i*4.2,sh/2+1,.2],[i*4.2,sh/2+1.5,1.4],.12);l.box('iron',O,[.9,.4,.4],{bevel:.05});l.box('lamp',[0,0,.22],[.6,.16,.04],{skip:'z-'})}
  for(const x of [-1,0,1])s.girder('girder',[x*15,0,-1.6],[x*15,0,-6.5],3,3,2,{chord:.3,brace:.16})
  g.box('concrete',[0,49,-9.6],[43,2,8],{bevel:.1});g.rail('galvan',[[-21,50,-5.8],[21,50,-5.8]],{every:2.4})
  g.prism('concrete',[[-27.4,46],[27.4,46],[27.4,57],[-27.4,57]],'z',-36,-12)
  // The top: a row of vents, a parapet of steel, and lamps that wash the wall.
  for(let i=0;i<9;i++){const x=(i-4)*5.9;g.box('iron',[x,53.6,-11.9],[4.6,3.4,.3],{skip:'z-'});for(let j=0;j<5;j++)g.box('steel',[x,52.3+j*.66,-11.72],[4.4,.12,.36],{turn:[.5,0,0],skip:'x- x+'})}
  for(let i=0;i<10;i++)g.box('concrete',[(i-4.5)*5.9,51.5,-11.7],[.9,11,.8],{skip:'z- y-'})
  g.box('girder',[0,57.3,-23.6],[56,.7,25.6],{bevel:.12,skip:'y-'});g.rail('galvan',[[-27.6,57.6,-11.2],[27.6,57.6,-11.2]],{every:2.6})
  for(const x of [-22,-9,9,22]){g.box('iron',[x,50.6,-9.8],[1.2,.5,.8],{turn:[-.6,0,0]});g.box('lamp',[x,50.9,-10],[1,.08,.5],{turn:[-.6,0,0]})}
  // The tunnel: ribs, lamps along the walls, a floor with rails, and two banks of floodlights before a
  // bright wall at the end, so that a mech in the open door stands as a dark shape against them.
  const long=z1-z0,mid=-(z0+z1)/2+124,t=g.at([0,0,mid])
  t.face('dark',[[-w-1,0,-long/2],[-w-1,0,long/2],[-w-1,h+.4,long/2],[-w-1,h+.4,-long/2]]);t.face('dark',[[w+1,0,long/2],[w+1,0,-long/2],[w+1,h+.4,-long/2],[w+1,h+.4,long/2]])
  t.face('dark',[[-w-1,h+.4,long/2],[w+1,h+.4,long/2],[w+1,h+.4,-long/2],[-w-1,h+.4,-long/2]]);t.face('dark',[[-w-1,0,-long/2],[w+1,0,-long/2],[w+1,h+.4,-long/2],[-w-1,h+.4,-long/2]])
  const back=-long/2+.1
  t.face('lit',[[-w-1,0,back],[w+1,0,back],[w+1,h+.4,back],[-w-1,h+.4,back]])
  for(let y=3.6;y<h;y+=3.6)t.box('dark',[0,y,back+.06],[w*2+2,.14,.1],{skip:'z-'})
  for(const s of [-1,1]){
    t.girder('iron',[s*4.4,0,back+1],[s*4.4,h-.6,back+1],1.5,1.5,8,{chord:.2,brace:.1,up:[0,0,1]})
    for(let i=0;i<6;i++)for(const x of [-1,1]){const l=t.at([s*4.4+x*.95,3+i*2.5,back+2],[.12,-s*.1,0]);l.box('iron',O,[1.5,1.5,.6],{bevel:.1});l.box('flood',[0,0,.33],[1.1,1.1,.05],{skip:'z-'})}
  }
  t.face('concrete',[[-w-1,.02,long/2+.2],[w+1,.02,long/2+.2],[w+1,.02,-long/2],[-w-1,.02,-long/2]])
  for(let i=0;i<5;i++){
    const z=long/2-3-i*5
    for(const s of [-1,1]){t.box('girder',[s*(w+.6),h/2,z],[.8,h+.8,1],{bevel:.06,skip:'y-'});t.box('lamp',[s*(w+.16),3.2,z],[.1,2.4,.3]);t.box('lamp',[s*(w-1.2),h-.1,z-2.4],[.9,.12,.3])}
    t.box('girder',[0,h-.1,z],[DOOR.wide+2,1,1],{bevel:.06})
  }
  for(const s of [-1,1])for(const y of [5,5.7,6.4])t.tube(y===5?'red':'galvan',[s*(w+.55),y,long/2],[s*(w+.55),y,-long/2],.2,6)
}
// One leaf of the door, 1.5 m of steel. The teeth of the two leaves fit into each other. `side` is 1 for x > 0.
const leaf=side=>k=>{
  const h=DOOR.high,w=DOOR.wide/2,teeth=[[0,0],[0,3],[.9,3.6],[.9,7.2],[0,7.8],[0,11.4],[.9,12],[.9,15.2],[0,15.8],[0,h]]
  k.prism('girder',[...teeth,[side*(w+.4),h],[side*(w+.4),0]],'z',-.7,.7)
  const at=u=>side*(1.2+(w-1.2)*u),part=(w-1.2)/2
  for(const f of [-1,1]){
    // Stiffeners and plates on both faces. Three plates have been replaced.
    const put=(mat,x,y,size,z)=>k.box(mat,[x,y,f*z],size,{bevel:.05,skip:f>0?'z-':'z+'})
    for(const y of [.35,3.4,7.5,11.7,15.5,17.6])put('steel',at(.5),y,[w-1,.62,.34],.84)
    for(const [y,t,a,b] of [[1.88,2.2,'yellow','iron'],[5.45,3.2,'steel','steel'],[9.6,3.2,'steel','galvan'],[13.6,3,'primer','steel'],[16.55,1.2,'steel','steel']]){
      put(a,at(.25),y,[part-.12,t,.2],.79);put(b,at(.75),y,[part-.12,t,.2],.79)
      for(const u of [.04,.46,.54,.96])for(const v of [-.38,.38])put('iron',at(u),y+v*t,[.16,.16,.1],.93)
    }
  }
  k.box('yellow',[side*(w+.1),h/2,0],[.5,h-.2,1.6],{skip:'y- y+'})
}
export const parts={tower,leafE:leaf(1),leafW:leaf(-1)}
export const piece=(name,fine)=>build(parts[name],name,fine)
