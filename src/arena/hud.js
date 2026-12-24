// The interface of the arena mode: standings and tags over the mechs for those who watch, the big
// calls, the menu buttons and the keys that belong to them. The instruments are in cockpit.js.
// All of it sits under #arenaHud.
import {Matrix4} from 'three'
import {css} from './style.js'
import {cockpit} from './cockpit.js'
import {coreLevel, coreWord} from './condition.js'
import {el, icon, button, paint, short, verdict, chooser, results, SIDES} from './card.js'

const {min,max,abs,round,exp}=Math,clamp=(n,lo,hi)=>max(lo,min(hi,n))
const FEED=5,STAY=6500
const LEAD=.05                  // a row moves up when it has this much more health than the one above
const PHONE=700                 // up to this width the fallen leave the standings, see style.js
const put=(node,text)=>{if(node.seen!==text)node.textContent=node.seen=text}
const VIEW={high:'Camera from above',shoulder:'Camera at the shoulder'}
const flag=(node,name,on)=>{if(node.classList.contains('ar-'+name)!==on)node.classList.toggle('ar-'+name,on)}

// How high the mech reaches right now, so that its tag sits on what is left of it.
function crown({volumes}){
  let top=0
  for(const v of volumes){
    if(v.shape!=='box'){top=max(top,v.a.y+v.r,v.b.y+v.r);continue}
    const {x,y,z,w}=v.turn,[a,b,c]=v.half
    top=max(top,v.at.y+2*(abs(x*y+w*z)*a+abs(.5-x*x-z*z)*b+abs(y*z-w*x)*c))
  }
  return top
}
// How a mech is doing, for those who watch: nothing while its core holds.
const doing=f=>f.alive&&coreLevel(f)?coreWord(f):''

