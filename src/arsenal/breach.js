// The breach cannon: two half-metre barrels that break open like a shotgun.
// The cradle sits on the arm. The action (breech, side walls, barrels) recoils in it on two cylinders. The
// barrels turn down about the hinge, and the top cover, which is bolted to them, pulls a loading tray with the
// next two shells out of the magazine. The empties fly out over it. Then the tray climbs its spine under the
// cover until the shells are in line with the chambers, and two pushers on a double slide ram them home.
import {breach as numbers} from './numbers.js'
import {PI, O, shape, Shell, slab, edges, smith, shoe, handle, umbilical, eye, cylinder, rail, plaque, stencil, chevrons, counter, shutter, rails, pipe, far, fine} from './gunsmith.js'

// There are about a hundred bolts on it, so only the big ones have a washer.
function stud(f,x,y,z,r=.024){
  if(f.lite){if(!far(f)&&r>=.034)f.disk('cast/frame',[x,y,z+r*.4],'z',r*1.3,r,0,6);return}
  if(r>=.03)f.disk('cast/frame',[x,y,z+r*.1],'z',r*1.36,r*.44,r*.1,12)
  f.disk('steel/mid',[x,y,z+r*.5],'z',r*1.1,r*.9,r*.14,6)
}
const bolts=(f,pts,z=0,r=.024)=>{for(const [x,y] of pts)stud(f,x,y,z,r)}
const ringOf=(f,[x,y,z],r,n,b)=>bolts(f,Array.from({length:n},(_,i)=>[x+r*Math.cos(.2+i*2*PI/n),y+r*Math.sin(.2+i*2*PI/n)]),z,b)

// Middle of the gun, half the distance between the bores, and where things are along it.
const X=-1.26,B=.385,HINGE=[X,-.5,1.98],FACE=1.02,MUZZLE=4.52,SHELL=[-.31,.82]
// The crane paints its guns all over, so that a mech finds them in the dust. On the one from the armory only the shields and the
// number are painted.
const plain=own=>own?'gun/frame':'hazard'
const sides=(f,draw)=>{for(const s of [-1,1])draw(f.at([X+s*B,0,0]),s)}
// How far the rammer pushes, how deep the tray waits in the magazine, and the pitch of the lamps.
const RAM=FACE-.012-SHELL[0],DEEP=.575,BACK=.06,LAMP=.15,WINDOW=.42,LAMPS=.4
// The same for both barrels: barrel 1 lies outside, on -1.
const each=row=>({...row(1,-1),...row(2,1)})

