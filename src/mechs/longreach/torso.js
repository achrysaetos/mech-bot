import {Matrix4, Vector3} from 'three'
import {O, PI, mix} from '../../mech/forge.js'
import {Shell, slab, edges} from '../../mech/plating.js'
import {recalcNormals, smoothShade} from '../../../geometry-quality-kit/procedural-mesh.js'
import {shift} from './vector.js'
import {eye, grab, lamp, rungs, seam} from '../thunderhead/kit.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite',B='bronze',N='nickel'

// Cross-section [z,y] of a plate that runs along x: height h, thickness t, leaning back by a, with its upper edge cut to a ridge.
const lath=(z,y,h,t,a=0)=>[[-.5*t,-.5*h],[.3*t,-.5*h],[.5*t,-.3*h],[.5*t,.18*h],[-.15*t,.5*h],[-.5*t,.5*h-.35*t]].map(([u,v])=>[z+u*Math.cos(a)-v*Math.sin(a),y+u*Math.sin(a)+v*Math.cos(a)])

// A plate that lies on face e of a shell. Each row is a cut across it, from the lower edge to the upper one, as two points
// [along the shell, up the face], so its ends may slant. It stands off the face by `out`, is t thick and has a chamfer of c.
// Its sides lean in towards the back, or they would show as hairlines of light when seen edge-on.
function lay(f,mat,S,e,rows,{out=.02,t=.06,c=.016}={}){
  const flat=f.with({matrix:new Matrix4()}),n=rows.length,m=2*n
  const put=([x,u],d)=>new Vector3().setFromMatrixPosition(S.on(flat,e,x,u,d).matrix).toArray()
  const near=(p,q,d)=>mix(p,q,Math.min(.34,d/Math.hypot(...shift(put(p,0),put(q,0),-1))))
  const small=d=>{const g=rows.map(([a,b])=>[near(a,b,d),near(b,a,d)]);return g.map((r,i)=>i%(n-1)?r:r.map((p,k)=>near(p,g[i?i-1:1][k],d)))}
  const ring=(g,d)=>[...g.map(r=>put(r[0],d)),...g.map(r=>put(r[1],d)).reverse()]
  const rings=f.lite?[ring(small(t*.65),out-t),ring(rows,out)]:[ring(small(t*.65),out-t),ring(rows,out-c),ring(small(c),out)],faces=[],last=(rings.length-1)*m
  for(let r=0;r<last;r+=m)for(let k=0;k<m;k++){const j=(k+1)%m;faces.push([r+k,r+j,r+j+m,r+k+m])}
  for(let i=0;i<n-1;i++){const q=[i,i+1,m-2-i,m-1-i];faces.push(q.map(k=>k+last),q.toReversed())}
  f.add(mat,smoothShade(recalcNormals({verts:rings.flat(),faces}),9),'plate')
}
// A row of slats across a bay, each leaning by s from its foot to its head.
const slats=(f,mat,S,e,[x0,x1],[u0,u1],n,s,o)=>{for(let i=0,p=(x1-x0)/n,w=p*.56;i<n;i++){const x=x0+i*p;lay(f,mat,S,e,[[[x,u0],[x+s,u1]],[[x+w,u0],[x+w+s,u1]]],o)}}
// A plate bent round the x axis at height y and depth z. Rows are [x, radius, first angle, last angle], with 0 forward and PI/2 up.
function wrap(f,mat,[y,z],rows,t,n=5){
  const arc=(r,a,b)=>Array.from({length:n},(_,i)=>{const k=a+(b-a)*i/(n-1);return [z+r*Math.cos(k),y+r*Math.sin(k)]})
  f.hull(mat,'x',rows.map(([x,r,a,b])=>[x,0,0,0,0,[...arc(r,a,b),...arc(rows[0][1]-t,a,b).reverse()]]),0)
}
// Joint cover: stepped discs and a hexagonal pin, facing +z.
function boss(f,p,r,mat=M){
  const g=f.at(p,O,[r,r,r]),n=r<.12?16:24
  for(const [m,q,z,l] of [[D,1,-.1,.4],[mat,.92,.1,.16],['gap',.72,.17,.04],[B,.62,.18,.1],[F,.44,.22,.12]])if(!f.lite||m===mat||m===B)g.disk(m,[0,0,z],'z',q,l,.04,n)
  if(!f.lite)g.disk(N,[0,0,.31],'z',.24,.1,.03,6)
}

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
// The dark second tier under it. Its hidden top slopes, because a level one shone through as a dotted line when seen edge-on.
const UNDER=new Shell('x',[
  [.1,[[.6,9.2],[.8,9.3],[1.18,9.0],[1.13,8.42],[.97,8.16],[.6,8.22]]],
  [.78,[[.4,9.44],[.58,9.5],[.9,9.24],[.86,8.76],[.73,8.52],[.4,8.58]]],
  [1.28,[[.15,9.54],[.32,9.6],[.6,9.4],[.57,9.08],[.46,8.88],[.15,8.92]]],
  [1.52,[[.1,9.55],[.22,9.6],[.42,9.46],[.4,9.26],[.32,9.12],[.1,9.15]]]])

