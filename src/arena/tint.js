import {Color} from 'three'

const {min,max}=Math
// The colour of a mech's own lights at full saturation, so that it reads as coloured light and blooms.
const tints=new WeakMap()
export function tint(mech){
  if(!tints.has(mech)){
    const {signal,hot}=mech.finishes,c=new Color(signal[3]??hot[3]??0xff9a30).lerp(new Color(hot[3]??signal[3]??0xff9a30),.3)
    const low=min(c.r,c.g,c.b),high=max(c.r,c.g,c.b)
    if(high-low<.12*high)c.setRGB(.3,.62,1)
    else for(const k of ['r','g','b'])c[k]=max(.02,((c[k]-low*.9)/(high-low*.9))**1.15)
    tints.set(mech,c)
  }
  return tints.get(mech)
}
