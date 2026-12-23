// The breach cannon: two half-metre barrels that break open like a shotgun.
// The cradle sits on the arm. The action (breech, side walls, barrels) recoils in it on two cylinders. The
// barrels turn down about the hinge, and the top cover, which is bolted to them, lifts the next two shells
// out of the magazine with it, in line with the open chambers. A rammer then pushes them home.
import {breach as numbers} from './numbers.js'
import {PI, O, shape, Shell, slab, edges, smith, shoe, handle, umbilical, eye, cylinder, ringOf, bolts, rail, plaque, stud, stencil, chevrons, counter, shutter, rails, pipe, LAMP, far} from './gunsmith.js'

// Middle of the gun, half the distance between the bores, and where things are along it.
const X=-1.26,B=.385,HINGE=[X,-.5,1.98],FACE=1.02,MUZZLE=4.52,SHELL=[-.31,.82]
const sides=(f,draw)=>{for(const s of [-1,1])draw(f.at([X+s*B,0,0]),s)}
const RAM=FACE-.012-SHELL[0]

export default smith(numbers,{
  muzzle:[[X-B,0,MUZZLE],[X+B,0,MUZZLE]],
  chambers:[[X-B,0,FACE],[X+B,0,FACE]],
  casing:{part:'barrels',draw:f=>shell(f,{fired:true})},
  joints:{
    action:{at:[X,0,0],move:{z:{recoil:-.36}}},
    barrels:{parent:'action',at:HINGE,turn:{x:{open:.6}}},
    shells:{parent:'barrels',at:[X,0,SHELL[0]],move:{z:{load:RAM}}},
    extractor:{parent:'barrels',at:[X,0,FACE],move:{z:{case:-.17,load:.17}}},
    latch:{parent:'action',at:[X-.86,.12,.9],turn:{x:{open:-1.1}}},
    counter:{parent:'action',at:[X-.72,.5,.2],move:{z:{used:-LAMP}}}
  },
  parts:{
    body:{draw:cradle,hit:[{box:[[X,-.72,-.1],[1.6,.95,2]]},{box:[[X,-.72,1.3],[1.1,.5,1.2]]}]},
    action:{joint:'action',draw:action,hit:[{box:[[X,-.02,.75],[1.75,1.05,2.6]]}]},
    barrels:{joint:'barrels',draw:barrels,hit:[{box:[[X,.02,3.25],[1.6,.9,2.6]]}]},
    shells:{joint:'shells',draw:shells},
    extractor:{joint:'extractor',draw:extractor},
    latch:{joint:'latch',draw:latch},
    counter:{joint:'counter',draw:f=>shutter(strip(f),6)}
  }
})

