// The words for damage: every piece of every mech, at every stage, for its pilot and for the rival's gunner, and what the
// instruments make of them. No browser: the page is a stand-in that only holds text.
import assert from 'node:assert/strict'
import './assets.mjs'
import {loadMech, mechIds} from './mechs.mjs'
import {Match} from '../src/arena/match.js'
import {Sight} from '../src/arena/sight.js'
import {rig} from '../src/arena/shoulder.js'
import {impact, triggers} from '../src/arena/readout.js'
import {compact} from '../src/mech/build.js'
import {TIMESTEP} from '../src/mech/drive.js'
class Tag{
  children=[];marks=new Set();dataset={};style={setProperty(){}};own='';offsetHeight=60
  classList={contains:c=>this.marks.has(c),toggle:(c,on)=>this.marks[on?'add':'delete'](c)}
  set className(names){this.marks=new Set(names.split(' '))}
  get textContent(){return this.children.map(k=>k.textContent??k).join('')||this.own}set textContent(text){this.children=[];this.own=text}
  get lastChild(){return this.children.at(-1)}
  append(...kids){this.children.push(...kids)}replaceChildren(...kids){this.children=kids}setAttribute(){}toDataURL(){return ''}
  // `log` holds what was drawn: the name of each call and its numbers.
  log=[]
  getContext(){return new Proxy({},{get:(t,k)=>t[k]??(k==='createImageData'?(w,h)=>({data:new Uint8ClampedArray(w*h*4)}):(...a)=>{this.log.push([k,...a.filter(Number.isFinite)])}),set:(t,k,v)=>(t[k]=v,true)})}
  all(name){return this.children.flatMap(k=>k.all?[...k.marks.has(name)?[k]:[],...k.all(name)]:[])}
}
Object.assign(globalThis,{innerWidth:1280,innerHeight:720,devicePixelRatio:1,document:{createElement:()=>new Tag(),head:new Tag()}})
const {broken, condition, coreWord, faults, news, outlook}=await import('../src/arena/condition.js'),{Battle}=await import('../src/combat/battle.js'),{cockpit}=await import('../src/arena/cockpit.js'),{keep}=await import('../src/arena/cutaway.js')

