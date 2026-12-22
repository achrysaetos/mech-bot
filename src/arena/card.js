// The two dialogs of the arena, New fight and the result, and the small parts they share with hud.js.
import {Euler, Quaternion, Vector3} from 'three'
import {MechView} from '../mech/view.js'
import {GLOW} from '../mech/palette.js'

const ICONS={
  fight:'M4 4 17 17M13 19l6-6M18.5 18.5 21 21M20 4 7 17M5 13l6 6M5.5 18.5 3 21',
  leave:'M14 4H5v16h9M10 12h11m-4.5-4.5L21 12l-4.5 4.5',
  heat:'M12 3c.4 4 5 5.7 5 10.6a5 5 0 0 1-10 0c0-2.1 1-3.5 2.3-4.8.2 1.4.8 2.3 1.7 2.7C10.5 8.5 10.7 5.5 12 3Z',
  stun:'M13.5 3 6 13.5h5L10 21l7.5-10.5h-5Z',
  ring:'M12 3a9 9 0 1 0 .01 0M12 9a3 3 0 1 0 .01 0',
  shuffle:'M3 7h4l9 10h5m-3-3 3 3-3 3M3 17h4l2-2.2M14 9.2 16 7h5m-3-3 3 3-3 3',
  check:'m5 12.5 4.5 4.5L19 7'
}
export function svg(text){
  const box=document.createElement('template')
  box.innerHTML=text
  return box.content.firstChild
}
// The page has the other symbols already.
export const icon=name=>svg('<svg aria-hidden="true" viewBox="0 0 24 24">'+(ICONS[name]?`<path d="${ICONS[name]}"/>`:`<use href="#i-${name}"/>`)+'</svg>')
// el('button.ar-row',{title:'x'},child,...)
export function el(spec,props={},...kids){
  const [tag,...classes]=spec.split('.'),node=document.createElement(tag)
  if(classes.length)node.className=classes.join(' ')
  for(const [k,v] of Object.entries(props))if(k in node)node[k]=v;else node.setAttribute(k,v)
  node.append(...kids)
  return node
}
export const button=(cls,name,label,onclick,...kids)=>el('button'+cls,{type:'button',title:label,ariaLabel:label,onclick},icon(name),...kids)

// 'Kestrel 07' with the mark 07 is Kestrel wherever the mark stands beside it.
export const short=(name,mech)=>name.endsWith(' '+mech.mark)?name.slice(0,-mech.mark.length-1):name
export const clockOf=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
const HANDS={L:'left ',R:'right ',F:'front ',B:'rear '}
export function zoneName(key){
  const [,base,side,count]=/^(.+?)([LRFB]?)(\d*)$/.exec(key),name=(HANDS[side]||'')+base+(count&&' '+count)
  return name[0].toUpperCase()+name.slice(1)
}

// The colour of the armour, to tell the mechs apart at a glance.
export const paint=mech=>'#'+mech.finishes.armor[0].toString(16).padStart(6,'0')

const spot=new Vector3(),turn=new Quaternion()
function hull(points){
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const half=list=>{
    const out=[]
    for(const p of list){
      while(out.length>1){
        const a=out.at(-2),b=out.at(-1)
        if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0,-1)
  }
  return [...half(points),...half(points.toReversed())]
}
// The mech from the front, drawn from its hit volumes in the rest pose, one path per volume.
export function figure(mech){
  const box=[Infinity,Infinity,-Infinity,-Infinity]
  const shapes=mech.hit.map(v=>{
    const points=[];let near=0
    const add=p=>{near+=p.z;points.push([p.x,-p.y])}
    if(v.shape==='box'){
      turn.fromArray(v.turn)
      for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])
        add(spot.set(x*v.half[0],y*v.half[1],z*v.half[2]).applyQuaternion(turn).add({x:v.at[0],y:v.at[1],z:v.at[2]}))
    }else for(const [x,y,z] of [v.a,v.b]){
      for(let i=0;i<18;i++)add(spot.set(x+Math.cos(i*Math.PI/9)*v.r,y+Math.sin(i*Math.PI/9)*v.r,z))
    }
    const edge=hull(points)
    for(const [x,y] of edge){box[0]=Math.min(box[0],x);box[1]=Math.min(box[1],y);box[2]=Math.max(box[2],x);box[3]=Math.max(box[3],y)}
    return {zone:v.zone,near:near/points.length,d:'M'+edge.map(p=>p.map(n=>n.toFixed(2)).join(' ')).join('L')+'Z'}
  }).sort((a,b)=>a.near-b.near)
  const w=box[2]-box[0],h=box[3]-box[1],pad=Math.max(w,h)*.02
  return svg(`<svg class="ar-figure" aria-hidden="true" preserveAspectRatio="xMidYMax" viewBox="${box[0]-pad} ${box[1]-pad} ${w+2*pad} ${h+2*pad}">${
    shapes.map(s=>`<path data-zone="${s.zone}" d="${s.d}"/>`).join('')}</svg>`)
}