// ---- what stays on the arm
function cradle(f,fit){
  shoe(f,-.31)
  // Yoke: the neck runs down on both sides of the lower claws into the trough.
  f.plate('cast/frame','x',[[-.44,.16],[-.52,.08],[-.98,-.2],[-.98,-.66],[-.46,-.66],[-.42,-.2],[.42,-.2],[.46,-.66],[1.42,-.66],[1.42,-.4],[.92,-.2],[.56,.08],[.48,.16]],-.4,-.3,.018)
  if(!far(f)){
    for(const [z,y] of [[-.86,-.3],[-.86,-.54],[-.58,-.54],[.6,-.54],[1.28,-.54],[1.0,-.36]])stud(f.face([-.3,y,z],'x'),0,0,0,.03)
    f.plate('steel/mid','x',[[-.9,-.28],[-.62,-.06],[-.62,-.44]],-.312,-.272,.008);f.plate('steel/mid','x',[[.62,-.44],[.62,-.02],[1.1,-.4]],-.312,-.272,.008)
  }
  // Trough with bronze slides, and an outer guide rail that holds the action down.
  for(const s of [-1,1])f.hull('cast/frame','z',[[-1.02,X+s*.73,-.62,.22,.13,.04],[-.92,X+s*.745,-.62,.26,.15,.04],[1.36,X+s*.745,-.62,.26,.15,.04],[1.46,X+s*.73,-.62,.22,.13,.04]],.014)
  f.hull('cast/frame','z',[[.6,X,-.63,1.3,.12,.03],[1.4,X,-.63,1.3,.12,.03]],.012);f.hull('cast/frame','z',[[-.98,X,-.63,1.3,.12,.03],[-.42,X,-.63,1.3,.12,.03]],.012)
  for(const x of [X-.66,X+.66])f.pad('copper/bronze',[x,-.538,.2],.12,.03,2.2,.012,.006)
  f.hull('steel/mid','z',[[-.94,X-.905,-.48,.09,.36,.03],[1.38,X-.905,-.48,.09,.36,.03]],.012)
  if(!far(f))for(let i=0;i<9;i++)stud(f.face([X-.95,-.42,-.8+i*.26],'x',-1),0,0,0,.026)
  // Deep magazine: ten more shells, in pairs. The slots show their brass.
  const m=new Shell('y',[[-1.52,shape(1.08,1.2,.12).map(([x,z])=>[x+X,z-.3])],[-1.4,shape(1.3,1.42,.14).map(([x,z])=>[x+X,z-.28])],[-.86,shape(1.36,1.5,.14).map(([x,z])=>[x+X,z-.26])],[-.8,shape(1.36,1.5,.14).map(([x,z])=>[x+X,z-.26])]])
  m.piece(f,'cast/frame',-1.52,-1.37,{bevel:.02}).piece(f,'hazard',-1.35,-.86,{bevel:.022})
  f.border('cast/frame',shape(1.32,1.46,.13).map(([x,z])=>[x+X,z-.26]),-.85,-.655,.1,.012,'y')
  const o=f.face([X-.672,-1.08,-.26],'x',-1)
  o.border('steel/mid',shape(1.0,.42,.09),-.03,.028,.05,.01);o.pad('bore',[0,0,-.012],.92,.36,.03,.05,.004)
  for(let j=0;j<2;j++)o.at([0,-.09+j*.185,.005],[0,PI/2,0]).disk('brass/bronze',O,'z',.074,.8,.01,18)
  if(!far(f)){
    for(const x of [-.26,.26])o.pad('steel/mid',[x,0,.035],.045,.42,.03,.01,.005)
    bolts(o,[[-.56,.17],[.56,.17],[-.56,-.17],[.56,-.17]],.004,.024)
    const r=f.face([X,-1.02,-1.0],'z',-1);r.at([0,0,0],[.02,0,0]).grille([0,-.02,-.0],.78,.3,5,'steel/mid',.05);bolts(r,[[-.5,.12],[.5,.12],[-.5,-.2],[.5,-.2]],.0,.026)
    f.hull('steel/mid','z',[[-.9,X,-1.55,.5,.08,.02],[.3,X,-1.55,.5,.08,.02]],.01);for(let i=0;i<5;i++)stud(f.face([X-.14+(i%2)*.28,-1.592,-.78+i*.24],'y',-1),0,0,0,.026)
  }
  // The next pair waits right under the well.
  if(!f.lite)sides(f,q=>shell(q.at([0,-.575,SHELL[0]+.02])))
  // Recoil cylinders under the barrels. Their rods belong to the action.
  for(const s of [-1,1]){
    cylinder(f,[X+s*.36,-.86,.56],[X+s*.36,-.86,1.5],.135)
    f.hull('cast/frame','z',[[.62,X+s*.36,-.78,.36,.34,.05],[.78,X+s*.36,-.78,.36,.34,.05]],.012);f.hull('cast/frame','z',[[1.24,X+s*.36,-.77,.35,.3,.05],[1.36,X+s*.36,-.77,.35,.3,.05]],.012)
  }
  // Stops behind the action: two springs with rubber heads.
  f.hull('cast/frame','z',[[-1.12,X,-.52,1.3,.3,.06],[-1.0,X,-.52,1.36,.34,.06]],.014)
  for(const s of [-1,1]){
    const q=f.at([X+s*.46,-.36,0]);q.disk('cast/frame',[0,-.02,-1.05],'z',.13,.16,.016,24)
    if(!far(f))for(let i=0;i<2;i++)q.disk('steel/mid',[0,0,-.955+i*.035],'z',.1-.012*(i%2),.024,.007,24)
  }
  if(!far(f)){
    // Oil line along the outer rail, in clips.
    f.hose('copper/bronze',[[X-.99,-.62,-.9],[X-.985,-.6,-.4],[X-.985,-.6,.5],[X-.96,-.66,.9],[X-.7,-.84,1.0],[X-.53,-.88,1.12]],.02)
    for(const z of [-.7,-.1,.5])f.pad('cast/frame',[X-.965,-.6,z],.07,.08,.05,.012,.004)
    plaque(f.face([X-.952,-.56,1.06],'x',-1),[0,0,0],.26,.14)
  }
  umbilical(f,fit,[-.36,-.64,-.76])
  if(fit)handle(f,fit,-.36)
}