// The gun in two makes. The one that the crane brings has a counter for its six shots. The one from the armory never runs
// out: its two lamps show which barrel is loaded, and only the barrel that has fired gets a new shell.
const make=(numbers,own)=>smith(numbers,{
  ...own&&{finishes:{'gun/frame':[0x3b3d40,.5,.52]}},
  muzzle:[[X-B,0,MUZZLE],[X+B,0,MUZZLE]],tip:'pin',
  chambers:[[X-B,0,FACE],[X+B,0,FACE]],
  casing:{part:'pin:barrels',draw:f=>shell(f,{fired:true}),long:.68,wide:.286},
  joints:{
    action:{at:[X,0,0],move:{z:{recoil:-.36}}},
    pin:{parent:'action',at:HINGE},
    barrels:{parent:'pin',at:HINGE,turn:{x:{open:.6}}},
    ...each(i=>({['shell'+i]:{parent:'barrels',at:[X,-DEEP,SHELL[0]-BACK],move:{y:{['climb'+i]:DEEP},z:{['climb'+i]:BACK,['home'+i]:RAM}}}})),
    tray:{parent:'barrels',at:[X,-DEEP,-BACK],move:{y:{tray:DEEP},z:{tray:BACK}}},
    slide:{parent:'tray',at:[X,-DEEP,-BACK],move:{z:{ram:RAM/2}}},
    rammer:{parent:'tray',at:[X,-DEEP,-BACK],move:{z:{ram:RAM}}},
    extractor:{parent:'barrels',at:[X,0,FACE],move:{z:{case:-.17,load:.17}}},
    latch:{parent:'action',at:[X-.86,.12,.9],turn:{x:{open:-1.1}}},
    ...own?each((i,s)=>({['lamp'+i]:{parent:'action',at:[X-.72,.5,0],move:{z:{['shut'+i]:-s*WINDOW}}}})):{counter:{parent:'action',at:[X-.72,.5,.2],move:{z:{used:-LAMP}}}}
  },
  // `empty1` and `empty2` come from the rules of the shotgun: 1 from the shot until the gun has shut again.
  // The crane's gun has no shells left after its last shot: the tray comes up empty, so it stays down in the closed magazine.
  signals:own?each(i=>({
    ['climb'+i]:at=>at('empty'+i)?at('lift'):1,['home'+i]:at=>at('empty'+i)?at('load'):1,['shut'+i]:at=>at('empty'+i)*(1-at('load'))
  })):each(i=>({['climb'+i]:at=>at('used')>5.5?-1:at('lift'),['home'+i]:at=>at('used')>5.5?0:at('load')})),
  parts:{
    body:{draw:(f,fit)=>cradle(f,fit,own),hit:[{box:[[X,-.72,-.1],[1.6,.95,2]]},{box:[[X,-.72,1.3],[1.1,.5,1.2]]}]},
    action:{joint:'action',draw:f=>action(f,own),hit:[{box:[[X,-.02,.75],[1.75,1.05,2.6]]}]},
    pin:{joint:'pin',draw:f=>f.disk('nickel',HINGE,'x',.13,1.86,.02,32)},
    'pin:barrels':{joint:'barrels',draw:f=>barrels(f,own),hit:[{box:[[X,.02,3.25],[1.6,.9,2.6]]}]},
    ...each((i,s)=>({['shell'+i]:{joint:'shell'+i,draw:f=>shell(f.at([X+s*B,-DEEP,SHELL[0]-BACK]))}})),
    tray:{joint:'tray',draw:f=>tray(low(f))},
    slide:{joint:'slide',draw:f=>slide(low(f))},
    rammer:{joint:'rammer',draw:f=>rammer(low(f))},
    extractor:{joint:'extractor',draw:extractor},
    latch:{joint:'latch',draw:latch},
    ...own?each((i,s)=>({['lamp'+i]:{joint:'lamp'+i,draw:f=>shade(strip(f).at([LAMPS,0,0]),s)}})):{counter:{joint:'counter',draw:f=>shutter(strip(f),6,{pitch:LAMP})}}
  }
})
export default make(numbers,false)
export const shotgun=numbers=>make(numbers,true)

