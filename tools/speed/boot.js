// Runs the game of any pushed commit inside a blank page, straight from the source files, so that
// a machine with a real graphics card can measure it without a build or a download:
//   (await (0,eval)(await (await fetch(raw+'/tools/speed/boot.js')).text()))({raw,ids:[...]})
// `test` is the address of a commit to take the speed test from, for commits that have none.
(async({raw,test=raw,ids,three='https://unpkg.com/three@0.187.0/',query='?verify',hash='#arena'})=>{
  const text=async path=>{
    const answer=await fetch((path.startsWith('src/speed/')?test:raw)+'/'+path)
    if(!answer.ok)throw Error(path+' '+answer.status)
    return answer.text()
  }
  const blob=code=>URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
  // Fonts, pictures and sounds: what tools/build.mjs makes of each kind of file.
  const loaders=Object.fromEntries([...(await text('tools/build.mjs')).matchAll(/'(\.\w+)':'(\w+)'/g)].map(m=>[m[1],m[2]]))
  const asset=async(path,kind)=>{
    const answer=await fetch(raw+'/'+path)
    if(!answer.ok)throw Error(path+' '+answer.status)
    if(kind==='text')return blob('export default '+JSON.stringify(await answer.text()))
    const url=URL.createObjectURL(await answer.blob())
    return blob(kind==='binary'?`export default new Uint8Array(await (await fetch('${url}')).arrayBuffer())`:`export default '${url}'`)
  }
  // The recordings only play in the page that tools/build.mjs makes.
  const imports={three:three+'build/three.module.js','three/addons/':three+'examples/jsm/',clips:blob('export const clips={}')},seen=new Set(),loads=[]
  // Every file gets a name in the import map, because a blob has no folder to import from.
  const part=path=>{
    if(!seen.has(path)){
      seen.add(path)
      const kind=loaders[path.match(/\.\w+$/)[0]]
      loads.push(kind?asset(path,kind).then(url=>{imports['game/'+path]=url}):text(path).then(code=>{
        if(path==='src/arena/arena.js')code=code.replace('window.arena=mode','window.arena=mode;window.parts={mode,r,pipeline,canvas}')
        // The sound bakes in a worker of its own. Here that worker does nothing.
        code=code.replace(/(['"])worker:[^'"]+\1/g,"'"+blob("export default ''")+"'")
        code=code.replace(/((?:from|import)\s*)(['"])(\.[^'"]+)\2/g,(_,word,q,near)=>word+q+part(new URL(near,'http://x/'+path).pathname.slice(1))+q)
        imports['game/'+path]=blob(code+'\n//# sourceURL='+path)
      }))
    }
    return 'game/'+path
  }
  const viewer=part('src/viewer.js'),arena=part('src/arena/arena.js'),bench=part('src/speed/bench.js'),mechs=ids.map(id=>part('src/mechs/'+id+'/mech.js'))
  for(let i=0;i<loads.length;i++)await loads[i]
  imports.arena=imports[arena]
  imports.mechs=blob(mechs.map((u,i)=>`import m${i} from '${u}'`).join('\n')+`\nexport const mechs=[${mechs.map((_,i)=>'m'+i)}]`)
  const map=document.createElement('script')
  map.type='importmap';map.textContent=JSON.stringify({imports})
  const [page,style]=await Promise.all([text('src/page.html'),text('src/hud.css')])
  const made=new DOMParser().parseFromString(page.replace('/* HUD */',()=>style),'text/html')
  history.replaceState(null,'',query+hash)
  document.head.replaceChildren(map,...made.head.querySelectorAll('style,meta[name=viewport]'))
  document.body.replaceChildren(...made.body.childNodes)
  await import(viewer)
  const {bench:measure}=await import(bench)
  for(let i=0;i<600&&!document.body.dataset.error&&!(window.arena?.match&&document.body.classList.contains('ready'));i++)await new Promise(ok=>setTimeout(ok,50))
  if(window.parts)window.speed=measure(window.parts)
  return document.body.dataset.error||(window.arena?.match?'ready ':'slow ')+Math.round(performance.now())
})
