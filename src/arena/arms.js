// What the five buttons do: every gun and every piece of gear as a drawing of its real model, with its key. The
// drawing says how the gun is doing. It fills from the breech to the muzzle while it loads, jumps back with each
// shot, burns while it fires, and breaks in two when it is shot off.
import {look, el, key, ticks} from '../ui/look.js'
import {controls, HOT} from './readout.js'
import {partName} from './names.js'
import {portrait} from './portrait.js'
import {canvas} from './engrave.js'

const {max,min,round,exp,abs,ceil}=Math
const GUN=23,GEAR=34           // pixels that a metre of a gun takes up, and of the small things that a mech wears
const WIDE=150,TALL=44         // no drawing gets larger than this
const FEW=8                    // more charges than this are written as a number
const KICK=11,SOFT=13          // pixels that the hardest shot throws the drawing back, and how fast it returns
const TINT={wind:'#f0a63c',on:'#f0a63c',hot:'#ff5b3a',jam:'#ff5b3a'}
const WORDS={ready:'',wind:'Firing',hot:'Too hot',jam:'Jammed',empty:'Empty',lost:'Shot off',on:'Running'}
const cable=({phase,taut})=>phase==='out'?'Flying':phase==='home'?'Reeling in':taut>.2?'Hauling':'Hooked'

const css=`
.dk-guns{right:max(26px,env(safe-area-inset-right));bottom:var(--y);display:grid;gap:calc(9px*var(--u));justify-items:end;text-align:right;white-space:nowrap}
/* The sound button stands below whenever style.js shows it: while nobody plays, and in a pause. */
#arenaHud:not(.ar-playing:not(.ar-halted)) .dk-guns{bottom:calc(var(--y) + 34px)}
.dk-gun{display:grid;grid-template-columns:1fr auto auto;column-gap:12px;align-items:center;width:max-content;min-height:calc(34px*var(--u))}
.dk-gun .key{grid-area:1/3/3/4;margin:0;width:2.7em;height:2.1em;transition:background .08s,color .08s}
.dk-gun.down .key{background:var(--ink);color:#0b0e10;border-color:var(--ink);text-shadow:none}
.dk-gun>canvas{grid-area:1/2/3/3;position:static;display:block;will-change:transform}
.dk-gun .t20{font-size:calc(19px*max(1,var(--u)));line-height:1.1;align-self:end}
.dk-gun small{font-size:calc(15px*max(1,var(--u)));line-height:1.2;color:var(--ink2);display:flex;gap:9px;justify-content:flex-end;align-items:center;align-self:start;min-height:1.2em}
.dk-gun small>:empty{display:none}
.dk-gun.solo .t20{grid-row:1/3;align-self:center}.dk-gun.solo small{display:none}
.dk-gun small b{font-weight:500}.dk-gun small .warn{color:var(--you)}
.dk-gun:is([data-state=wind],[data-state=on]) small b{color:var(--you)}
.dk-gun:is([data-state=hot],[data-state=jam],[data-state=empty],[data-state=lost]) small b{color:var(--foe)}
.dk-gun:is([data-state=empty],[data-state=lost]) .t20{color:var(--ink3)}
.dk-gun:is([data-state=empty],[data-state=lost]) .key{color:var(--ink3)}
.dk-gun[data-state=ready].fresh>canvas{animation:dkFresh .32s ease-out}
@keyframes dkFresh{0%{filter:brightness(1.9)}}
.dk-worn{display:contents}
.dk-row.dk-bomb{color:var(--foe)}`

const put=(node,text)=>{if(node.seen!==text)node.textContent=node.seen=text}
const flag=(node,name,on)=>{on=!!on;if(node.classList.contains(name)!==on)node.classList.toggle(name,on)}
const plainly=name=>name.toLowerCase(),secs=n=>max(.1,n).toFixed(1)+' s',rounds=n=>n+(n===1?' shot':' shots')

// How large the drawing of one thing is, in device pixels a metre.
function picture(mech,id,gun,size){
  const at=(gun?GUN:GEAR)*size,p=portrait(mech,id,at)
  if(!p)return null
  const k=min(1,WIDE*size/p.w,TALL*size/p.h)
  return k<1?portrait(mech,id,round(at*k*10)/10):p
}

