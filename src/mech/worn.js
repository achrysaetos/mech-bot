// Paint that has been in the field: chipped edges down to primer and bare steel, dust on the legs, soot
// round the muzzles, oil and rain streaks. A mech gets it without asking and tunes it with `weather`:
//   weather:{chips:1,dust:1,soot:1,grime:1,reach:5,primer:0x4a2c20,steel:0x9a9790,earth:0x8b7459,
//     parts:{shield:{chips:2}}}
// The amounts run from 0 to 3. `reach` is how high the dust climbs, in metres. `parts` multiplies
// chips, dust and soot for single parts.
import {BufferAttribute, Color, Vector2, Vector3} from 'three'
import {triangulateFace} from '../../geometry-quality-kit/procedural-mesh.js'
import {scans, scansGLSL} from '../render/scans.js'
import {markFillGLSL, markGLSL, markVertexGLSL} from './marks.js'
import {plain} from './palette.js'

const USUAL={chips:1,dust:1,soot:1,grime:1,primer:0x43291e,steel:0x96938c,earth:0x8b7459,parts:{}}
const METAL=['frame','ember','graphite','dark','mid','nickel','bronze','chrome'],BARE=['rubber','gap','bore','ceramic']
// Trim is thin and would lose its line, so it chips less than a plate.
const TRIM={white:.35}
const ROUND=['hub','race','line','shaft','seat','fastener','socket']
// Distances are stored in 16 bits, up to FAR metres. Amounts are stored in 8 bits, up to MOST.
export const FAR=4
const MOST=3
const SOOTY=.55,SIDE=1 // metres that soot reaches from a mouth, and between two mouths that count as one

// How a mech is weathered, with the places where its guns and thrusters blacken it.
export function climate(mech){
  const w={...USUAL,reach:.36*mech.height,...mech.weather}
  const mounts=new Set(Object.values(mech.weapons).filter(s=>['shell','missile','beam'].includes(s.kind)).flatMap(s=>s.mounts))
  const at=p=>new Vector3(...p)
  // The tubes of a launcher stand so close that all of them blacken it like one.
  const mouths=[...mounts].flatMap(m=>mech.mounts[m]?[at(mech.mounts[m].at)]:[]).reduce((all,p)=>all.some(q=>q.distanceTo(p)<SIDE)?all:[...all,p],[])
  w.vents=[...mouths.map(p=>({at:p,r:SOOTY})),...(mech.jets||[]).map(j=>({at:at(j.at),r:SOOTY*1.6}))]
  return w
}
// A gun from another mech brings its own colours along, as in 'autocannon/dark'.
const usual=finish=>finish.split('/').pop()
// 1 for paint, .5 for metal that was never painted, 0 for what does not wear. Paint is less than half metal.
export const kind=(finish,[,metalness,,glow])=>glow||plain(finish)||BARE.includes(usual(finish))?0:METAL.includes(usual(finish))||metalness>=.5?.5:1

// For every corner of every triangle of a piece, in the order of toTriangles(): how far it is from
// the four nearest sharp outside edges of its face. Those distances are linear over the triangle, so
// the shader reads the exact distance of each pixel. In the units of the vertex attribute.
export function rims({verts,faces},tag){
  const limit=Math.cos((ROUND.includes(tag)?50:17)*Math.PI/180),edges=new Map(),key=(a,b)=>a*1e6+b
  const planes=faces.map(f=>{
    let x=0,y=0,z=0
    const c=[0,0,0]
    f.forEach((vi,i)=>{
      const a=verts[vi],b=verts[f[(i+1)%f.length]]
      x+=(a[1]-b[1])*(a[2]+b[2]);y+=(a[2]-b[2])*(a[0]+b[0]);z+=(a[0]-b[0])*(a[1]+b[1])
      for(let k=0;k<3;k++)c[k]+=a[k]/f.length
    })
    const l=Math.hypot(x,y,z)||1
    return {n:[x/l,y/l,z/l],c}
  })
  faces.forEach((f,i)=>f.forEach((a,k)=>edges.set(key(a,f[(k+1)%f.length]),i)))
  const triangles=faces.map(f=>triangulateFace(verts,f)),out=new Uint16Array(12*triangles.reduce((n,l)=>n+l.length,0)).fill(65535)
  let o=0
  faces.forEach((f,i)=>{
    const {n,c}=planes[i],lines=[]
    let convex=true
    f.forEach((vi,k)=>{
      const a=verts[vi],wi=f[(k+1)%f.length],b=verts[wi],other=edges.get(key(wi,vi)),u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(u[0],u[1],u[2])
      if(l<1e-6)return
      // Points into the face, square to the edge.
      const v=[(n[1]*u[2]-n[2]*u[1])/l,(n[2]*u[0]-n[0]*u[2])/l,(n[0]*u[1]-n[1]*u[0])/l],line={a,v,vi,wi}
      if(convex&&f.some(q=>depth(line,verts[q])<-1e-4))convex=false
      if(other===undefined)return
      const q=planes[other],cos=n[0]*q.n[0]+n[1]*q.n[1]+n[2]*q.n[2]
      const outside=n[0]*(q.c[0]-a[0])+n[1]*(q.c[1]-a[1])+n[2]*(q.c[2]-a[2])<0
      if(cos<limit&&outside)lines.push(line)
    })
    for(const t of triangles[i]){
      if(lines.length){
        const [a,b,d]=t.map(ci=>f[ci]),near=lines.filter(l=>convex||[a,b,d].includes(l.vi)&&[a,b,d].includes(l.wi))
          .map(l=>[a,b,d].map(vi=>Math.max(0,depth(l,verts[vi]))))
        if(near.length>4)near.sort((a,b)=>Math.min(...a)-Math.min(...b)||a[0]+a[1]+a[2]-b[0]-b[1]-b[2])
        for(let e=0;e<near.length&&e<4;e++)for(let k=0;k<3;k++)out[o+k*4+e]=Math.min(65535,Math.round(near[e][k]*65535/FAR))
      }
      o+=12
    }
  })
  return out
}
const depth=({a,v},p)=>v[0]*(p[0]-a[0])+v[1]*(p[1]-a[1])+v[2]*(p[2]-a[2])

