// The loose things that people work with, at true size, in the clusters in which people leave them.
// +y is up and +z the front of a thing. A thing is a function that draws itself into a Forge.
import {Vector3} from 'three'
import {O, PI, bar, put, shape} from './kit.js'
import {ccw, circle, flatShade, prism} from '../../geometry-quality-kit/procedural-mesh.js'
import {block, board, cable, cast, castor, coil, face, label, lcg, matter, once, sheet, spin, tube, wheel, wrap} from './things.js'

const H=PI/2,S=[-1,1],{sin,cos,max,min,abs}=Math
const right=[0,H,0],left=[0,-H,0],back=[0,PI,0],flat=[-H,0,0],turned=s=>[0,s*H,0]
const cut=(f,mat,poly,a,b)=>f.add(mat,flatShade(prism(ccw(poly),a,b)))
const arc=(r,a0,a1,n,x=0,y=0)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return [x+cos(a)*r,y+sin(a)*r]})
const nut=(f,mat,p,r=.012,a='z')=>spin(f,mat,p,a,[[r,-.002],[r*.86,r*.7]],6,'>')
const rod=(f,mat,p,q,r,n=8)=>tube(f,mat,[p,q],r,{n})
const lamp=(f,mat,p,r=.009,turn=O)=>spin(f.at(p,turn),mat,O,'z',[[r,0],[r*.8,r*.5],[0,r*.7]],8)
function dial(f,p,r=.04,turn=O){
  const g=f.at(p,turn);spin(g,'dull',O,'z',[[r*1.1,-.03],[r*1.12,.012],[r*.96,.004]],12);face(g,'mug','dial',[0,0,.0045],r*.95)
}
// A flat band along pts, each given as [across z, up], w wide along x.
const strap=(f,x,pts,w=.045,mat='ochre')=>sheet(f.at([x,0,0]),mat,1,pts.length-1,(u,v)=>{const [z,y]=pts[Math.round(v*(pts.length-1))];return [(u-.5)*w,y,z]},.004)
// A cable that ends up on the floor and stays above it.
const lay=(f,mat,pts,r)=>cable(f,mat,pts,r,{n:r>.012?7:5,k:r>.012?6:5,floor:true})
const ratchet=(f,p,turn=O)=>{const g=f.at(p,turn);block(g,'steel',[0,0,.012],.058,.11,.03,.004);block(g,'black',[0,.05,.036],.05,.12,.012,.003,[.25,0,0])}

// ---- hand tools ----
const spanner=once(f=>{
  bar(f,'chrome',[0,.004,0],.17,.007,.013)
  spin(f,'chrome',[.1,.004,0],'y',[[.0175,-.005],[.0175,.005],[.0095,.005],[.0095,-.005]],10)
  cut(f.at([-.1,.004,0],flat),'chrome',[[.02,-.008],[.02,.008],[.006,.019],[-.02,.017],[-.024,.009],[-.006,.008],[-.006,-.008],[-.024,-.009],[-.02,-.017],[.006,-.019]],-.0045,.0045)
})
const driver=grip=>once(f=>{spin(f,grip,[.075,.014,0],'x',[[.008,-.055],[.014,-.045],[.011,-.02],[.0145,.035],[.009,.045]],8,'<>');spin(f,'chrome',[-.04,.014,0],'x',[[.0035,-.075],[.0035,.065]],5,'<')})
const drivers=[driver('red'),driver('ochre')]
const hammer=once(f=>{spin(f,'wood',[.05,.02,0],'x',[[.011,-.15],[.013,-.05],[.017,.09],[.012,.12]],8,'>');spin(f,'steel',[-.115,.02,0],'z',[[.012,-.065],[.018,-.055],[.018,-.02],[.014,-.015],[.014,.02],[.021,.028],[.021,.05],[.017,.056]],10,'<>')})
const pliers=once(f=>{for(const s of S){tube(f,'red',[[0,.01,s*.006],[.05,.01,s*.026],[.13,.01,s*.022]],.007,{n:5});spin(f,'steel',[-.03,.01,s*.005],'x',[[.003,-.035],[.008,.03]],6,'<')}nut(f,'steel',[0,.014,0],.011,'y')})
const sockets=once(f=>{bar(f,'red',[0,.008,0],.3,.012,.022);for(let i=0;i<8;i++){const r=.0085+i*.0013;spin(f,'chrome',[-.13+i*.036,.012,0],'y',[[r,0],[r,.034],[r*.66,.034]],6),spin(f,'gap',[-.13+i*.036,.042,0],'y',[[r*.66,0],[0,.001]],6)}})
const mug=once(f=>{spin(f,'mug',O,'y',[[.03,0],[.038,.006],[.039,.092],[.0345,.092],[.034,.07]],14);spin(f,'coffee',[0,.068,0],'y',[[.0345,0],[0,.0006]],12);tube(f,'mug',[[.037,.078,0],[.066,.074,0],[.066,.03,0],[.037,.022,0]],.0055,{n:5,round:.02})})
const grinder=once(f=>{
  spin(f,'black',[.02,.055,0],'x',[[.018,-.15],[.03,-.14],[.028,.02],[.034,.05]],12,'<');spin(f,'ochre',[.02,.055,0],'x',[[.034,.05],[.036,.055],[.036,.12],[.03,.13]],12,'>');spin(f,'steel',[.17,.05,0],'y',[[.03,-.03],[.034,-.02],[.034,.03],[.022,.036]],12,'>')
  spin(f,'dull',[.17,.012,0],'y',[[.012,-.004],[.062,-.004],[.062,0],[.012,.001]],20,'<>');cut(f.at([.17,.028,0],flat),'dull',[...arc(.068,.2,PI-.2,8),...arc(.03,PI-.2,.2,4)],-.012,.004);rod(f,'rubber',[.165,.06,.03],[.165,.09,.14],.015)
})
const rag=once(f=>sheet(f,'rag',7,6,(u,v)=>{const x=(u-.5)*.3,z=(v-.5)*.24;return [x+.012*sin(v*11),.006+.018*abs(sin(u*7+v*3))*(1-abs(u-.5))+.01*abs(cos(v*8-u*4)),z+.014*sin(u*9)]},.003))
const chock=once(f=>{f.plate('ochre','x',[[-.13,0],[.13,0],[.13,.03],[-.05,.15],[-.13,.15]],-.08,.08,.008);tube(f,'steel',[[0,.13,-.13],[0,.2,-.16],[0,.13,-.2]],.006,{n:5});label(f,'ochre','hazard',[0,.05,-.1315],.16,back,.03)})
const can=(coat,h=.2,r=.033)=>once(f=>{spin(f,coat,O,'y',[[r*.95,0],[r,.006],[r,h*.86],[r*.6,h*.95]],10);spin(f,'pale',[0,h*.95,0],'y',[[r*.6,0],[r*.6,h*.14]],8,'>')})
const cans=[can('orange'),can('blue'),can('pale',.17),can('olive',.24,.045)]
const bin=(f,mat,p,turn=O)=>{const g=f.at(p,turn);bar(g,mat,[0,.01,0],.16,.02,.24);for(const s of S)bar(g,mat,[s*.077,.065,-.01],.007,.09,.22);bar(g,mat,[0,.075,-.116],.16,.11,.008);bar(g,mat,[0,.04,.116],.16,.07,.008);label(g,mat,'plate',[0,.045,.1205],.09);bar(g,'dull',[0,.045,-.01],.145,.02,.2,[0,0,.06]);for(let i=0;i<3;i++)nut(g,'steel',[-.045+i*.04,.058,-.05+(i*7%3)*.05],.015,'y')}

// ---- ammunition ----
const round=(coat,band,print,tip,n=16)=>once(f=>{
  const nose=[0,.36,.7,1].map(t=>[.178-.114*t**1.9,1.075+.455*t])
  spin(f,coat,O,'y',[[.118,0],[.142,.012],[.171,.17],[.174,.2]],n,'<')
  spin(f,'copper',O,'y',[[.174,.198],[.1865,.21],[.1865,.244],[.18,.25],[.1865,.257],[.1865,.318],[.174,.33]],n)
  spin(f,coat,O,'y',[[.172,.33],[.178,.338],[.178,1.01]],n);spin(f,'bright',O,'y',[[.1812,1.01],[.1812,1.066],[.178,1.076]],n)
  spin(f,coat,O,'y',nose,n);spin(f,band,O,'y',[[.1793,1.082],[.1782,1.15]],n);spin(f,'steel',O,'y',[[.066,1.525],[.068,1.531],[.068,1.552],[.058,1.556]],12)
  spin(f,tip,O,'y',[[.057,1.55],[.057,1.584],[.05,1.592],[.047,1.64],[.037,1.652],[.02,1.722],[0,1.738]],12)
  for(const a of [0,PI])wrap(f,coat,print,[0,.72,0],.1786,a,.42,9)
})
const HE=round('olive','ochre','shell','brass'),AP=round('dark','white','slug','steel'),fine=round('olive','ochre','shell','brass',22)
// A shell on its side along x, its middle at p. `roll` brings the print to the front.
const lying=(f,what,p,roll=0,turn=O)=>what(f.at(p,turn).at([-.8,0,0],[0,0,-H]).at(O,[0,roll,0]))

function shellCart(f){
  for(const z of S)f.plate('ochre','z',[[-.86,.24],[.86,.24],[.92,.29],[.92,.33],[-.92,.33],[-.92,.29]],z*.24-.02,z*.24+.02,.006)
  for(const x of [-.86,-.3,.3,.86])block(f,'ochre',[x,.285,0],.07,.07,.46,.006)
  bar(f,'tread',[0,.335,0],1.62,.008,.44)
  for(const x of [-.55,.42]){
    const g=f.at([x,.62,0],right)
    g.plate('ochre','z',[[-.25,-.28],[.25,-.28],[.215,-.06],...arc(.198,-.42,-PI+.42,8),[-.215,-.06]],-.05,.05,.006)
    cut(g,'rubber',[...arc(.1985,-PI+.36,-.36,8),...arc(.183,-.36,-PI+.36,8)],-.056,.056)
    for(const s of S)for(const [u,v] of [[-.18,-.22],[.18,-.22],[0,-.24]])nut(g.at([0,0,s*.05],s>0?O:back),'steel',[u,v,0])
  }
  for(const s of S){
    rod(f,'iron',[s*.64,.17,-.3],[s*.64,.17,.3],.022)
    const g=f.at([s*.64,.17,0],[0,s>0?.38:0,0]);block(g,'dull',[0,.06,0],.12,.09,.36,.01)
    for(const z of S)wheel(g.at([0,0,z*.33],left),O,.17,.085,'pale',24,z)
  }
  const g=f.at([.94,.26,0],[0,.2,.5],[.9,.9,.9]);rod(g,'black',O,[.95,0,0],.021);rod(g,'black',[.95,0,-.17],[.95,0,.17],.019);for(const z of S)rod(g,'rubber',[.95,0,z*.06],[.95,0,z*.18],.025)
  block(f,'dull',[.95,.26,0],.1,.1,.12,.01)
  lying(f,fine,[0,.62,0],.55,back)
  for(const x of [-.28,.24]){strap(f,x,[[-.262,.33],[-.24,.46],...arc(.182,PI-.1,.1,10,0,.62),[.24,.46],[.262,.33]]);ratchet(f,[x,.5,.222],[-.16,0,0])}
  label(f,'ochre','plate',[-.62,.285,.2612],.13);label(f,'ochre','hazard',[.45,.285,.2612],.8,O,.05)
}

