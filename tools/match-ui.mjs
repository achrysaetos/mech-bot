// The three rounds of a duel in the real page: a part breaks off, the crew puts it back, and the fight goes on.
import {launch, pageURL} from './browser.mjs'
import assert from 'node:assert/strict'
const browser=await launch(),errors=[]
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message)&&console.error(e.stack))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())&&console.error(m.text())})
  const snap=async name=>{await page.evaluate(()=>arena.paint());await page.screenshot({path:'checks/match-'+name+'.png',timeout:90000});console.log(name,'OK')}
  const run=seconds=>page.evaluate(s=>{for(let i=0;i<s*30;i++)arena.advance(1/30)},seconds)
  const until=(phase,round)=>page.evaluate(([phase,round])=>{const {match}=arena;for(let i=0;i<30*200&&!(match.phase===phase&&match.round===round);i++)arena.advance(1/30);return match.phase},[phase,round])
  await page.goto(pageURL('?verify#gallery'));await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.click('[data-arena]:visible');await page.waitForFunction(()=>window.arena?.match,null,{timeout:120000});await page.waitForSelector('body.ready',{state:'attached',timeout:120000})
  await page.evaluate(()=>arena.suspend(true))
  await page.evaluate(()=>arena.start({entries:[{id:'kestrel',pilot:'player'},{id:'thunderhead',pilot:{skill:.35}}],seed:4}))
  await page.evaluate(()=>arena.suspend(true))
  assert.equal(await until('fight',1),'fight')
  const hurt=(who,zone,n)=>page.evaluate(([who,zone,n])=>{const {battle}=arena.match,f=battle.fighters[who],by=battle.fighters[1-who];battle.damage(by,f,zone,n,'pike',f.centre,f.centre.sub(by.centre).normalize())},[who,zone,n])
  await run(1);await hurt(0,'legR',1e4);await hurt(0,'core',300)
  const lost=await page.evaluate(()=>{const {match,cast}=arena,{battle}=match;const f=battle.fighters[0],by=battle.fighters[1];battle.events=[];battle.damage(by,f,'armR',1e4,'autocannon',f.centre,f.centre.sub(by.centre).normalize());for(const e of battle.events)cast[0].body.event(e);return cast[0].body.pieces.length})
  assert.ok(lost>0,'the arm lies on the floor')
  await run(2);await snap('lost')
  assert.equal(await until('bell',1),'bell');await run(.5);await snap('bell')
  const mine=()=>page.evaluate(()=>{const {phase,job,ready}=arena.match.crew.corners[0];return [phase,job?.id??null,ready]})
  const press=async code=>{await page.evaluate(()=>arena.suspend(false));await page.keyboard.press(code);await page.evaluate(()=>arena.suspend(true))}
  assert.equal(await until('break',2),'break');await run(1);await snap('break')
  // The player is hurt more, so the rival's crew chooses first.
  assert.deepEqual(await mine(),['waits',null,false]);await press('Enter');assert.deepEqual((await mine())[1],null)
  await run(2.5);await press('Digit3');await snap('refit');await press('Digit2');await snap('rearm')
  await press('Digit1');await press('ArrowRight');await press('ArrowLeft');await snap('choose')
  await press('Enter');assert.deepEqual(await mine(),['works','patch:armR',false])
  await run(1);await press('Tab');await run(1);await snap('across');await press('Tab')
  await run(5);await snap('patched');await press('Enter');assert.deepEqual(await mine(),['done','patch:armR',true])
  assert.deepEqual(await page.evaluate(()=>{const {body}=arena.cast[0],zone=body.zones.armR,own=new Set(zone.parts.map(p=>p.name));return [body.pieces.filter(p=>p.plate?own.has(body.hull.plates[p.id].part):p.parts.some(q=>own.has(q.name))).length,zone.gone,zone.parts.every(p=>!body.view.loose.has(p.name)&&body.view.node(p.name).scale.x===1)]}),[0,false,true])
  assert.equal(await until('fight',2),'fight');await run(1);await snap('round2')
  assert.equal(await until('fight',3)==='fight'||await page.evaluate(()=>arena.match.phase==='over'),true)
  await run(1);await snap('round3')
  assert.deepEqual(errors,[])
  console.log('Rounds, bell and break in the page checked')
}finally{await browser.close()}
