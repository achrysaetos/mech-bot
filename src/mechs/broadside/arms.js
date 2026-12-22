import {O, shape} from '../../mech/forge.js'
import {Shell, slab, fit, edges} from '../../mech/plating.js'
import {pin, gauntlet} from '../../mech/fittings.js'
import {text} from './trim.js'

// Shoulder guard, x outwards. It flares up and out, and tapers towards the front.
export function pauldron(f){
  f.disk('frame',[-.1,0,0],'x',.6,1.1,.03,36);f.disk('bronze',[-.62,0,0],'x',.5,.1,.014,36)
  f.hull('dark','z',[[-1.12,.3,-.12,1.2,.8,.2],[-.8,.32,-.1,1.66,1.2,.3],[.8,.32,-.12,1.66,1.1,.3],[1.2,.3,-.18,1.1,.7,.2]],.03)
  const P=[[-.74,-.08],[-.86,.5],[-.42,.94],[.84,1.38],[1.28,1.08],[1.34,.1],[1.08,-.42],[.1,-.5]]
  const guard=new Shell('z',[[-1.56,fit(P,.74,.72,.1,.1)],[-1.12,P],[.5,fit(P,1,.97,0,-.01)],[1.62,fit(P,.68,.56,.12,-.06)]])
  guard.piece(f,'armor',-1.56,-1.1,{bevel:.034}).piece(f,'light',-1.06,.42,{bevel:.045}).piece(f,'light',.6,1.62,{bevel:.04})
  guard.piece(f,'graphite',.4,.62,{grow:-.05,bevel:.01}).band(f,'white',.47,.545,-.012,.006)
  const e=edges(guard)
  // Bolted plate on the outside, with the number.
  const out=guard.on(f,e.out,-.34,.5)
  out.panel('armor',[[-.58,-.34],[-.58,.2],[-.42,.36],[.58,.36],[.58,-.2],[.42,-.36]],-.06,.05,.026,.036,.013)
  text(out).code(-.02,.01,.05,.46,'ivory','12');pin(out,[[-.48,-.25],[-.48,.17],[.48,.26],[.48,-.17]],.05,.03)
  // Roof plate with the cooling intake, stripes and lifting eyes.
  const roof=guard.on(f,e.up,-.34,.5)
  roof.panel('armor',[[-.56,-.42],[-.56,.3],[-.42,.44],[.42,.44],[.56,.3],[.56,-.42]],-.06,.045,.026,.034,.012)
  roof.grille([-.08,.02,.045],.66,.44,5,'mid',.07);roof.slash(.38,.02,.045,.045,.28,'ivory',2);pin(roof,[[-.46,-.32],[.46,-.32],[-.42,.32],[.42,.32]],.045,.026)
  for(const x of [-.72,.72]){const lug=roof.at([x,0,0]);lug.pad('frame',[0,0,.02],.12,.3,.07,.03,.01);lug.hoop('nickel',[0,0,.07],'x',.085,.05,.05,.01,20)}
  const slope=guard.on(f,e.upout,-.34,.5),note=text(slope);note.warning([-.32,0,0],1.7,'ivory');note.ticks([.3,.03,0],.3,'ivory');pin(slope,[[-.62,0],[.62,0]],0,.028)
  // Front: bearing cover, running lamp and a hatch.
  const nose=f.face([.36,.06,1.62],'z')
  nose.disk('dark',[0,0,-.05],'z',.4,.16,.03,40);nose.hub([0,0,.04],.31,'mid',8)
  const lamp=guard.on(f,e.out,1.12,.5);lamp.panel('graphite',shape(.5,.42,.08),-.05,.04,.022,.028,.01);lamp.pad('signal',[0,0,.05],.05,.27,.03,.016,.004)
  const hatch=guard.on(f,e.up,1.1,.5);hatch.panel('armor',[[-.4,-.22],[-.36,.2],[.36,.2],[.4,-.22],[.28,-.3],[-.28,-.3]],-.05,.035,.022,.026,.009);hatch.grille([0,-.03,.035],.44,.22,3,'mid',.05);pin(hatch,[[-.3,.12],[.3,.12]],.035,.022)
  const bevel=guard.on(f,e.upout,1.12,.5);bevel.panel('armor',shape(.52,.3,.07),-.05,.03,.02,.024,.008);text(bevel).warning([0,0,.03],1.1,'ivory')
  for(const k of [e.up,e.upout,e.out,e.downout])guard.rivets(f,k,.74,[.12,.88],.024)
  for(const k of [e.upout,e.out,e.downout])guard.rivets(f,k,-1.2,[.2,.8],.026)
  const stern=f.face([.4,.3,-1.56],'z',-1);stern.panel('graphite',shape(1,.78,.16),-.06,.05,.028,.036,.012);stern.grille([0,.08,.05],.74,.44,5,'mid',.07);pin(stern,[[-.4,-.29],[.4,-.29]],.05,.026)
  // Skirt plates cover the upper arm, each tucked under the one above.
  for(let i=0;i<3;i++){
    const q=f.at([1.22-.07*i,-.55-.34*i,-.02],[0,Math.PI/2,0]).at(O,[.14+.06*i,0,0]),w=1.08-.13*i
    slab(q,i===1?'graphite':'armor',[[-w,.22],[w,.22],[w-.07,-.1],[w-.34,-.24],[-w+.34,-.24],[-w+.07,-.1]],{t:.18,c:.05});pin(q,[[-w+.24,.04],[w-.24,.04]],0,.028);if(i===2)q.slash(-.2,-.01,0,.06,.18,'ivory',3)
  }
  for(let i=0;i<2;i++)for(const k of [-1,1]){
    const n=f.at([.42,-.62-.34*i,k*(1.04-.08*i)],[k*.2,k>0?.18:Math.PI-.18,0])
    slab(n,'graphite',[[-.64+.06*i,.2],[.66-.08*i,.2],[.58-.08*i,-.12],[.36,-.21],[-.4,-.21],[-.58+.06*i,-.1]],{t:.18,c:.045});pin(n,[[-.44,.02],[.42,.02]],0,.024)
  }
}

