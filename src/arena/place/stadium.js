// The stands of the Crucible: the armoured wall around the floor, two tiers of seats with lounges between
// them, and a roof that hangs from masts. One bay covers a slot of 7.5 degrees and is repeated. In a bay
// +Z points outwards from the middle of the arena and X runs along the ring.
import {build, D, O} from './kit.js'

export const SLOTS=48,SLOT=360/SLOTS*D,HALF=Math.tan(SLOT/2)
export const GATES=[0,12,36]                                       // north, east, west: each fills three slots
const near=(i,j,n)=>Math.min((i-j+SLOTS)%SLOTS,(j-i+SLOTS)%SLOTS)<=n
export const ring=Array.from({length:SLOTS},(_,i)=>i)
export const WALLS=ring.filter(i=>!GATES.some(g=>near(i,g,1)))     // slots with a wall
export const BAYS=WALLS.filter(i=>!near(i,24,7))                   // slots with stands. The south is open
export const SOUTH=ring.filter(i=>near(i,24,7))
// The two floors of lounges: height of the floor, height of the room, radius of the glass.
export const LOUNGES=[[26.6,3.9,156.4],[31.05,3.55,156.9]]
// Two tiers of rows: radius and height of each tread.
export const LOWER=Array.from({length:17},(_,i)=>[130.6+i*1.26,12+i*.86]),UPPER=Array.from({length:19},(_,i)=>[161+i*1.3,36+i*.88])
export const TIP=[150,62],MAST=[193,84]                            // edge of the roof, and the masts that hold it

const wide=r=>r*HALF                                               // half the width of a slot at a radius
// A block that fills the slot between two radii and two heights.
export function wedge(k,mat,r0,r1,y0,y1,{cut=0,top=mat,skip=''}={}){
  const a=wide(r0)-cut,b=wide(r1)-cut,p=(x,y,z)=>[x,y,z]
  if(!skip.includes('i'))k.face(mat,[p(a,y0,r0),p(-a,y0,r0),p(-a,y1,r0),p(a,y1,r0)])
  if(!skip.includes('o'))k.face(mat,[p(-b,y0,r1),p(b,y0,r1),p(b,y1,r1),p(-b,y1,r1)])
  if(!skip.includes('t'))k.face(top,[p(-a,y1,r0),p(-b,y1,r1),p(b,y1,r1),p(a,y1,r0)])
  if(!skip.includes('b'))k.face(mat,[p(a,y0,r0),p(b,y0,r1),p(-b,y0,r1),p(-a,y0,r0)])
  if(!skip.includes('s')){k.face(mat,[p(-a,y0,r0),p(-b,y0,r1),p(-b,y1,r1),p(-a,y1,r0)]);k.face(mat,[p(b,y0,r1),p(a,y0,r0),p(a,y1,r0),p(b,y1,r1)])}
}

