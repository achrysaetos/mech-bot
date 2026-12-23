// The instruments along the edges of the picture: the clock with both cores, the state of your mech
// and of your rival, the guns with their keys, support, stance, and what the crew and the rival say.
// The crosshair with heat and reloads is in glass.js.
import {look, el, key, ticks} from '../ui/look.js'
import {figure, clockOf} from './card.js'
import {triggers, zoneName, unarmed, landing} from './readout.js'

const {ceil,max,min,round}=Math,clamp=(n,lo,hi)=>max(lo,min(hi,n))
const SAY=3.4,GAP=.35          // seconds that a line stays, and until the next one
const HINT=7                   // seconds into the fight that the keys of the camera are shown
const FAST=5                   // support with more charges than this is written as a number
const STEPS={drop:'Old gun away',reach:'Reaching for the gun',lock:'Locking on, the arm is open',wake:'Gun powers up'}
const OPEN={fallen:'Down',thrown:'Thrown back',staggered:'Stumbling',rising:'Getting up',vent:'Vents open',heat:'Overheated'}
const WORDS={ready:'Ready',wind:'Firing',hot:'Too hot',empty:'Empty',lost:'Destroyed'}
export const METRE=9.6         // pixels that a metre of a mech takes up, so that a big one looks big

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
#arenaDash .dk-side{display:grid;gap:5px;padding:5px 0 0;pointer-events:auto}
.dk-side strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dk-side:first-child strong{text-align:right}
.dk-side .dk-state{height:16px;font-size:14px;line-height:16px}
.dk-side:first-child .dk-state{text-align:right}
.dk-core{position:relative;height:6px;background:var(--ink3);box-shadow:0 0 0 1px #07090a80}
.dk-core i{position:absolute;inset:0;transform-origin:left;transform:scaleX(var(--v,1))}
.dk-side:first-child .dk-core i{transform-origin:right}
.dk-core .was{background:var(--ink);opacity:.55;transition:transform .5s .35s}
.dk-core .now{background:var(--tone,var(--ink))}
.dk-me{--tone:var(--you)}.dk-foe{--tone:var(--foe)}
.dk-low{animation:dkLow .7s steps(2) infinite}
@keyframes dkLow{50%{opacity:.4}}
.dk-body svg{display:block;overflow:visible;height:calc(var(--h)*var(--u)*1px);width:auto}
.dk-body path{fill:#c9c6be;stroke:#07090a;stroke-width:1.4px;vector-effect:non-scaling-stroke;transition:fill .25s}
.dk-body path[data-level="1"]{fill:#d98a74}
.dk-body path[data-level="2"]{fill:var(--foe)}
.dk-body path[data-level=lost]{fill:#07090a80;stroke:var(--ink3);stroke-dasharray:2 3}
.dk-body path[data-level=none]{display:none}
.dk-body path[data-hit="1"]{animation:dkHit .3s}.dk-body path[data-hit="2"]{animation:dkHit2 .3s}
.dk-body path.aim{stroke:var(--ink);stroke-width:2.2px}
@keyframes dkHit{0%{fill:#fff}}@keyframes dkHit2{0%{fill:#fff}}
.dk-own{left:var(--x);bottom:var(--y);display:flex;align-items:flex-end;gap:calc(22px*var(--u))}
.dk-own .dk-body{transform:scaleX(-1)}
.dk-facts{display:grid;gap:5px;font-size:calc(17px*max(1,var(--u)));white-space:nowrap;padding-bottom:2px}
.dk-num{display:flex;align-items:baseline;gap:7px;line-height:.9}
.dk-num b{font-weight:600;font-size:calc(44px*max(1,var(--u)))}
.dk-list{display:contents}
.dk-row{display:flex;align-items:center;gap:8px;transition:color .16s}
.dk-row .key{margin:0}
.dk-row.off{color:var(--ink2)}.dk-row.off .ticks{opacity:.6}
.dk-row.gone{color:var(--ink3)}.dk-row.gone span:nth-of-type(1){text-decoration:line-through}
.dk-row.lit{color:var(--you)}
.dk-facts em{font-style:normal;color:var(--ink2);font-size:.86em}
.dk-row.lit em{color:inherit}
.dk-rival{right:max(26px,env(safe-area-inset-right));top:calc(max(14px,env(safe-area-inset-top)) + 92px);display:grid;justify-items:end;gap:8px;text-align:right}
.dk-rival .dk-facts{justify-items:end;gap:2px;font-size:calc(15px*max(1,var(--u)))}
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
.dk-keys .key{display:inline-grid}
.dk-touch .key{display:none}
.dk-touch :is(.dk-guns,.dk-own .dk-facts){display:none}
.dk-touch .dk-ask{bottom:calc(var(--y) + 236px);font-size:19px}
@media(max-width:860px){
 .dk-hint{flex-direction:column;gap:6px}
 .dk-top{grid-template-columns:minmax(0,1fr) 92px minmax(0,1fr);width:calc(100vw - 2*var(--x));left:var(--x);transform:none}
 .dk-clock .t54{font-size:36px}
 .dk-side .t20{font-size:17px}
}
@media(max-width:700px){
 #arenaDash{--x:max(14px,env(safe-area-inset-left))}
 /* The menu buttons stand between the bars and the rival. */
 .dk-rival{right:max(14px,env(safe-area-inset-right));top:calc(max(14px,env(safe-area-inset-top)) + 100px)}
 #arenaHud #arenaDash .dk-guns{right:max(14px,env(safe-area-inset-right));bottom:calc(var(--y) + 200px)}
 .dk-ask{bottom:calc(var(--y) + 370px)}
}
.dk-touch .dk-own{top:calc(max(14px,env(safe-area-inset-top)) + 84px);bottom:auto}
.dk-touch .dk-rival{right:max(14px,env(safe-area-inset-right));top:calc(max(14px,env(safe-area-inset-top)) + 84px)}
.dk-touch .dk-rival .dk-facts>:not(.dk-open){display:none}
.dk-touch .dk-body svg{height:calc(var(--h)*.62px)}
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

// A mech seen from the front. A zone fills with red as it breaks and is only an outline once it is gone.
function body(f){
  const art=figure(f.mech),node=el('div.dk-body',{},art),[,,,tall]=art.getAttribute('viewBox').split(' ').map(Number)
  node.style.setProperty('--h',tall*METRE)
  const parts=[...art.querySelectorAll('path')].map(path=>({path,zone:path.dataset.zone,level:null}))
  return {node,
    hit(zone){for(const {path,zone:z} of parts)if(z===zone)path.dataset.hit=path.dataset.hit==='1'?'2':'1'},
    update(aim){
      for(const p of parts){
        const z=f.zones[p.zone],left=z&&z.hp/z.max
        const now=!z||f.stowed?.has(p.zone)?'none':z.lost?'lost':left>.66?'0':left>.33?'1':'2'
        if(now!==p.level)p.path.dataset.level=p.level=now
        flag(p.path,'aim',aim===p.zone)
      }
    }}
}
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

export function cockpit({follow}){
  look();document.head.append(el('style',{},css))
  let match=null,me=null,you=null,foe=null,own=null,rival=null,guns=[],support=null,theirs=null,keys=false,talk=[],size=0,now=null,until=0,clock=0
  const sides=[0,1].map(i=>{
    const name=el('strong.t20.caps'),was=el('i.was'),core=el('i.now'),state=el('div.dk-state.caps')
    const node=el('button.dk-side',{type:'button',onclick:()=>follow(i)},name,el('div.dk-core',{},was,core),state)
    return {node,name,was,core,state}
  })
  const time=el('div.t54'),round_=el('div.t13.caps'),left=el('div.t13.dim')
  const top=el('div.dk-top',{},sides[0].node,el('div.dk-clock',{},round_,time,left),sides[1].node)
  const mine=el('div.dk-own.dk-me'),other=el('div.dk-rival.dk-foe'),arms=el('div.dk-guns')
  const out=el('p.foe'),word=el('span'),steps=el('div.dk-steps',{},...Object.keys(STEPS).map(()=>el('i'))),ask=el('div.dk-ask',{hidden:true},out,word,steps)
  const line=el('div.dk-lines.gone',{role:'status'}),hint=el('div.dk-hint',{hidden:true},el('span',{},key('Q'),key('E'),'Turn the view'),el('span',{},key('V'),'High or low camera'))
  const node=el('div.ui',{id:'arenaDash'},top,mine,other,arms,ask,hint,line)

  // The mech whose instruments these are: the player's, or the one that the camera follows.
  function seat(f){
    you=f;keys=!!f&&f===me;arms.what=null
    show(mine,f);show(arms,f)
    if(!f)return
    own=body(f);support=carried(f,keys)
    const number=el('b'),heat=el('em'),stance=el('div.dk-row',{},...keys&&f.mech.brace?.start==='hold'?[key('C')]:[],el('span',{},f.mech.brace?.name??''),el('em'))
    Object.assign(own,{number,heat,stance,glow:el('div.dk-row.lit',{},'You glow through the smoke')})
    mine.replaceChildren(own.node,el('div.dk-facts',{},own.glow,support.node,...f.mech.brace?[stance]:[],el('div.dk-num',{},number,el('span.t13.caps.dim',{},'Core')),heat))
    guns=[]
  }
  function against(f){
    foe=f;show(other,f)
    if(!f)return
    rival=body(f);theirs=carried(f,false);rival.open=el('div.dk-open.foe.caps')
    other.replaceChildren(rival.node,el('div.dk-facts',{},rival.open,theirs.node))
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
      put(g.state,t.state==='load'?secs(t.wait):t.state==='hot'&&you.venting?'Vents open':WORDS[t.state])
      put(g.cost,gone||!w.spec.heat?'':w.spec.heat+' heat')
      put(g.shots,gone||t.shots===null||t.shots===undefined?'':rounds(t.shots))
      put(g.warn,!gone&&t.throws?'Kicks you over':'')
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
    show(ask,offer||swap&&keys||bare);show(steps,swap);show(out,bare);show(word,offer||swap)
    if(bare){
      const {own,rack,left}=bare
      put(out,'No weapon left. '+(own?`Your gun lands in ${ceil(landing(own))} s`:rack&&!offer?`Take the ${lower(rack.gun.name)}: ${ceil(left)} s`:`Out in ${ceil(left)} s`))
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
  // One line at a time: the rival on the radio, or your crew on what broke.
  function speak(dt){
    clock+=dt
    if(now&&clock>until){flag(line,'gone',true);if(clock>until+GAP)now=null}
    if(now||!talk.length)return
    now=talk.shift();until=clock+SAY
    line.dataset.of=now.of;line.replaceChildren(el('b',{},now.who),now.text);flag(line,'gone',false)
  }
  // The rival has changed its mind, so what it said before is not true any more.
  function say(of,who,text){
    talk=[...talk.filter(t=>t.of!==of),{of,who,text}].slice(-2)
    if(of==='foe'&&now?.of==='foe')now=null
  }

  return {node,
    reset(next){
      match=next;me=match.battle.fighters[match.player]??null;arms.what=null;talk=[];now=null;until=clock=0;flag(line,'gone',true)
      const duel=match.mode==='duel'
      for(const [i,s] of sides.entries()){
        const f=match.battle.fighters[duel&&me?i?1-me.id:me.id:i]
        s.node.style.visibility=duel?'':'hidden'
        if(!duel)continue
        s.f=f;s.node.onclick=()=>follow(f.id);put(s.name,f.name)
        s.node.classList.remove('dk-me','dk-foe');s.node.classList.add(i?'dk-foe':'dk-me')
      }
      seat(null);against(null)
    },
    event(e){
      if(e.type==='hit'){(e.who===you?.id?own:e.who===foe?.id?rival:null)?.hit(e.zone)}
      if(e.type==='plan'&&e.say&&e.who!==me?.id)say('foe',match.battle.fighters[e.who].name,e.say)
      if(!me||e.type!=='zone'||match.battle.fighters[e.who].mech.zones[e.zone]?.vital)return
      const what=zoneName(e.zone)
      if(e.who===me.id)say('you',what+' gone','')
      else if(e.by===me.id)say('you','You broke it',match.battle.fighters[e.who].name+': '+what.toLowerCase())
    },
    // `watch` is the fighter that the camera follows. `hands` are the player's.
    update(dt,{hands,watch}){
      const {fighters}=match.battle,playing=!!me?.alive,seen=playing?me:fighters[watch]??(match.mode==='duel'?fighters[me?.id??0]:null)
      const u=clamp(min(innerWidth/1280,innerHeight/720),.78,1.6)
      if(u!==size)node.style.setProperty('--u',size=u)
      if(seen!==you)seat(seen)
      const duel=match.mode==='duel',lock=duel?you&&fighters[1-you.id]:playing?fighters[hands.target]??foe:null
      if((lock??null)!==foe)against(lock??null)
      flag(node,'dk-rest',match.phase==='break');flag(node,'dk-play',playing);flag(node,'dk-touch',playing&&hands.mode==='touch')
      hold();speak(dt)
      if(duel)for(const {f,core,was,state,node:n} of sides){
        level(core,f.health);level(was,f.health);flag(core,'dk-low',f.alive&&f.health<.25)
        const [text,bad]=match.phase==='break'?['']:stateOf(f);put(state,text);flag(state,'foe',bad&&f.team===you?.team);flag(state,'you',!!bad&&f.team!==you?.team);flag(n,'dead',!f.alive)
      }
      if(you){
        own.update(null);support.update()
        put(own.number,String(ceil(you.health*100)));put(own.heat,'Heat '+round(you.heat))
        const {braceState:b}=you
        if(b){
          put(own.stance.lastChild,b.phase==='set'?'set':b.phase==='in'?secs(b.clock):b.phase==='out'?'getting up':'')
          flag(own.stance,'lit',b.phase==='set');flag(own.stance,'gone',!you.drive.stand.most)
        }
        show(own.glow,match.battle.clouds?.length&&match.battle.glows?.(you)&&match.battle.clouds.some(c=>c.at.distanceTo(you.drive.pos)<c.radius))
        racks(triggers(you))
      }
      if(foe){
        const {part}=playing&&hands.sight||{}
        rival.update(part?.who===foe.id?part.zone:null);theirs.update();put(rival.open,duel?'':stateOf(foe)[0])
      }
      prompt()
      show(hint,playing&&hands.mode!=='touch'&&match.round===1&&match.fought<HINT&&ask.hidden)
    }
  }
}