function breast(a,s){
  const e=edges(BREAST).out,q=edges(UNDER),b=edges(BROW)
  // Second tier: a dark body with a slim blue blade along it and gills below.
  UNDER.piece(a,A,.116,1.52,{bevel:.022});slats(a,G,UNDER,q.downout,[.5,1.1],[.2,.78],a.lite?3:6,.07,{out:.016,t:.03,c:.008})
  lay(a,L,UNDER,q.out,[[[.14,.02],[.14,.37]],[[.78,.04],[.78,.36]],[[1.14,.12],[1.26,.33]]],{out:.028,t:.06,c:.018});UNDER.rivets(a,q.downout,.3,[.5],.018)
  // The breast is a dark body under two layers of plate. The upper one stands proud of the lower.
  BREAST.piece(a,A,.1,1.285,{bevel:.016,grow:-.055}).piece(a,L,1.305,1.76,{bevel:.022})
  const high={out:.026,t:.09,c:.02},low={out:-.02,t:.05,c:.014}
  lay(a,L,BREAST,e,[[[.112,.47],[.112,1]],[[.69,.5],[.78,1]]],high)
  lay(a,L,BREAST,e,[[[.71,.16],[.8,1]],[[.88,.155],[.88,1]],[[1.275,.17],[1.275,1]]],high)
  lay(a,L,BREAST,e,[[[.112,.13],[.112,.5]],[[.3,.135],[.35,.51]]],low)
  // Intake: louvres in the bay between the plates.
  slats(a,M,BREAST,e,[.335,.7],[.09,.475],a.lite?3:5,.065,{out:-.016,t:.045,c:.012})
  // A machined rail bolted along the edge of the V.
  lay(a,G,BREAST,e,[[[.112,-.03],[.112,.1]],[[.8,-.03],[.8,.115]],[[1.275,-.02],[1.275,.13]]],{out:.034,t:.1,c:.018})
  for(let i=0;i<7;i++)BREAST.on(a,e,.2+i*.165,.04,.034).bolt(0,0,0,.016)
  // Hatch with a latch, and the marks.
  const h=BREAST.on(a,e,.37,.64,.026);h.panel(L,[[-.16,-.09],[-.16,.06],[-.13,.09],[.16,.09],[.16,-.06],[.13,-.09]],-.03,.014,.012,.01,.005)
  if(!a.lite){h.pad(G,[.11,0,.018],.034,.1,.024,.01,.005);for(const y of [-.054,.054])h.bolt(-.125,y,.014,.011);h.ticks([-.03,.03,.014],.09,G)}
  const m=BREAST.on(a,e,1.03,.52,.028);if(s>0)m.code(0,0,0,.2,'ivory','44');else m.slash(-.08,0,0,.045,.18,'ivory',3)
  BREAST.rivets(a,e,.17,[.54],.016).rivets(a,e,1.22,[.24],.016);BREAST.on(a,e,.88,.24,.028).warning(O,.7);boss(BREAST.on(a,e,1.5,.42),O,.085)
  // Brow in two plates, with a raised cover near the keel and slots further out.
  BROW.piece(a,L,.088,.93,{bevel:.022}).piece(a,L,.955,1.72,{bevel:.022})
  lay(a,A,BROW,b.upout,[[[.15,.1],[.15,.63]],[[.4,.1],[.4,.72]],[[.76,.12],[.65,.84]]],{out:.012,t:.03,c:.006})
  lay(a,L,BROW,b.upout,[[[.17,.14],[.17,.59]],[[.4,.14],[.4,.68]],[[.715,.16],[.63,.8]]],{out:.042,t:.05,c:.016})
  lay(a,A,BROW,b.upout,[[[1.02,.14],[1.07,.84]],[[1.35,.14],[1.35,.84]],[[1.53,.16],[1.49,.84]]],{out:.014,t:.03,c:.006})
  slats(a,G,BROW,b.upout,[1.09,1.45],[.28,.7],a.lite?2:4,.02,{out:.028,t:.03,c:.008})
  BROW.on(a,b.upout,.5,.44,.044).warning(O,.8,G);BROW.rivets(a,b.upout,.86,[.2,.8],.018).rivets(a,b.upout,1.6,[.5],.02)
  if(!a.lite)grab(BROW.on(a,b.upout,1.63,.5),[0,-.15,.09],[0,.15,.09]);seam(BREAST.on(a,e,1.08,.8,.027),[-.17,0],[.1,0],[.1,-.12])
  for(const x of [.2,.86,1.02])BROW.rivets(a,b.out,x,[.5],.014)
}

