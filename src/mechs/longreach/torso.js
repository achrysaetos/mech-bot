import {O} from '../../mech/forge.js'
import {Shell, slab, edges} from '../../mech/plating.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'

// Cross-section [z,y] of a plate that runs along x: height h, thickness t, leaning back by a, with its upper edge cut.
const lath=(z,y,h,t,a=0)=>[[-.5*t,-.5*h],[.3*t,-.5*h],[.5*t,-.3*h],[.5*t,.15*h],[0,.5*h],[-.5*t,.5*h]].map(([u,v])=>[z+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a)])

// The breast is lofted outwards from the keel, so its creases sweep up and back like a bow wave.
// Sections are [x, [[z,y],...]] and run back, crest, brow, chin, lip, back.
const BREAST=new Shell('x',[
  [.1,[[.45,10.04],[.96,10.12],[1.5,9.78],[1.327,8.72],[1.25,8.58],[.7,8.62]]],
  [.8,[[.3,10.11],[.74,10.16],[1.2,9.88],[1.063,9.04],[.985,8.92],[.45,8.96]]],
  [1.35,[[.1,10.06],[.46,10.1],[.82,9.9],[.726,9.32],[.65,9.22],[.25,9.26]]],
  [1.76,[[.12,9.9],[.28,9.91],[.48,9.82],[.434,9.54],[.38,9.46],[.14,9.48]]]])
// A brow plate laps over its upper edge.
const BROW=new Shell('x',[
  [.1,[[.5,10.0],[.52,10.12],[.97,10.18],[1.56,9.82],[1.545,9.65],[1.42,9.62]]],
  [.8,[[.36,10.04],[.38,10.18],[.76,10.22],[1.27,9.91],[1.235,9.68],[1.12,9.65]]],
  [1.35,[[.16,10.0],[.18,10.12],[.48,10.16],[.885,9.915],[.86,9.72],[.76,9.7]]],
  [1.72,[[.14,9.84],[.16,9.93],[.3,9.96],[.545,9.82],[.535,9.73],[.44,9.72]]]])
// The dark second tier under it.
const UNDER=new Shell('x',[
  [.1,[[.6,9.0],[1.18,9.0],[1.13,8.42],[.97,8.16],[.6,8.22]]],
  [.78,[[.4,9.24],[.9,9.24],[.86,8.76],[.73,8.52],[.4,8.58]]],
  [1.28,[[.15,9.4],[.6,9.4],[.57,9.08],[.46,8.88],[.15,8.92]]],
  [1.52,[[.1,9.46],[.42,9.46],[.4,9.26],[.32,9.12],[.1,9.15]]]])

function breast(a,s){
  UNDER.piece(a,A,.116,1.52,{bevel:.022})
  BREAST.piece(a,L,.1,1.27,{bevel:.026}).piece(a,L,1.305,1.76,{bevel:.022})
  BROW.piece(a,L,.088,1.72,{bevel:.022})
  // A dark strake runs along the face, parallel to the edge of the V, and ends in gills.
  const e=edges(BREAST),strip=(x,lo,hi)=>{
    const [,,chin,brow]=BREAST.cut(x),on=(k,out)=>[chin[0]+(brow[0]-chin[0])*k+out,chin[1]+(brow[1]-chin[1])*k]
    return [x,[on(lo,-.03),on(lo,.022),on(hi,.022),on(hi,-.03)]]
  }
  new Shell('x',[strip(.24,.13,.18),strip(.4,.1,.24),strip(.8,.1,.29),strip(1.1,.1,.32),strip(1.21,.2,.32)]).piece(a,A,.24,1.2,{bevel:.008})
  for(let i=0;i<4;i++)BREAST.on(a,e.out,.8+i*.08,.197+i*.004,.022).at(O,[0,0,-.3]).pad('gap',O,.028,.1,.016,.01,.003)
  BREAST.on(a,e.out,.42,.17,.022).bolt(0,0,0,.016)
  const m=BREAST.on(a,e.out,1.0,.52,.004);if(s>0)m.code(0,0,0,.21,'ivory','44');else m.slash(-.08,0,0,.045,.18,'ivory',3)
  BREAST.on(a,e.out,1.5,.42).hub(O,.085,M,5)
  const b=edges(BROW),h=BROW.on(a,b.upout,.5,.42).at(O,[0,0,.12])
  h.panel(L,[[-.24,-.14],[-.28,.12],[.2,.12],[.28,.02],[.24,-.14]],-.04,.016,.014,.018,.006);h.warning([.02,-.01,.016],.8,'graphite')
  BROW.rivets(a,b.upout,.2,[.22],.02).rivets(a,b.upout,1.24,[.5],.022)
  const q=edges(UNDER);UNDER.rivets(a,q.out,.3,[.13],.02).rivets(a,q.out,1.04,[.2],.02)
}

