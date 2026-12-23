export const DEMO=8
// The scripted lap, in the same vocabulary as the keyboard. The second half returns along a
// congruent arc with an airborne phase added. Two 180° turns close the track.
export function sequence(t){
  const u=t%4
  return {forward:u<2.72?1:0,side:0,steer:u>=1.25&&u<3.5?-1:0,
    boost:u>=1.52&&u<2.375,jump:t>=4.88&&t<4.96}
}