// A picture of the mech, w by h pixels, worked out from its fight model on the processor, because the
// interface has no renderer. size is the share of the frame it may fill. Slow enough to draw one at a time.
const LAMP=new Vector3(-.5,.62,.6).normalize(),BACK=new Vector3(.86,.22,-.46).normalize(),HALF=new Vector3(0,0,1).add(LAMP).normalize()
const GRID=512,TAPS=[0,1,GRID,GRID+1]      // the shadow map, and how it is read
const film=x=>Math.min(1,x*(2.51*x+.03)/(x*(2.43*x+.59)+.14))**.4545*255
// The nearest surface at each point of a grid: its depth and, if asked for, its triangle counted from 1.
function scan(points,index,w,h,face){
  const depth=new Float32Array(w*h).fill(1e9)
  for(let t=0;t<index.length;t+=3){
    const a=index[t]*3,b=index[t+1]*3,c=index[t+2]*3,ax=points[a],ay=points[a+1],bx=points[b],by=points[b+1],cx=points[c],cy=points[c+1]
    const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
    if(area>=0)continue
    const x1=Math.min(w-1,Math.max(ax,bx,cx)),y1=Math.min(h-1,Math.max(ay,by,cy))
    for(let y=Math.max(0,Math.ceil(Math.min(ay,by,cy)));y<=y1;y++)for(let x=Math.max(0,Math.ceil(Math.min(ax,bx,cx)));x<=x1;x++){
      const u=((bx-x)*(cy-y)-(by-y)*(cx-x))/area,v=((cx-x)*(ay-y)-(cy-y)*(ax-x))/area
      if(u<0||v<0||u+v>1)continue
      const z=u*points[a+2]+v*points[b+2]+(1-u-v)*points[c+2],i=y*w+x
      if(z<depth[i]){depth[i]=z;if(face)face[i]=t/3+1}
    }
  }
  return depth
}
function portrait(mech,w,h,size=1){
  const view=new MechView(mech),{attributes:{position,normal,color,finish,glow},index:{array:index}}=view.model.geometry
  view.dispose()
  const {count}=position,spin=new Quaternion().setFromEuler(new Euler(.1,-.56,0)),far=mech.height*3.2,grain=GRID/mech.height/2
  const points=new Float32Array(count*3),normals=new Float32Array(count*3),lit=new Float32Array(count*3)
  const across=new Vector3(0,1,0).cross(LAMP).normalize(),along=LAMP.clone().cross(across)
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
  for(let i=0,k=0;i<count;i++,k+=3){
    spot.fromBufferAttribute(normal,i).applyQuaternion(spin).toArray(normals,k)
    spot.fromBufferAttribute(position,i).applyQuaternion(spin)
    lit[k]=GRID*.5+spot.dot(across)*grain;lit[k+1]=GRID*.85-spot.dot(along)*grain;lit[k+2]=-spot.dot(LAMP)
    const near=far/(far-spot.z),x=points[k]=spot.x*near,y=points[k+1]=-spot.y*near
    points[k+2]=-spot.z
    x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)
  }
  // Four samples for each pixel, the feet on the lower edge.
  const W=w*2,H=h*2,zoom=Math.min((W-4)/(x1-x0),(H-4)/(y1-y0))*size
  for(let k=0;k<points.length;k+=3){points[k]=W/2+(points[k]-(x0+x1)/2)*zoom;points[k+1]=H-2+(points[k+1]-y1)*zoom}
  const face=new Uint32Array(W*H),depth=scan(points,index,W,H,face),shade=scan(lit,index,GRID,GRID),out=new Float32Array(w*h*4)
  const near=Array.from({length:12},(_,i)=>Math.round(Math.cos(i*2.4)*zoom*(i%2?.35:.9))+W*Math.round(Math.sin(i*2.4)*zoom*(i%2?.35:.9)))
  for(let i=0;i<face.length;i++){
    if(!face[i])continue
    const t=face[i]*3-3,x=i%W,y=(i-x)/W,A=index[t],a=A*3,b=index[t+1]*3,c=index[t+2]*3
    const bx=points[b]-x,by=points[b+1]-y,cx=points[c]-x,cy=points[c+1]-y,ax=points[a]-x,ay=points[a+1]-y,area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
    const u=(bx*cy-by*cx)/area,v=(cx*ay-cy*ax)/area,q=1-u-v,mix=(list,k)=>u*list[a+k]+v*list[b+k]+q*list[c+k]
    spot.set(mix(normals,0),mix(normals,1),mix(normals,2)).normalize()
    const cell=Math.round(mix(lit,1))*GRID+Math.round(mix(lit,0)),deep=mix(lit,2)-.22
    let open=0,shut=0
    for(const step of TAPS)if(deep<shade[cell+step])open+=.25
    for(const step of near){const gap=depth[i]-(depth[i+step]??1e9);if(gap>.05)shut+=gap<2.4?1:.35}
    const air=1-shut*.07,metal=finish.getX(A),rough=finish.getY(A),shine=2/Math.max(.02,rough**3),up=spot.z*spot.y
    const key=Math.max(0,spot.dot(LAMP))*open*2.5,back=Math.max(0,spot.dot(BACK))*air*2.2,flash=Math.max(0,spot.dot(HALF))**shine*(shine+6)*key*.026
    const sky=Math.min(1.6,.12+Math.max(0,up*4.8-.15))*(1-rough*.5)*air,pixel=((y>>1)*w+(x>>1))*4
    for(let k=0;k<3;k++){
      const base=color.getComponent(A,k),gloss=.04+(base-.04)*metal,cool=.8+k*.2,warm=1.1-k*.12
      const body=(.2+spot.y*.14)*cool*air+key*warm*.62+back*cool*.3
      out[pixel+k]+=film(base*(1-metal*.6)*body+gloss*(sky*cool*1.4+back*cool+flash*warm)+glow.getComponent(A,k)*finish.getZ(A)*GLOW)
    }
    out[pixel+3]++
  }
  const canvas=el('canvas',{width:w,height:h}),image=new ImageData(w,h)
  out.forEach((n,i)=>image.data[i]=i%4<3?n/Math.max(1,out[i|3]):n*63.75)
  canvas.getContext('2d').putImageData(image,0,0)
  return canvas
}

