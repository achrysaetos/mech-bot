// The controls on the glass of a phone: a stick for the left thumb, triggers and thrusters for the right.
import {look, el} from '../ui/look.js'
import {INPUTS} from '../armory/slots.js'

const {hypot,max,min,round,PI}=Math
const ICONS={
  shell:'M13 8h3c3 0 5 2 6 4-1 2-3 4-6 4h-3zM3 12h7M5 8h5M5 16h5',beam:'M2 12h12M19 12h3M18 5v4M18 15v4M13 7l2.5 2.5M13 17l2.5-2.5',
  missile:'M7 13l7-7c2-2 5-3 7-3 0 2-1 5-3 7l-7 7zM7 13l-4 1 7 7 1-4M7 17l-4 4M15.5 8.5h.01',melee:'M20 4l-1 6-8 8-5-5 8-8zM4 13l7 7M7 17l-4 4',slam:'M12 3v9M8 8l4 4 4-4M3 20c3-5 15-5 18 0',mine:'M4 18h16l-3-6H7zM12 8v4',
  boost:'M13 3 6 13h5l-1 8 8-11h-5z',jump:'M12 20V6M6 11l6-6 6 6',vent:'M4 7c3-3 5 3 8 0s5 3 8 0M4 13c3-3 5 3 8 0s5 3 8 0M4 19c3-3 5 3 8 0s5 3 8 0',
  brace:'M12 3v10M7 21l5-8 5 8M4 21h16',swap:'M4 8h13l-3-3M20 16H7l3 3',smoke:'M7 18h10a4 4 0 0 0 0-8 5 5 0 0 0-10-1 4.5 4.5 0 0 0 0 9z',
  guard:'M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6zM12 8v5M9.5 10.500h5',next:'M12 5v3M12 16v3M5 12h3M16 12h3M12 12h.01M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4'
}
const css=`
#arenaPad{--e:max(16px,env(safe-area-inset-left));--b:max(18px,env(safe-area-inset-bottom));position:fixed;inset:0;z-index:4;pointer-events:none;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
#arenaPad[hidden]{display:none}
#arenaPad>div{position:absolute;bottom:var(--b)}
#arenaPad button,.ap-stick{pointer-events:auto;touch-action:none}
.ap-stick{left:var(--e);width:136px;height:136px;border-radius:50%;background:radial-gradient(circle,transparent 66%,#07090a4d 67%);box-shadow:inset 0 0 0 1.500px var(--ink3)}
.ap-stick i{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px;border-radius:50%;background:#07090a80;box-shadow:inset 0 0 0 2px var(--ink)}
.ap-stick.on i{background:var(--ink)}
.ap-right{right:max(14px,env(safe-area-inset-right));display:grid;grid-template-columns:repeat(3,auto);gap:10px;align-items:end;justify-items:end}
#arenaPad button{position:relative;display:grid;place-items:center;width:var(--s,54px);height:var(--s,54px);border-radius:50%;background:#07090a66;color:var(--ink)}
#arenaPad button svg{width:44%;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#arenaPad button .ap-ring{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg);stroke-width:2;stroke-linecap:butt}
.ap-ring circle{stroke:var(--ink3)}.ap-ring circle+circle{stroke:var(--ink);stroke-dasharray:100;stroke-dashoffset:var(--gone,0)}
#arenaPad button.on{background:var(--ink);color:#0b0e10}
#arenaPad button[data-state=wait]{color:var(--ink2)}
#arenaPad button[data-state=busy] circle+circle,#arenaPad button.lit{stroke:var(--you);color:var(--you)}
#arenaPad button[data-state=lost]{opacity:.35}
#arenaPad button[hidden]{display:none}
.ap-right [data-of=primary]{--s:78px}
.ap-small{right:max(14px,env(safe-area-inset-right));bottom:calc(var(--b) + 176px)!important;display:flex;gap:10px;justify-content:flex-end}
#arenaPad .ap-small button{--s:44px}
/* Shots that are left in a gun from the crane. */
#arenaPad b{position:absolute;right:-2px;top:-3px;font:600 13px/16px "Barlow Condensed",Arial Narrow,sans-serif;min-width:16px;text-align:center;background:var(--ink);color:#0b0e10}
@media(max-height:520px){.ap-stick{width:120px;height:120px}.ap-small{right:calc(max(14px,env(safe-area-inset-right)) + 214px);bottom:var(--b)!important}}`
const glyph=name=>{const box=el('div');box.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]??ICONS.shell}"/></svg>`;return box.firstChild}
const ring=()=>{const box=el('div');box.innerHTML='<svg class="ap-ring" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="24" pathLength="100"/><circle cx="25" cy="25" r="24" pathLength="100"/></svg>';return box.firstChild}
const flag=(node,name,on)=>{if(node.classList.contains(name)!==on)node.classList.toggle(name,on)}

