// The finishes that Forge parts can use: sRGB colour, metallic fraction, roughness, then
// emissive colour and strength for the parts that glow. A mech overrides or adds entries
// with `finishes` in its blueprint.
// `ember` is steel that is meant to get hot: it looks like dark steel until its part heats up.
export const palette={
  light:[0x908981,.28,.51],armor:[0x7f786f,.36,.487],mid:[0x635d5b,.46,.475],
  frame:[0x47464b,.59,.439],graphite:[0x585456,.53,.46],dark:[0x2b2b31,.53,.438],
  rubber:[0x1f1e21,.076,.67],gap:[0x111117,.28,.62],nickel:[0x999899,.84,.32],
  bronze:[0x82634e,.69,.451],chrome:[0xc6c7c4,.89,.206],ivory:[0xeae4cf,.11,.424],amber:[0xf19c47,.32,.39],
  glass:[0x331320,.51,.141],ember:[0x332d2b,.72,.42],signal:[0xe31232,.11,.235,0xff0022,2.25],hot:[0xff9595,.07,.21,0xff2349,4.8]
}
// Finishes that stay clean: no overspray or scratches.
export const PLAIN=['hot','signal','ivory','glass']
// 'pike/ivory' is the ivory of a gun that has its own paint.
export const plain=name=>PLAIN.includes(name.split('/').pop())
// Emissive strength that a full byte stands for in the fight version.
export const GLOW=8
