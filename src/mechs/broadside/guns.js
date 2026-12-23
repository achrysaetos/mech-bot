import {O, shape} from '../../mech/forge.js'
import {Shell, slab, fit, oct, mirrorX, edges} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {boss, text} from './trim.js'

const PI=Math.PI
const around=(n,draw,from=0)=>{for(let i=0;i<n;i++)draw(from+i*2*PI/n,i)}

// Rotary cannon. The muzzle points along -y and +z is the top of the gun. The origin is on the
// barrels' axis, beside the elbow. +x is outboard. The one that is held comes without the cradle and
// the drum.
export const MUZZLE=5.1
export function cannon(f,{held=false}={}){
  // Cradle to the forearm.
  if(!held)for(const y of [-1.02,.22]){
    f.hull('dark','x',[[-.98,.02,y,.86,.3,.08],[-.62,.02,y,.86,.3,.08],[-.4,.02,y,1.02,.36,.1]],.024)
    f.pad('mid',[-.74,y,.02],.2,.2,1.06,.05,.012);for(const z of [-.4,.4])f.disk('bronze',[-.74,y,.02+z*1.2],'y',.07,.26,.01,18)
  }
  // Receiver.
  const box=new Shell('y',[[-1.2,oct(.5,.52,-.52,.17)],[-.98,oct(.6,.64,-.62,.2)],[.5,oct(.6,.64,-.62,.2)],[.86,oct(.44,.5,-.46,.16)]])
  box.piece(f,'graphite',-1.2,-.76,{bevel:.03}).band(f,'white',-.742,-.668,-.01,.006).piece(f,'light',-.65,.36,{bevel:.04}).piece(f,'graphite',.4,.86,{bevel:.03})
  const e=edges(box),out=box.on(f,e.out,-.14,.5)
  out.panel('armor',[[-.34,-.4],[-.34,.28],[-.22,.4],[.34,.4],[.34,-.28],[.22,-.4]],-.05,.04,.024,.03,.01)
  out.grille([0,.1,.04],.46,.4,5,'mid',.06);out.slash(-.13,-.26,.04,.05,.14,'ivory',3);pin(out,[[-.27,-.32],[.27,.32]],.04,.022)
  const top=box.on(f,e.up,-.14,.5)
  top.panel('mid',[[-.3,-.4],[-.34,.3],[-.24,.4],[.24,.4],[.34,.3],[.3,-.4]],-.05,.04,.024,.03,.01);top.grille([0,-.06,.04],.4,.46,5,'frame',.06);pin(top,[[-.25,.31],[.25,.31]],.04,.022)
  const under=box.on(f,e.down,-.14,.5);under.panel('armor',shape(.62,.76,.12),-.05,.035,.024,.028,.01);under.grille([0,0,.035],.4,.5,5,'mid',.06)
  for(const k of [e.upout,e.downout,e.upin]){box.rivets(f,k,-.52,[.5],.028).rivets(f,k,.24,[.5],.028).rivets(f,k,-.88,[.5],.03)}
  text(box.on(f,e.upout,-.14,.5)).warning([-.02,0,0],1.4,'ivory')
  for(const k of [e.out,e.up,e.down])box.rivets(f,k,-.9,[.16,.84],.028).rivets(f,k,.52,[.2,.8],.023)
  // Drive ring in front of the receiver.
  f.disk('frame',[0,-1.26,0],'y',.52,.16,.03,40);f.disk('dark',[0,-1.38,0],'y',.45,.14,.02,40)
  if(!f.lite)around(14,(a,i)=>f.at([.47*Math.cos(a),-1.38,.47*Math.sin(a)],[0,PI/2-a,0]).pad(i%2?'mid':'frame',O,.12,.13,.08,.02,.006))
  // Front bearing on two rails, so the barrels run in a cage.
  f.hoop('frame',[0,-3.06,0],'y',.6,.475,.2,.02,40);f.hoop('bronze',[0,-3.06,0],'y',.5,.465,.26,.008,40);f.hoop('nickel',[0,-3.18,0],'y',.57,.5,.05,.008,40)
  around(8,a=>f.at([.6*Math.cos(a),-3.06,.6*Math.sin(a)],[0,PI/2-a,0]).bolt(0,0,-.004,.034),PI/8)
  for(const a of [-.32,PI+.32]){const q=f.at([.565*Math.cos(a),-2.12,.565*Math.sin(a)],[0,PI/2-a,0]);q.pad('dark',O,.15,2.0,.12,.03,.01);for(let i=0;i<3;i++)q.pad('mid',[0,-.62+i*.62,.05],.2,.12,.07,.03,.008)}
  // Three-sided heat shield over the barrels.
  for(const [a,w,m] of [[0,.44,'light'],[-1,.4,'armor'],[1,.4,'armor']]){
    const q=f.at([.62*Math.sin(a*PI/4),-2.12,.62*Math.cos(a*PI/4)],[0,a*PI/4,0]),h=a?.72:.84
    slab(q,m,[[-w/2,-h+.1],[-w/2,h-.1],[-w/2+.1,h],[w/2-.1,h],[w/2,h-.1],[w/2,-h+.1],[w/2-.1,-h],[-w/2+.1,-h]],{t:.09,c:.03,back:.02})
    for(let i=0;i<4;i++)q.pad('gap',[0,.36-i*.2,0],w*.52,.09,.016,.03,.004)
    pin(q,[[0,h-.14],[0,-h+.14]],0,.026)
  }
  if(held)return
  drum(f.at([.02,1.5,-.16]))
  // Feed chute from the drum down onto the receiver, with the rounds showing through its face.
  f.hull('graphite','y',[[.16,.02,.63,.44,.12,.04],[.36,.02,.7,.58,.32,.07],[1.3,.02,.7,.58,.32,.07],[1.66,.02,.6,.5,.28,.06],[1.92,.02,.44,.44,.16,.05]],.018)
  const feed=f.at([.02,.83,.86]);feed.pad('gap',O,.4,.86,.02,.05,.005);feed.border('mid',shape(.5,.98,.08),-.02,.04,.05,.01)
  for(let i=0;i<5;i++)feed.at([0,-.33+i*.165,0]).disk('bronze',O,'x',.052,.37,.012,12)
  f.hose('rubber',[[-.36,.7,-.38],[-.52,.98,-.66],[-.92,.86,-.72],[-1.1,.4,-.6],[-1.14,.02,-.5]],.07);f.hose('bronze',[[-.34,.72,.3],[-.5,.9,.42],[-.68,.72,.44],[-.72,.28,.36]],.045)
}
// Ammunition drum on a cross axis, half under armour with the rounds showing.
function drum(f){
  f.disk('dark',O,'x',.66,.84,.03,44)
  for(const k of [-1,1]){
    f.disk('graphite',[k*.38,0,0],'x',.76,.16,.03,44)
    const c=f.face([k*.46,0,0],'x',k)
    if(k<0){boss(c,O,.34);continue}
    c.hoop('mid',[0,0,.02],'z',.7,.56,.07,.014,44);c.hub([0,0,.03],.3,'mid',6)
    around(6,a=>{const q=c.at(O,[0,0,a]);q.pad('frame',[.43,0,.03],.28,.13,.07,.03,.01);q.bolt(.63,0,.055,.032)})
    around(6,a=>c.at(O,[0,0,a]).pad('gap',[.43,0,.004],.17,.2,.02,.05,.004),PI/6)
  }
  around(f.lite?12:20,(a,i)=>f.at([0,.7*Math.sin(a),.7*Math.cos(a)],[-a,0,0]).pad(i%4?'bronze':'mid',O,.52,.13,.14,.03,.01))
  // Armour over the rear.
  for(let i=0;i<4;i++){
    const a=1.36+i*.62,q=f.at([0,.86*Math.sin(a),.86*Math.cos(a)],[-a,0,0])
    slab(q,i%3?'light':'armor',shape(.94,.53,.1),{t:.12,c:.045,back:.03})
    if(i%3){q.panel('armor',shape(.6,.3,.07),-.04,.025,.018,.02,.007);if(i===1)q.slash(-.13,0,.025,.05,.15,'ivory',3);else q.grille([0,0,.025],.42,.2,3,'mid',.045)}
    pin(q,[[-.37,.0],[.37,.0]],0,.026)
  }
}
// The six barrels turn on their own joint.
export function barrels(f){
  f.link('frame',[0,-1.34,0],[0,-4.5,0],.13,.01,24)
  around(6,a=>{
    const b=f.at([.27*Math.cos(a),0,.27*Math.sin(a)])
    b.turn('frame',O,'y',f.lite?[[.108,-5.02],[.118,-4.6],[.09,-4.55],[.09,-1.96],[.116,-1.42]]:[[.06,-5.02],[.104,-5.02],[.118,-4.99],[.118,-4.6],[.09,-4.55],[.09,-2.0],[.116,-1.92],[.116,-1.42],[.06,-1.42]],f.lite?10:20)
    b.disk('gap',[0,-5.022,0],'y',.066,.012,.003,16)
    if(f.lite)return
    for(const y of [-4.72,-4.86])b.disk('dark',[0,y,0],'y',.124,.045,.008,20)
    for(const y of [-2.12,-2.28])b.disk('bronze',[0,y,0],'y',.102,.06,.01,20)
  })
  for(const [y,l,m] of [[-1.78,.16,'dark'],[-3.06,.2,'dark'],[-4.34,.18,'dark']]){
    f.disk(m,[0,y,0],'y',.44,l,.022,30);f.disk('nickel',[0,y-l*.55,0],'y',.3,.05,.01,28)
    if(!f.lite)around(6,a=>f.at([.435*Math.cos(a),y,.435*Math.sin(a)],[0,PI/2-a,0]).pad('mid',O,.16,l*.7,.03,.03,.008),PI/6)
  }
  f.hoop('white',[0,-4.47,0],'y',.42,.37,.06,.01,36)
}

