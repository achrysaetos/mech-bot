// The controls on the glass of a phone: a stick for the left thumb, triggers and thrusters for the right.
import {look, el} from '../ui/look.js'
import {INPUTS} from '../armory/slots.js'
import {controls} from './readout.js'
import {portrait} from './portrait.js'
import {canvas} from './engrave.js'

const {hypot,max,min,round,PI}=Math
const ICONS={
  gun:'M3 10h13v4H3zM16 11h5M7 14v4',
  boost:'M13 3 6 13h5l-1 8 8-11h-5z',jump:'M12 20V6M6 11l6-6 6 6',vent:'M4 7c3-3 5 3 8 0s5 3 8 0M4 13c3-3 5 3 8 0s5 3 8 0M4 19c3-3 5 3 8 0s5 3 8 0',
  brace:'M12 3v10M7 21l5-8 5 8M4 21h16',swap:'M4 8h13l-3-3M20 16H7l3 3',next:'M12 5v3M12 16v3M5 12h3M16 12h3M12 12h.01M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4'
}
const LEAN=.62                  // what is long and thin lies across its button, by so many radians
const css=`
#arenaPad{--e:max(16px,env(safe-area-inset-left));--b:max(18px,env(safe-area-inset-bottom));position:fixed;inset:0;z-index:4;pointer-events:none;-webkit-touch-callout:none;user-select:none;-webkit-user-select:none}
#arenaPad[hidden]{display:none}
#arenaPad>div{position:absolute;bottom:var(--b)}
.ap-side{right:max(14px,env(safe-area-inset-right));display:flex;flex-direction:column;align-items:flex-end;gap:12px}
#arenaPad button,.ap-stick{pointer-events:auto;touch-action:none}
.ap-stick{left:var(--e);width:136px;height:136px;border-radius:50%;background:radial-gradient(circle,transparent 66%,#07090a4d 67%);box-shadow:inset 0 0 0 1.500px var(--ink3)}
.ap-stick i{position:absolute;left:50%;top:50%;width:54px;height:54px;margin:-27px;border-radius:50%;background:#07090a80;box-shadow:inset 0 0 0 2px var(--ink)}
.ap-stick.on i{background:var(--ink)}
.ap-right{display:flex;flex-flow:row-reverse wrap-reverse;gap:10px;align-items:flex-end;width:206px}
#arenaPad button{position:relative;display:grid;place-items:center;width:var(--s,54px);height:var(--s,54px);border-radius:50%;background:#07090a66;color:var(--ink)}
#arenaPad button svg{width:44%;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#arenaPad button .ap-ring{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg);stroke-width:2;stroke-linecap:butt}
.ap-ring circle{stroke:var(--ink3)}.ap-ring circle+circle{stroke:var(--ink);stroke-dasharray:100;stroke-dashoffset:var(--gone,0)}
#arenaPad button.on{background:var(--ink);color:#0b0e10}
#arenaPad button canvas{position:static;pointer-events:none;filter:brightness(1.2)}
#arenaPad button.on canvas{filter:brightness(.12)}
#arenaPad button:is([data-state=load],[data-state=wait]){color:var(--ink2)}
#arenaPad button[data-state=load] canvas{opacity:.55}
#arenaPad button:is([data-state=wind],[data-state=on]) circle+circle,#arenaPad button.lit{stroke:var(--you);color:var(--you)}
#arenaPad button:is([data-state=hot],[data-state=jam]) circle+circle{stroke:var(--foe)}
#arenaPad button:is([data-state=lost],[data-state=empty]){opacity:.35}
#arenaPad button[hidden]{display:none}
.ap-right [data-of=primary]{--s:78px}
.ap-small{display:flex;gap:10px;justify-content:flex-end}
#arenaPad .ap-small button{--s:44px}
/* What is left in it, where that can be counted. */
#arenaPad b{position:absolute;right:-2px;top:-3px;font:600 13px/16px "Barlow Condensed",Arial Narrow,sans-serif;min-width:16px;text-align:center;background:var(--ink);color:#0b0e10}
@media(max-height:520px){.ap-stick{width:120px;height:120px}.ap-side{flex-direction:row}}`
const glyph=name=>{const box=el('div');box.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]??ICONS.gun}"/></svg>`;return box.firstChild}
const ring=()=>{const box=el('div');box.innerHTML='<svg class="ap-ring" viewBox="0 0 50 50" aria-hidden="true"><circle cx="25" cy="25" r="24" pathLength="100"/><circle cx="25" cy="25" r="24" pathLength="100"/></svg>';return box.firstChild}
const flag=(node,name,on)=>{if(node.classList.contains(name)!==on)node.classList.toggle(name,on)}

