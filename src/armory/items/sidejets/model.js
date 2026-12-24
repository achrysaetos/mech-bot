// Side thrusters: one pressure chamber across the back, with a pair of slot nozzles at each end. The engine lies on two
// rails. When it fires to one side it slams to the other, and the buffers hand the kick to the mech. Steel gills shut
// the mouths until then. Metres, in the frame of the seat: +y up, +z ahead, the plate on the back at z = 0.
//   chamber > burst valve > gimbal ring > two slots > gills
import {O, PI, shape, pipe, stud, ringOf, bolts, plaque, stencil, far} from '../../../arsenal/gunsmith.js'
import {loft, smoothShade} from '../../../../geometry-quality-kit/procedural-mesh.js'
import {bracket} from '../bracket.js'

// The middle of the chamber, how far out the mouths and the hinges of the gills are, and how far the engine slides.
export const CORE=[0,.42,-.98],MOUTH={out:1.72,wide:1.16,high:.4,apart:.235},HINGE={out:1.74,up:.5},SLIDE=.2,GILL=1.92
// Where the frame behind it stands on each back.
const FOOT={kestrel:[-.215,.785],broadside:[-.4,.3],thunderhead:[-2.2,.3],longreach:[-1,.4],stiletto:[-.4,1.7]}
export const paint={
  skin:[0x74776f,.26,.55],'band/light':[0x8f571f,.2,.58],'cast/frame':[0x3a3b3f,.55,.56],
  'bell/mid':[0x66676b,.8,.42],'straw/bronze':[0x5f5348,.76,.46],'blue/mid':[0x41434c,.76,.46],'copper/bronze':[0x6a4030,.8,.42],'burnt/dark':[0x1b1a1b,.5,.7],'ember/glass':[0x35150a,.1,.7,0xff5a1a,.6]
}
// A flat duct along z, open all the way through: a closed outline of [z, width, height] from the outside in.
function duct(f,mat,list,c=.3){
  const rows=Array.from({length:8},(_,k)=>list.map(([z,w,h])=>[...shape(w,h,h*c)[k],z]))
  const m=loft(rows,{closeU:true,closeV:true});smoothShade(m,24).shading.edge=.03
  return f.add(mat,m,'race')
}
// Looking out along the jet on the side s: +z is outward, +y stays up.
const outward=(f,s)=>f.at(CORE).face(O,'x',s)