// ---- what stays on the arm
function cradle(f,fit,own){
  shoe(f,-.31)
  // Yoke: the neck runs down on both sides of the lower claws into the trough.
  f.plate('cast/frame','x',[[-.44,.16],[-.52,.08],[-.98,-.2],[-.98,-.66],[-.46,-.66],[-.42,-.2],[.42,-.2],[.46,-.66],[1.33,-.66],[1.33,-.44],[.92,-.2],[.56,.08],[.48,.16]],-.4,-.3,.018)
  if(!far(f)){
    for(const [z,y] of [[-.86,-.3],[-.86,-.54],[-.58,-.54],[.6,-.54],[1.2,-.54],[1.0,-.36]])stud(f.face([-.3,y,z],'x'),0,0,0,.03)
    f.plate('steel/mid','x',[[-.9,-.28],[-.62,-.06],[-.62,-.44]],-.312,-.272,.008);f.plate('steel/mid','x',[[.62,-.44],[.62,-.02],[1.1,-.4]],-.312,-.272,.008)
  }
  // Trough with bronze slides, and an outer guide rail that holds the action down.
  for(const s of [-1,1])f.hull('cast/frame','z',[[-1.02,X+s*.78,-.62,.16,.13,.04],[-.92,X+s*.7825,-.62,.195,.15,.04],[1.22,X+s*.7825,-.62,.195,.15,.04],[1.32,X+s*.78,-.62,.16,.13,.04]],.014)
  f.hull('cast/frame','z',[[.6,X,-.63,1.4,.12,.03],[1.3,X,-.63,1.4,.12,.03]],.012);f.hull('cast/frame','z',[[-1.02,X,-.63,1.4,.12,.03],[-.88,X,-.63,1.4,.12,.03]],.012)
  for(const x of [X-.8,X+.8])f.pad('steel/mid',[x,-.516,.14],.1,.07,2.08,.012,.006)
  f.hull('steel/mid','z',[[-.94,X-.905,-.48,.09,.36,.03],[1.3,X-.905,-.48,.09,.36,.03]],.012)
  if(!far(f))for(let i=0;i<5;i++)stud(f.face([X-.95,-.42,-.78+i*.5],'x',-1),0,0,0,.03)
  // Deep magazine: ten more shells, in pairs. The slots show their brass.
  const m=new Shell('y',[[-1.52,shape(1.08,1.2,.12).map(([x,z])=>[x+X,z-.3])],[-1.4,shape(1.3,1.42,.14).map(([x,z])=>[x+X,z-.28])],[-.86,shape(1.36,1.5,.14).map(([x,z])=>[x+X,z-.26])],[-.8,shape(1.36,1.5,.14).map(([x,z])=>[x+X,z-.26])]])
  m.piece(f,'cast/frame',-1.52,-1.37,{bevel:.02}).piece(f,plain(own),-1.35,-.98,{bevel:.022})
  f.border('cast/frame',shape(1.4,1.52,.09).map(([x,z])=>[x+X,z-.24]),-.97,-.7,.045,.012,'y')
  const o=f.face([X-.672,-1.08,-.26],'x',-1)
  o.border('steel/mid',shape(1.0,.42,.09),-.03,.036,.05,.01);o.pad('bore',[0,0,-.012],.92,.36,.03,.05,.004)
  for(let j=0;j<2;j++)o.at([0,-.09+j*.185,.005],[0,PI/2,0]).disk('brass/bronze',O,'z',.074,.8,.01,18)
  if(!far(f)){
    for(const x of [-.26,.26])o.pad('steel/mid',[x,0,.035],.045,.4,.03,.01,.005)
    bolts(o,[[-.56,.17],[.56,.17],[-.56,-.17],[.56,-.17]],.004,.024)
    const r=f.face([X,-1.02,-1.0],'z',-1);r.at([0,0,0],[.02,0,0]).grille([0,-.02,-.0],.78,.3,5,'steel/mid',.05);bolts(r,[[-.5,.12],[.5,.12],[-.5,-.2],[.5,-.2]],.0,.026)
    f.hull('steel/mid','z',[[-.9,X,-1.55,.5,.08,.02],[.3,X,-1.55,.5,.08,.02]],.01);
  }
  // Recoil cylinders under the barrels. Their rods belong to the action.
  for(const s of [-1,1]){
    cylinder(f,[X+s*.36,-.86,.56],[X+s*.36,-.86,1.5],.135)
    if(far(f))continue
    f.hull('cast/frame','z',[[.62,X+s*.36,-.78,.36,.34,.05],[.78,X+s*.36,-.78,.36,.34,.05]],.012);f.hull('cast/frame','z',[[1.24,X+s*.36,-.77,.35,.3,.05],[1.36,X+s*.36,-.77,.35,.3,.05]],.012)
  }
  // Stops behind the action: two springs with rubber heads.
  f.hull('cast/frame','z',[[-1.12,X,-.52,1.3,.3,.06],[-1.0,X,-.52,1.36,.34,.06]],.014)
  for(const s of [-1,1]){
    const q=f.at([X+s*.46,-.36,0]);q.disk('cast/frame',[0,-.02,-1.075],'z',.13,.11,.016,24)
    if(!f.lite)for(let i=0;i<2;i++)q.disk('steel/mid',[0,0,-1.003+i*.03],'z',.1-.012*(i%2),.024,.007,24)
  }
  if(!far(f)){
    // Oil line along the outer rail, in clips.
    if(!own)f.hose('rubber',[[X-.99,-.62,-.9],[X-.985,-.6,-.4],[X-.985,-.6,.5],[X-.96,-.66,.9],[X-.7,-.84,1.0],[X-.53,-.88,1.12]],.028)
    if(!own)for(const z of [-.7,-.1,.5])f.pad('cast/frame',[X-.965,-.6,z],.07,.08,.05,.012,.004)
    plaque(f.face([X-.952,-.56,1.06],'x',-1),[0,0,0],.26,.14)
  }
  umbilical(f,fit,[-.36,-.64,-.76])
  if(fit)handle(f,fit,-.36)
}

