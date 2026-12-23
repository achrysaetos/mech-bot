// What cut.mjs makes from the shots: `at` and `seconds` are the part of the shot that is used.
// Moving pictures without sound, for the page itself: 12 pictures a second, or `fps`.
export const CUTS={
  storm:{seconds:7,fps:24},
  garage:{at:.5,seconds:9},
  play:{seconds:8.5},
  swap:{seconds:9},
  crew:{at:1.6,seconds:8.8},
  finish:{seconds:8.6,crop:'1280:536:0:92'}   // without the black bars of the scene
}
export const STILLS=['title','fitting','wall','choice','phone']
// Pictures of one mech, side by side.
export const INSPECTOR=['final','clay','normal']
// The one long film, with its sound.
export const FILM=[
  {shot:'garage',at:1,seconds:8.6},
  {shot:'swap',seconds:9},
  {shot:'storm',seconds:7},
  {shot:'crew',at:4.4,seconds:4.6},
  {shot:'finish',seconds:8.8}
]
