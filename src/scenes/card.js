// The words over a scene: the name of a mech as it comes in, and the way to skip.
import {look, el, key} from '../ui/look.js'
import {WIDE} from './lens.js'

const css=`
#scene{position:fixed;inset:0;z-index:6;pointer-events:none;font-weight:600;opacity:0;transition:opacity .16s}
#scene.on{opacity:1}
#scene:before,#scene:after{content:"";position:absolute;left:0;right:0;height:var(--bar);background:#000;transition:transform .32s cubic-bezier(.2,.8,.3,1)}
#scene:before{top:0;transform:translateY(-101%)}#scene:after{bottom:0;transform:translateY(101%)}
#scene.on:before,#scene.on:after{transform:none}
#scene{--bar:max(0px,calc((100vh - 100vw/${WIDE})/2));--edge2:max(28px,3.4vw)}
@media(max-aspect-ratio:1/1){#scene{--bar:9vh}}
.sc-name{position:absolute;left:var(--edge2);bottom:calc(var(--bar) + 26px);opacity:0;transform:translateX(-14px);transition:opacity .16s,transform .3s cubic-bezier(.2,.8,.3,1)}
.sc-name.right{left:auto;right:var(--edge2);text-align:right;transform:translateX(14px)}
.sc-name.on{opacity:1;transform:none}
.sc-name b{display:block;font-size:clamp(34px,5.4vw,96px);line-height:.92;letter-spacing:.02em;text-transform:uppercase}
.sc-name i{display:block;font-style:normal;font-weight:500;font-size:clamp(14px,1.35vw,20px);margin:0 0 6px;letter-spacing:.04em}
.sc-name.of-you i{color:var(--you)}.sc-name.of-foe i{color:var(--foe)}
/* On the lower bar, beside the sound button. */
.sc-key{position:absolute;z-index:1;right:calc(max(18px,env(safe-area-inset-right)) + 74px);bottom:calc(max(var(--bar),14px)/2);transform:translateY(50%);font-size:14px;color:var(--ink2);display:flex;gap:8px;align-items:center}
@media(pointer:coarse){.sc-key .key{display:none}}
.sc-act{position:absolute;left:50%;bottom:calc(var(--bar) + 44px);transform:translateX(-50%);display:flex;gap:10px;align-items:center;font-size:clamp(20px,2vw,30px);color:var(--you);opacity:0;transition:opacity .12s}
.sc-act.on{opacity:1}
#scene .sc-black{position:absolute;inset:0;background:#000;opacity:0}
body.scene #arenaHud,body.scene #arenaPad{visibility:hidden}
body.scene #arenaHud>:is(dialog,.ar-rack,.ar-restore),body.scene-victory #arenaHud>.ar-reopen{visibility:visible}
`

export function card({skip}){
  const line=el('i'),big=el('b'),name=el('div.sc-name',{},line,big),act=el('div.sc-act'),black=el('div.sc-black')
  const root=el('div.ui',{id:'scene',ariaLive:'polite'},black,name,act,el('div.sc-key',{},key('Space'),'Skip'))
  look();document.head.append(el('style',{},css));document.body.append(root)
  let on=null
  const pass=e=>{
    // The keys belong to the result once the victory has begun.
    if(!on||on==='victory'||e.repeat||document.querySelector('dialog[open]'))return
    if(e.type==='keydown'&&!['Space','Enter'].includes(e.code))return
    // While the finishing blow waits for the trigger, a finger on the picture is the trigger.
    if(e.type==='pointerdown'&&!(e.target instanceof HTMLCanvasElement&&e.pointerType!=='mouse'&&!act.classList.contains('on')))return
    e.preventDefault();e.stopImmediatePropagation();skip()
  }
  addEventListener('keydown',pass,true);addEventListener('pointerdown',pass,true)
  return {
    show(scene){on=scene;root.classList.toggle('on',!!scene&&scene!=='victory');if(!scene){this.name(null);this.ask(null);this.black(0)}},
    // {title, line, side:'you'|'foe'|'', right}
    name(n){
      if(n){big.textContent=n.title;line.textContent=n.line??'';name.className='sc-name '+(n.side?'of-'+n.side:'')+(n.right?' right':'');void name.offsetWidth}
      name.classList.toggle('on',!!n)
    },
    ask(words,letter=''){act.replaceChildren(...words?[key(letter),words]:[]);act.classList.toggle('on',!!words)},
    black(level){black.style.opacity=level}
  }
}
