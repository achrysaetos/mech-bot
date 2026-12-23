// Puts sounds in the air: where they are, how far, through which walls, in which room, and how loud all of it is together.
// Works on a live AudioContext and on an OfflineAudioContext. It knows nothing about mechs.
// `stock` holds the sounds that have been baked so far, see bank.js.
import {RATE, db} from './dsp.js'

const {min,max,exp,abs,hypot,tanh,log10}=Math,clamp=(n,lo,hi)=>max(lo,min(hi,n))
const NEAR=24                   // metres at which a sound has the level in its recipe
const SOUND=343                 // metres a second
const MOST=56                   // one-shots at once. The faintest goes first
// The curve of the limiter covers twice full scale. The compressor adds 5 dB by itself, which goes away here too.
const HALF=.5*.72
const FAINT=.0009               // below this nobody hears it

export class Mixer{
  constructor(context,{stock,volume=1}){
    const c=this.context=context,node=(type,props={})=>{
      const n=c['create'+type]()
      for(const k in props)n[k] instanceof AudioParam?n[k].value=props[k]:n[k]=props[k]
      return n
    }
    this.node=node;this.stock=stock;this.voices=new Set();this.pace=1;this.head=0
    this.ear={x:0,y:0,z:0};this.side={x:1,z:0};this.front={x:0,z:1}
    // The world goes through one filter, so that a blow to the head can dull it. Warnings do not.
    this.out=node('Gain',{gain:volume});this.glue=node('DynamicsCompressor',{threshold:-13,knee:10,ratio:2.6,attack:.006,release:.18})
    this.stop=node('WaveShaper',{oversample:'4x'});this.stop.curve=Float32Array.from({length:2049},(_,i)=>{const x=(i/1024-1)*2,a=abs(x);return a<.7?x:Math.sign(x)*(.7+.27*tanh((a-.7)/.27))})
    this.half=node('Gain',{gain:HALF})
    this.dull=node('BiquadFilter',{type:'lowpass',frequency:20000,Q:.5})
    this.world=node('Gain');this.bed=node('Gain');this.close=node('Gain');this.wet=node('Gain');this.echo=node('Convolver',{normalize:false})
    this.echoes=node('Gain',{gain:.55})
    this.world.connect(this.dull);this.bed.connect(this.dull)
    this.wet.connect(this.echo).connect(this.echoes).connect(this.dull)
    this.dull.connect(this.glue);this.close.connect(this.glue)
    this.glue.connect(this.out).connect(this.half).connect(this.stop).connect(c.destination)
  }
  // The echo of the place is baked like any other sound, and may come late.
  resound(){
    const s=this.stock.get('place.echo')
    if(s&&this.echo.buffer!==s.room)this.echo.buffer=s.room
  }
  get now(){return this.context.currentTime}
  // Nothing may be planned while the clock stands still, or all of it would come at once later.
  get live(){return this.context.state==='running'||!!this.context.startRendering}
  has(name){return this.stock.has(name)}
  listen(ear,yaw){
    Object.assign(this.ear,ear)
    // Yaw 0 looks along +Z, where the right hand is at -X.
    this.front.x=Math.sin(yaw);this.front.z=Math.cos(yaw);this.side.x=-this.front.z;this.side.z=this.front.x
  }
  // What a place in the world does to a sound: level, left or right, treble that is left, echo, and how late it comes.
  hear([x,y,z],behind=0){
    const dx=x-this.ear.x,dy=y-this.ear.y,dz=z-this.ear.z,d=hypot(dx,dy,dz)||1e-3,flat=hypot(dx,dz)||1e-3
    const ahead=(dx*this.front.x+dz*this.front.z)/flat,level=NEAR/(NEAR+1.05*max(0,d-NEAR*.4))
    return {d,level:level*(1-.45*behind),pan:clamp((dx*this.side.x+dz*this.side.z)/flat*min(1,flat/9),-1,1)*.82,
      top:max(500,20000*exp(-d/150)*(1-.84*behind)*(ahead<0?.75:1)),wet:clamp(.1+d/210+.18*behind,0,.62),late:max(0,d-NEAR)/SOUND}
  }
  pick(s){
    const n=s.wide?s.buffers.length>>1:s.buffers.length
    let k=n>1?Math.floor(Math.random()*(n-1)):0
    if(n>1&&k>=s.last)k++
    return s.last=k
  }
  chain(source,s,{level,pan,top,wet},bus){
    const gain=this.node('Gain',{gain:level})
    let tail=source
    if(top<17000){const f=this.node('BiquadFilter',{type:'lowpass',frequency:top,Q:.4});tail=tail.connect(f);source.top=f.frequency}
    tail=tail.connect(gain)
    const p=this.node('StereoPanner',{pan});tail.connect(p).connect(bus)
    let send=null
    if(wet>0){send=this.node('Gain',{gain:wet});p.connect(send).connect(this.wet)}
    return {gain:gain.gain,pan:p.pan,top:source.top??null,send:send?.gain??null}
  }
  // Play a sound once. at: where in the world, or null for right here. gain in dB. when: seconds from now.
  play(name,{at=null,gain=0,rate=1,when=0,behind=0,bus=null,wet,follow=null,near=false}={}){
    const s=this.stock.get(name)
    if(!s||!this.live)return null
    const h=at?this.hear(at,behind):{level:1,pan:0,top:20000,wet:0,late:0},level=h.level*db(s.db+gain)
    if(wet!==undefined)h.wet=wet
    if(near)h.late=0
    if(level<FAINT)return null
    const start=this.now+max(0,when)+h.late,k=this.pick(s),speed=clamp(rate*this.drag,.2,4)
    const voice={name,level,rate,follow,loud:db(s.db+gain),sources:[],params:[],end:0}
    for(const [buffer,pan] of s.wide?[[s.buffers[k*2],-.9],[s.buffers[k*2+1],.9]]:[[s.buffers[k],h.pan]]){
      const source=this.node('BufferSource',{buffer});source.playbackRate.value=speed
      voice.params.push(this.chain(source,s,{...h,level,pan},bus||(at?this.world:s.wide?this.bed:this.close)))
      source.start(start);voice.sources.push(source);voice.end=start+buffer.duration/speed
    }
    voice.sources[0].onended=()=>this.voices.delete(voice)
    this.voices.add(voice);this.thin()
    return voice
  }
  // Sounds that belong to something that moves go along with it.
  track(){
    for(const v of this.voices){
      if(!v.follow)continue
      const h=this.hear(v.follow()),[p]=v.params
      p.gain.setTargetAtTime(h.level*v.loud,this.now,.05);p.pan.setTargetAtTime(h.pan,this.now,.05)
      if(p.top)p.top.setTargetAtTime(h.top,this.now,.05)
    }
  }
  // Too many at once: let go of the faintest that has been heard already.
  thin(){
    if(this.voices.size<=MOST)return
    let worst=null
    for(const v of this.voices)if(!worst||v.level*min(1,v.end-this.now)<worst.level*min(1,worst.end-this.now))worst=v
    this.cut(worst,.03)
  }
  cut(voice,time=.06){
    if(!voice||!this.voices.has(voice))return
    this.voices.delete(voice)
    const t=this.now
    for(const p of voice.params){p.gain.cancelScheduledValues(t);p.gain.setTargetAtTime(0,t,time/3)}
    for(const s of voice.sources)try{s.stop(t+time*2)}catch{}
  }
  // A sound that goes on until `end`. set() moves it; call it as often as you like.
  hold(name,bus=null){
    const s=this.stock.get(name)
    if(!s||!this.live)return null
    const {node}=this,parts=(s.wide?[-.9,.9]:[0]).map((pan,i)=>{
      const source=node('BufferSource',{buffer:s.buffers[i],loop:true}),top=node('BiquadFilter',{type:'lowpass',frequency:19000,Q:.4}),gain=node('Gain',{gain:0}),place=node('StereoPanner',{pan}),send=node('Gain',{gain:0})
      source.connect(top).connect(gain).connect(place).connect(bus||(s.wide?this.bed:this.world));place.connect(send).connect(this.wet)
      source.start(this.now,Math.random()*s.buffers[i].duration)
      return {source,top,gain,place,send}
    })
    const to=(param,v,time)=>param.setTargetAtTime(v,this.now,time)
    return {name,set:({at=null,gain=0,rate=1,behind=0,time=.06}={})=>{
      const h=at?this.hear(at,behind):{level:1,pan:0,top:19000,wet:0}
      for(const p of parts){
        to(p.gain.gain,gain===-Infinity?0:h.level*db(s.db+gain),time);to(p.source.playbackRate,clamp(rate*this.drag,.1,4),time)
        to(p.top.frequency,min(19000,h.top),time);to(p.send.gain,h.wet,time)
        if(!s.wide)to(p.place.pan,h.pan,time)
      }
    },end:(time=.12)=>{for(const p of parts){to(p.gain.gain,0,time);try{p.source.stop(this.now+time*6)}catch{}}}}
  }
  // How much slower sound runs when the fight does. Not as slow as the picture, or it would be mud.
  get drag(){return .42+.58*this.pace}
  tempo(pace){
    if(abs(pace-this.pace)<.004)return
    this.pace=pace
    for(const v of this.voices)for(const s of v.sources)s.playbackRate.setTargetAtTime(clamp(v.rate*this.drag,.2,4),this.now,.05)
  }
  // Something loud just went off: everything that hums steps back for a moment.
  duck(depth=6,time=.35){
    const t=this.now,g=this.bed.gain
    if(!this.live)return
    g.cancelScheduledValues(t);g.setTargetAtTime(db(-depth),t,.01);g.setTargetAtTime(1,t+.06,time)
  }
  // A blow to the head: the world goes dull and comes back over `time` seconds. force 0 to 1.
  daze(force,time=1.4){
    if(!this.live)return
    const t=this.now,f=this.dull.frequency
    f.cancelScheduledValues(t);f.setTargetAtTime(20000*(420/20000)**clamp(force,0,1),t,.012);f.setTargetAtTime(20000,t+.12+.5*time*force,time*.45)
  }
  // Down and up again when the fight stops and goes on.
  fade(to){if(this.live)this.half.gain.setTargetAtTime(HALF*to,this.now,.02);else this.half.gain.value=HALF*to}
  set volume(v){this.out.gain.setTargetAtTime(v,this.now,.03)}
  hush(){for(const v of [...this.voices])this.cut(v,.05)}
}
export {NEAR}
export const louder=ratio=>20*log10(max(1e-4,ratio))
