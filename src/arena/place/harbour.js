// The open south: the quay behind the wall, and far away the harbour that the sun sets over. All of it is
// real geometry at real distances, so that the haze between it and the arena is right by itself.
import {build, D, O} from './kit.js'

const lcg=seed=>()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
export const SEA=-4
const SIDES='x- x+ y- y+ z-'                       // all but the one that looks at the arena
const BOXES=['blue','primer','red','orange','galvan','girder','white','steel']
const container=(k,p,mat,turn=0,long=12.2)=>{
  const g=k.at(p,[0,turn,0]);g.box(mat,[0,1.3,0],[2.44,2.6,long],{bevel:.05,skip:'y-'})
  for(const z of [-1,1])for(const x of [-1,1])g.box('iron',[x*1.2,1.3,z*(long/2-.05)],[.14,2.6,.16],{skip:'y-'})
  for(let i=0;i<9;i++)for(const x of [-1,1])g.box(mat,[x*1.24,1.3,-long/2+.9+i*(long-1.8)/8],[.07,2.2,.5],{skip:'y- y+ x'+(x>0?'-':'+')})
}
const lampPost=(k,p,h=9,turn=0)=>{
  const g=k.at(p,[0,turn,0]);g.tube('galvan',O,[0,h,0],.09,6,{r2:.06});g.beam('galvan',[0,h,0],[0,h+.3,1.6],.07);g.box('iron',[0,h+.28,1.8],[.34,.14,.7]);g.box('lamp',[0,h+.19,1.85],[.24,.05,.5],{skip:'y+'})
}