// Six-sided housing with a hard edge along the top. The elbow is the origin and the wrist is at y = -l.
const box=(w,lo,hi,c)=>[[-w,hi-c],[0,hi],[w,hi-c],[w,lo+c],[w-c*1.4,lo],[-w+c*1.4,lo]]
export function forearm(f,s,l){
  f.hull('frame','y',[[-l+.24,.02,0,.76,.82,.2],[-l+.7,.02,0,1.02,1.12,.28],[-.3,.02,0,1.05,1.15,.3],[.12,.02,0,.8,.9,.22]],.03)
  // Telescoping wrist.
  f.disk('dark',[0,-l+.16,0],'y',.44,.5,.03,32);f.disk('chrome',[0,-l+.03,0],'y',.34,.5,.02,32)
  for(const y of [.26,.12])f.disk('bronze',[0,-l+y,0],'y',.47,.06,.012,32)
  for(const z of [-.32,.32])f.ram([-.34,-l+.56,z],[-.3,-l-.12,z],.06)
  const shell=new Shell('y',[[-l+.34,box(.58,-.6,.74,.2)],[-l+.62,box(.74,-.76,.94,.24)],[-.66,box(.68,-.72,.88,.24)],[-.06,box(.5,-.52,.56,.2)]])
  shell.piece(f,'graphite',-l+.34,-l+.62,{bevel:.026}).band(f,'white',-l+.655,-l+.71,-.008,.006).piece(f,'light',-l+.745,-.66,{bevel:.042}).piece(f,'armor',-.61,-.06,{bevel:.032})
  const e=edges(shell),mid=(-l+.745-.66)/2
  for(const k of [e.upout,e.upin]){
    const q=shell.on(f,k,mid,.5)
    q.panel('armor',[[-.26,-.34],[-.26,.26],[-.16,.37],[.26,.37],[.26,-.26],[.16,-.37]],-.05,.036,.022,.028,.01);q.grille([0,.08,.036],.34,.4,5,'mid',.055);q.pad('glow',[0,-.235,.042],.24,.036,.026,.012,.004);pin(q,[[-.19,.27],[.19,-.27]],.036,.02)
    shell.rivets(f,k,-.34,[.24,.76],.028).rivets(f,k,-l+.48,[.24,.76],.026)
    shell.on(f,k,-.36,.5).pad('mid',O,.16,.3,.05,.04,.01)
  }
  const inner=shell.on(f,e.in,mid,.5)
  inner.panel('armor',[[-.52,-.34],[-.52,.26],[-.4,.37],[.4,.37],[.52,.26],[.52,-.34]],-.05,.036,.024,.028,.01);inner.grille([0,.05,.036],.56,.34,4,'mid',.055);pin(inner,[[-.42,-.26],[.42,-.26]],.036,.024)
  shell.on(f,e.down,mid,.5).grille(O,.62,.72,7,'frame',.07)
  // Spur over the elbow.
  const spur=f.at([0,-.22,-.74],[.24,Math.PI,0])
  slab(spur,'light',[[-.32,-.62],[-.42,.1],[-.14,.94],[.14,.94],[.42,.1],[.32,-.62]],{t:.26,c:.075});spur.panel('armor',[[-.18,-.42],[-.24,.08],[-.08,.56],[.08,.56],[.24,.08],[.18,-.42]],-.05,.03,.02,.022,.008);spur.slash(-.1,.02,.03,.05,.2,'ivory',3);pin(spur,[[-.22,-.5],[.22,-.5],[0,.74]],0,.026)
}
export function hand(f){
  gauntlet(f,1.4)
  f.hull('bronze','y',[[-1.2,.06,0,.45,1,.11],[-1.1,.06,0,.56,1.13,.13],[-.95,.05,0,.6,1.15,.13]],.03)
  for(let i=0;i<4;i++)f.at([.06,-1.22,-.38+i*.255]).pad('frame',O,.27,.12,.16,.04,.02)
  // Plate over the back of the hand.
  const b=f.at([.63,-.5,0],[0,Math.PI/2,0])
  slab(b,'light',[[-.42,-.32],[-.5,.18],[-.3,.38],[.3,.38],[.5,.18],[.42,-.32]],{t:.22,c:.05});b.panel('armor',[[-.24,-.2],[-.3,.1],[-.18,.24],[.18,.24],[.3,.1],[.24,-.2]],-.04,.026,.018,.02,.007);b.slash(-.09,.02,.026,.045,.16,'ivory',3);pin(b,[[-.37,.1],[.37,.1]],0,.022)
}
