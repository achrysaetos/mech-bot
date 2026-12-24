// Broadside's right rotary cannon as a gun that any mech can carry. The barrels are those of the left
// one. It has no drum of its own: the rounds come through the arm that holds it.
import {O, PI, shape} from '../../mech/forge.js'
import {slab} from '../../mech/plating.js'
import {pin} from '../../mech/fittings.js'
import {cannon, barrels, MUZZLE, WAIST} from './guns.js'

// Its axis, and where the origin of the cannon lies, in the frame of the coupling.
const X=-.93,Z=-1.02
const lay=f=>f.at([X,0,Z],[-PI/2,0,0]).flip(-1)

export default {
  id:'rotaryR',name:'Right rotary cannon',good:'Tears armour off in short bursts.',cost:'Spreads wide and runs hot.',family:'stream',shots:null,kick:.5,mass:4.5,hp:170,
  finishes:{light:[0x5b2013,.4,.5],armor:[0x38140f,.42,.52],white:[0xa8a190,.22,.5],ivory:[0xa8a190,.16,.5],
    graphite:[0x34353b,.5,.48],mid:[0x55524f,.5,.46],frame:[0x3b3c42,.62,.42]},
  weapon:{kind:'shell',damage:3.5,burst:15,gap:.06,cooldown:.6,windup:.3,speed:170,range:46,spread:.026,heat:19,kick:.12},
  muzzle:[X,0,Z+MUZZLE],tip:'barrels',
  joints:{barrels:{at:[X,0,Z+WAIST],spin:{axis:[0,0,1],by:{spun:30}}}},
  parts:{
    body:{
      hit:[{box:[[X,0,Z+.2],[1.3,1.4,2.2]]}],
      draw(f,fit){
        cannon(lay(f),{held:true})
        // The shoe that the claws close over, on two short ribs.
        f.pad('dark',[-.1,0,0],.2,.68,.9,.05,.02)
        for(const z of [-.27,.27])f.hull('dark','x',[[-.42,z,0,.2,.66,.04],[-.18,z,0,.26,.5,.05]],.014)
        // Where the rounds go in, under a hinged lid.
        const tray=f.at([X+.2,.62,Z-.42])
        tray.hull('graphite','z',[[-.5,0,.02,.62,.3,.08],[.46,0,.02,.62,.34,.08],[.7,0,-.06,.44,.2,.05]],.018)
        slab(tray.at([0,.21,-.04],[-PI/2,0,0]),'light',shape(.52,.8,.1),{t:.09,c:.03,back:.02});pin(tray.at([0,.21,-.04],[-PI/2,0,0]),[[-.18,-.3],[.18,-.3]],0,.022)
        for(const z of [-.36,.02])tray.disk('nickel',[.31,.17,z],'z',.035,.2,.008,14)
        // Spent cases leave at the bottom.
        f.hull('dark','y',[[-1.02,X-.06,Z+.1,.34,.44,.05],[-.6,X,Z+.06,.44,.56,.07]],.016);f.at([X-.06,-1.03,Z+.1]).pad('gap',O,.24,.02,.32,.03,.005,'z')
        if(!fit)return
        const [x,y,z]=fit.feed,[gx,gy,gz]=fit.grip
        // An armoured feed tube from the elbow, up into the tray.
        f.hose('dark',[[x-.02,y,z],[x-.26,y+.03,z-.03],[X+.56,.36,Z-.43],[X+.44,.62,Z-.44]],.15)
        f.disk('mid',[x-.06,y,z],'x',.2,.1,.02,24);f.disk('bronze',[x-.14,y,z],'x',.175,.05,.01,24)
        f.disk('frame',fit.grip,'y',.08,1,.01,20)
        for(const k of [-1,1]){f.disk('mid',[gx,gy+k*.47,gz],'y',.13,.08,.012,20);f.link('frame',[X+.42,k*.36,gz-.24],[gx,gy+k*.47,gz],.06,.008,14)}
      }
    },
    barrels:{joint:'barrels',draw:f=>barrels(lay(f)),hit:[{capsule:[[X,0,Z+1.6],[X,0,Z+4.8]],r:.5}]}
  }
}
