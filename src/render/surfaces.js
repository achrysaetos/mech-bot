// How to use each scan: metres that one repeat covers, metalness, roughness [middle, half the range], how strongly the
// slopes tilt the normal and how much of the scan's brightness to use. The colour is the scan's own times `bright`,
// or `colour` (linear) where the scan has no useful one. Starting values that look right in daylight and at dusk.
export const SURFACES={
  STEEL:{metres:1.6,metal:1,rough:[.38,.16],relief:.35,tone:.9,colour:[.42,.41,.39]},
  RUST:{metres:2,metal:0,rough:[.82,.14],relief:.6,tone:1,bright:1.5},
  CONCRETE:{metres:4,metal:0,rough:[.8,.14],relief:.45,tone:.9,bright:1.9},
  CRACKS:{metres:5,metal:0,rough:[.86,.1],relief:.9,tone:1,bright:1},
  TREAD:{metres:1.5,metal:1,rough:[.42,.14],relief:1.1,tone:1,colour:[.3,.3,.3]}
}
