import {Vector3, Matrix4, Quaternion} from 'three'
import {O, mix} from '../../mech/forge.js'
import {shift} from './vector.js'
import {Shell, mirrorX} from '../../mech/plating.js'
import {barrel} from '../../mech/fittings.js'
import {smoothShade, recalcNormals} from '../../../geometry-quality-kit/procedural-mesh.js'

const L='light',A='armor',W='white',M='mid',F='frame',D='dark',G='graphite'

// A folded armour sheet of thickness t. Each row runs from the ridge down one side and the rows go from
// front to back, so the hood is hollow and shows its lining. With `both` the row is mirrored into an arch.
function sheet(f,mat,rows,t=.045,{b=.012,both=true}={}){
  const sub=(p,q)=>p.map((n,i)=>n-q[i]),unit=p=>shift(O,p,1/Math.hypot(...p)),fold=f.lite?0:.018
  // A narrow facet along every crease carries the highlight.
  const crease=p=>p.flatMap((q,i)=>i&&i<p.length-1&&fold?[p[i-1],p[i+1]].map(o=>shift(q,unit(sub(o,q)),fold)):[q])
  const turn=g=>g[0].map((_,i)=>g.map(r=>r[i]))
  const g=turn(turn(rows.map(r=>crease(both?[...r.map(([x,y,z])=>[-x,y,z]).reverse(),...r]:r))).map(crease)),R=g.length-1,C=g[0].length-1
  const near=(r,c,i,j)=>g[Math.min(R,Math.max(0,r+i))][Math.min(C,Math.max(0,c+j))]
  const inward=g.map((row,r)=>row.map((_,c)=>new Vector3(...sub(near(r,c,1,0),near(r,c,-1,0))).cross(new Vector3(...sub(near(r,c,0,1),near(r,c,0,-1)))).normalize().toArray()))
  if(f.lite)b=0
  const lip=(r,c)=>[[r?r===R?-1:0:1,0],[0,c?c===C?-1:0:1]].reduce((p,[i,j])=>i||j?shift(p,unit(sub(near(r,c,i,j),g[r][c])),b):p,g[r][c])
  const verts=[],put=p=>verts.push(p)-1,face=d=>g.map((row,r)=>row.map((_,c)=>put(shift(lip(r,c),inward[r][c],d))))
  const border=[...g[0].map((_,c)=>[0,c]),...g.slice(1).map((_,r)=>[r+1,C]),...g[0].slice(1).map((_,c)=>[R,C-1-c]),...g.slice(2).map((_,r)=>[R-1-r,0])]
  const out=face(0),back=face(t),faces=[]
  for(const s of [out,back])for(let r=0;r<R;r++)for(let c=0;c<C;c++)faces.push([s[r][c],s[r][c+1],s[r+1][c+1],s[r+1][c]])
  const loops=[border.map(([r,c])=>out[r][c]),...(b?[b,t-b]:[]).map(d=>border.map(([r,c])=>put(shift(g[r][c],inward[r][c],d)))),border.map(([r,c])=>back[r][c])]
  for(let k=1;k<loops.length;k++)border.forEach((_,i)=>{const j=(i+1)%border.length;faces.push([loops[k-1][i],loops[k-1][j],loops[k][j],loops[k][i]])})
  const m={verts,faces};recalcNormals(m)
  return f.add(mat,smoothShade(m,7),'sheet')
}

// A frame on one face of a sheet: row r, column c, and how far back (u) and down (v) on that face.
function patch(f,rows,r,c,u,v){
  const at=(u,v)=>mix(mix(rows[r][c],rows[r+1][c],u),mix(rows[r][c+1],rows[r+1][c+1],u),v),p=at(u,v),to=(u,v)=>new Vector3(...at(u,v)).sub(new Vector3(...p))
  const down=to(u,v+.1),z=down.clone().cross(to(u+.1,v)).normalize(),x=down.negate().cross(z).normalize()
  return f.at(p,new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x,z.clone().cross(x),z)))
}