const extinguisher=once(f=>{
  spin(f,'red',O,'y',[[.07,0],[.082,.015],[.082,.4],[.066,.46],[.03,.485]],16);spin(f,'brass',[0,.48,0],'y',[[.028,0],[.022,.05],[.012,.052],[.012,.075]],8);block(f,'black',[.03,.56,0],.13,.014,.026,.003,[0,0,.2]);block(f,'black',[.035,.53,0],.11,.012,.024,.003,[0,0,-.08])
  cable(f,'rubber',[[-.02,.52,0],[-.1,.5,.02],[-.115,.36,.03],[-.105,.2,.03]],.012,{k:3});spin(f,'black',[-.105,.1,.03],'y',[[.026,-.04],[.013,.1]],8,'<');wrap(f,'red','flame',[0,.26,0],.0825,0,.09,6)
})
function tug(f){
  block(f,'iron',[0,.31,-.02],.72,.14,1.74,.012)
  for(const z of [-.6,.62])for(const s of S)wheel(f.at([s*.45,.21,z],[0,z>0?.24:0,0]),O,.21,.15,'pale',20,s)
  f.plate('ochre','x',[[-.92,.36],...arc(.25,PI-.6435,.6435,7,-.6,.21),[-.31,.36],[-.3,.46],[-.3,.8],[-.36,.85],[-.9,.85],[-.92,.82]],-.5,.5,.018)
  f.plate('ochre','x',[[.3,.36],...arc(.25,PI-.6435,.6435,7,.62,.21),[.93,.36],[.985,.5],[.965,.78],[.9,.92],[.78,.99],[.6,1.03],[.38,1.045],[.3,1]],-.5,.5,.05)
  bar(f,'tread',[0,.375,0],.86,.02,.66);for(const s of S)block(f,'ochre',[s*.465,.37,0],.07,.1,.62,.01)
  for(const s of S){
    // Louvres and lid of the battery box, and what is written on the side.
    const g=f.at([s*.5,0,-.6],turned(s));for(let i=0;i<5;i++){bar(g,'gap',[0,.565+i*.042,.0005],.42,.024,.004);bar(g,'ochre',[0,.58+i*.042,.006],.43,.004,.014,[.5,0,0])}
    bar(g,'gap',[0,.795,.0005],.6,.006,.004);label(f,'ochre','tug',[s*.5015,.72,.64],.34,turned(s));label(f,'ochre','volt',[s*.5015,.52,-.36],.07,turned(s))
    for(const [z,y] of [[.4,.9],[.36,.5],[-.86,.42]])nut(f.at([s*.5,y,z],turned(s)),'steel',O,.011)
    bar(f,'black',[s*.503,.93,.42],.012,.05,.09)
  }
  block(f,'black',[0,.905,-.52],.5,.1,.44,.03);block(f,'black',[0,1.14,-.75],.48,.38,.1,.035,[-.16,0,0]);tube(f,'black',[[-.44,.84,-.84],[-.44,1.3,-.86],[.44,1.3,-.86],[.44,.84,-.84]],.021,{n:8,round:.1})
  rod(f,'black',[.44,1.24,-.86],[.44,1.6,-.86],.016);spin(f,'black',[.44,1.6,-.86],'y',[[.05,-.01],[.07,.012],[.07,.03],[.055,.036]],14,'<>')
  const g=f.at([0,.94,.3],[-.5,PI,0]);block(g,'black',O,.72,.24,.05,.01);dial(g,[-.2,.03,.028],.042);dial(g,[-.09,.03,.028],.032);label(g,'black','keys',[.17,.03,.0265],.22);lamp(g,'green',[-.2,-.07,.026]);lamp(g,'amber',[-.16,-.07,.026])
  rod(f,'dull',[0,.86,.32],[0,1.1,.06],.022);const w=f.at([0,1.1,.055],[-.82,0,0]);tube(w,'black',circle(.185,18).map(([x,y])=>[x,y,0]),.015,{n:6,close:true});for(const a of [0,2.1,4.2])bar(w,'dull',[cos(a)*.09,sin(a)*.09,0],.18,.028,.008,[0,0,a]);spin(w,'black',O,'z',[[.045,-.02],[.04,.02]],12,'>')
  block(f,'rubber',[0,.38,.985],1.06,.15,.075,.024);label(f,'ochre','hazard',[0,.38,1.0235],.96,O,.06);block(f,'mug',[0,.845,.945],.25,.115,.012,.003,[-.42,0,0]);label(f,'mug','tug',[0,.8478,.951],.2,[-.42,0,0])
  // The grille between the lamps.
  const n=f.at([0,.66,.976],[-.07,0,0]);block(n,'black',O,.34,.17,.02,.006);for(let i=0;i<5;i++)bar(n,'dull',[0,-.06+i*.03,.012],.31,.012,.01,[-.5,0,0])
  for(const s of S){
    const l=f.at([s*.33,.68,.975],[-.06,0,0]);spin(l,'black',O,'z',[[.075,-.04],[.085,0],[.085,.035],[.074,.038],[.068,.016]],16);spin(l,'flood',[0,0,.014],'z',[[.068,0],[.05,.008],[0,.012]],14)
    lamp(f,'red1',[s*.38,.72,-.92],.028,back);lamp(f,'amber',[s*.44,.55,.985],.018)
  }
  block(f,'dull',[0,.4,-.95],.18,.18,.09,.012);for(const y of [.35,.45])block(f,'dull',[0,y,-1.03],.12,.022,.13,.004);rod(f,'bright',[0,.31,-1.05],[0,.53,-1.05],.014)
  extinguisher(f,[-.36,.85,-.4],[0,.5,0],[.62,.62,.62]);label(f,'paper','note',[.2,1.043,.54],.19,[-1.4,0,.14])
}

function wagon(f,load){
  for(const s of S)block(f,'ochre',[s*.61,.52,0],.05,.1,2.5,.006),block(f,'ochre',[0,.52,s*1.225],1.18,.1,.05,.006),block(f,'iron',[s*.33,.43,0],.07,.1,2.3,.006)
  bar(f,'tread',[0,.552,0],1.18,.016,2.42)
  for(const z of [-.82,.82]){
    const g=f.at([0,.18,z],[0,z>0?.2:0,0]);block(g,'dull',[0,.05,0],.7,.08,.12,.01);if(z>0)spin(g,'iron',[0,.13,0],'y',[[.26,0],[.26,.05]],14)
    for(const s of S)wheel(g,[s*.45,0,0],.18,.12,'pale',15,s)
    if(z>0){for(const s of S)rod(g,'ochre',[s*.24,.06,.06],[s*.03,.12,.92],.024,6);spin(g,'dull',[0,.12,.99],'y',[[.03,.016],[.03,-.016],[.062,-.016],[.062,.016],[.03,.016]],12)}
  }
  for(const s of S){
    for(const z of [-1,-.35,.35,1])bar(f,'ochre',[s*.645,.52,z],.026,.12,.075),nut(f.at([s*.658,.52,z],turned(s)),'steel',O,.012)
    label(f,'ochre','hazard',[0,.52,s*1.2515],1,s>0?O:back,.055);label(f,'ochre','plate',[s*.6362,.52,-.68],.15,turned(s))
    for(const x of S)lamp(f,'red1',[x*.54,.52,s*1.25],.014,s>0?O:back)
  }
  load(f)
}
function pile(f){
  const y=.56+.09+.178,t=.193,up=y+.312
  for(const z of [-.52,.5]){
    board(f,[0,.605,z],1.2,.09,.11);for(const s of S)board(f,[s*.555,.7,z],.09,.09,.1,[0,0,s*.5]);board(f,[0,y+.18,z],.8,.022,.09)
  }
  ;[[HE,-2*t,y,.03,2.6],[HE,0,y,-.02,.7],[AP,2*t,y,.01,.3],[HE,-t,up,-.03,.35],[HE,t,up,.05,H-.7]].forEach(([s,x,h,z,roll])=>lying(f,s,[x,h,z],roll,right))
  for(const z of [-.27,.26]){
    const over=[[-.62,.56],...arc(.183,PI,PI*.72,3,-2*t,y),...arc(.183,PI*.72,H,4,-t,up),...arc(.183,H,PI*.28,4,t,up),...arc(.183,PI*.28,0,3,2*t,y),[.62,.56]]
    strap(f.at([0,0,z],left),0,over,.05,'orange');ratchet(f,[.592,.7,z],right)
  }
}
function rack(f){
  const y=.56,Z=[-.62,0,.62]
  for(const x of S)for(const z of [-.98,.98])rod(f,'ochre',[x*.55,y,z],[x*.55,y+1.42,z],.024),block(f,'ochre',[x*.55,y+.01,z],.12,.02,.12,.004)
  for(const h of [.6,1.4])tube(f,'ochre',[[-.55,y+h,-.98],[.55,y+h,-.98],[.55,y+h,.98],[-.55,y+h,.98]],.02,{close:true,round:.05,n:6})
  for(const z of [-.31,.31])rod(f,'ochre',[-.55,y+.6,z],[.55,y+.6,z],.018,6);rod(f,'ochre',[0,y+.6,-.98],[0,y+.6,.98],.018,6)
  board(f,[0,y+.03,0],1.02,.055,1.86)
  let n=0
  for(const x of S)for(const z of Z){
    const g=f.at([x*.275,y+.055,z]);spin(g,'rubber',O,'y',[[.2,0],[.2,.045],[.15,.045],[.146,.002]],18,'>')
    if(n!==2&&n!==5)(n===3?AP:HE)(g,[0,.012,0],[0,x*H+n*.13-.2,0]);n++
  }
}
// One more on its end, on the lifting table that brings it up to a gun.
function shellJack(f){
  for(const s of S){block(f,'red',[s*.3,.13,.05],.09,.1,1.15,.01);wheel(f,[s*.3,.06,.56],.06,.07,'steel',12,s);castor(f,[s*.3,.13,-.46],.055,.6*s)}
  block(f,'red',[0,.15,-.42],.7,.12,.22,.012);block(f,'red',[0,.26,.12],.66,.05,.66,.008);bar(f,'rubber',[0,.288,.12],.6,.006,.6)
  for(const s of S)rod(f,'dull',[s*.24,.17,-.2],[s*.24,.24,.36],.022,6)
  tube(f,'black',[[-.2,.2,-.5],[-.2,1.05,-.72],[.2,1.05,-.72],[.2,.2,-.5]],.019,{round:.1});spin(f,'dull',[0,.2,-.42],'y',[[.05,0],[.05,.28],[.03,.29]],12,'>');rod(f,'black',[.0,.48,-.42],[.0,.7,-.62],.013,6)
  fine(f,[0,.292,.12],[0,.2,0]);wrap(f,'olive','todo',[0,.785,.12],.1786,.75,.24)
  for(const h of [.62,1.24]){spin(f,'ochre',[0,h,.12],'y',[[.1805,0],[.193,0],[.193,.05],[.1805,.05]],20);for(const s of S){tube(f,'ochre',[[s*.19,h+.025,.12],[s*.28,h+.025,.0],[s*.2,h+.025,-.56]],.014,{round:.05,n:6});block(f,'ochre',[s*.2,h+.025,.12],.05,.045,.05,.004)}}
  label(f,'red','plate',[0,.2,.4602],.16,O,.04);label(f,'red','hazard',[0,.255,.4512],.6,O,.03)
}
const missile=once(f=>{
  spin(f,'pale',O,'x',[[.095,-1.28],[.115,-1.24],[.122,-1.2],[.122,.92]],16);spin(f,'iron',[-1.28,0,0],'x',[[.0,.05],[.07,.0],[.095,0]].reverse(),16)
  spin(f,'ochre',O,'x',[[.1236,-.42],[.1236,-.36]],16);spin(f,'steel',O,'x',[[.122,.9],[.125,.905],[.125,.95],[.122,.955]],16);spin(f,'dark',O,'x',[[.122,.95],[.108,1.12],[.08,1.22],[.045,1.28],[0,1.3]].slice(0,2),16)
  for(let i=0;i<4;i++){const g=f.at(O,[PI/4+i*H,0,0]);cut(g,'dull',[[-1.26,.1],[-.98,.1],[-1.08,.3],[-1.26,.32]],-.006,.006);cut(g,'dull',[[.22,.1],[.56,.1],[.42,.22],[.26,.22]],-.005,.005)}
  spin(f,'red',O,'x',[[.124,1.02],[.126,1.03],[.118,1.17],[.09,1.27],[.05,1.33],[0,1.345]],16);strap(f.at([1.1,-.1,.03],[0,.5,0]),0,[[0,0],[.02,-.09],[.0,-.19],[.03,-.3]],.05,'red')
  const g=f.at(O,[-H,0,-H],[1,1,1]);wrap(g,'pale','slug',[0,.05,0],.1235,PI,.26,9)
})
function missileTrolley(f){
  for(const z of S)tube(f,'ochre',[[-1,.42,z*.3],[1,.42,z*.3]],.028);for(const x of [-.98,-.45,.45,.98])rod(f,'ochre',[x,.42,-.3],[x,.42,.3],.024,6)
  for(const x of [-.75,.75]){for(const z of S){rod(f,'ochre',[x,.42,z*.27],[x,.16,z*.27],.024,6);wheel(f.at([x,.16,z*.34],left),O,.16,.075,'pale',15,z)}rod(f,'iron',[x,.16,-.34],[x,.16,.34],.018,6)}
  for(const x of [-.6,.55]){block(f,'ochre',[x,.45,0],.08,.05,.66,.006);for(const z of S){cut(f.at([x,.59,z*.19],right),'rubber',[[-.14,-.12],[.14,-.12],[.14,-.03],...arc(.125,-.3,-PI+.3,7),[-.14,-.03]],-.035,.035)
    strap(f.at([0,0,z*.19]),x,[[-.128,.5],...arc(.126,PI,0,8,0,.59),[.128,.5]],.035,'dark')}}
  missile(f,[0,.59,.19]);missile(f,[-.05,.59,-.19],[.9,0,0])
  tube(f,'black',[[-1,.42,-.22],[-1.32,.78,-.22],[-1.32,.78,.22],[-1,.42,.22]],.018,{round:.07})
}

