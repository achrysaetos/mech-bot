// The instruments along the edges of the picture: the clock with both names, a cutaway of your own mech with
// what is wrong with it in words, the guns with their keys, support, stance, and what the crew and the rival say.
// How a mech is doing is read off the machine: there is no bar and no number for it. The words are in condition.js.
// The crosshair with heat and reloads is in glass.js.
import {look, el, key, ticks} from '../ui/look.js'
import {clockOf} from './card.js'
import {cutaway} from './cutaway.js'
import {coreLevel, coreWord, faults, news} from './condition.js'
import {advice} from './chief.js'
import {triggers, unarmed, landing} from './readout.js'

const {ceil,max,min,round,exp,abs,hypot}=Math,clamp=(n,lo,hi)=>max(lo,min(hi,n))
const SAY=3.4,GAP=.35          // seconds that a line stays, and until the next one
const HINT=7                   // seconds into the fight that the keys of the camera are shown
const FAST=5                   // support with more charges than this is written as a number
const STEPS={drop:'Old gun away',reach:'Reaching for the gun',lock:'Locking on, the arm is open',wake:'Gun powers up'}
const OPEN={fallen:'Down',thrown:'Thrown back',staggered:'Stumbling',rising:'Getting up',vent:'Vents open',heat:'Overheated'}
const WORDS={ready:'Ready',wind:'Firing',jam:'Jammed',hot:'Too hot',empty:'Empty',lost:'Destroyed'}
const METRE=16.5,FINGER=.5      // pixels that a metre of a mech takes up, so that a big one looks big, and how much of that beside the buttons for fingers
const LINES=3                  // faults that are named beside the own mech, at most
const FRESH=5                  // seconds that a new one comes before those that are worse, and that wear is told
const CALL=4                   // seconds that the gunner's last call stays, before the worst that can be seen takes its place
const REST=10                  // seconds until the instruments go dark again with the reactor, and until it is told of again
const DARK=.5,DIP=.3           // seconds that they are dark, and that they only dim in between
const TIP=8                    // seconds between two pieces of advice
const JOLT=[7,2*Math.PI*5,.3]  // the panel with the guns on its mount: pixels that a hit of 60 throws it, how fast it swings, and how soon it stops

