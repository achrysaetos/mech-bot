// Draws the sheet of painted marks: four grey pictures, one for each channel, and where each mark lies on them.
// Runs in the page that tools/scans/marks.mjs opens. Every word and sign here is made up for this game.
const S=1024,K=4                                          // size of a channel, and how much finer it is drawn
const big="'Big Shoulders Stencil'",bold="'Barlow Condensed'",mono="'Share Tech Mono'",hand="'Permanent Marker'",stencil="'Saira Stencil One'"
const channels=[[],[],[],[]]
const mark=(channel,name,w,h,draw)=>channels[channel].push({name,w,h,draw})
const words=(c,text,font,size,x,y,align='left',weight=700,squeeze)=>{c.font=`${weight} ${size}px ${font}`;c.textAlign=align;c.textBaseline='middle';squeeze?c.fillText(text,x,y,squeeze):c.fillText(text,x,y)}
const fill=(c,text,font,w,h,weight=700,pad=0)=>{                                // one line, as large as the cell allows
  c.font=`${weight} 100px ${font}`;const m=c.measureText(text),wide=m.actualBoundingBoxRight+m.actualBoundingBoxLeft,tall=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent
  const k=Math.min((h-2*pad)/tall,(w-2*pad)/wide)*100
  c.font=`${weight} ${k}px ${font}`;const n=c.measureText(text);c.textAlign='left';c.textBaseline='alphabetic'
  c.fillText(text,(w-n.actualBoundingBoxRight+n.actualBoundingBoxLeft)/2,(h+n.actualBoundingBoxAscent-n.actualBoundingBoxDescent)/2)
}
const poly=(c,pts)=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()}
const cut=(c,f)=>{c.save();c.globalCompositeOperation='destination-out';f();c.restore()}
const frame=(c,w,h,t)=>{c.lineWidth=t;c.strokeRect(t/2,t/2,w-t,h-t)}
const triangle=(c,x,y,r)=>{poly(c,[[x,y-r],[x+r*1.04,y+r*.8],[x-r*1.04,y+r*.8]]);cut(c,()=>poly(c,[[x,y-r*.62],[x+r*.68,y+r*.6],[x-r*.68,y+r*.6]]))}
let seed=7;const rnd=()=>(seed=Math.imul(seed,48271)%0x7fffffff,Math.abs(seed)/0x7fffffff)

