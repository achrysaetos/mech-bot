// The arena itself: the people, the horn, the sirens, the crane, the crews, and the echo of the place.
import {RATE, count, white, pink, brown, tone, fall, ring, plate, knock, fade, shape, drive, low, high, band, stack, loop, between, mix, scatter, silence, dice} from './dsp.js'
import {clack, ram, slide, arcs, casing} from './parts.js'

const {exp,sin,cos,PI,min,max,sqrt,floor,round}=Math,TAU=PI*2

// ---- People ----
// The mouth as three resonances: [pitch, width, level] for each vowel.
const VOWELS={ah:[[730,90,1],[1120,110,.55],[2500,160,.2]],oh:[[520,80,1],[880,90,.5],[2450,160,.12]],oo:[[340,60,1],[820,90,.25],[2300,150,.06]],eh:[[570,80,1],[1780,130,.45],[2550,160,.22]]}
// Many throats at once, each with its own pitch, start and wobble. `song(k)` gives one voice: {pitch(t), level(t)}.
function choir(rnd,seconds,many,vowel,song){
  const x=silence(seconds)
  for(let k=0;k<many;k++){
    const {pitch,level}=song(k),wobble=between(rnd,4.5,6.5),depth=between(rnd,.008,.03),turn=rnd()*TAU
    let p=rnd(),step=0,g=0
    for(let i=0;i<x.length;i++){
      if(i%64===0){const t=i/RATE;step=pitch(t)*(1+depth*sin(TAU*wobble*t+turn)+.012*(rnd()-.5))/RATE;g=level(t)}
      p+=step;if(p>=1)p-=1
      // A pulse of air, rough in a shout.
      x[i]+=g*(p<.36?sin(PI*p/.36)**2-.32:-.32)*(1+.3*(rnd()-.5))
    }
  }
  const breath=high(x,180)
  return stack(VOWELS[vowel].map(([f,w,g])=>[band(breath,f,f/w/1.8),0,g]),seconds)
}
const throat=rnd=>rnd()<.68?between(rnd,150,265):between(rnd,265,420)
function murmur(rnd,s){
  const talk=choir(rnd,s,46,'eh',()=>{const f=throat(rnd)*.8,a=rnd()*TAU,b=between(rnd,.5,1.7),q=rnd()*TAU;return {pitch:t=>f*(1+.14*sin(TAU*b*t+a)),level:t=>max(0,sin(TAU*b*1.7*t+q)-.1)**.7}})
  return stack([[talk,0,1],[band(pink(rnd,s),620,.5),0,1.1]],s)
}
// It starts here and there and catches. `rise` seconds until all of them are in, `hold` how long they keep it up.
function roar(rnd,{seconds,rise,hold,vowel='ah',lift=1.35,many=80}){
  const end=t=>t<hold?1:exp(-(t-hold)/((seconds-hold)*.33))
  const people=choir(rnd,seconds,many,vowel,()=>{const f=throat(rnd)*lift,at=rise*rnd()**.6,up=between(rnd,.08,.3),stop=hold+(seconds-hold)*rnd();return {pitch:t=>f*(.82+.25*min(1,max(0,t-at)/up)-.12*max(0,t-stop)),level:t=>t<at?0:min(1,(t-at)/up)*(t>stop?exp(-(t-stop)*3):1)*end(t)}})
  const air=shape(band(pink(rnd,seconds),1150,.45),t=>min(1,t/rise)**1.4*end(t))
  const claps=scatter(rnd,seconds,round(seconds*140),{make:()=>fade(band(white(rnd,.02),between(rnd,900,2300),1.3),.004),when:()=>rise*.5+(seconds-rise*.5)*rnd(),level:t=>.35*rnd()*end(t)})
  return stack([[people,0,1],[air,0,2.6],[claps,0,.8]],seconds)
}
// "Oh!": everybody sees the same thing at the same time.
const gasp=rnd=>choir(rnd,1.7,70,'oh',()=>{const f=throat(rnd)*1.25,at=.12*rnd();return {pitch:t=>f*(1.12-.32*min(1,max(0,t-at)/.9)),level:t=>t<at?0:min(1,(t-at)/.07)*exp(-max(0,t-at-.3)/.33)}})

// ---- Horns ----
// Compressed air through a trumpet as long as a truck.
function horn(rnd,seconds,chord=[62,78,93]){
  const x=stack(chord.map((f,i)=>[tone(seconds,t=>f*(1-.05*exp(-t/.06))*(1+.002*sin(t*TAU*5.3+i)),[1,.9,.95,.8,.75,.6,.55,.45,.4,.3,.28,.22,.2,.15,.12,.1]),i*.012,.4]))
  return shape(stack([[drive(x,2.6),0,1],[band(white(rnd,seconds),900,.6),0,.16]],seconds),t=>min(1,t/.05)*min(1,(seconds-t)/.22))
}
const siren=s=>drive(tone(s,t=>mix(410,930,.5-.5*cos(TAU*t/s*2)),[1,.55,.5,.3,.25,.15]),2.2)
const beep=(pitch,s)=>shape(drive(tone(s,pitch,[1,.1,.45,.05,.2]),2),t=>min(1,t/.004)*min(1,(s-t)/.03))

