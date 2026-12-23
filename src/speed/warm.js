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

// Starts every shader that `paint` needs, all at once, and draws nothing. One after another they take
// 3.4 s on an M1 the first time that somebody opens the page, and together 0.9 s, on other cores than
// this one. So the page builds the mechs in the meantime.
export function launch(r,root,paint){
  const {render}=r
  r.render=(scene,camera)=>{
    const over=scene.overrideMaterial,seen=[]
    scene.traverseVisible(o=>{if(o.material&&o.layers.test(camera.layers))seen.push(over?Object.create(o,{material:{value:over}}):o)})
    r.compile({traverse:visit=>seen.forEach(visit),traverseVisible(){}},camera,scene)
  }
  try{warm(root,paint)}finally{r.render=render}
}
export async function launched(r,patience=2e4){
  const end=performance.now()+patience
  while(performance.now()<end&&!r.info.programs.every(p=>p.isReady()))await new Promise(ok=>setTimeout(ok,10))
}
