// Everything that shows words: painted boards, the ribbon of lights along the upper tier, the three big screens.
import * as T from 'three'
import {lcg} from '../materials.js'
import {GATES, HALF, SLOT} from './stadium.js'
import {SCREEN} from './gates.js'

// A canvas that is drawn again during a fight. It stays on the graphics card: a copy from memory costs 25 ms.
const sketch=(width,height)=>Object.assign(document.createElement('canvas'),{width,height}).getContext('2d')
const FACE='"Barlow Condensed","Arial Narrow",Bahnschrift,"Segoe UI",system-ui,sans-serif'
// The firms that pay for all this. None of them exists.
const NAMES=[['HALVORSEN','HEAVY LIFT','#c9cdc8','#1c2a33'],['TIDEWATER STEEL','ROLLED SINCE 1931','#e0d9c6','#5b1f16'],['ORRIN & VALE','FOUNDRY','#20262a','#b8892e'],['NORTHLIGHT','POWER','#dfe6e4','#123a44'],
  ['CORVANE BEARINGS','THEY TURN','#d8d4ca','#2b2f33'],['MERIDIAN CABLE','','#1a1d20','#a9b0ae'],['BRIGHTWATER','HYDRAULICS','#e7e3d6','#1d4a63'],['SABLE POINT DOCKS','AUTHORITY','#e9b64a','#202427']]
