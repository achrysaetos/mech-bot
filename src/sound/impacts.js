// What happens at the other end: armour that is hit, ground that is hit, explosions, and parts that come off.
import {white, brown, crackle, tone, fall, ring, plate, knock, fade, shape, drive, low, high, band, stack, echo, blast, jet, between, mix, scatter} from './dsp.js'
import {arcs, clack, slide} from './parts.js'

const {exp,sin,PI,min,max,sqrt}=Math

// A shell on armour. `size` 1 is a rifle hit. The plate rings, bits fly off, and behind a big hit the hull booms like a drum.
function armour(rnd,size,{hollow=.5,bright=.7}={}){
  const seconds=.35+.75*size,hit=knock(rnd,.85)
  const sheet=ring(seconds,plate(rnd,{low:210/sqrt(size)*between(rnd,.85,1.2),life:.32+.4*size,count:30,bright,dull:.5}),hit)
  const drum=ring(seconds,[[74/sqrt(size),.5*size,1],[121/sqrt(size),.36*size,.7],[188/sqrt(size),.25*size,.5]],knock(rnd,.15))
  const spall=scatter(rnd,seconds,Math.round(5+8*size),{make:()=>ring(.12,[[between(rnd,2600,7800),between(rnd,.03,.12),1]],knock(rnd,.95)),when:()=>.01+.4*seconds*rnd()**2,level:()=>.4*rnd()**2})
  return drive(stack([[blast(rnd,{size:1.6*size,crack:.8,punch:1.1,boom:.6,seconds:min(seconds,.7)}),0,.9],[sheet,0,.55],[drum,0,2.6*hollow],[spall,0,.8],[fade(high(white(rnd,.06),3000),.007),0,.7]],seconds),2.1,.1)
}
// Light rounds skip off: a tick and, now and then, a whine that falls away.
function ping(rnd,sings){
  const f=between(rnd,1500,3400),s=sings?.55:.16
  const spin=fade(tone(s,t=>f*(1-.55*t/s)*(1+.012*sin(t*2*PI*between(rnd,34,38))),[1,.35,.2]),.17,.01)
  return stack([[ring(.25,plate(rnd,{low:between(rnd,480,900),life:.09,count:16,bright:.85}),knock(rnd,.95)),0,1],[fade(high(white(rnd,.03),2600),.004),0,.8],[spin,.004,sings?.22:0]],s+.05)
}
// Concrete and grit: a dull blow and a rain of crumbs.
function rubble(rnd,size){
  const s=.45+.8*size
  return drive(stack([
    [blast(rnd,{size:1.4*size,crack:.4,punch:.9,boom:.7,seconds:min(s,.7)}),0,.8],[fade(low(white(rnd,s),1300/sqrt(size)),.05*sqrt(size)),0,1],
    [scatter(rnd,s,Math.round(10+26*size),{make:()=>fade(band(white(rnd,.05),between(rnd,500,3200),1.6),.007),when:()=>.02+s*.85*rnd()**1.6,level:()=>.7*rnd()**2}),0,.9]],s),1.6)
}
// An explosion of `metres`: a blow, a fireball that breathes in and out, and everything it threw coming down again.
function explosion(rnd,metres,colour='fire'){
  const size=1.6+metres*1.15,s=.9+metres*.32
  const ball=shape(low(brown(rnd,s),t=>260+1500*exp(-t/(.05*metres+.05))),t=>min(1,t/.02)*exp(-t/(.07*metres+.08)))
  const debris=scatter(rnd,s,Math.round(8+metres*7),{make:()=>rnd()<.35?ring(.25,plate(rnd,{low:between(rnd,300,1500),life:.12,count:10}),knock(rnd,.8)):fade(band(white(rnd,.05),between(rnd,400,2800),1.5),.008),when:()=>.18+(s-.3)*rnd()**1.4,level:()=>.45*rnd()**2})
  const x=[[blast(rnd,{size,crack:.9,punch:1.15,boom:1.5,seconds:s,push:3}),0,1],[ball,.01,4],[debris,0,.6]]
  if(colour!=='fire')x.push([fade(arcs(rnd,.6,160),.15),.01,.7],[fade(tone(.6,t=>1800*exp(-t/.12)+90,[1,.6,.4,.3]),.13),0,.35])
  return drive(echo(stack(x,s),[[.061,.2,1800],[.13,.13,1000]],s),1.9,.1)
}
// Metal torn in two: a shriek that catches and slips, then the part hits the floor.
function tear(rnd,size){
  const s=1.6+size*.9
  const shriek=shape(drive(tone(.75,t=>(310+90*sin(t*71)+60*sin(t*173))/sqrt(size)*(1+.6*t),[1,.8,.9,.5,.6,.4,.35,.3,.2]),3),t=>(.55+.45*sin(t*133)*sin(t*61))*min(1,t/.02)*exp(-t/.28))
  const lands=.62+.25*size
  return drive(stack([[armour(rnd,1.3*size,{hollow:.8}),0,1],[band(shriek,1300/sqrt(size),.5),.015,.8],[fade(arcs(rnd,.9,70),.3),.02,.6],
    [armour(rnd,.9*size,{hollow:.7,bright:.8}),lands,.75],[armour(rnd,.5*size,{hollow:.4,bright:.85}),lands+.26,.4],[slide(rnd,.4,{from:900,to:420,rough:150}),lands+.05,.35]],s),1.5)
}
// Heat on steel: it spits and hisses.
const sear=(rnd,size)=>stack([[fade(arcs(rnd,.4,190),.09),0,.9],[fade(band(white(rnd,.7),t=>5200*exp(-t/.3)+900,.8),.16*size),0,.7],[ring(.4,plate(rnd,{low:340,life:.18,count:14}),knock(rnd,.6)),0,.4],[fade(fall(.3,160,60,.02),.05*size),0,.7]])

