// The screen of the break between two rounds: the three jobs, the chief's line, and what the rival's
// crew is doing. It stays at the left and the lower edge, because the picture behind it shows the work.
import {look, el, key, ticks} from '../ui/look.js'
import {BREAK, gone, gunsOf, returns} from './crew.js'
import {chief} from './chief.js'
import {partName, plain} from './names.js'
import {SYSTEMS} from '../combat/support.js'

const css=`
#crew{--top:max(28px,env(safe-area-inset-top));--foot:max(28px,env(safe-area-inset-bottom));--left:max(var(--edge),env(safe-area-inset-left));--right:max(var(--edge),env(safe-area-inset-right));
  position:fixed;inset:0;z-index:5;pointer-events:none;display:flex;justify-content:space-between;align-items:flex-end}
#crew[hidden]{display:none}
#crew button{pointer-events:auto}
#crew :is(.mine,.theirs){background:var(--shade)}
#crew .mine{box-sizing:border-box;width:calc(356px + var(--left));align-self:stretch;display:flex;flex-direction:column;max-height:100dvh;padding:var(--top) 24px var(--foot) var(--left)}
#crew .theirs{box-sizing:border-box;width:calc(284px + var(--right));padding:18px var(--right) var(--foot) 24px}
#crew .count .t96{margin-bottom:10px}
#crew .says{margin:22px 0 auto;text-wrap:pretty}
#crew .says p+p{margin-top:2px}
#crew .head{display:flex;justify-content:space-between;align-items:baseline;margin-top:22px;padding-bottom:8px;border-bottom:1px solid var(--ink3)}
#crew .jobs{flex:0 1 auto;min-height:0;overflow-y:auto;scrollbar-width:none;pointer-events:auto}
#crew .job{width:100%;padding:10px 0;border-bottom:1px solid var(--ink3)}
#crew .job>div{display:flex;align-items:baseline;gap:0 10px}
#crew .job .key{margin-right:0}
#crew .job .pick{margin-left:auto}
#crew .job .more{display:none;padding:4px 0 2px 34px}
#crew .job[aria-checked=true]{color:var(--you)}
#crew .job[aria-checked=true] .more{display:block}
#crew .job .more>*{color:var(--ink)}
#crew .job.none{color:var(--ink2);cursor:default}
#crew .none .more{display:block}
#crew .none .more>*{color:var(--ink2)}
#crew .turn{display:inline-flex;align-items:center;gap:2px;color:var(--ink)}
#crew .turn i{padding:2px 8px;font-style:normal;cursor:pointer}
#crew .bar{position:relative;display:block;height:4px;margin:8px 0 4px;background:var(--ink3)}
#crew .bar b{position:absolute;inset:0 auto 0 0;background:var(--ink)}
#crew .bar b.gain{background:var(--you)}
#crew .foe-bar b{background:var(--foe)}
#crew .box .dim{white-space:nowrap}
#crew .box{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding-top:2px}
#crew .ticks i.gain{background:var(--you)}
#crew .act{flex:none;padding-top:14px;min-height:64px}
#crew .act button{color:var(--you)}
#crew .act button:disabled{color:var(--ink2);cursor:default}
#crew .you-bar b{background:var(--you)}
#crew .task{padding-top:12px}
#crew .across{margin-top:10px}
#crew.watching .mine{width:calc(304px + var(--left));align-self:flex-end;padding-top:18px}
#crew.watching :is(.count,.says,.jobs,.act,.head),#crew:not(.watching) .own{display:none}
/* Hidden, but still laid out: the display measures itself during the break too. Who only watches keeps the clock. */
.crew-break #arenaHud>:is(#arenaDash,.ar-table,.ar-feed,.ar-tags,.ar-stage),body:has(>#arenaHud:is(.ar-clean,.ar-resting))>#crew{visibility:hidden!important}
.crew-break:has(>#crew.watching) .dk-top{visibility:visible}
.crew-break #arenaPad{display:none!important}
@media(max-width:760px) and (orientation:portrait){
  #crew{--edge:16px;--foot:max(14px,env(safe-area-inset-bottom));flex-direction:column-reverse;justify-content:flex-start;align-items:stretch}
  #crew .mine{width:auto;align-self:auto;padding:10px var(--right) var(--foot) var(--left)}
  #crew .theirs{width:auto;padding:12px var(--right) 0 var(--left)}
  #crew .theirs{display:grid;grid-template-columns:1fr auto;align-items:end;gap:0 20px}
  #crew .across{margin-bottom:2px}
  #crew .count{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:0 12px}
  #crew .count .t96{grid-area:1/1/3/2;margin:0;font-size:54px}
  #crew .count :is(.t20,.dim){align-self:start}
  #crew .count .t20{align-self:end;font-size:16px}
  #crew .says{margin:8px 0 0}
  #crew .says p:first-child{display:none}
  #crew .says .t20{font-size:16px}
  #crew .head{margin-top:10px;padding-bottom:6px}
  #crew.watching .mine{width:auto;align-self:auto}
}
@media(max-height:719px) and (orientation:landscape){
  #crew{--top:14px;--foot:14px}
  #crew .count{display:grid;grid-template-columns:auto 1fr;gap:0 12px}
  #crew .count .t96{grid-area:1/1/3/2;margin:0;font-size:54px}
  #crew .count :is(.t20,.dim){align-self:start}
  #crew .count .t20{align-self:end}
  #crew .says{margin-top:14px}
}
/* A phone held sideways, or a small one held upright. */
@media(max-height:560px) and (orientation:landscape),(max-height:640px) and (orientation:portrait){
  #crew{--top:max(10px,env(safe-area-inset-top));--foot:max(10px,env(safe-area-inset-bottom))}
  #crew .says{margin-top:6px}
  #crew .says p:first-child{display:none}
  #crew .says .t20{font-size:16px}
  #crew .head{margin-top:6px;padding-bottom:4px}
  #crew .job{padding:5px 0}
  #crew .job .more{padding-top:0}
  #crew .none .more{display:none}
  #crew .bar{margin:5px 0 3px}
  #crew .act{padding-top:6px;min-height:0}
}
@media(max-height:560px) and (orientation:landscape){
  #crew{--edge:20px}
  #crew .mine{width:calc(330px + var(--left));padding-right:18px}
  #crew .theirs{width:calc(230px + var(--right));padding:10px var(--right) var(--foot) 18px}
}
@media(max-height:400px) and (orientation:landscape){
  #crew .count .dim:last-child,#crew .head{display:none}
  #crew .count{align-items:center}
  #crew .count .t20{grid-row:1/3;align-self:center}
  #crew .says{margin-bottom:8px}
  #crew .job:first-child{border-top:1px solid var(--ink3)}
}
@media(pointer:coarse){#crew .key{display:none}#crew .job .more{padding-left:0}#crew .turn i{padding:8px 14px}}`