// The wall at the edge of the floor: bolted armour on concrete, with a walkway behind it.
export function wall(k){
  const R=124,w=wide(R),g=k.at([0,0,R],[0,Math.PI,0])              // now +Z looks at the fight
  g.prism('concrete',[[-3,0],[1.5,0],[1.5,.5],[1.15,.9],[.3,1.15],[-.3,8.2],[-3,8.2]],'x',-w,w,{ends:false})
  // Kerb: worn yellow blocks.
  for(let i=0;i<9;i++)if(i%2===0)g.box('yellow',[-w+(i+.5)*2*w/9,.34,1.5],[2*w/9-.12,.5,.1],{bevel:.03,skip:'z-'})
  for(let i=-1;i<=1;i++){
    const x=i*2*w/3,h=w/3-.12,p=g.at([x,4.5,.02],[-.083,0,0])
    p.box('gap',[0,0,.02],[h*2+.1,6.5,.12],{skip:'z-'})
    // Three plates a panel, the lowest one the thickest and the most replaced.
    p.box(i?'steel':'galvan',[0,-2.1,.2],[h*2,2.1,.34],{bevel:.07,skip:'z-'})
    p.box('steel',[-h*.5-.03,.55,.16],[h-.08,2.9,.26],{bevel:.06,skip:'z-'})
    p.box(i===1?'primer':'steel',[h*.5+.03,.55,.16],[h-.08,2.9,.26],{bevel:.06,skip:'z-'})
    p.box('girder',[0,2.62,.15],[h*2,.9,.24],{bevel:.05,skip:'z-'})
    for(const u of [-1,1])for(const y of [-2.9,-1.3])for(const f of [.94,.32])p.at([u*h*f,y,.37]).box('iron',O,[.16,.16,.1],{turn:[0,0,.4],skip:'z-'})
    for(const u of [-1,-.06,.06,1])for(const y of [-.6,.6,1.7])p.box('iron',[u*(h-.18),y,.3],[.12,.12,.08],{skip:'z-'})
    // A small lamp in a cage at the foot of every other panel.
    if(i)g.box('iron',[x,1.5,.52],[.5,.34,.4],{bevel:.05}).box('lamp',[x,1.38,.72],[.28,.1,.05],{skip:'z-'})
    // Buttress between two panels, with the foot of a glass frame on it.
    const b=g.at([x+w/3,0,0])
    b.prism('girder',[[-.2,.9],[1.35,.9],[1.3,1.7],[.42,7.6],[.42,9],[-.2,9]],'x',-.26,.26)
    b.box('iron',[0,1.2,1.32],[.8,.6,.16],{bevel:.04})
  }
  g.box('girder',[0,8.75,.12],[w*2,.5,.9],{bevel:.08,skip:'x- x+'})
}
// Frames for the armoured glass on the wall. They lean over the floor.
const LEAN=.1
export function frames(k){
  const w=wide(124),g=k.at([0,9,124],[0,Math.PI,0]).at([0,0,.1],[LEAN,0,0])
  for(let i=0;i<=2;i++){
    const x=-w+(i+.5)*2*w/3+w/3-.001
    g.prism('girder',[[-.42,0],[.12,0],[.12,6.2],[-.16,6.2]],'x',x-.09,x+.09)
    g.beam('iron',[x,.3,-.4],[x,3.6,-2.9],.09,.09)
  }
  for(const y of [.12,3.1,6.12])g.box('girder',[0,y,0],[w*2,y>6?.2:.12,.16],{skip:'x- x+'})
}
// The panes, as a flat sheet. The glass itself is a material of the scenery.
export function panes(k){
  const w=wide(124),g=k.at([0,9,124],[0,Math.PI,0]).at([0,0,.1],[LEAN,0,0])
  for(let i=0;i<3;i++){const a=-w+i*2*w/3+.1,b=-w+(i+1)*2*w/3-.1;for(const [y0,y1] of [[.2,3.04],[3.18,6.04]])g.face('glass',[[a,y0,0],[b,y0,0],[b,y1,0],[a,y1,0]])}
}

// A tier of seats: steps, a sloping slab below them, and the backs of the seats.
function tier(k,rows,seat,skipFrom=99,skipTo=99){
  const [dr,dy]=[rows[1][0]-rows[0][0],rows[1][1]-rows[0][1]],[r0,y0]=rows[0],[r1,y1]=rows.at(-1),gap=2.1
  const strip=(mat,r,y,q,z,x0=null,x1=null)=>{
    const a=x0??-wide(r),b=x1??wide(r),c=x0===null?-wide(q):x0,d=x1===null?wide(q):x1
    k.face(mat,[[b,y,r],[a,y,r],[c,z,q],[d,z,q]])
  }
  rows.forEach(([r,y],i)=>{
    const cut=i>=skipFrom&&i<=skipTo,parts=cut?[[null,-gap],[gap,null]]:[[null,null]]
    for(const [x0,x1] of parts){
      strip('pale',r,y-dy,r,y,x0,x1);strip('concrete',r,y,r+dr,y,x0,x1)
      // The seats of a row are one folded sheet. The crowd stands in front of it.
      const z=r+dr*.72,s0=x0??-wide(z)+.75,s1=x1===null?wide(z)-.75:x1-.4,s2=x0===null?s0:x0+.4,mat=i%6===5?'seatB':seat
      strip(mat,z-.42,y+.42,z,y+.4,s2,s1);strip(mat,z,y+.4,z+.1,y+.86,s2,s1)
    }
  })
  // Underside and the aisle steps at both ends of the bay.
  k.face('dark',[[-wide(r0),y0-1.6,r0],[wide(r0),y0-1.6,r0],[wide(r1+dr),y1-1.6,r1+dr],[-wide(r1+dr),y1-1.6,r1+dr]])
  for(const s of [-1,1])rows.forEach(([r,y])=>k.box('pale',[s*(wide(r+dr/2)-.36),y+dy*.25-.02,r+dr*.76],[.7,dy*.5,dr*.5],{skip:'y- z+'}))
  for(const s of [-1,1])for(let i=1;i<rows.length;i+=3){const [r,y]=rows[i],x=s*(wide(r)-.74);k.beam('yellow',[x,y+1,r],[x,y+1+dy*1.6,r+dr*1.6],.06).beam('yellow',[x,y,r],[x,y+1,r],.05,.05,{up:[0,0,1]})}
}