// ---- crates and pallets ----
const crate=print=>once(f=>{
  block(f,'olive',[0,.23,0],1.1,.44,.5,.006);block(f,'olive',[0,.468,0],1.14,.03,.55,.005)
  for(const z of S){for(const x of [-.46,.46])bar(f,'olive',[x,.23,z*.259],.1,.46,.02);for(const y of [.05,.41])bar(f,'olive',[0,y,z*.259],.82,.08,.018)}
  for(const x of S){for(const y of [.1,.36])bar(f,'olive',[x*.559,y,0],.02,.09,.5);tube(f,'wood',[[x*.565,.29,-.09],[x*.6,.23,-.05],[x*.6,.23,.05],[x*.565,.29,.09]],.011,{n:4})}
  for(const x of [-.28,.28])bar(f,'steel',[x,.43,.272],.045,.1,.012)
  label(f,'olive',print,[-.16,.23,.2506],.44);label(f,'olive','up',[.28,.225,.2506],.19);label(f,'olive',print,[0,.23,-.2506],.44,back)
})
const fuzes=crate('fuzes'),belts=crate('belts')
const pallet=once(f=>{
  for(const z of [-.36,0,.36])for(const x of [-.5,0,.5])bar(f,'wood',[x,.066,z],.14,.09,.1)
  for(const z of [-.36,0,.36])board(f,[0,.011,z],1.2,.022,.1);for(const x of [-.52,0,.52])board(f,[x,.122,0],.8,.02,.13,right)
  for(let i=0;i<6;i++)board(f,[0,.143,-.345+i*.138],1.2+(i%3)*.006,.022,.11,[0,.004*(i%2),0])
})
function strapped(f){
  pallet(f)
  ;[[fuzes,0,.155,-.0,.02],[belts,.01,.64,.0,-.03],[fuzes,-.02,1.125,.02,.05]].forEach(([c,x,y,z,a])=>c(f,[x,y,z],[0,a,0]))
  for(const x of [-.33,.35]){strap(f,x,[[-.36,.13],[-.3,.2],[-.29,1.62],[0,1.632],[.29,1.62],[.3,.2],[.36,.13]],.032,'rubber');block(f,'steel',[x,1.1,.3],.045,.06,.012,.003)}
  label(f,'olive','chalk',[.1,.87,.2512],.34)
}
// The sheet over an open pallet: it lies on the crates, breaks at their rim and hangs in folds. u and v go
// from hem to hem.
const COVER=[2.85,2.45],TOP=1.03,cover=(u,v)=>{
  const x=(u-.5)*COVER[0],z=(v-.5)*COVER[1],X=.6,Z=.42,ox=max(0,abs(x)-X),oz=max(0,abs(z)-Z),d=Math.hypot(ox,oz),a=Math.atan2(oz,ox)
  // How far along the hem this is, so that one fold follows the other round the corner.
  const s=oz===0?abs(z)*12:ox===0?Z*12+7+(X-abs(x))*12:Z*12+7*a/H,fold=min(1,d*2)*.042*sin(s)*(1+.5*sin(x*2.1+z*1.7)),down=d*.96,lies=max(0,down-TOP+.012)
  const out=d?(.035+.15*d)*min(1,d*7)+fold+lies:0
  return [Math.sign(x)*(min(abs(x),X)+out*cos(a)*(ox>0)),TOP-down+lies+.014*sin(x*5)*cos(z*6)*max(0,1-d*4),Math.sign(z)*(min(abs(z),Z)+out*sin(a))]
}
const PART=[.78,.76],flapOf=f=>sheet(f,'canvas',7,7,(u,v)=>cover(PART[0]+(1-PART[0])*u,PART[1]+(1-PART[1])*v),.005)
function covered(f){
  pallet(f);const [a,b]=PART;sheet(f,'canvas',28,17,(u,v)=>cover(u,v*b),0);sheet(f,'canvas',22,6,(u,v)=>cover(u*a,b+(1-b)*v),0)
  // The rope around it, a hand's width under the rim.
  const at=(x,z)=>{const p=cover(.5+x/COVER[0],.5+z/COVER[1]);return [p[0]*1.015,p[1],p[2]*1.02]},ring=[];for(const [x,z] of [[-.6,.72],[-.2,.72],[.2,.72],[.6,.72],[.9,.42],[.9,0],[.9,-.42],[.6,-.72],[.2,-.72],[-.2,-.72],[-.6,-.72],[-.9,-.42],[-.9,0],[-.9,.42]])ring.push(at(x,z))
  cable(f,'wire',ring,.008,{n:4,k:2,close:true})
}
function palletJack(f){
  for(const s of S)block(f,'orange',[s*.17,.11,.45],.16,.055,1.15,.008),cut(f.at([s*.17,.11,1.02]),'orange',shape(.1,.03),0,.06),wheel(f,[s*.17,.045,.86],.045,.07,'steel',12,s)
  block(f,'orange',[0,.2,-.16],.52,.24,.12,.014);spin(f,'dull',[0,.12,-.28],'y',[[.05,0],[.05,.3],[.035,.31],[.035,.36]],12,'>');for(const s of S)wheel(f,[s*.06,.085,-.28],.085,.05,'steel',14,s)
  const g=f.at([0,.3,-.3],[.34,0,0]);rod(g,'black',O,[0,.95,0],.018);tube(g,'black',[[0,.92,0],[-.13,1.0,0],[-.13,1.14,0],[.13,1.14,0],[.13,1.0,0],[0,.92,0]],.014,{round:.05,n:6});rod(g,'red',[0,.98,0],[.0,1.1,-.02],.009,5)
  label(f,'orange','lift',[0,.23,-.2212],.3,back,.08)
}

// ---- workshop ----
const FRONTS=[.075,.075,.075,.1,.12,.17]
function drawers(f,coat,open){
  const W=.74,D=.46;let y=.92
  for(const x of S)for(const z of S)castor(f,[x*.3,.135,z*.17],.052,x>0?.5:-.3)
  block(f,coat,[0,.53,0],W,.79,D,.012);bar(f,'gap',[0,.53,.225],W-.05,.74,.012);bar(f,'rubber',[0,.927,0],W-.05,.006,D-.05);bar(f,'iron',[0,.15,0],W-.06,.03,D-.06)
  tube(f,'chrome',[[W/2,.86,-.15],[W/2+.05,.86,-.15],[W/2+.05,.86,.15],[W/2,.86,.15]],.011,{round:.02,n:6})
  FRONTS.forEach((h,i)=>{
    const out=open[i]??0,g=f.at([0,y-h/2-.012,.225+out]);y-=h+.008
    block(g,coat,[0,0,.012],W-.06,h-.006,.02,.003);block(g,'chrome',[0,h/2-.014,.028],W-.08,.013,.014,.003)
    if(!out)return
    for(const s of S)bar(g,'dull',[s*(W/2-.045),-.006,-out/2],.006,h-.03,out),bar(g,'steel',[s*(W/2-.036),-.01,-out/2-.03],.01,.02,out)
    bar(g,'rubber',[0,-h/2+.018,-out/2],W-.09,.008,out)
    const t=g.at([0,-h/2+.023,-out/2])
    if(i%2===0)for(let k=0;k<7;k++)spanner(t,[-.24+k*.076,0,-.01],[0,H-.02*(k%3),0],[.72+k*.06,1,.8+k*.05])
    else{sockets(t,[-.12,0,-.08]);sockets(t,[-.12,0,-.03],O,[.9,.8,.9]);for(let k=0;k<4;k++)drivers[k%2](t,[.17+k*.043,0,0],[0,H+.03*k,0]);pliers(t,[-.17,0,.08],[0,.1,0]);pliers(t,[.02,0,.08],[0,-.05,0])}
  })
}
function redCabinet(f){
  drawers(f,'red',[0,.3,0,.2])
  spanner(f,[-.18,.93,.08],[0,.5,0],[1.3,1.3,1.3]);spanner(f,[-.13,.93,.11],[0,.2,0]);rag(f,[.17,.93,.04],[0,.7,0]);mug(f,[.27,.93,-.13],[0,2,0]);hammer(f,[-.05,.93,-.1],[0,.3,0]);sockets(f,[-.1,.93,-.17],[0,.04,0]);cans[0](f,[.1,.93,-.15])
  label(f,'red','shot',[-.3712,.62,.05],.1,[0,-H,0]);label(f.at([-.3712,.72,-.1],left),'red','badge',O,.1,[0,0,-.2]);label(f,'red','flame',[-.3712,.42,-.02],.07,left)
}
function locker(f){
  const W=1,D=.48,T=1.86
  for(const s of S)block(f,'grey',[s*(W/2-.01),T/2+.04,0],.02,T,D,.003);block(f,'grey',[0,T/2+.04,-D/2+.008],W,T,.016,.003);for(const y of [.06,T+.03])block(f,'grey',[0,y,0],W,.04,D,.006);block(f,'iron',[0,.02,0],W-.06,.04,D-.06)
  for(const y of [.5,.92,1.34])bar(f,'dull',[0,y,0],W-.04,.022,D-.04)
  const g=f.at([-W/2,T/2+.04,D/2+.01],[0,.0,0]);block(g,'grey',[W/4,0,0],W/2-.006,T-.06,.018,.004);vent(g,[W/4,.72,.01]);block(g,'black',[W/2-.05,0,.018],.02,.14,.02,.003);label(g,'grey','volt',[W/4,.36,.0095],.1);label(g,'grey','note',[W/4+.02,.02,.0095],.17,[0,0,.05])
  const h=f.at([W/2,T/2+.04,D/2+.01],[0,-1.95+PI,0]);block(h,'grey',[W/4,0,0],W/2-.006,T-.06,.018,.004);bar(h,'dull',[W/4,.3,.014],.36,.5,.006)
  for(let i=0;i<6;i++)spanner(h.at([.12+i*.05,.42,.018],[H,H,0]),O,O,[1+i*.12,1,1]);drivers[0](h.at([.14,.12,.016],[H,H,0]),O);drivers[1](h.at([.2,.12,.016],[H,H,0]),O);pliers(h.at([.3,.2,.018],[H,-H,0]),O)
  ;['blue','red','blue','ochre'].forEach((m,i)=>bin(f,m,[-.38+i*.2,.935,.02+(i%2)*.02]));for(let i=0;i<7;i++)cans[(i*5)%4](f,[-.42+i*.095,1.352,-.06+(i*7%5)*.03]);for(let i=0;i<3;i++)block(f,['wood','dark','ply'][i],[-.3+i*.3,.61-(i%2)*.03,0],.24,.2-(i%2)*.06,.3,.004)
  spin(f,'olive',[-.28,.08,.02],'y',[[.13,0],[.135,.01],[.135,.33],[.06,.38]],16,'>');coilOn(f,'hose',[.2,.1,.02],.13,.012,4,.026,6)
  block(f,'olive',[-.22,T+.13,-.02],.44,.16,.3,.008,[0,.1,0]);label(f.at([-.22,T+.13,-.02],[0,.1,0]),'olive','belts',[0,0,.1506],.26)
}
const vent=(f,[x,y,z],w=.26,n=6)=>{for(let i=0;i<n;i++)bar(f,'gap',[x,y-i*.028,z],w,.01,.003)}
const coilOn=(f,mat,p,R,r,turns,rise,n=5)=>tube(f,mat,coil(p,R,turns,rise),r,{n})

