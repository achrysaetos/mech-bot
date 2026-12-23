// Paint that has been in the field: chipped edges down to primer and bare steel, dust on the legs, soot
// round the muzzles, oil and rain streaks. A mech gets it without asking and tunes it with `weather`:
//   weather:{chips:1,dust:1,soot:1,grime:1,reach:5,primer:0x4a2c20,steel:0x9a9790,earth:0x8b7459,
//     parts:{shield:{chips:2}}}
// The amounts run from 0 to 3. `reach` is how high the dust climbs, in metres. `parts` multiplies
// chips, dust and soot for single parts.
import {BufferAttribute, Color, Vector2, Vector3} from 'three'
import {triangulateFace} from '../../geometry-quality-kit/procedural-mesh.js'
import {plain} from './palette.js'

const USUAL={chips:1,dust:1,soot:1,grime:1,primer:0x43291e,steel:0x96938c,earth:0x8b7459,parts:{}}
const METAL=['frame','graphite','dark','mid','nickel','bronze','chrome'],BARE=['rubber','gap','bore','ceramic']
// Trim is thin and would lose its line, so it chips less than a plate.
const TRIM={white:.35}
const ROUND=['hub','race','line','shaft','seat','fastener','socket']
// Distances are stored in 16 bits, up to FAR metres. Amounts are stored in 8 bits, up to MOST.
const FAR=4,MOST=3
const SOOTY=.55

// How a mech is weathered, with the places where its guns and thrusters blacken it.
export function climate(mech){
  const w={...USUAL,reach:.36*mech.height,...mech.weather}
  const mounts=new Set(Object.values(mech.weapons).filter(s=>['shell','missile','beam'].includes(s.kind)).flatMap(s=>s.mounts))
  const at=p=>new Vector3(...p)
  w.vents=[...[...mounts].map(m=>mech.mounts[m]&&{at:at(mech.mounts[m].at),r:SOOTY}),...(mech.jets||[]).map(j=>({at:at(j.at),r:SOOTY*1.6}))].filter(Boolean)
  return w
}
// A gun that changes hands brings its own paint, named after it: 'rifle/light'.
const base=finish=>finish.split('/').pop()
// 1 for paint, .5 for metal that was never painted, 0 for what does not wear. Paint is less than half metal.
function kind(finish,[,metalness,,glow]){
  const name=base(finish)
  return glow||plain(finish)||BARE.includes(name)?0:METAL.includes(name)||metalness>=.5?.5:1
}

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
      const a=verts[vi],wi=f[(k+1)%f.length],b=verts[wi],other=edges.get(key(wi,vi)),u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...u)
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
  // A function for a piece, which writes the bytes of one of its points to `out`.
  return ({mat,unit,m})=>{
    const own=weather.parts[unit]||{},what=kind(mat,finishes[mat]),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9]
    for(const v of m.verts)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],v[i]);hi[i]=Math.max(hi[i],v[i])}
    // Small fittings keep their paint, or the chips would be larger than the piece.
    const size=lo.map((n,i)=>hi[i]-n).sort((a,b)=>a-b)[1]
    const chips=weather.chips*(own.chips??1)*(TRIM[base(mat)]??1)*Math.min(1,Math.max(.2,size/.5)),dust=weather.dust*(own.dust??1),soot=weather.soot*(own.soot??1)
    const reach=weather.vents.filter(({at,r})=>near.set(...lo).max(spot.copy(at).min(near.set(...hi))).min(spot.set(...hi)).distanceTo(at)<4*r+1)
    const byte=n=>Math.round(255*Math.min(1,n)),fixed=[byte(what),byte(chips/MOST),0,byte(dust/MOST)]
    return (x,y,z,out)=>{
      let black=0
      for(const {at,r} of reach)black+=Math.exp(-spot.set(x,y,z).distanceTo(at)/r)
      out.push(fixed[0],fixed[1],byte(black*soot),fixed[3])
    }
  }
}

export function aged(geometry,rim,worn){
  geometry.setAttribute('rim',new BufferAttribute(Uint16Array.from(rim),4,true))
  geometry.setAttribute('worn',new BufferAttribute(Uint8Array.from(worn),4,true))
}

const linear=hex=>{const c=new Color(hex);return {value:new Vector3(c.r,c.g,c.b)}}
export const controls=w=>({primer:linear(w.primer),steel:linear(w.steel),earth:linear(w.earth),field:{value:new Vector2(w.reach,w.grime)}})