const css=`
#arenaDash{--x:max(26px,env(safe-area-inset-left));--y:max(20px,env(safe-area-inset-bottom));position:absolute;inset:0;pointer-events:none;text-shadow:0 0 2px #07090acc,0 1px 5px #07090a99}
#arenaDash>*{position:absolute}
#arenaDash [hidden]{display:none!important}
/* The crew's screen takes the place of the instruments in a break. */
.dk-rest>:not(.dk-top){visibility:hidden}
#arenaDash :is(.t13,.key){letter-spacing:.02em}
.dk-top{left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);display:grid;grid-template-columns:minmax(0,1fr) 148px minmax(0,1fr);width:min(860px,100vw - 48px);align-items:start}
.dk-clock{text-align:center;display:grid;justify-items:center}
.dk-clock .t54{font-weight:600;letter-spacing:-.01em;margin-top:-2px}
.dk-clock .late,.dk-clock .last{color:var(--foe)}
#arenaDash .dk-side{display:grid;gap:3px;padding:5px 0 0;pointer-events:auto}
.dk-name{display:flex;gap:0 12px;align-items:baseline}
.dk-name strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dk-side:first-child{text-align:right}
.dk-side:first-child .dk-name{flex-direction:row-reverse}
/* What leaves a mech open or what it is doing, and under it what is broken. The core has its place beside the name. */
.dk-side :is(.dk-state,.dk-harm){height:20px;font-size:18px;line-height:20px;white-space:nowrap}
.dk-side :is(.dk-state,.dk-harm,.dk-grade){text-shadow:0 0 3px #07090a,0 0 8px #07090acc}
.dk-grade{font-size:18px;line-height:20px;white-space:nowrap}
.dk-grade[data-level="2"]{color:var(--you)}.dk-grade[data-level="3"]{color:var(--foe)}
.dk-me{--tone:var(--you)}.dk-foe{--tone:var(--foe)}
.dk-own{left:var(--x);bottom:var(--y);display:flex;align-items:flex-end;gap:var(--gap);--gap:calc(14px*var(--u))}
.dk-own canvas{position:static;width:var(--wide);height:var(--high);margin:0 calc(-1*var(--spare)) -4px}
/* What is wrong stands beside the part that it is about, with a line to it. */
.dk-faults{position:absolute;left:calc(var(--wide) - 2*var(--spare) + var(--gap));top:0;font-size:calc(17px*max(1,var(--u)));line-height:1.2;white-space:nowrap}
.dk-faults p{position:absolute;left:0;top:-.6em}
.dk-faults p.new{animation:dkNew .5s ease-out}
.dk-faults [data-stage="2"]{color:var(--you)}.dk-faults [data-stage="3"]{color:var(--foe)}
@keyframes dkNew{0%{opacity:0;transform:translateX(-10px)}}
.dk-hull{font-size:calc(20px*max(1,var(--u)));line-height:1.1;margin-top:2px}
.dk-hull[data-level="0"]{color:var(--ink2)}.dk-hull[data-level="2"]{color:var(--you)}.dk-hull[data-level="3"]{color:var(--foe)}
.dk-facts{position:relative;display:grid;gap:5px;font-size:calc(17px*max(1,var(--u)));white-space:nowrap;padding-bottom:2px}
.dk-list{display:contents}
.dk-row{display:flex;align-items:center;gap:8px;transition:color .16s}
.dk-row .key{margin:0;background:#07090ab0}
.dk-row.off{color:var(--ink2)}.dk-row.off .ticks{opacity:.6}
.dk-row.gone{color:var(--ink3)}.dk-row.gone span:nth-of-type(1){text-decoration:line-through}
.dk-row.lit{color:var(--you)}
.dk-facts em{font-style:normal;color:var(--ink2);font-size:.86em}
.dk-row.lit em{color:inherit}
.dk-guns{right:max(26px,env(safe-area-inset-right));bottom:var(--y);display:grid;gap:calc(13px*var(--u));justify-items:end;text-align:right;white-space:nowrap}
/* The sound button stands below whenever style.js shows it: while nobody plays, and in a pause. */
#arenaHud:not(.ar-playing:not(.ar-halted)) .dk-guns{bottom:calc(var(--y) + 34px)}
.dk-gun{display:grid;grid-template-columns:1fr auto;gap:1px 12px;align-items:center;width:max-content}
.dk-gun .key{grid-area:1/2/3/3;margin:0;width:2.7em;height:2.1em}
.dk-gun .t20{font-size:calc(20px*max(1,var(--u)))}
.dk-gun small{font-size:calc(15px*max(1,var(--u)));color:var(--ink2);display:flex;gap:9px;justify-content:flex-end;align-items:center}
.dk-gun .dk-load{grid-column:1/3;height:2px;margin-top:4px;min-width:calc(170px*var(--u));background:var(--ink3)}
.dk-load i{display:block;height:100%;background:var(--ink);transform-origin:right;transform:scaleX(var(--v,1))}
.dk-gun[data-state=wind]{color:var(--you)}.dk-gun[data-state=wind] .dk-load i{background:var(--you)}
.dk-gun[data-state=hot] .dk-load i{background:var(--foe)}.dk-gun[data-state=hot] small b{color:var(--foe)}
.dk-gun[data-state=jam]{color:var(--foe)}.dk-gun[data-state=jam] small{color:inherit}.dk-gun[data-state=jam] .dk-load i{background:var(--foe)}
.dk-gun:is([data-state=lost],[data-state=empty]){color:var(--ink3)}
.dk-gun:is([data-state=lost],[data-state=empty]) small{color:var(--foe)}
.dk-gun[data-state=lost] .t20{text-decoration:line-through}
.dk-gun:is([data-state=lost],[data-state=empty]) .dk-load{visibility:hidden}
.dk-gun small b{font-weight:500}.dk-gun small .warn{color:var(--you)}
.dk-ask{left:50%;bottom:calc(var(--y) + 74px*var(--u));transform:translateX(-50%);text-align:center;white-space:nowrap;display:grid;justify-items:center;gap:6px;font-size:22px;padding:7px 16px;background:var(--shade)}
.dk-ask p{margin:0}
.dk-hint{left:50%;bottom:calc(var(--y) + 74px*var(--u));transform:translateX(-50%);white-space:nowrap;display:flex;gap:calc(200px*var(--u));font-size:18px;color:var(--ink2)}
.dk-hint[hidden]{display:none}
.dk-ask .key{border-color:var(--you);color:var(--you)}
.dk-steps{display:flex;gap:4px}
.dk-steps i{width:58px;height:4px;background:linear-gradient(var(--you),var(--you)) no-repeat left/calc(var(--v,0)*100%) 100%,var(--ink3)}
.dk-lines{left:50%;top:calc(max(14px,env(safe-area-inset-top)) + 96px);transform:translateX(-50%);width:min(620px,100vw - 40px);text-align:center;font-size:20px;line-height:1.25;transition:opacity .16s}
.dk-lines.gone{opacity:0}
.dk-lines b{font-weight:600;text-transform:uppercase;letter-spacing:.04em;margin-right:.6em;color:var(--foe)}
.dk-lines[data-of=you] b{color:var(--you)}
/* The cockpit itself. A warning lamp lights the lower edge once the core is breached, and turns faster when it is going. */
.dk-cabin{display:contents}
.dk-cabin>*{position:absolute;opacity:0}
.dk-lamp{left:0;right:0;bottom:0;height:34vh;background:radial-gradient(60% 100% at 0 100%,#ff3a1cb0,transparent 72%),radial-gradient(60% 100% at 100% 100%,#ff3a1cb0,transparent 72%)}
.dk-lamp[data-level="2"]{opacity:.14;animation:dkLamp 2.6s ease-in-out infinite;--most:.24}
.dk-lamp[data-level="3"]{opacity:.28;animation:dkLamp 1.3s ease-in-out infinite;--most:.46}
@keyframes dkLamp{0%,100%{opacity:.06}50%{opacity:var(--most)}}
/* What sensors that are worn send from the edges of the picture. */
.dk-static{top:0;bottom:0;width:9vw;overflow:hidden;transition:opacity .3s}
.dk-static:first-of-type{left:0;mask-image:linear-gradient(90deg,#000,transparent)}.dk-static:nth-of-type(2){right:0;mask-image:linear-gradient(-90deg,#000,transparent)}
.dk-static i{position:absolute;inset:-256px 0 0;background:var(--noise);animation:dkNoise .7s steps(5) infinite paused}
.dk-static.on i{animation-play-state:running}
@keyframes dkNoise{to{transform:translate3d(0,256px,0)}}
/* The instruments live on the reactor. When it cuts out, they do, and when it keeps on doing that, they dim. */
.dk-out>:is(.dk-own,.dk-guns,.dk-top){animation:dkOut .5s linear}
@keyframes dkOut{0%,100%{opacity:1}6%,18%{opacity:.1}24%{opacity:.5}30%,72%{opacity:.12}80%{opacity:.8}86%{opacity:.35}}
.dk-dip>:is(.dk-own,.dk-guns,.dk-top){animation:dkDip .3s ease-out}
@keyframes dkDip{0%,100%{opacity:1}25%{opacity:.55}}
.dk-keys .key{display:inline-grid}
.dk-touch .key{display:none}
.dk-touch :is(.dk-guns,.dk-own .dk-facts){display:none}
.dk-touch .dk-faults{font-size:15px}
.dk-touch .dk-ask{bottom:calc(var(--y) + 236px);font-size:19px}
@media(max-width:860px){
 .dk-hint{flex-direction:column;gap:6px}
 .dk-top{grid-template-columns:minmax(0,1fr) 92px minmax(0,1fr);width:calc(100vw - 2*var(--x));left:var(--x);transform:none}
 .dk-clock .t54{font-size:36px}
 .dk-side .t20{font-size:17px}
 .dk-name{flex-wrap:wrap}
 .dk-side :is(.dk-state,.dk-harm){height:auto;min-height:17px;white-space:normal;text-wrap:balance}
 .dk-side :is(.dk-state,.dk-harm,.dk-grade){font-size:15px;line-height:17px}
}
@media(max-width:700px){
 #arenaDash{--x:max(14px,env(safe-area-inset-left))}
 #arenaHud #arenaDash .dk-guns{right:max(14px,env(safe-area-inset-right));bottom:calc(var(--y) + 200px)}
 .dk-ask{bottom:calc(var(--y) + 370px)}
}
.dk-touch .dk-own{top:calc(max(14px,env(safe-area-inset-top)) + 84px);bottom:auto}
.dk-touch .dk-own{align-items:flex-start}
.dk-touch .dk-lines{top:calc(max(14px,env(safe-area-inset-top)) + 178px);font-size:18px}
@media(max-height:520px){
 .dk-touch .dk-ask{left:calc(var(--x) + 136px);bottom:var(--y);transform:none;padding:6px 12px;font-size:17px}
 .dk-touch .dk-steps i{width:42px}
 .dk-touch .dk-lines{top:calc(max(14px,env(safe-area-inset-top)) + 74px);width:min(420px,60vw)}
}`

