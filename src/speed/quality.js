// What each level of quality draws. The names are those of pipeline.quality, and src/render/ decides
// what each one does.
//
// `steps` is where fewer pixels come from, from the sharpest picture to the fastest. Each step is
// [pixels, scale]: the size of the smoothed picture, and the share of its width that the solids are drawn
// at. The canvas always has the size of the screen, and the last pass enlarges and sharpens the picture to
// fill it. The solids lose pixels first, because the size of the smoothed picture is what keeps the distance
// sharp, and another size makes new targets. The last two steps of medium shade as many solids as the one
// before them, in a smaller picture.
//
// Medium is made for an Apple M1 without a fan: 60 pictures a second in a duel. There, fewer samples
// per shadow, a smaller shadow map and fewer steps of bloom each saved less than 0.2 ms.
export const LEVELS={
  low:{steps:[[1.5e6,.6],[1.5e6,.53],[1.2e6,.53],[1e6,.5]],taa:true,ao:false,aoScale:.5,reflections:false,shafts:false,shaftScale:.25,shadowSize:1024,shadeTaps:6,motionBlur:false,bloomLevels:5,smoke:10,detail:0},
  medium:{steps:[[2.2e6,.67],[2.2e6,.62],[2.2e6,.57],[2.2e6,.53],[2.2e6,.495],[1.85e6,.54],[1.5e6,.6]],taa:true,ao:true,aoScale:.5,reflections:true,shafts:true,shaftScale:.4,shadowSize:2048,shadeTaps:10,motionBlur:true,bloomLevels:6,smoke:14,detail:1},
  high:{steps:[[5.2e6,.77],[5.2e6,.72],[5.2e6,.67],[4.2e6,.67],[3.2e6,.67],[2.6e6,.67]],taa:true,ao:true,aoScale:.5,reflections:true,shafts:true,shaftScale:.5,shadowSize:4096,shadeTaps:16,motionBlur:true,bloomLevels:6,smoke:20,detail:1}
}
export const ORDER=Object.keys(LEVELS)
// The most pixels that a canvas gets: a 4K screen.
export const CANVAS=8.3e6
// Milliseconds of the graphics card for a picture of a duel on an M1. Only its shape matters: how much of the
// time is left after a step.
export const cost=([pixels,scale])=>4.9+(2.3+7.8*scale*scale)*pixels/1e6