const percent=z=>Math.round(z.hp/z.max*100)
const list=words=>words.length<2?words.join(''):words.slice(0,-1).join(', ')+' and '+words.at(-1)
const system=id=>SYSTEMS[id].name.toLowerCase()
const is=name=>/s$| and /.test(name)?'are':'is'
const say=(node,text)=>{if(node.said!==text)node.textContent=node.said=text}
const bar=(now,gain=0)=>el('span.bar',{},el('b.gain',{style:`width:${Math.round((now+gain)*100)}%`}),el('b',{style:`width:${Math.round(now*100)}%`}))

// A job in words: as an order, while it goes on, and when it is done.
const part=(f,j)=>partName(f.mech,j.zone).toLowerCase()
// What a crew can load: every system that still has its box, and a gun from the crane.
const stores=(f,{load})=>{
  const boxes=f.support.filter(s=>!s.lost).map(s=>system(s.id)),guns=load?[plain(f.mech.weapons[load].name)]:[]
  return list([...boxes.length>1&&boxes.length===f.support.length?['support systems']:boxes,...guns])
}
const WORDS={
  patch:{order:(f,j)=>'Patch the '+part(f,j),doing:(f,j)=>'patching the '+part(f,j),done:(f,j)=>`The ${part(f,j)} ${is(part(f,j))} back in shape.`},
  rearm:{order:(f,j)=>j.load?'Load the systems and the gun':'Load the support systems',doing:(f,j)=>'loading the '+stores(f,j),done:(f,j)=>`The ${stores(f,j)} ${is(stores(f,j))} full again.`},
  refit:{order:(f,j)=>'Fit the '+system(j.take),doing:(f,j)=>'fitting the '+system(j.take),done:(f,j)=>`The ${system(j.take)} ${is(system(j.take))} on.`}
}
const word=(f,job,form)=>WORDS[job.kind][form](f,job)

