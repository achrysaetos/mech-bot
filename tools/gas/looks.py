"""Five gas looks, each simulated once and baked to 36 pictures that the game lights at run time.
    python looks.py blast 192 out/       writes out/blast.npy. 192 cells take about 12 minutes on four cores."""
import sys,time,numpy as np
from scipy.ndimage import uniform_filter
from fluid import *
from look import shade

@njit(fastmath=True)
def splat(d,p,m):
    X,Y,Z=d.shape
    for q in range(len(p)):
        x=p[q,0]*X-.5;y=p[q,1]*Y-.5;z=p[q,2]*Z-.5
        if x<0 or y<0 or z<0 or x>=X-1 or y>=Y-1 or z>=Z-1:continue
        i=int(x);j=int(y);k=int(z);u=x-i;v=y-j;w=z-k
        for a in range(2):
            for b in range(2):
                for c in range(2):
                    d[i+a,j+b,k+c]+=m[q]*(u if a else 1-u)*(v if b else 1-v)*(w if c else 1-w)

class Bake:
    """Burning, cooling, rising and swirling, the same for every look. The numbers say which look it is."""
    def __init__(s,n,seed,floor=False,long=1.,**k):
        s.n=n;s.seed=seed;s.g=Gas((round(n*long),n,n),floor);s.rng=np.random.default_rng(seed);s.x,s.y,s.z=s.g.centres()
        s.rag=noise(s.g.shape,5,seed+5,4,.6)
        s.k=dict(rise=1.5,weight=.05,grow=5.,burn=8.,black=2.6,cool=1.,thin=.12,fray=.9,swirl=(3.,.22),fine=(4.6,.45),calm=2.2,drag=(.9,7.,9.),scale=1.,curl=.5,thick=75.,glow=75.,source=None,fastest=.018);s.k.update(k)
    def charge(s,at,axis,spread,count,far,size,speed,scale=1.):
        """Lumps of gas around a point, each with a push of its own."""
        n=s.n;m=s.g.shape;lump=noise(m,8,s.seed,4,.6);f=np.zeros(m,F);u=[np.zeros(m,F) for _ in range(3)]
        for _ in range(count):
            a=s.rng.standard_normal(3)*spread+np.array(axis);a/=np.linalg.norm(a)
            p=a*s.rng.uniform(0,far)*scale+np.array(at);r=s.rng.uniform(*size)*scale
            q=np.sqrt((s.x-p[0])**2+(s.y-p[1])**2+(s.z-p[2])**2)
            c=np.clip((r*(1+.45*lump)-q)/max(.01*scale,1.2/n),0,1);v=s.rng.uniform(*speed)*(.02*scale/r)**.5*scale
            f=np.maximum(f,c)
            for i in range(3):u[i]+=c*a[i]*v
        return f,u
    def step(s,dt):
        g,k=s.g,s.k;z=k['scale'];t=g.time
        if k['source']:k['source'](s,dt)
        burn=np.minimum(g.fuel,(g.fuel*dt*k['burn']+dt*.45)*(1+.8*np.clip(s.rag,-1,1)))*(g.heat>.08)
        g.fuel-=burn;g.heat+=burn*1.5;np.minimum(g.heat,1.4,out=g.heat);g.soot+=burn*k['black']
        deep=uniform_filter(g.soot+g.heat,max(3,s.n//18));bare=.35+2.1*np.exp(-2.2*deep)
        g.heat-=dt*k['cool']*bare*(1.7*g.heat**3+.75*g.heat+.07);np.maximum(g.heat,0,out=g.heat)
        g.push(fy=dt*z*(k['rise']*g.heat-k['weight']*g.soot))
        live=np.minimum(1,g.soot*1.6+g.heat);e=np.exp(-t*k['calm']);a,b=k['swirl'];c,d=k['fine']
        g.stir(live,s.seed+10,9,z*dt*(a*e+b),t*3)
        g.stir(live,s.seed+20,19,z*dt*(c*e+d),t*6)
        g.stir(live,s.seed+30,37,z*dt*(c*e+d),t*9)
        lo,hi,fade=k['drag'];drag=np.exp(-dt*(lo+hi*np.exp(-t*fade)))
        g.u*=drag;g.v*=drag;g.w*=drag
        g.curl(k['curl'],dt);g.project(burn/dt*k['grow']);g.move(dt)
        g.soot-=dt*g.soot*(k['thin']+k['fray']*np.exp(-6*deep))
        soft=min(1,dt*1.5);g.soot+=soft*(uniform_filter(g.soot,3)-g.soot)
        g.time+=dt
    def run(s,times,note=False):
        out=[];k_solid=hasattr(s,'solid')
        for i,t in enumerate(times):
            while s.g.time<t-1e-6:s.step(min(4./max(1e-3,s.g.fastest()),s.k['fastest'],t-s.g.time))
            g=s.g;d=g.soot+.5*g.fuel+(s.solid() if k_solid else 0);six,a,e=shade(d,g.heat,s.k['thick'],s.k['glow'])
            w=(d+g.heat);m=w.sum(2)+1e-4
            fx=(w*.5*(g.u[1:]+g.u[:-1])).sum(2)/m;fy=(w*.5*(g.v[:,1:]+g.v[:,:-1])).sum(2)/m
            out.append(np.stack([*six,a,e,np.flipud(fx.T),np.flipud(fy.T)]).astype(F))
            if note:print(i,round(g.time,3),'s',flush=True)
        return np.stack(out)
# How long each look runs in seconds, and how much closer together its first pictures are. None: a loop.
RUN=dict(blast=(2.2,1.8),jet=(1.3,2.1),puff=(2.6,1.35),flame=(1.3,None),plume=(2.4,1.5))
# How long gas keeps coming out of the barrel, in seconds of the look.
FLOW=.2
def moments(name):
    life,early=RUN[name];i=np.arange(36)
    return life*i/36 if early is None else life*(i/35)**early

def blast(n,seed=5):
    s=Bake(n,seed,scale=.7);f,u=s.charge((.5,.43,.5),(0,0,0),1,34,.06,(.013,.036),(.4,3.4),.7)
    s.g.fuel[:]=f;s.g.heat[:]=f*1.1;s.g.push(*u);return s,moments('blast')
def jet(n,seed=5):
    """Muzzle blast along +x from a bore at x=.08: lumps of burning powder thrown out in a cone, and the
    gas that keeps rushing out of the barrel behind them, so that the fire stays on the muzzle while it lasts.
    The box is long enough for all of it: gas that reaches the end wall is cut off in a straight line."""
    def source(s,dt):
        t=s.g.time;left=1-t/FLOW
        if left<=0:return
        r=np.sqrt((s.y-.5)**2+(s.z-.5)**2);x=s.x-.075;wide=.021+.16*np.clip(x,0,.09)
        c=np.clip((wide*(1+.35*s.rag)-r)*n/2.5+.5,0,1)*(x>0)*(x<.09)*min(1,left*2.5)
        g=s.g;np.maximum(g.fuel,c*.75,out=g.fuel);np.maximum(g.heat,c*1.25,out=g.heat)
        g.push(fx=c*(7.4*left**.6-.5*(g.u[1:]+g.u[:-1]))*min(1,dt*90))
    s=Bake(n,seed,long=1.6,source=source,scale=.8,rise=.8,grow=4.2,burn=15.,black=1.5,cool=1.7,thin=.35,fray=1.2,swirl=(3.4,.25),fine=(4.6,.4),drag=(2.4,1.,12.),thick=70.,fastest=.006)
    f,u=s.charge((.10,.5,.5),(1.5,0,0),.36,40,.10,(.010,.024),(2.,9.),.7)
    # The other half mirrors the first, or the whole jet would lean to one side.
    turn=lambda a,sign=1:sign*a[:,::-1,::-1]
    f=np.maximum(f,turn(f));u=[u[0]+turn(u[0]),u[1]+turn(u[1],-1),u[2]+turn(u[2],-1)]
    s.g.fuel[:]=f;s.g.heat[:]=f*1.1;s.g.push(*u)
    return s,moments('jet')
def puff(n,seed=5):
    s=Bake(n,seed,scale=.8,rise=.0,weight=-.12,grow=0,thin=.35,fray=.9,swirl=(2.4,.3),fine=(3.4,.4),calm=1.6,drag=(1.3,2.,4.),thick=42.,curl=.4)
    f,u=s.charge((.5,.47,.5),(0,0,0),1,26,.09,(.03,.06),(.6,2.2),.95)
    s.g.soot[:]=f;s.g.push(*u);return s,moments('puff')
def flame(n,seed=5):
    def source(s,dt):
        t=s.g.time;r=np.sqrt((s.x-.5-.02*np.sin(t*7))**2+(s.z-.5-.02*np.cos(t*5))**2)
        c=np.clip((.055*(1+.5*s.rag+.25*np.sin(t*11+9*s.x))-r)*n/3,0,1)*(np.abs(s.y-.1)<.03)
        g=s.g;g.fuel[:]=np.maximum(g.fuel,c*.55);g.heat[:]=np.maximum(g.heat,c*.8);g.push(fy=c*dt*9)
    s=Bake(n,seed,source=source,rise=5.5,grow=2.2,burn=4.5,black=.8,cool=1.6,thin=1.1,fray=2.2,swirl=(0,1.5),fine=(0,2.),drag=(1.6,0,1),thick=55.,glow=60.)
    while s.g.time<1.1:s.step(min(4./max(1e-3,s.g.fastest()),.018))
    # Eight more pictures than a loop needs, to blend its end into its start.
    return s,s.g.time+np.arange(44)/36*RUN['flame'][0]
def plume(n,seed=5):
    """Dirt and dust thrown up from the floor. The dirt flies in rays and falls back, the dust hangs."""
    rng=np.random.default_rng(seed+1);rays,per=64,2600
    tilt=np.abs(rng.normal(0,.31,rays));turn=rng.uniform(0,6.283,rays);top=rng.uniform(.9,2.7,rays)*np.exp(-.5*tilt)
    i=np.repeat(np.arange(rays),per);v=top[i]*rng.uniform(.12,1,rays*per)**.8
    off=rng.standard_normal((rays*per,3))*rng.uniform(.006,.042,rays)[i][:,None]
    way=np.stack([np.sin(tilt[i])*np.cos(turn[i]),np.cos(tilt[i]),np.sin(tilt[i])*np.sin(turn[i])],1)+off
    start=np.array([.5,.004,.5])+rng.standard_normal((rays*per,3))*np.array([.03,0,.03])
    wander=rng.standard_normal((rays*per,3));mass=(rng.uniform(.3,1.7,rays*per)**2).astype(F)
    fall,drag=1.5,1.9
    def where(t):
        e=(1-np.exp(-drag*t))/drag;p=start+way*v[:,None]*e;p[:,1]-=fall/drag*(t-e)
        return p+wander*.016*np.sqrt(t)*np.minimum(1,v)[:,None]
    def solid():
        d=np.zeros(s.g.shape,F);t=s.g.time;p=where(t);splat(d,p[p[:,1]>0],mass[p[:,1]>0])
        d*=n**3/(rays*per)*.016*np.exp(-t*.9);return uniform_filter(d,3) if n>70 else d
    def source(s,dt):
        s.g.soot+=solid()*dt*1.5
    s=Bake(n,seed,floor=True,source=source,rise=0,weight=.35,grow=0,thin=.35,fray=.5,swirl=(1.6,.3),fine=(2.6,.45),calm=1.4,drag=(1.3,0.,4.),thick=60.,curl=.5)
    s.solid=solid
    q=np.sqrt((s.x-.5)**2+(s.z-.5)**2);low=np.clip((.11*(1+.5*s.rag)-np.sqrt(q*q+4*s.y**2))*n/4,0,1)
    s.g.soot[:]=low;s.g.push(low*(s.x-.5)*24,None,low*(s.z-.5)*24);return s,moments('plume')
LOOKS=dict(blast=blast,jet=jet,puff=puff,flame=flame,plume=plume)
if __name__=='__main__':
    name,n,out=sys.argv[1],int(sys.argv[2]),sys.argv[3]
    t0=time.time();s,times=LOOKS[name](n)
    np.save(f'{out}/{name}.npy',s.run(times));print(name,n,round(time.time()-t0),'s')
