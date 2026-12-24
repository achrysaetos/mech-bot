// The garage in the real page: from the loading sign through title, walk, fitting and launch to the arena, the
// result, the prize and back. Once with the keyboard only, once with the mouse only, once with touch only.
// node tools/garage-ui.mjs [keyboard] [mouse] [touch] [calm] [beats]: only these, or all without a name.
import {launch, pageURL} from './browser.mjs'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('checks/garage',{recursive:true})
const browser=await launch(),errors=[],requests=[]
const parts=process.argv.slice(2),part=name=>!parts.length||parts.includes(name)
const DESK={viewport:{width:1280,height:720}},HAND={viewport:{width:393,height:852},hasTouch:true,isMobile:true},PHONES=[[393,852],[852,393],[360,640]]

async function visit(options){
  const context=await browser.newContext(options),page=await context.newPage()
  page.on('pageerror',e=>errors.push(e.message)&&console.error(e.stack))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())&&console.error(m.text())})
  page.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url())})
  // The garage and the arena stand still and move on only by hand, so that a slow machine sees the same thing.
  const go={context,page,
    state:()=>page.evaluate(()=>garage.state()),
    phase:async(want,why)=>assert.equal((await go.state()).phase,want,why),
    run:seconds=>page.evaluate(s=>{for(let i=0;i<s*30&&garage.running;i++)garage.advance(1/30);if(garage.running)garage.paint()},seconds),
    text:()=>page.evaluate(()=>[...document.querySelectorAll('.gm>section:not(.gone)')].map(n=>n.innerText).join('\n')),
    open:()=>page.goto(pageURL('?verify')),
    async built(){await page.waitForFunction(()=>window.garage?.state?.().built||document.body.dataset.error,null,{timeout:240000});await page.evaluate(()=>garage.suspend(true))},
    // The words are where they belong when nothing moves any more.
    still:()=>page.waitForFunction(()=>!document.querySelector('.gm .gone')&&!document.querySelector('.gm').getAnimations({subtree:true}).some(a=>a.playState==='running'&&a.effect.getTiming().iterations===1),null,{timeout:30000}),
    async arena(){
      await page.waitForFunction(()=>window.arena?.match&&document.body.classList.contains('ready')&&document.body.classList.contains('inArena')&&!arena.paused,null,{timeout:240000})
      // The entrance runs in a match of its own, which never gets past its countdown. The gauges come after it.
      await page.evaluate(()=>{arena.suspend(true);arena.skip();arena.advance(1/30);arena.paint()})
      return page.evaluate(()=>JSON.parse(JSON.stringify(arena.match.entries.map(({id,rival,support,call,pilot})=>({id,rival,support,call,player:pilot==='player'})))))
    },
    // End the fight for one side, and let the arena find out.
    async finish(won,gun){
      await page.evaluate(([won,gun])=>{
        const {match}=arena,out=match.battle.fighters[won?1-match.player:match.player]
        while(match.phase==='ready')arena.advance(1/30)
        if(gun)Object.defineProperty(match,'prize',{get:()=>({mech:out.mech.id,weapon:gun}),set(){}})
        match.finish(out,'test',Infinity)
        while(match.phase!=='over'||match.clock<5)arena.advance(1/30)
        arena.paint()
      },[won,gun])
      await page.waitForFunction(()=>garage.screens.screen==='result',null,{timeout:30000});await go.still()
    },
    async home(){await page.waitForFunction(()=>garage.running&&document.body.classList.contains('ready'),null,{timeout:120000});await page.evaluate(()=>garage.suspend(true))},
    snap:name=>page.screenshot({path:'checks/garage/ui-'+name+'.png',timeout:120000}),
    // Buttons that a person can see but not reach, and words that run out of the screen.
    async within(name){
      await go.still()
      const lost=await page.evaluate(()=>{
        const out=[],inside=(r,l=0,t=0,R=innerWidth,b=innerHeight)=>r.left>=l-1&&r.top>=t-1&&r.right<=R+1&&r.bottom<=b+1
        for(const b of document.querySelectorAll('.gm>section:not(.gone) button')){
          if(!b.offsetParent&&getComputedStyle(b).position!=='fixed')continue
          const sheet=b.closest('.gm-sheet')
          if(sheet)b.scrollIntoView({block:'nearest'})
          const r=b.getBoundingClientRect(),f=sheet?.getBoundingClientRect()
          if(!inside(r)||f&&!inside(r,f.left,f.top,f.right,f.bottom))out.push(b.ariaLabel||b.textContent)
          if(innerWidth<500&&(r.height<40||r.width<40))out.push((b.ariaLabel||b.textContent)+' is too small for a finger')
        }
        document.querySelector('.gm-sheet')?.scrollTo(0,0)
        for(const n of document.querySelectorAll('.gm>section:not(.gone) :is(.name,h1,p,dd,dt,b)')){const r=n.getBoundingClientRect();if(r.width&&(r.left<-1||r.right>innerWidth+1))out.push('cut off: '+n.textContent)}
        return out
      })
      assert.deepEqual(lost,[],name+' at '+JSON.stringify(page.viewportSize()))
    }}
  return go
}
const box=(page,s)=>page.$eval(s,n=>{const r=n.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom].map(Math.round)})
const marked=page=>page.evaluate(()=>document.activeElement.closest?.('.gm')?document.activeElement.ariaLabel:null)
// What the key cap [Enter] of the fitting stands beside.
const enterAt=page=>page.evaluate(()=>{
  const c=document.querySelector('.gm-cap').getBoundingClientRect(),y=(c.top+c.bottom)/2
  return [...document.querySelectorAll('.gm-fit .opt,.gm-fit .go')].find(b=>{const r=b.getBoundingClientRect();return y>r.top&&y<r.bottom})?.ariaLabel
})

