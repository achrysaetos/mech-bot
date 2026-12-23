import {O} from '../../mech/forge.js'
import {Shell, slab, mirrorX, edges} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {boss} from './trim.js'

// Section of the helmet: half width, bottom, top, corner cut.
const dome=(w,lo,hi,c)=>[[-w,lo+.07],[-w*.62,lo],[w*.62,lo],[w,lo+.07],[w,hi-c],[w-c*1.15,hi],[-w+c*1.15,hi],[-w,hi-c]]

export function head(f){
  for(const [y,r,t,m] of [[-.18,.47,.3,'gap'],[-.03,.42,.13,'bronze'],[.06,.39,.1,'dark'],[.12,.43,.05,'nickel']])f.disk(m,[0,y,0],'y',r,t,.013,36)
  const helm=new Shell('z',[[-.68,dome(.33,.24,.74,.15)],[-.36,dome(.47,.15,.93,.2)],[.12,dome(.5,.18,.97,.21)],[.5,dome(.42,.56,.9,.16)]])
  helm.piece(f,'armor',-.68,-.2,{bevel:.018}).piece(f,'light',-.165,.5,{bevel:.02})
  const e=edges(helm)
  // Crown ridge, from the brow to the nape.
  f.hull('graphite','z',[[-.72,0,.72,.13,.16,.03],[-.34,0,.93,.18,.17,.04],[.24,0,.96,.18,.13,.04],[.62,0,.83,.1,.08,.02]],.01)
  for(let i=0;i<5;i++)f.pad('dark',[0,1.01-.012*i*i*.5,-.3+i*.13],.09,.06,.05,.012,.004,'y')
  // Shadowed recess behind the eyes.
  f.hull('gap','z',[[.1,0,.55,.86,.3,.06],[.44,0,.53,.74,.24,.06],[.56,0,.52,.5,.18,.05]],.01)
  for(const s of [-1,1]){
    const a=f.flip(s)
    // The brow is a hard wedge, low in the middle, that hoods a sloping slit.
    const brow=a.at([.27,.7,.6],[-.36,.5,.27])
    slab(brow,'light',[[-.31,-.1],[-.31,.12],[-.14,.17],[.26,.13],[.4,.02],[.34,-.08]],{t:.32,c:.035})
    brow.panel('armor',[[-.2,-.035],[-.2,.075],[-.08,.105],[.18,.08],[.25,.02],[.21,-.03]],-.04,.018,.013,.016,.005);brow.bolt(.31,.01,0,.015)
    const eye=a.at([.225,.505,.565],[-.06,.5,.27])
    eye.pad('dark',[0,0,-.02],.42,.115,.07,.025,.008);eye.pad('glow',[.0,.006,.018],.3,.05,.03,.014,.004);eye.pad('frame',[0,-.064,.004],.46,.03,.08,.008,.004)
    // Cheek guards close the face to a narrow opening.
    const cheek=a.at([.46,.3,.3],[0,1.02,0])
    slab(cheek,'light',[[-.47,.05],[-.42,-.14],[-.22,-.26],[.12,-.24],[.44,.0],[.44,.24],[.0,.26],[-.22,.2]],{t:.13,c:.035})
    cheek.panel('armor',[[-.37,.01],[-.33,-.09],[-.19,-.17],[.06,-.16],[.06,.17],[-.18,.12]],-.035,.018,.014,.017,.006)
    for(let i=0;i<3;i++)cheek.at([-.25+i*.1,-.02,.02],[0,0,-.3]).pad('gap',O,.03,.17,.016,.008,.003)
    pin(cheek,[[.16,.1],[.34,.13],[.16,-.14]],0,.016)
        boss(a.face([.5,.6,-.2],'x'),O,.2)
    a.hose('bronze',[[.4,.24,-.46],[.47,.04,-.4],[.43,-.09,-.18],[.32,-.12,.08]],.036);a.hose('rubber',[[.32,.26,-.56],[.38,.02,-.52],[.36,-.12,-.32],[.26,-.14,-.1]],.034)
    helm.rivets(a,e.up,-.52,[.2],.016).rivets(a,e.upout,.02,[.5],.018).rivets(a,e.upout,.36,[.5],.018)
    a.pad('frame',[.51,.8,-.42],.1,.16,.24,.03,.01);a.link('dark',[.53,.86,-.45],[.6,1.2,-.62],.032);a.link('nickel',[.58,1.14,-.59],[.67,1.62,-.83],.015)
  }
  // Face guard: a plain prow with breather slots. No mouth.
  const prow=(w,z,tip)=>[[-w,.06],[-w,z],[0,tip],[w,z],[w,.06]]
  const guard=new Shell('y',[[-.03,prow(.17,.46,.58)],[.1,prow(.26,.56,.76)],[.34,prow(.27,.56,.79)],[.47,prow(.2,.54,.69)]])
  guard.piece(f,'graphite',-.03,.47,{bevel:.018})
  for(const s of [-1,1])for(let i=0;i<3;i++)guard.on(f,s>0?edges(guard).upout:edges(guard).upin,.11+i*.085,.5).at([0,0,0],[0,0,-s*.2]).pad('gap',[0,0,.002],.17,.034,.016,.012,.004)
  // The crest ties the two brows together and dips between the eyes.
  const crest=f.at([0,.76,.735],[-.16,0,0])
  slab(crest,'graphite',mirrorX([[.05,.17],[.115,.09],[.095,-.1],[.03,-.23]]),{t:.2,c:.03});crest.pad('signal',[0,.03,.004],.04,.1,.016,.012,.003)
  // Gunner's sight on the left temple.
  const sight=f.at([.6,.78,.16])
  sight.hull('graphite','z',[[-.26,0,0,.14,.16,.03],[.2,0,0,.18,.2,.04],[.3,0,0,.15,.17,.03]],.012);sight.lens([0,0,.33],.062);sight.pad('mid',[-.07,-.09,-.02],.16,.1,.24,.02,.008);sight.pad('light',[0,.115,.04],.17,.03,.36,.01,.006)
}
