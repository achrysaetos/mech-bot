// What each part of the light and the surfaces costs. It takes one part after another out of the shaders of the
// solids, draws the same moment again and gives the milliseconds that this saves. Run it in a page that has
// window.pipeline and window.arena, or window.parts from boot.js, with a fight on the screen:
//   (0,eval)(await (await fetch(raw+'/tools/speed/parts.js')).text())({times:12})
(async({times=12,only=null}={})=>{
  const {pipeline,mode,r}=window.parts??{pipeline:window.pipeline,mode:window.arena,r:window.pipeline.frame.r},{frame}=pipeline,{scene}=frame,gl=r.getContext()
  const cut={
    'key shadow':[['keyShade(spotAt,faceN)','1.']],
    'floodlights':[['if(floodCount>0)fourFloods(','if(false)fourFloods('],[/if\(i>=floodCount\)break;/g,'break;']],
    'lamps':[[/if\(i>=poolCount\)break;/g,'break;']],
    'edge light':[['#ifdef LIT_KICK','#ifdef NEVER']],
    'surroundings':[['iblIrradiance+=PI*textureLod(envMap,faceN,ENVMAP_MAX_LOD).rgb*envMapIntensity;','iblIrradiance+=vec3(.3);'],['radiance+=textureLod(envMap,roomward(spotAt,bounce),roughnessToMip(material.roughness)).rgb*envMapIntensity;','radiance+=vec3(.3);']],
    'mirror in wet floor':[['if(material.roughness<dull)seen=','if(false)seen=']],
    'dark corners':[['vec2 corner=cornersAt(vViewPosition.z);','vec2 corner=vec2(1.);'],['float cavity=cornersAt(vViewPosition.z).x;','float cavity=1.;']],
    'marks on the floor':[['vec4 mark=',(s=>s.replace(/vec4 mark=[^;]+;/,'vec4 mark=vec4(0.);'))]],
    'damage on the floor':[['vec4 hit=scar(p);','vec4 hit=vec4(0.);']],
    'wear on mechs':[[/\n\s*worn\(diffuseColor[^;]+;/,'']],
    'damage on mechs':[[/\n\s*scars\(diffuseColor[^;]+;/,'']],
    'tilt on mechs':[[/normal=normalize\(normal\+tilted\([^;]+;/g,'']],
    'all light':[['#include <lights_physical_fragment>','#include <lights_physical_fragment>\n#define SKIP'],[/float keyFace=dot\(faceN,keyDir\),keyLit=0\.;/,'float keyFace=-1.,keyLit=0.;'],['if(floodCount>0)fourFloods(','if(false)fourFloods('],[/if\(i>=floodCount\)break;/g,'break;'],[/if\(i>=poolCount\)break;/g,'break;'],['#ifdef LIT_KICK','#ifdef NEVER'],['if(material.roughness<dull)seen=','if(false)seen=']],
    'everything':[['void main() {','void main() {\nif(floodCount>=0){gl_FragColor=vec4(.2,.2,.2,1.);return;}']]
  }
  const mats=new Set();scene.traverse(o=>{for(const m of [o.material].flat())if(m?.userData?.lit)mats.add(m)})
  let trial=''
  for(const m of mats){
    if(m.userData.trial)continue
    m.userData.trial=true
    const {onBeforeCompile:own,customProgramCacheKey:key}=m
    m.onBeforeCompile=function(s,r){
      own.call(this,s,r)
      for(const [from,to] of cut[trial]??[]){
        if(typeof to==='function'){s.fragmentShader=to(s.fragmentShader)}
        else s.fragmentShader=s.fragmentShader.replace(from,()=>to)
      }
    }
    m.customProgramCacheKey=()=>trial+' '+key()
  }
  const pixel=new Uint8Array(4),done=()=>{r.setRenderTarget(null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)}
  const paint=()=>mode.paint(window.sharp_)
  const time=()=>{
    for(let i=0;i<4;i++)paint();done()
    const list=[]
    for(let k=0;k<5;k++){const t=performance.now();for(let i=0;i<times;i++)paint();done();list.push((performance.now()-t)/times)}
    return list.sort((a,b)=>a-b)[2]
  }
  const use=name=>{trial=name;for(const m of mats)m.needsUpdate=true}
  const out={},base=()=>{use('');return time()}
  let was=base();out['whole picture']=+was.toFixed(2)
  const names=Object.keys(cut).filter(n=>!only||only.includes(n))
  for(const name of names){use(name);const ms=time(),now=base();out[name]=+((was+now)/2-ms).toFixed(2);was=now}
  // The same with cheaper reads of the scans.
  const maps=[...new Set([...mats].map(m=>r.properties.get(m).uniforms).flatMap(u=>[u?.scanMap?.value,u?.scanTint?.value]).filter(Boolean))]
  if(maps.length&&!only){
    const wide=maps[0].anisotropy
    for(const n of [4,2,1]){
      for(const t of maps){t.anisotropy=n;const ext=gl.getExtension('EXT_texture_filter_anisotropic');gl.bindTexture(gl.TEXTURE_2D_ARRAY,r.properties.get(t).__webglTexture);gl.texParameterf(gl.TEXTURE_2D_ARRAY,ext.TEXTURE_MAX_ANISOTROPY_EXT,n)}
      r.resetState();out['anisotropy '+n]=+(was-time()).toFixed(2)
    }
    for(const t of maps){const ext=gl.getExtension('EXT_texture_filter_anisotropic');gl.bindTexture(gl.TEXTURE_2D_ARRAY,r.properties.get(t).__webglTexture);gl.texParameterf(gl.TEXTURE_2D_ARRAY,ext.TEXTURE_MAX_ANISOTROPY_EXT,wide);t.anisotropy=wide}
    r.resetState()
  }
  const q=pipeline.quality,taps=q.shadeTaps
  if(!only){for(const n of [6,4]){q.shadeTaps=n;out['shadow samples '+n]=+(was-time()).toFixed(2)}q.shadeTaps=taps}
  return out
})
