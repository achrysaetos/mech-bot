// Thunderhead's autocannon as a gun that any mech can carry.
import {cannon, CANNON} from './arsenal.js'

const PI=Math.PI
export default {
  id:'autocannon',name:'Autocannon',family:'stream',shots:null,kick:1.5,mass:5,hp:170,
  finishes:{light:[0x72664d,.3,.5],armor:[0x494032,.34,.5],ivory:[0xb9ae92,.16,.5],mid:[0x55514a,.5,.46],frame:[0x3f3d3c,.62,.42],graphite:[0x35342f,.5,.46],dark:[0x292724,.53,.44],bore:[0x040405,.1,.95]},
  weapon:{kind:'shell',damage:9,cooldown:.9,burst:4,gap:.11,speed:200,range:110,heat:10,spread:.008,kick:.12},
  muzzle:[-.78,0,CANNON-.9],
  parts:{body:{
    hit:[{box:[[-.78,.1,-.4],[.8,1.1,2.5]]},{capsule:[[-.78,0,.9],[-.78,0,3]],r:.26}],
    draw(f,fit){
      cannon(f.at([-.78,0,-.9],[-PI/2,0,0]).flip(-1))
      f.pad('dark',[-.1,0,0],.2,.66,.88,.05,.02)
      if(!fit)return
      f.disk('frame',fit.grip,'y',.08,.62,.01);f.link('frame',[-.5,.3,fit.grip[2]],[fit.grip[0],.3,fit.grip[2]],.06)
      f.hose('rubber',[[-.7,-.2,-1.4],[-.4,-.1,-1.9],[-.1,-.02,-1.9],[fit.feed[0]-.05,fit.feed[1],fit.feed[2]]],.075)
    }
  }}
}
