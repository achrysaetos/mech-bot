"""A small gas solver for baking fire and smoke. Staggered grid, open box or a floor, burning fuel,
soot, heat and buoyancy. Lengths are in box heights, and a box can be longer than it is high. Time is
in seconds of the look being baked."""
import numpy as np, scipy.fft as sf
from numba import njit, prange
from scipy.ndimage import map_coordinates

F=np.float32

@njit(fastmath=True,inline='always')
def tri(a,x,y,z):
    X,Y,Z=a.shape
    x=min(max(x,0.),X-1.001);y=min(max(y,0.),Y-1.001);z=min(max(z,0.),Z-1.001)
    i=int(x);j=int(y);k=int(z);u=x-i;v=y-j;w=z-k
    p=(a[i,j,k]*(1-w)+a[i,j,k+1]*w)*(1-v)+(a[i,j+1,k]*(1-w)+a[i,j+1,k+1]*w)*v
    q=(a[i+1,j,k]*(1-w)+a[i+1,j,k+1]*w)*(1-v)+(a[i+1,j+1,k]*(1-w)+a[i+1,j+1,k+1]*w)*v
    return p*(1-u)+q*u

@njit(parallel=True,fastmath=True)
def carry(a,out,u,v,w,dt,ox,oy,oz):
    """Semi-Lagrangian, second order in time. o* is where samples of `a` sit in cell units: .5 is the middle."""
    X,Y,Z=a.shape
    for i in prange(X):
        for j in range(Y):
            for k in range(Z):
                x=i+ox;y=j+oy;z=k+oz
                a1=tri(u,x,y-.5,z-.5);b1=tri(v,x-.5,y,z-.5);c1=tri(w,x-.5,y-.5,z)
                xm=x-.5*dt*a1;ym=y-.5*dt*b1;zm=z-.5*dt*c1
                a2=tri(u,xm,ym-.5,zm-.5);b2=tri(v,xm-.5,ym,zm-.5);c2=tri(w,xm-.5,ym-.5,zm)
                out[i,j,k]=tri(a,x-dt*a2-ox,y-dt*b2-oy,z-dt*c2-oz)

@njit(parallel=True,fastmath=True)
def correct(a,ahead,back,out,u,v,w,dt,ox,oy,oz,keep):
    X,Y,Z=a.shape
    for i in prange(X):
        for j in range(Y):
            for k in range(Z):
                x=i+ox;y=j+oy;z=k+oz
                a1=tri(u,x,y-.5,z-.5);b1=tri(v,x-.5,y,z-.5);c1=tri(w,x-.5,y-.5,z)
                xb=min(max(x-dt*a1-ox,0.),X-1.001);yb=min(max(y-dt*b1-oy,0.),Y-1.001);zb=min(max(z-dt*c1-oz,0.),Z-1.001)
                p=int(xb);q=int(yb);r=int(zb)
                lo=1e30;hi=-1e30
                for di in range(2):
                    for dj in range(2):
                        for dk in range(2):
                            s=a[p+di,q+dj,r+dk]
                            lo=min(lo,s);hi=max(hi,s)
                out[i,j,k]=min(max(ahead[i,j,k]+keep*.5*(a[i,j,k]-back[i,j,k]),lo),hi)

def noise(shape,cells,seed,octaves=4,gain=.5):
    """Smooth random field, about -1 to 1."""
    rng=np.random.default_rng(seed);out=np.zeros(shape,F);amp=1.;total=0.
    grid=np.meshgrid(*[np.arange(n,dtype=F)/shape[1] for n in shape],indexing='ij');long=shape[0]/shape[1]
    for o in range(octaves):
        n=int(cells*2**o)
        knots=rng.standard_normal((int(np.ceil(n*long))+3,n+3,n+3)).astype(F)
        out+=amp*map_coordinates(knots,[g*n+.5 for g in grid],order=2,mode='nearest')
        total+=amp*amp;amp*=gain
    return out/np.sqrt(total)

_knots={}
def noise_at(shape,cells,seed,drift):
    """One octave of smooth noise that moves on with `drift`."""
    if (cells,seed) not in _knots:
        _knots[cells,seed]=np.random.default_rng(seed).standard_normal((32,32,32)).astype(F)
    out=np.empty(shape,F);blend(_knots[cells,seed],out,cells/shape[1],drift);return out

