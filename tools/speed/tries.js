// Which change to the shaders of the solids is worth having? It draws only the solids of one moment, again and
// again, with one change after another in a new order each round, and compares each with the same shaders without
// it from the same round. So a Mac that gets warm, or changes its clock, does not favour any of them. Run it like
// parts.js, with a fight on the screen:
//   (0,eval)(await (await fetch(raw+'/tools/speed/tries.js')).text())({rounds:10})
// It gives the milliseconds of the solids, and for each change what it saves with the error of that number.
(async({rounds=10,draws=4,only=null,look=null}={})=>{
  const {pipeline,mode,r}=window.parts??{pipeline:window.pipeline,mode:window.arena,r:window.pipeline.frame.r},{frame}=pipeline,{scene,prepass}=frame,{camera}=mode.eye
  // Every textureGrad(map,at,dx,dy) becomes what `to` makes of its four parts.
  const grads=(s,to)=>{
    let out='',i=0
    for(let k;(k=s.indexOf('textureGrad(',i))>=0;){
      let depth=0,j=k+12,parts=[],from=j
      for(;;j++){const c=s[j];if(c==='('||c==='[')depth++;else if(c===')'&&!depth||c===','&&!depth){parts.push(s.slice(from,j));from=j+1;if(c===')')break}else if(c===')'||c===']')depth--}
      out+=s.slice(i,k)+to(...parts);i=j+1
    }
    return out+s.slice(i)
  }
  const none=[]
  const noKick=[['#ifdef LIT_KICK','#ifdef NEVER']],noPool=[[/if\(i>=poolCount\)break;/g,'break;']],noFloods=[['if(floodCount>0)fourFloods(','if(false)fourFloods('],[/if\(i>=floodCount\)break;/g,'break;']]
  const noWorn=[[/\n\s*worn\(diffuseColor[^;]+;/,'']],noScars=[[/\n\s*scars\(diffuseColor[^;]+;/,'']],noTilt=[[/normal=normalize\(normal\+tilted\([^;]+;/g,'']]
  const tries={
    'flat colour':[['void main() {','void main() {\nif(floodCount>=0){gl_FragColor=vec4(.2,.2,.2,1.);return;}']],
    'no edge light':noKick,'no lamps':noPool,'no floodlights':noFloods,'no edge light, lamps, floodlights':[...noKick,...noPool,...noFloods],
    'edge light from the camera':[['vec3 off=normalize(vec3(-toEye.x+toEye.z*.45,.7,-toEye.z-toEye.x*.45));','vec3 eyes=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]),off=normalize(vec3(-eyes.x+eyes.z*.45,.7,-eyes.z-eyes.x*.45));']],
    'no key shadow':[['keyShade(spotAt,faceN)','1.']],
    'key shadow, search only':[['if(count>5.5)return 0.;','return 1.-count/6.;']],
    'key shadow, not turned':[['float turn=dither(gl_FragCoord.xy+turnBy)*6.2831853','float turn=0.']],
    'no surroundings':[['iblIrradiance+=PI*textureLod(envMap,faceN,ENVMAP_MAX_LOD).rgb*envMapIntensity;','iblIrradiance+=vec3(.3);'],['radiance+=textureLod(envMap,roomward(spotAt,bounce),roughnessToMip(material.roughness)).rgb*envMapIntensity;','radiance+=vec3(.1);']],
    'no wear, damage, tilt':[...noWorn,...noScars,...noTilt],'no wear':noWorn,'no damage':noScars,'no tilt':noTilt,
    'no floor damage':[['vec4 hit=scar(p);','vec4 hit=vec4(0.);']],
    'no holes':[[/peepAt\((spot|vWorld)\);/,'']],
    'reads without slopes':[s=>grads(s,(map,at)=>`texture(${map},${at},log2(finer))`)],
    'one read per slope':[s=>grads(s,(map,at,dx,dy)=>`textureLod(${map},${at},log2(1024.*sqrt(max(length(${dx})*length(${dy}),1e-12))))`)],
    'half precision':[s=>s.replace('void main() {','precision mediump float;\nvoid main() {')]
  }
  // `look` draws one of them on the screen instead, to see that it still works.
  const mats=new Set();scene.traverse(o=>{for(const m of [o.material].flat())if(m?.userData?.lit)mats.add(m)})
  let now='';const found={},run=performance.now()
  for(const m of mats){
    const {own,key}=m.userData.untried??={own:m.onBeforeCompile,key:m.customProgramCacheKey}
    m.onBeforeCompile=function(s,r){
      own.call(this,s,r)
      const before=s.fragmentShader
      for(const rule of tries[now]??none)s.fragmentShader=typeof rule==='function'?rule(s.fragmentShader):s.fragmentShader.replace(rule[0],()=>rule[1])
      if(s.fragmentShader!==before)found[now]=(found[now]||0)+1
    }
    m.customProgramCacheKey=()=>'try '+run+now+' '+key.call(m)
  }
  const use=name=>{now=name;for(const m of mats)m.needsUpdate=true}
  if(look!==null){use(look);mode.paint(window.sharp_);return found}
  const names=Object.keys(tries).filter(n=>!only||only.includes(n)),pixel=new Uint16Array(4),{layers}=camera,mask=layers.mask
  // The solids as frame.js draws them, over the depth of the prepass: the layers SOLID, DECAL and FAR.
  mode.paint(window.sharp_);prepass.run(r,scene,camera)
  const hdr=frame.hdr,solids=()=>{layers.mask=1|1<<3|1<<4;scene.background=null;r.autoClearDepth=false;r.setRenderTarget(hdr);r.render(scene,camera);r.autoClearDepth=true}
  const done=()=>r.readRenderTargetPixels(hdr,0,0,1,1,pixel)
  const auto=scene.matrixWorldAutoUpdate;scene.matrixWorldAutoUpdate=false
  for(const n of ['',...names]){use(n);solids();done()}
  const all=Object.fromEntries(['',...names].map(n=>[n,[]]))
  const time=n=>{use(n);solids();done();const t=performance.now();for(let i=0;i<draws;i++)solids();done();return (performance.now()-t)/draws}
  for(let k=0;k<rounds;k++){
    const order=[...names,'','',''].map(n=>[Math.random(),n]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]),got={},base=[]
    for(const n of order){const ms=time(n);if(n)got[n]=ms;else base.push(ms)}
    const middle=base.sort((a,b)=>a-b)[1];all[''].push(middle)
    for(const n of names)all[n].push(middle-got[n])
    await new Promise(ok=>setTimeout(ok))
  }
  use('');layers.mask=mask;scene.matrixWorldAutoUpdate=auto;r.setRenderTarget(null)
  const sum=list=>{const a=[...list].sort((x,y)=>x-y).slice(1,-1),m=a.reduce((x,y)=>x+y,0)/a.length;return [m,Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/a.length/a.length)].map(x=>+x.toFixed(2))}
  const out={size:[hdr.width,hdr.height],'the solids':sum(all[''])}
  for(const n of names)out[n]=found[n]?sum(all[n]):'nothing changed'
  return out
})