// What is left of something with counted charges, and what a load adds.
const supply=(name,full,left)=>{
  const row=ticks(full,left)
  for(const i of row.querySelectorAll('.off'))i.className='gain'
  return el('p.box',{},name,row)
}
// The three rows. `why` says why there is nothing to do, and `show` what a job changes.
const KINDS=[
  {kind:'patch',name:'Patch',label:(j,f)=>partName(f.mech,j.zone),
    why:f=>`Nothing that a crew can weld is below ${BREAK.broken*100}%.${f.health<BREAK.broken?' The core cannot be patched.':''}`,
    show(f,{zone}){
      const z=f.zones[zone],off=gone(f,zone),name=partName(f.mech,zone).toLowerCase(),guns=new Set(gunsOf(f,zone).map(id=>plain(f.mech.weapons[id].name)))
      const gains=returns(f,zone)?[...[...guns].filter(g=>!name.includes(g)).map(g=>'the '+g),...f.mech.zones[zone].lost.speed?['your speed']:[]]:[]
      const now=off?0:z.hp/z.max
      return [bar(now,1-now),el('p',{},off?`Comes back as new${gains.length?', with '+list(gains):''}.`:`Goes from ${percent(z)}% to full armour${gains.length?`, with ${list(gains)} back in its hand`:''}.`)]
    }},
  {kind:'rearm',name:'Re-arm',label:({load},f)=>load?'Systems and '+plain(f.mech.weapons[load].name):'Support systems',
    why:f=>f.support.length?'What is left of your support systems is full.':'This mech carries no support systems.',
    show:(f,{load})=>[...f.support.map(s=>s.lost?el('p.box',{},s.name,el('span.dim',{},'shot off')):supply(s.name,s.full,s.left)),
      ...load?[supply(f.mech.weapons[load].name,f.mech.hand.guns[load].shots,f.hand.gun.shots)]:[]]},
  {kind:'refit',name:'Refit',label:j=>SYSTEMS[j.take].name,
    why:()=>'No other system fits this mech.',
    show:(f,{drop,take})=>[el('p',{},`Replaces the ${system(drop)}. ${SYSTEMS[take].text}`)]}
]

