// The look of everything that is text or a mark on the screen: flat ink straight on the picture, like
// the stencils on a hull. Give your root element the class `ui` and call look() once.
import medium from './barlow-condensed-latin-500-normal.woff2'
import strong from './barlow-condensed-latin-600-normal.woff2'

const face=(weight,url)=>`@font-face{font-family:"Barlow Condensed";font-weight:${weight};src:url(${url}) format("woff2")}`
const css=`${face(500,medium)}${face(600,strong)}
.ui{--ink:#ece8dd;--ink2:#ece8ddb3;--ink3:#ece8dd3d;--you:#f0a63c;--foe:#ff5b3a;--shade:#07090acc;
  color:var(--ink);font:500 16px/1.3 "Barlow Condensed",Arial Narrow,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:.01em;color-scheme:dark;-webkit-font-smoothing:antialiased}
.ui :is(h1,h2,h3,p,ul,dl,dd){margin:0;padding:0;font:inherit}
.ui ul{list-style:none}
.ui .t13{font-size:13px}.ui .t20{font-size:20px;line-height:1.2}.ui .t30{font-size:30px;line-height:1.05}
.ui .t54{font-size:54px;line-height:.95}.ui .t96{font-size:96px;line-height:.86}
.ui .caps{font-weight:600;text-transform:uppercase;letter-spacing:.04em}
.ui .dim{color:var(--ink2)}.ui .you{color:var(--you)}.ui .foe{color:var(--foe)}
.ui button{all:unset;box-sizing:border-box;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.ui :is(button,[tabindex]):focus-visible{outline:2px solid var(--you);outline-offset:3px}
.ui .key{display:inline-grid;place-items:center;min-width:1.5em;height:1.5em;padding:0 .35em;margin-right:.5em;border:1px solid currentColor;font:600 .85em/1 "Barlow Condensed",Arial Narrow,sans-serif;text-transform:uppercase;letter-spacing:0;vertical-align:.02em}
.ui .ticks{display:inline-flex;gap:3px;vertical-align:.05em}
.ui .ticks i{width:5px;height:.7em;background:currentColor}
.ui .ticks i.off{background:var(--ink3)}
@media (prefers-reduced-motion:reduce){.ui *{transition-duration:.01s!important;animation-duration:.01s!important}}
`
let added=false
export function look(){
  if(!added)document.head.append(el('style',{},css))
  added=true
}

// el('button.row.caps',{title:'x'},child,...)
export function el(spec,props={},...kids){
  const [tag,...classes]=spec.split('.'),node=document.createElement(tag)
  if(classes.length)node.className=classes.join(' ')
  for(const [k,v] of Object.entries(props))if(k in node)node[k]=v;else node.setAttribute(k,v)
  node.append(...kids)
  return node
}
// A key as it is printed on the keyboard, before the word that says what it does.
export const key=name=>el('kbd.key',{},name)
// Rounds, charges, anything that can be counted.
export const ticks=(full,left=full)=>el('span.ticks',{role:'img',ariaLabel:left+' of '+full},...Array.from({length:full},(_,i)=>el(i<left?'i':'i.off')))