// Ribs fan out from the foot of the keel, and pipes run in the gaps between them.
function ribs(a){
  const R=(x,y,z,h)=>[x,[[z-.11,y-.6*h],[z-.02,y-.5*h],[z,y-.3*h],[z,y+.1*h],[z-.045,y+.55*h],[z-.11,y-.15*h]]]
  for(const [m,...p] of [[G,[.03,8.06,.93],[.62,8.34,.72],[1.2,8.74,.44]],[M,[.03,7.955,.85],[.52,8.15,.67],[.96,8.44,.42]],[G,[.03,7.86,.76],[.4,7.98,.63],[.74,8.17,.46]]])
    new Shell('x',p.map(([x,y,z],i)=>R(x,y,z,.085+.012*i))).piece(a,m,.03,p[2][0],{bevel:.008})
  a.hose(B,[[.04,7.985,.86],[.56,8.235,.64],[.94,8.5,.44],[1.1,8.66,.32]],.026)
  if(a.lite)return
  a.hose('rubber',[[.04,7.885,.78],[.46,8.05,.6],[.74,8.22,.48],[.98,8.36,.42]],.028).hose(N,[[.6,8.3,.56],[.84,8.42,.46],[1.06,8.56,.32]],.016)
  // Pump at the end of the ribs.
  const p=a.at([1.02,8.36,.44],[.12,.5,0]);p.disk(F,O,'z',.125,.24,.02,24);p.disk(B,[0,0,.05],'z',.132,.04,.008,24);boss(p,[0,0,.13],.105,G)
  p.link(N,[.02,.1,-.02],[.02,.24,-.02],.034,.006,10)
}