// ---- what slides back with a shot
const WALL=[[-.55,-.48],[-.55,.24],[-.4,.38],[.78,.38],[1.0,.22],[1.6,.22],[1.78,.04],[2.1,-.3],[2.16,-.46],[2.1,-.66],[1.9,-.72],[1.74,-.6],[1.68,-.48]]
// Where the lamps are: on the shoulder of the outer wall, facing up and out.
const strip=f=>f.face([X-.8,.47,.14],'x',-1).at(O,[-PI/4,0,0])
function action(f){
  for(const [a,b] of [[X+.77,X+.822],[X-.822,X-.77]])f.plate('steel/mid','x',WALL,a,b,.012)
  // Standing breech with the firing pins, and the rear wall.
  f.hull('steel/mid','z',[[.78,X,-.05,1.52,.78,.06],[.995,X,-.05,1.52,.78,.06]],.014)
  sides(f,q=>{q.disk('nickel',[0,0,1.0],'z',.1,.02,.005,24);q.disk('dark',[0,0,1.012],'z',.032,.02,.004,14);if(!f.lite)q.hoop('dark',[0,0,.998],'z',.27,.235,.012,.003,30)})
  f.hull('cast/frame','z',[[-.55,X,-.1,1.5,.66,.06],[-.46,X,-.1,1.52,.68,.06]],.014)
  const r=f.face([X,-.1,-.55],'z',-1)
  r.panel('hazard',shape(1.02,.5,.1),-.02,.05,.022,.03,.012);bolts(r,[[-.42,.16],[.42,.16],[-.42,-.16],[.42,-.16],[-.64,.2],[.64,.2],[-.64,-.2],[.64,-.2]],.05,.026)
  if(!far(f)){stencil(r,'BREACH',[0,.03,.05],.15);chevrons(r,[0,-.15,.05],.6,.07,8);rail(r.at([-.0,0,0]),[0,.2,.05],.4,.08)}
  // Hinge: a pin as thick as a barrel is wide, in bossed ears.
  f.disk('nickel',HINGE,'x',.13,1.86,.02,32)
  for(const s of [-1,1]){
    const h=f.face([X+s*.86,HINGE[1],HINGE[2]],'x',s);h.disk('cast/frame',O,'z',.25,.09,.02,30);ringOf(h,[0,0,.045],.195,8,.024,.2)
    h.disk('steel/mid',[0,0,.07],'z',.15,.05,.016,30);h.disk('dark',[0,0,.1],'z',.07,.03,.008,6)
  }
  // Foot of the recoil rods.
  f.hull('cast/frame','z',[[1.9,X,-.8,1.2,.34,.06],[2.06,X,-.8,1.2,.34,.06]],.014);f.hull('cast/frame','y',[[-.72,X,1.98,1.3,.2,.04],[-.62,X,1.98,1.5,.24,.04]],.01)
  for(const s of [-1,1]){f.link('chrome',[X+s*.36,-.86,1.16],[X+s*.36,-.86,2.0],.078,.008,26);f.disk('steel/mid',[X+s*.36,-.86,2.09],'z',.12,.07,.012,6)}
  // Outer armour: one big slab with the number, a dark one round the hinge.
  const o=f.face([X-.905,0,0],'x',-1).at([.2,0,0])
  slab(o,'hazard',[[-.72,-.4],[-.72,.2],[-.56,.36],[.5,.36],[.72,.14],[.72,-.22],[.54,-.4]],{t:.075,c:.03,b:.008})
  stencil(o,'06',[-.33,-.04,0],.44);bolts(o,[[-.64,-.32],[-.64,.14],[.44,.28],[.62,-.18],[.48,-.33],[-.5,.29]],0,.026)
  if(!far(f)){
    stencil(o,'BREACH',[.31,.14,0],.105);chevrons(o,[.31,.02,0],.5,.045,9);plaque(o,[.2,-.17,0],.22,.13)
  }
  const d=f.face([X-.9,0,0],'x',-1);slab(d,'cast/frame',[[1.02,-.38],[1.02,.1],[1.12,.18],[1.56,.18],[1.72,0],[1.72,-.3],[1.62,-.38]],{t:.07,c:.026,b:.007})
  if(!far(f)){d.grille([1.34,-.08,0],.42,.3,4,'steel/mid',.04);bolts(d,[[1.1,-.3],[1.1,.1],[1.62,-.3]],0,.024)}
  // Counter on the shoulder of the outer wall, where both pilots see it.
  const c=strip(f);counter(c,6);rails(c,6)
  f.hull('cast/frame','z',[[-.5,X-.76,.36,.16,.14,.03],[.78,X-.76,.36,.16,.14,.03]],.01)
  // Inner wall: plain, with stiffeners.
  if(!far(f)){const i=f.face([X+.822,0,0],'x').flip(-1);for(const z of [.62,1.24,1.6])i.pad('cast/frame',[z,-.14,.006],.06,.5,.03,.012,.005);bolts(i,[[1.42,.12],[.9,.12],[1.42,-.3],[.9,-.3]],0,.024)}
}
// The lever that lets go of the barrels. It swings forward as they open.
function latch(f){
  const q=f.face([X-.9,.12,.9],'x',-1)
  q.disk('cast/frame',[0,0,.02],'z',.1,.09,.014,26);q.disk('nickel',[0,0,.075],'z',.05,.04,.01,6)
  q.hull('steel/mid','y',[[-.02,0,.05,.08,.045,.012],[.3,.02,.06,.05,.04,.012]],.008);q.disk('hazard',[.02,.33,.06],'y',.045,.1,.014,16)
}

