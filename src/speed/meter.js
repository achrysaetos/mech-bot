// Times each step of a picture. It wraps the two calls of the renderer that every step goes
// through, so a new step is measured without code here. A step is called after its override
// material, its scene or its full-screen mesh.
//
// The card is made to finish after each step. Timer queries would not do: Chrome on a Mac hands
// the card several steps in one packet and gives each of them the time of the whole packet.
const nameOf=(scene,k)=>scene.overrideMaterial?.name||scene.overrideMaterial?.type||scene.name||(scene.isMesh&&(scene.material.name||'full screen '+k))||'solids'

export function meter(r){
  const gl=r.getContext(),{render,setRenderTarget}=r,{render:shade}=r.shadowMap,steps=new Map()
  const pixel={[gl.UNSIGNED_BYTE]:new Uint8Array(4),[gl.HALF_FLOAT]:new Uint16Array(4),[gl.FLOAT]:new Float32Array(4)}
  let live=false,k=0,since=0,shadow=null,last=null
  // Reading a pixel back is the one call that waits for the card in every browser. It waits only
  // for the pictures that the pixel depends on, so it has to come from what was drawn last.
  function finish(target=null){
    const bound=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),made=target&&r.properties.get(target).__webglFramebuffer
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,(Array.isArray(made)?made.flat()[0]:made)??null)
    const type=gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE)
    gl.readPixels(0,0,1,1,gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_FORMAT),type,pixel[type]??pixel[gl.UNSIGNED_BYTE])
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,bound)
  }
  r.setRenderTarget=function(target,...rest){last=target;return setRenderTarget.call(r,target,...rest)}
  // Give the time since the last call to `name`.
  function charge(name,calls=0,triangles=0,target=last){
    finish(target)
    const now=performance.now()
    if(!steps.has(name))steps.set(name,{name,ms:0,calls:0,triangles:0})
    const it=steps.get(name)
    it.ms+=now-since;it.calls+=calls;it.triangles+=triangles;since=now
  }
  r.render=function(scene,camera){
    if(!live)return render.call(r,scene,camera)
    charge('between');shadow={calls:0,triangles:0}
    render.call(r,scene,camera)
    const {calls,triangles}=r.info.render
    charge(nameOf(scene,++k),calls-shadow.calls,triangles-shadow.triangles)
  }
  // The shadow map is drawn inside a picture. three.js counts both together.
  r.shadowMap.render=function(...args){
    if(!live||!args[0].length||!r.shadowMap.enabled||!r.shadowMap.autoUpdate&&!r.shadowMap.needsUpdate)return shade.apply(r.shadowMap,args)
    const {calls,triangles}=r.info.render
    charge('between')
    let map=null
    const {setRenderTarget:set}=r
    r.setRenderTarget=(target,...rest)=>{if(target)map=target;return set(target,...rest)}
    shade.apply(r.shadowMap,args)
    r.setRenderTarget=set
    shadow={calls:r.info.render.calls-calls,triangles:r.info.render.triangles-triangles}
    charge('shadow map',shadow.calls,shadow.triangles,map)
  }
  return {finish,
    // Averages over `times` pictures, and what the waiting itself costs per step.
    run(times,picture){
      finish()
      const t=performance.now()
      for(let i=0;i<20;i++)finish()
      const wait=(performance.now()-t)/20
      steps.clear();live=true;since=performance.now()
      for(let i=0;i<times;i++){k=0;picture();charge('between')}
      live=false
      return {wait:+wait.toFixed(2),steps:[...steps.values()].map(s=>({name:s.name,ms:+(s.ms/times).toFixed(2),calls:Math.round(s.calls/times),triangles:Math.round(s.triangles/times)}))}
    }
  }
}