// The plate, the two rails with their end stops, and the buffers. It never moves.
export function cradle(f){
  const [,y,z]=CORE,lite=far(f)
  bracket(f,FOOT)
  f.plate('cast/frame','z',[[-.62,-.38],[-.76,-.2],[-.76,1.02],[-.6,1.2],[.6,1.2],[.76,1.02],[.76,-.2],[.62,-.38]],-.17,.02,.025)
  if(lite){f.hull('cast/frame','z',[[-.72,0,y,2.3,.3,.05],[-.15,0,y,1.24,1.2,.18]],0);return}
  f.hull('steel/mid','z',[[-.36,0,y,1.1,1.02,.16],[-.15,0,y,1.24,1.2,.18]],.02)
  for(const k of [-1,1]){
    // A rail lies in two saddles, which stand on the plate.
    const Y=y+k*.5,Zr=-.52
    f.link('chrome',[-1.12,Y,Zr],[1.12,Y,Zr],.062,.008,24)
    for(const s of [-1,1]){
      f.plate('cast/frame','x',[[Zr-.13,Y-.12],[Zr-.13,Y+.12],[Zr+.12,Y+.14],[-.13,Y+.09],[-.13,Y-.09],[Zr+.12,Y-.14]],s>0?.98:-1.14,s>0?1.14:-.98,.02)
      f.hull('cast/frame','z',[[-.3,s*.86,Y,.54,.16,.04],[-.14,s*.8,Y,.68,.2,.05]],.014)
      f.disk('nickel',[s*1.15,Y,Zr],'x',.085,.04,.01,6)
      if(!lite)stud(f.face([s*1.06,Y+k*.13,Zr+.02],'y',k),0,0,0,.034)
      // The buffer: a stack of dished springs between the saddle and the shoe of the engine.
      for(let i=0;i<(lite?0:f.lite?3:7);i++)f.disk(i%2?'steel/mid':'dark',[s*(.93-i*(f.lite?.085:.036)),Y,Zr],'x',.115,f.lite?.05:.026,.006,24)
    }
  }
  {const g=f.face([0,0,-.17],'z',-1);bolts(g,[[-.67,-.14],[.67,-.14],[-.67,.42],[.67,.42],[-.67,.96],[.67,.96]],0,.045)}
}
// What slides: the shoes, the chamber, and a nozzle block at each end.
export function block(f){
  const c=f.at(CORE),lite=far(f)
  // The chamber is a forged barrel with thick ends. It holds the charge of one kick.
  const r=.44
  if(lite){
    c.turn('skin',O,'x',[[.02,-.66],[r,-.5],[r,.5],[.02,.66]],10)
    for(const s of [-1,1])for(const v of [-1,1])outward(f,s).hull('burnt/dark','z',[[.5,0,v*.16,.4,.2,.05],[1.1,0,v*.25,1.0,.4,.08],[MOUTH.out,0,v*.27,1.24,.48,.08]],0)
    return
  }
  c.turn('skin',O,'x',[[.02,-.66],[.3,-.65],[r-.05,-.58],[r,-.48],[r,.48],[r-.05,.58],[.3,.65],[.02,.66]],48)
  for(const s of [-1,1]){
    c.disk('cast/frame',[s*.5,0,0],'x',r+.045,.13,.02,48)
    if(!lite)ringOf(c.face([s*.566,0,0],'x',s),O,r-.005,20,.022,.1)
    c.disk('band/light',[s*.35,0,0],'x',r+.006,.07,.004,48)
    // The shoes ride on the rails.
    for(const k of [-1,1])c.hull('cast/frame','z',[[-.02,s*.42,k*.44,.26,.2,.04],[.4,s*.42,k*.5,.26,.26,.05],[.58,s*.42,k*.5,.2,.2,.04]],.018)
  }
  stencil(c.at([0,-.03,-r-.001],[0,PI,0]),'15',O,.32)
  // The valve on top: a hand wheel to bleed it, and the line that fills it from the mech.
  c.disk('cast/frame',[0,r+.03,0],'y',.17,.14,.02,32);c.disk('steel/mid',[0,r+.13,0],'y',.1,.12,.014,24)
  if(!lite){
    c.hoop('band/light',[0,r+.22,0],'y',.17,.13,.035,.01,32);for(const [a,h] of [[0,.025],[PI/2,.021]])c.at([0,r+.22,0],[0,a,0]).pad('steel/mid',O,.29,h,.035,.006,.004)
    c.hose('rubber',[[-.12,r+.08,.02],[-.24,r+.12,.12],[-.27,r+.06,.42],[-.26,.26,.66]],.05);c.link('copper/bronze',[-.13,r+.08,.02],[-.2,r+.105,.075],.066,.008,18)
    plaque(c.at([0,.27,-r+.075],[-.62,PI,0]),O,.22,.12)
  }
  for(const s of [-1,1])nozzles(outward(f,s))
}
function nozzles(e){
  const lite=far(e),{out:X,wide:W,high:H,apart}=MOUTH
  // Burst valve and gimbal ring on the end of the chamber.
  pipe(e,'cast/frame',[[.26,.6],[.4,.6],[.43,.64],[.43,.74],[.4,.78],[.26,.78]],44)
  pipe(e,'copper/bronze',[[.24,.77],[.335,.77],[.335,.82],[.24,.82]],44)
  if(!lite)ringOf(e,[0,0,.78],.375,16,.02,.1)
  e.hull('steel/mid','z',[[.72,0,0,.66,.46,.12],[.94,0,0,.62,.52,.1]],.014)
  for(const v of [-1,1]){
    const q=e.at([0,v*apart*.84,0],[-v*.045,0,0]),l=X-.9
    const ring=(m,a,b,[w,h],[u,k],t=.03)=>duct(q,m,[[.9+a*l,w+t,h+t],[.9+b*l,u+t,k+t],[.9+b*l,u,k],[.9+a*l,w,h]])
    const at=t=>[.44+(W-.44)*(1-(1-t)**1.7),.12+(H-.12)*(1-(1-t)**1.5)]
    ring('bell/mid',0,.34,at(0),at(.34));ring('straw/bronze',.33,.55,at(.33),at(.55));ring('blue/mid',.54,.76,at(.54),at(.76));ring('burnt/dark',.75,.99,at(.75),at(.99),.034)
    for(const t of [.3,.55,.8]){const [w,h]=at(t);duct(q,t>.7?'burnt/dark':'cast/frame',[[.9+t*l-.022,w+.075,h+.075],[.9+t*l+.022,w+.075,h+.075],[.9+t*l+.022,w+.02,h+.02],[.9+t*l-.022,w+.02,h+.02]])}
    // A thick lip, and what glows at the end of the throat.
    duct(q,'burnt/dark',[[X-.07,W+.07,H+.07],[X-.02,W+.1,H+.1],[X+.02,W+.07,H+.07],[X+.02,W-.02,H-.02],[X-.07,W-.02,H-.02]])
    q.plate('ember/glass','z',shape(.4,.1,.03),.9,.915,.003)
    if(lite)continue
    // Two vanes in each slot keep the jet straight.
    for(const x of [-.2,.2])q.plate('burnt/dark','x',[[1.0,-.09],[1.0,.09],[X-.1,H*.47],[X-.1,-H*.47]],x-.012,x+.012,.004)
  }
  // Two rams on each side lean the pair a little.
  if(!lite)for(const x of [-1,1])for(const v of [-1,1]){e.link('frame',[x*.38,v*.2,.68],[x*.42,v*.24,.95],.04,.008,16);e.link('chrome',[x*.42,v*.24,.93],[x*.475,v*.27,1.2],.024,.004,12)}
  // The hinge beams of the gills.
  for(const v of [-1,1]){
    e.hull('cast/frame','z',[[1.06,0,v*.42,.5,.09,.03],[1.5,0,v*.5,1.0,.11,.03],[HINGE.out,0,v*HINGE.up,1.1,.11,.03]],.012)
    if(!lite)for(const x of [-.46,0,.46])e.disk('steel/mid',[x,v*HINGE.up,HINGE.out+.02],'x',.062,.13,.012,20)
  }
}
// One gill, drawn shut over its half of the mouth. `v` is 1 for the upper one.
export function gill(f,s,v){
  const e=outward(f,s).at([0,v*HINGE.up,HINGE.out+.02]),lite=far(f),h=HINGE.up-.012
  if(lite){e.plate('cast/frame','z',[[-.56,-v*.01],[.56,-v*.01],[.5,-v*h],[-.5,-v*h]],0,.1,0);return}
  e.disk('steel/mid',O,'x',.045,1.16,.008,20)
  for(const x of [-.23,.23])e.disk('cast/frame',[x,0,0],'x',.066,.28,.012,20)
  const g=e.flip(1).at(O,[0,0,v>0?0:PI])
  // A heavy plate, thick in the middle, with cut corners towards the tips.
  g.hull('cast/frame','z',[[-.005,0,-h/2,1.14,h-.03,.05],[.05,0,-h/2,1.18,h,.06],[.1,0,-h/2,1.04,h-.11,.05]],.014)
  g.plate('skin','z',[[-.45,-.1],[.45,-.1],[.45,-h+.17],[.36,-h+.085],[-.36,-h+.085],[-.45,-h+.17]],.095,.135,.014)
  if(lite)return
  for(const x of [-.5,.5])g.pad('steel/mid',[x,-h/2,.1],.05,h-.12,.05,.012,.006)
  bolts(g,[[-.39,-.15],[.39,-.15],[-.33,-h+.14],[.33,-h+.14]],.135,.02)
  // Baked on the inside.
  g.pad('burnt/dark',[0,-h/2,-.008],1.0,h-.1,.012,.05,.003)
}