// ---- what breaks open
function barrels(f){
  const lite=far(f),rings=(list,base)=>f.lite?[]:list.flatMap(([z,l,r])=>[[base,z-l/2],[r,z-l/2+.004],[r,z+l/2-.004],[base,z+l/2]])
  sides(f,(q,s)=>{
    // One turned piece, open from the chamber to the muzzle.
    pipe(q,'steel/mid',[[.256,FACE+.92],[.262,FACE+.02],[.282,FACE],[.372,FACE],[.38,FACE+.02],[.38,1.72],[.352,1.78],...rings([[1.86,.07,.374],[2.02,.05,.368]],.35),[.345,2.5],[.33,3.3],...rings([[3.66,.05,.35],[3.8,.05,.348],[3.94,.05,.346]],.326),[.322,4.0],[.322,4.12],[.256,4.12]],32)
    pipe(q,'bore',[[.248,FACE+.95],[.259,FACE+.95],[.259,4.1],[.248,4.1]],28)
    // The brake: ribs between two rings, open to the bore, so that half of the gas leaves sideways.
    const n=8,rib=[.262,.31,.392]
    pipe(q,'soot/dark',[[.252,3.98],[.34,3.98],[.388,4.03],[.396,4.05],[.396,4.1],[.262,4.12]],32)
    pipe(q,'soot/dark',[[.262,4.32],[.396,4.34],[.402,4.36],[.402,4.41],[.386,4.43],[.262,4.43]],32)
    for(let i=0;i<n;i++){
      const a=i*2*PI/n,r=q.at([0,0,0],[0,0,a]),t=q.at([0,0,0],[0,0,a+PI/n])
      r.plate('soot/dark','z',[[rib[0],-.045],[rib[2],-.062],[rib[2],.062],[rib[0],.045]],4.08,4.36,.01)
      // Teeth of hard steel, worn bright, that bite into armour.
      t.hull('steel/mid','z',[[4.42,.33,0,.118,.17,.02],[4.5,.33,0,.112,.158,.02],[MUZZLE-.02,.322,0,.05,.085,.012]],.01)
    }
  })
  // Block between and around the chambers.
  f.hull('cast/frame','z',[[FACE+.05,X,0,.5,.62,.05],[1.7,X,0,.5,.62,.05]],.012)
  for(const [z,l] of [[1.14,.1],[1.6,.12]])band(f,z,l,.4,'cast/frame')
  f.hull('steel/mid','z',[[1.12,X,-.42,.34,.22,.04],[1.4,X,-.42,.34,.22,.04]],.012)
  // Ears round the hinge pin, and the under-rib back to the block.
  for(const s of [-1,1])f.plate('cast/frame','x',[[1.5,-.3],[1.74,-.62],[1.92,-.7],[2.08,-.68],[2.2,-.54],[2.24,-.3]],X+s*.575-.09,X+s*.575+.09,.016)
  // Clamps, the yellow heat shield over both barrels, and the rib under them.
  band(f,2.3,.13,.386,'cast/frame');band(f,3.48,.12,.368,'cast/frame')
  const h=new Shell('z',[[2.42,hood(.74,.32)],[2.62,hood(.77,.485)],[3.14,hood(.755,.47)],[3.36,hood(.71,.42)]])
  h.piece(f,'hazard',2.42,3.36,{bevel:.02})
  const e=edges(h)
  for(let i=0;i<(lite?0:5);i++)h.on(f,e.up,2.66+i*.12,.5).pad('bore',[0,0,.002],.56,.055,.014,.022,.004)
  for(const k of [e.upout,e.upin]){for(const z of [2.52,3.27])for(const u of [.25,.75])stud(h.on(f,k,z,u),0,0,0)}
  if(!lite)stencil(h.on(f,e.upin,2.9,.5),'06',[0,0,0],.17)
  f.hull('cast/frame','z',[[2.2,X,-.27,.2,.2,.04],[3.95,X,-.25,.15,.15,.03]],.012)
  // Work lamp and range finder between the muzzles.
  f.hull('cast/frame','z',[[3.56,X,.3,.2,.16,.04],[3.64,X,.32,.25,.22,.05],[3.98,X,.32,.25,.22,.05]],.012)
  for(const x of [-.055,.055]){f.hoop('nickel',[X+x,.33,3.985],'z',.052,.038,.04,.005,20);f.disk(x<0?'hot':'glass',[X+x,.33,3.978],'z',.039,.03,.005,18)}
  if(!lite)f.hose('rubber',[[X,.32,3.57],[X+.02,.36,3.46],[X+.06,.49,3.3],[X+.06,.5,2.5],[X+.05,.47,2.34],[X,.4,2.2]],.018)
  eye(f,[X,.45,2.3],.85)
  // Top cover: bolted to the block, it carries the next two shells under it.
  const c=new Shell('z',[[-.45,lid(.6,.47)],[-.3,lid(.68,.5)],[.92,lid(.68,.52)],[1.72,lid(.6,.5)]])
  c.piece(f,'hazard',-.45,.8,{bevel:.018}).piece(f,'cast/frame',.83,1.72,{bevel:.016})
  const g=edges(c)
  if(!lite){
    const u=c.on(f,g.up,.26,.5);u.panel('hazard',shape(.62,.62,.08),-.03,.02,.018,.016,.007);rail(u,[0,-.36,0],.3,.075);rail(u,[0,.37,0],.3,.075)
    bolts(u,[[-.26,.26],[.26,.26],[-.26,-.26],[.26,-.26]],.02,.02);chevrons(u,[0,0,.02],.44,.09,6)
    const v=c.on(f,g.up,1.3,.5);v.grille(O,.6,.42,5,'steel/mid',.04);for(const z of [.94,1.64])for(const u of [.12,.36,.64,.88])stud(c.on(f,g.up,z,u),0,0,0)
  }else c.on(f,g.up,1.3,.5).pad('dark',O,.6,.42,.02,.05,.004)
  // Rails under the cover that hold the shells by their rims.
  for(const x of [-.66,-.0,.66])f.hull('steel/mid','z',[[-.36,X+x,.33,.05,.2,.012],[.9,X+x,.33,.05,.2,.012]],.008)
}
// Outline of a clamp round both barrels.
function band(f,z,l,r,mat){
  const p=[];for(let i=0;i<=6;i++){const a=-PI/2+.32+i*(PI-.64)/6;p.push([B+r*Math.cos(a),r*Math.sin(a)])}
  f.plate(mat,'z',[...p,...p.map(([x,y])=>[-x,y]).reverse()].map(([x,y])=>[x+X,y]),z-l/2,z+l/2,.014)
  if(!far(f))for(const s of [-1,1])stud(f.face([X,s*r*.93,z],'y',s),0,0,0,.034)
}
const hood=(w,t)=>[[-w,-.02],[-w,t*.52],[-w*.66,t],[w*.66,t],[w,t*.52],[w,-.02],[w*.9,-.02],[-w*.9,-.02]].map(([x,y])=>[x+X,y])
const lid=(w,t)=>[[-w,.392],[-w,t-.03],[-w+.09,t+.05],[w-.09,t+.05],[w,t-.03],[w,.392]].map(([x,y])=>[x+X,y])

// ---- ammunition
// One shell, base at the origin, along +z. Also for the ones that fly through the air.
export function shell(f,{fired=false}={}){
  f.turn('brass/bronze',O,'z',[[.02,.0],[.24,0],[.286,.012],[.286,.045],[.25,.06],[.25,.085],[.258,.11],[.256,.68],...fired?[[.246,.7],[.236,.7],[.236,.1]]:[[.25,.7]]],far(f)?10:30)
  f.disk('nickel',[0,0,-.002],'z',.075,.012,.003,22);if(!f.lite)f.hoop('soot/dark',[0,0,.0],'z',.12,.1,.008,.002,28)
  if(!fired)f.turn('steel/mid',O,'z',[[.1,.6],[.249,.69],[.249,.76],[.22,.8],[.05,SHELL[1]]],far(f)?10:32)
}
function shells(f){sides(f,q=>shell(q.at([0,0,SHELL[0]])))}
function extractor(f){
  f.pad('nickel',[X,0,FACE+.03],.24,.16,.05,.03,.008);f.pad('nickel',[X,0,FACE+.012],.1,.52,.03,.02,.006)
}
