"""Packs baked gas into pictures and a table for src/arena/gas.js.
    python pack.py out/ ../../src/arena/gas
Each look becomes two pictures of 6x6 frames. `light`: three shares of the light it sends back.
`body`: how much it covers, how hot it is, and a fourth share. Every frame is cut out on its own."""
import sys,numpy as np
from multiprocessing import Pool
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates
from looks import RUN,moments
SRC,OUT=sys.argv[1],sys.argv[2];SIZE=256;GRID=6;N=GRID*GRID;SMALL=24
NAMES=list(RUN);LOOP={k for k in RUN if RUN[k][1] is None};FLOOR={'plume'}
load=lambda k:np.load(f'{SRC}/{k}.npy').astype(np.float32)
def looped(d):
    """The last frames fade into the ones before the first, so that a fire can burn for ever."""
    x=len(d)-N;o=d[x:].copy()
    for i in range(x):
        k=(i+1)/(x+1);a=N-x+i
        o[a]=d[x+a]*(1-k)+d[i]*k
    return o
data={k:looped(load(k)) if k in LOOP else load(k)[:N] for k in NAMES}
# Six directions of light share most of what they show. Four numbers for each pixel keep nearly all of it.
m=np.zeros(6);c=np.zeros((6,6));total=0
for d in data.values():
    six=np.moveaxis(d[:,:6],1,-1)[::3];a=d[::3,6];s=a>.03;x=six[s].astype(float);w=a[s].astype(float)
    m+=(x*w[:,None]).sum(0)/w.sum();total+=1
m/=total
for d in data.values():
    six=np.moveaxis(d[:,:6],1,-1)[::3];a=d[::3,6];s=a>.03;x=six[s].astype(float)-m;w=a[s].astype(float)
    c+=(x*w[:,None]).T@x/w.sum()
e,v=np.linalg.eigh(c);v=v[:,::-1][:,:4];v*=np.sign(v.sum(0));print('kept',round(float(e[::-1][:4].sum()/e.sum()),3))
span=np.zeros(4)
for d in data.values():
    six=np.moveaxis(d[:,:6],1,-1);span=np.maximum(span,np.percentile(np.abs((six[d[:,6]>.1]-m)@v),99.7,axis=0))