export function arms(){
  look();document.head.append(el('style',{},css))
  const node=el('div.dk-guns'),worn=el('div.dk-worn')
  let f=null,keys=false,size=1,ratio=1,rows=[],what='',plain=[],bitten='',bombs=[]

  // One row. `t` is a line of controls() in readout.js.
  function row(t){
    const gun=!!t.kit,id=gun?t.main.id:t.id,sheet=picture(f.mech,id,gun,size*ratio),pic=canvas(sheet?.w??1,sheet?.h??1),c=pic.getContext('2d')
    pic.style.cssText=`width:${pic.width/ratio}px;height:${pic.height/ratio}px`;pic.setAttribute('aria-hidden','true')
    const state=el('b'),count=el('span'),cost=el('span'),warn=el('span.warn'),more=el('span'),name=el('span.t20.caps')
    const own=el('div.dk-gun',{},name,pic,...keys?[key(t.key)]:[],el('small',{},warn,more,cost,count,state))
    return {id,sheet,pic,c,own,name,state,count,cost,warn,more,seen:'',kick:0,moved:0}
  }
  function draw(r,t){
    const {c,sheet}=r
    if(!sheet)return
    const {w,h}=sheet,share=t.state==='empty'?0:t.state==='hot'||t.state==='wind'&&t.main?.phase!=='windup'?t.supply??1:t.ready*(t.supply??1),glow=round((t.glow??0)*24)/24,seen=t.state+round(share*w)+'/'+glow
    if(r.seen===seen)return
    r.seen=seen;c.globalCompositeOperation='source-over';c.globalAlpha=1;c.clearRect(0,0,w,h)
    if(t.state==='lost'){
      // Two halves that hang.
      for(const [x0,x1,tip,sink] of [[0,.46,-.1,.1],[.46,1,.07,.02]]){
        c.save();c.translate(w*(x0+x1)/2,h*(.5+sink));c.rotate(tip);c.translate(-w*(x0+x1)/2,-h*.5);c.beginPath();c.rect(w*x0,0,w*(x1-x0)-w*.02,h);c.clip();c.drawImage(sheet.ghost,0,0);c.restore()
      }
      return
    }
    c.drawImage(sheet.ghost,0,0)
    if(share>0){
      const cut=round(w*(1-share));c.drawImage(sheet.full,cut,0,w-cut,h,cut,0,w-cut,h)
      if(cut>1){c.globalCompositeOperation='source-atop';c.fillStyle='#fff';c.fillRect(cut,0,max(1,ratio),h)}
    }
    const tint=TINT[t.state]
    if(tint){c.globalCompositeOperation='source-atop';c.globalAlpha=t.state==='hot'?.5:.62;c.fillStyle=tint;c.fillRect(0,0,w,h)}
    // A barrel glows from the muzzle on.
    if(glow>.1){const red=c.createLinearGradient(0,0,w*.75,0);red.addColorStop(0,TINT.hot);red.addColorStop(1,TINT.hot+'00');c.globalCompositeOperation='source-atop';c.globalAlpha=glow;c.fillStyle=red;c.fillRect(0,0,w,h)}
  }
  function build(list){
    rows=list.map(row);node.replaceChildren(...rows.map(r=>r.own))
  }
  function fill(r,t){
    const {own}=r,gone=t.state==='lost'||t.state==='empty',{state}=own.dataset
    if(state!==t.state){flag(own,'fresh',t.state==='ready'&&state&&state!=='ready');own.dataset.state=t.state}
    flag(own,'down',keys&&f.input[t.slot]);put(r.name,t.name);draw(r,t)
    if(t.kit){
      const {main:w}=t
      put(r.state,t.state==='jam'?'Jammed '+secs(t.wait):t.state==='load'?secs(t.wait):t.state==='wind'&&w.phase==='windup'?'Charging':t.line?cable(t.line):t.state==='hot'&&f.venting?'Vents open':WORDS[t.state])
      put(r.cost,gone||!w.spec.heat||t.state!=='ready'?'':round(w.spec.heat*(w.spec.row?w.spec.row/w.spec.burst:1))+' heat')
      put(r.count,gone||t.shots===null?'':rounds(t.shots))
      put(r.warn,gone||t.state==='jam'?'':t.kit.some(w=>w.jam)?'One jammed':t.torn?'Cable cut':t.line&&t.ready<.5?'Cable is tearing':t.throws?'Kicks you over':t.glow>.6?'Barrel glows':t.supply<.3?'Low pressure':'')
      put(r.more,gone||!t.big?'':f.braceState.name+' for '+plainly(t.big.spec.name));flag(own,'solo',!own.lastChild.textContent)
      return
    }
    put(r.state,t.note||(t.state==='load'?secs(t.wait):t.state==='hot'&&f.venting?'Vents open':WORDS[t.state]))
    const pays=t.cost&&t.state==='ready'
    put(r.cost,pays?t.cost+' heat':'');put(r.warn,pays&&f.heat+t.cost>=HOT?'Overheats you':'')
    // What can be used once needs no counting.
    const left=t.left===null||t.full===1||t.state==='lost'?null:t.left
    if(r.left!==left){r.left=left;r.count.replaceChildren(...left===null?[]:t.full>FEW?[String(left)]:[ticks(t.full,left)])}
    flag(own,'solo',left===null&&!own.lastChild.textContent)
  }
  // Bombs of somebody else that hold on to this mech, by the part that they sit on.
  function stuck(battle){
    const on=battle.fields.filter(p=>p.on?.who===f.id&&!p.spent).map(p=>'Charge on '+partName(f.mech,p.on.zone).toLowerCase()),said=on.join()
    if(said===bitten)return
    bitten=said;for(const n of bombs)n.remove()
    worn.append(...bombs=[...new Set(on)].map(words=>{const n=on.filter(w=>w===words).length;return el('div.dk-row.dk-bomb',{},el('span',{},words+(n>1?' ×'+n:'')))}))
  }
  // What works without a button, such as reactive armor: a name and what is left of it, beside the figure.
  function passive(){
    const all=f.support.filter(s=>!s.trigger)
    if(all.length!==plain.length||all.some((s,i)=>s!==plain[i].s)){
      plain=all.map(s=>({s,left:null,count:el('span')}));bitten='';bombs=[];worn.replaceChildren(...plain.map(p=>p.own=el('div.dk-row',{},el('span',{},p.s.name),p.count)))
    }
    for(const p of plain)if(p.left!==p.s.left){p.left=p.s.left;p.count.replaceChildren(ticks(p.s.full,p.left));flag(p.own,'gone',!p.left)}
  }
  return {node,worn,
    // Every drawing that the fight may need is made now, behind the loading screen.
    prepare(mech,u){
      const at=u*min(2,devicePixelRatio||1)
      for(const w of Object.values(mech.weapons))if(w.kind!=='gear')picture(mech,w.id,true,at)
      for(const i of mech.items)if(i.item.gear&&i.trigger)picture(mech,i.id,false,at)
    },
    // The mech whose buttons these are, and whether the one who looks has them under the fingers.
    seat(next,hold,u){f=next;keys=hold;size=u;ratio=min(2,devicePixelRatio||1);what=bitten='';plain=[];bombs=[];worn.replaceChildren()},
    event(e){
      if(!f||e.who!==f.id||e.type!=='fire')return
      const {spec}=f.weapons[e.weapon],r=rows.find(r=>r.slot===spec.slot)
      if(r)r.kick=min(1.4,max(r.kick,.25+(spec.impulse??0)/f.kick.standing))
    },
    update(match,dt){
      const list=controls(f,match.battle),now=list.map(t=>t.slot+(t.kit?t.main.id:t.id)).join()
      if(now!==what){what=now;build(list);list.forEach((t,i)=>rows[i].slot=t.slot)}
      list.forEach((t,i)=>fill(rows[i],t));passive();stuck(match.battle)
      for(const r of rows){
        if(!r.kick&&!r.moved)continue
        const x=r.kick>.02?round(r.kick*KICK*size*2)/2:0
        if(x!==r.moved)r.pic.style.transform=(r.moved=x)?`translateX(${x}px)`:''
        r.kick=x?r.kick*exp(-dt*SOFT):0
      }
    }
  }
}
