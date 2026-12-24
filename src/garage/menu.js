// Every screen around the fight, as flat ink over the picture. show(name,data) puts one up. The same name
// again changes only what is different, so the focus, the scroll and every movement go on.
import {el, key, look} from '../ui/look.js'
import {INPUTS, SLOTS} from '../armory/slots.js'
import {css} from './menu.css.js'

const OUT='cubic-bezier(.16,1,.3,1)',SEEN='mech-bot.walked'
const calm=matchMedia('(prefers-reduced-motion:reduce)'),desk=matchMedia('(hover:hover) and (pointer:fine)')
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
// Tells good from bad by shape, place and colour: up is what your choice does to the rival, down what the rival does to it.
const arrow=kind=>{const svg=drawn('12 10',kind==='pro'?'M6 0 12 10H0z':'M6 10 0 0h12z');svg.classList.add('sign',kind==='pro'?'you':'foe');return svg}
function signs(){
  const pro=arrow('pro'),con=arrow('con'),node=el('span.signs',{},pro,con)
  return {node,set(of){pro.classList.toggle('on',!!of?.pro);con.classList.toggle('on',!!of?.con)}}
}
// The weight as one line, as long as what the mech may carry: its own body, then a piece for every slot. What is over the
// limit goes on behind the mark.
const BODY='body',ROOM=1.14
function freight(slots){
  const tonnes=el('span'),limit=el('small'),speed=el('span'),bar=el('div.bar'),past=el('i.past'),note=el('p.small'),bits=new Map([BODY,...slots].map(s=>[s,el('i.bit')]))
  bar.append(...bits.values(),past,el('i.limit'))
  const node=el('div.gm-load',{'data-in':''},el('p.figures',{},el('span',{},tonnes,limit),el('span',{},speed,el('small',{},' km/h'))),bar,note)
  const tenth=n=>(Math.round(n*10)/10).toLocaleString('en')
  return {node,set({tonnes:t,limit:most,over,parts},v,slot,trial){
    const part=n=>Math.max(0,n)/(most*ROOM)*100+'%',of=new Map(parts.map(p=>[p.slot,p.mass]))
    of.set(BODY,t-parts.reduce((n,p)=>n+p.mass,0))
    for(const [s,bit] of bits){bit.style.width=part(of.get(s)??0);bit.classList.toggle('open',s===slot)}
    past.style.left=part(most);past.style.width=part(t-most);bar.style.setProperty('--limit',part(most))
    roll(tonnes,t,tenth);roll(speed,v);limit.textContent=` of ${most} t`
    node.classList.toggle('over',!!over);node.classList.toggle('trial',!!trial)
    note.textContent=over?`${tenth(over)} t too heavy to walk out`:''
  }}
}
// What stands under the choices: what the marked one does, what it is good against and what beats it.
function about(){
  const name=el('h4'),text=el('p'),lists=el('div.lists'),use=el('p.use.small.soft'),node=el('div.gm-about',{},name,text,lists,use)
  let shown=''
  return {node,set(c,input,still){
    const now=c?c.id+JSON.stringify(c.lists):''
    if(now===shown)return
    shown=now;name.textContent=c?.name??'';text.textContent=c?.text??''
    lists.replaceChildren(...(c?.lists??[]).map(([title,side,all])=>el('div',{},el('h5.small.soft',{},arrow(side==='you'?'pro':'con'),title),el('ul',{},...all.map(({text,hit})=>el(hit?'li.'+side:'li',{},text))))))
    use.replaceChildren(...input&&c?.id?['In a fight ',key(input)]:[])
    if(!still)[text,...lists.querySelectorAll('li')].forEach((n,i)=>rise(n,i*14))
  }}
}

