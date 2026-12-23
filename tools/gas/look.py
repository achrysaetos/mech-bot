"""Turns a gas state into a picture that can be lit later: how much light it sends to the eye when lit
from the right, left, top, bottom, front and back, how much it covers, and how brightly it burns."""
import numpy as np
F=np.float32
def shade(density,heat,thick,glow):
    """density,heat are [x,y,z] with the eye at +z. Returns [y,x] arrays, y down."""
    d=np.maximum(density,0)*thick/density.shape[0]
    half=.5*d
    def through(axis,back):
        a=np.flip(d,axis) if back else d
        t=np.cumsum(a,axis,dtype=F)
        t=np.flip(t,axis) if back else t
        return t-half
    view=through(2,True)
    see=np.exp(-view)
    part=see*(1-np.exp(-d))
    alpha=1-np.exp(-d.sum(2))
    def lit(t):
        # Light that has been scattered many times goes further than light that comes straight.
        return .62*np.exp(-t)+.28*np.exp(-.32*t)+.1*np.exp(-.08*t)
    norm=1/np.maximum(alpha,1e-4)
    six=[(part*lit(through(ax,back))).sum(2)*norm for ax,back in ((0,True),(0,False),(1,True),(1,False),(2,True),(2,False))]
    fire=np.maximum(heat,0)
    e=(see*glow*fire**3*np.minimum(1,4*fire)/density.shape[0]).sum(2)
    turn=lambda a:np.flipud(a.T).astype(F)
    return [turn(a) for a in six],turn(alpha),turn(e)
