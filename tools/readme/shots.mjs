// The shots of the README. The functions run in the page, with the kit of kit.js as A.
// `seconds` makes a film, `at` makes stills. `ui` keeps the display, `round` picks the weather and the cover.
export const SHOTS={
  storm:{what:'Round two, filmed by the camera of the game',seconds:7.5,
    async setup(A){await A.start({mechs:['broadside','stiletto'],seed:7,round:2});A.until(20)}},
  play:{what:'What the player sees',seconds:9,ui:true,sharp:1,
    async setup(A){await A.start({mechs:['kestrel','thunderhead'],seed:9,player:true});A.play();A.until(4);A.until(31.2);await A.settle()}},
  phone:{what:'What the player sees on a phone',at:[13],ui:true,phone:true,size:[852,393],scale:2,sharp:2,
    async setup(A){
      await A.start({mechs:['kestrel','stiletto'],seed:4,player:true});A.play();A.until(5)
      document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerdown',{pointerType:'touch',pointerId:1,buttons:1,bubbles:true}))
      await A.settle()
    }},

  garage:{what:'Walk up to a mech, wake it, walk out',place:'garage',seconds:9.6,
    setup(A){
      garage.screens.show('walk',{});garage.pose('walk',{at:[-3,11],yaw:2.5,pitch:.1})
      dispatchEvent(new KeyboardEvent('keydown',{key:'2',code:'Digit2'}))
      A.then=[[2.6,'KeyE'],[5.4,'Enter']]
    },
    frame(t,A){while(A.then[0]?.[0]<=t+1e-6)garage.screens.key({code:A.then.shift()[1]})}},
  fitting:{what:'The choices before a fight',place:'garage',at:[2.5],ui:true,scale:2,sharp:2,stored:{won:['pike'],beaten:['ibarra']},
    setup(){garage.pose('fit',{mech:2})}},
  wall:{what:'The gun wall',place:'garage',at:[2],ui:true,scale:2,sharp:2,stored:{won:['pike','autocannon','rail'],beaten:['ibarra','brandt','sable']},
    setup(){garage.screens.show('walk',{});garage.pose('walk',{at:[2,9],yaw:.06,pitch:.24})}},
  title:{what:'The title',place:'garage',at:[2],ui:true,scale:2,sharp:2,setup(){garage.screens.show('title');garage.pose('title')}},

  finish:{what:'The finishing blow',seconds:9,
    async setup(A){await A.start({mechs:['kestrel','thunderhead'],seed:7,entrance:true,round:3});A.end()}},
  crew:{what:'The crew hangs a new arm on',seconds:10.5,
    async setup(A){await A.start({mechs:['kestrel','thunderhead'],seed:7,player:true});A.rest({lose:['armL']})},
    frame(t,A){const {m}=A,c=m.crew?.corners[0];if(t>=1.4&&c?.phase==='picks')m.choose(0,(c.jobs.find(j=>j.id==='patch:armL')??c.jobs[0]).id);if(c)c.ready=true}},
  choice:{what:'The screen of the break',at:[3.2],ui:true,scale:2,sharp:2,
    async setup(A){await A.start({mechs:['broadside','longreach'],seed:7,player:true});A.rest({lose:['armR']})}},
  swap:{what:'The crane brings a gun, the arm takes it, the gun fires',seconds:9.4,
    async setup(A){
      await A.start({mechs:['kestrel','thunderhead'],seed:5,call:['siege'],round:1})
      const yaw=.6,at=[-40,30],side=(x,z)=>[at[0]+x*Math.cos(yaw)+z*Math.sin(yaw),at[1]+z*Math.cos(yaw)-x*Math.sin(yaw)]
      A.at=([x,y,z])=>{const [a,b]=side(x,z);return [a,y,b]}
      A.script({places:[[...at,yaw],[at[0]+Math.sin(yaw)*60,at[1]+Math.cos(yaw)*60,yaw+Math.PI]]})
      A.run(1);A.b.drop('siege',{at:side(-6,2),yaw:yaw+.5});const rack=A.b.racks.at(-1);for(let i=0;i<2400&&!(rack.phase==='falling'&&rack.left<2.2);i++)arena.advance(1/60)
    },
    tick(t,A){const f=A.f[0],slot=f.weapons[f.hand.gun?.id]?.spec.slot;A.input[0]={aim:A.f[1].centre.toArray(),swap:t>2.9&&t<3.2,...t>5.9&&t<6.3&&slot&&{[slot]:true}};A.input[1]={}},
    camera(t,A){
      const [from,to,fov,a,b]=t<2.9?[[[-13.5,1.9,15],[-3.5,8,1.5]],[[-12.5,2.2,14],[-3.5,5,1.5]],50,0,2.9]:t<5.6?[[[-13.5,6,10],[-3.6,5,1.6]],[[-11.5,5.4,9.5],[-3.2,5.4,1.6]],42,2.9,5.6]:[[[-13,4.6,-8],[1,6.4,20]],[[-12,4.2,-6.5],[1,6.2,22]],54,5.6,9.4]
      const u=(t-a)/(b-a),mix=i=>A.at(from[i].map((v,k)=>v+(to[i][k]-v)*u));return {eye:mix(0),at:mix(1),fov}
    }}
}
