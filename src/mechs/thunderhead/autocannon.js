// Thunderhead's autocannon, as a gun that any mech can carry: two barrels one above the other, a drum on
// top and a belt that comes in from the elbow. The format is in src/arsenal/README.md
import {O, PI, shape} from '../../mech/forge.js'
import {Shell, slab, fit as inset, edges} from '../../mech/plating.js'
import {box, pins, chute, eye, grab} from './kit.js'

// The line of the gun: half way between the barrels. REAR is where they enter the receiver, TIP the muzzles.
const X=-.82, REAR=1.12, TIP=3.62, SPREAD=.2
const DRUM=[X+.02,.84,-.66]

function body(f,fit){
  // Shoe and saddle. The claws of the coupling close over the shoe, so nothing else is near it.
  f.pad('dark',[-.1,0,0],.2,.66,.88,.05,.02)
  f.pad('graphite',[-.33,0,0],.3,.36,.8,.05,.02)
  for(const z of [-.62,.66]){f.pad('mid',[-.4,0,z],.2,.5,.16,.04,.014)}
  const g=f.at([X,0,0]),B=box(.35,-.46,.46,.14)
  const h=new Shell('z',[[-1.56,inset(B,.8)],[-1.36,B],[.94,B],[REAR,inset(B,.84)]]),e=edges(h)
  h.piece(g,'graphite',-1.56,-.3,{bevel:.034}).piece(g,'light',-.25,REAR,{bevel:.036})
  // Outer side: ejection port with a deflector, stencils, and a hatch for the crew.
  const out=h.on(g,e.in,.36,.5)
  out.panel('armor',[[-.56,-.24],[-.56,.14],[-.44,.26],[.56,.26],[.56,-.14],[.44,-.26]],-.05,.036,.024,.028,.01)
  out.pad('gap',[-.24,.03,.04],.4,.24,.03,.04,.005);out.at([-.24,.0,.045],[0,PI/2,0]).turn('brass',O,'z',[[.02,-.15],[.07,-.15],[.075,-.13],[.075,.08],[.05,.13],[.02,.15]],16)
  slab(out.at([-.24,.2,.13],[.7,0,0]),'mid',[[-.24,-.09],[-.24,.09],[.24,.09],[.24,-.09]],{t:.03,c:.012,under:null})
  out.slash(.22,.02,.036,.05,.24,'ivory',3);out.warning([.36,-.16,.036],1.2,'ivory');pins(out,[[-.48,.17],[.48,.17],[-.48,-.17],[.36,-.2]],.036,.022)
  const rear=h.on(g,e.in,-.82,.5);rear.grille(O,.62,.46,5,'mid',.06);grab(rear,[.46,-.22,.1],[.46,.22,.1])
  for(const k of [e.in,e.up,e.down])h.rivets(g,k,-.12,[.12,.88],.026).rivets(g,k,.82,[.12,.88],.026).rivets(g,k,-1.24,[.12,.88],.026)
  h.on(g,e.down,.34,.5).grille(O,.4,.7,5,'mid',.05)
  // Sight on the front of the roof, and the eye that a crane hooks on to.
  const u=h.on(g,e.up,.5,.5);u.pad('mid',[0,0,.04],.36,.72,.1,.05,.014);eye(u.at([0,-.18,.09]),1.2)
  const q=g.at([0,.64,.86]);q.pad('graphite',O,.24,.24,.34,.05,.014);q.lens([0,0,.175],.08);q.pad('mid',[0,.15,.06],.3,.04,.5,.012,.006)
  // Front plate that the barrels run through.
  g.pad('mid',[0,0,REAR+.04],.62,.86,.16,.12,.018)
  for(const y of [-SPREAD,SPREAD]){g.disk('bronze',[0,y,REAR+.14],'z',.19,.08,.012,28);g.disk('dark',[0,y,REAR+.2],'z',.175,.08,.012,28)}
  // Drum.
  const d=f.at(DRUM);d.disk('graphite',O,'x',.5,.56,.045,40);d.disk('light',O,'x',.52,.22,.024,40)
  for(const k of [-1,1])d.face([k*.29,0,0],'x',k).hub(O,.32,'mid',8)
  for(let i=0;i<9;i++){const a=.1+i*.32;d.at([0,.505*Math.sin(a),.505*Math.cos(a)],[-a,0,0]).pad(i%2?'bronze':'mid',O,.32,.1,.05,.015,.006)}
  f.hull('mid','y',[[.42,DRUM[0],DRUM[2],.42,.6,.08],[.6,DRUM[0],DRUM[2],.36,.44,.07]],.016)
  if(!fit)return chute(f,[[DRUM[0]+.26,DRUM[1]+.1,DRUM[2]-.2],[-.36,.86,-1.2],[-.42,.3,-1.5],[-.48,-.2,-1.5]],9)
  // The belt from the elbow, and a spade grip that the fist closes round.
  const [a,b,c]=fit.feed
  chute(f,[[a-.02,b,c],[a-.26,b,c-.06],[-.34,b+.18,c-.32],[-.42,.62,c-.34],[DRUM[0]+.24,DRUM[1]+.12,DRUM[2]-.24]],12,.28,.14)
  f.disk('dark',[a-.03,b,c],'x',.17,.1,.014,24)
  const [x,y,z]=fit.grip,tall=.68
  f.link('frame',[x,y-tall,z],[x,y+tall,z],.08,.01,20)
  for(const k of [-1,1]){
    const at=y+k*tall
    f.hull('graphite','x',[[x-.14,z,at,.24,.12,.04],[x+.12,z,at,.24,.12,.04]],.014)
    f.hull('mid','x',[[X+.3,z-.36,k*.36,.36,.12,.03],[-.3,z-.3,k*.5,.34,.12,.03],[x-.1,z,at,.2,.11,.03]],.014)
  }
}