function vice(f){
  spin(f,'blue',O,'y',[[.085,0],[.085,.02],[.06,.03],[.05,.07]],16);f.plate('blue','x',[[-.13,.06],[.06,.06],[.07,.1],[.05,.13],[.05,.19],[0,.19],[-.03,.15],[-.13,.13]],-.045,.045,.01);block(f,'blue',[0,.1,.13],.07,.06,.2,.01)
  for(const z of [.03,.115])block(f,'blue',[0,.165,z+(z>.1?.02:-.02)],.15,.09,.035,.006),block(f,'bright',[0,.185,z],.15,.045,.012,.002)
  rod(f,'chrome',[0,.1,.2],[0,.1,.31],.013);rod(f,'chrome',[-.13,.1,.295],[.11,.1,.295],.0075,6);for(const x of [-.13,.11])spin(f,'chrome',[x,.1,.295],'x',[[.013,-.01],[.013,.01]],8,'<>');spin(f,'brass',[0,.2,.0725],'x',[[.02,-.12],[.034,-.119],[.034,-.03],[.024,-.025],[.024,.1]],14,'<>')
}
function bench(f){
  for(const x of S)for(const z of S)block(f,'grey',[x*.87,.49,z*.32],.055,.72,.055,.005),castor(f,[x*.87,.135,z*.32],.055,.4*x+z)
  for(const y of [.32,.8]){for(const z of S)block(f,'grey',[0,y,z*.32],1.7,.05,.035,.005);for(const x of S)block(f,'grey',[x*.87,y,0],.035,.05,.6,.005)}
  bar(f,'dull',[0,.35,0],1.72,.012,.62);for(let i=0;i<3;i++)board(f,[0,.868,-.255+i*.255],1.95,.055,.25);block(f,'steel',[0,.868,.388],1.95,.058,.012,.003)
  block(f,'grey',[0,.99,-.385],1.95,.19,.02,.004);block(f,'black',[.35,1,-.362],.5,.06,.03,.004);for(let i=0;i<4;i++)spin(f,'gap',[.18+i*.11,1,-.3465],'z',[[.018,0],[0,.001]],10)
  vice(f.at([-.7,.896,.2]))
  label(f,'paper','drawing',[.1,.8975,.09],.52,[-H,0,.09]);label(f,'paper','note',[-.25,.898,.17],.19,[-H,0,-.3]);mug(f,[.47,.896,.21],[0,-.8,0]);label(f,'ply','ring',[.6,.8972,.26],.1,flat);spanner(f,[.02,.899,.27],[0,.2,0]);drivers[0](f,[.24,.899,.29],[0,-.3,0])
  // A tray of bolts, a bearing that waits for its shaft, a grease gun.
  const t=f.at([-.32,.896,-.2],[0,.1,0]);bar(t,'dull',[0,.004,0],.3,.006,.2);for(const s of S)block(t,'dull',[0,.018,s*.1],.3,.034,.006,.002),block(t,'dull',[s*.15,.018,0],.006,.034,.2,.002);const r=lcg(5);for(let i=0;i<9;i++){const g=t.at([(r()-.5)*.24,.015,(r()-.5)*.15],[0,r()*3,r()<.5?0:H]);nut(g,'steel',O,.014,'y');if(i%2)rod(g,'steel',O,[0,.05,0],.007,5)}
  spin(f,'bright',[.36,.896,-.18],'y',[[.05,.045],[.05,0],[.062,0],[.064,.03],[.09,.03],[.092,0],[.105,0],[.105,.045],[.092,.045]],22);spin(f,'bright',[.36,.896,-.18],'y',[[.05,.045],[.064,.045],[.064,.03]],18)
  const q=f.at([-.02,.925,-.24],[0,-.15,0]);spin(q,'red',O,'x',[[.026,-.16],[.028,-.15],[.028,.1],[.02,.12]],12,'<>');rod(q,'steel',[.1,.01,0],[.22,.05,0],.006,5);tube(q,'black',[[.1,.02,0],[.05,.05,.03],[-.12,.05,.05]],.007,{n:5})
  rag(f,[.72,.897,.12],[0,.4,0]);cans[1](f,[.62,.896,-.27]);cans[3](f,[.52,.896,-.29])
  // The lamp on its two arms.
  const l=f.at([.84,.896,-.27]);spin(l,'black',O,'y',[[.09,0],[.09,.018],[.02,.03]],16,'>');rod(l,'black',[0,.02,0],[-.12,.42,.02],.008,6);rod(l,'black',[-.12,.42,.02],[-.42,.62,.2],.008,6);spin(l,'black',[-.12,.42,.02],'z',[[.02,-.015],[.02,.015]],8,'<>')
  const n=l.at([-.44,.6,.22],[.35,0,-.35]);spin(n,'black',O,'y',[[.085,-.11],[.09,-.11],[.045,0],[.03,.05]],14,'>');spin(n,'flood',[0,-.1,0],'y',[[0,.004],[.05,.012],[.082,.0]],12);cable(f,'black',[[.84,.9,-.27],[.8,.93,-.35],[.62,.96,-.34],[.54,1,-.35]],.004,{n:4,k:3})
  bin(f,'blue',[-.6,.356,.02]);bin(f,'blue',[-.42,.356,.04],[0,.06,0]);coilOn(f,'wire',[-.1,.37,0],.13,.009,5,.018)
}
// An ankle ram, as tall as a person, off its machine for new seals.
function actuator(f){
  for(const s of S){block(f,'ochre',[s*.44,.17,0],.07,.08,1.05,.008);for(const z of S)castor(f,[s*.44,.13,z*.44],.05,z+s*.4);for(const z of S)tube(f,'ochre',[[s*.44,.2,z*.46],[s*.38,.96,z*.06]],.028)
    block(f,'ochre',[s*.33,.98,0],.2,.1,.12,.01);for(const z of S)nut(f.at([s*.25,.98,z*.06],z>0?O:back),'steel',O,.018)}
  for(const z of S)block(f,'ochre',[0,.17,z*.44],.86,.07,.07,.008);board(f,[0,.225,0],.95,.05,.2);board(f,[0,.225,.24],.95,.05,.16);board(f,[0,.225,-.24],.95,.05,.16)
  const g=f.at([0,.25,0],[0,.5,.035]),eye=(y,r)=>{spin(g,'dull',[0,y,0],'x',[[r*.55,.08],[r*.55,-.08],[r*.94,-.08],[r,-.068],[r,.068],[r*.94,.08],[r*.55,.08]],20);spin(g,'brass',[0,y,0],'x',[[r*.4,.086],[r*.4,-.086],[r*.56,-.086],[r*.56,.086],[r*.4,.086]],16)}
  eye(.17,.165);block(g,'dull',[0,.33,0],.15,.12,.24,.02)
  spin(g,'pale',O,'y',[[.12,.36],[.2,.375],[.205,.385],[.205,.46],[.19,.475],[.19,1.05]],22,'<');spin(g,'dull',O,'y',[[.19,1.04],[.225,1.05],[.225,1.13],[.215,1.14],[.15,1.14],[.145,1.18],[.125,1.19]],22);for(let i=0;i<8;i++){const a=i*PI/4;nut(g,'steel',[cos(a)*.185,1.14,sin(a)*.185],.017,'y')}
  spin(g,'rubber',O,'y',[[.128,1.186],[.122,1.2],[.108,1.2]],22);spin(g,'chrome',O,'y',[[.105,1.18],[.105,1.42]],22);block(g,'dull',[0,1.47,0],.14,.12,.2,.02);eye(1.6,.145)
  // Two ports with their hoses cut off and capped, and the pressure bottle beside the barrel.
  for(const [y,a] of [[.55,.3],[.95,.3]]){const p=g.at([0,y,0],[0,a,0]);block(p,'dull',[0,0,.2],.08,.08,.05,.008);spin(p,'steel',[0,0,.22],'z',[[.026,0],[.026,.04]],6,'>');cable(p,'hose',[[0,0,.25],[.01,-.04,.32],[.03,-.17,.33],[.05,y>.6?-.34:-.2,.27]],.017,{n:7,k:4});spin(p,'red',[.052,y>.6?-.36:-.22,.262],'y',[[.02,-.03],[.024,.02]],8,'<')}
  spin(g,'blue',[-.24,.5,.08],'y',[[.02,0],[.058,.03],[.06,.05],[.06,.36],[.045,.41],[.02,.42]],14,'>');for(const y of [.6,.82])block(g,'steel',[-.21,y,.06],.14,.03,.13,.004)
  wrap(g,'pale','todo',[0,.8,0],.1906,-.35,.3);wrap(g,'pale','plate',[0,.65,0],.1906,.95,.12,5);wrap(g,'pale','hazard',[0,.52,0],.1906,0,1.1,18)
}
function armour(f){
  const g=f.at([0,.2,0],[-.2,0,0]),r=lcg(31),out=[[-1.15,.3],[-.88,0],[.92,0],[1.15,.24],[1.15,1.22],[.72,1.72],[-.78,1.72],[-1.15,1.4]]
  const blob=(x,y,a,b,k,n=40)=>Array.from({length:n},(_,i)=>{const t=i*2*PI/n,q=1+k*(.5*sin(t*3+1)+.35*sin(t*5)+.3*(r()-.5));return [x+cos(t)*a*q,y+sin(t)*b*q]})
  // Three layers, as cut: a steel back, a dark core, and the painted face in two panels with a step between them.
  g.plate('steel','z',out,-.09,-.045,.01,'plate');g.plate('gap','z',out.map(([x,y])=>[x*.985,.86+(y-.86)*.985]),-.05,-.02,.004,'core');g.plate('steel','z',out,-.026,.012,.012,'plate')
  g.plate('red','z',[[-1.1,.56],[1.1,.56],[1.1,1.2],[.69,1.67],[-.75,1.67],[-1.1,1.37]],.008,.05,.022);g.plate('red','z',[[-1.1,.32],[-.86,.05],[.9,.05],[1.1,.26],[1.1,.53],[-1.1,.53]],.008,.074,.026)
  g.plate('red','z',[[.86,.66],[1.02,.66],[1.02,1.16],[.86,1.34]],.045,.078,.014)
  for(const [x,y,z] of [[-.97,.38,.074],[-.78,.16,.074],[.8,.16,.074],[.98,.34,.074],[.94,.74,.078],[.94,1.1,.078],[.62,1.55,.05],[-.68,1.55,.05],[-.98,1.3,.05],[-.98,.68,.05]]){spin(g,'steel',[x,y,z],'z',[[.05,-.01],[.05,.004],[.03,.004],[.028,-.03]],12);spin(g,'gap',[x,y,z-.02],'z',[[.03,0],[0,.001]],8)}
  // Paint sanded back around a crack, bare metal inside that, and the weld that closes it.
  cut(g,'grey',blob(-.36,1.08,.45,.33,.1),.04,.0506);cut(g,'ground',blob(-.36,1.08,.39,.275,.13),.04,.0514);label(g,'ground','grind',[-.36,1.08,.052],.66)
  // A hit that did not go through.
  label(g,'red','scorch',[.5,.86,.0508],.52);cut(g,'gap',blob(.5,.86,.085,.07,.5,13),.03,.0514);cut(g,'steel',blob(.5,.86,.05,.045,.5,9),.03,.052);label(g,'red','twelve',[.42,1.36,.0508],.42);label(g,'red','plate',[-.8,.45,.0745],.17);label(g,'red','hazard',[.1,.13,.0745],1.3,O,.05)
  for(const x of [-.6,.6]){block(g,'dull',[x,.86,-.13],.1,1.5,.09,.01);tube(g,'steel',[[x-.06,1.7,-.06],[x-.05,1.83,-.06],[x+.05,1.83,-.06],[x+.06,1.7,-.06]],.016,{n:7,round:.05})}for(const y of [.4,1.3])block(g,'dull',[0,y,-.12],1.9,.09,.07,.01)
  for(const x of S){const s=f.at([x*.72,0,0]);tube(s,'dark',[[0,.04,.34],[0,.04,-.92]],.036,{n:7});tube(s,'dark',[[0,.04,.0],[0,1.6,-.4]],.036,{n:7});tube(s,'dark',[[0,.04,-.86],[0,1.12,-.31]],.03);block(s,'dark',[0,.13,.18],.1,.16,.05,.008);block(s,'wood',[0,.17,.03],.14,.07,.24,.004)}
  tube(f,'dark',[[-.72,.3,-.66],[.72,.3,-.66]],.026);tube(f,'dark',[[-.72,1.1,-.31],[.72,1.1,-.31]],.026)
}
const bottle=(coat,cap,print)=>once(f=>{
  spin(f,coat,O,'y',[[.1,0],[.115,.02],[.115,1.18]],18,'<');spin(f,cap,O,'y',[[.115,1.18],[.106,1.27],[.075,1.35],[.045,1.39],[.045,1.42]],18,'>');wrap(f,coat,print,[0,1,0],.1155,0,.2,7);wrap(f,coat,'flame',[0,.62,0],.1155,0,.08,5)
  spin(f,'brass',[0,1.42,0],'y',[[.022,0],[.022,.07],[.012,.08]],8);spin(f,'red',[0,1.5,0],'y',[[.035,0],[.04,.008],[.035,.02]],10,'<>');rod(f,'brass',[0,1.46,0],[0,1.46,.1],.013,6);spin(f,'brass',[0,1.46,.1],'z',[[.032,-.02],[.036,.02],[.02,.04]],12,'<>')
  for(const s of S)dial(f,[s*.05,1.5,.09],.028,[-.2,s*.35,0])
})
const oxygen=bottle('dark','white','oxygen'),acetylene=bottle('red','red','fuel')
function gas(f){
  oxygen(f,[-.13,.12,0],[0,.1,0]);acetylene(f,[.13,.12,0],[0,-.15,0],[1,.92,1])
  block(f,'blue',[0,.1,.02],.54,.03,.3,.006);tube(f,'blue',[[-.24,.1,-.16],[-.24,1.15,-.17],[-.2,1.3,-.34],[.2,1.3,-.34],[.24,1.15,-.17],[.24,.1,-.16]],.018,{round:.08});for(const y of [.4,.95])block(f,'blue',[0,y,-.15],.5,.05,.02,.004);rod(f,'iron',[-.33,.16,-.18],[.33,.16,-.18],.014,6);for(const s of S)wheel(f,[s*.33,.16,-.18],.16,.06,'pale',15,s)
  tube(f,'steel',[[-.25,.98,-.12],[-.24,.98,.08],[-.1,.98,.135],[.12,.98,.135],[.25,.98,.08],[.25,.98,-.12]],.006,{n:4,round:.05})
  // The twin hose, thrown over the handle in loops.
  for(const [m,o] of [['lead',0],['blue',.022]]){const loop=Array.from({length:30},(_,i)=>{const a=i*.66,k=i/29;return [.02+o+.05*sin(k*9),1.02-.02*cos(a*.3)+.27*cos(a)-.02*k,-.38-.03*k+.04*sin(a)+.24*sin(a)*.35]});tube(f,m,[[(o-.011)*12,1.6,.12],[(o-.011)*14,1.5,-.1],[.02+o,1.36,-.3],...loop,[.1+o,.5,-.42],[.22+o,.12,-.5],[.34+o,.012,-.42],[.5+o,.012,-.2]],.0085,{n:4})}
}
function workLight(f,{mat='cool',tilt=.32,height=2.05}={}){
  for(let i=0;i<3;i++){const a=i*2.094+.5;tube(f,'black',[[sin(a)*.05,.95,cos(a)*.05],[sin(a)*.58,.02,cos(a)*.58]],.014,{n:6});spin(f,'rubber',[sin(a)*.585,.02,cos(a)*.585],'y',[[.022,-.02],[.02,.03]],7,'<>');rod(f,'black',[0,.5,0],[sin(a)*.3,.5,cos(a)*.3],.007,4)}
  rod(f,'dull',[0,.4,0],[0,height,0],.018);spin(f,'black',[0,.95,0],'y',[[.034,-.05],[.034,.04]],10,'<>');rod(f,'black',[-.36,height,0],[.36,height,0],.016,6)
  for(const s of S){
    const g=f.at([s*.23,height+.02,.02],[tilt,s*.12,0]);block(g,'ochre',O,.36,.26,.07,.012);for(let i=0;i<7;i++)bar(g,'dark',[-.13+i*.044,0,-.055],.008,.22,.05);block(g,'black',[0,0,.036],.34,.24,.012,.004);for(const x of [-.095,0,.095])for(const y of [-.045,.045])spin(g,mat,[x,y,.0425],'z',[[.036,0],[.02,.006],[0,.008]],8)
    for(const x of [-.07,.07])rod(g,'steel',[x,-.12,.062],[x,.12,.062],.003,4);rod(g,'steel',[-.17,0,.062],[.17,0,.062],.003,4);tube(g,'black',[[-.19,-.02,0],[-.19,-.17,0],[.19,-.17,0],[.19,-.02,0]],.009,{n:5,round:.03})
  }
  cable(f,'wire',[[-.2,height-.1,-.05],[-.08,height-.5,-.03],[.03,height-.9,.03],[-.03,.7,.04],[.03,.3,-.05],[.0,.012,-.2]],.008,{n:5,k:4})
}