// Flank: intake pod under the arm.
function flank(a){
  const P=(x,z0,z1)=>[[.6,z1],[x-.3,z1],[x,z1-.3],[x,z0+.14],[x-.14,z0],[.6,z0]]
  const b=new Shell('y',[[8.16,P(.96,-.4,.36)],[8.62,P(1.34,-.5,.5)],[9.12,P(1.6,-.52,.5)],[9.34,P(1.5,-.48,.4)]]),e=edges(b)
  const low=new Shell('y',[[8.16,P(.96,-.4,.36)],[8.64,P(1.3,-.46,.46)]])
  low.piece(a,D);b.piece(a,A,8.6,9.34,{bevel:.024})
  b.on(a,e.out,8.88,.5).grille(O,.5,.36,5,M,.06);b.on(a,e.upout,8.88,.5).grille(O,.26,.36,5,M,.05)
  lay(a,L,low,e.out,[[[8.2,.12],[8.2,.86]],[[8.55,.05],[8.55,.95]]],{out:.024,t:.05,c:.016})
  for(const u of [.17,.83])low.on(a,e.out,8.47,u,.024).bolt(0,0,0,.018)
  if(!a.lite)for(let i=-1;i<2;i++)low.on(a,e.out,8.37,.5+i*.09,.024).at(O,[0,0,.35]).pad('gap',O,.028,.16,.012,.013,.003)
}

// Shoulder: bearing rings round the joint and a yoke clamped over them.
function shoulder(a){
  const y=9.65,z=-.05
  for(const [m,x,r,l] of [[F,1.42,.56,.7],[M,1.62,.65,.12],[D,1.4,.64,.12],[B,1.52,.61,.06]].slice(0,a.lite?2:4))a.disk(m,[x,y,z],'x',r,l,Math.min(.024,l*.2),36)
  const Y=(z0,z1,y0,y1)=>[[z0,y0],[z0,y0+.14],[z0+.24,y1],[z1-.28,y1],[z1,y0+.12],[z1,y0]]
  const c=new Shell('x',[[.86,Y(-.42,.42,9.94,10.2)],[1.2,Y(-.5,.52,9.96,10.36)],[1.52,Y(-.56,.58,9.96,10.4)],[1.78,Y(-.46,.48,9.98,10.33)]])
  c.piece(a,L,.86,1.42,{bevel:.024}).piece(a,A,1.455,1.78,{bevel:.02})
  const e=edges(c);c.on(a,e.up,1.24,.5).grille(O,.2,.3,4,M,.045);c.rivets(a,e.up,1.62,[.12,.88],.022)
  // Two of the four points that a crane lifts it by.
  eye(c.on(a,e.up,1.6,.5),.95)
  // A blue lip on the end of the yoke reaches over the root of the arm.
  const T=(w,y0,y1)=>[[-w-.03,y0],[-w-.03,y0+.03],[-w+.07,y1],[w-.03,y1],[w+.07,y0+.03],[w+.07,y0]]
  new Shell('x',[[1.58,T(.25,10.34,10.44)],[1.84,T(.27,10.32,10.42)],[2.02,T(.23,10.3,10.36)]]).piece(a,L,1.58,2.02,{bevel:.012})
  for(const k of [-.17,.2])a.face([1.72,10.4335,k],'y').bolt(0,0,0,.02)
  // Collar round the root of the arm: a bronze race between two steps, bolted on its outer face.
  for(const [m,x,r,i,l,b] of [[B,1.75,.645,.55,.05,.01],[G,1.835,.685,.59,.12,.018],[N,1.905,.635,.59,.03,.008]])
    if(!a.lite)a.hoop(m,[x,y,z],'x',r,i,l,b,36);else if(m!==N)a.disk(m,[x,y,z],'x',r,l)
  const g=a.face([1.895,y,z],'x');for(let i=0;i<14;i++){const k=(i+.5)*PI/7;g.bolt(.66*Math.cos(k),.66*Math.sin(k),0,.015)}
  // Two lines loop out of the chest and into a junction on the collar.
  const j=a.at([1.85,y-.24,z+.65],[.36,0,0]);j.hull(F,'x',[[-.11,0,0,.12,.2,.03],[.11,0,0,.12,.2,.03]],.014);j.bolt(0,.03,.06,.022)
  a.hose('rubber',[[1.22,9.1,.36],[1.4,8.95,.62],[1.64,8.94,.78],[1.8,9.14,.72],[1.8,9.36,.6]],.04)
  if(!a.lite){
    a.hose(B,[[1.22,8.98,.34],[1.42,8.8,.56],[1.72,8.81,.7],[1.9,9.06,.66],[1.905,9.36,.6]],.028)
    a.link(F,[1.29,9.04,.46],[1.345,8.998,.54],.062,.01,14);a.link(F,[1.3,8.91,.43],[1.36,8.86,.495],.046,.01,14)
    for(const [x,r] of [[1.8,.052],[1.904,.04]])a.link(N,[x,9.21,.68],[x,9.29,.64],r,.008,12)
  }
}