@njit(parallel=True,fastmath=True)
def blend(k,out,step,drift):
    X,Y,Z=out.shape
    for i in prange(X):
        for j in range(Y):
            for l in range(Z):
                x=i*step+drift;y=j*step+drift*.7;z=l*step-drift*.8+64
                a=int(x);b=int(y);c=int(z);u=x-a;v=y-b;w=z-c
                u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);w=w*w*w*(w*(w*6-15)+10)
                s=0.
                for p in range(2):
                    for q in range(2):
                        for r in range(2):
                            s+=k[(a+p)&31,(b+q)&31,(c+r)&31]*(u if p else 1-u)*(v if q else 1-v)*(w if r else 1-w)
                out[i,j,l]=s

@njit(parallel=True,fastmath=True)
def swirl(u,v,w,a,b,c,f,k):
    X,Y,Z=a.shape
    fx=np.zeros(a.shape,np.float32);fy=np.zeros(a.shape,np.float32);fz=np.zeros(a.shape,np.float32)
    for i in prange(1,X-1):
        for j in range(1,Y-1):
            for l in range(1,Z-1):
                g=f[i,j,l]*k*.5
                if g==0:continue
                fx[i,j,l]=g*((c[i,j+1,l]-c[i,j-1,l])-(b[i,j,l+1]-b[i,j,l-1]))
                fy[i,j,l]=g*((a[i,j,l+1]-a[i,j,l-1])-(c[i+1,j,l]-c[i-1,j,l]))
                fz[i,j,l]=g*((b[i+1,j,l]-b[i-1,j,l])-(a[i,j+1,l]-a[i,j-1,l]))
    spread(u,v,w,fx,fy,fz)

@njit(parallel=True,fastmath=True)
def spread(u,v,w,fx,fy,fz):
    X,Y,Z=fx.shape
    for i in prange(1,X):
        for j in range(1,Y):
            for l in range(1,Z):
                u[i,j,l]+=.5*(fx[i,j,l]+fx[i-1,j,l]);v[i,j,l]+=.5*(fy[i,j,l]+fy[i,j-1,l]);w[i,j,l]+=.5*(fz[i,j,l]+fz[i,j,l-1])

@njit(parallel=True,fastmath=True)
def confine(u,v,w,k,h):
    X,Y,Z=u.shape[0]-1,u.shape[1],u.shape[2]
    a=np.zeros((X,Y,Z),np.float32);b=np.zeros((X,Y,Z),np.float32);c=np.zeros((X,Y,Z),np.float32);m=np.zeros((X,Y,Z),np.float32)
    fx=np.zeros((X,Y,Z),np.float32);fy=np.zeros((X,Y,Z),np.float32);fz=np.zeros((X,Y,Z),np.float32)
    for i in prange(1,X-1):
        for j in range(1,Y-1):
            for l in range(1,Z-1):
                wx=.25*((w[i,j+1,l]+w[i,j+1,l+1]-w[i,j-1,l]-w[i,j-1,l+1])-(v[i,j,l+1]+v[i,j+1,l+1]-v[i,j,l-1]-v[i,j+1,l-1]))
                wy=.25*((u[i,j,l+1]+u[i+1,j,l+1]-u[i,j,l-1]-u[i+1,j,l-1])-(w[i+1,j,l]+w[i+1,j,l+1]-w[i-1,j,l]-w[i-1,j,l+1]))
                wz=.25*((v[i+1,j,l]+v[i+1,j+1,l]-v[i-1,j,l]-v[i-1,j+1,l])-(u[i,j+1,l]+u[i+1,j+1,l]-u[i,j-1,l]-u[i+1,j-1,l]))
                a[i,j,l]=wx;b[i,j,l]=wy;c[i,j,l]=wz;m[i,j,l]=np.sqrt(wx*wx+wy*wy+wz*wz)
    for i in prange(2,X-2):
        for j in range(2,Y-2):
            for l in range(2,Z-2):
                nx=m[i+1,j,l]-m[i-1,j,l];ny=m[i,j+1,l]-m[i,j-1,l];nz=m[i,j,l+1]-m[i,j,l-1]
                s=k*h/(np.sqrt(nx*nx+ny*ny+nz*nz)+1e-6)
                nx*=s;ny*=s;nz*=s
                fx[i,j,l]=ny*c[i,j,l]-nz*b[i,j,l];fy[i,j,l]=nz*a[i,j,l]-nx*c[i,j,l];fz[i,j,l]=nx*b[i,j,l]-ny*a[i,j,l]
    spread(u,v,w,fx,fy,fz)