const mechs=await Promise.all(mechIds().map(loadMech)),kestrel=mechs.find(m=>m.id==='kestrel')
const meet=mech=>{const battle=new Battle({seed:1,fighters:[{mech},{mech,at:[0,40],yaw:Math.PI}]});battle.step([]);return [battle,battle.fighters[0]]}
const settle=battle=>battle.step([])
const kill=(battle,f,zone)=>battle.damage(battle.fighters[1-f.id],f,zone,1e5,'test',f.centre,f.centre.set(0,0,1))
const drawn=new WeakSet()
// The player in a Kestrel against another one, behind the instruments. go(seconds) lets only the instruments run.
function seat(){
  const match=new Match({seed:1,entries:[{mech:kestrel,pilot:'player'},{mech:kestrel,pilot:'player'}]}),[me,foe]=match.battle.fighters,dash=cockpit({follow(){}})
  for(const {mech} of [me,foe])if(!drawn.has(mech)){drawn.add(mech);keep(mech,compact(mech,'fight'))}
  dash.reset(match);while(match.phase!=='fight')match.step({})
  const go=seconds=>{for(let i=0;i<seconds*30;i++)dash.update(1/30,{hands:{mode:'mouse',target:1},watch:0})},text=(name,i=0)=>dash.node.all(name)[i].textContent
  return {match,me,foe,dash,go,text,line:()=>dash.node.all('gone').some(n=>n.marks.has('dk-lines'))?'':text('dk-lines'),tell:(type,more)=>dash.event({type,who:0,...more})}
}
const tests={
  'a whole mech has nothing to say'(){
    for(const m of mechs){const [,f]=meet(m);assert.deepEqual(faults(f),[]);assert.equal(broken(f),'nothing');for(const z in f.zones)assert.equal(condition(f,z),'',m.id+' '+z)}
  },
  'every piece has words of its own at every stage, short ones, and none is left over'(){
    for(const m of mechs)for(const [stage,wear] of [[1,.3],[2,.7],[3,1]]){
      const [battle,f]=meet(m);f.wound(Object.fromEntries(Object.keys(f.works).map(w=>[w,wear])));settle(battle)
      const list=faults(f),pieces=Object.values(f.works).filter(w=>f.zones[w.zone]&&!f.stowed.has(w.zone))
      assert.equal(list.length,pieces.length);assert.ok(list.every(x=>Math.floor(x.stage)===stage||x.stage>=3))
      for(const x of list){assert.ok(!/undefined|null|\*|  /.test(x.text+(x.seen??'')),x.text);assert.ok(x.text.length<52,x.text);assert.equal(!!x.seen,stage>1,x.text)}
      // Two thrusters of one side share their words, everything else can be told apart.
      const seen=list.filter(x=>!/thruster/.test(x.text)).map(x=>x.text);assert.deepEqual(seen.filter((t,i)=>seen.indexOf(t)!==i),[],m.id)
    }
  },
  'left is the left of the mech, and a bent barrel shoots where the words say'(){
    const twin=kestrel.wear({shoulders:'guns'}),[battle,f]=meet(twin);f.wound({'knee.L':.7,'barrel.guns':1});f.works['barrel.guns'].bent=[-1,0];settle(battle)
    const text=faults(f).map(x=>x.text);assert.ok(text.includes('Left knee slipping')&&text.includes('Twin gun barrel bent badly, shoots right'))
    assert.ok(f.drive.locate('knee.L',twin.joints['knee.L'].at).x>0,'left is +x for a mech that looks along +z')
    const dir=f.drive.muzzle(f.weapons.guns?.spec.mounts[0]??twin.works['barrel.guns'].mounts[0]).dir,spec=Object.values(f.weapons).find(w=>w.spec.mounts.includes(twin.works['barrel.guns'].mounts[0])).spec
    assert.ok(battle.ask('line',battle.line(f,spec,f.centre,dir.clone()),f,spec,twin.works['barrel.guns'].mounts[0]).x<dir.x-.02)
  },
  'a part under the crosshair: its armour, and the worst thing in it'(){
    const [battle,f]=meet(kestrel);f.wound({'knee.L':.7,'hip.L':.3});f.zones.legL.plate.front=0;settle(battle)
    assert.equal(condition(f,'legL'),'Armour open in front, knee slipping');assert.equal(condition(f,'legR'),'')
    f.zones.legR.plate.rear*=.2;assert.equal(condition(f,'legR'),'Armour cracked')
    f.mend('legL',1);f.mend('legR',1);settle(battle);assert.equal(condition(f,'legL')+condition(f,'legR'),'')
  },
  'the core has a word, and only the last two are calls'(){
    const [,f]=meet(kestrel),z=f.zones.core,at=k=>{z.hp=z.max*k;return [coreWord(f),faults(f).length]}
    assert.deepEqual([1,.6,.4,.1].map(at),[['holds',0],['cracked',0],['breached',1],['going',1]])
  },
  'events: one short line, or none'(){
    const [battle,f]=meet(kestrel.wear({armor:'bricks'})),of=(type,more)=>news({type,who:0,...more},f)
    assert.deepEqual(of('breach',{zone:'core',side:'rear'}),{own:'Back plate gone',seen:'Back plate gone'})
    assert.equal(of('fail',{work:'knee.R',stage:1}),null);assert.deepEqual(of('fail',{work:'knee.R',stage:2}),{seen:'Right knee is going'})
    assert.deepEqual(of('buckle',{leg:'L'}),{own:'Left knee gave way',seen:'Its left knee gave way'})
    assert.equal(of('zone',{zone:'armR'}).own,'Right arm gone');assert.equal(of('zone',{zone:'legL'}).own,'Left leg dead');assert.equal(of('zone',{zone:'brick0'}),null);assert.equal(of('hit',{}),null)
    kill(battle,f,'armR');assert.match(broken(f),/^right arm/)
  },
  'the own gun and the shield are named once they are shot off, a brick is not'(){
    for(const m of mechs){const [battle,f]=meet(m),{home}=f.mech.hand;kill(battle,f,home);settle(battle);assert.notEqual(broken(f),'nothing',m.id+' '+home)}
    const [battle,f]=meet(kestrel);f.zones.shield.hp*=.05;assert.deepEqual(faults(f).map(x=>x.text),['Shield about to break']);kill(battle,f,'shield');assert.match(broken(f),/shield/)
    const [,g]=meet(mechs.find(m=>m.id==='longreach'));for(const z of Object.values(g.zones))if(/^brick/.test(z.name))z.hp*=.1;assert.deepEqual(faults(g),[])
  },
  'what shows of a part from the side that a shot would meet'(){
    const [battle,f]=meet(kestrel);assert.deepEqual(outlook(f,'legL','front'),{text:'',open:false})
    f.wound({'hip.L':.3});settle(battle);assert.equal(outlook(f,'legL','front').text,'','what is only worn cannot be seen')
    f.wound({'knee.L':.7});f.zones.legL.plate.front=0;settle(battle)
    assert.deepEqual(outlook(f,'legL','front'),{text:'Armour open, knee slipping',open:true});assert.deepEqual(outlook(f,'legL','rear'),{text:'Armour open in front, knee slipping',open:false})
  },
  'a gun that is stuck or loads slowly says so where the player looks'(){
    const [battle,f]=meet(kestrel),w=f.weapons[f.hand.home],of=()=>triggers(f).find(t=>t.slot===w.spec.slot);w.jam={left:1.2,time:2.4}
    assert.deepEqual([of().state,of().wait,of().ready],['jam',1.2,.5]);w.jam=null;assert.equal(of().state,'ready')
    f.wound({['feed.'+w.id]:1});settle(battle);w.clock=1;const said=of().wait;let time=0;while(w.clock){settle(battle);time+=TIMESTEP}
    assert.ok(said>1.5&&Math.abs(said-time)<.05,`says ${said} s, takes ${time}`)
  },
  'the circle stands where the shots go, also with a bent barrel'(){
    const {battle}=new Match({seed:3,entries:[{mech:kestrel,pilot:'player'},{mech:kestrel,pilot:'player'}]}),[f,foe]=battle.fighters,w=f.weapons[f.hand.home];battle.solids.length=0
    f.drive.pos.set(0,0,-20);f.drive.yaw=0;foe.drive.pos.set(0,0,20);foe.drive.yaw=Math.PI
    const sight=new Sight(battle,f,rig(kestrel,16/9,undefined,'shoulder'));sight.take(foe,true)
    const shoot=n=>{
      let inside=0,off=0,wide=0
      for(let left=n;left;){
        f.heat=0;foe.zones.core.hp=foe.zones.core.max;sight.track(TIMESTEP,w)
        const input={aim:sight.aim.toArray(),primary:battle.tick>120};f.input={...f.input,aim:input.aim}
        const {point,radius}=impact(battle,f,sight,w)
        for(const e of battle.step([input,{}]))if(e.type==='fire'&&e.weapon===w.id&&!e.who){
          const at=foe.centre.fromArray(e.at),hit=at.clone().addScaledVector(foe.centre.fromArray(e.dir),sight.goal.distanceTo(at))
          left--;inside+=hit.distanceTo(point)<radius*1.1+.1;off+=point.distanceTo(sight.goal)/n;wide+=radius/n
        }
      }
      return {inside,off,wide}
    }
    const whole=shoot(6);f.wound({['barrel.'+w.id]:1});f.works['barrel.'+w.id].bent=[1,0];f.dirty=true;const bent=shoot(12)
    assert.ok(whole.inside>4&&whole.off<.3,JSON.stringify(whole));assert.ok(bent.inside>10&&bent.off>1&&bent.wide>whole.wide*1.4,JSON.stringify(bent))
  },
  'the core of both has its word, and the rival two lines: what it is doing, and what is broken'(){
    const {match,me,foe,go,text}=seat();go(.2);assert.deepEqual([0,1].map(i=>text('dk-grade',i)),['',''])
    for(const f of [me,foe])f.zones.core.hp=f.zones.core.max*.3
    kill(match.battle,foe,'legL');foe.stun=1;go(.2)
    assert.deepEqual([0,1].map(i=>text('dk-grade',i)),['Core breached','Core breached']);assert.match(text('dk-state',1),/^Stunned/);assert.equal(text('dk-harm',1),'Left leg is dead');assert.equal(text('dk-harm',0),'')
  },
  'the drawing of the own mech holds still while the mech runs, jumps and is hit, and shows a plate that falls'(){
    const {match,me,foe,dash,go}=seat();go(.2)
    const [mine]=dash.node.all('dk-own'),{log}=mine.children[0],from=me.drive.pos.clone()
    // Where the last picture has each limb.
    const limbs=()=>{const all=log.splice(0);return JSON.stringify(all.slice(all.findLastIndex(([k])=>k==='clearRect')).filter(([k])=>k==='drawImage'||k==='setTransform'))},first=limbs()
    assert.ok(first.length>1000)
    for(let i=0;i<480;i++){
      const events=match.step({forward:1,steer:.5,boost:i>200,jump:i>300});if(i%60===0)dash.event({type:'hit',who:0,by:1,zone:'core',damage:60,dir:[1,0,0],at:[0,0,0]})
      events.forEach(dash.event);if(i%4===0)dash.update(1/30,{hands:{mode:'mouse',target:1},watch:0})
      assert.ok(!mine.style.transform,'it swings with a hit')
    }
    assert.ok(me.drive.pos.distanceTo(from)>15);assert.equal(log.length,0,'it is drawn again without damage')
    me.zones.legL.plate.front=0;dash.event({type:'breach',who:0,by:foe.id,zone:'legL',side:'front'});go(.3);assert.ok(log.some(([k])=>k==='rotate'),'no plate falls')
    go(2);log.length=0;me.zones.armL.hp*=.3;go(.2);assert.ok(limbs()===first,'the limbs are somewhere else')
  },
  'a part that is lost is told, whatever breaks after it, and advice waits for a quiet moment'(){
    const {me,go,line,tell,dash}=seat();go(.1)
    tell('breach',{zone:'legL',side:'front'});go(1);tell('zone',{zone:'armR'});tell('breach',{zone:'legR',side:'front'});go(.1);assert.equal(line(),'Right arm gone')
    me.wound({'knee.L':.7});tell('fail',{work:'knee.L',kind:'knee',stage:2});go(1);assert.equal(line(),'Right arm gone')
    const heard=[];for(let i=0;i<200;i++){go(.1);if(line()&&heard.at(-1)!==line())heard.push(line())}
    assert.equal(heard.filter(t=>/knee/.test(t)).length,1);assert.match(heard.at(-1),/^Left knee slipping.*stay on the ground\.$/)
    tell('fail',{work:'knee.R',kind:'knee',stage:2});go(12);assert.equal(line(),'','it says the same twice')
    const dark=()=>dash.node.marks.has('dk-out');let times=0;for(let i=0;i<30;i++){tell('stutter');go(.1);times+=dark();go(.9)}assert.equal(times,3)
  }
}
let failed=0
for(const [name,test] of Object.entries(tests))try{test();console.log('ok   '+name)}catch(e){failed++;console.log('FAIL '+name+'\n'+e.stack)}
process.exit(failed?1:0)