// A lit room, 2.6 m deep and open to the front, because nothing here is clear glass: lamps under the ceiling, a bar,
// a screen or a sofa. The guests belong to the crowd.
function lounge(k,a,b,y,h,r,n){
  const back=r+2.6,mid=(a+b)/2,wall=(mat,y0,y1,x0=a,x1=b,z=back)=>k.face(mat,[[x1,y0,z],[x0,y0,z],[x0,y1,z],[x1,y1,z]])
  wall('cosy',y+h*.52,y+h);wall('cosyB',y,y+h*.52)
  k.face('cosyB',[[a,y+h,r],[a,y+h,back],[a,y,back],[a,y,r]]);k.face('cosyB',[[b,y+h,back],[b,y+h,r],[b,y,r],[b,y,back]])
  k.face('cosyB',[[b,y+h,r],[b,y+h,back],[a,y+h,back],[a,y+h,r]]);k.face('dark',[[b,y+.02,back],[b,y+.02,r],[a,y+.02,r],[a,y+.02,back]])
  for(const u of [.28,.72])k.box('warm',[a+(b-a)*u,y+h-.06,r+1.5],[.7,.08,.5],{skip:'y+'})
  if(n%3===0){k.box('girder',[mid,y+.55,r+2],[(b-a)*.8,1.1,.5],{skip:'y-'});wall('warm',y+1.9,y+2,a+.4,b-.4,back-.03)}
  else if(n%3===1)wall('office',y+1.5,y+2.5,mid-.9,mid+.9,back-.03)
  else k.box('red',[mid,y+.45,r+2.1],[(b-a)*.6,.9,.8],{skip:'y-',bevel:.1})
  if(n%2)k.box('pale',[mid,y+h-.35,r+.12],[b-a-.2,.7,.05])
}
export function stand(k){
  const floor=26.6
  // Walkway behind the wall, where crews and cameras stand.
  wedge(k,'concrete',126,130,6.6,7.3,{skip:'os'})
  wedge(k,'concrete',130,130.6,7.3,12.2,{skip:'obs'})
  k.rail('yellow',[[-wide(126.4),7.3,126.4],[wide(126.4),7.3,126.4]],{every:2.2})
  k.rail('galvan',[[-wide(130.4),12.2,130.4],[wide(130.4),12.2,130.4]],{every:2})
  // A door, a hose cabinet and a small lamp in the parapet.
  k.box('girder',[-5.2,8.55,129.96],[1.5,2.4,.12],{skip:'z+'}).box('iron',[-5.2,8.45,129.9],[1.1,2.1,.1],{skip:'z+'}).box('lamp',[-5.2,10,129.86],[.5,.09,.12])
  k.box('red',[4.9,8.4,129.85],[.8,.9,.3],{bevel:.04,skip:'z+'})
  // The lower tier, with a way in from the hall below it.
  tier(k,LOWER,'seat',5,8)
  {
    const [r,y]=LOWER[5],[q,z]=LOWER[9]
    for(const s of [-1,1])k.prism('concrete',[[r-.1,y-.9],[r-.1,y+2.7],[q+.6,z+1.5],[q+.6,z-.9]],'x',s*2.1-.14,s*2.1+.14)
    k.face('concrete',[[2.1,y-.86,r],[-2.1,y-.86,r],[-2.1,y-.86,q+.4],[2.1,y-.86,q+.4]])
    const pane=(mat,x0,x1,y0,y1,at=q+.3)=>k.face(mat,[[x1,y0,at],[x0,y0,at],[x0,y1,at],[x1,y1,at]])
    pane('dark',1.3,1.96,y-.86,z+1.2);pane('dark',-1.96,-1.3,y-.86,z+1.2);pane('dark',-1.3,1.3,y+1.6,z+1.2)
    k.box('concrete',[0,z+1.55,q+.1],[4.5,.5,1.1],{skip:'y-'})
    // A corridor with lamps under its ceiling, 7 m long.
    const end=q+7.3,low=y-.84,top=y+1.6
    pane('cosy',-1.3,1.3,low,top,end);k.box('girder',[0,low+1,end-.05],[1.5,2,.08],{skip:'z+ y-'})
    k.face('cosyB',[[-1.3,top,q+.3],[-1.3,top,end],[-1.3,low,end],[-1.3,low,q+.3]]);k.face('cosyB',[[1.3,top,end],[1.3,top,q+.3],[1.3,low,q+.3],[1.3,low,end]])
    k.face('cosyB',[[1.3,top,q+.3],[1.3,top,end],[-1.3,top,end],[-1.3,top,q+.3]]);k.face('damp',[[1.3,low,end],[1.3,low,q+.3],[-1.3,low,q+.3],[-1.3,low,end]])
    for(const u of [1.4,3.6,5.8])k.box('warm',[0,top-.06,q+u],[1.2,.08,.3],{skip:'y+'})
    k.box('lamp',[0,z+1.24,q-.1],[1.1,.07,.2])
    k.rail('yellow',[[-2.1,z+1.8,q+.5],[2.1,z+1.8,q+.5]],{every:1.4})
  }
  // Lounges: two floors of glass behind a balcony, some of them lit.
  const [rl,yl]=LOWER.at(-1)
  wedge(k,'concrete',rl+1.26,160,floor-1,floor,{skip:'bos'})
  wedge(k,'pale',153.4,160.8,30.5,31.05,{skip:'os'});wedge(k,'pale',154,160.9,34.6,35.2,{skip:'os'})
  // The long band that carries the ribbon of lights.
  wedge(k,'iron',153.5,154.2,34,36.6,{skip:'os'})
  k.rail('galvan',[[-wide(153.6),31.05,153.6],[wide(153.6),31.05,153.6]],{every:2.2})
  k.rail('galvan',[[-wide(rl+1.4),floor,rl+1.4],[wide(rl+1.4),floor,rl+1.4]],{every:2.2})
  for(const [y,h,r] of LOUNGES){
    const w=wide(r)-.4,count=9,dark=(a,b,y0=y)=>k.face('dark',[[b,y0,r+.4],[a,y0,r+.4],[a,y+h,r+.4],[b,y+h,r+.4]])
    // Seen from the side, the pillars do not hide where two bays meet.
    const edge=wide(r+.4);dark(-edge,-w);dark(w,edge)
    for(let i=0;i<count;i++){
      const a=-w+i*2*w/count,b=a+2*w/count,n=[2,3,6].indexOf((i+(y>30?4:0))%count)
      if(n<0){
        dark(a,b)
        k.face('glass',[[b-.06,y+.1,r],[a+.06,y+.1,r],[a+.06,y+h-.5,r],[b-.06,y+h-.5,r]])
      }else{lounge(k,a,b,y,h-.5,r,n+(y>30?3:0));dark(a,b,y+h-.5)}
      k.box('iron',[a,y+h/2,r-.06],[.12,h,.2],{skip:'z+ y+ y-'})
    }
    k.box('iron',[0,y+h-.32,r-.08],[2*w+.4,.4,.24],{skip:'z+'})
  }
  for(const s of [-1,1])k.box('concrete',[s*(wide(154)-.35),30.4,154],[.7,8,1.1],{skip:'y- y+'})
  // The upper tier and the front that carries a board with names.
  wedge(k,'pale',160.2,161,33.4,36.5,{skip:'os'})
  k.rail('galvan',[[-wide(160.6),36.5,160.6],[wide(160.6),36.5,160.6]],{every:2})
  tier(k,UPPER,'seat')
  // Behind the last row: a wall with a gap below the roof, where the sky shows through.
  const [ru,yu]=UPPER.at(-1)
  wedge(k,'concrete',ru+1.3,ru+2.2,yu-4,yu+3,{skip:'os'})
  k.rail('galvan',[[-wide(ru+1.6),yu+3,ru+1.6],[wide(ru+1.6),yu+3,ru+1.6]],{every:3})
  for(let i=-2;i<=2;i++)k.box('girder',[i*4.4,yu+5.8,ru+2],[.24,6,.24],{skip:'y- y+'})
}

