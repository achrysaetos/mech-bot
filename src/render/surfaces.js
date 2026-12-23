// How to use each scan. `metres` is what one repeat covers, `rough` is [middle, half the range], `relief` is how strongly
// the slopes tilt the normal, `tone` how much of the scan's brightness to use. The colour is the scan's own, which is set
// to the light that the real material gives back. PAINT has none: it is a finish on top of your colour.
// These look right in low sun and under a grey sky. WEAR and GLASS are masks and have no entry.
export const SURFACES={
  STEEL:{metres:1.6,metal:1,rough:[.38,.16],relief:.16,tone:1},
  RUST:{metres:2,metal:0,rough:[.84,.12],relief:.5,tone:1},
  CONCRETE:{metres:4,metal:0,rough:[.8,.14],relief:.4,tone:1},
  CRACKS:{metres:6,metal:0,rough:[.86,.1],relief:.9,tone:1},
  TREAD:{metres:1.5,metal:1,rough:[.44,.16],relief:1,tone:1},
  RUBBLE:{metres:2,metal:0,rough:[.92,.07],relief:1.1,tone:1},
  CAST:{metres:1.2,metal:1,rough:[.52,.18],relief:.3,tone:.8},
  RUBBER:{metres:1,metal:0,rough:[.72,.18],relief:.25,tone:.9},
  PAINT:{metres:1.4,metal:0,rough:[.52,.18],relief:.07,tone:1,colour:[.16,.045,.035]},
  WALL:{metres:4,metal:0,rough:[.84,.12],relief:.8,tone:1},
  ASPHALT:{metres:3,metal:0,rough:[.88,.1],relief:.5,tone:.8},
  GRATE:{metres:1.6,metal:1,rough:[.5,.2],relief:1.2,tone:1},
  CLAD:{metres:4,metal:1,rough:[.46,.2],relief:1.4,tone:1},
  HOSE:{metres:.5,metal:0,rough:[.62,.2],relief:.45,tone:1}
}