// ---- what slides back with a shot
const WALL=[[-.55,-.48],[-.55,.32],[-.48,.38],[.78,.38],[1.0,.22],[1.6,.22],[1.78,.04],[2.1,-.3],[2.16,-.46],[2.1,-.66],[1.9,-.72],[1.74,-.6],[1.68,-.48]]
// Where the lamps are: on the shoulder of the outer wall, facing up and out.
const strip=f=>f.face([X-.815,.47,-.02],'x',-1).at(O,[-PI/4,0,0])
function action(f,own){
  for(const [a,b] of [[X+.77,X+.822],[X-.822,X-.77]])f.plate('steel/mid','x',WALL,a,b,.012)
  // Standing breech with the firing pins, and the rear wall.
  f.hull('steel/mid','z',[[.78,X,-.05,1.52,.78,.06],[.995,X,-.05,1.52,.78,.06]],.014)
  sides(f,q=>{q.disk('nickel',[0,0,1.0],'z',.1,.02,.005,24);q.disk('dark',[0,0,1.012],'z',.032,.02,.004,14);if(!f.lite)q.hoop('dark',[0,0,.998],'z',.27,.235,.012,.003,30)})
  f.hull('cast/frame','z',[[-.55,X,-.035,1.5,.79,.06],[-.475,X,-.035,1.52,.81,.06]],.014)
  const r=f.face([X,-.1,-.55],'z',-1)
  r.panel(plain(own),shape(1.02,.5,.1),-.02,.05,.022,.03,.012);bolts(r,[[-.42,.16],[.42,.16],[-.42,-.16],[.42,-.16],[-.64,.2],[.64,.2],[-.64,-.2],[.64,-.2]],.05,.026)
  if(!far(f)){if(!own){stencil(r,'BREACH',[0,.03,.05],.15);chevrons(r,[0,-.15,.05],.6,.07,8)}rail(r,[0,.2,.05],.4,.08)}
  // Bossed ears for the pin of the hinge.
  for(const s of [-1,1]){
    const h=f.face([X+s*.86,HINGE[1],HINGE[2]],'x',s);h.disk('cast/frame',O,'z',.25,.09,.02,30);ringOf(h,[0,0,.045],.195,8,.024)
    h.disk('steel/mid',[0,0,.07],'z',.15,.05,.016,30);h.disk('dark',[0,0,.1],'z',.07,.03,.008,6)
  }
  // Foot of the recoil rods.
  f.hull('cast/frame','z',[[1.9,X,-.8,1.2,.34,.06],[2.06,X,-.8,1.2,.34,.06]],.014);f.hull('cast/frame','y',[[-.72,X,1.98,1.3,.2,.04],[-.62,X,1.98,1.5,.24,.04]],.01)
  for(const s of [-1,1]){f.link('chrome',[X+s*.36,-.86,1.16],[X+s*.36,-.86,2.0],.078,.008,26);f.disk('steel/mid',[X+s*.36,-.86,2.09],'z',.12,.07,.012,6)}
  // Outer armour: one big slab with the number, a dark one round the hinge.
  const o=f.face([X-.905,0,0],'x',-1).at([.2,0,0])
  slab(o,'hazard',[[-.72,-.4],[-.72,.2],[-.56,.36],[.5,.36],[.72,.14],[.72,-.22],[.54,-.4]],{t:.075,c:.03,b:.008})
  // The number of its shots, or the width of its bore in millimetres.
  stencil(o,own?'500':'06',[own?-.12:-.33,-.04,0],own?.4:.44);bolts(o,[[-.64,-.32],[-.64,.14],[.44,.28],[.62,-.18],[.48,-.33],[-.5,.29]],0,.026)
  if(!far(f)&&!own){
    stencil(o,'BREACH',[.31,.14,0],.105);chevrons(o,[.31,.02,0],.5,.045,9);plaque(o,[.2,-.17,0],.22,.13)
  }
  const d=f.face([X-.9,0,0],'x',-1);slab(d,'cast/frame',[[1.02,-.38],[1.02,.1],[1.12,.18],[1.56,.18],[1.72,0],[1.72,-.3],[1.62,-.38]],{t:.07,c:.026,b:.007})
  if(!far(f)){d.grille([1.34,-.08,0],.42,.3,4,'steel/mid',.04);bolts(d,[[1.1,-.3],[1.1,.1],[1.62,-.3]],0,.024)}
  // Counter on the shoulder of the outer wall, where both pilots see it.
  const c=strip(f);if(own)windows(c.at([LAMPS,0,0]));else counter(c,6,{pitch:LAMP});rails(c,6,{pitch:LAMP})
  for(const z of [1.05,1.35])f.hull('steel/mid','y',[[.12,X-.797,z,.05,.12,.012],[.42,X-.79,z,.09,.09,.012]],.008)
  f.hull('cast/frame','z',[[-.5,X-.76,.36,.16,.14,.03],[.78,X-.76,.36,.16,.14,.03]],.01)
  // Inner wall: plain, with stiffeners.
  if(!far(f)){const i=f.face([X+.822,0,0],'x').flip(-1);for(const z of [.62,1.24,1.6])i.pad('cast/frame',[z,-.14,.006],.06,.5,.03,.012,.005);bolts(i,[[1.42,.12],[.9,.12],[1.42,-.3],[.9,-.3]],0,.024)}
}
// Two lamps in one channel, and the shade that a spent barrel pulls over its lamp.
function windows(f){
  f.plate('dark','z',shape(2*WINDOW+.1,.27,.03),-.05,.012,.008)
  for(const s of [-1,1]){
    f.pad('hot',[s*WINDOW/2,0,.016],WINDOW-.1,.12,.03,.03,.006)
    if(!far(f))f.border('cast/frame',shape(WINDOW-.03,.165,.04).map(([u,v])=>[u+s*WINDOW/2,v]),.008,.036,.022,.005)
  }
}
function shade(f,s){
  const x=s*WINDOW*1.5
  f.pad('cast/frame',[x,0,.062],WINDOW-.02,.18,.028,.02,.006)
  if(!far(f)){f.pad('hazard',[x,0,.077],WINDOW*.6,.045,.006,.006,.001);f.pad('steel/mid',[x+s*.13,0,.09],.03,.11,.05,.008,.004)}
}
// The lever that lets go of the barrels. It swings forward as they open.
function latch(f){
  const q=f.face([X-.9,.12,.9],'x',-1)
  q.disk('cast/frame',[0,0,.02],'z',.1,.09,.014,26);q.disk('nickel',[0,0,.075],'z',.05,.04,.01,6)
  q.hull('steel/mid','y',[[-.02,0,.05,.08,.045,.012],[.3,.02,.06,.05,.04,.012]],.008);q.disk('hazard',[.02,.33,.06],'y',.045,.1,.014,16)
}