// ---- R: large ----
for(const d of '0123456789')mark(0,d,88,132,(c,w,h)=>fill(c,d,big,w,h,900,1))
mark(0,'hazard',500,60,(c,w,h)=>{c.save();c.beginPath();c.rect(0,0,w,h);c.clip();for(let x=-h;x<w+h;x+=50)poly(c,[[x,h],[x+h,0],[x+h+25,0],[x+25,h]]);c.restore()})
mark(0,'chevrons',500,60,(c,w,h)=>{for(let x=0;x<w-40;x+=50)poly(c,[[x,0],[x+24,0],[x+44,h/2],[x+24,h],[x,h],[x+20,h/2]])})
for(const n of ['KESTREL','THUNDERHEAD','LONGREACH','BROADSIDE','STILETTO'])mark(0,n.toLowerCase(),330,64,(c,w,h)=>fill(c,n,big,w,h,800,1))
mark(0,'stripes',330,64,(c,w,h)=>{c.fillRect(0,0,w,h*.18);c.fillRect(0,h*.3,w,h*.4);c.fillRect(0,h*.82,w,h*.18)})
// One emblem for each mech.
mark(0,'emblem-kestrel',190,190,(c,w)=>{const u=w/190;c.scale(u,u);poly(c,[[95,8],[108,52],[186,34],[150,78],[116,96],[112,128],[132,182],[95,160],[58,182],[78,128],[74,96],[40,78],[4,34],[82,52]]);cut(c,()=>poly(c,[[95,60],[102,92],[95,140],[88,92]]))})
mark(0,'emblem-thunderhead',190,190,(c,w)=>{const u=w/190,hex=r=>[0,1,2,3,4,5].map(i=>[95+r*Math.sin(i*Math.PI/3),95-r*Math.cos(i*Math.PI/3)]);c.scale(u,u);poly(c,hex(93));cut(c,()=>poly(c,hex(82)));poly(c,hex(74));cut(c,()=>poly(c,[[112,14],[56,100],[88,100],[70,176],[134,82],[102,82]]))})
mark(0,'emblem-longreach',190,190,(c,w)=>{const u=w/190;c.scale(u,u);c.lineWidth=12;c.beginPath();c.arc(95,95,62,0,7);c.stroke();for(let i=0;i<4;i++){c.save();c.translate(95,95);c.rotate(i*Math.PI/2);poly(c,[[-7,-92],[7,-92],[2,-22],[-2,-22]]);c.restore()}c.beginPath();c.arc(95,95,6,0,7);c.fill()})
mark(0,'emblem-broadside',190,190,(c,w)=>{const u=w/190;c.scale(u,u);for(const [x,top] of [[18,40],[72,14],[126,40]]){c.beginPath();c.moveTo(x,top+56);c.bezierCurveTo(x,top+26,x+14,top+8,x+23,top);c.bezierCurveTo(x+32,top+8,x+46,top+26,x+46,top+56);c.lineTo(x+46,top+94);c.lineTo(x,top+94);c.closePath();c.fill();c.fillRect(x,top+100,46,12);c.fillRect(x+4,top+116,38,8)}c.fillRect(8,172,174,12)})
mark(0,'emblem-stiletto',118,190,(c,w)=>{const u=w/118;c.scale(u,u);c.translate(-36,0);poly(c,[[95,4],[107,112],[95,126],[83,112]]);c.fillRect(56,124,78,11);c.fillRect(88,138,14,34);c.beginPath();c.arc(95,178,9,0,7);c.fill();poly(c,[[40,60],[72,84],[72,104]]);poly(c,[[150,60],[118,84],[118,104]])})
mark(0,'arrow',120,120,(c,w,h)=>poly(c,[[w/2,0],[w,h*.5],[w*.7,h*.5],[w*.7,h],[w*.3,h],[w*.3,h*.5],[0,h*.5]]))
mark(0,'cross',120,120,(c,w,h)=>{c.lineWidth=9;c.beginPath();c.arc(w/2,h/2,w*.36,0,7);c.stroke();c.fillRect(w/2-3,0,6,h);c.fillRect(0,h/2-3,w,6);cut(c,()=>{c.beginPath();c.arc(w/2,h/2,8,0,7);c.fill()})})
mark(0,'target',120,120,(c,w,h)=>{c.beginPath();c.moveTo(w/2,h/2);c.arc(w/2,h/2,w/2-1,0,Math.PI/2);c.closePath();c.fill();c.beginPath();c.moveTo(w/2,h/2);c.arc(w/2,h/2,w/2-1,Math.PI,Math.PI*1.5);c.closePath();c.fill();c.lineWidth=7;c.beginPath();c.arc(w/2,h/2,w/2-5,0,7);c.stroke()})
mark(0,'bars',120,120,(c,w,h)=>{for(let i=0;i<4;i++)c.fillRect(0,i*h*.27,w*(1-i*.18),h*.17)})
mark(0,'zebra',260,120,(c,w,h)=>{for(let i=0;i<7;i++)c.fillRect(i*w/6.6,0,w/13.2,h)})

