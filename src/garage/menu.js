// Every screen around the fight, as flat ink over the picture. show(name,data) puts one up. The same name
// again changes only what is different, so the focus, the scroll and every movement go on.
import {el, key, look} from '../ui/look.js'
import {css} from './menu.css.js'

const OUT='cubic-bezier(.16,1,.3,1)',SEEN='mech-bot.walked'
const calm=matchMedia('(prefers-reduced-motion:reduce)'),desk=matchMedia('(hover:hover) and (pointer:fine)')
const SCALE={Weight:70,'Top speed':100,Armour:2200}      // the full length of the line under a fact
const move=(node,frames,options)=>calm.matches?null:node.animate(frames,{easing:OUT,fill:'backwards',...options})

// ---- how things come and go ----
// The clip moves with the text, so a line seems to come out from under its own lower edge.
const cut=(top,right,bottom,left)=>`inset(${top} ${right} ${bottom} ${left})`
const rise=(node,delay=0)=>move(node,{transform:['translateY(1.15em)','none'],clipPath:[cut('0em','-9em','100%','-9em'),cut('-.3em','-9em','-.3em','-9em')]},{delay,duration:380})
// Without a first keyframe a movement goes on from wherever the one before it has got to.
const sink=node=>node.getAnimations().some(a=>a.currentTime<a.effect.getTiming().delay)?node.style.visibility='hidden':move(node,{transform:['translateY(-.9em)'],clipPath:[cut('.9em','-9em','-.3em','-9em')],opacity:[0]},{duration:170,fill:'both'})
const letter=(b,x,y,delay,leave)=>{
  // The window of the letter stays where it is: what has moved out of it on one side is cut off there.
  const window=cut(...[-y,x,y,-x].map(n=>Math.max(-6,n)+'%')),away=`translate(${x}%,${y}%)`
  return leave?move(b,{transform:[away],clipPath:[window]},{delay,duration:260,fill:'both'}):move(b,{transform:[away,'none'],clipPath:[window,cut('-6%','-6%','-6%','-6%')]},{delay,duration:400})
}
// Sets a huge name, letter by letter. `from` is the side it comes from: 1 right, -1 left, 0 below, null at once.
function lay(node,text,from=null){
  if(node.ariaLabel===text)return
  const old=node.lastElementChild,row=el('span',{'aria-hidden':'true'},...Array.from(text,c=>el(c===' '?'b.gap':'b',{},c)))
  node.ariaLabel=text;node.replaceChildren(...old?[old]:[],row)
  if(from===null||!old||calm.matches){old?.remove();return}
  old.className='was'
  const order=(list,i)=>(from<0?list.length-1-i:i)*13
  ;[...row.children].forEach((b,i,all)=>letter(b,from*100,from?0:100,40+order(all,i)))
  const last=[...old.children].map((b,i,all)=>letter(b,-from*100,from?0:-100,order(all,i),true)).at(from<0?0:-1)
  last.finished.then(()=>old.remove(),()=>{})
}
// A number runs to its value from wherever it is now.
const runs=new WeakMap(),plain=n=>Math.round(n).toLocaleString('en')
function roll(node,to,write=plain,wait=0){
  const from=runs.get(node)?.at??0,run={at:calm.matches?to:from},start=performance.now()+wait
  runs.set(node,run);node.textContent=write(run.at)
  const tick=now=>{
    if(runs.get(node)!==run)return
    const t=Math.min(1,Math.max(0,now-start)/420)
    run.at=t<1?from+(to-from)*(1-(1-t)**4):to;node.textContent=write(run.at)
    if(t<1)requestAnimationFrame(tick)
  }
  if(run.at!==to)requestAnimationFrame(tick)
}
function reword(node,text){
  if(node.textContent===text)return
  const first=!node.textContent
  node.textContent=text
  if(!first)rise(node,60)
}

