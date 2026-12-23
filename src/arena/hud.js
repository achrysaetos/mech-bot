// The interface of the arena mode: clock, standings, tags over the mechs, the detail panel,
// the calls, and the keys that belong to it. All of it sits under #arenaHud.
import {Matrix4} from 'three'
import {css} from './style.js'
import {el, svg, icon, button, figure, paint, short, clockOf, zoneName, verdict, chooser, results, SIDES} from './card.js'

const {min,max,abs,round,hypot,exp}=Math,clamp=(n,lo,hi)=>max(lo,min(hi,n))
const FEED=5,STAY=6500
const LEAD=.05                  // a row moves up when it has this much more health than the one above
const PHONE=700                 // up to this width the fallen leave the standings, see style.js
const put=(node,text)=>{if(node.seen!==text)node.textContent=node.seen=text}
const flag=(node,name,on)=>{if(node.classList.contains('ar-'+name)!==on)node.classList.toggle('ar-'+name,on)}

// A level from 0 to 1. The page is touched only when the bar moves by a visible amount.
function bar(cls=''){
  const fill=el('b'),node=el('i.ar-bar'+cls,{},fill)
  let at=-1,tone
  return {node,set(value,name){
    const next=round(value*240)/240
    if(next!==at)fill.style.transform=`scaleX(${at=next})`
    if(name!==tone)node.dataset.tone=tone=name
  }}
}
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
const grade=health=>health>.5?'good':health>.25?'fair':'poor'