// ---- G: warnings, one panel each ----
const warn=(name,head,...lines)=>mark(1,name,238,104,(c,w,h)=>{
  c.fillRect(0,0,w,h*.36);cut(c,()=>fill2(c,head,8,h*.19,w-16,h*.25))
  frame(c,w,h,4);const n=lines.length;lines.forEach((l,i)=>words(c,l,bold,n>2?17:23,w/2,h*.36+(h*.62)*(i+.5)/n,'center',600,w-16))
})
const fill2=(c,text,x,y,w,size)=>{triangle(c,x+13,y,12);c.fillStyle='#000';words(c,text,bold,size*1.12,x+34,y+1,'left',700,w-40)}
warn('danger-arm','DANGER','KEEP CLEAR OF ARM','SWINGS WITHOUT WARNING')
warn('danger-jet','DANGER','JET BLAST 60 M','STAND CLEAR WHEN LIT')
warn('danger-ammo','DANGER','LIVE ROUNDS','NO FLAME  NO SPARKS')
warn('caution-hot','CAUTION','HOT SURFACE','LET COOL 40 MIN')
warn('caution-pressure','CAUTION','OIL AT 350 BAR','BLEED BEFORE OPENING')
warn('caution-crush','CAUTION','CRUSH POINT','LOCK PIN IN BEFORE WORK')
warn('warning-volts','WARNING','6.6 KV','EARTH BEFORE TOUCHING')
warn('warning-vent','WARNING','HEAT VENT OPENS','DO NOT BLOCK')
const sign=(name,text,sub,w=238,h=70)=>mark(1,name,w,h,(c)=>{fill2line(c,text,sub,w,h)})
const fill2line=(c,text,sub,w,h)=>{c.save();fillAt(c,text,0,0,w,sub?h*.62:h);c.restore();if(sub)words(c,sub,bold,h*.27,w/2,h*.84,'center',600,w-6)}
const fillAt=(c,text,x,y,w,h)=>{c.save();c.translate(x,y);fill(c,text,big,w,h,800,2);c.restore()}
sign('no-step','NO STEP');sign('hoist','HOIST','18 T EACH POINT');sign('jack','JACK HERE','USE BLOCKS');sign('rescue','RESCUE','PULL, TURN, PUSH')
sign('tow','TOW EYE','MAX 9 T');sign('no-push','NO PUSH');sign('feed','FEED','LINK DOWN');sign('oil','OIL','ISO 46');sign('coolant','COOLANT','TOP UP COLD')
sign('lift-door','LIFT DOOR');sign('lock','LOCK');sign('open','OPEN');sign('armed','ARMED','CHECK FLAG');sign('port','PORT');sign('starboard','STARBOARD');sign('ground','EARTH POINT')
for(const [name,f] of Object.entries({
  bolt:(c,x)=>poly(c,[[x+4,-24],[x-12,4],[x-1,4],[x-5,26],[x+13,-5],[x+2,-5]]),
  heat:(c,x)=>{c.lineWidth=5;for(const d of [-13,0,13]){c.beginPath();c.moveTo(x+d,18);c.bezierCurveTo(x+d-11,6,x+d+11,-6,x+d,-20);c.stroke()}},
  hand:(c,x)=>{c.fillRect(x-22,8,44,7);c.fillRect(x-22,-20,44,7);for(let i=0;i<4;i++)c.fillRect(x-15+i*8,-10,5,16)},
  blast:(c,x)=>{c.beginPath();for(let i=0;i<18;i++){const r=i%2?11:25,a=i*Math.PI/9;c.lineTo(x+r*Math.cos(a),4+r*Math.sin(a))}c.closePath();c.fill()}
}))mark(1,'icon-'+name,108,100,(c,w,h)=>{triangle(c,w/2,h*.56,h*.54);c.save();c.translate(0,h*.66);c.scale(1,.82);f(c,w/2);c.restore()})

