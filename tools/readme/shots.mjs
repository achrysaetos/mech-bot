// The shots of the README. The functions run in the page, with the kit of kit.js as A.
// `seconds` makes a film, `at` makes stills. `ui` keeps the display, `round` picks the weather and the cover.
export const SHOTS={
  storm:{what:'Round two, filmed by the camera of the game',seconds:7.5,
    async setup(A){await A.start({mechs:['broadside','stiletto'],seed:7,round:2});A.until(20)}},
  play:{what:'What the player sees',seconds:9,ui:true,sharp:1,
    async setup(A){await A.start({mechs:['kestrel','thunderhead'],seed:9,player:true});A.play();A.until(4);A.until(31.2);await A.settle()}},
  phone:{what:'What the player sees on a phone',at:[10.5],ui:true,phone:true,size:[852,393],scale:2,sharp:2,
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
    setup(){garage.pose('fit',{mech:2});garage.screens.open('back');for(let t=0;t<1.6;t+=.05)garage.advance(.05);garage.act.pick('back','leapjets')}},
  wall:{what:'The gun wall',place:'garage',at:[2],ui:true,scale:2,sharp:2,stored:{won:['pike','autocannon','rail'],beaten:['ibarra','brandt','sable']},
    setup(){garage.screens.show('walk',{});garage.pose('walk',{at:[2,9],yaw:.06,pitch:.24})}},
  title:{what:'The title',place:'garage',at:[2],ui:true,scale:2,sharp:2,setup(){garage.screens.show('title');garage.pose('title')}},

  // One mech alone, 70 m away from another that stands still. The time before 0 is not filmed.
  kestrel:{what:'Kestrel walks in, puts its shield up and fires',seconds:6,fps:12,
    async setup(A){await A.start({mechs:['kestrel','thunderhead'],round:2});A.script({places:[[-13,-48,.25],[60,34,-2.6]]});A.lead(2)},
    tick(t,A){A.input[0]={forward:t<1.9?1:0,steer:t>.4&&t<1.4?.6:0,brace:t>2.4,aim:[30,7,40],primary:t>3.7&&t<3.8,special:t>4.4&&t<5.4};A.input[1]={}},
    camera(t,A){const {pos}=A.d[0];return {eye:[9,2.2,-14],at:[pos.x+1.5,6.4,pos.z+1],fov:360/Math.PI*Math.atan(10/Math.hypot(pos.x-9,pos.z+14))}}},
  thunderhead:{what:'Thunderhead walks in, digs in and fires both howitzers',seconds:7,fps:12,
    async setup(A){await A.start({mechs:['thunderhead','kestrel'],round:2});A.script({places:[[0,-54,0],[20,40,-2.6]]});A.lead(3)},
    tick(t,A){A.input[0]={forward:t<1.6?1:0,brace:t>1.9,aim:[14,9,60],primary:t>3.6};A.input[1]={}},
    camera(t,A){const {pos}=A.d[0];return {eye:[11,1.6,-12],at:[pos.x+1,8,pos.z+1],fov:360/Math.PI*Math.atan(11.5/Math.hypot(pos.x-11,pos.z+12))}}},
  longreach:{what:'Longreach walks, kneels and fires the railgun',seconds:7.4,fps:12,
    async setup(A){await A.start({mechs:['longreach','kestrel'],round:1});A.script({places:[[-28,-36,Math.PI/2],[60,34,-2.6]]});A.lead(3)},
    tick(t,A){A.input[0]=t<2.2?{forward:1}:{brace:true,aim:[70,7,-36],primary:t>3.6&&t<3.9};A.input[1]={}},
    camera(t,A){const {pos}=A.d[0],u=Math.min(1,Math.max(0,(t-2)/1.6)),e=u*u*(3-2*u);return {eye:[1+pos.x*.5,2.2,-15],at:[pos.x+2.6+e*1.6,6.4-e*1.8,pos.z],fov:46-e*4}}},
  broadside:{what:'Broadside walks in and fires everything',seconds:6.5,fps:12,
    async setup(A){await A.start({mechs:['broadside','kestrel'],round:1});A.script({places:[[-12,-56,.16],[16,10,-2.6]]});A.lead(1)},
    tick(t,A){A.input[0]={forward:t<2.6?1:0,boost:t>.9&&t<2.2,aim:[14,7,20],primary:t>3,secondary:t>3,special:t>4.3};A.input[1]={}},
    camera(t,A){const {pos}=A.d[0],u=Math.max(0,Math.min(1,t/3.4)),e=u*u*(3-2*u);return {eye:[6,1.7,-10],at:[pos.x+1,6.4,pos.z],fov:360/Math.PI*Math.atan((21-3*e)/2/Math.hypot(pos.x-6,pos.z+10))}}},
  stiletto:{what:'Stiletto slides through a turn and fires',seconds:5.5,fps:12,
    async setup(A){await A.start({mechs:['stiletto','kestrel'],round:1});A.script({places:[[-18,-54,.35],[20,6,-2.6]]});A.lead(.6)},
    tick(t,A){A.input[0]={...t<.2?{forward:1}:t<1.3?{forward:1,boost:true}:t<2.3?{forward:.3,side:-1,steer:t>1.5?.6:0,boost:true}:{},aim:[14,7,20],primary:t>1.5&&t<4,secondary:t>1.5&&t<4,special:t>3.2};A.input[1]={}},
    camera(t,A){const {pos}=A.d[0],u=Math.max(0,Math.min(1,t/2)),e=u*u*(3-2*u);return {eye:[5+pos.x*.3,1.7,-12],at:[pos.x,5.6,pos.z],fov:360/Math.PI*Math.atan((21-4*e)/2/Math.hypot(pos.x*.7-5,pos.z+12))}}},

  leg:{what:'Shells ruin a leg, and the mech drags it along',seconds:6,fps:12,
    async setup(A){await A.start({mechs:['broadside','thunderhead'],round:1});A.script({places:[[-10,-40,.5],[20,20,-2.6]]});A.lead(2)},
    tick(t,A){
      const [f,g]=A.f
      A.input[0]={forward:t<4.8?.8:0,aim:g.centre.toArray(),primary:t<1};A.input[1]={}
      while(A.hits?.[0]<=t){A.hits.shift();const z='legL',at=A.d[0].joints['knee.L'].p.clone();A.b.damage(g,f,z,f.zones[z].max*(A.hits.length?.7:4),'howitzerR',at,at.clone().sub(g.centre).normalize())}
      if(t<0)A.hits=[1.2,2.4]
    },
    camera(t,A){const {pos}=A.d[0];return {eye:[12,2.4,-12],at:[pos.x+.5,5.2,pos.z],fov:360/Math.PI*Math.atan(9.5/Math.hypot(pos.x-12,pos.z+12))}}},
  entrance:{what:'Thunderhead walks in from its gate',seconds:9,fps:12,
    async setup(A){await A.start({mechs:['thunderhead','kestrel'],seed:7,entrance:true})}},
  fire:{what:'The ring of fire closes in the third round',seconds:4.6,fps:12,
    async setup(A){
      await A.start({mechs:['longreach','stiletto'],seed:7,round:3});const {m}=A
      while(m.phase!=='fight')A.run(.1)
      m.drag=0;A.run(.1);m.clock=.05;A.until(m.battle.time+24)
    }},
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
