// Where each mech carries the boxes of the armory: the systems flush, mines and sounder, and the machine on its
// back. A seat is {joint, at, turn, mirror, scale, side} in the coordinates of the model, as in src/mechs/README.md.
export const SEATS={
  kestrel:{flush:{joint:'waist',at:[-1.45,6,-1.5]},mines:{joint:'waist',at:[0,5.3,-1.6]},sounder:{joint:'chest',at:[-1.6,9.7,-1.6]},frame:{joint:'chest',at:[0,7.2,-2.9]}},
  thunderhead:{flush:{joint:'waist',at:[1.6,5.9,-1.5]},mines:{joint:'waist',at:[0,5.2,-1.6]},sounder:{joint:'chest',at:[0,9.9,-1.4]},frame:{joint:'chest',at:[0,7.2,-2.6]}},
  longreach:{flush:{joint:'waist',at:[-1.9,6.4,-.9]},mines:{joint:'waist',at:[0,5.6,-1.5]},sounder:{joint:'chest',at:[-1.4,10.2,-1.2]},frame:{joint:'chest',at:[0,8,-2]}},
  broadside:{flush:{joint:'waist',at:[0,6.1,-1.9]},mines:{joint:'waist',at:[0,5.1,-1.6]},sounder:{joint:'chest',at:[0,9.6,-1.6]},frame:{joint:'chest',at:[0,7.4,-2.8]}},
  stiletto:{flush:{joint:'waist',at:[0,6.6,-1.1],scale:.8},mines:{joint:'waist',at:[0,5.8,-1],scale:.8},sounder:{joint:'chest',at:[0,9.6,-1],scale:.8},frame:{joint:'chest',at:[0,8,-1.5],scale:.8}}
}