// ---- power ----
const DRUM=[[.29,0],[.29,.014],[.284,.285],[.293,.295],[.284,.306],[.284,.575],[.293,.585],[.284,.596],[.284,.858],[.291,.866],[.291,.88],[.276,.866]]
const drum=(coat,print='oil')=>once(f=>{
  spin(f,coat,O,'y',DRUM,18);spin(f,coat,[0,.864,0],'y',[[.276,0],[0,.001]],18);spin(f,'steel',[.17,.865,0],'y',[[.035,0],[.032,.016],[.02,.018]],8,'>');spin(f,'steel',[-.19,.865,.04],'y',[[.02,0],[.018,.012]],6,'>');wrap(f,coat,print,[0,.44,0],.2852,0,.24)
})
const drums=[drum('blue'),drum('black'),drum('olive')]
function bund(f,places){
  for(const s of S)block(f,'ochre',[s*.66,.13,0],.05,.26,1.37,.01),block(f,'ochre',[0,.13,s*.66],1.29,.26,.05,.01);bar(f,'gap',[0,.03,0],1.28,.05,1.28);bar(f,'grate',[0,.235,0],1.27,.03,1.27);label(f,'ochre','hazard',[0,.13,.6862],1.25,O,.075);label(f,'ochre','flame',[.5,.13,.6868],.15);label(f,'ochre','hazard',[.6862,.13,0],1.25,right,.075)
  places.forEach(([k,x,z,a])=>drums[k](f,[x,.25,z],[0,a,0]))
}
function pump(f){
  rod(f,'steel',[.17,1.1,0],[.17,1.5,0],.02);spin(f,'red',[.17,1.48,0],'z',[[.075,-.04],[.085,-.03],[.085,.03],[.075,.04]],16,'<>');rod(f,'steel',[.17,1.48,.04],[.17,1.48,.09],.01,6);block(f,'steel',[.23,1.52,.1],.16,.02,.012,.003,[0,0,.6]);rod(f,'black',[.3,1.565,.1],[.3,1.565,.2],.013,6)
  cable(f,'hose',[[.1,1.46,0],[-.02,1.45,.02],[-.06,1.3,.2],[-.02,.9,.42],[.05,.5,.52],[.1,.36,.5]],.015,{n:6})
}
// Wound cable: every turn is a bump on the profile.
const wound=(r,h,n,d=.014)=>Array.from({length:n*2+1},(_,i)=>[r+(i%2?d:0),-h/2+h*i/n/2])
function reel(f){
  for(const s of S){spin(f,'dark',[s*.2,.42,0],'x',[[.06,-.012],[.38,-.012],[.38,.012],[.06,.012]],24,'<>');spin(f,'steel',[s*.215,.42,0],'x',s>0?[[.07,0],[.07,.015]]:[[.07,-.015],[.07,0]],12,'<>');for(let i=0;i<4;i++)nut(f.at([s*.212,.42,0],[0,s*H,0]).at([cos(i*H+.4)*.25,sin(i*H+.4)*.25,0]),'steel',O,.013)}
  spin(f,'wire',[0,.42,0],'x',wound(.27,.374,9,.018),22)
  for(const s of S){tube(f,'blue',[[s*.29,.02,-.42],[s*.29,.44,0],[s*.29,.02,.42]],.02,{round:.06});rod(f,'blue',[s*.29,.02,-.44],[s*.29,.02,.44],.02,6)}for(const z of S)rod(f,'blue',[-.29,.02,z*.42],[.29,.02,z*.42],.016,6);rod(f,'steel',[-.34,.42,0],[.36,.42,0],.016)
  block(f,'black',[.36,.36,0],.02,.18,.03,.004);rod(f,'black',[.36,.28,0],[.45,.28,0],.012,6);spin(f,'red',[.1,.42,.3],'z',[[.035,-.06],[.04,.05],[.03,.06]],8,'<>')
}
const GUARD=.38
function generator(f){
  for(const z of S)block(f,'iron',[0,.27,z*.36],2.3,.1,.08,.008);for(const x of [-1,0,1])block(f,'iron',[x,.27,0],.08,.08,.7,.008)
  f.plate('grey','x',[[-.48,.32],[.48,.32],[.5,.36],[.5,1.2],[.37,1.4],[-.37,1.4],[-.5,1.2],[-.5,.36]],-1.02,.98,.02)
  // Radiator end: a deep ring with the fan inside, behind a guard of wire.
  const e=f.at([.98,.86,0],right);block(e,'grey',[0,0,.03],.92,.92,.07,.012);spin(e,'black',[0,0,.02],'z',[[0,.05],[GUARD-.02,.05],[GUARD,.055],[GUARD,.14],[GUARD+.03,.14],[GUARD+.035,.04]],28)
  for(const r of [.09,.19,.29])tube(e,'steel',circle(r,18).map(([x,y])=>[x,y,.15]),.0035,{n:4,close:true});for(let i=0;i<4;i++){const a=i*PI/4+.2;rod(e,'steel',[cos(a)*(GUARD+.01),sin(a)*(GUARD+.01),.155],[-cos(a)*(GUARD+.01),-sin(a)*(GUARD+.01),.155],.004,4)}label(e,'grey','volt',[.38,-.38,.0657],.1)
  for(const s of S){
    const g=f.at([0,0,s*.5],s>0?O:back);for(const x of [-.62,0]){const o=shape(.58,.72,.02);g.at([x,.78,0]).plate('grey','z',o,-.01,.012,.005);for(let i=0;i<(s>0?9:4);i++){bar(g,'gap',[x,.55+i*.045,.0125],.4,.022,.003);bar(g,'grey',[x,.567+i*.045,.02],.41,.005,.016,[.6,0,0])}block(g,'black',[x+.23,1.05,.02],.05,.09,.016,.004)}
  }
  const g=f.at([.62,.86,.5]);block(g,'black',[0,.06,.004],.5,.5,.02,.006);dial(g,[-.16,.2,.016],.05);dial(g,[-.03,.2,.016],.05);block(g,'screen',[.14,.2,.013],.15,.08,.008,.003);label(g,'black','keys',[0,.06,.0145],.42);lamp(g,'green',[-.18,-.04,.014],.013);lamp(g,'amber',[-.12,-.04,.014],.01);spin(g,'red',[.15,-.05,.014],'z',[[.02,0],[.02,.02],[.034,.024],[.03,.042]],12,'>')
  for(let i=0;i<4;i++){const s=g.at([-.18+i*.12,-.28,.0]);block(s,i<2?'blue':'red',[0,0,.02],.085,.09,.05,.008);spin(s,i<2?'blue':'red',[0,-.01,.045],'z',[[.034,0],[.034,.04],[.026,.042]],10,i===1?'>':'');spin(s,'gap',[0,-.01,.07],'z',[[.03,0],[0,.001]],8)}
  rod(f,'dull',[-.72,1.38,-.12],[-.72,1.72,-.12],.045,12);spin(f,'dull',[-.72,1.72,-.12],'y',[[.052,-.03],[.052,.0],[.04,.0],[.038,-.05]],12);block(f,'dull',[-.72,1.76,-.16],.11,.008,.11,.002,[.6,0,0])
  tube(f,'steel',[[-.08,1.4,0],[-.08,1.5,0],[.08,1.5,0],[.08,1.4,0]],.013,{round:.05});spin(f,'black',[.42,1.4,.12],'y',[[.05,0],[.05,.03],[.044,.036]],12,'>');label(f,'grey','oil',[-1.0212,.9,.2],.2,left)
  for(const s of S){const w=f.at([-.32,.23,s*.52],left);wheel(w,O,.23,.13,'pale',15,s);cut(f.at([-.32,.23,s*.52]),'black',[...arc(.29,PI-.15,.15,8),...arc(.265,.15,PI-.15,8)],-.075,.075)}
  tube(f,'iron',[[-1.05,.27,-.3],[-1.6,.3,0],[-1.05,.27,.3]],.026,{round:.05});rod(f,'dull',[-1.5,.02,0],[-1.5,.56,0],.022);block(f,'dull',[-1.5,.015,0],.16,.03,.16,.006);rod(f,'black',[-1.5,.56,0],[-1.38,.58,0],.012,6)
}
const hydraulics=f=>{
  for(const z of S)block(f,'iron',[0,.16,z*.32],1.3,.09,.07,.008);for(const x of S)for(const z of S)castor(f,[x*.55,.12,z*.32],.05,x+z);bar(f,'tread',[0,.21,0],1.28,.012,.7)
  block(f,'grey',[-.33,.47,0],.56,.5,.56,.02);block(f,'grey',[-.33,.735,0],.6,.03,.6,.006);spin(f,'black',[-.46,.75,.16],'y',[[.045,0],[.045,.05],[.035,.06]],12,'>');block(f,'glass',[-.52,.47,.284],.03,.26,.012,.003);label(f,'grey','oil',[-.27,.47,.2806],.2)
  // Motor with cooling ribs, bell housing and pump.
  const m=f.at([.3,.42,.12]);spin(m,'blue',O,'x',[[.06,-.24],[.135,-.23],...Array.from({length:10},(_,i)=>[i%2?.158:.135,-.2+i*.036]),[.135,.16],[.15,.17],[.15,.2],[.1,.21]],16,'<>');block(m,'blue',[-.02,.17,0],.16,.08,.13,.008);block(m,'dull',[0,-.16,0],.3,.05,.24,.006);spin(m,'dull',[-.27,0,0],'x',[[.09,-.08],[.09,.03]],12,'<>')
  const v=f.at([.28,.72,-.12]);block(v,'steel',O,.5,.14,.16,.008);for(let i=0;i<4;i++){const x=-.18+i*.12;rod(v,'black',[x,.07,.02],[x,.22,.02+(i===2?.09:.02)],.006,5);spin(v,i%2?'red':'black',[x,.235,.02+(i===2?.095:.022)],'y',[[.012,-.02],[.019,0],[.012,.018]],8,'<>');spin(v,'brass',[x,-.01,.08],'z',[[.02,0],[.02,.03]],6,'>')}
  for(const x of [-.14,.02,.18])dial(v,[x,.0,-.1],.045,back);rod(f,'iron',[.06,.2,-.12],[.06,.66,-.12],.02,6);rod(f,'iron',[.5,.2,-.12],[.5,.66,-.12],.02,6);for(const x of [-.14,.18])dial(f,[.28+x,.86,-.08],.05,[-.4,0,0]),rod(f,'brass',[.28+x,.78,-.1],[.28+x,.84,-.1],.008,5)
  tube(f,'steel',[[.02,.42,.12],[-.02,.62,.0],[.02,.72,-.12]],.014,{round:.06});tube(f,'steel',[[.08,.3,.2],[-.02,.3,.2]],.016)
  for(const x of S)tube(f,'black',[[x*.63,.2,-.3],[x*.63,.92,-.3],[x*.63,.92,.3],[x*.63,.2,.3]],.016,{round:.08,n:6})
  // Hoses hung over the frame.
  for(const [z,R] of [[-.12,.2],[.1,.17]])tube(f,'hose',Array.from({length:31},(_,i)=>{const a=i*.66+z*5;return [.66+.012*((i/13|0)%4)+.004*i/13,.68+cos(a)*R*(1+.1*sin(i*.13)),z+sin(a)*R*.62]}),.0135,{n:5})
}