const sum=(list,of)=>list.reduce((n,x)=>n+of(x),0)
const cycle=w=>w.cooldown+(w.burst-1)*w.gap+(w.windup?w.windup+w.recover:0)
const punch=(w,{boost})=>w.burst*(w.kind==='ram'?w.damage*Math.max(1,boost-w.min):w.damage)+(w.leaves&&!w.leaves.mine?w.leaves.dps*w.leaves.time*.5:0)
// Speed, armour and firepower as shares of the best in the roster.
function strengths(mechs){
  const raw=mechs.map(m=>[
    (2*m.chassis.walk+m.chassis.boost)/3,
    sum(Object.values(m.zones),z=>z.hp*(z.vital?1:.35)*3/(z.armor.front+z.armor.side+z.armor.rear)),
    sum(Object.values(m.weapons),w=>punch(w,m.chassis)/cycle(w))
  ])
  const best=[0,1,2].map(k=>Math.max(...raw.map(r=>r[k]),1e-6))
  return raw.map(r=>r.map((n,k)=>n/best[k]))
}

// A dialog in the shape of the deck plates. A click beside it closes it, and so does Escape.
function sheet(label,cls,closed){
  const body=el('form.ar-sheet',{method:'dialog'}),node=el('dialog.ar-card'+cls,{ariaLabel:label,tabIndex:-1},body)
  node.onclick=e=>{if(e.target===node)node.close()}
  node.onclose=closed
  return {node,body}
}
const choices=(legend,options,value,pick)=>el('div.ar-choice',{role:'radiogroup',ariaLabel:legend},...options.map(([id,text])=>
  el('label',{},el('input',{type:'radio',name:'ar'+legend,checked:id===value,onchange:()=>pick(id)}),el('span',{},text))))