export function pad({tap}){
  look()
  const stick={id:null,x:0,y:0},held=new Map(),calls={},knob=el('i'),field=el('div.ap-stick',{},knob),right=el('div.ap-right'),small=el('div.ap-small')
  const root=el('div.ui',{id:'arenaPad',hidden:true},field,el('div.ap-side',{},small,right))
  document.head.append(el('style',{},css));document.body.append(root)
  let nodes={}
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
  // The thing that a button works, drawn from its own model and as large as the button takes it.
  function picture(node,mech,id){
    const small=portrait(mech,id,8)
    if(!small)return glyph('gun')
    const size=node.offsetWidth||54,ratio=min(3,devicePixelRatio||1),{w,h}=small,lean=w>h*1.7?LEAN:0
    // The turned box has to fit into a circle.
    const k=size*.9/hypot(w,h),p=portrait(mech,id,round(8*k*ratio*10)/10),wide=hypot(p.w,p.h),pic=canvas(wide,wide),c=pic.getContext('2d')
    c.translate(wide/2,wide/2);c.rotate(lean);c.drawImage(p.full,-p.w/2,-p.h/2)
    pic.style.cssText=`width:${pic.width/ratio}px;height:${pic.height/ratio}px`
    return pic
  }
  return {stick,has:code=>[...held.values()].includes(code),on(name,call){calls[name]=call},
    release(){held.clear();rest();for(const n of Object.values(nodes))flag(n,'on',false)},
    show(on){if(root.hidden===on)root.hidden=!on},
    // The buttons for a mech: around the thumb what it fights with, beside that what it needs now and then.
    build(f,battle){
      nodes={}
      const {chassis:c}=f.mech,of=Object.fromEntries(controls(f,battle).map(t=>[t.slot,t]))
      // A hand that is empty can still get a gun from the crane. Its button waits for that.
      const later=slot=>Object.values(f.weapons).some(w=>w.spec.slot===slot&&w.spec.kind!=='gear')
      const own=slot=>{const t=of[slot];if(!t&&!later(slot))return [];const node=button(slot,t?.name??'Fire',INPUTS.find(i=>i.id===slot).codes.at(-1),'gun');node.append(el('b',{hidden:true}));return [node]}
      right.replaceChildren(...own('primary'),...own('secondary'),...c.boost>c.walk?[button('boost','Boost','ShiftLeft')]:[],...own('special'),...c.jump?[button('jump','Jump','Space')]:[],...own('hip'),...own('back'))
      small.replaceChildren(button('swap','Take the gun','KeyG'),button('brace','Set the stance','KeyC'),button('vent','Open the vents','KeyR'),button('next','Next enemy','next'))
    },
    draw(f,battle,{offer,many}){
      const rows=controls(f,battle)
      for(const {id} of INPUTS){const node=nodes[id],none=!rows.some(t=>t.slot===id);if(node&&node.hidden!==none)node.hidden=none}
      for(const t of rows){
        const node=nodes[t.slot],id=t.kit?t.main.id:t.id
        if(!node)continue
        if(node.dataset.state!==t.state)node.dataset.state=t.state
        node.style.setProperty('--gone',round((1-(t.state==='lost'||t.state==='empty'?0:t.ready))*100))
        // The gun on the trigger may have come from the crane or from the back.
        if(node.shows!==id&&node.offsetWidth){node.shows=id;node.ariaLabel=node.title=t.name;node.children[1].replaceWith(picture(node,f.mech,id))}
        const left=t.kit?t.shots:t.full>1&&t.state!=='lost'?t.left:null,count=node.lastChild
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
      put('brace',f.mech.brace?.start==='hold');put('swap',offer);put('next',many)
    }
  }
}