// A block of stacked containers, `wide` across and `long` deep. From the arena only their outline shows.
const stack=(k,p,turn,wide,long,high,rand)=>{
  const g=k.at(p,[0,turn,0])
  for(let i=0;i<wide;i++)for(let j=0;j<long;j++)for(let n=0,top=high-(rand()*2|0);n<top;n++){
    const x=(i-(wide-1)/2)*2.56+(rand()-.5)*.07,z=(j-(long-1)/2)*12.6+(rand()-.5)*.12,y=1.3+n*2.62,mat=BOXES[rand()*BOXES.length|0]
    g.box(mat,[x,y,z],[2.44,2.6,12.2],{skip:n<top-1?'y- y+':'y-'})
    for(const e of [-1,1]){g.box('iron',[x,y,z+e*6.08],[2.5,.16,.1],{skip:'y-'});for(const u of [-.45,.45])g.box('galvan',[x+u,y,z+e*6.13],[.06,2.3,.05],{skip:'y- y+'})}
  }
}
const lorry=(k,p,turn,load='orange')=>{
  const g=k.at(p,[0,turn,0]);g.box('white',[0,1.7,4.6],[2.4,2.4,2.2],{bevel:.15});g.box('glass',[0,2.1,5.72],[2.1,.9,.06]);container(g,[0,1.1,-2.2],load,0,9.4)
  for(const u of [-1,1])for(const v of [4.6,-1,-4.8,-6])g.at([u*1.05,.52,v],[0,0,Math.PI/2]).lathe('rubber',[0,-.2,0],[[.1,0],[.52,0],[.52,.4],[.1,.4]],10)
  for(const u of [-1,1])g.box('lamp',[u*.85,1.05,5.74],[.3,.18,.05])
}
// The hall where the crane guns are made: ribbed sheets on a concrete foot, a roof like the teeth of a saw, and a
// door that stands open on what is in work.
const hall=(k,p,turn,w,d,h)=>{
  const g=k.at(p,[0,turn,0]),n=Math.round(w/9),door=w*.3,high=h*.7,front=d/2
  g.box('roof',[0,h/2,-front],[w,h,.5],{skip:'y- z+'});for(const s of [-1,1])g.box('roof',[s*w/2,h/2,0],[.5,h,d],{skip:'y-'})
  for(const s of [-1,1])g.box('roof',[s*(w+door)/4,h/2,front],[(w-door)/2,h,.5],{skip:'y- z-'}).box('concrete',[s*(w+door)/4,1.1,front+.1],[(w-door)/2+.5,2.2,.8],{skip:'y- z-'})
  for(const s of [-1,1])g.box('concrete',[s*w/2,1.1,0],[.9,2.2,d+.8],{skip:'y-'})
  g.box('roof',[0,(h+high)/2,front],[door,h-high,.5],{skip:'z-'})
  for(let i=0;i<=n;i++)for(const s of [-1,1]){const x=-w/2+i*w/n,over=s>0&&Math.abs(x)<door/2;g.box('girder',[x,over?(h+high)/2:h/2,s*(front+.4)],[.5,over?h-high:h,.5],{skip:'y-'})}
  for(let x=-w/2+1.5;x<w/2;x+=1.5){const over=Math.abs(x)<door/2+.4;g.box('roof',[x,over?(h+high)/2+.8:h/2+1.1,front+.3],[.3,over?h-high-1.6:h-2.2,.16],{skip:'z- y+ y-'})}
  for(const s of [-1,1])for(let z=-front+1.5;z<front;z+=1.5)g.box('roof',[s*(w/2+.3),h/2+1.1,z],[.16,h-2.2,.3],{skip:'y+ y- x'+(s>0?'-':'+')})
  // Windows below the eaves, some of them lit.
  for(let i=0;i<n;i++)for(let j=0;j<3;j++){const x=-w/2+(i+(j+.75)/3.5)*w/n;g.box((i*5+j*3)%7<3?'lit':'glass',[x,h*.87,front+.36],[2,2.2,.2],{skip:'z-'}).box('girder',[x,h*.87,front+.5],[.12,2.2,.1],{skip:'z- y+ y-'}).box('girder',[x,h*.87,front+.5],[2,.12,.1],{skip:'z- x+ x-'})}
  // The two leaves of the door hang on a rail. Lamps burn above it.
  g.box('yellow',[0,high+.5,front+.75],[door*2.05,.6,.5],{skip:'z-'})
  for(const s of [-1,1]){
    const x=s*door*.76;g.box('galvan',[x,high/2+.1,front+.75],[door*.5,high-.2,.3],{skip:'y- z-'}).box('yellow',[x,1,front+.92],[door*.5,1.2,.06],{skip:'z-'})
    for(let i=-1;i<=1;i++)g.box('girder',[x+i*door*.23,high/2+.1,front+.93],[.24,high-.2,.1],{skip:'y- y+ z-'});for(const y of [.36,.68])g.box('girder',[x,high*y,front+.93],[door*.5,.24,.1],{skip:'z-'})
    g.beam('girder',[s*door*.3,high+1.6,front+.4],[s*door*.3,high+1.9,front+2.2],.14);g.box('iron',[s*door*.3,high+1.85,front+2.3],[1.3,.3,.7]);g.box('lamp',[s*door*.3,high+1.66,front+2.3],[1.1,.08,.5],{skip:'y+'})
  }
  // Inside, lit by lamps of its own.
  const e=door/2+5,back=-front+1,top=h*.92,pane=(mat,x0,x1,y0,y1,z)=>g.face(mat,[[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]])
  pane('cosyB',-e,e,0,top,back);for(let i=-3;i<=3;i++){pane('cosy',i*3.6-1.2,i*3.6+1.2,2.6,h*.62,back+.05);g.box('girder',[i*3.6+1.8,top/2,back+.3],[.4,top,.5],{skip:'y- y+ z-'})}
  for(const s of [-1,1]){for(const [mat,y0,y1] of [['cosyC',0,top*.45],['cosyB',top*.45,top]]){const q=[[s*e,y0,front-.3],[s*e,y0,back],[s*e,y1,back],[s*e,y1,front-.3]];g.face(mat,s>0?q.reverse():q)}}
  g.face('cosyC',[[-e,.04,front],[e,.04,front],[e,.04,back],[-e,.04,back]]);g.face('dark',[[-e,top,back],[e,top,back],[e,top,front-.3],[-e,top,front-.3]])
  for(const x of [-5.6,0,5.6])for(const z of [-9,-1,7])g.box('lamp',[x,top-1.2,z],[1.6,.12,.5],{skip:'y+'})
  g.box('yellow',[0,h*.8,1.4],[e*2,1,.8]);g.box('girder',[-2.7,h*.76,1.6],[1.6,1,1.4])
  // Barrels stand in a rack at the back, and one whole gun hangs from the crane.
  const barrel=(m,long,r)=>m.lathe('galvan',O,[[r*1.5,0],[r*1.5,long*.16],[r*1.1,long*.2],[r,long*.55],[r*.8,long*.56],[r*.72,long*.9],[r*1.15,long*.9],[r*1.15,long],[r*.6,long]],12)
  for(let i=0;i<5;i++)barrel(g.at([-10.6+i*2.3,.6,back+2.4]),9.4-(i%2)*1.6,.5)
  g.box('yellow',[-6,.3,back+2.4],[12,.6,2.6],{skip:'y-'});for(const y of [3,6.4])g.box('yellow',[-6,y,back+3.2],[12,.4,.3]);for(const x of [-12,-6,0])g.box('yellow',[x,4,back+3.2],[.35,8,.35],{skip:'y-'})
  const m=g.at([-1.5,8.2,1.4],[0,.2,0]);barrel(m.at([-2,0,0],[0,0,-Math.PI/2]),8,.55)
  m.box('primer',[-3.6,.1,0],[4,1.9,1.7],{bevel:.3}).box('iron',[-3.4,-1.4,0],[1.2,1.4,1],{bevel:.1}).box('girder',[-6,.1,0],[1,1.3,1.2],{bevel:.2})
  for(const x of [-4.6,2])m.tube('iron',[x,.6,0],[-1.2,6.2,0],.07,5)
  // Trestles with a gun on them, a gallery with a stair, crates below it, and the lorry that takes them away.
  for(const x of [-7.6,-3.4])g.box('yellow',[x,.9,3.6],[.5,1.8,2.2],{skip:'y-'});g.box('primer',[-7.4,2.6,3.6],[3.4,1.6,1.5],{bevel:.25});barrel(g.at([-5.9,2.6,3.6],[0,0,-Math.PI/2]),6,.42)
  g.box('girder',[9.4,5.2,-5],[7,.35,14]);g.rail('yellow',[[5.9,5.4,2],[5.9,5.4,-12]],{every:2.4});g.rail('yellow',[[5.9,5.4,2],[12.9,5.4,2]],{every:2.4});g.stairs('galvan',[6.6,0,8],[6.6,5.3,2],1.4)
  for(const [x,y,z,q] of [[7.6,1,-6,2],[9.8,1.1,-6.4,2.2],[8.6,2.9,-6.2,1.6],[7.4,.8,-2.6,1.6],[8,6.2,-9,1.6],[10.4,6.4,-8,2]])g.box(q>2?'red':q<2?'orange':'girder',[x,y,z],[q,q,q],{bevel:.06})
  lorry(g,[2.4,.04,3.4],.06,'girder')
  // A door for people, a pipe down the wall and two vents on the roof.
  g.box('iron',[w*.36,1.3,front+.55],[1.3,2.6,.1],{skip:'y- z-'}).box('lamp',[w*.36,3.1,front+.62],[.7,.12,.25]);for(const x of [-w*.42,w*.45])g.tube('galvan',[x,0,front+.8],[x,h,front+.8],.16,6)
  for(const x of [-w*.2,w*.28])g.lathe('galvan',[x,h+1,-d*.2],[[1,0],[1,4],[1.5,4.2],[.2,5.2]],10)
  for(let i=0;i<n;i++){
    const x0=-w/2+i*w/n,x1=x0+w/n,y0=h,y1=h+4
    g.face('galvan',[[x0,y1,-front],[x0,y1,front],[x1,y0,front],[x1,y0,-front]]);g.face('girder',[[x0,y0,front],[x0,y1,front],[x0,y1,-front],[x0,y0,-front]].reverse())
    for(let j=0;j<8;j++){const z0=-front+j*d/8+.25,z1=z0+d/8-.5;g.face((i+j*2)%5?'lit':'glass',[[x0-.05,y0+.5,z0],[x0-.05,y1-.5,z0],[x0-.05,y1-.5,z1],[x0-.05,y0+.5,z1]].reverse())}
    for(const s of [-1,1])g.face('roof',s>0?[[x0,y0,front],[x1,y0,front],[x0,y1,front]]:[[x0,y0,-front],[x0,y1,-front],[x1,y0,-front]])
  }
}