// ---- lifts and stairs ----
function scissorLift(f,deck=2.35){
  block(f,'orange',[0,.33,0],2.3,.24,.92,.02);bar(f,'gap',[0,.455,0],2.2,.02,.8);for(const x of [-.8,.8])for(const z of S)wheel(f.at([x,.2,z*.43],left),O,.2,.13,'pale',15,z)
  for(const s of S){label(f,'orange','lift',[-.29*s,.34,s*.4615],.52,s>0?O:back);label(f,'orange','hazard',[.3*s,.34,s*.4615],.56,s>0?O:back,.06)}
  const n=3,y0=.52,rise=(deck-.1-y0)/n,half=.92
  for(let i=0;i<n;i++)for(const z of S){
    const a=y0+i*rise,b=a+rise,w=.38;for(const s of S){const p=[-s*half,a],q=[s*half,b],l=Math.hypot(q[0]-p[0],q[1]-p[1]);bar(f,'dull',[0,(a+b)/2,z*(w-(s>0?0:.05))],l,.085,.04,[0,0,s*Math.atan2(rise,2*half)])}
    spin(f,'steel',[0,(a+b)/2,z*w],'z',[[.035,-.09],[.035,.035]],10,'<>');for(const x of S)for(const y of i===n-1?[a,b]:[a])spin(f,'steel',[x*half,y,z*w],'z',[[.03,-.09],[.03,.035]],8,'<>')
  }
  for(let i=0;i<=n;i++)for(const x of S)rod(f,'dull',[x*half,y0+i*rise,-.34],[x*half,y0+i*rise,.34],.022,6)
  rod(f,'black',[-.7,y0+.05,0],[-.05,y0+rise*1.1,0],.06,10);rod(f,'chrome',[-.05,y0+rise*1.1,0],[.3,y0+rise*1.66,0],.038,10)
  block(f,'orange',[0,deck-.05,0],2.3,.1,.95,.01);bar(f,'tread',[0,deck+.002,0],2.24,.01,.9)
  for(const h of [.55,1.1])tube(f,'orange',[[-1.12,deck+h,-.45],[1.12,deck+h,-.45],[1.12,deck+h,.45],[-1.12,deck+h,.45]],.02,{close:true,round:.05,n:6});for(const x of [-1.12,-.38,.38,1.12])for(const z of S)rod(f,'orange',[x,deck,z*.45],[x,deck+1.1,z*.45],.02,6);for(const z of S)bar(f,'orange',[0,deck+.08,z*.45],2.24,.15,.008);for(const x of S)bar(f,'orange',[x*1.12,deck+.08,0],.008,.15,.9)
  const g=f.at([.95,deck+.98,.36],[-.3,0,0]);block(g,'black',O,.26,.2,.12,.012);label(g,'black','keys',[0,.02,.0612],.22);rod(g,'black',[.0,.1,.02],[.0,.19,.03],.009,5);spin(g,'red',[.09,-.06,.06],'z',[[.018,0],[.02,.02]],8,'>')
  block(f,'red',[-.5,deck+.11,-.1],.46,.2,.22,.008,[0,.2,0]);tube(f,'steel',[[-.62,deck+.21,-.12],[-.62,deck+.27,-.12],[-.38,deck+.27,-.08],[-.38,deck+.21,-.08]],.008,{n:5,round:.03})
  for(let i=0;i<5;i++)rod(f,'dull',[1.2,.42+i*.3,-.18],[1.2,.42+i*.3,.18],.011,5)
  cable(f,'wire',[[1.1,.33,-.42],[1.25,.2,-.5],[1.35,.02,-.6]],.009,{n:5,k:3})
}
function stairs(f){
  const n=9,rise=.24,run=.25,top=n*rise,W=.42
  for(let i=1;i<=n;i++)bar(f,'grate',[0,i*rise-.012,.02-(i-.5)*run+1.15],2*W,.024,.26),block(f,'ochre',[0,i*rise-.018,1.15-(i-1)*run+.02],2*W,.04,.014,.002)
  const z0=1.2,z1=1.2-n*run
  for(const s of S){
    cut(f.at([s*(W+.02),0,0],right),'ochre',[[-z0-.02,.02],[-z0+.2,.02],[-z1+.16,top-.2],[-z1+.9,top-.2],[-z1+.9,top],[-z1,top]].map(([a,b])=>[a,b]),-.015,.015)
    tube(f,'ochre',[[s*(W+.02),.24,z0-.05],[s*(W+.02),1.15,z0-.05],[s*(W+.02),top+1.1,z1],[s*(W+.02),top+1.1,z1-.86],[s*(W+.02),top,z1-.86]],.02,{round:.1});tube(f,'ochre',[[s*(W+.02),.72,z0-.05],[s*(W+.02),top+.56,z1],[s*(W+.02),top+.56,z1-.86]],.015,{round:.06,n:6})
    for(const k of [.33,.66])rod(f,'ochre',[s*(W+.02),top*k,z0+(z1-z0)*k],[s*(W+.02),top*k+1.12,z0+(z1-z0)*k],.016,6);rod(f,'ochre',[s*(W+.02),top,z1],[s*(W+.02),top+1.1,z1],.02,6)
    rod(f,'ochre',[s*(W+.02),.2,z1-.84],[s*(W+.02),top-.1,z1-.84],.026);rod(f,'ochre',[s*(W+.02),.3,z1-.82],[s*(W+.02),top-.35,z1+.1],.016,6);rod(f,'ochre',[s*(W+.02),.24,z1-.84],[s*(W+.02),.24,z0-.2],.02,6);wheel(f,[s*(W+.1),.15,z1-.84],.15,.07,'pale',16,s);wheel(f,[s*(W+.1),.1,z0-.32],.1,.06,'pale',14,s)
  }
  bar(f,'grate',[0,top-.012,z1-.43],2*W,.024,.84);rod(f,'ochre',[-W-.02,top+1.1,z1-.86],[W+.02,top+1.1,z1-.86],.02);rod(f,'ochre',[-W-.02,top+.56,z1-.86],[W+.02,top+.56,z1-.86],.015,6);bar(f,'ochre',[0,top+.07,z1-.86],2*W,.14,.01);label(f,'ochre','hazard',[0,.222,1.1775],.8,O,.036);rod(f,'ochre',[-W,.4,z1-.84],[W,.4,z1-.84],.018,6)
}
const axleStand=once(f=>{for(let i=0;i<3;i++){const a=i*2.094;tube(f,'red',[[0,.34,0],[sin(a)*.17,.01,cos(a)*.17]],.016,{n:6});rod(f,'red',[sin(a)*.12,.1,cos(a)*.12],[sin(a+2.094)*.12,.1,cos(a+2.094)*.12],.008,5)}spin(f,'red',[0,.26,0],'y',[[.034,0],[.034,.12]],10,'<>');rod(f,'steel',[0,.3,0],[0,.5,0],.022,8);block(f,'steel',[0,.51,0],.12,.03,.06,.006);rod(f,'steel',[-.05,.35,0],[.07,.35,0],.007,5)})