// Gorget: a collar that starts as a V at the keel, climbs round the neck and stands tall at the sides.
function gorget(a){
  const C=(x,w,y0,y1,k)=>[[x,y0],[x+k,y1-.06],[x+k+.02,y1-.012],[x+k+.045,y1],[x+k+.09,y1-.05],[x+w*.9+k*.55,y0+(y1-y0)*.55],[x+w,y0-w*k/(y1-y0)]]
  const c=new Shell('z',[[-.52,C(.82,.18,9.98,10.42,.14)],[-.22,C(.82,.26,9.96,10.82,.24)],[.06,C(.82,.28,9.96,10.86,.24)],
    [.46,C(.8,.26,9.98,10.56,.12)],[.8,C(.46,.24,10.04,10.33,.03)],[1.04,C(.15,.2,10.0,10.21,.01)]])
  c.piece(a,L,-.52,.3,{bevel:.014}).piece(a,L,.33,1.04,{bevel:.012})
  new Shell('z',[[-.46,C(.72,.15,9.95,10.5,.14)],[-.2,C(.72,.15,9.95,10.89,.26)],[.06,C(.72,.15,9.95,10.93,.26)],[.42,C(.72,.14,9.95,10.6,.12)]]).piece(a,D,-.46,.42,{bevel:.01})
  const e=edges(c);if(!a.lite)slats(a,'gap',c,e.out+1,[.54,.72],[.2,.62],3,-.03,{out:.02,t:.05,c:.004})
  c.rivets(a,e.out+1,.4,[.25],.016).rivets(a,e.out+1,.86,[.5],.015).rivets(a,e.out+1,.22,[.25],.018)
}

export function chest(f){
  f.hull(D,'y',[[8.05,0,-.02,1.46,1.44,.44],[8.5,0,-.08,2.0,1.7,.5],[9.2,0,-.08,2.7,1.66,.55],[9.86,0,-.12,2.7,1.5,.5],[10.03,0,-.05,2.2,1.4,.45]],.03)
  f.hoop(B,[0,10.05,.3],'y',.56,.46,.1,.012,36)
  for(const s of [-1,1]){const a=f.flip(s);breast(a,s);ribs(a);flank(a);shoulder(a);gorget(a)}
  // Keel: a slim stem along the prow, with the one light of the chest let into it.
  const K=(w,b,n)=>[[-w,-b],[w,-b],[w,n-.05],[w*.5,n],[-w*.5,n],[-w,n-.05]]
  f.hull(D,'y',[[7.88,0,.72,.12,.3,.02],[8.1,0,.84,.2,.4,.02],[8.86,0,1.1,.2,.4,.02],[9.78,0,1.26,.2,.4,.02],[10.12,0,.84,.2,.4,.02]],.01)
  const k=new Shell('y',[[7.98,.98,.024,.12,.06],[8.4,1.15,.038,.2,.07],[8.86,1.335,.045,.2,.07],[9.8,1.525,.045,.2,.07],[10.17,.98,.028,.14,.05]].map(([y,z,...o])=>[y,K(...o).map(([u,v])=>[u,v+z])]))
  k.piece(f,W,7.98,8.8,{bevel:.009}).piece(f,W,8.822,9.86,{bevel:.009}).piece(f,W,9.882,10.17,{bevel:.009})
  f.at([0,9.32,1.498],[.2,0,0]).pad('gap',O,.02,.62,.03,.007,.003)
}