export const IMPACTS={
  ping:{db:-19,takes:7,make:(rnd,i)=>ping(rnd,i%3===0)},
  hit:{db:-10,takes:5,make:rnd=>armour(rnd,.55)},
  clang:{db:-3,takes:4,make:rnd=>armour(rnd,1.05)},
  crush:{db:6,takes:3,make:rnd=>armour(rnd,1.9,{hollow:.9,bright:.6})},
  // The shield is one great plate held away from the body, so it rings like a gong.
  shield:{db:0,takes:3,make:rnd=>drive(stack([[ring(1.9,plate(rnd,{low:96,life:1.25,count:30,bright:.72,dull:.42}),knock(rnd,.6)),0,.9],[blast(rnd,{size:1.5,crack:.7,seconds:.5}),0,.8]]),1.8)},
  sear:{db:-7,takes:4,make:rnd=>sear(rnd,1)},
  dirt:{db:-16,takes:5,make:rnd=>rubble(rnd,.3)},
  rubble:{db:-6,takes:4,make:rnd=>rubble(rnd,1)},
  bang:{db:-3,takes:5,make:rnd=>explosion(rnd,1.8)},
  burst:{db:2,takes:4,make:rnd=>explosion(rnd,4)},
  boom:{db:7,takes:3,make:rnd=>explosion(rnd,7.5)},
  plasma:{db:4,takes:3,make:rnd=>explosion(rnd,4.5,'plasma')},
  // Blocks of a wall break out and fall.
  crumble:{db:1,takes:4,make:rnd=>drive(stack([[rubble(rnd,1.7),0,1],[fade(low(brown(rnd,1.8),160),.4,.02),.03,2.4],
    [scatter(rnd,1.8,9,{make:()=>rubble(rnd,between(rnd,.25,.6)),when:()=>.12+1.2*rnd()**1.3,level:()=>between(rnd,.25,.8)}),0,.8]]),1.7)},
  // A tower leans: concrete that grinds, steel inside it that gives, all slowly getting faster.
  topple:{db:0,takes:2,make:rnd=>{
    const s=2.5,u=t=>min(1,t/s),groan=drive(tone(s,t=>(74-30*u(t))*(1+.06*sin(t*23)+.04*sin(t*61)),[1,.8,.7,.6,.45,.4,.3,.25,.2,.16]),3)
    return drive(stack([[shape(band(groan,520,.45),t=>min(1,t/.2)*(.5+.5*sin(t*17)**2)*(1-.3*u(t))),0,1],[shape(low(brown(rnd,s),130),t=>.2+u(t)**2),0,3],
      [band(crackle(rnd,s,t=>60+1500*u(t)**2,2.4),1300,.5),0,3],[scatter(rnd,s,18,{make:()=>rubble(rnd,between(rnd,.2,.7)),when:()=>s*rnd()**.6,level:t=>.3+.7*u(t)}),0,.6],[armour(rnd,.9,{hollow:.8,bright:.4}),0,.5]],s),1.5)
  }},
  // And comes down: nothing in the game but a reactor is bigger.
  crash:{db:11,takes:2,make:rnd=>drive(stack([[blast(rnd,{size:8,crack:.35,punch:1.3,boom:1.8,seconds:3,push:3}),0,1],[rubble(rnd,3),.02,1.1],[rubble(rnd,2.4),.17,.8],[fade(low(brown(rnd,4),200),.9,.01),0,3.5],
    [scatter(rnd,4.4,44,{make:()=>rubble(rnd,between(rnd,.2,.9)),when:()=>.1+3.8*rnd()**1.8,level:()=>between(rnd,.2,.9)}),0,.75]],4.6),1.7)},
  tear:{db:5,takes:3,make:rnd=>tear(rnd,1)},
  snap:{db:-3,takes:3,make:rnd=>tear(rnd,.45)},
  // The reactor goes: a breath in, then all of it at once.
  reactor:{db:13,takes:1,make:rnd=>{
    const suck=shape(band(white(rnd,.45),t=>300+5200*(t/.45)**2,1.2),t=>(t/.45)**3)
    return stack([[suck,0,.7],[fade(tone(.45,t=>80+700*(t/.45)**2,[1,.5,.3]),9),0,.25],[explosion(rnd,11),.45,1.3],[explosion(rnd,5),.95,.6],[explosion(rnd,3.4),1.32,.4]])
  }},
  // A shot that goes past your head: a snap, or a rocket that howls by.
  whizz:{db:-15,takes:5,make:rnd=>stack([[fade(high(white(rnd,.02),3200),.0022),.02,1.3],[shape(band(white(rnd,.24),t=>3900-11000*max(0,t-.02),3),t=>exp(-(((t-.035)/.03)**2))),0,1.1]])},
  flak:{db:-6,takes:4,make:rnd=>blast(rnd,{size:1.1,crack:1.4,punch:.9,boom:.5,seconds:.5})}
}
// The motor of a rocket in flight, going round.
export const FLIGHT={
  motor:{db:-10,loops:true,make:rnd=>loopable(rnd,2600,110)},
  shell:{db:-13,loops:true,make:rnd=>{const s=1.6,x=stack([[band(white(rnd,s),1150,3.2),0,1],[tone(s,730,[.35,.12]),0,.2]],s);return x}}
}
function loopable(rnd,top,deep){return jet(rnd,2,{top,deep,rough:.9})}
