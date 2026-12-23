"""A contact sheet of one look, lit the way the game lights it, to judge a simulation before it is packed.
    python sheet.py out/blast.npy blast.png .07,.065,.06 9"""
import sys,numpy as np
from PIL import Image
def ramp(e):
    # Hot gas from deep red to nearly white, linear light.
    l=e[...,None];c=np.array([1.,.34,.07]);w=np.array([1.,.78,.5])
    k=np.clip(l/5,0,1)
    return l*(c*(1-k)+w*k)
def film(c):
    a,b,cc,d,e=2.51,.03,2.43,.59,.14
    c=np.clip((c*.8*(a*c*.8+b))/(c*.8*(cc*c*.8+d)+e),0,1)
    return c**(1/2.2)
def lit(f,albedo,key=(.45,.75,.48),sun=(3.,2.75,2.4),sky=(.30,.38,.5),ground=(.1,.09,.08),burn=1.):
    R,L,T,B,Fr,Bk,a,e=f[:8];k=np.array(key);k=k/np.linalg.norm(k);w=k*k
    s=w[0]*(R if k[0]>0 else L)+w[1]*(T if k[1]>0 else B)+w[2]*(Fr if k[2]>0 else Bk)
    amb=T[...,None]*np.array(sky)*.6+(R+L+Fr+Bk)[...,None]/4*np.array(sky)*.4+B[...,None]*np.array(ground)
    c=np.array(albedo)*(s[...,None]*np.array(sun)+amb)
    return c*a[...,None]+ramp(e)*burn,a
def sheet(path,out,albedo,cols=9,every=1,bg=(.20,.21,.23),size=None):
    d=np.load(path)[::every];n=d.shape[-1];rows=-(-len(d)//cols)
    im=np.zeros((rows*n,cols*n,3))
    for i,f in enumerate(d):
        c,a=lit(f,albedo);y,x=divmod(i,cols)
        im[y*n:y*n+n,x*n:x*n+n]=c+np.array(bg)*(1-a[...,None])
    im=Image.fromarray((film(im)*255).astype('uint8'))
    if size:im=im.resize((size,int(size*im.height/im.width)),Image.LANCZOS)
    im.save(out)
if __name__=='__main__':
    a=sys.argv;sheet(a[1],a[2],tuple(float(v) for v in a[3].split(',')),int(a[4]) if len(a)>4 else 9,int(a[5]) if len(a)>5 else 1)