export function waist(f){
  // Pelvis: a lean dark body, ending in a point.
  f.hull(G,'y',[[6.12,0,-.12,.2,.34,.06],[6.4,0,-.15,.44,.8,.14],[6.78,0,-.18,.72,1.2,.22],[7.12,0,-.18,.92,1.3,.28],[7.24,0,-.18,.8,1.14,.24]],.026,12)
  f.hull(D,'y',[[6.1,0,.5,.16,.5,.05],[6.4,0,.6,.26,.56,.08],[7.02,0,.58,.44,.5,.1]],.02)
  // Bellows of the spine, with a bronze ring half way.
  f.disk(D,[0,7.68,-.14],'y',.47,1.1,.02,24)
  for(let i=0;i<5;i++)f.disk(i===2?B:M,[0,7.36+i*.155,-.14],'y',.55-.01*Math.abs(i-2),.075,.022,24)
  // Belt: a pointed shield with a centre fold on a dark backing plate.
  const P=(w,z,t)=>[[-w,z-t],[w,z-t],[w,z-t*.45],[.04,z],[-.04,z],[-w,z-t*.45]]
  f.hull(A,'y',[[6.02,0,0,0,0,P(.07,.87,.09)],[6.34,0,0,0,0,P(.23,.93,.13)],[6.66,0,0,0,0,P(.4,.95,.14)],[6.98,0,0,0,0,P(.46,.92,.16)],[7.16,0,0,0,0,P(.36,.8,.13)]],.014)
  f.hull(L,'y',[[6.12,0,0,0,0,P(.05,.95,.08)],[6.4,0,0,0,0,P(.17,1.0,.12)],[6.68,0,0,0,0,P(.3,1.02,.14)],[6.94,0,0,0,0,P(.35,.99,.15)],[7.08,0,0,0,0,P(.28,.9,.12)]],.012)
  // Spine of the belly, with a button on each lame.
  f.hull(F,'y',[[7.18,0,.5,.13,.34,.03],[7.88,0,.68,.13,.34,.03]],.012)
  for(const [y,z,h] of [[7.77,.88,.2],[7.54,.8,.17],[7.33,.72,.14]]){const b=f.at([0,y,z],[-.28,0,0]);b.pad(F,O,.17,h,.12,.04,.012);b.bolt(0,0,.06,.026)}
  f.slash(-.045,6.98,1.0,.03,.06,'amber',3);for(const s of [-1,1])f.at([s*.2,6.82,.991],[0,s*.225,0]).bolt(0,0,0,.018)
  // Tail plate.
  const t=f.at([0,0,-.2],[0,PI,0])
  t.hull(A,'y',[[6.24,0,0,0,0,P(.1,.78,.12)],[6.6,0,0,0,0,P(.3,.9,.2)],[6.98,0,0,0,0,P(.44,.95,.24)],[7.2,0,0,0,0,P(.34,.84,.22)]],.016)
  t.at([0,6.8,.93],[.06,0,0]).grille(O,.34,.26,4,M,.05)
  for(const s of [-1,1]){
    const a=f.flip(s)
    // Belly lames: blue shingles on dark ones, shorter towards the pelvis.
    for(const [y,z,w,h] of [[7.86,.86,.7,.26],[7.62,.78,.6,.23],[7.41,.7,.5,.2]]){
      const row=(k,d,c)=>[[.07,lath(z-d,y-.07-c,h,.1,.3)],[w*.62,lath(z-.12-d,y-c,h*.94,.1,.32)],[w+k,lath(z-.34-d,y+.1-c,h*.7,.09,.4)]]
      new Shell('x',row(0,0,0)).piece(a,L,.07,w,{bevel:.011});new Shell('x',row(.07,.05,.045)).piece(a,A,.1,w+.07,{bevel:.01})
    }
    hip(a)
    // Hip plate, hung on the arm and lying along the thigh.
    const h=a.at([1.7,7.5,-.08],[0,PI/2,0]).at(O,[-.08,0,-.4])
    slab(h,L,[[-.24,-.1],[-.13,.07],[.13,.07],[.25,-.08],[.24,-.8],[.06,-1.36],[-.06,-1.36],[-.22,-.8]],{t:.1,c:.05})
    h.panel(A,[[-.12,-.7],[-.14,-.3],[-.08,-.22],[.1,-.22],[.14,-.3],[.1,-.86],[-.02,-.98]],-.04,.022,.015,.02,.007);h.slash(-.05,-.5,.022,.035,.14,'ivory',3)
    boss(h,[0,-.04,0],.1)
    // The climb up the left leg goes on over the hip plate, under a work lamp.
    if(s>0){rungs(h,3,-.98,{w:.3,pitch:.3,out:.1});lamp(h.at([0,-.2,.0],[.5,0,0]),.045)}
    // Rams and lines beside the waist.
    a.ram([.72,7.2,.26],[.78,8.22,.2],.06);a.hose('rubber',[[.6,7.3,-.1],[.86,7.5,-.12],[.92,7.8,-.1],[.7,8.14,-.08]],.05)
    a.hose(B,[[.5,7.3,-.4],[.76,7.5,-.44],[.82,7.8,-.42],[.62,8.14,-.36]],.036)
  }
}