// ---- parts ----
const drawn=(box,d)=>{const t=document.createElement('template');t.innerHTML=`<svg viewBox="0 0 ${box}" aria-hidden="true"><path d="${d}"/></svg>`;return t.content.firstChild}
const rule=()=>el('i.rule',{'data-in':'line'}),wash=(where='')=>el('i.wash'+where)
const button=(spec,text,k,run,...more)=>el('button.'+spec,{type:'button',ariaLabel:text,'aria-keyshortcuts':k,onclick:run,'data-in':''},key(k),...more)
const go=(text,k,run,kind='')=>button('go.st'+kind,text,k,run,text)
const heading=()=>el('h2.name.st',{'data-in':'name'})
const fire=kind=>dispatchEvent(new CustomEvent('garage',{detail:{type:'ui',kind}}))
// A small arrow under a sheet that goes on below its edge.
function fold(sheet){
  const mark=drawn('24 12','m2 2 10 8 10-8'),see=()=>mark.classList.toggle('on',sheet.scrollHeight-sheet.scrollTop-sheet.clientHeight>20)
  mark.classList.add('more');sheet.addEventListener('scroll',see,{passive:true})
  const eye=new ResizeObserver(see);eye.observe(sheet);for(const part of sheet.children)eye.observe(part)
  return mark
}
// "Right rotary cannon, Left rotary cannon" is one kind of gun, twice.
function armament(names){
  const count=new Map()
  for(const n of names){const kind=n.replace(/^(left|right) | (left|right)$/i,'');count.set(kind,(count.get(kind)??0)+1)}
  return [...count].map(([n,c])=>(n[0].toUpperCase()+n.slice(1)).replace(/ /g,'\u00a0')+(c>1?'\u00a0×'+c:'')).join(', ')
}

// One list of the fitting: names on the left, what the chosen ones do beside them. The mark is a line that
// stretches from the old name to the new one.
function options(kind,title,pick,notes){
  const list=el('ul'),rows=el('div.rows',{},list),note=el('div.note.small'),node=el('section.gm-group.'+kind,{ariaLabel:title},rule(),el('h3.small.soft',{'data-in':''},title),rows,note)
  const marks=[],at=new Map();let ids=null
  const make=o=>{
    const b=el('button.opt',{type:'button','data-in':'',onclick:()=>pick(o.id)},el('b',{},o.name))
    if(o.mech){b.firstChild.append(drawn('24 24','M3 3 21 21M21 3 3 21'));b.append(el('span.small',{},o.mech))}
    if(o.beside)b.append(el('span.small',{},o.beside))
    return b
  }
  function put(mark,i,all){
    const deep=all>4&&kind==='guns'?Math.max(4,Math.ceil(all/2)):all,r=i%deep,c=i/deep|0,down=r>(mark.row??r)
    mark.row=r;mark.id=[...at.keys()][i]
    Object.assign(mark.node.style,{top:`calc(${r+.5}*var(--h) - .5em)`,bottom:`calc(${deep-r-.5}*var(--h) - .5em)`,left:c?'calc((100% + 1em)*var(--next) - .62em - 3px)':'',transition:`top ${down?.36:.2}s ${OUT},bottom ${down?.2:.36}s ${OUT},left .26s ${OUT}`})
  }
  return {node,set(all){
    const next=all.map(o=>o.id+(kind==='slots'?o.name:'')).join()
    if(next!==ids){
      const held=[...at].find(([,b])=>b===document.activeElement)?.[0],fresh=ids!==null
      ids=next;at.clear()
      for(const o of all)at.set(o.id,make(o))
      list.replaceChildren(...[...at.values()].map(b=>el('li',{},b)))
      node.style.setProperty('--deep',Math.max(4,Math.ceil(all.length/2)));node.classList.toggle('two',kind==='guns'&&all.length>4);node.classList.toggle('wide',kind==='foes'||kind==='slots'||kind==='guns'&&all.length>4)
      if(fresh)[...at.values()].forEach((b,i)=>rise(b,i*18))
      at.get(held)?.focus({preventScroll:true})
    }
    all.forEach(o=>{
      const b=at.get(o.id),svg=b.querySelector('svg')
      b.ariaPressed=String(!!o.on);b.disabled=o.fits===false
      if(svg)svg.style.display=o.beaten?'':'none'
      b.ariaLabel=o.name+(o.mech?', '+o.mech:'')+(o.beside?', '+o.beside:'')+(o.beaten?', beaten':'')+(b.disabled?', does not fit':'')
    })
    // Marks on names that stay chosen do not move. A free one goes to the name that has none.
    const on=all.filter(o=>o.on).map(o=>o.id),open=on.filter(id=>!marks.some(m=>m.id===id))
    while(marks.length<on.length){const m={node:el('i.mark',{'data-in':'mark'})};marks.push(m);rows.append(m.node)}
    while(marks.length>on.length)marks.pop().node.remove()
    for(const m of marks)put(m,[...at.keys()].indexOf(on.includes(m.id)?m.id:open.shift()),all.length)
    const said=notes(all),was=[...note.children].map(p=>p.textContent)
    if(said.map(([t])=>t).join()===was.join())return
    note.replaceChildren(...said.map(([t,soft])=>el(soft?'p.soft':'p',{'data-in':''},t)))
    if(was.length)[...note.children].forEach((p,i)=>was.includes(p.textContent)||rise(p,30+i*40))
  }}
}

