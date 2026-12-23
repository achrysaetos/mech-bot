// Support systems and the gun swap: smoke, reactive bricks, the interceptor, the heat vents, and new guns on the arm.
import {white, pink, brown, crackle, tone, fall, ring, plate, knock, fade, shape, drive, low, high, band, stack, loop, blast, between, scatter} from './dsp.js'
import {clack, ram, slide, arcs} from './parts.js'

const {exp,min,max,sin,PI}=Math

export const SUPPORT={
  // A canister leaves its tube, bursts, and breathes out.
  smoke:{db:-7,takes:3,make:rnd=>stack([[ring(.4,[[190,.12,1],[385,.08,.5]],knock(rnd,.2)),0,1.4],[blast(rnd,{size:.9,crack:.3,boom:.4,seconds:.4}),0,.8],
    [blast(rnd,{size:1.3,crack:.5,boom:.6,seconds:.5}),.4,.7],[shape(band(white(rnd,2.4),t=>3800-1300*t,.6),t=>min(1,t/.1)*exp(-t/.7)),.42,.9],[shape(band(pink(rnd,2.4),700,.6),t=>min(1,t/.1)*exp(-t/.5)),.42,1.2]])},
  // Explosive bolted to armour: no roll and no tail, only a slap.
  brick:{db:7,takes:3,make:rnd=>drive(stack([[blast(rnd,{size:2.4,crack:2,punch:1.5,boom:.5,seconds:.7,push:4}),0,1.2],[ring(.7,plate(rnd,{low:170,life:.35,count:24,bright:.8}),knock(rnd,.95)),0,.6]]),2)},
  // The little turret: a crack so short that it is nearly a click.
  intercept:{db:-6,takes:5,make:rnd=>stack([[blast(rnd,{size:.6,crack:1.8,punch:.8,boom:.2,seconds:.2}),0,1],[clack(rnd,{size:.6,life:.04}),.01,.3]])},
  guard:{db:-20,takes:1,make:rnd=>stack([[shape(tone(.22,t=>420+900*t,[1,.5,.4,.2]),t=>min(1,t/.02)*min(1,(.22-t)/.03)),0,.5],[clack(rnd,{size:.7}),.2,.8]])},
  // Panels slam open and the heat comes out. The roar after it goes round until they shut.
  open:{db:-7,takes:2,make:rnd=>stack([[clack(rnd,{size:2.2,life:.18}),0,1],[clack(rnd,{size:1.9,life:.15}),.05,.8],[shape(band(white(rnd,.9),t=>1500+4200*exp(-t/.2),.6),t=>min(1,t/.03)*exp(-t/.24)),.04,1.1]])},
  shut:{db:-12,takes:1,make:rnd=>stack([[ram(rnd,.2,{pitch:120}),0,.4],[clack(rnd,{size:2.4,life:.2}),.17,1]])},
  steam:{db:-11,loops:true,make:rnd=>loop(stack([[band(white(rnd,2.6),3100,.5),0,1],[band(pink(rnd,2.6),900,.8),0,1.1],[low(brown(rnd,2.6),160),0,1.4],[tone(2.6,2140,[.3,.1]),0,.04]],2.6),.4)},

  // --- the swap ---
  drop:{db:-7,takes:1,make:rnd=>stack([[clack(rnd,{size:1.3}),0,.7],[slide(rnd,.18,{from:1400,to:700,rough:120}),.04,.5],[clack(rnd,{size:3.6,life:.35}),.27,1.2],[clack(rnd,{size:2.4,life:.2}),.38,.5]])},
  reach:{db:-15,takes:1,make:rnd=>stack([[shape(tone(.68,t=>260+240*sin(PI*min(1,t/.68)),[1,.6,.4,.4,.2]),t=>min(1,t/.06)*min(1,(.68-t)/.08)),0,.5],[ram(rnd,.68,{pitch:120}),0,.7]])},
  // The ring turns.
  turn:{db:-13,takes:1,make:rnd=>scatter(rnd,.5,11,{make:()=>clack(rnd,{size:.7,life:.04,hard:.9}),when:i=>i*.042,level:i=>1})},
  // The clack that both pilots learn to listen for: four claws, one blow, and the arm rings.
  claws:{db:2,takes:1,make:rnd=>drive(stack([[clack(rnd,{size:2.6,life:.3,hard:.85,dirt:.9}),0,1.3],[clack(rnd,{size:1.8,life:.2,hard:.9}),.028,.9],[ring(1.1,plate(rnd,{low:240,life:.7,count:18,bright:.8}),knock(rnd,.8)),0,.5],[fade(fall(.4,150,52,.02),.07),0,1.2]]),1.8)},
  // First round home, then the gun lights up.
  prime:{db:-8,takes:1,make:rnd=>stack([[slide(rnd,.22,{from:700,to:1900}),.04,.6],[clack(rnd,{size:2.4,life:.16}),.27,1],[shape(tone(.66,t=>180*(1+4*(t/.66)**1.6),[1,.4,.5,.2,.2]),t=>min(1,t/.1)*min(1,(.66-t)/.1)),.32,.3],[tone(.12,1320,[1,.1,.2]),.9,.3]])},
  toss:{db:-8,takes:1,make:rnd=>stack([[clack(rnd,{size:1.5}),0,.7],[clack(rnd,{size:4.2,life:.4}),.75,1],[clack(rnd,{size:3.4,life:.3}),1.02,.55],[slide(rnd,.35,{from:800,to:350,rough:150}),1.05,.35]])},
  // What comes out of the back of a siege tube.
  backblast:{db:4,takes:1,make:rnd=>shape(stack([[band(pink(rnd,1.6),700,.4),0,2],[low(brown(rnd,1.6),220),0,4],[crackle(rnd,1.6,700,2),0,.8]],1.6),t=>min(1,t/.012)*exp(-t/.32))}
}