const put=(node,text)=>{if(node.seen!==text)node.textContent=node.seen=text}
const flag=(node,name,on)=>{on=!!on;if(node.classList.contains(name)!==on)node.classList.toggle(name,on)}
const show=(node,on)=>{if(node.hidden===!!on)node.hidden=!on}
const level=(node,v)=>{v=round(v*200)/200;if(node.level!==v)node.style.setProperty('--v',node.level=v)}
const secs=n=>max(.1,n).toFixed(1)+' s'
const rounds=n=>n+(n===1?' shot':' shots'),lower=name=>name[0].toLowerCase()+name.slice(1)

// Smoke, bricks and the interceptor of a mech, one line each.
const CODES={smoke:'1',interceptor:'2'},SHORT={smoke:'Smoke',bricks:'Bricks',interceptor:'Interceptor'}
function carried(f,keys){
  const box=el('div.dk-list')
  let rows=[]
  // The crew may put another kind on between two rounds.
  function build(){
    rows=f.support.map(s=>{
      const left=el('span'),note=el('em'),node=el('div.dk-row',{},...keys&&CODES[s.id]?[key(CODES[s.id])]:[],el('span',{},SHORT[s.id]??s.name),left,note)
      return {s,node,left,note}
    })
    box.replaceChildren(...rows.map(r=>r.node))
  }
  return {node:box,update(){
    if(f.support.length!==rows.length||f.support.some((s,i)=>s!==rows[i].s))build()
    for(const {s,node,left,note} of rows){
      if(left.count!==s.left){left.count=s.left;left.replaceChildren(s.full>FAST?String(s.left):ticks(s.full,s.left))}
      flag(node,'gone',s.lost||!s.left);flag(node,'off',s.on===false)
      put(note,s.lost?'shot off':s.on===false?'off':'')
    }
  }}
}

