// Turns triangles into a drawing: what lies in front, where its edges are and how the light falls on it. The
// figure of a mech (cutaway.js) and the guns beside it (portrait.js) are drawn with it, from their real models.
const {min,max,abs,ceil,floor}=Math
export const FINE=2                               // samples for each pixel, both ways

const models=new WeakMap()
// Called while the mech is built, with the body that the arena shows. The drawings are made from its triangles.
export const keep=(mech,base)=>models.set(mech,base)
export const modelOf=mech=>models.get(mech)

// Some pieces of a model as a small picture: how far each spot is, which piece it is on and which way it faces.
export function look(geometry,index,pieces,scale,[x0,y1],w,h){
  const deep=new Float32Array(w*h).fill(-1e9),id=new Uint16Array(w*h),face=new Int8Array(w*h*2)
  const {array:at}=geometry.attributes.position,{array:way,itemSize:step}=geometry.attributes.normal
  pieces.forEach(({indices:[from,count]},n)=>{
    for(let i=from;i<from+count;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2],nx=(way[a*step]+way[b*step]+way[c*step])/3,ny=(way[a*step+1]+way[b*step+1]+way[c*step+1])/3
      const ax=(at[a*3]-x0)*scale,ay=(y1-at[a*3+1])*scale,bx=(at[b*3]-x0)*scale,by=(y1-at[b*3+1])*scale,cx=(at[c*3]-x0)*scale,cy=(y1-at[c*3+1])*scale
      const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
      if(area>-1e-6)continue
      const za=at[a*3+2],zb=at[b*3+2],zc=at[c*3+2]
      const left=max(0,ceil(min(ax,bx,cx)-.5)),right=min(w-1,floor(max(ax,bx,cx)-.5)),top=max(0,ceil(min(ay,by,cy)-.5)),foot=min(h-1,floor(max(ay,by,cy)-.5))
      for(let y=top;y<=foot;y++)for(let x=left;x<=right;x++){
        const px=x+.5,py=y+.5,u=((bx-px)*(cy-py)-(by-py)*(cx-px))/area,v=((cx-px)*(ay-py)-(cy-py)*(ax-px))/area
        if(u<0||v<0||u+v>1)continue
        const z=u*za+v*zb+(1-u-v)*zc,k=y*w+x
        if(z<=deep[k])continue
        deep[k]=z;id[k]=n+1;face[k*2]=nx;face[k*2+1]=ny
      }
    }
  })
  return {deep,id,face,w,h}
}
// Where a line goes: 1 round the outside, less where one piece ends on another or an edge is sharp.
export function lines({deep,id,face,w,h}){
  const out=new Float32Array(w*h)
  const test=(k,j)=>{
    const a=id[k],b=id[j]
    if(!a&&!b)return
    const far=abs(deep[k]-deep[j]),turn=abs(face[k*2]-face[j*2])+abs(face[k*2+1]-face[j*2+1])
    const e=!a||!b?1:far>.3?.9:far>.09?.62:a!==b&&turn>26?.5:turn>58?.42:0
    if(e>out[k])out[k]=e
    if(e>out[j])out[j]=e
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x;if(x+1<w)test(k,k+1);if(y+1<h)test(k,k+w)}
  return out
}
// From FINE samples to one pixel.
export function soften(w,h,read){
  const W=w/FINE,H=h/FINE,out=new Float32Array(W*H)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)out[(y/FINE|0)*W+(x/FINE|0)]+=read(y*w+x)
  return out.map(n=>n/FINE/FINE)
}
export const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
export function paint(w,h,colour){
  const node=canvas(w,h),c=node.getContext('2d'),image=c.createImageData(w,h)
  for(let k=0;k<w*h;k++)colour(k,image.data,k*4)
  c.putImageData(image,0,0)
  return node
}