class Gas:
    def __init__(self,shape,floor=False):
        X,Y,Z=self.shape=shape;self.h=1./Y;self.floor=floor
        self.u=np.zeros((X+1,Y,Z),F);self.v=np.zeros((X,Y+1,Z),F);self.w=np.zeros((X,Y,Z+1),F)
        self.heat=np.zeros(shape,F);self.soot=np.zeros(shape,F);self.fuel=np.zeros(shape,F)
        self.time=0.
        e=lambda n,s:2-2*np.cos(np.pi*(np.arange(n)+s)/n)
        self.lam=(e(X,1)[:,None,None]+e(Y,.5 if floor else 1)[None,:,None]+e(Z,1)[None,None,:]).astype(F)
    def centres(self):
        return np.meshgrid(*[((np.arange(n)+.5)*self.h).astype(F) for n in self.shape],indexing='ij',sparse=True)
    def move(self,dt,keep=1.):
        s=dt/self.h;u,v,w=self.u,self.v,self.w
        def go(a,o,k):
            b=np.empty_like(a);c=np.empty_like(a);d=np.empty_like(a)
            carry(a,b,u,v,w,s,*o);carry(b,c,u,v,w,-s,*o);correct(a,b,c,d,u,v,w,s,*o,k)
            return d
        nu=go(u,(0.,.5,.5),keep);nv=go(v,(.5,0.,.5),keep);nw=go(w,(.5,.5,0.),keep)
        for n in ('heat','soot','fuel'):setattr(self,n,go(getattr(self,n),(.5,.5,.5),keep))
        self.u,self.v,self.w=nu,nv,nw
    def push(self,fx=None,fy=None,fz=None):
        """Adds speed that is given at the cell middles."""
        for f,name,ax in ((fx,'u',0),(fy,'v',1),(fz,'w',2)):
            if f is None:continue
            a=getattr(self,name);f=np.broadcast_to(f,self.shape)
            lo=[slice(None)]*3;hi=[slice(None)]*3;lo[ax]=slice(0,-1);hi[ax]=slice(1,None)
            a[tuple(lo)]+=.5*f;a[tuple(hi)]+=.5*f
    def curl(self,amount,dt):
        """Vorticity confinement: gives small eddies back what the grid takes from them."""
        confine(self.u,self.v,self.w,F(amount*dt/self.h),self.h)
    def stir(self,field,seed,cells,power,drift=0.):
        """Swirling push from a free-turning noise field, where `field` says how much of it is felt."""
        a=[noise_at(self.shape,cells,seed+i,drift) for i in range(3)]
        swirl(self.u,self.v,self.w,a[0],a[1],a[2],field.astype(F),F(power/cells/self.h))
    def project(self,grow=None):
        if self.floor:self.v[:,0]=0
        div=(self.u[1:]-self.u[:-1])+(self.v[:,1:]-self.v[:,:-1])+(self.w[:,:,1:]-self.w[:,:,:-1])
        if grow is not None:div-=grow*self.h
        kw=dict(workers=4,overwrite_x=True)
        a=sf.dst(sf.dst(-div,2,axis=0,**kw),2,axis=2,**kw)
        a=sf.dct(a,4,axis=1,**kw) if self.floor else sf.dst(a,2,axis=1,**kw)
        a/=self.lam
        a=sf.idct(a,4,axis=1,**kw) if self.floor else sf.idst(a,2,axis=1,**kw)
        p=sf.idst(sf.idst(a,2,axis=2,**kw),2,axis=0,**kw)
        self.u[1:-1]-=p[1:]-p[:-1];self.u[0]-=2*p[0];self.u[-1]+=2*p[-1]
        self.v[:,1:-1]-=p[:,1:]-p[:,:-1];self.v[:,-1]+=2*p[:,-1]
        if self.floor:self.v[:,0]=0
        else:self.v[:,0]-=2*p[:,0]
        self.w[:,:,1:-1]-=p[:,:,1:]-p[:,:,:-1];self.w[:,:,0]-=2*p[:,:,0];self.w[:,:,-1]+=2*p[:,:,-1]
    def fastest(self):
        return max(np.abs(a).max() for a in (self.u,self.v,self.w))/self.h