export function hud({mechs,stills,actions}){
  let match=null,shown=false,clean=false,paused=false,held=false,watch=null,last=null,resume=false
  let full=[],brief=[],sides=[],seats=[],order=[],ranks=[],detail=null,filed=false
  let sorted=0,labelled=0,falls=-1,ended=0,digit=0,call=null,width=0,height=0,ceiling=0,stale=true
  const queue=[],view=new Matrix4(),spot={x:0,y:0,w:0},taken=[],panels=[]

  // The bar at the top right.
  const pause=el('button',{type:'button',onclick:()=>toggle()},el('span.ar-toggle',{},icon('pause'),icon('play')))
  const rack=el('div.ar-rack',{},button('.ar-new','fight','New fight (N)',()=>compose(),el('span',{},'New fight')),pause,
    button('','help','Show controls (?)',()=>document.querySelector('#help').click()),button('','hide','Hide the interface (H)',()=>veil(true)),el('i.ar-sep'),
    el('button.ar-leave',{type:'button',title:'Leave the arena',ariaLabel:'Leave the arena',onclick:actions.leave},icon('leave'),el('span',{},'Leave')))
  const title=el('span'),logo=el('div.ar-logo',{},svg('<svg viewBox="0 0 54 42" aria-hidden="true"><path d="M1 5h48L38 14H16l13 11-7 6z"/><path d="M21 17h15l-7 6z"/><path fill="var(--red)" d="M24 33 47 15l-8 16-12 6z"/></svg>'),title)
  // The clock, with the two corners of a duel beside it.
  const time=el('strong.ar-time'),count=el('span.ar-left'),hoop=el('i.ar-hoop',{},el('b')),reopen=el('button.ar-reopen',{type:'button',onclick:()=>file()},'Results')
  const corners=[0,1].map(i=>{
    const life=bar('.ar-life'),ghost=bar('.ar-ghost'),heat=bar('.ar-heat'),name=el('span.ar-who'),node=el('button.ar-corner-bar',{type:'button',onclick:()=>track(i)},
      name,el('span.ar-lane',{},ghost.node,life.node),heat.node)
    node.dataset.side='ab'[i]
    return {node,name,life,ghost,heat}
  })
  const top=el('div.ar-top',{},corners[0].node,el('div.ar-clock',{},hoop,el('div',{},time,count)),corners[1].node)
  const table=el('div.ar-table',{role:'group',ariaLabel:'Fighters. Select one to follow it.'}),feed=el('div.ar-feed',{role:'log',ariaLabel:'Fight log'})
  const tags=el('div.ar-tags',{'aria-hidden':'true'}),stage=el('div.ar-stage',{role:'status'}),panel=el('div.ar-detail',{hidden:true})
  const mark=bar(),lockName=el('strong'),lockFar=el('span'),sight=el('div.ar-sight',{},lockName,lockFar,mark.node),arrow=el('i.ar-arrow'),edges=[0,1,2,3].map(()=>el('i.ar-edge'))
  const lock=el('div.ar-lock',{hidden:true,'aria-hidden':'true'},...edges,arrow,sight)
  const rest=el('div.ar-paused',{},el('b.ar-heading',{},'Paused'),el('button.ar-go',{type:'button',onclick:()=>toggle()},icon('play'),el('span',{},'Continue')))
  const setup=chooser({mechs,stills,start:begin,closed})
  const record=results({stills,again:()=>begin({entries:match.entries.map(({mech,...e})=>e)}),anew:()=>{record.node.close();compose()},closed})
  const root=el('div',{id:'arenaHud'},el('div.ar-shade'),tags,lock,logo,top,reopen,rack,table,feed,panel,stage,rest,
    button('.ar-restore','restore','Show the interface (H)',()=>veil(false)),setup.node,record.node)
  document.head.append(el('style',{},css));document.body.append(root)
  // A mouse click must not leave the focus on a button, or the jump key would press it again.
  root.addEventListener('click',e=>{if(e.detail&&!e.target.closest('dialog'))document.activeElement?.blur()})

  const track=id=>actions.follow(watch===id?null:id)
  function toggle(){
    const on=held=!paused
    actions.pause();mood(on)
  }
  function mood(on){
    paused=on;if(!on)held=false
    // Only a pause the person asked for gets the big sign.
    flag(root,'halted',on);flag(root,'resting',held)
    const text=on?'Continue (P)':'Pause (P)'
    if(pause.title!==text)pause.title=pause.ariaLabel=text
  }
  function veil(on){
    clean=on;flag(root,'clean',on)
    if(!on&&last)update(...last)
  }
  // The help of the page counts too.
  const busy=()=>!!document.querySelector('dialog[open]')
  // The fight waits while someone chooses the next one.
  function compose(){
    if(busy())return
    resume=!paused&&match?.phase!=='over'
    if(resume)actions.pause()
    veil(false);setup.open()
  }
  function closed(){
    if(busy())return
    if(resume&&shown){resume=false;actions.pause();mood(false)}
    document.activeElement?.blur()
  }
  function begin(next){
    resume=false;mood(false)
    setup.node.close();record.node.close();actions.start(next)
  }
  function file(){if(!busy()){hush();filed=true;record.open(match,brief,toneOf)}}

  addEventListener('keydown',e=>{
    if(!shown)return
    // Nothing that is typed in a dialog may reach the controls of a mech.
    if(busy()){e.stopPropagation();return}
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return
    const act={KeyP:toggle,KeyN:compose,KeyH:()=>veil(!clean),Escape:clean&&(()=>veil(false))}[e.code]
    if(act){e.preventDefault();e.stopImmediatePropagation();act()}
  },true)

  // Sides have fixed colours. In a brawl the colour of a bar is the health of the fighter.
  const toneOf=f=>f&&match.mode!=='brawl'?'ab'[sides.indexOf(f.team)]:'good'
  const tint=f=>match.mode==='brawl'?grade(f.health):toneOf(f)

  function reset(next){
    match=next
    const {fighters}=match.battle,{mode}=match
    sides=[...new Set(fighters.map(f=>f.team))]
    full=fighters.map(f=>{const twins=fighters.filter(g=>g.name===f.name);return f.name+(twins.length>1?' '+'ABCDEFGHIJKL'[twins.indexOf(f)]:'')})
    brief=fighters.map((f,i)=>f.name===full[i]?short(f.name,f.mech):short(f.name,f.mech)+full[i].slice(f.name.length))
    root.dataset.mode=mode
    flag(root,'playing',match.player>=0);flag(root,'over',false)
    title.textContent={brawl:'Brawl',teams:'Teams',duel:'Duel'}[mode]
    seats=fighters.map(f=>{
      const life=bar(),kos=el('span.ar-kos'),row=el('button.ar-row',{type:'button',title:'Follow '+full[f.id],onclick:()=>track(f.id),ariaPressed:'false'},
        el('b.ar-mark',{},f.mech.mark),el('span.ar-name',{},brief[f.id]),...f.id===match.player?[el('em.ar-you',{},'You')]:[],kos,life.node)
      const line=bar(),hot=icon('heat'),dazed=icon('stun'),tag=el('div.ar-tag',{},el('div',{},el('span',{},brief[f.id]),line.node,el('em',{},hot,dazed)))
      row.style.setProperty('--paint',paint(f.mech))
      if(mode!=='brawl')row.dataset.side=tag.dataset.side=toneOf(f)
      hot.classList.add('ar-hot');dazed.classList.add('ar-dazed')
      return {f,row,life,kos,tag,line,top:0,wide:0,high:0,depth:0,lift:0,fade:-1,on:false}
    })
    table.replaceChildren(...mode==='teams'?sides.map((team,i)=>el('div.ar-side',{'data-side':'ab'[i]},el('span',{},SIDES[i]),el('span'))):[],...seats.map(s=>s.row))
    tags.replaceChildren(...seats.map(s=>s.tag))
    order=[...seats];ranks=match.standings
    if(mode==='duel')corners.forEach((c,i)=>c.name.replaceChildren(el('b.ar-mark',{},fighters[i].mech.mark),el('strong',{},brief[i]),...i===match.player?[el('em.ar-you',{},'You')]:[]))
    feed.replaceChildren();hush()
    watch=null;detail=null;panel.hidden=true;lock.hidden=true
    sorted=0;falls=-1;ended=0;digit=0;filed=false;stale=true;last=null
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
  const felled=e=>e.by===null?[who(e.who),e.unarmed?' has no weapon left':' burned out in the ring']:[who(e.by),el('i.ar-by'),who(e.who)]
  function event(e,next){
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
    }else if(e.type==='zone'&&!next.battle.fighters[e.who].zones[e.zone].vital){
      if(e.who===watch)log('lost',zoneName(e.zone)+' lost')
      else if(e.by===watch)log('broke',who(e.who),': '+zoneName(e.zone).toLowerCase()+' destroyed')
    }else if(e.type==='hit'&&e.who===detail?.id)detail.struck.add(e.zone)
  }

  function inspect(id){
    const f=match.battle.fighters[id],art=figure(f.mech),core=bar(),heat=bar('.ar-heat'),state=el('span.ar-state'),part=el('span.ar-num')
    const zones=Object.values(f.zones).map(z=>({z,paths:[...art.querySelectorAll(`[data-zone="${z.name}"]`)],level:''}))
    const guns=Object.values(f.weapons).map(w=>{
      const load=bar(),row=el('div.ar-gun',{},el('span',{},w.spec.name||zoneName(w.id)),load.node)
      return {w,load,row}
    })
    const own=id===match.player
    panel.replaceChildren(el('div.ar-body',{},art),
      el('div.ar-facts',{},el('div.ar-title',{},el('b.ar-mark',{},f.mech.mark),el('strong',{},brief[id]),...own?[el('em.ar-you',{},'You')]:[]),
        el('div.ar-gauge',{},el('small',{},'Core'),core.node,part),el('div.ar-gauge',{},el('small',{},'Heat'),heat.node,state)),
      ...own?[]:[el('div.ar-guns',{},...guns.map(g=>g.row))])
    panel.ariaLabel=full[id]
    panel.dataset.tone=match.mode==='brawl'?'':toneOf(f)
    detail={id,f,zones,core,heat,state,part,guns:own?[]:guns,struck:new Set()}
    panel.hidden=false;stale=true
  }
  function examine(){
    const {f,zones,core,heat,state,part,guns,struck}=detail
    for(const zone of zones){
      const {z}=zone,level=z.lost?'lost':f.away.has(z.name)?'away':grade(z.hp/z.max)
      if(level!==zone.level)for(const p of zone.paths)p.dataset.level=level
      zone.level=level
    }
    if(struck.size){
      for(const zone of zones)if(struck.has(zone.z.name))for(const p of zone.paths){
        // Two copies of one animation, so that a new hit starts it again.
        p.dataset.hit=p.dataset.hit==='1'?'2':'1'
      }
      struck.clear()
    }
    core.set(f.health,grade(f.health));put(part,Math.ceil(f.health*100)+'%')
    heat.set(min(1,f.heat/100),f.overheated?'over':'warm')
    const {unarmed}=match.tally[f.id]
    // The match counts out a mech that has lost every weapon.
    put(state,!f.alive?'Down':unarmed?'Out in '+Math.ceil(match.rules.count-unarmed)+' s':f.overheated?'Overheated':f.stun>0?'Stunned':f.slow?'Slowed':'')
    flag(panel,'hot',f.overheated);flag(panel,'dead',!f.alive)
    for(const {w,load,row} of guns){
      const wait=w.phase==='ready'?w.clock/w.spec.cooldown:1
      load.set(w.disabled?0:1-clamp(wait,0,1),wait<=0?'good':'load')
      flag(row,'gone',w.disabled)
    }
  }

  function clock(now){
    const {phase,mode,battle}=match,alive=battle.fighters.filter(f=>f.alive).length
    if(phase==='ready'){
      const n=Math.ceil(match.clock)
      put(time,clockOf(match.lengths[0]))
      if(n!==digit&&n>0){digit=n;hush();say(String(n),mode==='duel'?`${brief[0]} against ${brief[1]}`:`${battle.fighters.length} fighters`,.95,'count')}
    }else if(phase==='fight'||phase==='bell'||phase==='break')put(time,match.clock===Infinity?'–:––':clockOf(phase==='bell'?0:Math.ceil(match.clock)))
    else if(phase==='overtime'){
      put(time,'Overtime')
      const share=round(match.ring/match.ground.radius*100)/100
      if(hoop.at!==share)hoop.firstChild.style.transform=`scale(${hoop.at=share})`
    }else put(time,clockOf(match.fought))
    put(count,phase==='over'?'Fight over':phase==='overtime'?`Ring ${round(match.ring)} m`+(mode==='duel'?'':` · ${alive} left`):match.rounds>1?phase==='break'?'Round '+match.round+' next':match.clock===Infinity?'Until one is down':`Round ${match.round} of ${match.rounds}`:mode==='duel'?'':`${alive} of ${battle.fighters.length} left`)
    flag(root,'late',phase==='overtime');flag(root,'final',phase==='fight'&&match.clock<=10)
    if(phase!=='over')return
    // A finishing blow comes first.
    if(!ended||document.body.classList.contains('scene-finish'))ended=now
    flag(root,'over',filed&&!record.node.open)
    // The camera shows the last explosion and then the winner first. Slow motion stretches the fight
    // clock, so the wall clock sets the latest moment.
    if(!filed&&(match.clock>=4.5||now-ended>7500))file()
  }

  function standings(now){
    const {tally,mode}=match
    for(const s of seats){
      s.life.set(s.f.health,tint(s.f))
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
    ceiling=top.getBoundingClientRect().bottom+42
    panels.length=0
    for(const node of [table,top,rack,logo,panel,feed,...document.querySelectorAll('.ap-plate')]){
      const b=node.getBoundingClientRect()
      if(b.width)panels.push({x0:b.left-4,y0:b.top-4,x1:b.right+4,y1:b.bottom+4})
    }
  }
  const meets=(a,x0,y0,x1,y1)=>a.x0<x1&&a.x1>x0&&a.y0<y1&&a.y1>y0
  function occupy(n,x0,y0,x1,y1){
    const b=taken[n]??={}
    b.x0=x0;b.y0=y0;b.x1=x1;b.y1=y1
  }
  function label(camera,target,now){
    const eyeScale=camera.projectionMatrix.elements[5]*height/2,gone=now-labelled,soon=1-exp(-gone/70),slowly=1-exp(-gone/250)
    labelled=now
    let used=target===null?0:aim(camera,target)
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
      s.want=s.f.alive&&w>1&&s.f.id!==target&&s.f.id!==match.player&&x>-20&&x<width+20&&s.py>0&&y<height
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
      s.line.set(s.f.health,tint(s.f))
      flag(s.tag,'hot',s.f.overheated);flag(s.tag,'dazed',s.f.stun>0);flag(s.tag,'watched',s.f.id===watch)
    }
  }
  // Corner brackets around the target, or an arrow at the edge of the screen when it is out of view.
  function aim(camera,id){
    const f=match.battle.fighters[id],{pos,altitude}=f.drive,r=f.mech.chassis.radius*1.1,from=match.battle.fighters[match.player]?.drive.pos??camera.position
    let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,behind=false
    for(let i=0;i<8;i++){
      const {x,y,w}=project(pos.x+(i&1?r:-r),altitude+(i&2?f.mech.height:0),pos.z+(i&4?r:-r))
      behind||=w<1
      x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y)
    }
    const away=behind||x1<30||x0>width-30||y1<30||y0>height-30
    let x=(x0+x1)/2,y=y0-12
    flag(lock,'away',away)
    if(away){
      const e=camera.matrixWorldInverse.elements,mid=altitude+f.mech.height/2
      const side=e[0]*pos.x+e[4]*mid+e[8]*pos.z+e[12],up=e[1]*pos.x+e[5]*mid+e[9]*pos.z+e[13],n=hypot(side,up)||1
      x=clamp(width/2+side/n*width*.4,66,width-66);y=height/2-up/n*height*.28
      arrow.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${Math.atan2(-up,side).toFixed(2)}rad)`
      y+=46
    }else{
      const spots=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
      edges.forEach((e,i)=>e.style.transform=`translate(${spots[i][0].toFixed(1)}px,${spots[i][1].toFixed(1)}px) rotate(${i*90}deg)`)
      x=clamp(x,66,width-66);y=max(y,ceiling)
    }
    sight.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
    put(lockName,brief[id]);put(lockFar,round(hypot(pos.x-from.x,pos.z-from.z))+' m');mark.set(f.health,tint(f))
    occupy(0,x-70,y-40,x+70,y)
    return 1
  }

  function update(next,{camera,watch:id,target,paused:still}){
    last=[next,{camera,watch:id,target,paused:still}]
    const now=performance.now(),{fighters}=next.battle
    const aimed=target!==null&&next.phase!=='over'&&fighters[target].alive&&fighters[next.player]?.alive?target:null
    if(paused!==still)mood(still)
    if(id!==watch){
      seats[watch]?.row.setAttribute('aria-pressed','false');seats[id]?.row.setAttribute('aria-pressed','true')
      if(match.mode==='duel')corners.forEach((c,i)=>c.node.setAttribute('aria-pressed',String(i===id)))
      watch=id
      if(id===null){detail=null;panel.hidden=stale=true}else inspect(id)
    }
    if(clean)return
    if(stale||width!==innerWidth||height!==innerHeight)measure()
    clock(now)
    if(match.mode==='duel')corners.forEach((c,i)=>{
      const {f}=seats[i]
      c.life.set(f.health,toneOf(f));c.ghost.set(f.health);c.heat.set(min(1,f.heat/100),f.overheated?'over':'warm');flag(c.node,'dead',!f.alive)
    })
    else standings(now)
    if(detail)examine()
    view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    if(lock.hidden!==(aimed===null))lock.hidden=aimed===null
    label(camera,aimed,now)
    if(!still)speak(now)
  }
  function show(on){
    shown=on;clean=false;flag(root,'clean',false);flag(root,'on',on);mood(false);stale=true
    if(!on){resume=false;setup.node.close();record.node.close()}
  }
  return {show,reset,event,update}
}
