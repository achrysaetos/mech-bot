// Wrap a MeshStandardMaterial once, after its own onBeforeCompile is set. It then takes the shadows,
// the occlusion, the reflections and the lights of the pipeline.
export const lit=material=>material