// The quay in the arena's own coordinates: a deck from the wall to the edge of the water, and what stands on it.
// The deck is a piece of its own because it throws no shadow, and is so wide that it would make all others coarse.
export const RAILS=[-158,-188]
const y=4.2,edge=-196
function deck(k){
  const rand=lcg(5),[a0,a1]=[128*D,232*D],n=14
  for(let i=0;i<n;i++){
    const a=a0+(a1-a0)*i/n,b=a0+(a1-a0)*(i+1)/n,p=(t,r)=>[Math.sin(t)*r,y,Math.cos(t)*r],flat=t=>[Math.sin(t)/-Math.cos(t)*-edge,y,edge]
    k.face('asphalt',[p(a,126),flat(a),flat(b),p(b,126)])
  }
  // Behind the stands the ground runs on to both sides.
  for(const s of [-1,1])k.at(O,O,[s,1,1]).face('asphalt',[[101,y,-79],[150,y,-60],[191,y,30],[330,y,30],[330,y,edge],[251,y,edge]])
  k.box('concrete',[0,(y+SEA-3)/2+.2,edge-1.2],[660,y-SEA+3.4,2.4],{bevel:.2,skip:'y-'})
  for(let i=-9;i<=9;i++){k.lathe('iron',[i*15,y+.4,edge-1],[[.34,0],[.26,.5],[.5,.62],[.5,.82],[.1,.9]],10);k.box('rubber',[i*15+7,y-2.6,edge-2.7],[1.6,4.4,.8],{bevel:.15})}
  k.rail('yellow',[[-150,y,edge+1.4],[-24,y,edge+1.4]],{every:2.5});k.rail('yellow',[[24,y,edge+1.4],[150,y,edge+1.4]],{every:2.5})
  // What was laid and patched over the years: strips of concrete under the crane rails, slabs, repairs and paint.
  const flat=(mat,x,z,w,d,turn=0,up=.03)=>k.at([x,y+up,z],[0,turn,0]).face(mat,[[-w/2,0,d/2],[w/2,0,d/2],[w/2,0,-d/2],[-w/2,0,-d/2]])
  for(const z of RAILS){
    for(let i=-17;i<17;i++)flat(i&1?'damp':'concrete',i*12+6,z,11.9,5)
    k.box('galvan',[0,y+.08,z],[420,.16,.16]);for(const s of [-3.1,3.1])flat('yellow',0,z+s,420,.22,0,.05)
  }
  for(let i=0;i<34;i++)flat(['damp','dark','concrete','dark'][i&3],(rand()-.5)*330,-163-rand()*20,5+rand()*16,4+rand()*9,0,.02+i*.0004)
  for(let i=-15;i<=15;i++){flat('white',i*11,-173,5,.2,0,.05);if(Math.abs(i)>2)flat('white',i*11,-166,.18,8,0,.05)}
  // The yard between the wall and the cranes: a road along the wall, and slabs of concrete that sank and were cast anew.
  const ring=(mat,r0,r1,a,b,up)=>{for(let t=a;t<b-1e-6;){const u=Math.min(b,t+4*D),q=(t,r)=>[Math.sin(t)*r,y+up,Math.cos(t)*r];k.face(mat,[q(t,r0),q(t,r1),q(u,r1),q(u,r0)]);t=u}}
  const slab=9.4,gap=.14
  for(let i=-19;i<=19;i++)for(let j=0;j<4;j++){
    const x=i*slab,z=RAILS[0]+4+slab*(j+.5)
    if(Math.hypot(x,z+slab/2)<140||z+slab/2>-Math.abs(x)*.8)continue
    flat(['concrete','damp','concrete','concrete','dark','damp','concrete'][rand()*7|0],x,z,slab-gap,slab-gap,0,.012)
    if(rand()<.3)flat('dark',x+(rand()-.5)*4,z+(rand()-.5)*4,1.5+rand()*4,1+rand()*3,0,.024)
  }
  ring('asphalt',128,139,a0,a1,.036);for(const r of [128.7,138.4])ring('yellow',r,r+.2,a0,a1,.05)
  for(let a=a0;a<a1;a+=3.2*D)ring('white',133.4,133.6,a,a+1.5*D,.05)
  // Bays for containers, and what lorries dripped and dragged where they turn.
  for(const [x,z,t] of [[-70,-145,.46],[-98,-133,.66],[74,-143,-.48],[100,-131,-.66],[-46,-151,.3],[48,-150,-.32]]){
    const g=k.at([x,y+.052,z],[0,t,0]);for(let i=-4;i<=4;i++)g.face('yellow',[[i*2.56-.09,0,7.4],[i*2.56+.09,0,7.4],[i*2.56+.09,0,-7.4],[i*2.56-.09,0,-7.4]])
  }
  for(let i=0;i<26;i++){
    const x=(rand()-.5)*230,z=-142-rand()*18,long=9+rand()*22,turn=1.57+(rand()-.5)*.5
    for(const s of [-1,1])flat('dark',x+Math.cos(turn)*s*.95,z-Math.sin(turn)*s*.95,.34,long,turn,.03+i*.0003)
  }
  ship(k,150,-217,Math.PI/2,.62,rand)
}
export const works=k=>hall(k,[-138,y,-150],.62,54,30,19)
export function quay(k){
  // Rows of containers, lamp posts and lorries.
  const rand=lcg(11)
  for(const [x,z,t,w,l,h] of [[-70,-145,.46,5,1,3],[-98,-133,.66,6,1,4],[74,-143,-.48,5,1,4],[100,-131,-.66,5,1,3],[-46,-151,.3,3,1,2],[48,-150,-.32,3,1,2],[-60,-173,1.57,3,2,2],[36,-173,1.57,2,2,3],[96,-172,1.57,3,3,3]])stack(k,[x,y,z],t,w,l,h,rand)
  for(let i=-6;i<=6;i++)if(i)lampPost(k,[i*24,y,-154],10,i%2?Math.PI:0)
  for(const [x,z,t,m] of [[-30,-148,1.4,'orange'],[27,-181,1.57,'blue'],[-14,-181,1.57,'red'],[62,-181,-1.57,'primer']])lorry(k,[x,y,z],t,m)
  // Gantries that load the ships, on their rails.
  quayCrane(k,-112,y,-173,Math.PI);quayCrane(k,128,y,-173,Math.PI);quayCrane(k,176,y,-173,Math.PI)
}
// ---- the far side: x to the east, z to the north, all of it south of the quay ----
const quayCrane=(k,x,y,z,turn,s=1)=>{
  const g=k.at([x,y,z],[0,turn,0],s),m='girder'
  for(const u of [-9,9])for(const v of [-15,15])g.beam(m,[u,0,v],[u,46,v],1.6)
  for(const u of [-9,9]){g.beam(m,[u,44,-15],[u,44,15],2,2.4);g.beam(m,[u,18,-15],[u,18,15],1.6);g.beam(m,[u,20,-15],[u,44,15],.9)}
  for(const v of [-15,15])g.beam(m,[-9,18,v],[9,18,v],1.4).beam(m,[-9,44,v],[9,44,v],1.6)
  for(const u of [-3,3])g.beam(m,[u,48,-34],[u,48,72],1.4,2.6)
  for(const u of [-3,3]){g.beam(m,[u,46,15],[u,76,8],1.2);g.beam(m,[u,76,8],[u,50,64],.5);g.beam(m,[u,76,8],[u,50,36],.5);g.beam(m,[u,76,8],[u,50,-30],.5)}
  g.box('white',[0,53,-20],[9,6,14]);g.box('beacon',[0,77.6,8],[1,1,1]);g.box('lamp',[0,45.6,40],[1.4,.4,1.4]);g.box('lamp',[0,45.6,62],[1.4,.4,1.4])
}
const ship=(k,x,z,turn,s,rand)=>{
  const g=k.at([x,SEA,z],[0,turn,0],s),L=150,B=15
  g.prism('primer',[[-B,-L*.92],[B,-L*.92],[B,L*.55],[B*.6,L*.84],[0,L],[-B*.6,L*.84],[-B,L*.55]],'y',0,5);g.prism('blue',[[-B,-L*.92],[B,-L*.92],[B,L*.55],[B*.6,L*.84],[0,L+4],[-B*.6,L*.84],[-B,L*.55]],'y',5,15)
  g.box('white',[0,30,-L*.62],[26,30,13]);g.box('white',[0,47,-L*.62],[32,4,9]);g.box('white',[0,23,-L*.75],[18,16,14],{skip:'y-'});g.box('primer',[0,40,-L*.75],[9,18,9],{skip:'y-'});for(let i=0;i<5;i++)g.box('warm',[0,20+i*5,-L*.62+6.6],[20,.8,.2])
  for(let i=0;i<13;i++){
    // A side is left out only where the stack beside it is as high.
    const high=[0,1,2,3,4].map(()=>1+(rand()*5|0))
    high.forEach((n,j)=>{for(let q=0;q<n;q++)g.box(BOXES[rand()*7|0],[(j-2)*5.6,17.6+q*5.2,-L*.44+i*14],[5.2,4.9,12.6],{skip:'y-'+(q<n-1?' y+':'')+(high[j-1]>q?' x-':'')+(high[j+1]>q?' x+':'')})})
  }
  g.beam('white',[0,15,L*.8],[0,34,L*.8],.8);g.box('lamp',[0,34.6,L*.8],[1.2,1.2,1.2]);g.box('beacon',[0,58,-L*.62],[1,1,1]);g.beam('white',[0,49,-L*.62],[0,58,-L*.62],.8)
}
export function docks(k){
  const rand=lcg(31)
  // West: a container port. East: tanks, stacks and sheds. Between them the way out to the sea, where the sun is.
  k.box('concrete',[-760,SEA+1,-700],[900,6,420],{skip:'y-'});k.box('concrete',[820,SEA+1,-640],[980,6,400],{skip:'y-'})
  for(const [x,z,t,s] of [[-420,-520,0,1.1],[-500,-520,0,1.1],[-640,-520,0,1.1],[-720,-520,0,1.1],[-930,-540,0,1.1],[-340,-760,Math.PI/2,1.15],[-340,-860,Math.PI/2,1.15]])quayCrane(k,x,SEA+4,z,t,s)
  for(let i=0;i<120;i++){const x=-1160+rand()*760,z=-880+rand()*290,h=(1+(rand()*4|0))*2.7;k.box(BOXES[rand()*BOXES.length|0],[x,SEA+4+h/2,z],[12.4,h,14+rand()*30],{skip:'y- z-'})}
  ship(k,-620,-455,Math.PI/2+.02,1,rand);ship(k,150,-1250,-1.9,1.15,rand)
  for(let i=0;i<16;i++){const x=430+(i%6)*66+rand()*16,z=-540-(i/6|0)*78,r=20+rand()*9,h=16+rand()*12;k.lathe(i%4?'white':'pale',[x,SEA+4,z],[[r,0],[r,h],[r*.5,h+r*.22],[.1,h+r*.28]],20);if(i%3===0)k.box('beacon',[x,SEA+6+h+r*.28,z],[.9,.9,.9])}
  for(const [x,z,h,r] of [[880,-560,150,7],[930,-590,120,6],[1010,-540,175,8],[1080,-620,95,9]]){k.lathe('pale',[x,SEA+4,z],[[r,0],[r*.62,h]],14);for(const f of [.7,.98])for(const t of [0,2,4])k.box('beacon',[x+Math.sin(t)*r*.8,SEA+4+h*f,z+Math.cos(t)*r*.8],[1.3,1.3,1.3]);k.lathe('red',[x,SEA+4+h*.86,z],[[r*.7,0],[r*.69,h*.05]],14)}
  for(let i=0;i<26;i++){const x=880+rand()*380,z=-780+rand()*240,h=14+rand()*40;k.box(['girder','galvan','dark','concrete'][i%4],[x,SEA+4+h/2,z],[18+rand()*34,h,18+rand()*30],{skip:'y- z-'});for(let j=0;j<3;j++)k.box('lamp',[x+(rand()-.5)*20,SEA+6+h*rand(),z+18],[.8,.5,.4],{skip:SIDES})}
  // The breakwater with its light, and a tug on the way in.
  for(let i=0;i<60;i++){const t=i/60,x=-260+t*170,z=-1700+t*30;k.box('damp',[x,SEA+1+rand(),z],[8+rand()*5,5+rand()*3,9+rand()*5],{turn:[rand()*.5,rand()*3,rand()*.5]})}
  k.lathe('white',[-92,SEA+4,-1668],[[4,0],[2.8,20],[3.6,20.4],[3.6,21.4]],14);k.lathe('red',[-92,SEA+25.4,-1668],[[2.2,0],[2.2,3.4],[.2,5.4]],12);k.box('lamp',[-92,SEA+27,-1665.6],[2,2,.4])
  const t=k.at([-40,SEA,-560],[0,2.4,0],1.4);t.prism('girder',[[-4,-11],[4,-11],[4,7],[0,13],[-4,7]],'y',0,3.4);t.box('white',[0,5.4,-1],[5,4,7]);t.box('white',[0,8.6,.5],[4,2.6,4]);t.box('warm',[0,8.9,2.6],[3.4,.9,.1]);t.tube('red',[0,9,-3],[0,13,-3],.8,8);t.box('beacon',[0,14,0],[.4,.4,.4])
  // The town behind the port.
  for(let i=0;i<150;i++){const a=(-62+rand()*124)*D,r=2100+rand()*700,x=Math.sin(a)*r,z=-Math.cos(a)*r;if(Math.abs(x)<330)continue;const h=24+rand()**3*150,w=18+rand()*30;k.box(['dark','girder','concrete'][i%3],[x,SEA+h/2,z],[w,h,w],{skip:'y- z-'});for(let j=0;j<3;j++)k.box('warm',[x+(rand()-.5)*w*.8,SEA+h*(.2+.7*rand()),z+w/2+.4],[w*.16,1.8,.5],{skip:SIDES});if(h>110)k.box('beacon',[x,SEA+h+1.5,z],[2,3,2])}
}
// Ridges of hills on both sides of the way out, one behind the other.
export function hills(k){
  for(const [r,high,seed,gap] of [[3000,190,3,.12],[3900,420,11,.05]]){
    const rand=lcg(seed),knots=Array.from({length:64},()=>rand()),noise=x=>{const i=Math.floor(x),f=x-i,s=f*f*(3-2*f);return knots[i&63]*(1-s)+knots[i+1&63]*s},n=150
    const top=i=>{const a=-1.45+2.9*i/n,open=Math.min(1,Math.max(0,(Math.abs(a)-gap)/.35)),h=high*open*(.25+.75*noise(i*.09+7))*(.72+.4*noise(i*.37))+high*.07*noise(i*1.3)*open;return [Math.sin(a)*r,SEA+h,-Math.cos(a)*r]}
    for(let i=0;i<n;i++){const p=top(i),q=top(i+1),deep=v=>[v[0]*1.12,SEA-10,v[2]*1.12];k.face('damp',[[p[0]*.93,SEA-2,p[2]*.93],[q[0]*.93,SEA-2,q[2]*.93],q,p].reverse());k.face('damp',[p,q,deep(q),deep(p)].reverse())}
  }
}
export const parts={deck,quay,works,docks,hills}
export const piece=(name,fine)=>build(parts[name],name,fine)
