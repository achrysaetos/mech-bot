// The open south: the quay behind the wall, and far away the harbour that the sun sets over. All of it is
// real geometry at real distances, so that the haze between it and the arena is right by itself.
import {build, D, O} from './kit.js'

const lcg=seed=>()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
export const SEA=-4
const BOXES=['blue','primer','red','orange','galvan','girder','white','steel']
const container=(k,p,mat,turn=0,long=12.2)=>{
  const g=k.at(p,[0,turn,0]);g.box(mat,[0,1.3,0],[2.44,2.6,long],{bevel:.05,skip:'y-'})
  for(const z of [-1,1])for(const x of [-1,1])g.box('iron',[x*1.2,1.3,z*(long/2-.05)],[.14,2.6,.16],{skip:'y-'})
  for(let i=0;i<9;i++)for(const x of [-1,1])g.box(mat,[x*1.24,1.3,-long/2+.9+i*(long-1.8)/8],[.07,2.2,.5],{skip:'y- y+ x'+(x>0?'-':'+')})
}
const lampPost=(k,p,h=9,turn=0)=>{
  const g=k.at(p,[0,turn,0]);g.tube('galvan',O,[0,h,0],.09,6,{r2:.06});g.beam('galvan',[0,h,0],[0,h+.3,1.6],.07);g.box('iron',[0,h+.28,1.8],[.34,.14,.7]);g.box('lamp',[0,h+.19,1.85],[.24,.05,.5],{skip:'y+'})
}