export function breakroom({root,eye}){
  let match=null,me=null,foe=null,open=false,live=false,across=false,turned=false,rows=[],at=0,drawn='',said=[]
  const title=el('p.t20.caps.dim'),count=el('p.t96.caps'),score=el('p.dim'),words=el('p.t20'),core=el('span.dim'),jobs=el('div.jobs',{role:'radiogroup',ariaLabel:'Jobs for your crew'})
  const task=el('p.task.t20'),done=el('b'),progress=el('span.bar.you-bar',{},done)
  const go=el('button.t20.caps',{type:'button',onclick:()=>act()}),note=el('p.dim')
  const own=corner('you'),theirs=corner('foe'),side=el('button.across',{type:'button',onclick:()=>turn()},key('Tab'),el('span',{},'Look across'))
  const node=el('section.ui',{id:'crew',hidden:true,ariaLabel:'Break'},
    el('div.mine',{},own.node,el('div.count',{},title,count,score),el('div.says',{},el('p.dim',{},'Your crew chief'),words),
      el('div.head',{},el('h2.t20.caps',{},'One job for your crew'),core),jobs,el('div.act',{'aria-live':'polite'},go,note)),
    el('div.theirs',{},theirs.node,side))
  look();document.head.append(el('style',{},css));document.body.append(node)

  // One mech and what its crew is doing.
  function corner(tone){
    const name=el('h2.t20.caps.'+tone),health=el('span.dim'),text=el('p'),fill=el('b'),lane=el('span.bar.'+tone+'-bar',{},fill)
    return {node:el(tone==='you'?'div.own':'div',{},el('div.box',{},name,health),text,lane),set(f,c){
      const whose=tone==='foe'&&match.player>=0?'Their':'The'
      say(name,f.name+(match.player<0&&foe.name===match.battle.fighters[0].name?' '+'AB'[f.id]:''));say(health,`Core ${Math.round(f.health*100)}%`)
      say(text,c.phase==='done'?c.job?word(f,c.job,'done'):`${whose} crew leaves it as it is.`
        :c.phase==='works'?`${whose} crew is ${word(f,c.job,'doing')}.`
        :c.phase==='picks'?`${whose} crew is choosing.`:`${whose} crew chooses second.`)
      fill.style.width=(c.job?match.crew.progress(c):0)*100+'%'
    }}
  }
  const mine=()=>match.crew.corners[me.id]
  const job=()=>rows[at]?.jobs[rows[at].option]
  function pick(i){
    if(mine().job||!rows[i]?.jobs.length)return
    at=i;button(mine())
  }
  // To the next part or system in the chosen row.
  function flip(step){
    const row=rows[at]
    if(!row||mine().job||row.jobs.length<2)return
    row.option=(row.option+step+row.jobs.length)%row.jobs.length;button(mine())
  }
  const move=step=>{const can=rows.filter(r=>r.jobs.length);if(can.length)pick(rows.indexOf(can[(can.indexOf(rows[at])+step+can.length)%can.length]))}
  function act(){
    const c=mine()
    if(c.phase==='picks'&&job())match.choose(me.id,job().id)
    else if(c.phase==='works'||c.phase==='done')match.crew.hurry(me.id)
  }
  // Those who only watch look from one corner to the other.
  function turn(to=!across){
    across=to;turned=true;eye.follow(across?foe.id:me?null:0)
    side.setAttribute('aria-pressed',across);say(side.lastChild,across?'Look back':'Look across')
  }

  function draw(){
    const {chief:best,phase}=mine()
    if(phase==='works'||phase==='done'){jobs.replaceChildren(task,progress);return}
    jobs.replaceChildren(...rows.map(({kind,name,label,why,show,jobs,option},i)=>{
      const now=jobs[option],on=i===at&&!!now
      const turn=on&&jobs.length>1?el('span.turn',{},el('i',{ariaHidden:'true',onclick:()=>flip(-1)},'‹'),label(now,me),el('i',{ariaHidden:'true',onclick:()=>flip(1)},'›')):now?el('span.dim',{},label(now,me)):''
      return el('button.job'+(now?'':'.none'),{type:'button',role:'radio',ariaChecked:String(on),disabled:!now,onclick:()=>pick(i)},
        el('div',{},key(String(i+1)),el('span.t20.caps',{},name),turn,...best?.kind===kind?[el('span.pick.t13.dim',{},"Chief's pick")]:[]),
        el('div.more',{},...now?show(me,now):[el('p.t13',{},why(me))]))
    }))
  }
  // The one button: order the job, then say that the round may start.
  function button({phase,ready}){
    const now=job(),text=phase==='waits'?'Their crew chooses first':phase==='picks'?word(me,now,'order'):ready?'Ready':'Start as soon as you can'
    go.disabled=phase==='waits'||ready
    go.replaceChildren(...go.disabled?[]:[key('Enter')],text)
    draw()
  }
  const seconds=n=>n===1?'1 second':n+' seconds'
  const hint=c=>c.phase==='waits'?'They came out of the round better, so they go first. You can answer their job.'
    :c.phase==='picks'?`Your chief decides in ${seconds(Math.max(0,Math.ceil(match.crew.deadline(c)-match.crew.time)))}.`
    :c.ready?match.crew.settled?'':'The round starts when both crews are done.':''
  function start(){
    open=true;turned=false;drawn='';document.body.classList.add('crew-break')
    if(!me)return
    const c=mine()
    rows=KINDS.map(k=>({...k,jobs:c.jobs.filter(j=>j.kind===k.kind),option:0}))
    const best=c.chief??c.jobs[0]
    at=rows.findIndex(r=>r.kind===best?.kind)
    if(at>=0)rows[at].option=rows[at].jobs.indexOf(best)
    const fact=chief(match.ledger,me.id,said)
    said.push(fact);say(words,fact.text)
    const lost=who=>Math.round(Object.values(match.ledger.taken(who,'weapon')).reduce((a,b)=>a+b,0))
    // Without anything better to say, the chief gives the same two numbers.
    say(score,fact.kind==='totals'?'':`Round ${match.round-1}: you dealt ${lost(foe.id)} and took ${lost(me.id)}.`)
  }
  function stop(){
    if(turned){turn(false);eye.follow(null)}
    open=false;node.hidden=true;document.body.classList.remove('crew-break')
  }
  const KEYS={Digit1:()=>pick(0),Digit2:()=>pick(1),Digit3:()=>pick(2),ArrowUp:()=>move(-1),ArrowDown:()=>move(1),ArrowLeft:()=>flip(-1),ArrowRight:()=>flip(1),Enter:act,NumpadEnter:act,Tab:()=>turn()}
  addEventListener('keydown',e=>{
    if(!open||!live||e.ctrlKey||e.metaKey||e.altKey||document.querySelector('dialog[open]'))return
    const does=me||e.code==='Tab'?KEYS[e.code]:null
    if(!does)return
    e.preventDefault();e.stopImmediatePropagation()
    if(!e.repeat)does()
  },true)

  return {
    reset(next){
      if(open)stop()
      match=next;said=[]
      const {fighters}=match.battle
      me=fighters[match.player]??null
      foe=me?fighters.find(f=>f.team!==me.team):fighters[1]
      node.classList.toggle('watching',!me)
    },
    event(e){
      if(e.type==='phase'&&e.phase==='break')start()
      else if(open&&e.type==='phase')stop()
    },
    enable(on){live=on;node.hidden=!open||!root.visible},
    update(){
      if(!open)return
      const {crew,round,rounds}=match,left=Math.ceil(match.clock)
      node.hidden=false
      theirs.set(foe,crew.corners[foe.id])
      if(!me){own.set(match.battle.fighters[0],crew.corners[0]);return}
      const c=mine(),now=[c.phase,c.ready,at,rows[at]?.option].join()
      say(title,`${round===rounds?'Last round':'Round '+round} starts in`);say(count,String(left))
      say(core,`Core ${Math.round(me.health*100)}%`)
      if(now!==drawn){drawn=now;button(c)}
      say(note,hint(c))
      if(c.phase==='works'||c.phase==='done'){
        say(task,c.phase==='works'?`Your crew is ${word(me,c.job,'doing')}.`:c.job?word(me,c.job,'done'):'Your mech goes on as it is.')
        done.style.width=(c.job?crew.progress(c):0)*100+'%'
      }
    }
  }
}