// Grey noise, one picture for the whole match.
function noise(){
  const node=Object.assign(document.createElement('canvas'),{width:96,height:256}),c=node.getContext('2d'),image=c.createImageData(96,256)
  let s=7
  for(let y=0;y<256;y++){
    const row=(s=s*16807%2147483647)%5?0:1
    for(let x=0;x<96;x++){s=s*16807%2147483647;const k=(y*96+x)*4,v=s%256;image.data.fill(190+v/5,k,k+3);image.data[k+3]=v>205-row*70?90+v*.5:0}
  }
  c.putImageData(image,0,0)
  return `url(${node.toDataURL()})`
}

export function cockpit({follow}){
  look();document.head.append(el('style',{},css))
  let match=null,me=null,you=null,foe=null,own=null,guns=[],support=null,keys=false,talk=[],size=0,now=null,until=0,clock=0
  let scale=0,settled=0,looked=0,out=0,dip=0,told=-REST,tipped=-TIP,tips=[],view=0,throwX=0,throwY=0,speedX=0,speedY=0
  const fresh=new Map(),calls=new Map(),taught=new Set(),figure=cutaway()
  const sides=[0,1].map(i=>{
    const name=el('strong.t20.caps'),grade=el('span.dk-grade'),state=el('div.dk-state'),harm=el('div.dk-harm')
    const s={name,grade,state,harm,f:null,node:el('button.dk-side'+(i?'.dk-foe':'.dk-me'),{type:'button',onclick:()=>s.f&&follow(s.f.id)},el('div.dk-name',{},name,grade),state,harm)}
    return s
  })
  const time=el('div.t54'),round_=el('div.t13.caps'),left=el('div.t13.dim')
  const top=el('div.dk-top',{},sides[0].node,el('div.dk-clock',{},round_,time,left),sides[1].node)
  const mine=el('div.dk-own.dk-me'),arms=el('div.dk-guns'),wrong=el('div.dk-faults',{role:'status'})
  const none=el('p.foe'),word=el('span'),steps=el('div.dk-steps',{},...Object.keys(STEPS).map(()=>el('i'))),ask=el('div.dk-ask',{hidden:true},none,word,steps)
  const line=el('div.dk-lines.gone',{role:'status'}),hint=el('div.dk-hint',{hidden:true},el('span',{},key('Q'),key('E'),'Turn the view'),el('span',{},key('V'),'High or low camera'))
  const lamp=el('div.dk-lamp'),screens=[0,1].map(()=>el('div.dk-static',{},el('i'))),cabin=el('div.dk-cabin',{ariaHidden:'true'},...screens,lamp)
  const node=el('div.ui',{id:'arenaDash'},cabin,top,mine,arms,ask,hint,line)
  node.style.setProperty('--noise',noise())

  // The mech whose instruments these are: the player's, or the one that the camera follows.
  function seat(f){
    you=f;keys=!!f&&f===me;arms.what=null;fresh.clear();wrong.said='';wrong.replaceChildren()
    show(mine,f);show(arms,f)
    if(!f)return
    support=carried(f,keys);draw()
    const hull=el('div.dk-hull.caps'),heat=el('em'),stance=el('div.dk-row',{},...keys&&f.mech.brace?.start==='hold'?[key('C')]:[],el('span',{},f.mech.brace?.name??''),el('em'))
    own={hull,heat,stance,glow:el('div.dk-row.lit',{},'You glow through the smoke')}
    mine.replaceChildren(figure.node,wrong,el('div.dk-facts',{},own.glow,support.node,...f.mech.brace?[stance]:[],hull,heat))
    guns=[]
  }
  function draw(){
    const ratio=min(2,devicePixelRatio||1)
    figure.seat(you,scale*ratio);settled=0
    const [w,h,spare]=figure.size;for(const [k,n] of [['wide',w],['high',h],['spare',spare]])mine.style.setProperty('--'+k,n/ratio+'px');wrong.said=''
  }
  function racks(list){
    // The rows are built again only when a gun changes hands.
    const what=list.map(t=>t.slot+t.main.id).join()
    if(arms.what!==what){
      arms.what=what
      guns=list.map(t=>{
        const state=el('b'),shots=el('span'),cost=el('span'),warn=el('span.warn'),load=el('i')
        const node=el('div.dk-gun',{},el('span.t20.caps',{},t.name),...keys?[key(t.key)]:[],el('small',{},warn,cost,shots,state),el('div.dk-load',{},load))
        return {node,state,shots,cost,warn,load}
      })
      arms.replaceChildren(...guns.map(g=>g.node))
    }
    list.forEach((t,i)=>{
      const g=guns[i],{main:w}=t,gone=t.state==='lost'||t.state==='empty'
      if(g.node.dataset.state!==t.state)g.node.dataset.state=t.state
      put(g.state,t.state==='jam'?WORDS.jam+' '+secs(t.wait):t.state==='load'?secs(t.wait):t.state==='hot'&&you.venting?'Vents open':WORDS[t.state])
      put(g.cost,gone||!w.spec.heat?'':w.spec.heat+' heat')
      put(g.shots,gone||t.shots===null||t.shots===undefined?'':rounds(t.shots))
      put(g.warn,gone||t.state==='jam'?'':t.kit.some(w=>w.jam)?'One jammed':t.throws?'Kicks you over':'')
      level(g.load,t.ready)
    })
  }
  const stateOf=f=>{
    const {open}=f
    if(!f.alive)return ['Down',true]
    if(open)return [OPEN[open.why]+(open.left>.05?' '+secs(open.left):''),true]
    if(f.stun>0)return ['Stunned '+secs(f.stun),true]
    if(f.swap&&f.swap.phase!=='wake')return ['Changing guns',true]
    const bare=unarmed(match,f)
    if(bare)return ['No weapon'+(bare.own?'':' '+secs(bare.left)),true]
    return [f!==you&&f.braceState?.phase==='set'&&f.mech.brace.start==='hold'?f.braceState.name:'',false]
  }
  function hold(){
    const {phase,clock:c,round:n,rounds,mode,battle:{fighters}}=match
    const now=phase==='ready'?match.lengths[0]:phase==='bell'?0:phase==='over'?match.fought:ceil(c)
    put(time,phase==='overtime'?round(match.ring)+' m':now===Infinity?'–:––':clockOf(now))
    flag(time,'late',phase==='overtime');flag(time,'last',phase==='fight'&&c<=10)
    put(round_,phase==='overtime'?'The ring closes':phase==='over'?'Fight over':phase==='break'?'Crew break':rounds>1?'Round '+n:'')
    put(left,mode!=='duel'?fighters.filter(f=>f.alive).length+' of '+fighters.length+' left':phase==='break'?`Round ${n} next`:c===Infinity?'Until one is down':'')
  }
  function prompt(){
    const {swap}=you??{},live=match.phase==='fight'||match.phase==='overtime',offer=keys&&live&&!swap?match.battle.offer?.(you):null,bare=keys&&unarmed(match,you)
    show(ask,offer||swap&&keys||bare);show(steps,swap);show(none,bare);show(word,offer||swap)
    if(bare){
      const {own,rack,left}=bare
      put(none,'No weapon left. '+(own?`Your gun lands in ${ceil(landing(own))} s`:rack&&!offer?`Take the ${lower(rack.gun.name)}: ${ceil(left)} s`:`Out in ${ceil(left)} s`))
    }
    if(swap){
      put(word,STEPS[swap.phase]);word.offer=null
      Object.keys(STEPS).forEach((phase,i,all)=>level(steps.children[i],i<all.indexOf(swap.phase)?1:phase===swap.phase&&swap.time?1-swap.left/swap.time:0))
    }else if(offer&&word.offer!==offer.gun){
      const {name,shots}=offer.gun
      word.offer=offer.gun;word.seen=null
      word.replaceChildren(key('G'),`Take the ${lower(name)}`+(shots===null?'':', '+rounds(shots)))
    }
  }
  // One line at a time: the rival on the radio, or what has just happened to your own mech.
  function speak(dt){
    clock+=dt
    if(now&&clock>until){flag(line,'gone',true);if(clock>until+GAP)now=null}
    if(!now&&!talk.length)teach()
    if(now||!talk.length)return
    now=talk.shift();until=clock+SAY
    line.dataset.of=now.of;line.replaceChildren(...now.who?[el('b',{},now.who)]:[],now.text);flag(line,'gone',false)
  }
  // The rival has changed its mind, so what it said before is not true any more.
  // And what has happened to the own mech since then is worth more, but nothing takes the place of a part that is `lost`.
  function say(of,who,text,lost=false){
    if(!lost&&talk.some(t=>t.of===of&&t.lost))return
    talk=[...talk.filter(t=>t.of!==of||t.lost),{of,who,text,lost}].slice(-3)
    if(of==='foe'?now?.of==='foe':lost&&now?.of==='you'&&!now.lost)now=null
  }
  // The first time that machinery of one kind fails, its pilot hears what to do about it, once nothing else has to be said.
  function teach(){
    if(match.phase!=='fight'&&match.phase!=='overtime'||clock<tipped+TIP||!me?.alive)return
    while(tips.length){
      const w=me.works[tips.shift()],fault=!taught.has(w.spec.kind)&&w.stage>1&&faults(me,w.zone).find(x=>x.id===w.id)
      if(!fault)continue
      taught.add(w.spec.kind);tipped=clock
      // Its name says what is wrong, so only the last sentence is needed.
      say('you',fault.text,advice(me,w).split('. ').at(-1));return
    }
  }

  // What is wrong with the own mech, at most three lines, each as high as the part that it is about. A new one goes first
  // for a while, then those that are worse. What is only worn is told once, where there is room, and keeps its sign.
  function inspect(){
    const all=faults(you).filter(x=>!x.side&&x.id!=='core')
    for(const x of all)if(fresh.get(x.id)?.stage!==(x.stage|0))fresh.set(x.id,{stage:x.stage|0,since:clock})
    for(const id of fresh.keys())if(!all.some(x=>x.id===id))fresh.delete(id)
    const young=x=>clock-fresh.get(x.id).since<FRESH,rank=x=>x.stage+(x.stage>=2&&young(x)?10:0),list=all.filter(x=>x.stage>=2||young(x)).sort((a,b)=>rank(b)-rank(a)).slice(0,LINES),said=list.map(x=>x.text).join('|')
    if(said===wrong.said)return
    const old=wrong.said?.split('|')??[],gap=22*max(1,size),ratio=min(2,devicePixelRatio||1);wrong.said=said
    // Read only when the words change: how much room support, stance and core leave under them.
    const low=figure.size[1]/ratio-mine.lastChild.offsetHeight-gap*.75,rows=list.map(x=>({x,at:figure.find(x.id)})).sort((a,b)=>a.at[1]-b.at[1])
    let y=gap*.5
    for(const r of rows){r.y=max(y,r.at[1]/ratio);y=r.y+gap}
    y=low
    for(const r of rows.toReversed()){r.y=min(r.y,y);y=r.y-gap}
    figure.point(rows.map(r=>({id:r.x.id,y:r.y*ratio,stage:r.x.stage|0})))
    wrong.replaceChildren(...rows.map(({x,y})=>el('p'+(old.includes(x.text)?'':'.new'),{'data-stage':String(x.stage|0),style:`top:calc(${round(y)}px - .6em)`},x.text)))
  }
  function face(s,f){
    if(s.f===f)return
    s.f=f;s.node.style.visibility=f?'':'hidden';put(s.name,f?.name??'');for(const n of [s.grade,s.state,s.harm])put(n,'')
  }
  // How large everything is in this window. True when that has changed.
  function fit(){
    const u=clamp(min(innerWidth/1280,innerHeight/720),.78,1.6),to=METRE*u*(node.classList.contains('dk-touch')?FINGER:1)
    if(u!==size)node.style.setProperty('--u',size=u)
    if(to===scale)return false
    scale=to;return true
  }
  // How a side of the clock is doing: its core, what leaves it open, and for a rival what the gunner sees, a fresh call first.
  function tell({f,grade,state,harm}){
    const rest=match.phase==='break',[text,bad]=rest?['']:stateOf(f),level=coreLevel(f),call=calls.get(f.id),just=!!call&&clock<call.until
    const tone=(node,on)=>{flag(node,'foe',on&&f.team===you?.team);flag(node,'you',on&&f.team!==you?.team)}
    put(grade,level&&f.alive?'Core '+coreWord(f):'');if(grade.dataset.level!==String(level))grade.dataset.level=level
    put(state,text);tone(state,!!bad)
    if(rest||f===me||!f.alive)put(harm,'')
    else{put(harm,just?call.text:faults(f).find(x=>x.seen&&x.id!=='core')?.seen??'');tone(harm,just)}
  }
  // The cockpit takes the hits as well: the panel with the guns swings on its mount, the lamp lights up, and worn sensors
  // send noise. The drawing of the own mech holds still, so that it can be read at a glance.
  function shake(dt){
    if(speedX||speedY||throwX||throwY){
      const [,hz,damp]=JOLT
      for(let left=min(dt,.1);left>1e-6;){
        const h=min(left,1/120);left-=h
        speedX-=(hz*hz*throwX+2*damp*hz*speedX)*h;speedY-=(hz*hz*throwY+2*damp*hz*speedY)*h;throwX+=speedX*h;throwY+=speedY*h
      }
      if(hypot(throwX,throwY)<.2&&hypot(speedX,speedY)<8)throwX=throwY=speedX=speedY=0
      const move=throwX||throwY?`translate(${throwX.toFixed(1)}px,${throwY.toFixed(1)}px)`:''
      arms.style.transform=move
    }
    const live=!!you?.alive&&match.phase!=='break',level=live?coreLevel(you):0,blur=live&&'optics' in you.works&&!you.zones[you.works.optics.zone].lost?you.strain.k.optics??0:live?1:0
    if(lamp.dataset.level!==String(level))lamp.dataset.level=level
    const k=blur>.45?round((.12+.3*(blur-.45)/.55+min(.3,hypot(throwX,throwY)/12))*20)/20:0
    if(screens.k!==k){screens.k=k;for(const s of screens){s.style.opacity=k;flag(s,'on',k)}}
    out=max(0,out-dt);dip=max(0,dip-dt);flag(node,'dk-out',out);flag(node,'dk-dip',dip&&!out)
  }

  return {node,
    reset(next){
      match=next;me=match.battle.fighters[match.player]??null;arms.what=null;talk=[];now=null;until=clock=looked=out=dip=0;told=-REST;tipped=-TIP;tips=[];taught.clear();calls.clear();flag(line,'gone',true)
      throwX=throwY=0;speedX=speedY=1e-3
      fit()
      // Every mech that the camera may follow is drawn now, behind the loading screen.
      for(const f of match.battle.fighters)figure.prepare(f.mech,scale*min(2,devicePixelRatio||1))
      const duel=match.mode==='duel'
      for(const [i,s] of sides.entries())face(s,duel?match.battle.fighters[me?i?1-me.id:me.id:i]:null)
      seat(null);foe=null
    },
    event(e){
      const f=match.battle.fighters[e.who]
      figure.event(e)
      if(e.type==='plan'&&e.say&&e.who!==me?.id)say('foe',f.name,e.say)
      if(e.type==='hit'&&f===you){
        const n=min(1.6,e.damage/60)*(1+.25*coreLevel(f))*JOLT[0]*JOLT[1]*1.4,[x,,z]=e.dir,side=z*Math.sin(view)-x*Math.cos(view)
        speedX+=side*n;speedY+=(1-abs(side)*.5)*n
      }
      if(!f)return
      // Dark the first time, so that it is felt, and after that not again and again.
      const again=e.type==='stutter'&&f===you&&clock<told+REST
      if(e.type==='stutter'&&f===you){if(again)dip=DIP;else{out=DARK;told=clock}}
      if(e.type==='fail'&&e.stage>1&&f===me&&!taught.has(e.kind))tips.push(e.work)
      const text=news(e,f)
      if(!text)return
      const lost=e.type==='zone',call=calls.get(f.id)
      if(f!==me){if(text.seen&&(lost||!call?.lost||clock>call.until))calls.set(f.id,{text:text.seen,lost,until:clock+CALL})}
      else if(text.own&&!again)say('you',text.own,'',lost)
    },
    // `watch` is the fighter that the camera follows. `hands` are the player's.
    update(dt,{hands,watch}){
      const {fighters}=match.battle,playing=!!me?.alive,seen=playing?me:fighters[watch]??(match.mode==='duel'?fighters[me?.id??0]:null)
      flag(node,'dk-touch',playing&&hands.mode==='touch');view=hands.sight?.yaw??view
      if(fit())settled=.2
      if(seen!==you)seat(seen)
      // A window that is still being pulled about would have the figure drawn anew for every picture.
      else if(settled&&(settled-=dt)<=0&&you)draw()
      const duel=match.mode==='duel',lock=duel?you&&fighters[1-you.id]:playing?fighters[hands.target]??foe:null
      foe=lock??null
      if(!duel){face(sides[0],you);face(sides[1],foe)}
      flag(node,'dk-rest',match.phase==='break');flag(node,'dk-play',playing)
      hold();speak(dt)
      for(const s of sides)if(s.f){if(clock-looked>.12||!looked)tell(s);flag(s.node,'dead',!s.f.alive)}
      if(you){
        support.update()
        if(clock-looked>.12||!looked){inspect();const level=coreLevel(you);put(own.hull,'Core '+coreWord(you));if(own.hull.dataset.level!==String(level))own.hull.dataset.level=level}
        figure.update(dt);put(own.heat,'Heat '+round(you.heat))
        const {braceState:b}=you
        if(b){
          put(own.stance.lastChild,b.phase==='set'?'set':b.phase==='in'?secs(b.clock):b.phase==='out'?'getting up':'')
          flag(own.stance,'lit',b.phase==='set');flag(own.stance,'gone',!you.drive.stand.most)
        }
        show(own.glow,match.battle.clouds?.length&&match.battle.glows?.(you)&&match.battle.clouds.some(c=>c.at.distanceTo(you.drive.pos)<c.radius))
        racks(triggers(you))
      }
      if(clock-looked>.12||!looked)looked=clock||1e-6
      shake(dt);prompt()
      show(hint,playing&&hands.mode!=='touch'&&match.round===1&&match.fought<HINT&&ask.hidden)
    }
  }
}
