// Every screen around the fight, as DOM over the picture. Block-out: replaced by the finished one.
import {el, key, look} from '../ui/look.js'

// act: {begin,watch,inspect,back,fit(step),pick(what,id),launch,rematch,garage}
export function menu({title,act}){
  look()
  const root=el('div.ui.gm');document.body.append(root)
  let screen=null
  const go=(text,k,run)=>el('button.gm-go',{type:'button',onclick:run},key(k),text)
  const draw={
    title:()=>[el('h1.t96.caps',{},title),go('Enter the garage','Enter',act.begin)],
    walk:({mech,gun}={})=>mech?[el('h2.t30.caps',{},mech.name),el('p',{},mech.line),go('Take this mech','E',()=>act.fit(0))]:gun?[el('h2.t30.caps',{},gun.name),el('p',{},gun.good)]:[],
    fit:s=>[el('h2.t54.caps',{},s.mech.name),el('p',{},s.mech.line),
      ...[['guns','Ask the crane for'],['systems','Carry two'],['rivals','Fight']].map(([k,t])=>el('section',{},el('h3.dim',{},t),
        ...s[k].filter(o=>o.fits!==false).map(o=>el('button.gm-opt'+(o.on?'.you':''),{type:'button',onclick:()=>act.pick(k,o.id)},o.name+' '))))
      ,go('Walk out','Enter',act.launch)],
    result:r=>[el('h2.t96.caps',{},r.title),el('p.t20',{},r.line),go('Rematch','R',act.rematch),go('Garage','Enter',act.garage)],
    prize:g=>[el('h2.t54.caps',{},g.name),el('p',{},g.good),go('Go on','Enter',act.back)],
    dark:()=>[]
  }
  return {root,get screen(){return screen},
    show(name,data){screen=name;root.dataset.screen=name??'';root.replaceChildren(...name?draw[name](data):[])},
    loading(text){},
    // The part of the picture that no text covers, as shares of the screen: left, top, right, bottom.
    free:()=>screen==='fit'?(innerWidth<innerHeight?[0,0,1,.5]:[.36,0,1,1]):[0,0,1,1],
    key(e){
      const run={title:{Enter:act.begin,Space:act.begin},walk:{KeyE:()=>act.fit(0),Enter:()=>act.fit(0)},fit:{ArrowLeft:()=>act.fit(-1),ArrowRight:()=>act.fit(1),KeyA:()=>act.fit(-1),KeyD:()=>act.fit(1),Enter:act.launch,Escape:act.back},
        result:{KeyR:act.rematch,Enter:act.garage},prize:{Enter:act.back,Escape:act.back}}[screen]?.[e.code]
      run?.();return !!run
    }}
}
