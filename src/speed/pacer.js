// Holds a fight at 60 pictures a second by drawing fewer pixels, but only while pictures really come late.
// When they come on time again it gives the pixels back, one step after the other.
//
// The timer of the graphics card can't guide this. An M1 slows its clock when it has little to do, so that
// timer says 12 to 16 ms for a picture that needs 9, at any size. A pacer that believed it went on taking
// pixels away while the game ran at 60.
import {cost} from './quality.js'

export const GOAL=15.5,SLOW=17.2   // milliseconds between two pictures: what a cut aims for, and what is late
// Milliseconds that a picture stays at least when it hardly moves, for a card that is done sooner and for others.
// No screen from 60 to 240 Hz has a beat close to either, so every picture stays equally long.
export const STILL=[23.5,31]
const WINDOW=40,SETTLE=8            // pictures for each decision, and pictures to skip after a change
const CALM=8,DEAF=12,LONGEST=128    // windows: before pixels come back, after a cut that did not help, at most
const {min}=Math

// The first of the `steps` at which a picture that took `ms` at step `at` takes `goal`, or the last one.
export function fit(steps,at,ms,goal=GOAL){
  const want=cost(steps[at])*goal/ms,found=steps.findIndex(s=>cost(s)<=want)
  return found<0?steps.length-1:found
}

export function pacer(){
  let steps=[],at=0,sum=0,count=0,skip=SETTLE,slow=0,calm=0,wait=CALM,rest=DEAF,deaf=0,raised=false,cut=null
  function change(to){at=to;sum=count=slow=calm=0;skip=SETTLE}
  function decide(mean){
    if(cut){
      // It was not the number of pixels that made the pictures late, so they come back.
      const {from,hope}=cut
      cut=null
      if(mean>SLOW&&mean>hope){change(from);deaf=rest;rest=min(LONGEST,rest*2);return}
    }
    if(deaf>0){deaf--;return}
    slow=mean>SLOW?slow+1:0;calm=mean>SLOW?0:calm+1
    if(calm>=CALM)raised=false
    // Two late windows, or one right after a step up.
    if(slow>1||slow&&raised||mean>SLOW*1.4){
      // The last step up was too much. The next one comes later.
      if(raised)wait=min(LONGEST,wait*2)
      raised=false
      const from=at,to=Math.max(at,fit(steps,at,mean))
      if(to===from)return
      const share=cost(steps[to])/cost(steps[from])
      change(to)
      if(share<.93)cut={from,hope:mean*(1+share)/2}
    }else if(calm>=wait&&at>0){change(at-1);raised=true}
  }
  return {
    // The number of the step in use, and the step: [pixels, scale].
    get at(){return at},get step(){return steps[at]},get lowest(){return at===steps.length-1},
    set(ladder,to=0){steps=ladder;change(to);deaf=0;cut=null;raised=false;wait=CALM;rest=DEAF},
    // Start counting afresh, after pictures that nobody timed.
    again(){sum=count=0;skip=SETTLE},
    // After every picture, with the milliseconds since the last one. One long stop is no sign of a slow card.
    frame(gap){
      if(skip>0){skip--;return}
      sum+=min(gap,100)
      if(++count<WINDOW)return
      const mean=sum/count
      sum=count=0;decide(mean)
    }
  }
}