// ---- cones, chains, fire, coffee ----
const cone=once(f=>{block(f,'rubber',[0,.018,0],.38,.036,.38,.01);const r=y=>.135-.105*(y-.03)/.69;for(const [m,a,b] of [['cone',.03,.28],['band',.28,.42],['cone',.42,.5],['band',.5,.58],['cone',.58,.72]])spin(f,m,O,'y',[[r(a),a],[r(b),b]],12,b>.7?'>':'')})
const post=once(f=>{spin(f,'rubber',O,'y',[[.17,0],[.17,.03],[.05,.07]],14,'>');rod(f,'red',[0,.05,0],[0,.98,0],.022);spin(f,'white',O,'y',[[.0235,.55],[.0235,.75]],8);spin(f,'black',O,'y',[[.03,.96],[.034,1],[.02,1.02]],8,'>')})
const oval=mat=>once(f=>tube(f,mat,[[-.053,0,0],[-.03,.024,0],[.03,.024,0],[.053,0,0],[.03,-.024,0],[-.03,-.024,0]],.0068,{n:3,close:true})),links=[oval('red'),oval('white')]
function chain(f,a,b,sag=.22){
  const l=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.round(l*1.06/.09),yaw=Math.atan2(-(b[2]-a[2]),b[0]-a[0])
  for(let i=0;i<n;i++){const t=(i+.5)/n,y=a[1]+(b[1]-a[1])*t-sag*4*t*(1-t),slope=Math.atan2((b[1]-a[1])-sag*4*(1-2*t),l);links[(i>>2)%2](f.at([a[0]+(b[0]-a[0])*t,y,a[2]+(b[2]-a[2])*t],[0,yaw,0]).at(O,[0,0,slope]).at(O,[i%2?H:0,0,0]))}
}
function firePoint(f){
  for(const x of S)rod(f,'dark',[x*.5,0,-.05],[x*.5,2.05,-.05],.024),block(f,'dark',[x*.5,.02,0],.1,.04,.5,.006);block(f,'red',[0,.98,-.03],1.06,.9,.02,.006);block(f,'red',[0,.42,.08],1.06,.03,.3,.006);for(const x of [-.5,.5])block(f,'red',[x,.32,.08],.03,.2,.28,.005)
  block(f,'red',[0,1.76,-.02],.42,.6,.012,.004);label(f,'red','fire',[0,1.76,-.0125],.38);extinguisher(f,[-.33,.72,.08],[0,.2,0],[1.1,1.1,1.1]);extinguisher(f,[-.05,.72,.08],[0,-.1,0],[1.1,1.1,1.1]);for(const x of [-.33,-.05])block(f,'dark',[x,.7,.07],.2,.02,.18,.004)
  for(const x of [-.3,.02,.33]){spin(f,'red',[x,.435,.09],'y',[[.1,0],[.13,.24],[.135,.25],[.125,.25],[.12,.2]],14);spin(f,'canvas',[x,.62,.09],'y',[[.118,0],[0,.04]],10);tube(f,'steel',[[x-.13,.66,.09],[x-.09,.73,.15],[x+.09,.73,.15],[x+.13,.66,.09]],.005,{n:4})}
  spin(f,'red',[.34,1.18,-.02],'z',[[.1,0],[.1,.03],[.06,.06]],16,'>');spin(f,'black',[.34,.86,-.02],'z',[[.05,0],[.05,.04]],10,'>');lamp(f,'red1',[.34,.86,.02],.012)
}
function chair(f){
  for(const s of S){tube(f,'dull',[[s*.2,.012,.21],[s*.195,.44,.18],[s*.19,.45,-.17],[s*.185,.84,-.27]],.0115,{round:.05,n:6});tube(f,'dull',[[s*.2,.012,-.26],[s*.195,.43,-.12]],.0115,{n:6});for(const z of [.21,-.26])spin(f,'rubber',[s*.2,.012,z],'y',[[.015,-.012],[.015,.02]],6,'<')}
  rod(f,'dull',[-.195,.43,.12],[.195,.43,.12],.01,5);rod(f,'dull',[-.195,.25,-.2],[.195,.25,-.2],.008,5)
  sheet(f,'ply',6,5,(u,v)=>{const x=(u-.5)*.42,z=.21-v*.42;return [x,.462-.016*sin(u*PI)*sin(v*PI)-(v<.1?.012:0),z]},.012);sheet(f,'ply',6,3,(u,v)=>{const x=(u-.5)*.41;return [x,.64+v*.2,-.205-v*.05-.035*(1-(2*u-1)**2)]},.011)
}
// A jacket thrown over the back of the chair: a long outer side with two bright bands, a short inner one,
// a collar that stands open, and the sleeves.
function jacket(f){
  const at=out=>(u,v)=>{
    const x=(u-.5)*(.48+.05*sin(v*5)),t=v*1.08-.27,k=min(1,abs(t)*3),fold=k*(.02*sin(u*14+v*3)+.01*sin(u*19-v*5))
    return t<0?[x,.872+t+.016*cos(u*9),-.2+t*-.12+fold]:[x*(1+.16*t),.872-t*(1+.05*sin(u*8))+.012*cos(u*7),-.29-.05*sin(min(1,t*4)*H)-fold-out]
  },body=at(0),strip=at(.0065)
  sheet(f,'denim',16,12,body,.009);for(const v of [.66,.79])sheet(f,'band',14,1,(u,t)=>strip(u,v+t*.045),0)
  const collar=k=>(u,v)=>{const a=(u-.5)*2.5;return [sin(a)*(.115+.02*v),.862+.055*v-.03*sin(a)**2,-.215-cos(a)*(.075+.03*v)+k]}
  sheet(f,'denim',9,2,collar(0),.008);sheet(f,'lining',9,2,collar(.007),.004)
  for(const s of S)tube(f,'denim',[[s*.12,.822,-.26],[s*.225,.81,-.285],[s*.29,.7,-.31],[s*.31,.54,-.345+.03*s],[s*.28,.31,-.33+.05*s]],.048,{n:8,round:.08}),spin(f,'lining',[s*.278,.302,-.33+.05*s],'y',[[.036,0],[.046,.022]],8,'<')
}
function coffee(f){
  board(f,[0,.735,0],1.1,.024,.72,O,'ply');for(const z of S)block(f,'steel',[0,.735,z*.362],1.104,.028,.006,.002);for(const x of S)block(f,'steel',[x*.552,.735,0],.006,.028,.724,.002);block(f,'dull',[0,.708,0],1,.03,.62,.004);for(const x of S)for(const z of S)tube(f,'dull',[[x*.47,.7,z*.28],[x*.5,.015,z*.31]],.016,{n:7}),spin(f,'rubber',[x*.5,.012,z*.31],'y',[[.02,-.012],[.02,.02]],7,'<')
  const y=.7472;mug(f,[-.2,y,.1],[0,.6,0]);mug(f,[.25,y,-.14],[0,2.6,0]);label(f,'ply','ring',[-.06,y+.001,.2],.1,flat);label(f,'ply','ring',[-.03,y+.0013,.16],.1,[-H,0,2])
  // Vacuum flask, a small radio with its aerial out, the paper, and a hand of cards.
  spin(f,'steel',[.02,y,-.2],'y',[[.045,0],[.048,.01],[.048,.2],[.036,.235]],14);spin(f,'red',[.02,y+.235,-.2],'y',[[.038,0],[.034,.06]],12,'>');const r=f.at([-.38,y+.075,-.16],[0,.5,0]);block(r,'red',O,.26,.15,.07,.012);spin(r,'black',[-.06,0,.0355],'z',[[.05,0],[0,.004]],14);bar(r,'pale',[.07,.035,.036],.1,.03,.003);for(const x of [.045,.095])spin(r,'chrome',[x,-.03,.034],'z',[[.013,0],[.012,.014]],8,'>');tube(r,'chrome',[[.11,.075,-.02],[.24,.4,-.02]],.002,{n:4});tube(r,'black',[[-.1,.075,0],[-.1,.1,0],[.1,.1,0],[.1,.075,0]],.007,{n:5,round:.02})
  label(f,'paper','note',[.32,y+.0012,.12],.21,[-H,0,.5]);for(let i=0;i<5;i++)bar(f,'paper',[.02+i*.013,y+.001+i*.0005,.02+i*.004],.058,.0006,.088,[0,-.5+i*.2,0]);bar(f,'paper',[.14,y+.006,-.02],.06,.012,.09,[0,.3,0])
  chair(f.at([-.35,0,.72],[0,PI+.12,0]));const c=f.at([.62,0,-.62],[0,-.75,0]);chair(c);jacket(c)
}
// A cover over a cable that people and carts can cross.
const ramp=once(f=>{cut(f.at(O,right),'rubber',[[-.25,0],[.25,0],[.09,.05],[-.09,.05]],-.45,.45);bar(f,'ochre',[0,.05,0],.9,.01,.15);label(f,'ochre','hazard',[0,.0553,0],.88,flat,.12);for(const x of S)bar(f,'gap',[x*.449,.03,0],.004,.05,.3)})