export function pad({tap}){
  look()
  const stick={id:null,x:0,y:0},held=new Map(),calls={},knob=el('i'),field=el('div.ap-stick',{},knob),right=el('div.ap-right'),small=el('div.ap-small')
  const root=el('div.ui',{id:'arenaPad',hidden:true},field,small,right)
  document.head.append(el('style',{},css));document.body.append(root)
  let nodes={},gear=[]
  const reach=e=>{
    const box=field.getBoundingClientRect(),r=box.width*.38,x=(e.clientX-box.left-box.width/2)/r,y=(e.clientY-box.top-box.height/2)/r,n=hypot(x,y),k=n<.18?0:1/max(1,n)
    stick.x=x*k;stick.y=y*k
    knob.style.transform=`translate(${round(stick.x*38)}px,${round(stick.y*38)}px)`;flag(field,'on',k>0)
  }
  const rest=()=>{Object.assign(stick,{id:null,x:0,y:0});knob.style.transform='';flag(field,'on',false)}
  field.addEventListener('pointerdown',e=>{if(stick.id!==null)return;e.preventDefault();field.setPointerCapture(e.pointerId);stick.id=e.pointerId;reach(e)})
  field.addEventListener('pointermove',e=>{if(e.pointerId===stick.id)reach(e)})
  for(const type of ['pointerup','pointercancel','lostpointercapture'])field.addEventListener(type,e=>{if(e.pointerId===stick.id)rest()})

  // `code` is the key that the button stands for, or the name of a call.
  function button(name,label,code,icon=name){
    const node=el('button',{type:'button',ariaLabel:label,title:label},ring(),glyph(icon))
    node.dataset.of=name;nodes[name]=node
    node.addEventListener('pointerdown',e=>{
      e.preventDefault();node.setPointerCapture(e.pointerId)
      if(calls[code]){calls[code]();return}
      tap(code);held.set(e.pointerId,code);flag(node,'on',true)
    })
    for(const type of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(type,e=>{held.delete(e.pointerId);flag(node,'on',false)})
    return node
  }
  return {stick,has:code=>[...held.values()].includes(code),on(name,call){calls[name]=call},
    release(){held.clear();rest();for(const n of Object.values(nodes))flag(n,'on',false)},
    show(on){if(root.hidden===on)root.hidden=!on},
    build(f){
      nodes={}
      const {chassis:c}=f.mech,kind=slot=>Object.values(f.weapons).find(w=>w.spec.slot===slot&&w.held!==false)?.spec
      const key=slot=>INPUTS.find(i=>i.id===slot).codes.at(-1)
      const gun=slot=>{const s=kind(slot);if(!s)return [];const node=button(slot,s.name||slot,key(slot),s.kind);node.append(el('b',{hidden:true}));return [node]}
      // What it wears on its hip or back and sets off itself.
      gear=f.support.filter(s=>s.trigger&&!kind(s.trigger))
      right.replaceChildren(...gun('special'),...c.jump?[button('jump','Jump','Space')]:[],...c.boost>c.walk?[button('boost','Boost','ShiftLeft')]:[],...gun('secondary'),...gun('primary'))
      small.replaceChildren(button('swap','Take the gun','KeyG'),button('brace','Set the stance','KeyC'),...gear.map(s=>button(s.trigger,s.name,key(s.trigger),ICONS[s.id]?s.id:'guard')),...gun('hip'),...gun('back'),button('vent','Open the vents','KeyR'),button('next','Next enemy','next'))
    },
    draw(f,{offer,many}){
      for(const {id:slot} of INPUTS){
        const node=nodes[slot]
        if(!node||gear.some(s=>s.trigger===slot))continue
        const kit=Object.values(f.weapons).filter(w=>w.spec.slot===slot&&w.held!==false),live=kit.filter(w=>!w.disabled&&w.shots!==0),first=live.sort((a,b)=>a.clock-b.clock)[0]
        const state=!first?'lost':live.some(w=>w.phase!=='ready')?'busy':first.clock||f.overheated||f.venting?'wait':'ready'
        if(node.dataset.state!==state)node.dataset.state=state
        node.style.setProperty('--gone',first?round(min(1,first.clock/first.spec.cooldown)*100):100)
        // The gun on the trigger may have come from the crane.
        const {spec}=first??{}
        if(spec&&node.spec!==spec){node.spec=spec;node.ariaLabel=node.title=spec.name||slot;node.children[1].replaceWith(glyph(spec.kind))}
        const left=first?.shots??null,count=node.lastChild
        if(count.left!==left){count.left=left;count.hidden=left===null;count.textContent=left??''}
      }
      const put=(name,on,state='ready',gone=0)=>{
        const node=nodes[name]
        if(!node)return
        if(node.hidden===on)node.hidden=!on
        if(node.dataset.state!==state)node.dataset.state=state
        node.style.setProperty('--gone',round(gone*100))
      }
      put('vent',true,f.overheated||f.heat<15?'wait':'ready',1-min(1,f.heat/100));flag(nodes.vent,'lit',!!f.venting)
      put('boost',true,f.overheated||f.venting?'lost':'ready');put('jump',true,!f.wounds.jump||f.overheated?'lost':'ready')
      for(const s of gear)put(s.trigger,true,s.lost||s.left===0?'lost':s.on?'busy':'ready',s.full&&!s.lost?1-s.left/s.full:0)
      put('brace',f.mech.brace?.start==='hold');put('swap',offer);put('next',many)
    }
  }
}