// Ribs between the breast and the waist. Each is shorter and sits further in than the one above.
function ribs(a){
  for(const [i,m] of [[0,G],[1,F],[2,G]]){
    const y=8.2-.13*i,z=1.0-.09*i,w=1.22-.14*i,R=(x,zz,yy)=>[x,[[zz-.3,yy+.07],[zz-.02,yy+.06],[zz+.03,yy-.01],[zz-.05,yy-.07],[zz-.3,yy-.05]]]
    new Shell('x',[R(.04,z,y),R(.55*w,z-.16,y+.2*w),R(w,z-.5,y+.48*w)]).piece(a,m,.04,w,{bevel:.012})
  }
}

// Flank: intake pod under the arm.
function flank(a){
  const P=(x,z0,z1)=>[[.6,z1],[x-.3,z1],[x,z1-.3],[x,z0+.14],[x-.14,z0],[.6,z0]]
  const b=new Shell('y',[[8.16,P(.96,-.4,.36)],[8.62,P(1.34,-.5,.5)],[9.12,P(1.6,-.52,.5)],[9.34,P(1.5,-.48,.4)]])
  b.piece(a,G,8.16,8.6,{bevel:.022}).piece(a,A,8.63,9.34,{bevel:.024})
  const e=edges(b);b.on(a,e.out,8.88,.5).grille(O,.5,.36,5,M,.06);b.on(a,e.upout,8.88,.5).grille(O,.26,.36,5,M,.05)
  b.rivets(a,e.out,8.4,[.2,.8],.02)
}

// Shoulder: bearing rings round the joint and a yoke clamped over them.
function shoulder(a){
  const y=9.65,z=-.05
  for(const [m,x,r,l] of [[F,1.42,.56,.7],[D,1.4,.64,.12],['bronze',1.52,.61,.06],[M,1.64,.65,.12],['nickel',1.74,.6,.05]])a.disk(m,[x,y,z],'x',r,l,Math.min(.024,l*.2),36)
  const Y=(z0,z1,y0,y1)=>[[z0,y0],[z0,y0+.14],[z0+.24,y1],[z1-.28,y1],[z1,y0+.12],[z1,y0]]
  const c=new Shell('x',[[.86,Y(-.42,.42,9.94,10.2)],[1.2,Y(-.5,.52,9.96,10.36)],[1.52,Y(-.56,.58,9.96,10.4)],[1.78,Y(-.46,.48,9.98,10.33)]])
  c.piece(a,L,.86,1.42,{bevel:.024}).piece(a,A,1.455,1.78,{bevel:.02})
  const e=edges(c);c.on(a,e.up,1.24,.5).grille(O,.2,.3,4,M,.045);c.rivets(a,e.up,1.62,[.12,.88],.022)
}

// Gorget: a collar that starts as a V at the keel, climbs round the neck and stands tall at the sides.
function gorget(a){
  const C=(x,w,y0,y1,k)=>[[x,y0],[x+k,y1-.05],[x+k+.035,y1],[x+k+.08,y1-.02],[x+w*.9+k*.55,y0+(y1-y0)*.55],[x+w,y0-w*k/(y1-y0)]]
  const c=new Shell('z',[[-.52,C(.82,.18,9.98,10.42,.14)],[-.22,C(.82,.26,9.96,10.82,.24)],[.06,C(.82,.28,9.96,10.86,.24)],
    [.46,C(.8,.26,9.98,10.56,.12)],[.8,C(.46,.24,10.04,10.33,.03)],[1.04,C(.15,.2,10.0,10.21,.01)]])
  c.piece(a,L,-.52,.3,{bevel:.014}).piece(a,L,.33,1.04,{bevel:.012})
  new Shell('z',[[-.46,C(.72,.15,9.95,10.5,.14)],[-.2,C(.72,.15,9.95,10.89,.26)],[.06,C(.72,.15,9.95,10.93,.26)],[.42,C(.72,.14,9.95,10.6,.12)]]).piece(a,D,-.46,.42,{bevel:.01})
  const e=edges(c);c.on(a,e.out,-.06,.62).grille(O,.3,.16,3,M,.035)
}

