// Encoders put a moment of silence in front, and not every browser takes it away again.
export function trim(x){
  let top=0,from=0
  for(let i=0;i<x.length;i++)top=Math.max(top,Math.abs(x[i]))
  while(from<x.length&&Math.abs(x[from])<top*.012)from++
  return x.slice(Math.max(0,from-40))
}