HOT=14.;table={}
def cut(name):
    d=data[name];n,wide=d.shape[-2:]
    # What reaches the wall of the box fades out before it.
    wall=lambda m:np.clip((np.minimum(np.arange(m),np.arange(m)[::-1])+.5)/n/.07,0,1);side=wall(wide);up=wall(n)
    if name in FLOOR:up[n//2:]=1
    d=d.copy();d[:,6:8]*=(side*side*(3-2*side))[None,None,None,:]*(up*up*(3-2*up))[None,None,:,None]
    a=d[:,6];see=np.maximum(a,np.minimum(1,d[:,7]*.5));rects=[]
    for f in see:
        col=np.where(f.max(0)>.03)[0];row=np.where(f.max(1)>.03)[0]
        if not len(col):col=row=np.array([n//2-2,n//2+2])
        x0,x1=col[0]/n,(col[-1]+1)/n;y0,y1=1-(row[-1]+1)/n,1-row[0]/n;pad=.03*max(x1-x0,y1-y0)+1.5/n
        x0,x1,y0,y1=x0-pad,x1+pad,y0-pad,y1+pad
        if name in FLOOR:y0=0
        rects.append([x0,x1,y0,y1])
    r=np.array(rects)
    if name in LOOP:r[:]=[r[:,0].min(),r[:,1].max(),r[:,2].min(),r[:,3].max()]
    light=np.zeros((SIZE*GRID,SIZE*GRID,3),np.uint8);body=light.copy();flow=np.zeros((SMALL*GRID,SMALL*GRID,2),np.float32)
    for i in range(N):
        x0,x1,y0,y1=r[i];g=(np.arange(SIZE)+.5)/SIZE
        py=(1-(y1-(y1-y0)*g))*n-.5;px=(x0+(x1-x0)*g)*n-.5
        at=np.meshgrid(py,px,indexing='ij');take=lambda f,o=3:map_coordinates(f,at,order=o,mode='constant')
        al=np.clip(take(a[i]),0,1);w1=gaussian_filter(a[i],2.5)+1e-4;w2=gaussian_filter(a[i],9)+1e-4
        four=[]
        for j in range(4):
            f=np.tensordot(v[:,j],d[i,:6]-m[:,None,None],1)
            near=gaussian_filter(f*a[i],2.5)/w1;far=gaussian_filter(f*a[i],9)/w2
            k=np.clip(a[i]/.12,0,1);k2=np.clip(w1/.06,0,1);f=f*k+(1-k)*(near*k2+far*(1-k2))
            four.append(np.clip(.5+.5*map_coordinates(f,at,order=1,mode='nearest')/span[j],0,1))
        hot=np.clip(np.maximum(take(d[i,7]),0)/HOT,0,1)**.4
        y,x=divmod(i,GRID);s=np.s_[y*SIZE:(y+1)*SIZE,x*SIZE:(x+1)*SIZE]
        light[s]=np.round(255*np.stack(four[:3],-1));body[s]=np.round(255*np.stack([al,hot,four[3]],-1))
        gs=(np.arange(SMALL)+.5)/SMALL;sy=(1-(y1-(y1-y0)*gs))*n-.5;sx=(x0+(x1-x0)*gs)*n-.5
        for q in (0,1):
            f=gaussian_filter(d[i,8+q]*see[i],3)/(gaussian_filter(see[i],3)+.02)
            flow[y*SMALL:(y+1)*SMALL,x*SMALL:(x+1)*SMALL,q]=map_coordinates(f,np.meshgrid(sy,sx,indexing='ij'),order=1,mode='nearest')
    for part,im,q in (('light',light,52),('body',body,60)):
        Image.fromarray(im).save(f'{OUT}/{name}-{part}.avif',quality=q,subsampling='4:4:4',speed=5)
    return name,(r,flow)
with Pool(4) as pool:table=dict(pool.imap_unordered(cut,NAMES))
motion=np.zeros((SMALL*GRID,SMALL*GRID*len(NAMES),3),np.uint8);push=[]
for i,k in enumerate(NAMES):
    r,flow=table[k];t=moments(k);gap=np.diff(np.append(t,2*t[-1]-t[-2]))
    for f in range(N):
        y,x=divmod(f,GRID);flow[y*SMALL:(y+1)*SMALL,x*SMALL:(x+1)*SMALL]*=gap[f]
    top=float(np.percentile(np.abs(flow),99.8));push.append(round(top,4))
    motion[:,i*SMALL*GRID:(i+1)*SMALL*GRID,:2]=np.round(127.5+127.5*np.clip(flow/top,-1,1))
Image.fromarray(motion).save(f'{OUT}/motion.avif',quality=88,subsampling='4:4:4',speed=3)
f4=lambda a:'['+','.join(f'{x:.4g}'.replace('0.','.',1) if abs(x)<1 else f'{x:.4g}' for x in np.ravel(a))+']'
with open(f'{OUT}/table.js','w') as o:
    o.write('// Written by tools/gas/pack.py. Do not edit.\n')
    o.write(f'export const size={SIZE},grid={GRID},small={SMALL},hot={HOT:g}\n')
    o.write('// What the four numbers of a pixel mean: the light it sends back for each of six directions.\n')
    o.write(f'export const mean={f4(m)}\nexport const basis={f4(v*span)}\n')
    o.write('export const looks={\n')
    for i,k in enumerate(NAMES):
        r,_=table[k];o.write(f'  {k}:{{push:{push[i]},{f'early:{RUN[k][1]}' if RUN[k][1] else f'loop:{RUN[k][0]}'},\n    rects:{f4(r)}}}'+(',\n' if i<len(NAMES)-1 else '\n'))
    o.write('}\n')
