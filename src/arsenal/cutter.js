// STAND-IN. The finished model comes from "Model the three new guns".
import {cutter as numbers} from './numbers.js'

export default {...numbers,muzzle:[-.78,0,4.9],
  parts:{body:{hit:[{box:[[-.78,0,1.9],[.7,.7,5.6]]}],draw(f,fit){
    f.pad('dark',[-.1,0,0],.2,.66,.88,.05,.02)
    f.pad('armor',[-.78,0,1.9],.7,.7,5.6,.12,.03)
    for(const p of [[-.78,0]])f.hoop('nickel',[p[0],p[1],4.75],'z',.3,.2,.3,.02,28)
    if(!fit)return
    f.disk('frame',fit.grip,'y',.08,.62,.01);f.link('frame',[-.5,.3,fit.grip[2]],[fit.grip[0],.3,fit.grip[2]],.06)
    f.hose('rubber',[[-.7,-.2,-1.0],[-.5,-.15,-1.4],[fit.feed[0]-.05,fit.feed[1],fit.feed[2]]],.075)
  }}}
}