const COLS=3,ROWS=3,PX=.435,PY=.435
// Rocket pod. The origin is its trunnion, the nose is +z.
export const CENTRE=[0,.24,.42], NOSE=CENTRE[2]+1.22
export const tubes=Array.from({length:COLS*ROWS},(_,i)=>[(i%COLS-(COLS-1)/2)*PX,CENTRE[1]+((i/COLS|0)-(ROWS-1)/2)*PY,NOSE+.05])
export function pod(p){
  const f=p.at(CENTRE),w=1.6,h=1.6,c=.2
  const P=[[-w/2,-h/2+c],[-w/2+c,-h/2],[w/2-c,-h/2],[w/2,-h/2+c],[w/2,h/2-c],[w/2-c,h/2],[-w/2+c,h/2],[-w/2,h/2-c]]
  const box=new Shell('z',[[-1.22,fit(P,.8)],[-.9,P],[.86,P]])
  box.piece(f,'graphite',-1.22,-.7,{bevel:.034}).piece(f,'light',-.65,.5,{bevel:.04}).piece(f,'graphite',.54,.86,{bevel:.02}).band(f,'white',.6,.655,.01,.005)
  // The rim stands proud of the tubes, so the rockets sit in shadow.
  f.border('light',P,.84,1.2,.1,.02);f.pad('gap',[0,0,.865],w-.16,h-.16,.03,.12,.006)
  for(const [x,y] of tubes){
    const q=f.at([x,y-CENTRE[1],.88])
    q.hoop('mid',[0,0,.11],'z',.195,.16,.24,.012,28);q.turn('warhead',O,'z',f.lite?[[.115,0],[.092,.1],[.012,.21]]:[[.115,0],[.115,.03],[.088,.11],[.036,.19],[.006,.212]],f.lite?10:20)
    if(!f.lite){q.disk('gap',O,'z',.165,.03,.004,24);q.disk('dark',[0,0,.012],'z',.122,.03,.004,20)}
  }
  for(let i=0;i<COLS-1;i++)for(let j=0;j<ROWS-1;j++)f.pad('frame',[(i-.5)*PX,(j-.5)*PY,.93],.09,.09,.1,.025,.008)
  const e=edges(box)
  for(const k of [e.out,e.in]){
    const o=box.on(f,k,-.1,.5)
    o.panel('armor',[[-.42,-.42],[-.42,.3],[-.3,.42],[.42,.42],[.42,-.3],[.3,-.42]],-.05,.04,.026,.03,.011)
    pin(o,[[-.34,-.33],[.34,.33],[-.34,.24],[.34,-.24]],.04,.024);box.rivets(f,k,.42,[.1,.5,.9],.023).rivets(f,k,-.84,[.16,.84],.023)
    if(k===e.out){o.slash(-.2,.24,.04,.055,.16,'ivory',3);o.grille([0,-.03,.04],.5,.26,3,'mid',.06);text(o.at([-.12,-.29,.04])).warning(O,1.2,'ivory')}else o.grille([0,.04,.04],.54,.5,5,'mid',.06)
  }
  // Roof plate that hoods the tubes.
  const roof=box.on(f,e.up,.22,.5)
  slab(roof.at([0,0,.1],[0,0,PI]),'armor',[[-.5,-1.06],[-.6,-.92],[-.6,.58],[-.42,.78],[.42,.78],[.6,.58],[.6,-.92],[.5,-1.06]],{t:.1,c:.045,back:.03})
  const lid=box.on(f,e.up,.1,.5).at([0,0,.1]);lid.grille([0,-.1,0],.7,.5,5,'mid',.07);lid.slash(-.13,.3,0,.06,.16,'ivory',3);pin(lid,[[-.46,.3],[.46,.3],[-.46,-.42],[.46,-.42]],0,.026)
  for(const k of [e.upout,e.upin])box.rivets(f,k,-.5,[.5],.028).rivets(f,k,.36,[.5],.028).rivets(f,k,-.82,[.5],.028)
  for(const x of [-.5,.5]){const l=box.on(f,e.up,-.83,.5+x*.7);l.pad('frame',O,.1,.2,.12,.03,.01);l.hoop('nickel',[0,0,.1],'x',.08,.048,.05,.01,20)}
  // Blast doors at the rear.
  const rear=f.face([0,0,-1.22],'z',-1)
  for(const k of [-1,1]){const d=rear.at([k*.3,0,0]);d.panel('mid',shape(.52,1.06,.08),-.05,.05,.028,.036,.012);for(let i=0;i<3;i++){d.hoop('frame',[0,-.33+i*.33,.06],'z',.135,.09,.06,.01,24);if(!f.lite)d.disk('gap',[0,-.33+i*.33,.05],'z',.095,.02,.004,20)}}
  rear.slash(-.12,.6,0,.05,.12,'ivory',3);text(rear).code(0,-.62,0,.12,'ivory','HE')
  // Trunnions and the lug for the elevation ram.
  for(const k of [-1,1])p.disk('frame',[k*.8,0,0],'x',.26,.16,.02,32)
  const belly=f.at([0,-h/2,.5]);belly.pad('mid',[0,-.03,-.16],.5,.08,.7,.03,.012);for(const k of [-1,1])belly.pad('frame',[k*.13,-.1,.0],.08,.2,.26,.04,.012)
}
// Fixed yoke on the shoulder deck. The origin is the top of the launcher foot.
export const PIVOT=[0,.88,0]
export function cradle(f){
  f.disk('frame',[0,.02,0],'y',.42,.14,.02,40);f.disk('bronze',[0,.1,0],'y',.36,.05,.01,36)
  f.hull('graphite','x',[[-1.06,0,.2,.42,.2,.05],[-.6,0,.17,.62,.24,.07],[.6,0,.17,.62,.24,.07],[1.06,0,.2,.42,.2,.05]],.022)
  for(const k of [-1,1]){
    const q=f.at([k*.965,0,0],[0,k*PI/2,0])
    q.plate('dark','z',mirrorX([[.34,.14],[.3,.44],[.26,1.02],[.13,1.18]]),-.07,.05,.02)
    const c=q.at([0,.88,.05]);if(k>0)c.hub(O,.25,'mid',8);else boss(c,O,.25);q.panel('armor',mirrorX([[.24,.18],[.22,.36],[.18,.56]]),-.02,.1,.018,.024,.009);pin(q,[[0,.28],[0,.48]],.1,.024)
  }
  for(const x of [-.12,.12])f.pad('frame',[x,.26,.34],.08,.24,.2,.04,.012)
  f.hose('rubber',[[-.36,.1,-.16],[-.56,.14,-.4],[-.84,-.02,-.36],[-.88,-.5,-.2]],.06);f.disk('mid',[-.88,-.46,-.2],'y',.11,.1,.014,16)
}
