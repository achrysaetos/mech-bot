// A stand-in for a gun whose model is not built yet: a receiver, a barrel and the shoe for the claws.
import {smith, shoe, handle} from './gunsmith.js'

export const plain=(numbers,{length,bore,colour=0x5b6063})=>smith(numbers,{
  finishes:{light:[colour,.3,.5]},
  muzzle:[-.75,0,length],tip:'barrel',
  joints:{barrel:{at:[-.75,0,0],move:{z:{recoil:-.3}}}},
  parts:{
    body:{draw(f,fit){shoe(f);if(fit)handle(f,fit);f.pad('light',[-.75,0,.3],.8,.95,2.4,.1,.03)},hit:[{box:[[-.75,0,.3],[.8,.95,2.4]]}]},
    barrel:{joint:'barrel',draw:f=>f.hoop('mid',[-.75,0,(1.5+length)/2],'z',bore+.09,bore,length-1.5,.02,24),hit:[{capsule:[[-.75,0,1.5],[-.75,0,length]],r:bore+.09}]}
  }
})