export const PLACE={
  // --- the stands ---
  murmur:{db:-20,loops:true,wide:true,make:rnd=>loop(murmur(rnd,7),1)},
  cheer:{db:-9,takes:2,wide:true,make:rnd=>roar(rnd,{seconds:4,rise:.5,hold:1.3})},
  roar:{db:-3,takes:1,wide:true,make:rnd=>roar(rnd,{seconds:8,rise:.7,hold:4,lift:1.5,many:110})},
  gasp:{db:-10,takes:2,wide:true,make:gasp},
  // --- the match ---
  count:{db:-9,takes:1,make:()=>beep(440,.22)},
  go:{db:-1,takes:1,make:rnd=>horn(rnd,1.7)},
  bell:{db:-1,takes:1,make:rnd=>stack([[horn(rnd,.75,[58,73,87]),0,1],[horn(rnd,1.5,[58,73,87]),.9,1]])},
  finish:{db:0,takes:1,make:rnd=>horn(rnd,3.2,[52,65,78,104])},
  siren:{db:-11,takes:1,make:()=>{const s=3.2;return shape(siren(s),t=>min(1,t/.2)*min(1,(s-t)/.3))}},
  // The ring that closes: a field that hums and spits.
  ring:{db:-19,loops:true,make:rnd=>{const s=3;return loop(stack([[drive(tone(s,50*3/3,[1,.9,.8,.7,.5,.45,.4,.3]),2),0,.4],[arcs(rnd,s,50),0,.5],[band(white(rnd,s),2400,.8),0,.2]],s),.4)}},
  // --- the place at rest: big fans and air in a big room ---
  air:{db:-26,loops:true,wide:true,make:rnd=>{const s=6;return loop(stack([[low(brown(rnd,s),130),0,3],[band(pink(rnd,s),380,.6),0,.5],[tone(s,48,[.4,.3,.12]),0,.12]],s),1)}},
  // --- the crane ---
  winch:{db:-16,takes:1,make:rnd=>{const s=4;return shape(stack([[drive(tone(s,t=>132*(1+.02*sin(t*9)),[1,.7,.6,.5,.35,.25]),2),0,.5],[scatter(rnd,s,56,{make:()=>clack(rnd,{size:.9,life:.05}),when:i=>i*s/56,level:()=>between(rnd,.2,.5)}),0,.7],[band(pink(rnd,s),900,.6),0,.4]],s),t=>min(1,t/.3)*min(1,(s-t)/.2))}},
  setdown:{db:-3,takes:1,make:rnd=>stack([[clack(rnd,{size:6,life:.45,dirt:.8}),0,1.2],[clack(rnd,{size:4,life:.3}),.13,.7],[slide(rnd,.4,{from:700,to:300,rough:140}),.05,.4]])},
  lamp:{db:-14,takes:1,make:rnd=>stack([[clack(rnd,{size:2.2,life:.2}),0,1],[fade(tone(.8,100,[.6,.5,.4,.3,.3,.2,.2]),.25),.01,.25]])},
  // --- the crews ---
  wrench:{db:-14,takes:3,make:rnd=>{const n=round(between(rnd,9,20)),s=n*.046+.4;return stack([[scatter(rnd,s,n,{make:()=>clack(rnd,{size:.8,life:.05,hard:.9}),when:i=>.12+i*.046,level:()=>between(rnd,.7,1)}),0,1],[shape(tone(s,t=>620*min(1,t/.1)*(1-.3*(t>.12?1:0)),[1,.6,.5,.4,.3]),t=>min(1,t/.05)*min(1,max(0,s-.15-t)/.2)),0,.22],[shape(high(white(rnd,s),2400),t=>min(1,max(0,s-.1-t)/.1)),0,.12]],s)}},
  weld:{db:-19,takes:2,make:rnd=>{const s=between(rnd,1,1.9);return shape(stack([[arcs(rnd,s,120,12000),0,1],[band(white(rnd,s),5200,.7),0,.35],[tone(s,100,[.5,.6,.4,.4,.3]),0,.12]],s),t=>min(1,t/.01)*min(1,(s-t)/.03))}},
  grind:{db:-19,takes:2,make:rnd=>{const s=between(rnd,.9,1.6);return shape(stack([[band(white(rnd,s),3900,1.2),0,1],[drive(tone(s,t=>1180*(1-.12*sin(PI*t/s)),[1,.7,.5,.4,.2]),2),0,.3]],s),t=>min(1,t/.08)*min(1,(s-t)/.12))}},
  hoist:{db:-15,takes:1,make:rnd=>stack([[ram(rnd,1.6,{pitch:96,hiss:.6}),0,1],[clack(rnd,{size:3,life:.25}),1.55,1]])},
  stand:{db:-6,takes:1,make:rnd=>stack([[ram(rnd,2,{pitch:52,hiss:.4}),0,.9],[slide(rnd,1.9,{from:260,to:420,rough:130}),0,.5],[clack(rnd,{size:5,life:.4}),1.95,1.1]])}
}

// The echo of the arena: the first walls you hear, then a wash that loses its treble as it dies.
// Two sides, as [left, right]. `radius` in metres sets when the walls answer.
export function room({radius=80,seconds=3.4,seed=5}={}){
  return [0,1].map(side=>{
    const rnd=dice(seed+side*977),x=silence(seconds)
    for(let i=0;i<x.length;i++){
      const t=i/RATE,on=min(1,t/(radius/340*.5))
      x[i]=(rnd()*2-1)*on*(.55*exp(-t/.22)+.45*exp(-t/(seconds*.22)))
    }
    const wash=low(high(x,95),t=>900+6200*exp(-t/.5),.6)
    // Walls, stands and roof answer one after the other, each a little later on one side.
    const taps=scatter(rnd,seconds,26,{make:()=>low(fade(white(rnd,.03),.006),between(rnd,900,4200)),when:i=>radius/343*between(rnd,.25,2.4)*(i<8?1:1.6),level:t=>1.5*exp(-t/.5)*between(rnd,.3,1)})
    const y=stack([[wash,0,.5],[taps,0,.55]],seconds)
    let e=0
    for(const v of y)e+=v*v
    const k=1/sqrt(e)
    for(let i=0;i<y.length;i++)y[i]*=k
    return y
  })
}
