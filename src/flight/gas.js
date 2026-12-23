// Noise that fills space: a cube that tiles in all directions, one byte in each channel.
//   r  soft billows   g  other billows, for drift   b  cells with sharp valleys, for lumps   a  fine grain
import * as T from 'three'

const {floor,min,max,sqrt}=Math,n=48
let cube=null
export function gas(){
  if(cube)return cube
  let seed=8128
  const rnd=()=>(seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  const sum=[0,1,2,3].map(()=>new Float32Array(n**3)),ease=t=>t*t*t*(t*(t*6-15)+10)
  // Knots on a coarse grid, blended in x, then y, then z.
  function billows(to,cells,gain){
    const k=Float32Array.from({length:cells**3},rnd),at=Array.from({length:n},(_,i)=>{const x=i*cells/n,a=floor(x);return [a,(a+1)%cells,ease(x-a)]})
    let i=0
    for(const [c,f,w] of at)for(const [b,e,v] of at){
      const p=(c*cells+b)*cells,q=(c*cells+e)*cells,r=(f*cells+b)*cells,s=(f*cells+e)*cells
      for(const [a,d,u] of at){
        const near=(k[p+a]*(1-u)+k[p+d]*u)*(1-v)+(k[q+a]*(1-u)+k[q+d]*u)*v,far=(k[r+a]*(1-u)+k[r+d]*u)*(1-v)+(k[s+a]*(1-u)+k[s+d]*u)*v
        to[i++]+=gain*(near*(1-w)+far*w)
      }
    }
  }
  // Distance to the nearest of one random point for each cell.
  function lumps(to,cells,gain){
    const p=Float32Array.from({length:cells**3*3},rnd)
    for(let z=0,i=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i++){
      const u=x*cells/n,v=y*cells/n,w=z*cells/n,a=floor(u),b=floor(v),c=floor(w)
      let near=9
      for(let f=c-1;f<c+2;f++)for(let e=b-1;e<b+2;e++)for(let d=a-1;d<a+2;d++){
        const j=(((f+cells)%cells*cells+(e+cells)%cells)*cells+(d+cells)%cells)*3
        near=min(near,(d+p[j]-u)**2+(e+p[j+1]-v)**2+(f+p[j+2]-w)**2)
      }
      to[i]+=gain*(1-min(1,sqrt(near)))
    }
  }
  billows(sum[0],4,1);billows(sum[0],8,.5);billows(sum[0],16,.25)
  billows(sum[1],3,1);billows(sum[1],6,.6)
  lumps(sum[2],4,1);lumps(sum[2],9,.45)
  billows(sum[3],24,1)
  const data=new Uint8Array(n**3*4)
  sum.forEach((channel,c)=>{
    let lo=Infinity,hi=-Infinity
    for(const h of channel){lo=min(lo,h);hi=max(hi,h)}
    channel.forEach((h,i)=>data[i*4+c]=255*(h-lo)/(hi-lo))
  })
  cube=new T.Data3DTexture(data,n,n,n)
  cube.wrapS=cube.wrapT=cube.wrapR=T.RepeatWrapping
  cube.magFilter=T.LinearFilter;cube.minFilter=T.LinearMipmapLinearFilter
  cube.generateMipmaps=true;cube.needsUpdate=true
  return cube
}
