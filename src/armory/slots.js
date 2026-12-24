// Where things go on a mech, and which button works each of them.
export const SLOTS=['right','left','shoulders','back','hip','armor']
export const NAMES={right:'Right hand',left:'Left hand',shoulders:'Shoulders',back:'Back',hip:'Hip',armor:'Armor'}
// The buttons that work an item, in the order in which the display lists them: the name of the input, what the player
// reads on the screen, and the codes of its keys. Mouse: a bit of event.buttons.
export const INPUTS=[
  {id:'primary',key:'LMB',codes:['Mouse1','KeyJ']},
  {id:'secondary',key:'RMB',codes:['Mouse2','KeyK']},
  {id:'special',key:'F',codes:['Mouse4','KeyF','KeyL']},
  {id:'hip',key:'1',codes:['Digit1']},
  {id:'back',key:'2',codes:['Digit2']}
]
// The input that fires a weapon in this slot, or sets off the gear in it. A mech can say otherwise with
// `triggers` in its armory. Armor works by itself.
export const TRIGGERS={right:'primary',left:'secondary',shoulders:'special',back:'back',hip:'hip'}
// The hand that takes a gun from a crane in a fight. A class keeps what makes it what it is, so that is the other one.
export const trades=({right,left})=>right?.fixed&&!left?.fixed?'L':'R'
// What kind of item each slot takes.
export const TAKES={right:'hand',left:'hand',shoulders:'shoulders',back:'back',hip:'hip',armor:'armor'}