const MODES={
  brawl:['Brawl','Everyone against everyone. The last one standing wins.'],
  teams:['Teams','Two sides. The last side standing wins.'],
  duel:['Duel','One against one. You may pick the same mech twice.']
}
const KEYS=[['W A S D','Move'],['Shift','Boost'],['Space','Jump'],['J K L','Fire, or use the mouse buttons'],['Tab','Next target']]
export const SIDES=['Side A','Side B']

// The New fight dialog. It keeps the last choices until the page is closed.
export function chooser({mechs,start,closed}){
  const ids=mechs.map(m=>m.id),names=mechs.map(m=>short(m.name,m)),STATS=['Speed','Armour','Firepower']
  let mode=ids.length<3?'duel':'brawl',skill=.65,picked=new Set(ids),side=ids.map((_,i)=>i%2),pair=[0,Math.min(1,ids.length-1)],turnOf=0,play=false,own=0,seat=0
  const {node,body}=sheet('New fight','.ar-setup',closed)
  body.onsubmit=()=>{if(!problem())start({entries:lineup().map((e,i)=>({id:ids[e.mech],team:e.team,pilot:play&&i===flown()?'player':{skill}}))})}

  // Who fights, in roster order. A duel lists its two corners.
  const lineup=()=>mode==='duel'?pair.map((mech,team)=>({mech,team})):ids.flatMap((id,mech)=>picked.has(id)?[{mech,team:mode==='teams'?side[mech]:undefined}]:[])
  const flown=()=>mode==='duel'?seat:Math.max(0,lineup().findIndex(e=>e.mech===own))
  function problem(){
    const list=lineup()
    if(mode==='brawl'&&list.length<3)return 'Choose at least three fighters.'
    return mode==='teams'&&new Set(list.map(e=>e.team)).size<2?'Each side needs a fighter.':''
  }
  function choose(i){
    if(mode==='duel'){pair[turnOf]=i;turnOf=1-turnOf}
    else picked.has(ids[i])?picked.delete(ids[i]):picked.add(ids[i])
    refresh()
  }
  const power=strengths(mechs),tallest=Math.max(...mechs.map(m=>m.height)),blank=[]
  const cards=mechs.map((m,i)=>{
    const art=el('span.ar-art')
    blank.push(()=>art.append(portrait(m,240,300,Math.sqrt(m.height/tallest))))
    const meters=STATS.map((text,k)=>el('span.ar-meter',{},el('small',{},text),el('i.ar-bar',{},el('b',{style:`transform:scaleX(${power[i][k].toFixed(3)})`}))))
    const pick=el('button.ar-pick',{type:'button',onclick:()=>choose(i),
      ariaLabel:`${m.name}. ${m.blurb} ${STATS.map((t,k)=>t+' '+Math.round(power[i][k]*10)+' of 10').join(', ')}.`},
      art,el('span.ar-title',{},el('b.ar-mark',{},m.mark),el('strong',{},names[i])),el('span.ar-blurb',{},m.blurb),el('span.ar-meters',{},...meters))
    const flip=el('button.ar-flip',{type:'button',onclick(){side[i]=1-side[i];refresh()}}),badge=el('span.ar-badge'),you=el('em.ar-you',{},'You')
    return {pick,flip,badge,you,node:el('div.ar-mech',{role:'listitem'},pick,flip,badge,you)}
  })
  const about=el('p.ar-about'),count=el('span.ar-count'),note=el('p.ar-note',{role:'status'}),go=el('button.ar-go',{},icon('fight'),el('span',{},'Start'))
  const all=el('button.ar-link',{type:'button',onclick(){picked=new Set(picked.size===ids.length?[]:ids);refresh()}})
  const mixed=el('button.ar-link',{type:'button',onclick(){
    // Deal the chosen ones out in random order, so that both sides get the same number.
    lineup().map(e=>[Math.random(),e.mech]).sort((a,b)=>a[0]-b[0]).forEach(([,i],k)=>side[i]=k%2);refresh()
  }},icon('shuffle'),'Shuffle')
  const corners=[0,1].map(k=>el('button.ar-corner',{type:'button',onclick(){turnOf=k;refresh()}}))
  const flying=el('select',{ariaLabel:'Your mech',onchange(){mode==='duel'?seat=+flying.value:own=lineup()[flying.value].mech;refresh()}})
  const chosen=el('span'),ride=el('label.ar-ride',{},icon('pilot'),chosen,icon('dropdown'),flying)
  const keys=el('p.ar-keys',{},...KEYS.map(([keys,text])=>el('span',{},...keys.split(' ').map(k=>el('kbd',{},k)),' '+text)))
  const list=el('div.ar-list',{role:'list',ariaLabel:'Mechs'},...cards.map(c=>c.node))
  body.append(
    el('div.ar-head',{},el('h2.ar-heading',{},'New fight'),button('.ar-close','close','Close',()=>node.close())),
    el('div.ar-tools',{},choices('Mode',Object.entries(MODES).map(([id,[text]])=>[id,text]),mode,id=>{mode=id;refresh()}),about,
      el('div.ar-pair',{},corners[0],el('em',{},'vs'),corners[1]),el('div.ar-pool',{},count,mixed,all)),
    list,
    el('div.ar-foot',{},
      el('span.ar-label',{},'Pilots'),choices('Pilots',[[.35,'Rookie'],[.65,'Veteran'],[.9,'Ace']],skill,n=>skill=n),
      el('span.ar-label',{},'You'),choices('You',[[false,'Watch'],[true,'Take the controls']],play,on=>{play=on;refresh()}),ride,keys,note,go)
  )
  function refresh(){
    const list=lineup(),wrong=problem(),me=play?list[flown()]:null
    node.dataset.mode=mode
    about.textContent=MODES[mode][1]
    cards.forEach((c,i)=>{
      const mine=list.filter(e=>e.mech===i),on=mine.length>0
      c.node.classList.toggle('ar-chosen',on)
      c.node.dataset.side=mode!=='brawl'&&on?mine.map(e=>'ab'[e.team]).join(''):''
      c.pick.ariaPressed=String(on)
      c.flip.textContent='AB'[side[i]];c.flip.title=c.flip.ariaLabel=`${names[i]} is on ${SIDES[side[i]]}. Change side`
      c.you.hidden=me?.mech!==i
      c.badge.replaceChildren(...mode==='duel'?mine.map(e=>el('b',{'data-side':'ab'[e.team]},'AB'[e.team])):on&&mode==='brawl'?[icon('check')]:[])
    })
    const sizes=[0,1].map(t=>list.filter(e=>e.team===t).length)
    count.textContent=mode==='teams'?`${sizes[0]} against ${sizes[1]}`:`${list.length} of ${ids.length}`
    all.textContent=picked.size===ids.length?'Clear all':'Select all'
    corners.forEach((c,k)=>{
      c.replaceChildren(el('b.ar-mark',{},mechs[pair[k]].mark),names[pair[k]])
      c.ariaPressed=String(turnOf===k);c.dataset.side='ab'[k];c.title=c.ariaLabel=`Corner ${'AB'[k]}: ${names[pair[k]]}. Select it, then choose a mech`
    })
    flying.replaceChildren(...list.map((e,i)=>el('option',{value:i,selected:e===me},names[e.mech]+(mode==='duel'?' ('+'AB'[i]+')':''))))
    chosen.textContent=flying.selectedOptions[0]?.textContent??''
    ride.hidden=keys.hidden=!play||!list.length
    note.textContent=wrong;go.disabled=!!wrong
  }
  // The pictures come one by one while the dialog stands open, so that it opens at once.
  function develop(){
    if(!node.open||!blank.length)return
    blank.shift()()
    setTimeout(develop,20)
  }
  refresh()
  return {node,open(){refresh();node.showModal();list.scrollTop=0;body.querySelector(':checked').focus();setTimeout(develop,60)}}
}