// ---- B: small print, seen as texture from afar and as real text up close ----
const lots=['INSPECT EVERY 40 H','TORQUE 410 NM','SEAL INTACT','DO NOT PAINT OVER','SEE MANUAL 7-114','REPLACE AS A SET','GREASE UNTIL CLEAN','CHECK PIN FOR WEAR','REMOVE COVER FIRST','LEFT HAND THREAD','WEAR EYE GUARD','STOW HOSES HERE','NO WELDING','KEEP DRY','VALVE CLOSED','BLEED SLOWLY','ONE MAN LIFT NO','LOAD LIMIT 2.4 T','BATCH PROVED']
for(let i=0;i<8;i++)mark(2,'note-'+i,150,i%2?92:62,(c,w,h)=>{const n=i%2?5:3;words(c,lots[(i*5)%19],bold,h/n*1.02,0,h/n*.5,'left',700,w);for(let k=1;k<n;k++)words(c,lots[(i*5+k*3)%19]+(k%2?' '+(100+Math.floor(rnd()*899)):''),bold,h/n*.86,0,h/n*(k+.5),'left',500,w)})
for(let i=0;i<6;i++)mark(2,'plate-'+i,170,110,(c,w,h)=>{
  frame(c,w,h,3);c.fillRect(0,0,w,h*.22);cut(c,()=>words(c,['HALDEN HEAVY WORKS','NORTH YARD ARMOUR','OSTREY HYDRAULIC','CRUCIBLE SERVICE','PELL & DRUMMOND','KARST FOUNDRY'][i],bold,20,w/2,h*.12,'center',700,w-10))
  const rows=['TYPE','SER NO','MASS','PROVED','BATCH'];rows.forEach((r,k)=>{const y=h*(.33+k*.143);words(c,r,bold,15,8,y,'left',600);words(c,[`${'ABCDEF'[i]}-${100+Math.floor(rnd()*900)}`,`${Math.floor(rnd()*9e5+1e5)}`,`${Math.floor(rnd()*3900+100)} KG`,`${Math.floor(rnd()*400+50)} BAR`,`${Math.floor(rnd()*89+10)}/${Math.floor(rnd()*89+10)}`][k],mono,15,w*.46,y,'left',400);c.fillRect(w*.44,y+7.5,w*.52,1.2)})
})
for(let i=0;i<4;i++)mark(2,'code-'+i,120,70,(c,w,h)=>{for(let x=0;x<w;){const b=1+Math.floor(rnd()*3)*1.4;c.fillRect(x,0,b,h*.72);x+=b+1.4+Math.floor(rnd()*3)*1.2}words(c,`${Math.floor(rnd()*9e7+1e7)}`,mono,17,w/2,h*.88,'center',400,w)})
for(let i=0;i<4;i++)mark(2,'grid-'+i,70,70,(c,w)=>{const n=14,s=w/n;c.fillRect(0,0,s,w);c.fillRect(0,w-s,w,s);for(let y=0;y<n-1;y++)for(let x=1;x<n;x++)if(y===0?x%2:x===n-1?y%2:rnd()>.5)c.fillRect(x*s,y*s,s+.3,s+.3)})
for(let i=0;i<10;i++)mark(2,'tag-'+i,92,34,(c,w,h)=>fill(c,`${'ABCDEFGHJK'[i]}${10+Math.floor(rnd()*89)}-${1+Math.floor(rnd()*8)}`,stencil,w,h,400,1))
for(let i=0;i<6;i++)mark(2,'pipe-'+i,150,30,(c,w,h)=>{c.fillRect(0,0,w*.62,h);cut(c,()=>words(c,['OIL RETURN','OIL SUPPLY','COOLANT IN','COOLANT OUT','AIR 12 BAR','DRAIN'][i],bold,22,w*.31,h/2+1,'center',700,w*.58));poly(c,[[w*.66,0],[w*.86,0],[w,h/2],[w*.86,h],[w*.66,h],[w*.8,h/2]])})
mark(2,'ruler',300,40,(c,w,h)=>{c.fillRect(0,h-3,w,3);for(let i=0;i<=30;i++)c.fillRect(i*(w-3)/30,i%5?h*.62:h*.3,2.4,h);for(let i=0;i<=6;i++)words(c,String(i*5),bold,14,Math.min(Math.max(i*50,8),w-10),6,'center',600)})
mark(2,'bolts',300,40,(c,w,h)=>{for(let i=0;i<10;i++){c.lineWidth=3;c.beginPath();c.arc(i*30+15,h/2,9,0,7);c.stroke();c.fillRect(i*30+13,h/2,4,16)}})
mark(2,'lines',300,40,(c,w,h)=>{for(let k=0;k<4;k++)for(let x=0;x<w-20;){const n=8+rnd()*34;c.fillRect(x,k*10+2,n,5);x+=n+5}})

