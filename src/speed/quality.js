// What each level of quality draws. The names are those of pipeline.quality, and src/render/ decides
// what each one does. The canvas has every pixel of the screen, up to `screen`. `pixels` is the most that the
// smoothed picture gets, before the last step enlarges it to the canvas, and `scale` the share of its width that
// the solids are drawn at. The pacer lowers those two while a fight is too slow.
// Medium is made for an Apple M1 without a fan: 60 pictures a second in a duel. There, fewer samples
// per shadow, a smaller shadow map and fewer steps of bloom each saved less than 0.2 ms.
export const LEVELS={
  low:{screen:4.1e6,pixels:1.3e6,scale:.6,taa:true,ao:false,aoScale:.5,reflections:false,shafts:false,shaftScale:.25,shadowSize:1024,shadeTaps:6,motionBlur:false,bloomLevels:5,detail:0},
  medium:{screen:8.3e6,pixels:2.2e6,scale:.67,taa:true,ao:true,aoScale:.5,reflections:true,shafts:true,shaftScale:.4,shadowSize:2048,shadeTaps:10,motionBlur:true,bloomLevels:6,detail:1},
  high:{screen:8.3e6,pixels:5.2e6,scale:.77,taa:true,ao:true,aoScale:.5,reflections:true,shafts:true,shaftScale:.5,shadowSize:4096,shadeTaps:16,motionBlur:true,bloomLevels:6,detail:1}
}
export const ORDER=Object.keys(LEVELS)

// How the pacer's one number, from 1 down to `least`, is spent, and what share of the time is left.
// Both cost curves were measured on an M1.
const KNEE=.65,{max,min}=Math
export const WAYS={
  // The renderer in src/render/ builds the full picture from fewer solids. That hides best, so it goes first.
  solids:{least:.4,at:p=>({solids:max(KNEE,p),canvas:min(1,p/KNEE)}),cost:p=>(.6+.4*max(KNEE,p)**2)*(.3+.7*min(1,p/KNEE)**2)},
  // The one before it can only shrink the canvas.
  canvas:{least:.55,at:p=>({solids:1,canvas:p}),cost:p=>.2+.8*p*p}
}
