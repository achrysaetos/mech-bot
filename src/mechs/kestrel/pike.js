// Kestrel's rifle as a gun that any mech can carry.
import {pike as rifle} from './equipment.js'

const AXIS=[-.78,-.02,.55]
export default {
  id:'pike',name:'Survey pike',family:'big',shots:null,kick:12,mass:4,hp:150,
  weapon:{kind:'shell',damage:38,cooldown:.85,speed:150,range:130,heat:9,spread:.004,shove:.13,kick:.35},
  muzzle:[-.78,-.02,6.05],
  parts:{body:{
    hit:[{box:[[-.78,-.02,1.55],[1,1.2,3.9]]},{capsule:[[-.78,-.02,3.3],[-.78,-.02,5.9]],r:.22}],
    draw(f,fit){
      rifle(f.at(AXIS))
      f.pad('dark',[-.1,0,0],.2,.66,.88,.05,.02);f.pad('mid',[-.24,0,0],.16,.5,.7,.05,.02)
      if(!fit)return
      f.disk('frame',fit.grip,'y',.08,.62,.01);f.link('frame',[-.5,.3,fit.grip[2]],[fit.grip[0],.3,fit.grip[2]],.06)
      f.hose('rubber',[[-.8,-.1,-.4],[-.7,-.15,-1],[-.4,-.05,fit.feed[2]],[fit.feed[0]-.05,fit.feed[1],fit.feed[2]]],.075)
    }
  }}
}
