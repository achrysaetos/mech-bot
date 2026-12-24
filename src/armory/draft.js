// Stand-ins for items whose model is not built yet, so that every slot can be worn, fired and tested. Whoever builds
// an item replaces its stand-in, and this file goes with the last one.
import {smith, O} from '../arsenal/gunsmith.js'

const X=-.75
export const gun=(row,{length=4,bore=.1,wide=.8}={})=>smith(row,{
  draft:true,slot:'hand',shots:null,muzzle:[X,0,length],tip:'barrel',
  joints:{barrel:{at:[X,0,0],move:{z:{recoil:-.3}}}},
  parts:{
    body:{draw(f,fit){
      f.pad('steel/mid',[-.1,0,0],.2,.66,.88,.05,.016);f.hull('dark','x',[[-.42,0,0,.9,.6,.1],[-.18,0,0,.86,.6,.1]],.02)
      if(fit)f.disk('rubber',fit.grip,'y',.08,2*fit.fist+.24,.02,18)
      f.pad('graphite',[X,0,.3],wide,.95,2.4,.1,.03)
    },hit:[{box:[[X,0,.3],[wide,.95,2.4]]}]},
    barrel:{joint:'barrel',draw:f=>f.hoop('steel/mid',[X,0,(1.5+length)/2],'z',bore+.09,bore,length-1.5,.02,24),hit:[{capsule:[[X,0,1.5],[X,0,length]],r:bore+.09}]}
  }
})
// A box on its seat: w wide, h high and d deep, standing on y = 0. With a weapon it has a barrel that turns to the target.
export const box=(row,{w=.8,h=.7,d=1,bore=.12}={})=>smith(row,{
  draft:true,
  ...row.weapon&&{muzzle:[0,h*.6,d/2+1],tip:'barrel',joints:{barrel:{at:[0,h*.6,0],aim:{lobs:!!row.weapon.lob,pitch:[-2.3,.4],yaw:[-.4,.4],rate:2}}}},
  parts:{
    body:{draw:f=>f.pad('graphite',[0,h/2,0],w,h,d,.08,.03),hit:[{box:[[0,h/2,0],[w,h,d]]}]},
    ...row.weapon&&{barrel:{joint:'barrel',draw:f=>f.disk('steel/mid',[0,h*.6,d/2+.5],'z',bore+.06,1,.02,20),hit:[{capsule:[[0,h*.6,d/2],[0,h*.6,d/2+1]],r:bore+.06}]}}
  }
})
export {O}
