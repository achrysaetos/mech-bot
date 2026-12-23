// What each level of quality draws. The names are those of pipeline.quality, and src/render/ decides
// what each one does. `pixels` is the most that the canvas gets, and `scale` the share of its width
// that the solids are drawn at. The pacer lowers that share further while a fight is too slow.
// Medium is made for an Apple M1 without a fan: 60 pictures a second in a duel.
export const LEVELS={
  low:{pixels:1.6e6,scale:.6,ao:false,aoScale:.5,reflections:false,shafts:false,shaftScale:.25,shadowSize:1024,motionBlur:false,depthOfField:false,bloomLevels:4,detail:0},
  medium:{pixels:2.7e6,scale:.7,ao:true,aoScale:.5,reflections:true,shafts:true,shaftScale:.25,shadowSize:2048,motionBlur:true,depthOfField:false,bloomLevels:6,detail:1},
  high:{pixels:4.6e6,scale:1,ao:true,aoScale:.5,reflections:true,shafts:true,shaftScale:.5,shadowSize:4096,motionBlur:true,depthOfField:true,bloomLevels:6,detail:1}
}
export const ORDER=Object.keys(LEVELS)