// Painted boards, one above the other in one picture.
function boards(){
  const W=1024,H=128,c=sketch(W,H*8),rand=lcg(61)
  NAMES.forEach(([name,line,ink,ground],i)=>{
    const y=i*H;c.fillStyle=ground;c.fillRect(0,y,W,H);c.fillStyle=ink;c.textBaseline='middle'
    c.font='800 88px '+FACE;const w=Math.min(c.measureText(name).width,760);c.fillText(name,54,y+68,760)
    if(line){c.font='600 40px '+FACE;c.fillText(line,54+w+30,y+80,W-w-120);c.fillRect(54+w+30,y+40,Math.min(180,W-w-120),6)}
    c.fillRect(20,y+16,8,H-32)
    // Weather: streaks from the bolts, faded and scratched places.
    for(let k=0;k<90;k++){c.fillStyle=`rgba(20,18,16,${rand()*.16})`;const x=rand()*W;c.fillRect(x,y+rand()*40,1+rand()*3,30+rand()*90)}
    for(let k=0;k<40;k++){c.fillStyle=`rgba(190,185,175,${rand()*.1})`;c.fillRect(rand()*W,y+rand()*H,20+rand()*90,1+rand()*2)}
  })
  const t=new T.CanvasTexture(c.canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return t
}
// A flat strip across one bay at radius r. u runs from 0 to 1 as the crowd opposite reads it.
const strip=(r,y0,y1,margin=.3)=>{
  const w=r*HALF-margin,g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([w,y0,r,-w,y0,r,-w,y1,r,w,y1,r],3));g.setAttribute('normal',new T.Float32BufferAttribute([0,0,-1,0,0,-1,0,0,-1,0,0,-1],3))
  g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));g.setIndex([0,1,2,0,2,3])
  return g
}
export function signs({bays,put}){
  const o=new T.Object3D(),instanced=(g,m,list)=>{const mesh=new T.InstancedMesh(g,m,list.length);list.forEach((a,k)=>{o.rotation.set(0,a,0);o.updateMatrix();mesh.setMatrixAt(k,o.matrix)});mesh.computeBoundingSphere();put(mesh);return mesh}
  // Boards on the front of the lower tier. A bay shows one name.
  const board=strip(129.9,10.05,11.85,1.2),paint=new T.MeshStandardMaterial({map:boards(),roughness:.7,metalness:0})
  board.setAttribute('row',new T.InstancedBufferAttribute(Float32Array.from(bays,(_,i)=>(i*5+(i>>3))%8),1))
  paint.onBeforeCompile=s=>{s.vertexShader='attribute float row;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvMapUv=vec2(uv.x,(7.-row+uv.y)/8.);')}
  instanced(board,paint,bays.map(i=>i*SLOT))
  // The ribbon: one long line of lights around the upper tier. Its text runs, and it answers to the fight.
  const LONG=2048,HIGH=64,c=sketch(LONG,HIGH),map=new T.CanvasTexture(c.canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=8
  const run={value:0},power={value:1.6},tint={value:new T.Color(1,1,1)}
  const ribbon=strip(153.42,34.12,36.48,.02),light=new T.MeshBasicMaterial({map})
  const meters=153.42*HALF*2,span=2.36*LONG/HIGH                    // metres of ring that the picture covers
  ribbon.setAttribute('from',new T.InstancedBufferAttribute(Float32Array.from(bays,i=>-i*meters/span),1))
  light.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{run,power,tint})
    s.vertexShader='attribute float from;uniform float run;varying vec2 dots;\n'+s.vertexShader.replace('#include <uv_vertex>',`#include <uv_vertex>\nvMapUv=vec2(from+uv.x*${(meters/span).toFixed(5)}+run,uv.y);dots=vec2(vMapUv.x*${LONG}.,uv.y*${HIGH}.);`)
    s.fragmentShader='uniform float power;uniform vec3 tint;varying vec2 dots;\n'+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
      vec2 d=abs(fract(dots)-.5),w=fwidth(dots);
      diffuseColor.rgb*=tint*power*mix(1.6*(1.-smoothstep(.25,.45,max(d.x,d.y))),1.,smoothstep(.3,.8,max(w.x,w.y)));`)
  }
  instanced(ribbon,light,bays.map(i=>i*SLOT))
  let said=null
  function say(words,ink='#ffd9a0',ground='#0b0704'){
    if(said===words+ink)return
    said=words+ink
    c.fillStyle=ground;c.fillRect(0,0,LONG,HIGH);c.fillStyle=ink;c.textBaseline='middle';c.font='800 58px '+FACE
    const wide=c.measureText(words).width+90,n=Math.max(1,Math.floor(LONG/wide))
    for(let i=0;i<n;i++){const x=(i+.5)*LONG/n;c.textAlign='center';c.fillText(words,x,HIGH/2+4,LONG/n-40);c.fillRect(x+LONG/n/2-14,14,28,36)}
    map.needsUpdate=true
  }
  const screen=screens(instanced)
  let loud=0,line=0,wait=0
  const LINES=['THE CRUCIBLE',...NAMES.map(n=>n[0]+(n[1]?'  '+n[1]:''))]
  say(LINES[0])
  return {
    // A short shout on the ribbon, such as a knockout.
    shout(words,ink='#fff1dc',ground='#5a1006',seconds=4){loud=seconds;say(words,ink,ground)},
    update(dt,match,time){
      run.value=(run.value+dt*(loud>0?.045:.012))%1
      power.value=loud>0?2.2+1.4*Math.sin(time*9):1.6
      if(loud>0&&(loud-=dt)<=0)wait=0
      if(loud<=0&&(wait-=dt)<=0){wait=9;say(LINES[line++%LINES.length],line%3?'#ffd9a0':'#cfe9ff',line%3?'#0b0704':'#04090d')}
      screen(dt,match)
    }
  }
}
// Three big screens with the live standings. They share one canvas.
function screens(instanced){
  const W=1280,H=640,ctx=sketch(W,H),map=new T.CanvasTexture(ctx.canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  const [w,h]=SCREEN.size,g=new T.PlaneGeometry(w,h).rotateX(SCREEN.tilt).rotateY(Math.PI).translate(...SCREEN.at)
  g.translate(0,0,-.35)
  const LIT=new T.Color(1.5,1.55,1.6),m=new T.MeshBasicMaterial({map,color:LIT.clone()})
  // Close up it is made of lamps, with the joints of its panels.
  m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
    vec2 at=vMapUv*vec2(${W}.,${H}.)*.5,d=abs(fract(at)-.5),w=fwidth(at);
    diffuseColor.rgb*=mix(1.5*(1.-smoothstep(.3,.48,max(d.x,d.y))),1.,smoothstep(.25,.7,max(w.x,w.y)));
    vec2 panel=abs(fract(vMapUv*vec2(16.,8.))-.5);diffuseColor.rgb*=1.-.5*smoothstep(.492,.497,max(panel.x,panel.y));
    diffuseColor.rgb+=vec3(.012,.014,.018);`)}
  instanced(g,m,GATES.map(i=>i*SLOT))
  const text=(s,x,y,font,colour,align='left',max)=>{ctx.font=font;ctx.fillStyle=colour;ctx.textAlign=align;ctx.fillText(s,x,y,max)}
  const slanted=(x,y,w,h,colour)=>{ctx.fillStyle=colour;ctx.beginPath();ctx.moveTo(x+h*.25,y);ctx.lineTo(x+w+h*.25,y);ctx.lineTo(x+w,y+h);ctx.lineTo(x,y+h);ctx.fill()}
  let shown='',wait=0,lit=1
  ctx.fillStyle='#060b11';ctx.fillRect(0,0,W,H);text('THE CRUCIBLE',W/2,H/2+44,'800 150px '+FACE,'#f5f3eb','center')
  return (dt,match)=>{
    // From your seat the screen over the other gate stands right behind your own display, and says the same: it goes dark.
    const {classList}=document.body,behind=match?.player>=0&&match.phase!=='break'&&(!classList.contains('scene')||classList.contains('scene-victory'))
    lit+=(+!behind-lit)*(1-Math.exp(-dt*5));m.color.copy(LIT).multiplyScalar(lit)
    if(!match||(wait-=dt)>0)return
    wait=.25
    const {phase,battle:{fighters}}=match,endless=match.clock===Infinity,left=endless?0:Math.max(0,Math.ceil(match.clock)),state=[phase,match.round,endless,phase==='over'?0:left,...match.standings.map(id=>id+':'+Math.ceil(fighters[id].health*50))].join()
    if(state===shown)return
    shown=state
    const hot=phase==='overtime'||(phase==='fight'&&left<=10&&!endless),red='#ff5a3c',ink='#f5f3eb',win=phase==='over'
    ctx.fillStyle='#060b11';ctx.fillRect(0,0,W,H)
    ctx.fillStyle=hot?'#3a0f0b':'#101b26';ctx.fillRect(0,0,W,120)
    ctx.fillStyle=hot?red:'#eda14a';ctx.fillRect(0,120,W,6)
    text(match.rounds>1?'ROUND '+match.round:'THE CRUCIBLE',36,86,'800 78px '+FACE,ink)
    const label={ready:'STAND BY',fight:'FIGHT',overtime:'RING CLOSING',over:'RESULT',bell:'BELL',break:'CREWS OUT'}[phase]??''
    text(label,win||endless?W-36:W-280,84,'700 56px '+FACE,hot?'#ffb09a':'#adb9bf','right')
    if(!win&&!endless)text(phase==='ready'?left:Math.floor(left/60)+':'+String(left%60).padStart(2,'0'),W-36,94,'700 104px '+FACE,hot?red:ink,'right')
    const sides=[...new Set(fighters.map(f=>f.team))],order=match.mode==='duel'?fighters.map(f=>f.id):match.standings,cols=order.length>4?2:1,rows=Math.ceil(order.length/cols),step=Math.min(236,500/rows),wide=(W-36*(cols+1))/cols
    const top=138+(492-step*rows)/2
    order.forEach((id,i)=>{
      const f=fighters[id],x=36+Math.floor(i/rows)*(wide+36),y=top+i%rows*step,h=step-14,first=win&&f.team===match.winner
      const own=['#7fe0da','#ff8456'][sides.indexOf(f.team)]??'#c9d1d6',colour=match.mode!=='brawl'?own:f.health<.3?red:f.health<.6?'#eda14a':'#9ee8e2'
      ctx.fillStyle=first?'#24402f':f.alive?'#111c26':'#0a1016';ctx.fillRect(x,y,wide,h)
      ctx.fillStyle=match.mode==='brawl'?'#2b3a47':own;ctx.fillRect(x,y,14,h)
      text(f.name.toUpperCase(),x+44,y+h*.56,'800 '+h*.6+'px '+FACE,f.alive?ink:'#5b6670','left',wide-330)
      text(f.alive?Math.ceil(f.health*100):'DOWN',x+wide-20,y+h*.6,'800 '+h*(f.alive?.68:.42)+'px '+FACE,f.alive?ink:red,'right')
      slanted(x+44,y+h*.7,wide-72,h*.18,'#1d2a36')
      if(f.alive)slanted(x+44,y+h*.7,(wide-72)*Math.max(.01,f.health),h*.18,colour)
    })
    map.needsUpdate=true
  }
}