try{
  let go,page
  if(part('keyboard')){
  go=await visit(DESK);({page}=go)
  await go.open()
  await page.waitForFunction(()=>window.garage?.state,null,{timeout:120000})
  const early=await page.evaluate(()=>{dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' '}));return [garage.state().built,garage.state().phase,document.querySelector('.gm-title').innerText]})
  assert.ok(!early[0],'the page was ready too soon to see it wait');assert.equal(early[1],'title','a key goes in before the mechs stand there')
  assert.match(early[2],/Opening the hangar|Building|Raising/);assert.doesNotMatch(early[2],/Press any key/,'the way in shows too early')
  await go.built();await go.still()
  assert.ok(await page.isHidden('#loading'))
  await page.evaluate(()=>document.querySelector('#loading').classList.remove('plain'))
  assert.deepEqual(await box(page,'.gm-title h1'),await box(page,'#loading p'),'the name jumps when the picture comes');assert.deepEqual(await box(page,'.gm-title .gm-sill'),await box(page,'#loading i'))
  assert.equal(await page.textContent('.gm-title h1'),await page.getAttribute('#loading p','aria-label'));assert.equal((await page.textContent('#loading p')).toLowerCase(),(await page.textContent('.gm-title h1')).toLowerCase())
  assert.match(await go.text(),/Press any key/);assert.ok(await page.isHidden('header'));await go.within('title')
  await page.keyboard.press('Tab');await page.keyboard.press('Shift');await go.phase('title','Tab or Shift is taken for the way in')
  await page.evaluate(()=>document.activeElement.blur())
  await page.keyboard.press('x');await go.phase('walk')
  assert.match(await go.text(),/Walk/i,'nobody says how to walk')
  await page.keyboard.press('3');await go.run(9)
  assert.equal((await go.state()).near,2);assert.match(await go.text(),/Longreach 44[^]*Take this mech/i)
  await page.keyboard.press('e');await go.phase('fit');await go.run(2.2);await go.still()
  assert.equal((await go.state()).mech,'longreach');assert.equal(await enterAt(page),'Walk out');await go.within('fit')
  await page.evaluate(()=>window.rows=[...document.querySelectorAll('.gm-fit .opt')])
  await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowDown');await go.still()
  assert.equal(await marked(page),'Cutting beam');assert.equal(await enterAt(page),'Cutting beam');await go.snap('marked')
  await page.keyboard.press('Enter');await go.phase('fit','Enter on a gun walks out');assert.equal((await go.state()).fits.longreach.call,'cutter')
  assert.equal(await marked(page),'Cutting beam','the focus is lost after a pick')
  for(let i=0;i<4;i++)await page.keyboard.press('ArrowDown')
  const before=(await go.state()).fits.longreach.support
  await page.keyboard.press('Space');assert.deepEqual((await go.state()).fits.longreach.support,[before[1],'interceptor'])
  for(let i=0;i<4;i++)await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter');assert.equal((await go.state()).rival,'kessel')
  assert.ok(await page.evaluate(()=>window.rows.every(b=>b.isConnected)),'a pick builds the list again');await go.still()
  assert.deepEqual(await page.$$eval('.gm-fit .opt[aria-pressed=true]',all=>all.map(b=>b.ariaLabel)),['Cutting beam','Reactive bricks','Interceptor','Kessel, Broadside 12'])
  await page.keyboard.press('Escape');assert.equal(await marked(page),null);await go.phase('fit','Escape leaves while something is marked')
  await page.keyboard.press('d');assert.equal((await go.state()).mech,'broadside');await page.keyboard.press('a');await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowLeft')
  await go.still();assert.equal((await go.state()).mech,'longreach');assert.equal(await page.textContent('.gm-fit .name'),'Longreach 44')
  console.log('Keyboard: title, walk and fitting OK')
  await page.keyboard.press('Enter');await go.phase('launch');await go.run(6)
  const [me,foe]=await go.arena();delete foe.support      // the test without a browser knows what each mech may carry
  assert.deepEqual([me,foe],[{id:'longreach',support:['bricks','interceptor'],call:'cutter',player:true},{id:'broadside',rival:'kessel',call:'breach',player:false}])
  assert.equal((await go.text()).trim(),'')
  await go.finish(true,'autocannon')
  assert.match(await go.text(),/You won[^]*Kessel is down[^]*1 won, 0 lost[^]*You keep the[^]*Autocannon/i)
  assert.ok(await page.isHidden('#arenaPad'));assert.deepEqual(await page.$$eval('.ar-rack button',all=>all.filter(b=>b.checkVisibility({visibilityProperty:true})).map(b=>b.title)),['Menu (Esc)']);await go.within('result');await go.snap('result')
  await page.keyboard.press('n');assert.ok(!await page.$('dialog[open]'),'N opens a dialog behind the result')
  await page.keyboard.press('Enter');await go.home();await go.phase('prize')
  assert.match(await go.text(),/Autocannon[^]*Yours/i);await go.within('prize')
  await page.keyboard.press('Enter');await go.phase('walk')
  await page.reload();await go.built()
  let kept=await go.state()
  assert.deepEqual([kept.mech,kept.rival,kept.fits.longreach,kept.won,kept.beaten,kept.record],['longreach','kessel',{support:['bricks','interceptor'],call:'cutter'},['autocannon'],['kessel'],{won:1,lost:0}])
  await page.keyboard.press('Enter');await go.phase('walk');assert.doesNotMatch(await go.text(),/Drag/,'the lesson comes twice')
  await go.run(.1);await page.evaluate(()=>garage.pose('fit'));await go.still()
  assert.ok(await page.$('.gm-fit .opt[aria-label="Autocannon"]'));assert.ok(await page.$('.gm-fit .opt[aria-label="Kessel, Broadside 12, beaten"]'))
  await go.context.close();console.log('Keyboard: arena, result, prize and reload OK')
  }if(part('mouse')){
  go=await visit(DESK);({page}=go);await go.open();await go.built();await go.still()
  await page.click('#sound button');await page.keyboard.press('m');await go.phase('title','the sound walks in')
  await page.mouse.click(640,200);await go.phase('walk')
  await page.evaluate(()=>{Object.assign(garage.me,{at:[-2.5,-2],yaw:-1.72,pitch:.42})});await go.run(3);await go.still()
  await page.mouse.click(...await page.$eval('.plate .go',n=>{const r=n.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}))
  await go.phase('fit');await go.run(2.2);await go.still()
  await page.click('.opt[aria-label="Siege tube"]');assert.equal((await go.state()).fits.kestrel.call,'siege');assert.equal(await marked(page),null,'a click leaves a mark');assert.equal(await enterAt(page),'Walk out')
  await page.click('.opt[aria-label^="Wren"]');await page.click('[aria-label="Next mech"]');await go.still()
  assert.deepEqual([(await go.state()).mech,(await go.state()).rival],['thunderhead','wren'])
  await page.click('[aria-label="Previous mech"]');await page.click('.gm-fit .go');await go.phase('launch');await go.run(6)
  assert.equal((await go.arena())[1].rival,'wren')
  await go.finish(false);assert.match(await go.text(),/You lost/i);await go.snap('lost')
  await page.evaluate(()=>window.fought=arena.match);await page.click('.gm-result .go.second')
  await page.waitForFunction(()=>arena.match!==window.fought,null,{timeout:240000});assert.equal((await go.arena())[0].call,'siege')
  assert.ok(await page.isVisible('.dk-guns'),'the gauges stay hidden after a rematch')
  await go.finish(false);await page.click('.gm-result .go:not(.second)');await go.home();await go.phase('fit')
  assert.deepEqual((await go.state()).record,{won:0,lost:2})
  await go.context.close();console.log('Mouse OK')
  }if(part('touch')){
  go=await visit(HAND);({page}=go);await go.open();await go.built();await go.still()
  assert.match(await go.text(),/Tap to enter/);await go.within('title')
  await page.touchscreen.tap(200,200);await go.phase('walk')
  await page.evaluate(()=>{Object.assign(garage.me,{at:[-2.5,-2],yaw:-1.72,pitch:.42})});await go.run(3);await go.within('walk')
  await page.tap('.plate .go');await go.phase('fit');await go.run(2.2);await go.within('fit')
  const touch=await go.context.newCDPSession(page),drag=async(from,to)=>{
    const at=([x,y])=>[{x,y,id:1}]
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:at(from)})
    for(let i=1;i<=6;i++)await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:at(from.map((n,k)=>n+(to[k]-n)*i/6))})
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  }
  await drag([300,300],[120,310]);await go.still();assert.equal((await go.state()).mech,'thunderhead','a swipe does not bring the next mech')
  await drag([120,560],[300,550]);await go.still();assert.equal((await go.state()).mech,'kestrel','a swipe over the text does not bring the mech before')
  await drag([200,700],[200,480]);assert.equal((await go.state()).mech,'kestrel');await page.waitForFunction(()=>document.querySelector('.gm-sheet').scrollTop>60,null,{timeout:10000})
  // A tap on a sheet that still rolls only stops it.
  await page.waitForFunction(()=>{const y=document.querySelector('.gm-sheet').scrollTop,same=y===window.rolled;window.rolled=y;return same},null,{polling:300})
  await page.tap('.opt[aria-label^="Sable"]');assert.equal((await go.state()).rival,'sable');await page.tap('.opt[aria-label="Reactive bricks"]')
  for(const [width,height] of PHONES){
    await page.setViewportSize({width,height});await go.within('fit')
    assert.ok(await page.isVisible('.gm-fit .go'))
  }
  await page.setViewportSize(HAND.viewport);await page.tap('.gm-fit .go');await go.phase('launch');await go.run(6)
  assert.deepEqual((await go.arena()).map(e=>e.support),[['interceptor','bricks'],['smoke','interceptor']])
  await go.finish(true,'rail')
  for(const [width,height] of PHONES){await page.setViewportSize({width,height});await go.within('result');await go.snap('result-'+width)}
  await page.setViewportSize(HAND.viewport);await page.tap('.gm-result .go:not(.second)');await go.home();await go.phase('prize')
  for(const [width,height] of PHONES){await page.setViewportSize({width,height});await go.within('prize')}
  await page.tap('.plate .go');await go.phase('walk')
  await go.context.close();console.log('Touch and phone screens OK')
  }if(part('calm')){
  go=await visit({...DESK,reducedMotion:'reduce'});({page}=go);await go.open();await go.built()
  await page.keyboard.press('Enter');await page.evaluate(()=>garage.pose('fit'));await page.keyboard.press('d')
  assert.equal(await page.evaluate(()=>document.querySelector('.gm').getAnimations({subtree:true}).filter(a=>a.effect.getTiming().duration>20).length),0,'things move for someone who asked for no movement')
  assert.equal(await page.$$eval('.gm-fit .name>span',all=>all.length),1)
  await go.context.close();console.log('No movement OK')
  }
  if(part('beats')){
  // The screen of this test beats by hand, 60 times a second.
  go=await visit({viewport:{width:320,height:180}});({page}=go);await go.open();await go.built()
  await page.evaluate(()=>{
    const {prototype}=WebGL2RenderingContext,{drawElements}=prototype
    let next=null,now=performance.now(),calls=0
    prototype.drawElements=function(...a){calls++;return drawElements.apply(this,a)}
    window.requestAnimationFrame=f=>{next=f;return 1}
    // Which of the next beats got a picture.
    window.beats=n=>Array.from({length:n},()=>{const f=next,before=calls;next=null;f(now+=1000/60);return +(calls>before)}).join('')
    window.waits=()=>!!next
    garage.suspend(false)
  })
  // A frame that the real screen still owes the page comes first. On a busy machine that takes a while.
  await page.waitForFunction(()=>waits(),null,{polling:20})
  assert.equal(await page.evaluate(()=>beats(10)),'1010101010','the title does not run evenly at 30')
  await page.keyboard.press('x');await go.phase('walk')
  assert.equal(await page.evaluate(()=>beats(8)),'11111111','the walk does not run at 60')
  await go.context.close();console.log('Beats OK')
  }
  assert.deepEqual(errors,[]);assert.deepEqual(requests,[])
  console.log('Garage: '+(parts.join(', ')||'keyboard, mouse, touch, calm, beats')+' checked, no errors, no requests')
}finally{await browser.close()}
