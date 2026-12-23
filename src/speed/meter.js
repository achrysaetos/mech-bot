// Times what the graphics card does for each step of a picture. It wraps the two calls of the
// renderer through which every step goes, so a new step is measured without code here. A step is
// called after its override material, its scene or its full-screen mesh. Browsers without
// timer queries, such as Safari, still get draw calls and triangles.
const nameOf=(scene,k)=>scene.overrideMaterial?.name||scene.overrideMaterial?.type||scene.name||(scene.isMesh&&(scene.material.name||'step '+k))||'solids'

export function meter(r){
  const gl=r.getContext(),timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const {render}=r,{render:shade}=r.shadowMap,spare=[],waiting=[],steps=new Map(),open=[]
  let live=false,running=null,k=0
  const entry=name=>{
    if(!steps.has(name))steps.set(name,{name,ms:0,calls:0,triangles:0,times:0})
    return steps.get(name)
  }
  // One query at a time is allowed, so a step inside another one interrupts it.
  function pause(){
    if(!running)return
    gl.endQuery(timer.TIME_ELAPSED_EXT);waiting.push(running);running=null
  }
  function resume(name){
    if(!timer)return
    running={name,query:spare.pop()??gl.createQuery()}
    gl.beginQuery(timer.TIME_ELAPSED_EXT,running.query)
  }
  function step(name,draw){
    pause();open.push(name);resume(name)
    // The shadow map draws inside a picture, which counts its triangles too.
    const {render:info}=r.info,inside=name==='shadow map',calls=info.calls,triangles=info.triangles,it=entry(name)
    draw()
    it.times++
    it.calls+=info.calls-(inside?calls:0);it.triangles+=info.triangles-(inside?triangles:0)
    if(inside){const outer=entry(open.at(-2));outer.calls-=info.calls-calls;outer.triangles-=info.triangles-triangles}
    pause();open.pop()
    if(open.length)resume(open.at(-1))
  }
  r.render=function(scene,camera){
    if(!live)return render.call(r,scene,camera)
    step(nameOf(scene,k++),()=>render.call(r,scene,camera))
  }
  r.shadowMap.render=function(...args){
    if(!live||!args[0].length||!r.shadowMap.enabled||!r.shadowMap.autoUpdate&&!r.shadowMap.needsUpdate)return shade.apply(r.shadowMap,args)
    step('shadow map',()=>shade.apply(r.shadowMap,args))
  }
  // Answers come a few pictures later. `lost` tells that the card was busy with something else.
  function collect(){
    const lost=timer&&gl.getParameter(timer.GPU_DISJOINT_EXT)
    while(waiting.length&&(lost||gl.getQueryParameter(waiting[0].query,gl.QUERY_RESULT_AVAILABLE))){
      const {name,query}=waiting.shift()
      if(!lost)entry(name).ms+=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
      spare.push(query)
    }
    return waiting.length
  }
  return {
    timed:!!timer,collect,
    picture(){k=0},
    start(){steps.clear();live=true},
    stop(){live=false},
    // Averages over the pictures drawn since start().
    read:pictures=>[...steps.values()].map(s=>({name:s.name,ms:timer?+(s.ms/pictures).toFixed(3):null,calls:Math.round(s.calls/pictures),triangles:Math.round(s.triangles/pictures)}))
  }
}