// The four bytes that go with a vertex: kind of finish, chips, soot and dust.
export function wearer(weather,finishes){
  const spot=new Vector3(),near=new Vector3()
  // A function for a piece, which writes the bytes of one of its points to `out`, from place `i` on.
  return ({mat,unit,m})=>{
    const own=weather.parts[unit]||{},what=kind(mat,finishes[mat]),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
    for(const v of m.verts)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i])}
    // Small fittings keep their paint, or the chips would be larger than the piece.
    const size=lo.map((n,i)=>hi[i]-n).sort((a,b)=>a-b)[1]
    const chips=weather.chips*(own.chips??1)*(TRIM[usual(mat)]??1)*Math.min(1,Math.max(.2,size/.5)),dust=weather.dust*(own.dust??1),soot=weather.soot*(own.soot??1)
    const reach=weather.vents.filter(({at,r})=>near.set(...lo).max(spot.copy(at).min(near.set(...hi))).min(spot.set(...hi)).distanceTo(at)<4*r+1)
    const byte=n=>Math.round(255*Math.min(1,n)),fixed=[byte(what),byte(chips/MOST),0,byte(dust/MOST)]
    return (x,y,z,out,i)=>{
      let black=0
      for(const {at,r} of reach)black+=Math.exp(-spot.set(x,y,z).distanceTo(at)/r)
      out[i]=fixed[0];out[i+1]=fixed[1];out[i+2]=byte(black*soot);out[i+3]=fixed[3]
    }
  }
}

export function aged(geometry,rim,worn){
  geometry.setAttribute('rim',new BufferAttribute(Uint16Array.from(rim),4,true))
  geometry.setAttribute('worn',new BufferAttribute(Uint8Array.from(worn),4,true))
}

const linear=hex=>{const c=new Color(hex);return {value:new Vector3(c.r,c.g,c.b)}}
export const controls=w=>({primer:linear(w.primer),steel:linear(w.steel),earth:linear(w.earth),field:{value:new Vector2(w.reach,w.grime)},...scans})

export const vertexGLSL=`
attribute vec4 rim;
attribute vec4 worn;
varying vec4 vRim;
varying vec4 vWorn;
${markVertexGLSL}`
export const fillGLSL=`
      vRim=rim*${FAR.toFixed(1)};vWorn=worn*vec4(1.,${MOST.toFixed(1)},1.,${MOST.toFixed(1)});
      ${markFillGLSL}`
