// What cut.mjs makes from the shots: `at` and `seconds` are the part of the shot that is used.
// Moving pictures without sound, for the page itself: 12 pictures a second, or `fps`, and 800 wide, or `wide`.
const BARS='1280:536:0:92'   // without the black bars of a scene
export const CUTS={
  storm:{seconds:7,fps:24},
  garage:{at:.5,seconds:9},
  play:{seconds:8.5,wide:960},
  swap:{seconds:9},
  crew:{at:1.6,seconds:8.8},
  finish:{seconds:8.6,crop:BARS},
  fire:{seconds:4.6},
  entrance:{at:.9,seconds:7.6,crop:BARS},
  leg:{seconds:5.8,crop:'1040:585:80:60',wide:560},
  kestrel:{seconds:6,crop:'960:540:100:110',wide:560},
  thunderhead:{seconds:7,crop:'960:540:130:120',wide:560},
  longreach:{seconds:7.4,wide:560},
  broadside:{seconds:6.5,wide:560},
  stiletto:{seconds:4.8,wide:560}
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