// ---- what breaks open
function barrels(f,own){
  const lite=far(f),rings=(list,base)=>f.lite?[]:list.flatMap(([z,l,r])=>[[base,z-l/2],[r,z-l/2+.004],[r,z+l/2-.004],[base,z+l/2]])
  sides(f,(q,s)=>{
    // One turned piece, open from the chamber to the muzzle.
    pipe(q,'steel/mid',[[.256,FACE+.92],[.268,FACE+.05],[.295,FACE+.045],[.3,FACE],[.372,FACE],[.38,FACE+.02],[.38,1.72],[.352,1.78],...rings([[1.94,.08,.374]],.35),[.345,2.5],[.33,3.3],...rings([[3.72,.06,.35],[3.9,.06,.347]],.326),[.322,4.0],[.322,4.12],[.256,4.12]],28)
    pipe(q,'bore',[[.248,FACE+.95],[.259,FACE+.95],[.259,4.1],[.248,4.1]],28)
    // The brake: ribs between two rings, open to the bore, so that half of the gas leaves sideways.
    const n=8,rib=[.262,.31,.392]
    pipe(q,'soot/dark',[[.252,3.98],[.34,3.98],[.388,4.03],[.396,4.05],[.396,4.1],[.262,4.12]],32)
    pipe(q,'soot/dark',[[.262,4.32],[.396,4.34],[.402,4.36],[.402,4.41],[.386,4.43],[.262,4.43]],32)
    for(let i=0;i<n;i++){
      const a=i*2*PI/n,r=q.at([0,0,0],[0,0,a])
      r.plate('soot/dark','z',[[rib[0],-.045],[rib[2],-.062],[rib[2],.062],[rib[0],.045]],4.08,4.36,f.lite?0:.01)
    }
    // Teeth of hard steel, worn bright, that bite into armour.
    for(let i=0;i<6;i++)q.at(O,[0,0,(i+.5)*PI/3]).hull('steel/mid','z',[[4.4,.33,0,0,0,tooth(.12,.24)],[MUZZLE,.3,0,0,0,tooth(.03,.2)]],f.lite?0:.008)
  })
  // Block between and around the chambers.
  f.hull('cast/frame','z',[[FACE+.05,X,0,.24,.62,.05],[1.7,X,0,.24,.62,.05]],.012)
  for(const [z,l] of [[1.14,.1],[1.6,.12]])band(f,z,l,.383,'cast/frame',.31)
  f.hull('steel/mid','z',[[1.12,X,-.42,.34,.22,.04],[1.4,X,-.42,.34,.22,.04]],.012)
  // Ears round the hinge pin, and the under-rib back to the block.
  for(const s of [-1,1])f.plate('cast/frame','x',[[1.5,-.3],[1.74,-.62],[1.92,-.7],[2.08,-.68],[2.2,-.54],[2.24,-.3]],X+s*.575-.09,X+s*.575+.09,.016)
  // Clamps, a yellow heat shield over each barrel, and dark ribs above and below, between them.
  band(f,2.3,.13,.386,'cast/frame',.3);band(f,3.48,.12,.368,'cast/frame',.29)
  for(const s of [-1,1]){
    const h=new Shell('z',[[2.42,hood(s,.36)],[2.62,hood(s,.49)],[3.14,hood(s,.475)],[3.36,hood(s,.4)]]),e=edges(h)
    h.piece(f,'hazard',2.42,3.36,{bevel:.018})
    for(let i=0;i<(lite?0:4);i++)h.on(f,e.up,2.72+i*.13,.5).pad('bore',[0,0,.002],.26,.06,.014,.022,.004)
    const out=s<0?e.upin:e.upout
    for(const z of [2.52,3.27])for(const u of [.2,.8])stud(h.on(f,out,z,u),0,0,0,.032)
    if(s<0&&!lite&&!own)stencil(h.on(f,out,2.9,.5),'06',[0,0,0],.17)
  }
  f.hull('cast/frame','z',[[2.34,X,.2,.14,.12,.03],[3.52,X,.2,.14,.12,.03]],.01)
  f.hull('cast/frame','z',[[2.2,X,-.27,.2,.2,.04],[3.95,X,-.25,.15,.15,.03]],.012)
  if(own){
    // A sighting rib over the valley, with a bead of bronze at the end.
    f.hull('steel/mid','z',[[2.3,X,.4,.13,.05,.01],[3.9,X,.4,.13,.05,.01]],.008);for(const z of [2.5,3.0,3.5])f.pad('cast/frame',[X,.3,z],.05,.2,.12,.01,.005)
    f.disk('brass/bronze',[X,.445,3.86],'z',.034,.05,.012,14)
  }else{
    // Work lamp and range finder between the muzzles.
    f.hull('cast/frame','z',[[3.56,X,.3,.2,.16,.04],[3.64,X,.32,.25,.22,.05],[3.98,X,.32,.25,.22,.05]],.012)
    for(const x of [-.055,.055]){f.hoop('nickel',[X+x,.33,3.985],'z',.052,.038,.04,.005,20);f.disk(x<0?'hot':'glass',[X+x,.33,3.978],'z',.039,.03,.005,18)}
    if(!lite)f.hose('rubber',[[X,.34,3.57],[X+.02,.36,3.46],[X+.03,.29,3.34],[X+.03,.285,2.9],[X+.03,.29,2.5],[X+.02,.4,2.38],[X,.42,2.24]],.022)
    eye(f,[X,.45,2.3],.85)
  }
  // Top cover: bolted to the block, it carries the next two shells under it.
  const c=new Shell('z',[[-.45,lid(.6,.47)],[-.3,lid(.68,.5)],[.92,lid(.68,.52)],[1.72,lid(.6,.5)]])
  c.piece(f,plain(own),-.45,.8,{bevel:.018}).piece(f,'cast/frame',.83,1.72,{bevel:.016})
  const g=edges(c)
  if(!lite){
    const u=c.on(f,g.up,.26,.5);u.panel(plain(own),shape(.62,.62,.08),-.03,.02,.018,.016,.007);rail(u,[0,-.36,0],.3,.075);rail(u,[0,.37,0],.3,.075)
    bolts(u,[[-.26,.26],[.26,.26],[-.26,-.26],[.26,-.26]],.02,.02);if(!own)chevrons(u,[0,0,.02],.44,.09,6)
    const v=c.on(f,g.up,1.3,.5);v.grille(O,.6,.42,5,'steel/mid',.04);for(const z of [.94,1.64])for(const u of [.12,.36,.64,.88])stud(c.on(f,g.up,z,u),0,0,0)
  }else c.on(f,g.up,1.3,.5).pad('dark',O,.6,.42,.02,.05,.004)
  // Bare steel inside, a lip at the back, and guides that keep the rims of the shells in line.
  f.pad('steel/mid',[X,.385,.26],1.2,.03,1.15,.012,.006)
  f.hull('steel/mid','z',[[-.45,X,.365,1.2,.05,.012],[-.39,X,.365,1.2,.05,.012]],.008)
  for(const s of [-1,1])f.plate('steel/mid','x',[[-.36,.1],[-.36,.4],[.9,.4],[.9,.16],[.84,.1]],X+s*.682-.01,X+s*.682+.01,.003)
  // The spine that the tray climbs, between the shells.
  f.plate('cast/frame','x',[[-.16,.38],[-.1,.28],[-.1,-.54],[.2,-.54],[.2,.28],[.26,.38]],X-.03,X+.03,.008)
  if(!lite)for(const y of [-.42,-.2,.02])f.pad('bore',[X-.031,y,.05],.09,.1,.004,.02,.001,'x')
}
const tooth=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]]
// A clamp round both barrels, in two halves that leave the bores open. `hole` is inside the wall of the barrel.
function band(f,z,l,r,mat,hole){
  if(far(f)){for(const s of [-1,1])f.pad(mat,[X,s*r*.93,z],.3,.12,l,.02,0);return}
  const n=f.lite?4:6,arc=(x,r,a,b,n)=>Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n;return [x+r*Math.cos(t),r*Math.sin(t)]})
  for(const s of [-1,1]){
    const half=[...arc(B,r,.02,PI/2-.32,n),...arc(-B,r,PI/2+.32,PI-.02,n),...arc(-B,hole,PI-.02,.02,n),...arc(B,hole,PI-.02,.02,n)]
    f.plate(mat,'z',half.map(([x,y])=>[x+X,s*y]),z-l/2,z+l/2,f.lite?0:.014)
    if(!far(f))stud(f.face([X,s*r*.93,z],'y',s),0,0,0,.034)
  }
}
// The shield over one barrel, `t` high: steep outside, and open towards the valley between the two.
const hood=(s,t)=>[[.37,-.02],[.37,t*.53],[.2,t],[-.16,t],[-.3,t*.72],[-.3,-.02]].map(([x,y])=>[X+s*(B+x),y])
const lid=(w,t)=>[[-w,.392],[-w,t-.03],[-w+.09,t+.05],[w-.09,t+.05],[w,t-.03],[w,.392]].map(([x,y])=>[x+X,y])