// The roof over one bay. Its girder stands on the left edge, so the last bay of a row needs one more.
export function rib(k){
  const g=k.at(O,[0,-SLOT/2,0]),[rt,yt]=TIP,top=r=>yt+1.4+(r-rt)*.085,low=r=>yt-.4-(r-rt)*.06,back=190
  // Column, mast and the two cables that hold the tip.
  g.box('girder',[0,29,back],[1.1,58,1.8],{skip:'y- y+'})
  g.tube('white',[0,56,MAST[0]],[0,MAST[1],MAST[0]-1.5],.55,8,{r2:.32});g.lathe('iron',[0,MAST[1],MAST[0]-1.5],[[.5,-.4],[.5,.3],[.12,.6]],8)
  g.box('beacon',[0,MAST[1]+.8,MAST[0]-1.5],[.3,.3,.3])
  for(const r of [rt+3,rt+19])g.beam('galvan',[0,MAST[1]-.4,MAST[0]-1.6],[0,top(r),r],.13,.13,{skip:'z- z+'})
  g.beam('galvan',[0,MAST[1]-.6,MAST[0]-1.2],[0,30,214],.16,.16,{skip:'z- z+'})
  // The girder.
  const n=9,at=i=>rt+(back-rt)*i/n
  g.beam('girder',[0,top(rt),rt],[0,top(back),back],.42,.5);g.beam('girder',[0,low(rt),rt],[0,low(back),back],.42,.5)
  for(let i=0;i<=n;i++){
    g.beam('girder',[0,low(at(i)),at(i)],[0,top(at(i)),at(i)],.24,.24,{up:[0,0,1],skip:'z- z+'})
    if(i<n)i%2?g.beam('girder',[0,low(at(i)),at(i)],[0,top(at(i+1)),at(i+1)],.2,.2,{up:[1,0,0],skip:'z- z+'}):g.beam('girder',[0,top(at(i)),at(i)],[0,low(at(i+1)),at(i+1)],.2,.2,{up:[1,0,0],skip:'z- z+'})
  }
}
export function roof(k){
  const [rt,yt]=TIP,top=r=>yt+1.7+(r-rt)*.085,strip=(mat,r,q,d=0)=>{
    k.face(mat,[[-wide(r),top(r)+d,r],[-wide(q),top(q)+d,q],[wide(q),top(q)+d,q],[wide(r),top(r)+d,r]])
    k.face(mat,[[wide(r),top(r)+d-.12,r],[wide(q),top(q)+d-.12,q],[-wide(q),top(q)+d-.12,q],[-wide(r),top(r)+d-.12,r]])
  }
  rib(k)
  strip('roof',rt+7,192)
  // Ribbed plastic at the front lets some light through to the seats.
  strip('white',rt-.6,rt+7,-.05)
  for(const r of [rt,rt+7,rt+14,rt+21,rt+28,rt+35])k.box('girder',[0,top(r)-.4,r],[wide(r)*2,.42,.22],{skip:'x- x+'})
  k.box('white',[0,yt+1.2,rt-.7],[wide(rt)*2,1.5,.16],{skip:'x- x+'})
  // A catwalk with lamps and loudspeakers.
  const c=rt+4,y=yt-1.6
  k.box('iron',[0,y,c],[wide(c)*2,.08,1.3],{skip:'x- x+'})
  k.rail('galvan',[[-wide(c-.6),y,c-.6],[wide(c-.6),y,c-.6]],{every:2.4,r:.03});k.rail('galvan',[[-wide(c+.6),y,c+.6],[wide(c+.6),y,c+.6]],{every:2.4,r:.03})
  for(const x of [-6.4,-3.8,3.8,6.4]){
    k.beam('iron',[x,y+.1,c],[x,top(c)-.4,c],.08)
    const l=k.at([x,y-.35,c-.7],[.75,Math.PI,0]);l.box('iron',[0,0,-.2],[.9,.7,.6],{bevel:.06});l.box('flood',[0,0,.12],[.62,.44,.06],{skip:'z-'})
  }
  const s=k.at([0,y-1.5,c-.3],[.5,Math.PI,0]);for(let i=0;i<4;i++)s.at([0,-i*.62,-i*i*.07],[i*.09,0,0]).box('iron',O,[1.5,.56,.8],{bevel:.05})
}
// The end of a stand, cut through: raw concrete, and the shape of the rows in it.
export function cheek(k){
  const steps=rows=>rows.flatMap(([r,y])=>[[r,y-(rows[1][1]-rows[0][1])],[r,y]])
  const a=[[126,0],...steps(LOWER).map(([r,y])=>[r,y+1.1]),[153.4,27.7],[153.4,36.6],...steps(UPPER).map(([r,y])=>[r,y+1.1]),[187,55],[191,55],[191,0]]
  k.prism('concrete',a,'x',-.5,.5)
  for(const r of [140,154,170,184])k.box('damp',[0,r<150?7:r<160?13:20,r],[1.5,r<150?14:r<160?26:40,1.2],{skip:'y-'})
}
export const parts={wall,frames,panes,stand,roof,rib,cheek}
export const piece=(name,fine)=>build(parts[name],name,fine)
