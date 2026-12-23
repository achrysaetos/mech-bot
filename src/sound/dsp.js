// The workshop where every sound is made. Plain arithmetic on arrays of samples: no browser, no files.
// A take is a mono Float32Array at RATE samples a second. Times are in seconds, pitches in hertz.
export const RATE=44100

const {PI,sin,cos,exp,log,abs,min,max,sqrt,tanh,floor,round,pow}=Math,TAU=PI*2
const CONTROL=32                // samples between two settings of a filter that moves
export const count=seconds=>max(1,round(seconds*RATE))
export const mix=(a,b,u)=>a+(b-a)*u
export const glide=(a,b,u)=>a*pow(b/a,u)
export const between=(rnd,a,b)=>a+(b-a)*rnd()
const value=(f,t)=>typeof f==='function'?f(t):f

// The same seed always gives the same sound.
export function dice(seed){
  let s=seed>>>0
  return ()=>{
    s=s+0x6D2B79F5>>>0
    let t=Math.imul(s^s>>>15,s|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return ((t^t>>>14)>>>0)/4294967296
  }
}
export const seedOf=name=>{let h=2166136261;for(const c of name)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}

// ---- Sources ----
export const silence=seconds=>new Float32Array(count(seconds))
// Any function of time.
export function draw(seconds,f){
  const x=silence(seconds)
  for(let i=0;i<x.length;i++)x[i]=f(i/RATE,i)
  return x
}
export function white(rnd,seconds){
  const x=silence(seconds)
  for(let i=0;i<x.length;i++)x[i]=rnd()*2-1
  return x
}
// Equal power in every octave.
export function pink(rnd,seconds){
  const x=silence(seconds)
  let a=0,b=0,c=0
  for(let i=0;i<x.length;i++){
    const w=rnd()*2-1
    a=.99765*a+w*.099046;b=.963*b+w*.2965164;c=.57*c+w*1.0526913
    x[i]=(a+b+c+w*.1848)*.24
  }
  return x
}
// Rumble: the power falls 6 dB with every octave.
export function brown(rnd,seconds){
  const x=silence(seconds)
  let y=0
  for(let i=0;i<x.length;i++){y=.995*y+(rnd()*2-1)*.1;x[i]=y}
  return x
}
// Random clicks, `rate` a second (a number or a function of time). `skew` above 1 makes most of them faint.
export function crackle(rnd,seconds,rate,skew=3){
  const x=silence(seconds)
  for(let i=0;i<x.length;i++)if(rnd()<value(rate,i/RATE)/RATE)x[i]=(rnd()<.5?-1:1)*pow(rnd(),skew)
  return x
}
// A pitch that may move, with overtones given as levels: [1,.5,.3] is the pitch and two above it.
export function tone(seconds,pitch,overtones=[1],phase=0){
  const x=silence(seconds),moves=typeof pitch==='function'
  let p=phase*TAU,step=TAU*value(pitch,0)/RATE
  for(let i=0;i<x.length;i++){
    if(moves&&i%8===0)step=TAU*pitch(i/RATE)/RATE
    p+=step
    let y=0
    for(let k=0;k<overtones.length;k++)if(overtones[k]&&step*(k+1)<PI)y+=overtones[k]*sin(p*(k+1))
    x[i]=y
  }
  return x
}
// A sine whose pitch falls (or rises) from one value to another and settles after about 3 x `time`.
export const fall=(seconds,from,to,time)=>tone(seconds,t=>to+(from-to)*exp(-t/time))

// ---- Things that ring ----
// A set of [pitch, seconds until it is 60 dB down, level], struck by `strike` (a take, or a single click).
export function ring(seconds,modes,strike=null){
  const x=silence(seconds)
  for(const [f,t60,level] of modes){
    if(f>=RATE*.47||f<=0)continue
    const w=TAU*f/RATE,r=exp(-6.9078/(t60*RATE)),a=2*r*cos(w),b=-r*r,g=level*sin(w)
    let y1=0,y2=0
    if(strike){
      const n=strike.length
      for(let i=0;i<x.length;i++){const y=a*y1+b*y2+(i<n?g*strike[i]:0);y2=y1;y1=y;x[i]+=y}
    }else{
      const end=min(x.length,count(t60*1.3))
      y1=g
      for(let i=0;i<end;i++){x[i]+=y1;const y=a*y1+b*y2;y2=y1;y1=y}
    }
  }
  return x
}
// The pitches of a loose steel plate. `low` is its deepest one: big armour 60 to 200, a hatch 400, a bolt 3000.
// `life` is how long the deepest rings, `dull` how much faster the high ones die, `count` how many there are.
export function plate(rnd,{low,life=.6,dull=.6,count:most=24,ratio=.62,bright=.7}){
  const all=[]
  for(let m=1;m<9;m++)for(let n=0;n<9;n++)all.push((m*m+(n*ratio)**2)*between(rnd,.965,1.035))
  all.sort((a,b)=>a-b)
  return all.slice(0,most).map(k=>{
    const f=low*k/all[0],up=f/low
    return [f,life*pow(up,-dull)*between(rnd,.7,1.3),pow(up,-(1-bright))*between(rnd,.35,1)*(rnd()<.5?-1:1)]
  })
}
// A short knock to strike things with. Harder is brighter and shorter.
export function knock(rnd,hard=.5){
  const n=mix(.012,.0012,hard)
  return shape(white(rnd,n*2),t=>exp(-t/(n*.4)))
}

// ---- Shaping ----
export function shape(x,f){
  for(let i=0;i<x.length;i++)x[i]*=f(i/RATE)
  return x
}
// Quick rise, then an exponential fall. `time` is the time to fall to a third.
export const fade=(x,time,rise=0,hold=0)=>shape(x,t=>(rise&&t<rise?t/rise:1)*(t>rise+hold?exp(-(t-rise-hold)/time):1))
// Straight lines between [time, level] points.
export function envelope(x,points){
  let k=0
  return shape(x,t=>{
    while(k<points.length-1&&points[k+1][0]<=t)k++
    const [a,u]=points[k],[b,v]=points[k+1]||points[k]
    return b>a?mix(u,v,min(1,max(0,(t-a)/(b-a)))):u
  })
}
export function gain(x,by){for(let i=0;i<x.length;i++)x[i]*=by;return x}
export const db=n=>pow(10,n/20)
// Push it into the limits of a loudspeaker: louder, denser, dirtier. `lean` bends one side more than the other.
export function drive(x,by,lean=0){
  const rest=tanh(lean),top=1/tanh(by)
  for(let i=0;i<x.length;i++)x[i]=(tanh(x[i]*by+lean)-rest)*top
  return x
}
// Second-order filter. `at` can be a function of time. Kinds: low, high, band, notch, peak, shelf (treble, `boost` in dB).
export function filter(x,kind,at,q=.707,boost=0){
  const moves=typeof at==='function',y=new Float32Array(x.length),A=pow(10,boost/40)
  let b0=0,b1=0,b2=0,a1=0,a2=0,x1=0,x2=0,y1=0,y2=0
  const set=f=>{
    const w=TAU*min(max(f,8),RATE*.47)/RATE,c=cos(w),s=sin(w)/(2*q)
    let a0=1+s
    if(kind==='low'){b0=b2=(1-c)/2;b1=1-c}
    else if(kind==='high'){b0=b2=(1+c)/2;b1=-1-c}
    else if(kind==='band'){b0=s;b1=0;b2=-s}
    else if(kind==='notch'){b0=b2=1;b1=-2*c}
    else if(kind==='peak'){b0=1+s*A;b1=-2*c;b2=1-s*A;a0=1+s/A;a1=-2*c/a0;a2=(1-s/A)/a0;b0/=a0;b1/=a0;b2/=a0;return}
    else if(kind==='shelf'){
      const r=2*sqrt(A)*s
      b0=A*(A+1+(A-1)*c+r);b1=-2*A*(A-1+(A+1)*c);b2=A*(A+1+(A-1)*c-r)
      a0=A+1-(A-1)*c+r;a1=2*(A-1-(A+1)*c)/a0;a2=(A+1-(A-1)*c-r)/a0;b0/=a0;b1/=a0;b2/=a0;return
    }else throw Error('No filter '+kind)
    a1=-2*c/a0;a2=(1-s)/a0;b0/=a0;b1/=a0;b2/=a0
  }
  set(value(at,0))
  for(let i=0;i<x.length;i++){
    if(moves&&i%CONTROL===0)set(at(i/RATE))
    const v=x[i],o=b0*v+b1*x1+b2*x2-a1*y1-a2*y2
    x2=x1;x1=v;y2=y1;y1=o;y[i]=o
  }
  return y
}
export const low=(x,at,q)=>filter(x,'low',at,q)
export const high=(x,at,q)=>filter(x,'high',at,q)
export const band=(x,at,q=1)=>filter(x,'band',at,q)

// ---- Putting together ----
// Layers of [take, start, level]. As long as `seconds`, or as the last layer needs.
export function stack(layers,seconds=0){
  const x=new Float32Array(seconds?count(seconds):max(...layers.map(([y,at=0])=>y.length+round(at*RATE))))
  for(const [y,at=0,level=1] of layers){
    const from=round(at*RATE),end=min(y.length,x.length-from)
    for(let i=max(0,-from);i<end;i++)x[from+i]+=y[i]*level
  }
  return x
}
// Echoes: [delay, level, treble limit].
export const echo=(x,taps,seconds=0)=>stack([[x],...taps.map(([at,level,top=20000])=>[top<18000?low(x,top):x,at,level])],seconds)
// Play it faster or slower, as a tape would. `rate` can be a function of time.
export function tape(x,rate,seconds=0){
  const y=new Float32Array(seconds?count(seconds):floor(x.length/value(rate,0)))
  let p=0
  for(let i=0;i<y.length;i++){
    const k=floor(p),u=p-k
    if(k+1<x.length)y[i]=mix(x[k],x[k+1],u)
    p+=value(rate,i/RATE)
  }
  return y
}
// Make the end run into the start, so that it can go round for ever. It gets `over` seconds shorter.
export function loop(x,over=.25){
  const n=count(over),y=x.slice(0,x.length-n),from=x.length-n
  for(let i=0;i<n;i++){const u=i/n;y[i]=x[i]*sqrt(u)+x[from+i]*sqrt(1-u)}
  return y
}
// Scatter many small sounds. make(i) gives a take, `when` a random time in seconds, `level` how loud it is then.
export function scatter(rnd,seconds,many,{make,when=()=>rnd()*seconds,level=()=>1}){
  const x=silence(seconds)
  for(let i=0;i<many;i++){
    const at=when(i),y=make(i),g=level(at,i),from=round(at*RATE),end=min(y.length,x.length-from)
    for(let k=0;k<end;k++)x[from+k]+=y[k]*g
  }
  return x
}

// ---- Recordings ----
// Real sounds from the public domain, listed in clips/credits.json. bank.js and tools/clips.mjs fill the shelf.
export const shelf={}
// A copy to work on. `rate` below 1 makes it bigger and slower. `from` and `to` cut it, in seconds of the original.
export function clip(name,{rate=1,from=0,to=Infinity}={}){
  const whole=shelf[name]
  if(!whole)throw Error('No recording '+name)
  const x=whole.slice(round(from*RATE),to===Infinity?whole.length:round(to*RATE))
  return rate===1?x:tape(rate>1?low(x,RATE*.45/rate):x,rate)
}
// Bring a layer to a known peak, so that the levels in a stack mean something.
export function level(x,to=1){const p=peak(x);return p?gain(x,to/p):x}
// A steady sound as long as you like, out of a short recording: overlapping pieces from random places.
export function weave(rnd,x,seconds,piece=.5){
  const n=min(count(piece),x.length-1),hop=n>>1,out=new Float32Array(count(seconds)+n)
  for(let at=0;at+n<=out.length;at+=hop){
    const from=floor(rnd()*(x.length-n))
    for(let i=0;i<n;i++)out[at+i]+=x[from+i]*sin(PI*i/n)
  }
  return out.slice(hop,hop+count(seconds))
}
// Harder (more than 0) or softer attack, without touching the tail.
export function snap(x,by){
  let quick=0,slow=0
  for(let i=0;i<x.length;i++){
    const v=abs(x[i])
    quick+=(v-quick)*(v>quick?.09:.0012);slow+=(v-slow)*(v>slow?.0016:.0012)
    x[i]*=pow((quick+1e-4)/(slow+1e-4),by)**.5
  }
  return x
}

// ---- The two things that make a war machine ----
// The blast of a charge that burns at once. `size` is how long the pressure lasts, in milliseconds:
// .4 a machine gun, 1.2 a 30 mm cannon, 3 a tank gun, 6 a howitzer, 12 a bomb.
export function blast(rnd,{size,seconds=.6+size*.28,crack=1,punch=1,boom=1,dirt=1,push=2.2}){
  const T=size/1000,big=sqrt(size),tail=.05+.045*size
  // The shock wave: straight up, down through zero, and a long shallow suck back.
  const shock=draw(min(seconds,T*12+.004),t=>(1-t/T)*exp(-1.1*t/T))
  const snap=high(fade(white(rnd,min(seconds,.08)),.006+.0022*big),1500/big+300)
  // Burning gas: noise that starts bright and quickly loses its treble. Most of what a small speaker can give.
  const gas=high(low(fade(white(rnd,seconds),.03*big+.014,.0006),t=>700+11000*exp(-t/(.02*big+.01)),.7),150/big)
  // The air rolls away over open ground.
  const roll=high(low(fade(pink(rnd,seconds),tail*2.4,.004),t=>380+4200/big*exp(-t/(tail*1.3)),.6),55)
  // What you feel in the chest: a pitch that drops into the floor.
  const deep=fade(fall(seconds,230/big+52,104/big+27,.018*big+.008),.05*big+.03,.0012)
  const x=stack([[shock,0,.7*crack],[snap,0,1.1*crack],[gas,.0004,1.9*punch*dirt],[deep,.0008,.95*punch],[roll,.004,2.2*boom]],seconds)
  return high(drive(x,push,.12),26)
}
// Rocket exhaust. The crackle comes from pressure waves that stand up steeper than they fall.
export function jet(rnd,seconds,{top=2600,deep=70,rough=.7}){
  const n=white(rnd,seconds),flutter=low(white(rnd,seconds),11)
  for(let i=0;i<n.length;i++)n[i]*=1+rough*7*flutter[i]
  const body=low(high(n,deep*1.6),top*1.4,.6),x=stack([[body,0,1.6],[high(low(brown(rnd,seconds),deep*3),38),0,1.3],[high(white(rnd,seconds),5200),0,.16]],seconds)
  for(let i=0;i<x.length;i++)x[i]=x[i]>0?x[i]*(1+rough*x[i]):x[i]*.86
  return drive(x,1.5)
}

// ---- Measuring ----
// How loud it seems: the loudest tenth of a second, with the ear's preference for treble over rumble. In dB.
export function loudness(x){
  const y=filter(high(x,70,.6),'shelf',1700,.7,4),n=count(.1),hop=n>>1
  let best=0,first=0
  const step=from=>{let s=0;for(let i=from;i<min(y.length,from+hop);i++)s+=y[i]*y[i];return s}
  for(let i=0;i<max(1,y.length);i+=hop){const s=step(i);best=max(best,first+s);first=s}
  return 10*log(best/n+1e-12)/Math.LN10
}
export const peak=x=>{let p=0;for(let i=0;i<x.length;i++){const v=abs(x[i]);if(v>p)p=v}return p}
// Ready to play: no rumble below hearing, no silence at the end, no click, and always the same loudness.
export function finish(x,{loops=false,level=-18}={}){
  let y=x
  if(!loops){
    y=high(x,18,.7)
    const quiet=peak(y)*.0012
    let end=y.length
    while(end>64&&abs(y[end-1])<quiet)end--
    y=y.slice(0,end)
    const n=min(end,count(.008))
    for(let i=0;i<n;i++)y[end-1-i]*=i/n
  }
  return gain(y,db(level-loudness(y)))
}