// ---- the loader, drawn as it stands when the tray is up
const low=f=>f.at([X,-DEEP,-BACK])
function tray(f){
  if(far(f)){f.pad('steel/mid',[0,-.3,.1],1.1,.1,.7,0,0);return}
  const half=[[.62,-.15],[.585,-.21],[.485,-.274],[.385,-.292],[.285,-.274],[.2,-.22],[.14,-.2],[.12,-.31]],foot=[[.2,-.378],[.52,-.378],[.62,-.28]]
  // Two saddles under each shell, on skids and a middle beam.
  const saddle=[...half,...half.map(([x,y])=>[-x,y]).reverse(),...foot.map(([x,y])=>[-x,y]).reverse(),...foot]
  for(const z of [-.15,.35])f.plate('steel/mid','z',saddle,z-.03,z+.03,.008)
  if(!f.lite)for(const s of [-1,1])f.hull('cast/frame','z',[[-.3,s*.385,-.365,.2,.06,.012],[.41,s*.385,-.365,.2,.06,.012]],.008)
  // The fork that grips the spine, and the fixed half of the slide.
  for(const s of [-1,1]){
    f.plate('steel/mid','x',[[-.07,-.3],[-.07,.2],[-.03,.25],[.13,.25],[.17,.2],[.17,-.3]],s*.045-.0125,s*.045+.0125,f.lite?0:.004)
    if(!f.lite)f.hull('cast/frame','z',[[-.38,s*.0925,-.32,.062,.07,.012],[.4,s*.0925,-.32,.062,.07,.012]],.008);f.pad('dark',[s*.0925,-.272,.01],.055,.036,.76,.006,.003)
  }
  if(!f.lite)for(const y of [-.18,.14])for(const s of [-1,1])f.disk('nickel',[s*.062,y,.05],'x',.034,.014,.004,14)
}
function slide(f){
  for(const s of [-1,1])f.pad('nickel',[s*.0925,-.24,.015],.042,.034,.74,.006,.003)
}
function rammer(f){
  if(far(f)){f.pad('cast/frame',[0,0,-.35],1.0,.2,.04,0,0);return}
  for(const s of [-1,1]){
    f.disk('cast/frame',[s*.385,0,-.35],'z',.15,.04,.01,20);f.disk('rubber',[s*.385,0,-.324],'z',.12,.016,.004,20)
    f.pad('cast/frame',[s*.0925,-.205,-.343],.055,.034,.08,.008,.004)
    f.plate('steel/mid','z',[[.07,-.215],[.14,-.215],[.4,-.12],[.34,.09],[.27,.05],[.07,-.15]].map(([x,y])=>[s*x,y]),-.386,-.36,.006)
  }
}