export function head(f){
  neck(f)
  // Skull inside the hood. Its back wall sits deep under the cowl.
  const S=(a,b,c,d,w)=>mirrorX([[w*.4,a],[w*.86,b],[w,c],[w*.7,d]])
  const sk=new Shell('z',[[-.84,S(1.1,.98,.8,.52,.34)],[-.4,S(1.04,.92,.68,.22,.44)],[.3,S(.9,.8,.52,.12,.43)],[.4,S(.84,.76,.52,.2,.38)]]);sk.piece(f,D,-.84,.4,{bevel:.016})
  f.face([0,.8,-.85],'z',-1).grille(O,.4,.3,4,M,.05)
  f.face([0,.575,-.8405],'z',-1).slash(-.06,0,0,.025,.05,'amber',3)
  hood(f);eye(f.at([0,.47,0]));jaw(f);scope(f.at([-.575,.79,.12]));finder(f.at([.555,.8,.16]))
  // Two whip antennas behind the left temple. The tall one is the highest point of the mech.
  f.hull(G,'z',[[-.74,.42,.9,.08,.1,.02],[-.6,.455,.885,.1,.14,.03],[-.4,.48,.87,.08,.12,.02]],.008)
  for(const [x,z,h,r] of [[.45,-.46,2.095,.013],[.44,-.64,1.72,.011]]){
    const p=[x,.9,z],q=[x+.04,h,z-.2],at=k=>mix(p,q,k)
    f.link(F,p,at(.12),.05,.01,8);f.link('bronze',at(.12),at(.15),.042);f.link(D,at(.14),at(.42),.027);f.link('nickel',at(.4),q,r)
    if(!f.lite)for(let i=0;i<4;i++)f.link(M,at(.2+i*.05),at(.215+i*.05),.034)
  }
}

function neck(f){
  for(const [y,r,t,m] of [[-.18,.42,.26,'gap'],[-.04,.385,.1,'bronze'],[.02,.35,.05,D],[.17,.37,.05,'nickel']])f.disk(m,[0,y,0],'y',r,t,.013,32)
  for(let i=0;i<4;i++)f.disk(i%2?M:D,[0,.05+i*.035,0],'y',.31-.02*(i%2),.032,.008,32)
  for(const s of [-1,1]){
    const a=f.flip(s);a.disk(F,[.3,.13,.44],'x',.045,.14,.01,20)
    for(const [p,q] of [[[.29,-.32,.2],[.32,.13,.44]],[[.3,-.2,-.28],[.3,.42,-.5]]]){
      a.link('chrome',mix(p,q,.5),q,.022);a.link('bronze',p,mix(p,q,.6),.036);a.link('nickel',mix(p,q,.55),mix(p,q,.63),.042)
    }
    a.hose('bronze',[[.26,.05,.55],[.38,.0,.42],[.43,-.1,.2],[.34,-.2,.0]],.028)
    if(!f.lite)a.hose('rubber',[[.3,.3,-.34],[.4,.12,-.42],[.36,-.06,-.34],[.22,-.14,-.26]],.036)
  }
}

