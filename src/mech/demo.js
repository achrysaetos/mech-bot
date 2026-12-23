export const DEMO=12
// The scripted lap, in the same vocabulary as the keyboard. The second half returns along a
// congruent arc with an airborne phase added. Two 180° turns close the track, so they are timed
// in whole ticks of 1/120 s, and a mech that turns faster steers less.
export function sequence(t,turn=1.2){
  const n=Math.round(t*120)%1440,u=n%720
  return {forward:u<468?1:0,side:0,steer:u>=150&&u<546?-Math.min(1,Math.PI/3.3/turn):0,
    boost:u>=180&&u<282,jump:n>=840&&n<850}
}