// ---- ammunition
// One shell, base at the origin, along +z. Also for the ones that fly through the air.
export function shell(f,{fired=false}={}){
  if(far(f)){f.turn('brass/bore',O,'z',[[.02,0],[.286,0],[.286,.05],[.25,.06],[.25,.7],[.1,.8]],8);return}
  const g=fine(f),n=f.lite?12:32
  g.turn('brass/bore',O,'z',[[.02,.014],[.19,.014],[.2,0],[.24,0],[.286,.012],[.286,.045],[.25,.06],[.25,.085],[.258,.11],[.256,.68],...fired?[[.246,.7],[.236,.7],[.236,.1]]:[[.25,.7]]],n)
  f.disk('nickel',[0,0,.008],'z',.075,.024,.004,20)
  if(fired){pipe(g,'soot/dark',[[.24,.58],[.2615,.6],[.2615,.705],[.24,.705]],n);return}
  g.turn('steel/mid',O,'z',[[.1,.6],[.249,.69],[.249,.76],[.22,.8],[.05,SHELL[1]]],n)
  // Painted band: a live round.
  pipe(g,'ink',[[.25,.47],[.2625,.47],[.2625,.55],[.25,.55]],n)
}
function extractor(f){
  f.pad('nickel',[X,0,FACE+.03],.24,.16,.05,.03,.008);f.pad('nickel',[X,0,FACE+.012],.1,.52,.03,.02,.006)
}