function barrels(f){
  const g=f.at([X,0,0])
  for(const y of [-SPREAD,SPREAD]){
    const b=g.at([0,y,0])
    b.turn('frame',O,'z',[[.08,REAR-.3],[.13,REAR-.28],[.13,REAR+1.18],[.108,REAR+1.26],[.1,TIP-.44],[.12,TIP-.42],[.185,TIP-.07],[.185,TIP],[.135,TIP],[.1,TIP-.2],[.07,TIP-.2]],26)
    // Recoil spring round the root of each barrel.
    if(!f.crowd)for(let i=0;i<7;i++)b.disk(i%2?'nickel':'dark',[0,0,REAR+.3+i*.105],'z',.165,.055,.01,24)
    b.disk('mid',[0,0,REAR+1.08],'z',.17,.1,.014,24)
    b.disk('bore',[0,0,TIP-.19],'z',.104,.02,.004,20);b.disk('scorched',[0,0,TIP-.04],'z',.19,.05,.01,26)
    if(!f.crowd)for(let i=0;i<4;i++)b.disk('dark',[0,0,TIP-.62-i*.09],'z',.122,.04,.008,20)
  }
  for(const z of [REAR+1.36,TIP-.56])g.pad('graphite',[0,0,z],.28,.72,.12,.07,.014)
  // A heat shield with slots over both barrels.
  for(const k of [-1,1]){const s=g.at([k*.17,0,REAR+1.78],[0,k*PI/2,0]);s.plate('armor','z',shape(.62,.6,.06),-.02,.012,.006);for(let i=0;i<4;i++)s.pad('gap',[-.21+i*.14,0,.013],.06,.42,.008,.026,.002)}
}

export default {
  id:'autocannon',name:'Autocannon',good:'Never stops, and never runs dry.',cost:'Each hit is small.',family:'stream',shots:null,kick:1.5,mass:5,hp:170,
  finishes:{
    light:[0x675d47,.22,.6],armor:[0x423a2e,.28,.58],ivory:[0xa89e85,.1,.62],mid:[0x55514a,.5,.46],frame:[0x3f3d3c,.62,.42],graphite:[0x35342f,.5,.46],dark:[0x292724,.53,.44],
    brass:[0xa87f3c,.82,.33],scorched:[0x2b2533,.8,.36],bore:[0x040405,.1,.95]
  },
  weapon:{kind:'shell',damage:7.6,cooldown:.9,burst:4,gap:.11,speed:200,range:110,heat:10,spread:.008,kick:.12},
  muzzle:[SPREAD,-SPREAD].map(y=>[X,y,TIP]),
  tip:'barrels',
  joints:{barrels:{at:[X,0,REAR],move:{z:{recoil:-.3}}}},
  parts:{
    body:{draw:body,hit:[{box:[[X,.2,-.22],[.8,1.4,2.7]]}]},
    barrels:{joint:'barrels',draw:barrels,hit:[{capsule:[[X,0,REAR],[X,0,TIP-.1]],r:.3}]}
  }
}