export function chest(f){
  f.hull(D,'y',[[8.05,0,-.02,1.46,1.44,.44],[8.5,0,-.08,2.0,1.7,.5],[9.2,0,-.08,2.7,1.66,.55],[9.86,0,-.12,2.7,1.5,.5],[10.03,0,-.05,2.2,1.4,.45]],.03)
  f.hoop('bronze',[0,10.05,.3],'y',.56,.46,.1,.012,36)
  for(const s of [-1,1]){const a=f.flip(s);breast(a,s);ribs(a);flank(a);shoulder(a);gorget(a)}
  // Keel: a slim stem along the prow, with the one light of the chest let into it.
  const K=(w,b,n)=>[[-w,-b],[w,-b],[w,n-.05],[w*.5,n],[-w*.5,n],[-w,n-.05]]
  f.hull(D,'y',[[8.1,0,.84,.2,.4,.02],[8.86,0,1.1,.2,.4,.02],[9.78,0,1.26,.2,.4,.02],[10.12,0,.84,.2,.4,.02]],.01)
  const k=new Shell('y',[[7.98,.98,.024,.12,.06],[8.4,1.15,.038,.2,.07],[8.86,1.335,.045,.2,.07],[9.8,1.525,.045,.2,.07],[10.17,.98,.028,.14,.05]].map(([y,z,...o])=>[y,K(...o).map(([u,v])=>[u,v+z])]))
  k.piece(f,W,7.98,8.8,{bevel:.009}).piece(f,W,8.822,9.86,{bevel:.009}).piece(f,W,9.882,10.17,{bevel:.009})
  f.at([0,9.32,1.498],[.2,0,0]).pad('glow',O,.02,.62,.03,.007,.003)
}