function hood(f){
  // Crown in two leaves that sweep back to a blunt cowl peak.
  const c0=[[.13,1.05,.6],[.37,.95,.54],[.53,.66,.42]],c1=[[.145,1.17,-.18],[.39,1.04,-.2],[.555,.7,-.24]],c2=[[.09,1.29,-1.12],[.26,1.18,-1.04],[.43,.84,-.84]]
  const mid=k=>c1.map((p,i)=>mix(p,c2[i],k)),fore=[c0,c1,mid(.24)],aft=[mid(.285),mid(.62),c2]
  sheet(f,L,fore);sheet(f,L,aft);if(!f.lite)sheet(f.at([0,-.05,0]),'gap',[mid(.1),mid(.5)].map(([p,q,r])=>[p,q,mix(q,r,.85)]),.03)
  // A low blade along the ridge, rising past the peak.
  f.plate(A,'x',[[.12,1.1],[.05,1.152],[-1.17,1.365],[-1.235,1.35],[-1.08,1.22]],-.032,.032,.014)
  // Brim: a thicker plate laid over the front of the crown, cut straight across the top of the eye.
  const b0=[[.17,.858,1.1],[.345,.79,.95],[.51,.575,.66]],b1=[[.15,1.11,.52],[.4,.985,.45],[.565,.69,.3]],b2=[[.05,1.2,.08],[.31,1.075,.14],[.545,.77,.1]],brim=[b0,b1,b2]
  sheet(f,L,brim,.055,{b:.015})
  const lip=k=>b0.map((p,i)=>shift(mix(p,b1[i],k),[i<2?0:-.03,-.045,0]))
  sheet(f,W,[lip(-.025),lip(.06)],.016,{b:.005})
  // Dark inlay down the middle of the brim.
  sheet(f.at([0,.012,.004]),A,[[[.1,.901,1.0]],[[.085,1.12,.5]],[[.03,1.19,.14]]],.03,{b:.008})
  for(const s of [-1,1]){
    const a=f.flip(s);patch(a,brim,0,0,.12,.5).bolt(0,0,0,.018);patch(a,brim,0,1,.5,.86).bolt(0,0,0,.018);patch(a,brim,1,0,.72,.5).bolt(0,0,0,.018)
    // Cheeks: a dark plate hinged at the temple, and a blue guard over it that comes forward beside the eye.
    const ck=[[[.47,.62,.68],[.5,.4,.8],[.4,.12,.76]],[[.505,.68,.34],[.54,.36,.4],[.44,.04,.42]],[[.505,.72,-.24],[.535,.44,-.2],[.44,.14,-.14]],[[.41,.82,-.8],[.42,.6,-.74],[.36,.4,-.62]]]
    sheet(a,A,ck,.04,{both:false})
    const gd=[[[.515,.47,.8],[.505,.36,.93],[.395,.05,.87]],[[.575,.44,.4],[.58,.33,.44],[.465,-.02,.44]],[[.575,.43,-.1],[.57,.38,-.14],[.5,.17,-.1]]]
    sheet(a,L,gd,.045,{both:false})
    const h=patch(a,ck,1,0,.1,.42);
    h.disk(M,O,'z',.07,.05,.012,24);h.disk('bronze',[0,0,.024],'z',.05,.02,.005,20);h.disk(D,[0,0,.034],'z',.036,.02,.005,16);h.bolt(0,0,.04,.016)
    patch(a,ck,0,0,.45,.45).bolt(0,0,0,.017)
    const p=patch(a,gd,0,1,.52,.42);if(!f.lite)for(let i=0;i<3;i++)p.at([.055-i*.06,-.03+i*.012,0],[0,0,-.3]).pad('gap',O,.022,.15,.012,.008,.003)
    patch(a,gd,0,1,.1,.3).bolt(0,0,0,.016);patch(a,gd,1,1,.45,.4).bolt(0,0,0,.016)
    if(s>0)p.code(.19,.0,0,.1,'ivory','44')
  }
  if(f.lite)return
  patch(f.flip(-1),aft,0,1,.6,.52).grille(O,.2,.12,3,M,.03);patch(f,brim,0,0,.62,.45).at(O,[0,0,-Math.PI/2]).warning(O,.55)
}