export const vertexGLSL=`
attribute vec4 rim;
attribute vec4 worn;
varying vec4 vRim;
varying vec4 vWorn;
`
export const fillGLSL=`
      vRim=rim*${FAR.toFixed(1)};vWorn=worn*vec4(1.,${MOST.toFixed(1)},1.,${MOST.toFixed(1)});
`
// p and n are the place and the normal in the pose the model was drawn in, and bump is an offset to
// the normal in that pose. rim and age are the two varyings. cavity is 1 in the open and 0 in a
// corner, level is 1 where the surface faces the sky, and grain is a tiling texture with noise of
// several sizes in its red channel.
export const wornGLSL=`
varying vec4 vRim;
varying vec4 vWorn;
uniform vec3 primer,steel,earth;
uniform vec2 field;
void worn(inout vec3 albedo,inout float roughness,inout float metalness,inout vec3 bump,vec3 p,vec3 n,vec4 rim,vec4 age,float cavity,float level,sampler2D grain){
  vec3 side=abs(n);
  vec2 q=side.y>max(side.x,side.z)?p.xz:side.x>side.z?p.zy:p.xy;
  // Broken up at the scale of a plate, of a hand and of a coin.
  float broad=texture2D(grain,q*.19+.37).r-.5,fine=texture2D(grain,q*.83).r-.5;
  float painted=step(.75,age.x),steely=step(.25,age.x)-painted,pixel=length(fwidth(p));
  float corner=pow(1.-cavity,1.5);
  // Rain carries dirt down the upright faces.
  float streak=smoothstep(.5,.85,texture2D(grain,vec2(q.x*.7,q.y*.06)).r)*(1.-smoothstep(.35,.8,side.y));
  float coated=min(1.,painted+steely);
  metalness*=1.-painted;
  roughness=mix(roughness,clamp(.6+broad*.35+fine*.25,.4,.85),painted);
  // Sun and weather take the strength out of the colour, more in some patches than in others.
  albedo=mix(albedo,vec3(dot(albedo,vec3(.3,.55,.15)))*1.15,painted*clamp(.2+broad*.9,0.,.45));
  albedo*=1.+painted*broad*.6;
  // Grease and old mud: blotches that end in a hard line, thicker in the corners and lower down.
  float stain=smoothstep(.02,.2,broad*.8+fine*.5+corner*.55-.16*level-.08);
  albedo*=1.-field.y*coated*clamp(streak*.36+corner*.55+stain*.42,0.,.82);
  // Hairline scratches change how the light glints and hardly show anywhere else.
  float hair=smoothstep(.6,.8,texture2D(grain,vec2(q.x*.21+q.y*.13,q.y*3.1-q.x*1.7)).r);
  roughness=clamp(roughness+coated*(stain*.18-hair*.2),.12,.97);
  // Closeness to the edges adds up, so corners and narrow facets lose the most paint. Some edges
  // are worn along their length and others are still whole.
  float patchy=smoothstep(-.2,.3,broad);
  vec4 near=exp(-rim/(.007+.024*patchy));
  float bite=min(1.6,dot(near,vec4(1.)));
  float loss=bite*(.2+.52*patchy)*age.y+fine*.66+broad*.24;
  float soft=.025+pixel*2.2,keep=painted*step(.001,age.y);
  float under=keep*smoothstep(.41-soft,.41+soft,loss),bare=keep*smoothstep(.54-soft,.54+soft,loss);
  albedo=mix(albedo,primer*(1.+fine),under);
  albedo=mix(albedo,steel*(.75+fine*.8),bare);
  metalness=mix(metalness,.9,bare);roughness=mix(roughness,.4+fine*.3,bare);
  // Where there was no paint, handling rubs the edges bright.
  float rub=steely*min(1.,bite)*smoothstep(.2,.62,.45+fine+broad*.5)*min(1.,age.y*1.5);
  albedo=mix(albedo,albedo*2.1+.035,rub);roughness=mix(roughness,.3,rub*.6);
  float black=clamp(age.z*(1.05+fine*1.1+broad*.6),0.,1.);
  albedo=mix(albedo,vec3(.012,.011,.01),black*.86);
  roughness=mix(roughness,.93,black*.8);metalness*=1.-.75*black;
  // Dust lies on level faces, in corners and near the ground. It comes in patches and in runs, and is
  // wiped off the edges.
  float low=pow(clamp(1.-p.y/field.x,0.,1.),1.5);
  float drift=broad*2.6+fine*1.7+(streak-.35)*.5*(1.-level);
  float dusty=age.w*(low*(.34+.24*level)+level*level*.26+corner*.6*low)*(1.+drift)-.1-.3*min(1.,bite);
  dusty=smoothstep(0.,.75,dusty)*.8*(1.-black);
  albedo=mix(albedo,earth*(.72+fine*.8+broad*.4),dusty);
  roughness=mix(roughness,.95,dusty);metalness*=1.-dusty;
  // The coat of paint has a thickness, so a chip has a lip. Too fine to see from far off.
  float coat=-.0016*(under+bare)*(1.-smoothstep(.004,.02,pixel));
  vec3 px=dFdx(p),py=dFdy(p),r1=cross(py,n),r2=cross(n,px);
  float det=dot(px,r1);
  if(abs(det)>1e-12)bump-=clamp((dFdx(coat)*r1+dFdy(coat)*r2)/det,-.6,.6);
}
`
