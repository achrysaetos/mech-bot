// Holds a fight at 60 pictures a second by drawing the solids with fewer pixels, but only while pictures
// really come late. When they come on time again it gives the pixels back, one step after the other.
//
// The timer of the graphics card can't guide this. An M1 slows its clock when it has little to do, so that
// timer says 12 to 16 ms for a picture that needs 9, at any size. A pacer that believed it went on taking
// pixels away while the game ran at 60.
import {cost} from './quality.js'

export const GOAL=15.5,SLOW=17.2   // milliseconds between two pictures: what a cut aims for, and what is late
const WINDOW=40,SETTLE=8            // pictures for each decision, and pictures to skip after a change
const CALM=8,DEAF=12,LONGEST=128    // windows: before pixels come back, after a cut that did not help, at most
const STEP=1.09                     // one step up
const {min,max,abs}=Math

// The scale at which a picture that took `ms` at `scale` takes `goal`.
export function fit(scale,ms,goal,least){
  const want=cost(scale)*goal/ms
  let low=least,high=1
  if(cost(high)<=want)return high
  for(let i=0;i<12;i++){const mid=(low+high)/2;cost(mid)>want?high=mid:low=mid}
  return low
}

export function pacer(){
  let scale=1,least=1,sum=0,count=0,skip=SETTLE,slow=0,calm=0,wait=CALM,rest=DEAF,deaf=0,raised=false,cut=null
  function change(to){
    to=min(1,max(least,to))
    if(abs(to-scale)<.005)return false
    scale=to;sum=count=slow=calm=0;skip=SETTLE
    return true
  }
  function decide(mean){
    if(cut){
      // It was not the number of pixels that made the pictures late, so they come back.
      const {from,hope}=cut
      cut=null
      if(mean>SLOW&&mean>hope){change(from);deaf=rest;rest=min(LONGEST,rest*2);return}
    }
    if(deaf>0){deaf--;return}
    slow=mean>SLOW?slow+1:0;calm=mean>SLOW?0:calm+1
    if(slow>1||mean>SLOW*1.4){
      const from=scale
      // The last step up was too much. The next one comes later.
      if(raised)wait=min(LONGEST,wait*2)
      raised=false
      if(!change(fit(scale,mean,GOAL,least)))return
      const share=cost(scale)/cost(from)
      if(share<.93)cut={from,hope:mean*(1+share)/2}
    }else if(calm>=wait)raised=change(scale*STEP)||raised
  }
  return {
    get scale(){return scale},
    // Begin at `to` and never go under `floor`.
    set(to,floor=least){least=floor;scale=min(1,max(least,to));sum=count=slow=calm=deaf=0;skip=SETTLE;cut=null;raised=false;wait=CALM;rest=DEAF},
    // After every picture, with the milliseconds since the last one. One long stop is no sign of a slow card.
    frame(gap){
      if(skip>0){skip--;return}
      sum+=min(gap,SLOW*2)
      if(++count<WINDOW)return
      const mean=sum/count
      sum=count=0;decide(mean)
    }
  }
}