// ---- things that move ----
// The lens of a beacon: dark amber, with one bright side that goes round.
function lens(f){
  const at=(r,h)=>(u,v)=>{const a=(u-.5)*h,t=v*H*.98;return [sin(a)*r*cos(t*.9),.012+.085*sin(t),cos(a)*r*cos(t*.9)]}
  spin(f,'glass',O,'y',[[.052,0],[.052,.03],[.046,.07],[.028,.092],[0,.098]],14);sheet(f,'amber',4,3,at(.0535,1.1),0)
}
function fan(f){spin(f,'iron',O,'z',[[.07,-.02],[.07,.02],[.03,.035]],12,'>');for(let i=0;i<7;i++)f.at(O,[0,0,i*2*PI/7]).at([.21,0,0],[.62,0,0]).plate('dull','z',[[-.15,-.04],[.14,-.075],[.15,.05],[-.15,.035]],-.003,.003,.001)}
// A hand lamp on its cable. The origin is where the cable goes over the rail.
const HANG=1.25
function handLamp(f){
  rod(f,'wire',[0,0,0],[0,-HANG,0],.007,5);spin(f,'black',[0,-HANG-.16,0],'y',[[.02,0],[.026,.02],[.024,.13],[.012,.17]],10,'<>')
  spin(f,'flood',[0,-HANG-.31,0],'y',[[0,0],[.022,.012],[.026,.09],[.018,.15]],10);for(let i=0;i<5;i++){const a=i*2*PI/5;tube(f,'steel',[[sin(a)*.03,-HANG-.15,cos(a)*.03],[sin(a)*.05,-HANG-.2,cos(a)*.05],[sin(a)*.048,-HANG-.3,cos(a)*.048],[0,-HANG-.35,0]],.0028,{n:3})}
  tube(f,'steel',circle(.051,12).map(([x,z])=>[x,-HANG-.25,z]),.0028,{n:3,close:true})
}

// ---- where everything stands ----
export function props(parent,{software=false}={}){
  const blocks=[],still=matter(),marks={}
  // A frame on the floor. w and d are what it takes up there, for people who walk.
  const stand=(f,x,z,yaw=0,w=0,d=0)=>{
    if(w){const c=abs(cos(yaw)),s=abs(sin(yaw)),u=(w*c+d*s)/2,v=(w*s+d*c)/2;blocks.push([x-u,z-v,x+u,z+v])}
    return f.at([x,0,z],[0,yaw,0])
  }
  // Where a point of a thing is in the hall, for a cable that runs to it.
  const hall=(f,p)=>new Vector3(...p).applyMatrix4(f.world).toArray()
  const corner=(name,draw)=>{const m=put(parent,cast(draw),[[O]],{material:still});m.name='prop '+name;return m}
  const mover=(name,draw,[x,y,z],yaw=0)=>{const m=put(parent,cast(draw),[[O]],{material:still,shadow:false});m.name='prop '+name;m.userData.still=false;m.rotation.order='YXZ';m.position.set(x,y,z);m.rotation.y=yaw;return m}
  // Shells, on the way from the pallets to the machines.
  corner('train',f=>{
    shellCart(stand(f,4.2,14.2,-.32,2,.75))
    const t=stand(f,-4.5,11.45,.2,1.1,2);tug(t);marks.beacon=hall(t,[.44,1.63,-.86])
    wagon(stand(f,-5.3,8.45,.24,1.3,2.6),pile);wagon(stand(f,-6.05,5.1,.18,1.3,2.6),rack);chock(f,[-5.72,0,3.98],[0,PI+.2,0]);chock(f,[-6.62,0,4.12],[0,PI+.1,0])
  })
  corner('ammunition',f=>{
    strapped(stand(f,-9.1,7.6,.12,1.3,.9));const c=stand(f,-11.3,8.1,-.2,1.6,1.3);covered(c);marks.cover=[c.matrix.elements[12],0,c.matrix.elements[14]]
    shellJack(stand(f,-7.3,13.4,.7,.8,1.2));missileTrolley(stand(f,-10.6,14.8,.5,2.8,1))
    const j=stand(f,-8.7,10.6,-2.9,1.2,1.6);palletJack(j.at([0,0,-.62]));pallet(j,[0,.02,0],right);fuzes(j,[.06,.18,.12],[0,H+.06,0])
    firePoint(stand(f,-12.6,4.1,1.45,1.2,.6))
  })
  corner('workshop',f=>{
    redCabinet(stand(f,5.7,11.6,-.35,.8,.6));bench(stand(f,9.2,13.4,-.12,2,.9));locker(stand(f,12.1,15.6,-1.2,1.1,.8));actuator(stand(f,9.9,9.6,.3,1.1,1.1))
    armour(stand(f,13.1,9.6,-1.05,2.4,1.3));gas(stand(f,12.6,12.4,-1.4,.8,.8));workLight(stand(f,11.2,7.9,.95,.9,.9))
    grinder(stand(f,11.5,9.9,-.4),O,[0,.6,0]);lay(f,'black',[[11.38,.05,9.98],[11.1,.012,10.3],[11.3,.012,11],[10.9,.012,11.6],[10.3,.012,12.2],[9.7,.012,12.75],[9.62,.5,13.0],[9.6,.98,13.06]],.006)
    lay(f,'wire',[[11.0,.012,7.8],[10.9,.012,8.6],[11.05,.012,9.6],[10.75,.012,10.9],[10.1,.012,11.9],[9.55,.012,12.7],[9.45,.4,13.02],[9.43,1,13.05]],.008);rag(f,[11.9,0,10.4],[0,1,0])
  })
  corner('coffee',f=>coffee(stand(f,9.4,18.9,.25,1.6,2)))
  corner('power',f=>{
    const g=stand(f,-8.5,-13.8,.55,2.7,1.2);generator(g);marks.fan=hall(g,[1.07,.86,0])
    const w=stand(f,-6.1,-12.6,.9,.8,.9);reel(w);const b=stand(f,-11.7,-15.3,.08,1.4,1.4);bund(b,[[0,-.31,-.31,.2],[1,.31,-.3,2],[0,-.3,.32,-.5]]);pump(b.at([-.3,0,.32]))
    const l=stand(f,-6.4,-15.7,-.9,.9,.9);workLight(l,{mat:'flood'});for(const [x,z,a] of [[-5.4,-11.6,0],[-5.2,-13.9,.4],[-5.35,-16.4,.9]])cone(f,[x,0,z],[0,a,0])
    // From the sockets to the reel, on under the ramps to the lift, and to the lamp.
    lay(f,'wire',[[.44,.57,.58],[.44,.4,.74],[.5,.05,.86],[.9,.012,1.0]].map(p=>hall(g,p)).concat([hall(w,[-.7,.012,.3]),hall(w,[-.3,.05,.5]),hall(w,[-.1,.3,.34])]),.009)
    lay(f,'wire',[hall(w,[.12,.2,-.2]),hall(w,[.2,.012,-.5]),[-6.0,.012,-13.7],[-5.3,.012,-14.5],[-4.8,.02,-14.6]],.009);lay(f,'black',[[.56,.57,.58],[.56,.38,.7],[.7,.03,.9]].map(p=>hall(g,p)).concat([[-7.2,.012,-14.9],hall(l,[.2,.012,.5]),hall(l,[0,.012,-.2])]),.007)
    for(let i=0;i<11;i++)ramp(f,[-4.6+i*.915,0,-14.6+.05*sin(i)],[0,.03*sin(i*2),0])
  })
  corner('lift',f=>{
    const q=stand(f,7.6,-14.4,.12,2.5,1.1);scissorLift(q);marks.lamp=hall(q,[-.72,2.52,.49]);const h=stand(f,11.7,-13.2,-.3,1.4,.9);hydraulics(h)
    lay(f,'wire',[[4.95,.02,-14.7],[5.6,.012,-14.9],[6.1,.012,-15.3],[7.4,.012,-15.6],[8.8,.012,-15.4],hall(q,[1.35,.012,-.6])],.009)
    for(const [i,z] of [[0,.1],[1,.24]])lay(f,'hose',[hall(h,[.1+i*.12,.71,.0]),hall(h,[.12+i*.14,.6,.34]),hall(h,[.2+i*.14,.03,.62]),[12.5-i*.1,.018,-11.9+z],[13.2,.018,-11.5+z],[13.9,.018,-11.2+z]],.017)
    const at=[[5.6,-12],[5.4,-14],[5.55,-16]];for(const [x,z] of at)post(f,[x,0,z]);for(let i=0;i<2;i++)chain(f,[at[i][0],.94,at[i][1]],[at[i+1][0],.94,at[i+1][1]])
    axleStand(f,[10.6,0,-15.6]);axleStand(f,[10.95,0,-15.9],[0,1,0]);chock(f,[10.2,0,-15.95],[0,.6,0])
  })
  corner('stairs',f=>{
    stairs(stand(f,-8.6,-33.8,-1.9,1.1,3.4));belts(stand(f,-6.3,-35.8,.2,1.2,.6));fuzes(f,[-6.28,.485,-35.78],[0,.28,0]);fuzes(f,[-6.0,0,-31.9],[0,.4,0]);cone(f,[-5.3,0,-33.6])
    bund(stand(f,10.8,-33.2,-.1,1.4,1.4),[[2,-.31,-.31,.2],[1,.31,-.3,2],[0,.32,.31,.9],[2,-.3,.32,-.5]]);drawers(stand(f,6.4,-32.2,-1.1,.8,.6),'blue',[]);cone(f,[5.4,0,-34.8])
  })
  const lensOf=mover('beacon',lens,marks.beacon),blades=mover('fan',f=>fan(f.at(O,right)),marks.fan,.55),lampOf=mover('lamp',handLamp,marks.lamp),flap=mover('cover',flapOf,marks.cover,-.2)
  // The free corner of the cover: how far each point is from the part that stays down.
  const place=flap.geometry.attributes.position,rest=place.array.slice(),far=Float32Array.from({length:place.count},(_,i)=>{const d=TOP-rest[i*3+1];return min(1,max(0,d-.2)/.8)**2})
  flap.geometry.deleteAttribute('normal')   // the packed ones are too coarse to be worked out again
  let time=0,lift=-1
  return {blocks,update(dt){
    time+=dt;lensOf.rotation.y=time*4.4%(2*PI);blades.rotation.x=-time*13%(2*PI)
    const sway=.022+.014*sin(time*.19);lampOf.rotation.set(sway*sin(time*2.6),0,sway*.7*sin(time*2.51+1))
    // A draught along the floor, now and then.
    const wind=max(0,sin(time*.37)+sin(time*.83+1)-.95),to=wind*(.75+.25*sin(time*7.3));if(abs(to-lift)<.002)return
    lift=to
    for(let i=0;i<place.count;i++){const k=far[i]*lift,o=i*3;place.setXYZ(i,rest[o]+k*(.16+.03*sin(time*9+rest[o+2]*9)),rest[o+1]+k*.34,rest[o+2]+k*(.2+.03*sin(time*8+rest[o]*8)))}
    place.needsUpdate=true;flap.geometry.computeVertexNormals()
  }}
}