function eye(f){
  // Stepped scope housing with cooling rings.
  f.disk(D,[0,0,.42],'z',.31,.44,.02,28);for(let i=0;i<4;i++)f.disk(F,[0,0,.34+i*.065],'z',.345-.004*i,.034,.01,32)
  f.disk('bronze',[0,0,.6],'z',.325,.04,.01,32);f.hoop(G,[0,0,.72],'z',.355,.275,.17,.022,36);f.hoop('nickel',[0,0,.8],'z',.3,.262,.035,.008,36)
  // Lens group: a lit ring behind the iris, a dark element and a small bright core.
  f.disk('gap',[0,0,.63],'z',.28,.04,.006,32);f.disk('signal',[0,0,.655],'z',.18,.03,.01,40)
  if(f.lite){f.disk('hot',[0,0,.675],'z',.07,.03);return}
  f.hoop('glass',[0,0,.675],'z',.155,.105,.03,.008,32);f.disk('nickel',[0,0,.675],'z',.106,.026,.006,32)
  f.disk('signal',[0,0,.68],'z',.092,.026,.006,32);f.disk('hot',[0,0,.684],'z',.055,.026,.008,24)
  for(let i=0;i<4;i++){const a=i*Math.PI/2;f.at([.13*Math.cos(a),.13*Math.sin(a),.694],[0,0,a]).pad('nickel',O,.05,.007,.008,.002,.002)}
  for(let i=0;i<9;i++){const a=i*Math.PI*2/9;f.at(O,[0,0,a]).at([.236,0,.735],[.12,-.75,.0]).plate(M,'z',[[-.062,-.064],[.05,-.1],[.05,.1],[-.062,.064]],-.006,.006,.003)}
  for(let i=0;i<20;i++){const a=i*Math.PI/10;f.at([.33*Math.cos(a),.33*Math.sin(a),.805],[0,0,a]).pad(D,O,.03,.045,.03,.006,.004)}
}

function jaw(f){
  const j=new Shell('z',[[.2,mirrorX([[.24,.2],[.3,.12],[.2,-.02]])],[.62,mirrorX([[.2,.17],[.25,.09],[.16,-.05]])],[.82,mirrorX([[.13,.12],[.16,.06],[.1,-.03]])]]);j.piece(f,G,.2,.82,{bevel:.014})
  f.at([0,.035,.82],[.12,0,0]).grille(O,.2,.1,3,M,.03)
  for(const s of [-1,1]){
    const c=f.flip(s).at([.24,.05,.6],[.25,.6,0]);c.disk(D,O,'z',.075,.2,.012,20);c.disk('bronze',[0,0,.06],'z',.08,.03,.006,20);c.disk('gap',[0,0,.102],'z',.055,.01,.003,16)
    if(!f.lite)for(let i=-1;i<2;i++)c.pad(M,[0,i*.03,.108],.09,.012,.012,.003,.002)
  }
}

// Sighting scope on the gun side.
function scope(f){
  barrel(f,-.5,.6,.07,{bore:.78,n:28,rings:[[-.455,.082,.12,'rubber'],[-.34,.078,.03,'nickel'],[.02,.09,.16,G],[.58,.1,.14,D],[.49,.09,.03,'bronze']]})
  f.hoop(D,[0,0,.7],'z',.1,.08,.12,.008,28);f.hoop('nickel',[0,0,.75],'z',.092,.078,.03,.005,28);f.disk('glass',[0,0,.7],'z',.082,.03,.012,24)
  f.disk(M,[0,.1,.02],'y',.045,.07,.008,20);f.disk('nickel',[0,.14,.02],'y',.036,.02,.004,20);f.disk(M,[-.09,0,.02],'x',.04,.05,.008,20)
  for(const z of [-.2,.3]){f.disk(F,[0,0,z],'z',.092,.06,.01,24);f.at([.07,-.03,z],[0,0,-.4]).pad(F,O,.14,.09,.055,.015,.006)}
}
// Range finder on the left temple.
function finder(f){
  const b=new Shell('z',[[-.34,mirrorX([[.03,.06],[.045,.02],[.03,-.06]])],...[-.2,.2].map(z=>[z,mirrorX([[.06,.09],[.08,.05],[.06,-.09]])])]);b.piece(f,G,-.34,.2,{bevel:.01})
  for(const [y,r] of [[.03,.034],[-.045,.022]]){f.hoop('nickel',[0,y,.205],'z',r*1.3,r,.03,.004,16);f.disk('glass',[0,y,.2],'z',r,.03,.006,20)}
  if(!f.lite)f.at([.07,0,-.02]).face(O,'x').grille(O,.22,.1,3,M,.02)
}
