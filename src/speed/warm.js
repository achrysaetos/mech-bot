// Draws everything that a fight may show, once, while the loading screen covers the picture. The first
// time that a thing is drawn, its shader is compiled and its geometry and pictures go to the card. In
// the middle of a fight that is a visible hitch.
export function warm(root,paint){
  const undo=[]
  const set=(o,key,value)=>{const was=o[key];if(was!==value){undo.push(()=>{o[key]=was});o[key]=value}}
  function open(o,shown){
    shown&&=o.visible
    // A hidden light stays dark: another number of lights would compile every shader again.
    set(o,'visible',!o.isLight||shown)
    if(o.geometry){
      set(o,'frustumCulled',false)
      if(o.isInstancedMesh)set(o,'count',Math.max(1,o.count))
      if(o.geometry.isInstancedBufferGeometry)set(o.geometry,'instanceCount',Math.max(1,o.geometry.instanceCount))
    }
    for(const child of o.children)open(child,shown)
  }
  open(root,true)
  try{paint()}finally{undo.forEach(back=>back())}
}