export function hud({mechs,stills,actions}){
  let match=null,shown=false,clean=false,paused=false,held=false,watch=null,last=null,resume=false
  let full=[],brief=[],sides=[],seats=[],order=[],ranks=[],filed=false
  let sorted=0,labelled=0,falls=-1,ended=0,opened=0,staged=false,digit=0,call=null,width=0,height=0,ceiling=0,words=0,stale=true,layout=''
  const queue=[],view=new Matrix4(),spot={x:0,y:0,w:0},taken=[],panels=[]

  // The bar at the top right. The menu button is there at every moment, and the others are for those who watch.
  const help=()=>document.querySelector('#help').click()
  const handle=el('button.ar-menu',{type:'button',onclick:()=>menu()},el('span.ar-toggle',{},icon('menu'),icon('play')),el('kbd',{},'Esc'))
  const rack=el('div.ar-rack',{},button('','fight','New fight (N)',()=>compose()),button('','help','Show controls (?)',help),
    button('.ar-leave','leave','Back to hangar',()=>leave()),button('.ar-hide','hide','Hide the interface (H)',()=>veil(true)),handle)
  const dash=cockpit({follow:id=>track(id)}),reopen=el('button.ar-reopen',{type:'button',onclick:()=>file()},'Results')
  const table=el('div.ar-table',{role:'group',ariaLabel:'Fighters. Select one to follow it.'}),feed=el('div.ar-feed',{role:'log',ariaLabel:'Fight log'})
  const tags=el('div.ar-tags',{'aria-hidden':'true'}),stage=el('div.ar-stage',{role:'status'})
  // The menu. It is a dialog, so the keys of whatever goes on behind it sleep, but it is not modal: a hand can still turn the picture.
  const lens=el('span'),way=(cls,text,letter,onclick)=>el('button.ar-way'+cls,{type:'button',onclick},text,...letter?[el('kbd',{},letter)]:[])
  const rest=el('dialog.ar-paused',{ariaLabel:'Menu',tabIndex:-1},el('b.ar-heading',{},'Paused'),el('button.ar-go',{type:'button',onclick:()=>menu(false)},icon('play'),el('span',{},'Continue')),
    el('div',{},way('.ar-view',lens,'V',()=>actions.camera()),way('','Controls','?',help),way('','New fight','N',()=>compose()),way('','Back to hangar','',()=>leave())))
  const setup=chooser({mechs,stills,start:begin,closed})
  const record=results({stills,leave:()=>leave(),again:()=>begin({entries:match.entries.map(({mech,...e})=>e)}),anew:()=>{record.node.close();compose()},closed})
  const root=el('div',{id:'arenaHud'},tags,dash.node,reopen,rack,table,feed,stage,rest,
    button('.ar-restore','restore','Show the interface (H)',()=>veil(false)),setup.node,record.node)
  document.head.append(el('style',{},css));document.body.append(root)
  // A mouse click must not leave the focus on a button, or the jump key would press it again.
  root.addEventListener('click',e=>{if(e.detail&&!e.target.closest('dialog'))document.activeElement?.blur()})

  const track=id=>actions.follow(id)
  function menu(on=!held){
    if(on&&clean)veil(false)
    // With the display the result of a fight can come up, and that waits for an answer first.
    if(on&&busy())return
    held=on;if(on)opened=performance.now()
    actions.pause(on);mood(on)
  }
  function mood(on){
    paused=on;if(!on)held=false
    // Only a pause the person asked for opens the menu.
    flag(root,'halted',on);flag(root,'resting',held)
    const text=held?'Continue (Esc)':'Menu (Esc)'
    if(handle.title!==text)handle.title=handle.ariaLabel=text
    if(rest.open===held)return
    // The focus goes to the menu itself: whoever still holds the jump key must not press a button with it.
    if(held){rest.show();rest.focus()}else{rest.close();document.activeElement?.blur()}
  }
  // Escape also takes the mouse back from the page. Some browsers send the key as well, which must not close what that has just opened.
  const flip=()=>menu(clean||!held),escape=()=>{if(clean||!held||performance.now()-opened>300)flip()}
  // To the next button of the menu, or to the one before.
  function step(n){
    const all=[...rest.querySelectorAll('button')].filter(b=>b.offsetParent),i=all.indexOf(document.activeElement)
    all.at(i<0?min(n,0):(i+n)%all.length)?.focus()
  }
  function veil(on){
    clean=on;flag(root,'clean',on)
    if(!on&&last)update(...last)
  }
  // The help of the page counts too, the menu does not.
  const busy=()=>!!document.querySelector('dialog[open]:not(.ar-paused)')
  // The fight waits while someone chooses the next one.
  function compose(){
    if(busy())return
    resume=!paused&&match?.phase!=='over'
    if(resume)actions.pause(true)
    veil(false);setup.open()
  }
  function closed(){
    if(busy())return
    if(resume&&shown){resume=false;actions.pause(false);mood(false)}
    document.activeElement?.blur()
  }
  // A duel that is decided counts, even for someone who does not wait for the result.
  function settle(){if(match?.phase==='over'&&!filed){filed=true;actions.over?.(match)}}
  function leave(){settle();actions.leave()}
  function begin(next){
    settle();resume=false;mood(false)
    setup.node.close();record.node.close();actions.start(next)
  }
  function file(){if(!busy()){hush();filed=true;if(!actions.over?.(match))record.open(match,brief,toneOf)}}

  addEventListener('keydown',e=>{
    if(!shown)return
    // Nothing that is typed in a dialog may reach the controls of a mech.
    if(busy()){e.stopPropagation();return}
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
    // Enter on a button presses that one, also where it means something else to a scene or to the result.
    const act={Escape:escape,KeyP:flip,KeyN:compose,KeyH:()=>veil(!clean),KeyV:held&&match.player>=0&&actions.camera,
      ArrowUp:held&&(()=>step(-1)),ArrowDown:held&&(()=>step(1)),
      Enter:held?document.activeElement.tagName!=='BUTTON'&&(()=>menu(false)):rack.contains(document.activeElement)&&(()=>document.activeElement.click())}[e.code]
    if(act){e.preventDefault();e.stopImmediatePropagation();act()}
  },true)

  // Sides have fixed colours.
  const toneOf=f=>f&&match.mode!=='brawl'?'ab'[sides.indexOf(f.team)]:'good'

  function reset(next){
    match=next
    const {fighters}=match.battle,{mode}=match
    sides=[...new Set(fighters.map(f=>f.team))]
    full=fighters.map(f=>{const twins=fighters.filter(g=>g.name===f.name);return f.name+(twins.length>1?' '+'ABCDEFGHIJKL'[twins.indexOf(f)]:'')})
    brief=fighters.map((f,i)=>f.name===full[i]?short(f.name,f.mech):short(f.name,f.mech)+full[i].slice(f.name.length))
    root.dataset.mode=mode
    flag(root,'playing',match.player>=0);flag(root,'over',false)
    seats=fighters.map(f=>{
      const life=el('span.ar-state'),kos=el('span.ar-kos'),row=el('button.ar-row',{type:'button',title:'Follow '+full[f.id],onclick:()=>track(f.id),ariaPressed:'false'},
        el('b.ar-mark',{},f.mech.mark),el('span.ar-name',{},brief[f.id]),life,kos)
      const line=el('span.ar-state'),hot=icon('heat'),dazed=icon('stun'),tag=el('div.ar-tag',{},el('div',{},el('span',{},brief[f.id]),line,el('em',{},hot,dazed)))
      row.style.setProperty('--paint',paint(f.mech))
      if(mode!=='brawl')row.dataset.side=tag.dataset.side=toneOf(f)
      hot.classList.add('ar-hot');dazed.classList.add('ar-dazed')
      return {f,row,life,kos,tag,line,top:0,wide:0,high:0,depth:0,lift:0,fade:-1,on:false}
    })
    table.replaceChildren(...mode==='teams'?sides.map((team,i)=>el('div.ar-side',{'data-side':'ab'[i]},el('span',{},SIDES[i]),el('span'))):[],...seats.map(s=>s.row))
    tags.replaceChildren(...seats.map(s=>s.tag))
    order=[...seats];ranks=match.standings
    feed.replaceChildren();hush()
    watch=null;dash.reset(match)
    sorted=0;falls=-1;ended=0;staged=false;digit=0;filed=false;stale=true;last=null
    if(record.node.open)record.node.close()
    // Rows take their places before the first drawing, so that only later changes slide.
    standings(performance.now())
  }

  // Big words in the middle. They wait for each other, but a newer knockout replaces one that still waits.
  function say(text,note,seconds,kind){
    const old=queue.findIndex(q=>q.kind===kind)
    if(old>=0)queue.splice(old,1)
    queue.push({text,note,seconds,kind})
    if(queue.length>2)queue.shift()
  }
  function hush(){call=null;queue.length=0;stage.replaceChildren()}
  function speak(now){
    if(call&&now>call.until){call.node.classList.add('ar-gone');if(now>call.until+260){call=null;stage.replaceChildren()}}
    if(call||!queue.length)return
    const {text,note,seconds,kind}=queue.shift(),node=el('div.ar-call',{},el('b.ar-heading',{style:`--n:${max(6,text.length)}`},text),el('span',{},...[].concat(note)))
    node.dataset.kind=kind
    stage.replaceChildren(node);call={node,until:now+seconds*1000}
  }
  function log(kind,...parts){
    const node=el('p.ar-line',{'data-kind':kind},...parts)
    feed.prepend(node)
    while(feed.children.length>FEED)feed.lastChild.remove()
    setTimeout(()=>{node.classList.add('ar-gone');setTimeout(()=>{node.remove();stale=true},350)},STAY)
    stale=true
  }
  const who=id=>el('b',{'data-tone':match.mode==='brawl'?'':toneOf(match.battle.fighters[id])},full[id])
  const felled=e=>e.by===null?[who(e.who),e.unarmed?' has no weapon left':e.buried?' was buried':e.ring?' burned out in the ring':' destroyed itself']:[who(e.by),el('i.ar-by'),who(e.who)]
  function event(e,next){
    dash.event(e)
    if(e.type==='phase'){
      if(e.phase==='fight'){hush();say(next.rounds>1?'Round '+e.round:'Fight',e.round>1&&e.round===next.rounds?'Until one mech is down':'',e.round>1?1.4:.9,'fight')}
      if(e.phase==='bell'){hush();say('End of round '+e.round,'',1.6,'bell')}
      if(e.phase==='overtime')say('Overtime','The ring is closing',2.2,'alarm')
      if(e.phase==='over')say(...verdict(next,full),4,'win')
    }else if(e.type==='down'){
      log('down',...e.ring?[icon('ring')]:[],...felled(e))
      say(e.who===next.player?'You are down':'Knockout',felled(e),1.1,'down')
      if(e.who===next.player)flag(root,'playing',false)
      stale=true
    }
  }

  function clock(now){
    const {phase,mode,battle}=match
    if(phase==='ready'){
      const n=Math.ceil(match.clock)
      if(n!==digit&&n>0){digit=n;hush();say(String(n),mode==='duel'?`${brief[0]} against ${brief[1]}`:`${battle.fighters.length} fighters`,.95,'count')}
    }
    if(phase!=='over')return
    // The finishing blow and the rival's gun come first. The pilot's result stands beside the
    // victory after them. Who only watched gets a card in the middle, so the winner is seen alone first.
    const {classList}=document.body,won=classList.contains('scene-victory')
    if(!won&&classList.contains('scene'))staged=true
    if(!ended||staged&&!won)ended=now
    flag(root,'over',filed&&!record.node.open)
    // The camera shows the last explosion and then the winner first. Slow motion stretches the fight
    // clock, so the wall clock sets the latest moment.
    if(!filed&&(!staged||won)&&(staged&&match.player>=0||match.clock>=4.5||now-ended>7500))file()
  }

  function standings(now){
    const {tally,mode}=match
    for(const s of seats){
      put(s.life,doing(s.f))
      const {downs}=tally[s.f.id]
      put(s.kos,downs?String(downs):'')
      flag(s.row,'dead',!s.f.alive)
    }
    if(now-sorted<800&&falls===match.fallen.length)return
    sorted=now;falls=match.fallen.length
    // Health jumps about, so a small lead changes nothing, or the list would never stand still.
    const up=ranks.filter(id=>seats[id].f.alive),health=id=>seats[id].f.health
    for(let k=1;k<up.length;k++)for(let i=k;i>0&&health(up[i])>health(up[i-1])+LEAD;i--)[up[i],up[i-1]]=[up[i-1],up[i]]
    ranks=[...up,...match.fallen.toReversed()]
    const listed=innerWidth>PHONE?ranks:up,place=(node,line)=>{if(node.line!==line)node.style.setProperty('--i',node.line=line)}
    let line=0
    for(const [k,team] of (mode==='teams'?sides:[null]).entries()){
      const own=team===null?listed:listed.filter(id=>seats[id].f.team===team)
      if(team!==null){
        const head=table.children[k]
        place(head,line);line+=.85
        put(head.lastChild,own.filter(id=>seats[id].f.alive).length+' left')
      }
      for(const id of own)place(seats[id].row,line++)
    }
    root.style.setProperty('--rows',line)
  }

  function project(x,y,z){
    const e=view.elements,w=e[3]*x+e[7]*y+e[11]*z+e[15]
    spot.w=w;spot.x=((e[0]*x+e[4]*y+e[8]*z+e[12])/w*.5+.5)*width;spot.y=(.5-(e[1]*x+e[5]*y+e[9]*z+e[13])/w*.5)*height
    return spot
  }
  // Sizes are read once after the layout changed, never while the fight runs.
  function measure(){
    stale=false;width=innerWidth;height=innerHeight
    for(const s of seats){s.wide=s.tag.firstChild.offsetWidth;s.high=s.tag.firstChild.offsetHeight}
    // The lowest line that a label may stand on without touching the clock.
    ceiling=dash.node.querySelector('.dk-top').getBoundingClientRect().bottom+32
    const line=dash.node.querySelector('.dk-lines');words=line.getBoundingClientRect().top+parseFloat(getComputedStyle(line).lineHeight)
    panels.length=0
    for(const node of [table,rack,feed,...dash.node.children]){
      const b=node.getBoundingClientRect()
      if(b.width)panels.push({x0:b.left-4,y0:b.top-4,x1:b.right+4,y1:b.bottom+4})
    }
  }
  const meets=(a,x0,y0,x1,y1)=>a.x0<x1&&a.x1>x0&&a.y0<y1&&a.y1>y0
  function occupy(n,x0,y0,x1,y1){
    const b=taken[n]??={}
    b.x0=x0;b.y0=y0;b.x1=x1;b.y1=y1
  }
  function label(camera,now){
    const eyeScale=camera.projectionMatrix.elements[5]*height/2,gone=now-labelled,soon=1-exp(-gone/70),slowly=1-exp(-gone/250)
    labelled=now
    let used=0
    for(const s of seats){
      const {pos,altitude}=s.f.drive,top=s.f.alive?crown(s.f)-altitude:0
      // Slowly, or the tag would nod with every gun that moves.
      s.top=s.on?s.top+(top-s.top)*slowly:top
      const {x,y,w}=project(pos.x,altitude+s.top+.5,pos.z)
      // Near neighbours keep their order until the gap is clear, or their tags would swap places.
      if(abs(w-s.depth)>3)s.depth=w
      const size=eyeScale/w
      s.scale=clamp(.62+size*.042,.7,1);s.far=clamp(.45+size*.12,.5,1)
      s.px=clamp(x,s.wide*s.scale/2+6,width-s.wide*s.scale/2-6);s.py=max(y-4,y>-height*.5?ceiling-10:y)
      s.want=s.f.alive&&w>1&&match.player<0&&x>-20&&x<width+20&&s.py>0&&y<height
    }
    order.sort((a,b)=>a.depth-b.depth)
    for(const s of order){
      let on=s.want,rise=0
      if(on){
        const half=s.wide*s.scale/2+3,tall=s.high*s.scale+2,x0=s.px-half,x1=s.px+half+((s.f.overheated?15:0)+(s.f.stun>0?15:0))*s.scale
        for(let i=0;i<used;i++)if(meets(taken[i],x0,s.py-rise-tall,x1,s.py-rise)){rise=s.py-taken[i].y0+1;i=-1;if(rise>tall*2.4){on=false;break}}
        if(on)for(const p of panels)if(meets(p,x0,s.py-rise-tall,x1,s.py-rise))on=false
        if(on)occupy(used++,x0,s.py-rise-tall,x1,s.py-rise)
      }
      s.lift=s.on&&on?s.lift+(rise-s.lift)*soon:rise
      const fade=on?round(s.far*10)/10:0
      if(fade!==s.fade)s.tag.style.opacity=s.fade=fade
      s.on=on
      if(!on)continue
      s.tag.style.transform=`translate3d(${s.px.toFixed(1)}px,${(s.py-s.lift).toFixed(1)}px,0) scale(${s.scale.toFixed(2)})`
      put(s.line,doing(s.f))
      flag(s.tag,'hot',s.f.overheated);flag(s.tag,'dazed',s.f.stun>0);flag(s.tag,'watched',s.f.id===watch)
    }
  }
  function update(next,{camera,hands,dt=0,watch:id,paused:still}){
    last=[next,{camera,hands,watch:id,paused:still}]
    const now=performance.now()
    if(paused!==still)mood(still)
    if(id!==watch){
      seats[watch]?.row.setAttribute('aria-pressed','false');seats[id]?.row.setAttribute('aria-pressed','true')
      watch=id;stale=true
    }
    if(clean)return
    if(stale||width!==innerWidth||height!==innerHeight)measure()
    clock(now)
    dash.update(dt,{hands,watch:id})
    // Fingers, a break or a lost mech move things, so they are measured again.
    if(dash.node.className!==layout){layout=dash.node.className;stale=true}
    if(match.mode!=='duel'){
      standings(now)
      // The crosshair can follow an enemy under the list.
      const {sight}=hands
      flag(table,'under',hands.mode!=='touch'&&!!sight&&!!panels[0]&&meets(panels[0],sight.x-30,sight.y-30,sight.x+30,sight.y+30))
    }
    flag(root,'playing',!!hands.sight);put(lens,VIEW[hands.view]);flag(root,'touch',hands.mode==='touch')
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    label(camera,now)
    if(!still)speak(now)
  }
  function show(on){
    shown=on;clean=false;flag(root,'clean',false);flag(root,'on',on);mood(false);stale=true
    if(!on){resume=false;setup.node.close();record.node.close()}
  }
  return {show,reset,event,update,menu,get clean(){return clean},
    // Where the words of the rival and the crew end, so that nothing on the glass crosses them.
    get words(){return words}}
}