// ---- A: by hand, and large words for the arena ----
const stroke=(c,x,y,u,v,t)=>{c.lineCap='round';let px=x,py=y;for(let i=1;i<=9;i++){const k=i/9,qx=x+(u-x)*k+(rnd()-.5)*2.2,qy=y+(v-y)*k+(rnd()-.5)*2.2;c.lineWidth=t*(.75+rnd()*.45);c.beginPath();c.moveTo(px,py);c.lineTo(qx,qy);c.stroke();px=qx;py=qy}}
for(let i=0;i<4;i++)mark(3,'tally-'+i,190,76,(c,w,h)=>{const n=[4,7,9,12][i];for(let k=0;k<n;k++){const g=Math.floor(k/5),x=10+g*66+(k%5)*12;k%5===4?stroke(c,x-52,h*.75,x+2,h*.22,5):stroke(c,x+rnd()*3,8+rnd()*6,x+rnd()*3-2,h-10+rnd()*6,5)}})
for(const [i,t] of ['still here','not today','ask Mags','mind the knee','for Oslo','last one out'].entries())mark(3,'hand-'+i,220,58,(c,w,h)=>{c.save();c.translate(0,3);c.rotate(-.02);fill(c,t,hand,w-4,h-6,400,3);c.restore()})
for(let i=0;i<4;i++)mark(3,'chalk-'+i,110,90,(c,w,h)=>{[()=>{stroke(c,14,46,40,76,6);stroke(c,40,76,98,12,6)},()=>{c.lineWidth=5;c.beginPath();c.ellipse(w/2,h/2,44,32,.2,0,6.1);c.stroke();stroke(c,40,34,70,58,4)},()=>{stroke(c,14,14,96,76,6);stroke(c,96,12,14,78,6)},()=>{stroke(c,12,h/2,96,h/2,5);stroke(c,96,h/2,72,24,5);stroke(c,96,h/2,72,66,5)}][i]()})
for(const t of ['KEEP CLEAR','CRUCIBLE','GATE','PAD','CORNER','RELOAD','DANGER','MAX 90 T'])mark(3,'floor-'+t.toLowerCase().replaceAll(' ','-'),330,84,(c,w,h)=>fill(c,t,stencil,w,h,400,2))
for(let i=0;i<4;i++)mark(3,'smear-'+i,150,120,(c,w,h)=>{for(let k=0;k<26;k++){const y=rnd()*h,x=rnd()*w*.5,n=w*(.15+rnd()*.5);c.globalAlpha=.25+rnd()*.7;c.lineWidth=.8+rnd()*5*rnd();c.lineCap='round';c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+n/2,y+rnd()*8-4,Math.min(w-3,x+n),y+rnd()*14-7);c.stroke()}})

// ---- shelves ----
window.draw=async()=>{
  await Promise.all([[big,900],[big,800],[bold,700],[bold,600],[bold,500],[mono,400],[hand,400],[stencil,400]].map(([f,w])=>document.fonts.load(`${w} 40px ${f}`)))
  const pad=7,where={},sheets=channels.map((list,k)=>{
    const el=Object.assign(document.createElement('canvas'),{width:S*K,height:S*K}),c=el.getContext('2d')
    c.scale(K,K);let x=pad,y=pad,row=0
    for(const m of [...list].sort((a,b)=>b.h-a.h||b.w-a.w)){
      if(x+m.w+pad>S){x=pad;y+=row+pad*2;row=0}
      if(y+m.h+pad>S)throw Error('Channel '+k+' is full at '+m.name)
      c.save();c.translate(x,y);c.beginPath();c.rect(-1,-1,m.w+2,m.h+2);c.clip();c.fillStyle=c.strokeStyle='#fff';m.draw(c,m.w,m.h);c.restore()
      where[m.name]=[k,x,y,m.w,m.h];x+=m.w+pad*2;row=Math.max(row,m.h)
    }
    // Only the coverage counts: white on black.
    c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='destination-over';c.fillStyle='#000';c.fillRect(0,0,S*K,S*K)
    return el.toDataURL('image/png')
  })
  return {where,sheets}
}
