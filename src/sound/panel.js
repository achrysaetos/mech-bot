// The sound button and its slider. The choice is remembered. M turns the sound off and on.
const KEY='mech-bot.sound',css=`
#sound{position:fixed;z-index:6;right:max(18px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));display:none;align-items:center;gap:9px;color:#ece8dd;font:600 13px/1 var(--text,Arial,sans-serif);text-shadow:0 1px 3px #000a}
body.inArena #sound,body.inGarage #sound{display:flex}
body.inGarage #sound{bottom:auto;top:max(16px,env(safe-area-inset-top));z-index:7}
body.scene #sound{opacity:.35}
body:has(>#arenaHud.ar-resting) #sound{z-index:9;opacity:1}
#sound button{all:unset;display:flex;align-items:center;gap:8px;min-height:32px;padding:0 2px;cursor:pointer}
#sound button:focus-visible{outline:2px solid #f0a63c;outline-offset:3px}
#sound kbd{display:grid;place-items:center;width:18px;height:18px;border:1px solid #ece8dd99;font:600 11px/1 var(--text,Arial,sans-serif)}
#sound svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:square}
#sound[data-off] .on,#sound:not([data-off]) .off{display:none}
#sound[data-off]{color:#ece8dd99}
#sound input{width:74px;height:18px;margin:0;accent-color:#ece8dd;opacity:0;pointer-events:none;transition:opacity .16s}
#sound:is(:hover,:focus-within) input{opacity:1;pointer-events:auto}
@media (hover:none){#sound input,#sound kbd{display:none}}`
const read=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return {}}}
export function panel(change){
  const state={level:.8,off:false,...read()},box=document.createElement('div')
  box.id='sound'
  box.innerHTML='<input type="range" min="0" max="1" step=".05" aria-label="Volume"><button type="button"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 7h3l4-4v12l-4-4H2z"/><path class="on" d="M12 6.4c1.2 1.4 1.2 3.8 0 5.2M14.4 4c2.4 2.8 2.4 7.2 0 10"/><path class="off" d="M12.4 7l4 4M16.4 7l-4 4"/></svg><kbd>M</kbd></button>'
  const slider=box.querySelector('input'),button=box.querySelector('button')
  const show=()=>{
    box.toggleAttribute('data-off',state.off);slider.value=state.off?0:state.level
    button.ariaLabel=button.title=(state.off?'Turn the sound on':'Turn the sound off')+' (M)';button.ariaPressed=String(!state.off)
  }
  const set=next=>{Object.assign(state,next);show();change(self.volume);try{localStorage.setItem(KEY,JSON.stringify(state))}catch{}}
  const self={get volume(){return state.off?0:state.level**1.6*1.4},toggle:()=>set({off:!state.off,level:state.level||.5})}
  button.onclick=e=>{self.toggle();if(e.detail)button.blur()}
  slider.oninput=()=>set({level:+slider.value,off:+slider.value===0})
  slider.onchange=()=>slider.blur()
  addEventListener('keydown',e=>{
    if(e.code!=='KeyM'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||!box.offsetParent&&getComputedStyle(box).display==='none'||document.querySelector('dialog[open]:not(.ar-paused)')||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&e.target!==slider)return
    e.preventDefault();self.toggle()
  })
  const add=()=>{const style=document.createElement('style');style.textContent=css;document.head.append(style);document.body.append(box)}
  document.body?add():addEventListener('DOMContentLoaded',add)
  show()
  return self
}