// The quay in the arena's own coordinates: a deck from the wall to the edge of the water.
export function quay(k){
  const rand=lcg(5),y=4.2,edge=-196,[a0,a1]=[128*D,232*D],n=14
  for(let i=0;i<n;i++){
    const a=a0+(a1-a0)*i/n,b=a0+(a1-a0)*(i+1)/n,p=(t,r)=>[Math.sin(t)*r,y,Math.cos(t)*r],flat=t=>[Math.sin(t)/-Math.cos(t)*-edge,y,edge]
    k.face('asphalt',[p(a,126),flat(a),flat(b),p(b,126)])
  }
  k.box('concrete',[0,(y+SEA-3)/2+.2,edge-1.2],[520,y-SEA+3.4,2.4],{bevel:.2,skip:'y-'})
  for(let i=-9;i<=9;i++){k.lathe('iron',[i*15,y+.4,edge-1],[[.34,0],[.26,.5],[.5,.62],[.5,.82],[.1,.9]],10);k.box('rubber',[i*15+7,y-2.6,edge-2.7],[1.6,4.4,.8],{bevel:.15})}
  k.rail('yellow',[[-150,y,edge+1.4],[-24,y,edge+1.4]],{every:2.5});k.rail('yellow',[[24,y,edge+1.4],[150,y,edge+1.4]],{every:2.5})
  // Rails of the quay cranes, stacks of containers, lamp posts, two trucks and a hut.
  for(const z of [-160,-176])k.box('galvan',[0,y+.05,z],[420,.12,.14])
  for(const [x,z,t,rows] of [[-62,-158,.2,3],[-78,-150,.5,2],[66,-160,-.1,3],[84,-152,-.45,3],[104,-140,-.6,2],[-104,-146,.7,3],[42,-178,1.4,1]])
    for(let i=0;i<rows;i++)for(let j=0;j<(i+rand()*2|0)+1;j++)container(k,[x+i*2.7*Math.cos(t),y+j*2.62,z-i*2.7*Math.sin(t)],BOXES[rand()*BOXES.length|0],t+(rand()-.5)*.03)
  for(let i=-4;i<=4;i++)if(i)lampPost(k,[i*24,y,-152-(4-Math.abs(i))*5],10,i<0?1:-1)
  for(const [x,z,t] of [[-34,-150,.9],[31,-164,-2.1]]){
    const g=k.at([x,y,z],[0,t,0]);g.box('white',[0,1.7,4.6],[2.4,2.4,2.2],{bevel:.15});g.box('glass',[0,2.1,5.72],[2.1,.9,.06]);container(g,[0,1.1,-2.2],'orange',0,9.4)
    for(const u of [-1,1])for(const v of [4.6,-1,-4.8,-6])g.at([u*1.05,.52,v],[0,0,Math.PI/2]).lathe('rubber',[0,-.2,0],[[.1,0],[.52,0],[.52,.4],[.1,.4]],10)
    for(const u of [-1,1])g.box('lamp',[u*.85,1.05,5.74],[.3,.18,.05])
  }
}
// ---- the far side: x to the east, z to the north, all of it south of the quay ----
const quayCrane=(k,x,z,turn,s=1)=>{
  const g=k.at([x,SEA+4,z],[0,turn,0],s),m='girder'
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
  g.box('white',[0,30,-L*.62],[26,30,13]);g.box('white',[0,47,-L*.62],[32,4,9]);g.box('primer',[0,40,-L*.74],[9,18,9]);for(let i=0;i<5;i++)g.box('warm',[0,20+i*5,-L*.62+6.6],[20,.8,.2])
  for(let i=0;i<13;i++)for(let j=-2;j<=2;j++){const n=1+(rand()*5|0);for(let q=0;q<n;q++)g.box(BOXES[rand()*7|0],[j*5.6,17.6+q*5.2,-L*.44+i*14],[5.2,4.9,12.6],{skip:'y-'})}
  g.beam('white',[0,15,L*.8],[0,34,L*.8],.8);g.box('lamp',[0,34.6,L*.8],[1.2,1.2,1.2]);g.box('beacon',[0,58,-L*.62],[1,1,1]);g.beam('white',[0,49,-L*.62],[0,58,-L*.62],.8)
}
export function docks(k){
  const rand=lcg(31)
  // West: a container port. East: tanks, stacks and sheds. Between them the way out to the sea, where the sun is.
  k.box('concrete',[-760,SEA+1,-700],[900,6,420],{skip:'y-'});k.box('concrete',[820,SEA+1,-640],[980,6,400],{skip:'y-'})
  for(const [x,z,t,s] of [[-420,-520,0,1.1],[-500,-520,0,1.1],[-640,-520,0,1.1],[-720,-520,0,1.1],[-930,-540,0,1.1],[-340,-760,Math.PI/2,1.15],[-340,-860,Math.PI/2,1.15]])quayCrane(k,x,z,t,s)
  for(let i=0;i<120;i++){const x=-1160+rand()*760,z=-880+rand()*290,h=(1+(rand()*4|0))*2.7;k.box(BOXES[rand()*BOXES.length|0],[x,SEA+4+h/2,z],[12.4,h,14+rand()*30],{skip:'y-'})}
  ship(k,-620,-455,Math.PI/2+.02,1,rand);ship(k,150,-1250,-1.9,1.15,rand)
  for(let i=0;i<16;i++){const x=430+(i%6)*66+rand()*16,z=-540-(i/6|0)*78,r=20+rand()*9,h=16+rand()*12;k.lathe(i%4?'white':'pale',[x,SEA+4,z],[[r,0],[r,h],[r*.5,h+r*.22],[.1,h+r*.28]],20);if(i%3===0)k.box('beacon',[x,SEA+6+h+r*.28,z],[.9,.9,.9])}
  for(const [x,z,h,r] of [[880,-560,150,7],[930,-590,120,6],[1010,-540,175,8],[1080,-620,95,9]]){k.lathe('pale',[x,SEA+4,z],[[r,0],[r*.62,h]],14);for(const f of [.7,.98])for(const t of [0,2,4])k.box('beacon',[x+Math.sin(t)*r*.8,SEA+4+h*f,z+Math.cos(t)*r*.8],[1.3,1.3,1.3]);k.lathe('red',[x,SEA+4+h*.86,z],[[r*.7,0],[r*.69,h*.05]],14)}
  for(let i=0;i<26;i++){const x=880+rand()*380,z=-780+rand()*240,h=14+rand()*40;k.box(['girder','galvan','dark','concrete'][i%4],[x,SEA+4+h/2,z],[18+rand()*34,h,18+rand()*30],{skip:'y-'});for(let j=0;j<3;j++)k.box('lamp',[x+(rand()-.5)*20,SEA+6+h*rand(),z+18],[.8,.5,.4])}
  // The breakwater with its light, and a tug on the way in.
  for(let i=0;i<60;i++){const t=i/60,x=-260+t*170,z=-1700+t*30;k.box('damp',[x,SEA+1+rand(),z],[8+rand()*5,5+rand()*3,9+rand()*5],{turn:[rand()*.5,rand()*3,rand()*.5]})}
  k.lathe('white',[-92,SEA+4,-1668],[[4,0],[2.8,20],[3.6,20.4],[3.6,21.4]],14);k.lathe('red',[-92,SEA+25.4,-1668],[[2.2,0],[2.2,3.4],[.2,5.4]],12);k.box('lamp',[-92,SEA+27,-1665.6],[2,2,.4])
  const t=k.at([-40,SEA,-560],[0,2.4,0],1.4);t.prism('girder',[[-4,-11],[4,-11],[4,7],[0,13],[-4,7]],'y',0,3.4);t.box('white',[0,5.4,-1],[5,4,7]);t.box('white',[0,8.6,.5],[4,2.6,4]);t.box('warm',[0,8.9,2.6],[3.4,.9,.1]);t.tube('red',[0,9,-3],[0,13,-3],.8,8);t.box('beacon',[0,14,0],[.4,.4,.4])
  // The town behind the port.
  for(let i=0;i<150;i++){const a=(-62+rand()*124)*D,r=2100+rand()*700,x=Math.sin(a)*r,z=-Math.cos(a)*r;if(Math.abs(x)<330)continue;const h=24+rand()**3*150,w=18+rand()*30;k.box(['dark','girder','concrete'][i%3],[x,SEA+h/2,z],[w,h,w],{skip:'y-'});for(let j=0;j<3;j++)k.box('warm',[x+(rand()-.5)*w*.8,SEA+h*(.2+.7*rand()),z+w/2+.4],[w*.16,1.8,.5],{skip:'z-'});if(h>110)k.box('beacon',[x,SEA+h+1.5,z],[2,3,2])}
}
// Ridges of hills on both sides of the way out, one behind the other.
export function hills(k){
  for(const [r,high,seed,gap] of [[3000,190,3,.12],[3900,420,11,.05]]){
    const rand=lcg(seed),knots=Array.from({length:64},()=>rand()),noise=x=>{const i=Math.floor(x),f=x-i,s=f*f*(3-2*f);return knots[i&63]*(1-s)+knots[i+1&63]*s},n=150
    const top=i=>{const a=-1.45+2.9*i/n,open=Math.min(1,Math.max(0,(Math.abs(a)-gap)/.35)),h=high*open*(.25+.75*noise(i*.09+7))*(.72+.4*noise(i*.37))+high*.07*noise(i*1.3)*open;return [Math.sin(a)*r,SEA+h,-Math.cos(a)*r]}
    for(let i=0;i<n;i++){const p=top(i),q=top(i+1),deep=v=>[v[0]*1.12,SEA-10,v[2]*1.12];k.face('damp',[[p[0]*.93,SEA-2,p[2]*.93],[q[0]*.93,SEA-2,q[2]*.93],q,p].reverse());k.face('damp',[p,q,deep(q),deep(p)].reverse())}
  }
}
export const parts={quay,docks,hills}
export const piece=name=>build(parts[name],name)