// Hip: a stepped drum on the pelvis, a cowl round the back of it and the arms that hold the hip plate.
function hip(a){
  const c=[6.9,-.18]
  for(const [m,x,r,l] of [[F,.72,.49,.64],[M,.97,.555,.1],[M,.5,.555,.1],[B,.6,.52,.05],[D,.7,.545,.08]].slice(0,a.lite?3:5))a.disk(m,[x,...c],'x',r,l,Math.min(.024,l*.2),32)
  const d=a.face([1.02,...c],'x');for(let i=0;i<10;i++)d.bolt(.51*Math.cos(i*PI/5),.51*Math.sin(i*PI/5),0,.02)
  wrap(a,A,c,[[.44,.6,1.2,3.0],[.47,.63,1.2,3.1],[.92,.63,1.2,3.3],[.95,.6,1.2,3.2]],.05);wrap(a,L,c,[[.6,.645,1.5,2.7],[.63,.675,1.5,2.8],[.87,.675,1.4,3.12],[.9,.645,1.4,3.0]],.05)
  a.link(F,[.16,6.62,.1],[.4,6.5,.6],.075,.012,12);boss(a,[.4,6.5,.6],.16,B)
  // A dark link from the belt up across the drum, under a blue cap. Behind, a shorter one runs from the tail onto the cowl.
  new Shell('x',[[.4,lath(.74,7.05,.17,.1,.1)],[.8,lath(.66,7.2,.24,.1,.45)],[1.24,lath(.5,7.36,.28,.1,.7)],[1.66,lath(.22,7.42,.2,.08,.9)]]).piece(a,G,.4,1.66,{bevel:.012})
  new Shell('x',[[.78,lath(.72,7.22,.07,.06,.44)],[1.0,lath(.665,7.33,.27,.06,.56)],[1.3,lath(.54,7.42,.27,.06,.72)],[1.52,lath(.39,7.46,.14,.06,.84)]]).piece(a,L,.78,1.52,{bevel:.011})
  if(!a.lite)boss(a.at([.5,7.07,.785],[-.1,.2,0]),O,.075)
  const r=a.at(O,O,[1,1,-1]);new Shell('x',[[.26,lath(1.0,7.0,.2,.1,.1)],[.42,lath(.94,7.05,.22,.1,.3)],[.585,lath(.84,7.1,.2,.1,.4)]]).piece(r,G,.26,.585,{bevel:.012})
}