const NOTE={brawl:'wins the brawl',teams:'wins the fight',duel:'wins the duel'}
// Who won, in one line for the call and the result.
export function verdict(match,names){
  const {winner,mode}=match,{fighters}=match.battle
  if(winner===null)return ['Draw','Nobody is left standing']
  return [mode==='teams'?SIDES[[...new Set(fighters.map(f=>f.team))].indexOf(winner)]:names[fighters.find(f=>f.team===winner).id],NOTE[mode]]
}

const COLUMNS=[['Damage','Damage'],['KO','Knockouts'],['Hits','Accuracy'],['Time','Time survived']]
export function results({again,anew,closed}){
  const {node,body}=sheet('Result','.ar-result',closed),marks=el('div.ar-winner'),rows=el('tbody')
  body.append(
    el('div.ar-head',{},marks,button('.ar-close','close','Close',()=>node.close())),
    el('div.ar-scroll',{},el('table',{},el('thead',{},el('tr',{},el('th',{},'#'),el('th.ar-who',{scope:'col'},'Fighter'),
      ...COLUMNS.map(([text,title])=>el('th',{scope:'col'},el('abbr',{title},text))))),rows)),
    el('div.ar-foot',{},el('button.ar-go',{type:'button',onclick:again},icon('reset'),el('span',{},'Rematch')),
      el('button.ar-plain',{type:'button',onclick:anew},icon('fight'),el('span',{},'New fight')),
      el('button.ar-plain',{type:'button',onclick:()=>node.close()},icon('camera'),el('span',{},'Keep watching')))
  )
  return {node,open(match,names,tone){
    const {tally,rules,winner,mode,player}=match,{fighters}=match.battle,[title,text]=verdict(match,names)
    const most=Math.max(1,...tally.map(t=>t.dealt)),end=match.battle.time-match.clock
    const best=winner===null?null:fighters.find(f=>tally[f.id].place===1)
    marks.dataset.tone=tone(best)
    marks.replaceChildren(...best?[portrait(best.mech,240,300)]:[],...best&&mode!=='teams'?[el('b.ar-mark',{},best.mech.mark)]:[],el('div',{},
      el('h2.ar-heading',{},title),el('p',{},`${text} after ${clockOf(end-rules.countdown)}`)))
    rows.replaceChildren(...fighters.toSorted((a,b)=>tally[a.id].place-tally[b.id].place).map(f=>{
      const t=tally[f.id],lived=(t.downAt??end)-rules.countdown
      return el('tr'+(f.team===winner?'.ar-won':''),{},el('td',{},String(t.place)),
        el('th.ar-who',{scope:'row','data-tone':tone(f)},el('b.ar-mark',{},f.mech.mark),names[f.id],...f.id===player?[el('em.ar-you',{},'You')]:[]),
        el('td.ar-dealt',{},el('i',{style:`transform:scaleX(${(t.dealt/most).toFixed(3)})`}),el('span',{},String(Math.round(t.dealt)))),
        el('td',{},t.downs?String(t.downs):'–'),el('td',{},t.fired?Math.min(100,Math.round(t.landed/t.fired*100))+'%':'–'),el('td',{},clockOf(Math.max(0,lived))))
    }))
    // The focus stays on the dialog itself: whoever still holds the jump key must not press a button with it.
    node.showModal();node.focus()
  }}
}
