// What a rack hangs from: a master link that gathers its four slings, and the hook with its overhaul ball
// that carries the link. Metres, +y up. The slings meet at the origin.
import {defineMech} from '../mech/blueprint.js'
import {O, PI} from '../mech/forge.js'
import {loft, recalcNormals, smoothShade} from '../../geometry-quality-kit/procedural-mesh.js'
import {CatmullRomCurve3, Vector3} from 'three'
import {FINISHES} from './stand.js'

export const ROPE=3.9          // metres above the origin at which the rope leaves the socket
export const BOWL=1.03         // and at which a crane's own hook has its origin when the ring lies in it
// A bar bent in the plane x = 0 through points of [y,z,radius], round all along.
function forged(f,mat,points){
  const curve=new CatmullRomCurve3(points.map(([y,z,r])=>new Vector3(y,z,r))),n=f.lite?12:36,sides=f.lite?8:20
  const rings=Array.from({length:n+1},(_,i)=>{
    const {x:y,y:z,z:r}=curve.getPoint(i/n),t=curve.getTangent(i/n),l=Math.hypot(t.x,t.y)
    return Array.from({length:sides},(_,k)=>{const a=k/sides*2*PI,w=r*Math.sin(a);return [r*Math.cos(a),y-w*t.y/l,z+w*t.x/l]})
  })
  const m=loft(rings,{closeV:true}),ends=rings[0].map((_,k)=>k)
  m.faces.push([...ends].reverse(),ends.map(k=>k+n*sides));recalcNormals(m)
  return f.add(mat,smoothShade(m,50),'forged')
}
const LINK={y:.42,wide:.25,high:.5}
function ring(f){
  const {y,wide,high}=LINK,ring=Array.from({length:15},(_,i)=>{const a=-PI/2+i*PI/7;return [wide*Math.cos(a)*(1+.1*Math.abs(Math.sin(2*a))),y+high*Math.sin(a),0]})
  f.hose('mid',ring,.075)
  f.disk('dark',[0,.02,0],'x',.13,.34,.02,20)
}
// Each sling ends in a pressed eye.
function eyes(f){
  for(const [x,z] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
    const at=n=>[x*(.06+.155*n),-n,z*(.05+.252*n)]
    f.link('nickel',at(.05),at(.62),.085,.012,16);f.link('dark',at(.62),at(.8),.065,.01,14)
  }
}
function ball(f){
  // The hook, thick in its bowl and thin at the tip, with a latch.
  const bowl=[[1.86,0,.13],[1.5,0,.135],[1.3,-.17,.14],[1.06,-.29,.155],[.84,-.2,.17],[.76,.03,.17],[.86,.25,.14],[1.06,.36,.11],[1.24,.35,.08]]
  forged(f,'mid',bowl)
  f.link('nickel',[0,1.42,-.02],[0,1.17,.31],.035,.008,10)
  // Swivel, ball and rope socket. The ball is heavy enough to pull an empty rope down.
  f.disk('nickel',[0,1.9,0],'y',.23,.14,.03,28);f.disk('dark',[0,2.02,0],'y',.3,.12,.03,28)
  f.turn('yellow',O,'y',[[.24,2.06],[.44,2.1],[.63,2.24],[.73,2.42],[.73,2.78],[.63,2.96],[.44,3.1],[.24,3.14]],40)
  f.hoop('dark',[0,2.6,0],'y',.765,.6,.3,.02,40)
  for(let i=0;i<14;i++){const a=i*PI/7;f.at([Math.sin(a)*.772,2.6,Math.cos(a)*.772],[0,a,0]).slash(0,0,0,.1,.24,'yellow')}
  for(let i=0;i<8;i++){const a=i*PI/4;f.at([Math.sin(a)*.36,3.125,Math.cos(a)*.36],[-PI/2,0,0]).bolt(0,0,0,.04)}
  f.turn('frame',O,'y',[[.24,3.1],[.24,3.3],[.17,3.42],[.15,ROPE-.06],[.11,ROPE]],24)
  for(const s of [-1,1])f.at([s*.15,3.26,0],[0,s*PI/2,0]).bolt(0,0,.08,.06)
}
const parts={ring,eyes,ball}
export const tackle=defineMech({id:'tackle',name:'Crane tackle',height:4,finishes:FINISHES,joints:{base:{at:O}},parts:Object.fromEntries(Object.keys(parts).map(n=>[n,{joint:'base'}])),
  // It never comes near the floor for long, so no dust climbs up it.
  weather:{dust:.25},
  zones:{core:{hp:1,vital:true}},hit:[{zone:'core',part:'ball',box:[[0,2.6,0],[1.5,1,1.5]]}],chassis:{walk:1,radius:1},
  shots:{main:[-38,8,5.2,[0,1.7,0],3],front:[28,0,5.2,[0,1.7,0],3],back:[150,8,5.2,[0,1.7,0],3],upper:[-60,12,3,[0,2.6,0],2],head:[-40,10,2.4,[0,1,0],2],legs:[-30,4,2.6,[0,.1,0],2]},
  build(f){for(const name in parts)parts[name](f.part(name))}})