// act: {begin,watch,inspect,back,fit(step),pick(what,id),launch,rematch,garage}
export function menu({title,act}){
  look();document.head.append(el('style',{},css))
  const said=el('p.gm-said',{role:'status'}),root=el('div.ui.gm',{},said),sign=document.querySelector('#loading div')
  document.body.append(root)
  // `side` is where the next mech comes from. `trace` is where the last name stood, for the one that follows it.
  let screen=null,view=null,busy=' ',side=null,trace=null,area=null,watch=0
  const needs={}
  const step=n=>{side=n;act.fit(n);side=null}

  function enter({node,name}){
    // The same name, somewhere else: it moves there first, and the rest waits until it has gone past.
    const same=trace&&trace.text===name?.ariaLabel&&performance.now()-trace.at<400,late=same?150:0
    // A wash starts as strong as it was the last time on this screen. Under the same name it grows out of the old one.
    if(same)for(const n of trace.node.querySelectorAll('.name,.wash'))n.style.visibility='hidden'
    for(const w of node.querySelectorAll('.wash')){
      w.style.setProperty('--need',w.need=needs[screen+w.className]??.6)
      const old=same&&trace.low,now=w.getBoundingClientRect()
      if(old&&old.top>now.top)move(w,{clipPath:[`inset(${old.top-now.top}px 0 0 0)`,'inset(0 0 0 0)']},{duration:420});else move(w,[{opacity:0,offset:0}],{duration:240})
    }
    ;[...node.querySelectorAll('[data-in]')].forEach((part,i)=>{
      const kind=part.getAttribute('data-in'),delay=late+Math.min(i*17,430)
      if(kind==='line')move(part,{transform:['scaleX(0)','none']},{delay,duration:420})
      else if(kind==='mark')move(part,{transform:['scaleY(0)','none']},{delay:delay+90,duration:300})
      else if(kind!=='name')rise(part,delay)
      else if(same){
        const a=trace.box,b=part.getBoundingClientRect()
        move(part,{transform:[`translate(${a.left-b.left}px,${a.bottom-b.bottom}px) scale(${a.height/b.height})`,'none']},{duration:420})
      }else[...part.lastElementChild.children].forEach((b,j)=>letter(b,0,100,delay+j*20))
    })
  }
  function leave({node,name}){
    if(name)trace={text:name.ariaLabel,box:name.getBoundingClientRect(),low:node.querySelector('.plate .wash,.wash')?.getBoundingClientRect(),node,at:performance.now()}
    node.inert=true;node.classList.add('gone')
    if(calm.matches){node.remove();return}
    for(const part of node.querySelectorAll('[data-in]'))if(part.getAttribute('data-in')!=='line')sink(part)
    move(node,{opacity:[1,1,0]},{duration:180,fill:'both',easing:'linear'}).finished.then(()=>node.remove(),()=>{})
  }
  // A few words at the lower left: what you stand before, or what you won.
  function plate(name,lines,button){
    const h=heading();lay(h,name)
    return {name:h,node:el('div.plate',{},wash(),h,...lines.map((t,i)=>el(i?'p.soft':'p.big',{'data-in':''},t)),...button?[button]:[])}
  }

  const draw={
    title(){
      const h=el('h1',{'data-in':'name'}),line=el('p',{'data-in':''}),sill=el('i.gm-sill',{'data-in':'line'})
      const way=(text,run)=>el('button.way',{type:'button',onclick:run,'data-in':''},text)
      lay(h,title)
      return {node:el('section.gm-title',{},el('button.all',{type:'button',ariaLabel:'Enter the garage',onclick:act.begin}),wash(),h,sill,
        el('div.gm-foot',{},line,el('p.soft',{'data-in':''},'Choose a mech, fit it out, walk it into the arena.'),el('div.ways',{},way('Watch a fight',act.watch),way('Inspect the mechs',act.inspect)))),
      set(){sill.classList.toggle('busy',!!busy);reword(line,busy||(root.dataset.hand==='touch'?'Tap to enter':'Press any key'))},
      // Any key at all, but not the ones that move the focus, belong to the browser or turn the sound off.
      key:e=>/^(Tab|Escape|F\d+|Shift|Control|Alt|Meta|CapsLock|ContextMenu|OS|KeyM$)/.test(e.code)?null:act.begin}
    },
    walk(){
      const dot=el('i.dot'),node=el('section.gm-walk',{},dot);let card=null,shown='',hint=null
      const forget=()=>{if(hint){leave({node:hint});hint=null;try{localStorage.setItem(SEEN,1)}catch{}}}
      try{if(!localStorage.getItem(SEEN))hint=el('p.hint',{},...root.dataset.hand==='touch'?['Drag to look','Tap a mech'].map(t=>el('span',{'data-in':''},t))
        :[['Walk','W','A','S','D'],['Jog','Shift'],['Look','Drag']].map(([t,...k])=>el('span',{'data-in':''},...k.map(key),t)))}catch{}
      if(hint){node.append(hint);setTimeout(forget,9000)}
      return {node,get name(){return card?.name},set({mech,gun}={}){
        const thing=mech??gun,name=thing?.name??''
        if(name===shown)return
        shown=name;dot.classList.toggle('on',!!mech)
        if(card)leave(card)
        card=null
        if(!thing)return
        forget()
        card=mech?plate(name,[mech.line],go('Take this mech','E',()=>act.fit(0))):plate(name,[gun.good,gun.cost])
        node.append(card.node);enter(card)
        said.textContent=name+(mech?'. Press E to take this mech.':'')
      },key:e=>card&&dot.classList.contains('on')&&(e.code==='KeyE'||e.code==='Enter')?()=>act.fit(0):null}
    },
    fit(){
      const h=heading(),line=el('p',{'data-in':''}),arms=el('p.soft.small',{'data-in':''}),facts=el('dl.gm-facts'),numbers=new Map()
      const pick=kind=>id=>act.pick(kind,id),one=(all,...of)=>{const o=all.find(o=>o.on);return o?of.map((k,i)=>[o[k],i>0]):[]}
      const guns=options('guns','Ask the crane for',pick('guns'),all=>one(all,'good','cost'))
      // The places on the mech, and under them what can go into the one that is open.
      let place=null,now=null
      const slots=options('slots','It carries',id=>{place=id;shelves(now);fire('move')},all=>now.over?[[`${now.over} t too heavy. Take something off.`]]:[]),shelf=options('guns','Put on',id=>act.pick(place,id||null),all=>all.filter(o=>o.on&&o.text).flatMap(o=>[[o.text],[`Good against ${o.good}. Bad against ${o.cost}.`,true]]))
      const shelves=s=>{
        now=s;if(!s.slots.some(o=>o.id===place))place=s.slots[0].id
        slots.set(s.slots.map(o=>({id:o.id,name:o.item?.name??'Nothing',beside:o.name,on:o.id===place})))
        shelf.set(s.slots.find(o=>o.id===place).choices.map(o=>({...o,id:o.id??'',beside:o.over&&!o.on?`${o.over} t too heavy`:o.mass+' t'})))
      }
      const foes=options('foes','Against',pick('rivals'),all=>one(all,'line'))
      const out=go('Walk out','Enter',act.launch),cap=out.firstChild;cap.className='key gm-cap'
      const turn=(name,k,n,d,...text)=>button('way.step.small',name,k,()=>step(n),drawn('12 24',d),...text)
      const steps=el('div.steps',{},turn('Previous mech','A',-1,'M10 2 2 12l8 10'),turn('Next mech','D',1,'m2 2 8 10-8 10',el('span',{},'Other mechs')),button('way.small','Back','Esc',act.back,'Back'))
      for(const b of steps.children)b.querySelector('svg')?.classList.add('chev')
      const sheet=el('div.gm-sheet',{},el('div.gm-who',{},line,facts,arms),slots.node,shelf.node,guns.node,foes.node),more=fold(sheet)
      const node=el('section.gm-fit.side',{},wash(),wash('.top'),h,sheet,el('div.gm-foot',{},more,out,steps),cap)
      const list=()=>[...sheet.querySelectorAll('.opt:enabled')]
      // The middle of something in the layout, without the movement that it is just making.
      const level=n=>{let y=n.offsetHeight/2;for(;n!==node;n=n.offsetParent)y+=n.offsetTop-n.offsetParent.scrollTop;return y}
      // The key cap stands beside whatever Enter does now.
      function aim(still){
        const at=document.activeElement,mine=node.contains(at)&&at.matches('button:focus-visible'),to=mine?at.matches('.opt')?at:null:out
        out.classList.toggle('idle',mine&&at!==out);cap.style.opacity=to||at===out?1:0
        if(!to)return
        cap.style.transition=still?'none':'';cap.style.transform=`translateY(${level(to)}px) translateY(-50%)`
      }
      node.addEventListener('focusin',()=>aim());node.addEventListener('focusout',()=>queueMicrotask(()=>node.isConnected&&aim()))
      sheet.addEventListener('scroll',()=>aim(true),{passive:true})
      const tall=matchMedia('(max-aspect-ratio:1/1)')
      return {node,name:h,lean(x){h.style.transform=x?`translateX(${x}px)`:'';h.style.transition=x?'none':'transform .3s '+OUT},
        set(s){
          const first=!h.ariaLabel
          lay(h,s.mech.name,first?null:side??1);reword(line,s.mech.line);reword(arms,armament(s.weapons))
          for(const [label,value,unit] of s.facts){
            if(!numbers.has(label)){
              const n=el('span'),bar=el('i');numbers.set(label,[n,bar])
              facts.append(el('div',{'data-in':''},el('dt.small.soft',{},el('span.bar',{},bar),label),el('dd',{},n,el('small',{},unit))))
              bar.style.transform='scaleX(0)'
            }
            const [n,bar]=numbers.get(label),wait=first?280:0
            roll(n,value,plain,wait);bar.style.transitionDelay=wait+'ms'
            requestAnimationFrame(()=>bar.style.transform=`scaleX(${Math.min(1,value/(SCALE[label]??value*1.5))})`)
          }
          shelves(s);guns.set(s.guns);foes.set(s.rivals)
          out.disabled=!!s.over
          if(said.dataset.of!==s.mech.id)said.textContent=s.mech.name+'. '+s.mech.line
          said.dataset.of=s.mech.id
          if(first){requestAnimationFrame(()=>aim(true));move(cap,{opacity:[0,0,1]},{duration:900,easing:'linear'})}
        },
        resize:()=>aim(true),
        free(){
          // A tall screen shows the upper body large, and the legs go on behind the text.
          return tall.matches?[-.5,.06,1.5,1.06]:[Math.min(.6,(sheet.getBoundingClientRect().right+24)/innerWidth),0,1,1]
        },
        key(e){
          const at=document.activeElement,all=list(),i=all.indexOf(at)
          const go=n=>()=>{const to=all[i<0?n>0?0:all.length-1:i+n];if(to){to.focus({preventScroll:true,focusVisible:true});to.scrollIntoView({block:'nearest',behavior:calm.matches?'auto':'smooth'})}else at.blur();fire('move')}
          return {ArrowUp:go(-1),ArrowDown:go(1),KeyW:go(-1),KeyS:go(1),ArrowLeft:()=>step(-1),KeyA:()=>step(-1),ArrowRight:()=>step(1),KeyD:()=>step(1),
            Enter:act.launch,NumpadEnter:act.launch,Space:()=>{},Escape:i<0?act.back:()=>{at.blur();fire('back')}}[e.code]
        }}
    },
    result(r){
      const h=heading(),table=el('div.gm-table',{},el('span'),el('span.small.you',{'data-in':''},'You'),el('span.small.foe',{'data-in':''},r.rival),rule())
      lay(h,r.title)
      for(const [label,...pair] of r.stats){
        const size=pair.map(v=>parseFloat(v)||0),top=Math.max(...size,1)
        table.append(el('span.small.soft',{'data-in':''},label),...pair.map((v,i)=>{
          const n=el('span'),unit=String(v).replace(/^[\d.]+/,''),bar=el('i.share.'+(i?'foe':'you'),{'data-in':'line'})
          bar.style.width=size[i]/top*100+'%';roll(n,size[i],x=>plain(x)+unit,260)
          return el('div',{'data-in':''},el('span.num',{},n),bar)
        }))
      }
      table.append(el('span.small.soft',{'data-in':''},'Damaged'),...r.broken.map(text=>el('p.small',{'data-in':'',style:'margin-bottom:.8em'},text[0].toUpperCase()+text.slice(1))))
      const fact=(label,text)=>[el('span.small.soft',{'data-in':''},label),el('span',{'data-in':'',style:'grid-column:2/4'},text)]
      table.append(...fact('Time',Math.floor(r.seconds/60)+':'+String(r.seconds%60).padStart(2,'0')),...fact('Record',`${r.record.won} won, ${r.record.lost} lost`))
      const gain=r.gun?[el('div.gm-gain',{},rule(),el('p.small.soft',{'data-in':'',style:'margin-top:.6em'},'You keep the'),el('h3.st.you',{'data-in':''},r.gun.name),el('p',{'data-in':''},r.gun.good),el('p.soft',{'data-in':''},r.gun.cost))]:[]
      said.textContent=`${r.title}. ${r.line}`
      const sheet=el('div.gm-sheet',{},el('p.big',{'data-in':''},r.line),table,...gain)
      return {node:el('section.gm-result.side',{},wash(),wash('.top'),h,sheet,el('div.gm-foot',{},fold(sheet),go('Rematch','R',act.rematch,'.second'),go('Garage','Enter',act.garage))),
        key:e=>({KeyR:act.rematch,Enter:act.garage,NumpadEnter:act.garage}[e.code])}
    },
    prize(gun){
      const p=plate(gun.name,['Yours. Ask the crane for it in your next fight.'],go('Go on','Enter',act.back))
      said.textContent=`${gun.name}. Yours.`
      return {name:p.name,node:el('section',{},p.node),key:e=>['Enter','NumpadEnter','Space','Escape'].includes(e.code)?act.back:null}
    }
  }

  // ---- reading the picture ----
  // The text must stay readable on a picture that others draw. Where that is too bright, a flat dark wash
  // goes under it, just as strong as it has to be. 46 of 255 is the brightest that still gives 4.5 to 1.
  function shade(){
    const canvas=document.querySelector('canvas'),k=canvas.width/innerWidth
    for(const w of view?.node.querySelectorAll('.wash')??[]){
      // It fades out past the text, so only what lies behind its parent counts.
      const r=w.getBoundingClientRect(),p=w.parentNode.getBoundingClientRect(),x=Math.max(0,r.left,p.left),y=Math.max(0,r.top,p.top),W=Math.min(innerWidth,r.right,p.right)-x,H=Math.min(innerHeight,r.bottom,p.bottom)-y
      if(W<1||H<1)continue
      const c=document.createElement('canvas').getContext('2d');c.canvas.width=c.canvas.height=160
      c.imageSmoothingQuality='medium';c.drawImage(canvas,x*k,y*k,W*k,H*k,0,0,160,160)
      const d=c.getImageData(0,0,160,160).data,seen=[]
      for(let i=0;i<d.length;i+=4*7)seen.push(d[i]*.3+d[i+1]*.59+d[i+2]*.11)
      const bright=seen.sort((a,b)=>a-b)[seen.length*.97|0],need=bright>46?Math.min(.86,(bright-46)/(bright-9)):0
      if(Math.abs(need-w.need)>.03)w.style.setProperty('--need',w.need=needs[screen+w.className]=need)
    }
  }

  // ---- hands ----
  function setHand(to){
    if(root.dataset.hand===to)return
    root.dataset.hand=to;area=null
    if(screen==='title')view.set();view?.resize?.()
  }
  setHand(desk.matches?'keys':'touch')
  addEventListener('pointerdown',e=>setHand(e.pointerType==='touch'?'touch':'keys'),true)
  addEventListener('keydown',()=>setHand('keys'),true)
  addEventListener('resize',()=>{area=null;view?.resize?.()})
  // After a click or a tap nothing stays marked, so Enter does again what the screen says.
  root.addEventListener('click',e=>{if(e.detail)document.activeElement?.blur()})
  // key() has done it already: a held key must not press the button again, nor the release of Space.
  root.addEventListener('keydown',e=>{if(e.repeat&&/^(Enter|NumpadEnter|Space)$/.test(e.code))e.preventDefault()})
  root.addEventListener('keyup',e=>{if(e.code==='Space')e.preventDefault()})
  // The keys of the arena sleep while the result stands over it.
  addEventListener('keydown',e=>{if(screen==='result'&&/^Key[PNH]$/.test(e.code)&&!document.querySelector('dialog[open]'))e.stopImmediatePropagation()},true)
  let swipe=null
  addEventListener('pointerdown',e=>{if(screen==='fit'&&e.pointerType!=='mouse'&&e.isPrimary)swipe={id:e.pointerId,x:e.clientX,y:e.clientY,on:false}})
  addEventListener('pointermove',e=>{
    if(swipe?.id!==e.pointerId||screen!=='fit')return
    const x=e.clientX-swipe.x,y=e.clientY-swipe.y
    if(!swipe.on&&Math.abs(x)>12)swipe.on=Math.abs(x)>1.4*Math.abs(y)
    if(swipe.on)view.lean(x*.35)
  })
  const drop=e=>{
    if(swipe?.id!==e.pointerId)return
    const x=e.clientX-swipe.x,{on}=swipe;swipe=null
    if(screen!=='fit')return
    view.lean(0)
    if(on&&e.type==='pointerup'&&Math.abs(x)>44)step(x<0?1:-1)
  }
  addEventListener('pointerup',drop);addEventListener('pointercancel',drop)

  return {root,get screen(){return screen},
    show(name,data){
      if(name===screen&&view){view.set?.(data);return}
      const old=view
      screen=name??null;root.dataset.screen=name??'';view=area=null;clearInterval(watch)
      if(old)leave(old)
      if(!name||!draw[name])return
      view=draw[name](data);root.append(view.node);view.set?.(data);enter(view)
      let beat=0;watch=setInterval(()=>{if(beat++<5||beat%4===0)shade()},600)
    },
    // What is being built. The way in opens when there is nothing left to wait for.
    loading(text){
      busy=text
      if(text)sign.textContent=text;else sign.parentNode.classList.add('plain')
      if(screen==='title')view.set()
    },
    // The part of the picture that no text covers, as shares of the screen: left, top, right, bottom.
    free:()=>area??=view?.free?.()??[0,0,1,1],
    key(e){
      if(!view)return false
      const at=document.activeElement,run=/^(Enter|NumpadEnter|Space)$/.test(e.code)&&root.contains(at)&&at.matches('button')?()=>at.click():view.key?.(e)
      run?.();return !!run
    }}
}