// p and n are the place and the normal in the pose the model was drawn in, and bump is an offset to
// the normal in that pose. rim and age are the two varyings. cavity is 1 in the open and 0 in a
// corner, level is 1 where the surface faces the sky, and grain is a tiling texture with noise of
// several sizes in its red channel. Chips, scratches, blotches and streaks are scans of real paint.
export const wornGLSL=`
varying vec4 vRim;
varying vec4 vWorn;
uniform vec3 primer,steel,earth;
uniform vec2 field;
${scansGLSL}${markGLSL}
void worn(inout vec3 albedo,inout float roughness,inout float metalness,inout vec3 bump,vec3 p,vec3 n,vec4 rim,vec4 age,float cavity,float level,sampler2D grain){
  vec3 side=abs(n),px=dFdx(p)*finer,py=dFdy(p)*finer;
  bool flat1=side.y>max(side.x,side.z),turned=side.x>side.z;
  vec2 q=flat1?p.xz:turned?p.zy:p.xy,qx=flat1?px.xz:turned?px.zy:px.xy,qy=flat1?py.xz:turned?py.zy:py.xy;
  // Real wear at two sizes. The large one lies turned, so that the repeat does not show.
  const mat2 lean=mat2(.956,.292,-.292,.956);
  vec4 fine=textureGrad(scanMap,vec3(q/1.5,WEAR),qx/1.5,qy/1.5);
  vec4 wide=textureGrad(scanMap,vec3(lean*q/7.3+.37,WEAR),lean*qx/7.3,lean*qy/7.3);
  float runs=textureGrad(scanMap,vec3(q.x/4.1+.6,q.y/6.7,WEAR),vec2(qx.x/4.1,qx.y/6.7),vec2(qy.x/4.1,qy.y/6.7)).a;
  float broad=texture2D(grain,q*.19+.37).r-.5;
  float painted=step(.75,age.x),steely=step(.25,age.x)-painted,pixel=length(px)+length(py);
  marked(vMark,albedo,roughness);
  float corner=pow(1.-cavity,1.5),coated=min(1.,painted+steely),upright=1.-smoothstep(.35,.8,side.y);
  metalness*=1.-painted;
  roughness=mix(roughness,clamp(.56+broad*.3+(fine.b-.5)*.3,.36,.85),painted);
  // Sun and weather take the strength out of the colour, more in some patches than in others.
  albedo=mix(albedo,vec3(dot(albedo,vec3(.3,.55,.15)))*1.15,painted*clamp(.16+broad*.8+(wide.b-.5)*.5,0.,.45));
  albedo*=1.+painted*(broad*.5+(wide.b-.5)*.35);
  // Rain carries dirt down the upright faces, and it stays in the corners and in old blotches of grease.
  float streak=smoothstep(.52,.85,runs*.65+fine.a*.35)*upright;
  float stain=smoothstep(.5,.78,wide.b*.55+fine.b*.45+corner*.3-.1*level);
  albedo*=1.-field.y*coated*clamp(streak*.5+corner*.55+stain*.45,0.,.85);
  // Hairline scratches change how the light glints. Deep ones go through the paint.
  float hair=fine.g,scored=smoothstep(.42,.8,fine.g+.5*max(0.,wide.g-.2));
  roughness=clamp(roughness+coated*(stain*.2-hair*.16),.12,.97);
  // Closeness to the edges adds up, so corners and narrow facets lose the most paint. Some edges are worn along their
  // length and others are still whole. In the middle of a plate, paint goes in a few patches where something scraped past.
  float patchy=smoothstep(-.2,.3,broad);
  vec4 near=exp(-rim/(.007+.034*patchy*patchy));
  float bite=min(1.6,dot(near,vec4(1.)));
  float scraped=smoothstep(.66,.84,wide.r+broad*.6);
  float gone=age.y*(.0008+bite*(.05+.62*patchy*patchy)+scraped*scraped*.3);
  float keep=painted*step(.001,age.y);
  float under=keep*scanChips(fine.r,min(.92,gone*1.25)),bare=keep*max(scanChips(fine.r,min(.8,gone*.72)),scored*min(1.,.12+scraped+bite)*min(1.,age.y));
  under=max(under,bare);
  albedo=mix(albedo,primer*(.75+fine.b*.5),under);
  albedo=mix(albedo,steel*(.55+fine.b*.7),bare);
  metalness=mix(metalness,.9,bare);roughness=mix(roughness,.34+fine.b*.3,bare);
  // Where there was no paint, handling rubs the edges bright.
  float rub=steely*min(1.,bite)*smoothstep(.2,.62,.45+(fine.b-.5)+broad*.5)*min(1.,age.y*1.5);
  albedo=mix(albedo,albedo*2.1+.035,rub);roughness=mix(roughness,.3,rub*.6);
  float black=clamp(age.z*(1.05+(fine.b-.5)*1.1+broad*.6),0.,1.);
  albedo=mix(albedo,vec3(.012,.011,.01),black*.86);
  roughness=mix(roughness,.93,black*.8);metalness*=1.-.75*black;
  // Dust lies on level faces, in corners and near the ground. It comes in patches and in runs, and is
  // wiped off the edges.
  float low=pow(clamp(1.-p.y/field.x,0.,1.),1.5);
  float drift=broad*2.2+(fine.b-.5)*1.5+(wide.b-.5)*.8+(streak-.35)*.5*(1.-level);
  float dusty=age.w*(low*(.34+.24*level)+level*level*.26+corner*.6*low)*(1.+drift)-.1-.3*min(1.,bite);
  dusty=smoothstep(0.,.75,dusty)*.8*(1.-black);
  albedo=mix(albedo,earth*(.55+fine.b*.8+broad*.4),dusty);
  roughness=mix(roughness,.95,dusty);metalness*=1.-dusty;
  // The coat of paint has a thickness, so a chip has a lip. Too fine to see from far off.
  float coat=-.0016*(under+bare),cx=dFdx(coat),cy=dFdy(coat);
  if(pixel<.02&&cx*cx+cy*cy>0.){
    vec3 r1=cross(py,n),r2=cross(n,px);
    float det=dot(px,r1);
    if(abs(det)>1e-12)bump-=clamp((cx*r1+cy*r2)*(1.-smoothstep(.004,.02,pixel))/det,-.6,.6);
  }
}
`