// act: {begin,watch,inspect,back,fit(step),pick(what,id),launch,rematch,garage}
export function menu({title,act}){
  look();document.head.append(el('style',{},css))
  const said=el('p.gm-said',{role:'status'}),root=el('div.ui.gm',{},said),sign=document.querySelector('#loading div')
  document.body.append(root)
  // `way` is where the next mech comes from. `trace` is where the last name stood, for the one that follows it.
  let screen=null,view=null,busy=' ',way=null,trace=null,area=null,watch=0
  const needs={}
  const step=n=>{way=n;act.fit(n);way=null}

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
      const link=(text,run)=>el('button.way',{type:'button',onclick:run,'data-in':''},text)
      lay(h,title)
      return {node:el('section.gm-title',{},el('button.all',{type:'button',ariaLabel:'Enter the garage',onclick:act.begin}),wash(),h,sill,
        el('div.gm-foot',{},line,el('p.soft',{'data-in':''},'Choose a mech, fit it out, walk it into the arena.'),el('div.ways',{},link('Watch a fight',act.watch),link('Inspect the mechs',act.inspect)))),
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
        card=mech?plate(name,[mech.line],go('Take this mech','E',()=>act.fit(0))):plate(name,gun.lines)
        node.append(card.node);enter(card)
        said.textContent=name+(mech?'. Press E to take this mech.':'')
      },key:e=>card&&dot.classList.contains('on')&&(e.code==='KeyE'||e.code==='Enter')?()=>act.fit(0):null}
    },
    // On the left what the mech carries, on the right what else could go there, and the mech between them. A small screen
    // shows one list at a time.
    fit(){
      const h=heading(),line=el('p',{'data-in':''}),load=freight(SLOTS),list=el('ul.gm-rows'),rows=new Map()
      const title=el('h3.st'),aside=el('p.small.soft'),back=el('button.back',{type:'button',ariaLabel:'Back to the mech',onclick:()=>close()},drawn('12 24','M10 2 2 12l8 10')),options=el('ul.gm-options'),info=about()
      const pick=el('div.gm-pick',{},wash('.right'),el('div.gm-head',{},back,title,aside),el('div.gm-list',{},options),info.node)
      let now=null,place=null,made='',buttons=new Map(),trial=null
      const out=go('Walk out','Enter',act.launch)
      const turn=(name,k,n,d,...text)=>button('way.step.small',name,k,()=>step(n),drawn('12 24',d),...text)
      const steps=el('div.steps',{},turn('Previous mech','A',-1,'M10 2 2 12l8 10'),turn('Next mech','D',1,'m2 2 8 10-8 10',el('span',{},'Other mechs')),button('way.small','Back','Esc',act.back,'Back'))
      for(const b of steps.children)b.querySelector('svg')?.classList.add('chev')
      const sheet=el('div.gm-sheet',{},list),foot=el('div.gm-foot',{},fold(sheet),out,steps)
      const side=el('div.side',{},wash(),wash('.top'),h,el('div.gm-top',{},line,load.node),sheet,foot),node=el('section.gm-fit',{},side)
      const small=matchMedia('(max-width:1079px),(max-height:559px),(max-aspect-ratio:1/1)'),tall=matchMedia('(max-aspect-ratio:1/1)')
      const row=()=>now?.rows.find(r=>r.id===place),on=r=>r.choices.find(c=>c.on)
      // A small screen has the choices where the list of places was, a large one in a column of their own.
      function settle(){
        node.classList.toggle('small',small.matches);node.classList.toggle('open',!!place)
        if(small.matches)side.insertBefore(pick,foot);else node.append(pick)
        pick.inert=!place;sheet.inert=small.matches&&!!place;area=null;tell()
      }
      // On a small screen the words stand right under the choice they are about.
      function tell(still){
        const r=row(),c=trial??(r&&on(r)),at=small.matches&&buttons.get(c?.id)?.parentNode
        if(at){if(info.node.parentNode!==at)at.append(info.node)}else if(info.node.parentNode!==pick)pick.append(info.node)
        if(!now)return
        info.set(c,INPUTS.find(i=>i.id===r?.input)?.key,still);load.set(c?.weight??now.weight,c?.speed??now.speed,place,!!trial)
      }
      const weigh=c=>{trial=c&&!c.on?c:null;tell()}
      function open(id){
        if(id===place)return
        const fresh=!place;place=id;trial=null;act.open(id);fire('move');fill(true);settle();see()
        for(const [k,{b}] of rows)b.ariaExpanded=String(k===id)
        if(fresh)move(pick,[{opacity:0,offset:0}],{duration:200})
      }
      function close(){
        const from=rows.get(place)?.b,mine=pick.contains(document.activeElement)
        place=trial=null;act.open(null);fire('back');for(const {b} of rows.values())b.ariaExpanded='false'
        settle();if(mine)mark(from)
      }
      const mark=b=>{b?.focus({preventScroll:true,focusVisible:true});b?.scrollIntoView({block:'nearest',behavior:calm.matches?'auto':'smooth'})}
      const enterList=()=>mark(buttons.get(on(row())?.id)??[...buttons.values()][0])
      // The choices for the open place. What is the same stays where it is.
      function fill(fresh){
        const r=row();if(!r)return
        const rival=r.id==='rival',key=r.id+r.choices.map(c=>c.id).join()
        reword(title,r.name);aside.replaceChildren(...r.fixed?[r.fixed]:rival?[arrow('con'),`carries what beats your mech`]:[arrow('pro'),`good against ${now.foe}`,arrow('con'),`beaten by ${now.foe}`])
        if(key!==made){
          const held=[...buttons].find(([,b])=>b===document.activeElement)
          made=key;buttons=new Map(r.choices.map(c=>{
            // A finger marks nothing: the words would move to this row, and the row away from under the finger, before the click.
            const marks=signs(),b=el('button.opt',{type:'button',onclick:()=>choose(c.id),onpointerenter:e=>{if(e.pointerType==='mouse')weigh(of(c.id))},onfocus:()=>{if(b.matches(':focus-visible'))weigh(of(c.id))},onblur:()=>weigh(null)},el('b',{},c.name),marks.node,el('span.small.mass'))
            if(rival)b.firstChild.append(drawn('24 24','M3 3 21 21M21 3 3 21'))
            b.marks=marks;return [c.id,b]
          }))
          options.classList.toggle('foes',rival);options.replaceChildren(...[...buttons.values()].map(b=>el('li',{},b)));options.parentNode.scrollTop=0
          if(fresh)[...buttons.values()].forEach((b,i)=>rise(b,i*14))
          if(held)enterList()
        }
        for(const c of r.choices){
          const b=buttons.get(c.id),heavy=!!c.weight?.over,cross=b.querySelector('b svg')
          b.ariaPressed=String(!!c.on);b.marks.set(c);b.lastChild.textContent=c.beside??'';b.classList.toggle('heavy',heavy)
          if(cross)cross.style.display=c.beaten?'':'none'
          b.ariaLabel=[c.name,c.beside,heavy&&c.weight.over+' t too heavy',c.pro&&'good against '+now.foe,c.con&&(rival?'carries what beats your mech':'beaten by '+now.foe),c.beaten&&'beaten'].filter(Boolean).join(', ')
        }
      }
      const see=()=>buttons.get(on(row())?.id)?.parentNode.scrollIntoView({block:'nearest'})
      const of=id=>row()?.choices.find(c=>c.id===id)
      function choose(id){
        const c=of(id)
        if(!c||c.on){fire('move');return}
        trial=null;act.pick(place,id);see();const w=now.weight;said.textContent=`${c.name}. ${w.tonnes} of ${w.limit} t${w.over?', too heavy':''}.`
      }
      options.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')weigh(null)})
      small.addEventListener('change',settle);tall.addEventListener('change',settle)
      function places(s){
        const ids=s.rows.map(r=>r.id).join()
        if(list.dataset.ids!==ids){
          const fresh=!!list.dataset.ids;list.dataset.ids=ids;rows.clear()
          for(const r of s.rows){
            const marks=signs(),what=el('b'),mass=el('span.small.mass'),b=el('button.row',{type:'button','data-in':'',ariaExpanded:String(r.id===place),
              onclick:e=>{open(r.id);if(!e.detail)enterList()},onfocus:e=>{if(!small.matches&&b.matches(':focus-visible'))open(r.id)}},el('span.small.soft',{},r.name),what,marks.node,mass)
            rows.set(r.id,{b,what,mass,marks})
          }
          list.replaceChildren(...s.rows.map(r=>el('li'+(r.id==='crane'?'.apart':''),{},rows.get(r.id).b)))
          if(fresh)[...rows.values()].forEach(({b},i)=>rise(b,i*18))
        }
        for(const r of s.rows){
          const {b,what,mass,marks}=rows.get(r.id),c=on(r)
          reword(what,r.value??'Nothing');b.classList.toggle('none',!r.value);b.classList.toggle('foes',r.id==='rival');marks.set(c)
          mass.textContent=r.id==='rival'?c.beside:r.mass?r.mass+' t':''
          b.ariaLabel=[r.name+':',r.value??'nothing',r.mass&&r.mass+' t',c?.pro&&'good against '+s.foe,c?.con&&r.id!=='rival'&&'beaten by '+s.foe].filter(Boolean).join(' ')
        }
      }
      settle()
      return {node,name:h,lean(x){h.style.transform=x?`translateX(${x}px)`:'';h.style.transition=x?'none':'transform .3s '+OUT},
        set(s){
          const first=!now;now=s
          lay(h,s.mech.name,first?null:way??1);reword(line,s.mech.line);places(s)
          if(place&&!row())close()
          fill();trial=trial&&of(trial.id);if(trial?.on)trial=null;tell()
          out.disabled=!!s.weight.over
          if(said.dataset.of!==s.mech.id)said.textContent=s.mech.name+'. '+s.mech.line
          said.dataset.of=s.mech.id
        },
        // What you point at on the mech itself.
        open(id){if(id&&rows.has(id))open(id);else if(place)close()},
        resize:settle,
        free(){
          // A tall screen shows the upper body large, and the legs go on behind the text. What you choose for lies above it.
          if(tall.matches)return place&&place!=='rival'&&place!=='crane'?[-.25,.02,1.25,.64]:[-.5,-.08,1.5,.92]
          return [Math.min(.6,(side.getBoundingClientRect().right+12)/innerWidth),0,place&&!small.matches?(pick.getBoundingClientRect().left-12)/innerWidth:1,1]
        },
        key(e){
          const at=document.activeElement,mine=pick.contains(at)||small.matches&&!!place,b=rows.get(place)?.b,marked=node.contains(at)&&at.matches('button')
          const all=mine?[...buttons.values()]:[...[...rows.values()].map(r=>r.b),...out.disabled?[]:[out]],i=all.indexOf(at)
          const go=n=>()=>{const to=all[i<0?n>0?0:all.length-1:i+n];if(to)mark(to);fire('move')}
          return {ArrowUp:go(-1),ArrowDown:go(1),KeyW:go(-1),KeyS:go(1),KeyA:()=>step(-1),KeyD:()=>step(1),
            ArrowLeft:()=>mine?small.matches?close():mark(b):marked||step(-1),ArrowRight:()=>mine||at===out?null:marked?at.click():place?enterList():step(1),
            Enter:act.launch,NumpadEnter:act.launch,Space:()=>{},
            Escape:mine&&!small.matches?()=>{mark(b);fire('back')}:place?()=>{close();if(!small.matches)document.activeElement.blur()}:marked?()=>{at.blur();fire('back')}:act.back}[e.code]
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
      const gain=r.gun?[el('div.gm-gain',{},rule(),el('p.small.soft',{'data-in':'',style:'margin-top:.6em'},'You keep the'),el('h3.st.you',{'data-in':''},r.gun.name),...r.gun.lines.map((t,i)=>el(i?'p.soft':'p',{'data-in':''},t)))]:[]
      said.textContent=`${r.title}. ${r.line}`
      const sheet=el('div.gm-sheet',{},el('p.big',{'data-in':''},r.line),table,...gain)
      return {node:el('section.gm-result.side',{},wash(),wash('.top'),h,sheet,el('div.gm-foot',{},fold(sheet),go('Rematch','R',act.rematch,'.second'),go('Back to hangar','Enter',act.garage))),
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
  addEventListener('keydown',e=>{if(screen==='result'&&/^Key[NH]$/.test(e.code)&&!document.querySelector('dialog[open]'))e.stopImmediatePropagation()},true)
  let swipe=null
  addEventListener('pointerdown',e=>{if(screen==='fit'&&e.pointerType!=='mouse'&&e.isPrimary&&root.contains(e.target))swipe={id:e.pointerId,x:e.clientX,y:e.clientY,on:false}})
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
    // Shows the choices for a place on the mech, or closes them.
    open(place){view?.open?.(place)},
    // The part of the picture that no text covers, as shares of the screen: left, top, right, bottom.
    free:()=>area??=view?.free?.()??[0,0,1,1],
    key(e){
      if(!view)return false
      const at=document.activeElement,run=/^(Enter|NumpadEnter|Space)$/.test(e.code)&&root.contains(at)&&at.matches('button')?()=>at.click():view.key?.(e)
      run?.();return !!run
    }}
}