export function waist(f){
  // Pelvis: a lean dark body, ending in a point.
  f.hull(G,'y',[[5.94,0,-.1,.34,.5,.1],[6.25,0,-.15,.72,1.1,.25],[6.75,0,-.16,1.0,1.5,.36],[7.12,0,-.16,1.24,1.56,.4],[7.24,0,-.16,1.1,1.4,.36]],.026)
  f.hull(D,'y',[[6.1,0,.5,.16,.5,.05],[6.4,0,.6,.26,.56,.08],[7.02,0,.58,.44,.5,.1]],.02)
  // Belt: a pointed shield with a centre fold on a dark backing plate.
  const B=(w,z,t)=>[[-w,z-t],[w,z-t],[w,z-t*.45],[.04,z],[-.04,z],[-w,z-t*.45]]
  f.hull(A,'y',[[6.02,0,0,0,0,B(.07,.87,.09)],[6.34,0,0,0,0,B(.23,.93,.13)],[6.66,0,0,0,0,B(.4,.95,.14)],[6.98,0,0,0,0,B(.46,.92,.16)],[7.16,0,0,0,0,B(.36,.8,.13)]],.014)
  f.hull(L,'y',[[6.12,0,0,0,0,B(.05,.95,.08)],[6.4,0,0,0,0,B(.17,1.0,.12)],[6.68,0,0,0,0,B(.3,1.02,.14)],[6.94,0,0,0,0,B(.35,.99,.15)],[7.08,0,0,0,0,B(.28,.9,.12)]],.012)
  f.hull(F,'y',[[7.18,0,.5,.13,.34,.03],[7.88,0,.68,.13,.34,.03]],.012)
  for(const [y,z,h] of [[7.77,.88,.2],[7.54,.8,.17],[7.33,.72,.14]]){const b=f.at([0,y,z],[-.28,0,0]);b.pad(F,O,.17,h,.12,.04,.012);b.bolt(0,0,.06,.026)}
  f.slash(-.045,6.98,1.0,.03,.06,'amber',3)
  // Tail plate.
  const t=f.at([0,0,-.2],[0,Math.PI,0])
  t.hull(A,'y',[[6.24,0,0,0,0,B(.1,.78,.12)],[6.6,0,0,0,0,B(.3,.9,.2)],[6.98,0,0,0,0,B(.44,.95,.24)],[7.2,0,0,0,0,B(.34,.84,.22)]],.016)
  t.at([0,6.8,.93],[.06,0,0]).grille(O,.34,.26,4,M,.05)
  for(const s of [-1,1]){
    const a=f.flip(s)
    // Belly lames: shingles that shorten towards the pelvis, buttoned to a spine.
    for(const [y,z,w,h] of [[7.86,.86,.7,.26],[7.62,.78,.6,.23],[7.41,.7,.5,.2]])
      new Shell('x',[[.07,lath(z,y-.07,h,.1,.3)],[w*.62,lath(z-.12,y,h*.94,.1,.32)],[w,lath(z-.34,y+.1,h*.7,.09,.4)]]).piece(a,A,.07,w,{bevel:.011})
    // Hip arms: a dark link from the belt up across the drum, under a blue cap. Behind, it ends on the drum.
    for(const [g,end] of [[a,1.66],[a.at([0,0,-.36],O,[1,1,-1]),1.27]]){
      new Shell('x',[[.4,lath(.74,7.05,.17,.1,.1)],[.8,lath(.66,7.2,.24,.1,.45)],[1.24,lath(.5,7.36,.28,.1,.7)],[1.66,lath(.22,7.42,.2,.08,.9)]]).piece(g,G,.4,end,{bevel:.012})
      new Shell('x',[[.78,lath(.72,7.22,.07,.06,.44)],[1.0,lath(.665,7.33,.27,.06,.56)],[1.3,lath(.54,7.42,.27,.06,.72)],[1.52,lath(.39,7.46,.14,.06,.84)]]).piece(g,L,.78,end-.14,{bevel:.011})
      if(g===a&&!f.lite)g.at([.5,7.07,.785],[-.1,.2,0]).hub(O,.075,M,5)
    }
    // Retaining ring on the outer end of the drum.
    const d=a.face([1.11,6.9,-.18],'x');d.hoop(M,O,'z',.62,.48,.08,.014,36)
    for(let i=0;i<12;i++)d.bolt(.555*Math.cos(i*Math.PI/6),.555*Math.sin(i*Math.PI/6),.04,.026)
    // Hip plate, hung on the arm and lying along the thigh.
    const h=a.at([1.7,7.5,-.08],[0,Math.PI/2,0]).at(O,[-.08,0,-.4])
    slab(h,L,[[-.24,-.1],[-.13,.07],[.13,.07],[.25,-.08],[.24,-.8],[.06,-1.36],[-.06,-1.36],[-.22,-.8]],{t:.1,c:.05})
    if(s>0)slugs(h.at([0,-.62,0]))
    else{h.panel(A,[[-.12,-.7],[-.14,-.3],[-.08,-.22],[.1,-.22],[.14,-.3],[.1,-.86],[-.02,-.98]],-.04,.022,.015,.02,.007);h.slash(-.05,-.5,.022,.035,.14,'ivory',3)}
    h.hub([0,-.04,0],.1,M,5)
    // Rams and lines beside the waist.
    a.ram([.72,7.2,.26],[.78,8.22,.2],.06);a.hose('rubber',[[.6,7.3,-.1],[.86,7.5,-.12],[.92,7.8,-.1],[.7,8.14,-.08]],.05)
    a.hose('bronze',[[.5,7.3,-.4],[.76,7.5,-.44],[.82,7.8,-.42],[.62,8.14,-.36]],.036)
  }
}

// Three spare rail slugs in a clip. They stand along Y on the face of the plate.
function slugs(f){
  for(const y of [-.17,.17])f.pad(G,[0,y,.05],.42,.07,.12,.02,.008)
  for(let i=-1;i<2;i++){
    const b=f.at([i*.125,0,.12]);b.turn('bronze',O,'y',[[.03,-.26],[.05,-.24],[.05,.1],[.04,.14]],20);b.turn('nickel',O,'y',[[.034,.14],[.034,.18],[.02,.27],[.006,.3]],16)
  }
}
