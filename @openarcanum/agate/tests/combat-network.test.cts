import type { AuthorityServer } from '../dist-types/server/authority/AuthorityServer'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const { generate, COMBAT_MAP, NPC_ID, ARMORY_ID, SWORD_ID, ARMOR_ID } = require('../../../examples/combat-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
let make: typeof import('../dist-types/server/authority/AuthorityServer').createAuthorityServer
before(async () => {
  const { build } = await import('esbuild')
  const bundle = await build({ stdin: { contents: "export {createAuthorityServer} from './server/authority/AuthorityServer.ts';", resolveDir: path.join(root, '@openarcanum/agate/src'), sourcefile: 'combat-network.ts' }, bundle: true, platform: 'node', format: 'cjs', target: 'node24', write: false, external: ['electron','workerpool'], loader: { '.glsl':'text' } })
  const compiled = new Module(__filename+'.bundle.cjs',module); compiled.filename=__filename+'.bundle.cjs'; compiled.paths=Module._nodeModulePaths(root)
  compiled._compile(bundle.outputFiles[0].text,compiled.filename); make=compiled.exports.createAuthorityServer
})
async function fixture(t: import('node:test').TestContext, modify?: (dataPath: string) => Promise<void>) {
  const directory=await fs.mkdtemp(path.join(os.tmpdir(),'arcanum-combat-network-')); await generate(directory)
  if(modify)await modify(path.join(directory,'data'))
  const checkpointPath=path.join(directory,'checkpoint.json'), server=make({dataPath:path.join(directory,'data'),mapId:COMBAT_MAP,checkpointPath,tickMs:1000})
  const clients: ReturnType<typeof io>[]=[]
  t.after(async()=>{clients.forEach(c=>c.disconnect());await server.stop();await fs.rm(directory,{recursive:true,force:true})})
  const session=await server.start(); clearInterval(server.timer);server.timer=null
  const observed: unknown[]=[]
  async function connect(observer=false) {
    const client=io(session.url,{auth:{version:6,token:observer?session.observerToken:session.ownerToken},transports:['websocket'],autoConnect:false,reconnection:false,forceNew:true});clients.push(client)
    if(observer)client.on('authority:snapshot',value=>observed.push(value))
    await new Promise<void>((resolve,reject)=>{client.once('connect',resolve);client.once('connect_error',reject);client.connect()})
    const joined=await client.timeout(3000).emitWithAck('authority:join',{version:6});assert.equal(joined.ok,true);return client
  }
  const owner=await connect(),observer=await connect(true);let id=0
  const command=(type:string,fields:object={},client=owner)=>client.timeout(3000).emitWithAck('authority:command',{version:6,id:++id,actorId:'0',type,...fields})
  const change=(type:string,fields:object={},client=owner)=>command(type,{expectedRevision:server.revision,...fields},client)
  const move=async(target:number[])=>{const ack=await command('move',{target});assert.equal(ack.ok,true,ack.message);if(ack.status==='accepted')server.advanceMovement(performance.now()+120000)}
  const tick=(count=1)=>{for(let n=0;n<count;n++)server.advanceSimulation(server.scriptTickAt+100)}
  return {server,command,change,move,tick,owner,observer,observed,checkpointPath}
}

test('authenticated combat intentions enforce exact fields, owner, revision, range, action gates and cancellation',async t=>{
  const f=await fixture(t), initial=f.server.combat.snapshot()
  assert.equal((await f.command('combat',{},f.observer)).code,'FORBIDDEN')
  assert.equal((await f.change('attack',{targetId:NPC_ID,damage:99})).code,'INVALID_COMMAND')
  assert.equal((await f.change('attack',{targetId:NPC_ID})).ok,false,'distant strikes cannot damage')
  assert.deepEqual(f.server.combat.snapshot(),initial)
  const read=await f.command('combat');assert.equal(read.result.supported,true);assert.equal(read.result.targets[0].attackable,false)
  await f.move([8,5])
  assert.equal((await f.change('attack',{targetId:NPC_ID,expectedRevision:0})).code,'STALE_REVISION')
  const ack=await f.change('attack',{targetId:NPC_ID});assert.equal(ack.ok,true,ack.message);assert.equal(ack.result.busy,true)
  const before=f.server.combat.snapshot()
  assert.equal((await f.command('move',{target:[8,4]})).code,'COMBAT_BUSY')
  assert.equal((await f.change('combat-mode',{enabled:true})).code,'COMBAT_BUSY')
  assert.equal((await f.change('cancel-attack')).ok,true)
  assert.equal(f.server.combat.snapshot().rngState,before.rngState,'cancel does not consume impact randomness')
  assert.equal(f.server.combat.publicView().actors.find(a=>a.id==='0').action,null)
  const serialized=JSON.stringify(f.server.getSnapshot())
  for(const secret of ['rngState','meleeSkill','dodgeSkill','criticalEffects','completedEncounterIds','experiencePoints'])assert.equal(serialized.includes(secret),false,secret)
})

test('a stationary authored combat NPC has a public pose and its pending attacks restore without an AI brain',async t=>{
  const f=await fixture(t,async dataPath=>{
    const file=path.join(dataPath,NPC_ID),npc=JSON.parse(await fs.readFile(file,'utf8'));delete npc.Npc.aiProfile;await fs.writeFile(file,JSON.stringify(npc))
    await fs.writeFile(path.join(dataPath,'rules/AiProfiles.json'),JSON.stringify({format:'openarcanum-ai-profiles',version:1,profiles:[]}))
  })
  assert.equal(f.server.ai.snapshot().brains.length,0)
  assert.equal(f.server.getSnapshot().npcs[0].id,NPC_ID)
  await f.move([8,5]);assert.equal((await f.change('attack',{targetId:NPC_ID})).ok,true)
  const checkpoint=f.server.createCheckpoint();f.server.validateCheckpoint(checkpoint)
  assert.equal((await f.command('save')).ok,true);f.tick(3)
  assert.equal((await f.command('load')).ok,true)
  assert.deepEqual(f.server.combat.snapshot(),checkpoint.combat)
})

test('paused mid-attack checkpoints reproduce combat and AI state with no duplicate damage and reject tampering atomically',async t=>{
  const f=await fixture(t);await f.move([8,5]);assert.equal((await f.change('attack',{targetId:NPC_ID})).ok,true)
  assert.equal((await f.command('pause')).ok,true)
  const savedClock=f.server.scripts.clockMs;f.tick(3);assert.equal(f.server.scripts.clockMs,savedClock)
  assert.equal((await f.command('save')).ok,true)
  const document=JSON.parse(await fs.readFile(f.checkpointPath,'utf8'));assert.equal(document.version, 22);assert.ok(document.combat.actors[0].action)
  for(const mutate of [value=>{value.combat.rngState=-1},value=>{value.combat.actors[0].healthDamage=-1},value=>{value.combat.completedEncounterIds=['combat:forged']},value=>{value.combat.actors[0].action.impactAtMs=-1}]){
    const forged=structuredClone(document);mutate(forged);const before=JSON.stringify(f.server.createCheckpoint())
    assert.throws(()=>f.server.validateCheckpoint(forged),{code:'CHECKPOINT_INVALID'})
    const after=f.server.createCheckpoint();const original=JSON.parse(before);delete after.savedAt;delete original.savedAt;assert.deepEqual(after,original)
  }
  assert.equal((await f.command('resume')).ok,true);f.tick(10)
  const resolved=f.server.combat.snapshot(),ai=f.server.ai.snapshot(),epoch=f.server.combat.publicView().epoch
  assert.equal((await f.command('load')).ok,true)
  assert.ok(f.server.combat.publicView().epoch>epoch)
  f.tick(10)
  assert.deepEqual(f.server.combat.snapshot(),resolved)
  assert.deepEqual(f.server.ai.snapshot(),ai)
})

test('equipped strikes and hostile utility actions produce authoritative health/fatigue changes while observers receive only projections',async t=>{
  const f=await fixture(t)
  const initial=f.server.createCheckpoint()
  let ack=await f.command('use',{targetId:ARMORY_ID});assert.equal(ack.ok,true);if(ack.status==='accepted')f.server.advanceMovement(performance.now()+120000)
  assert.equal((await f.change('take-all',{targetId:ARMORY_ID})).ok,true)
  assert.equal((await f.change('equip',{itemId:SWORD_ID,slot:'weapon'})).ok,true)
  assert.equal((await f.change('equip',{itemId:ARMOR_ID,slot:'torso'})).ok,true)
  assert.equal((await f.change('combat-mode',{enabled:true})).ok,true)
  for (const statId of ['strength','strength','dexterity','dexterity','dexterity']) assert.equal((await f.change('buy-attribute',{statId})).ok,true)
  await f.move([8,5])
  for(let attack=0;attack<25;attack++){
    const status=f.server.combat.privateView();if(!status.supported||status.outcome!=='ongoing')break
    if(!status.busy&&status.targets[0].attackable){ack=await f.change('attack',{targetId:NPC_ID});assert.equal(ack.ok,true,ack.message)}
    f.tick(6)
  }
  const view=f.server.combat.publicView();assert.ok(view.actors.some(a=>a.health<a.maxHealth||a.fatigue<a.maxFatigue),'server impact changes vitals')
  assert.ok(f.server.combat.snapshot().nextActionId>2,'hostile requests attacks through AI')
  const completed=f.server.combat.privateView();assert.equal(completed.supported&&completed.outcome,'victory')
  assert.equal(f.server.progression.view().experiencePoints,100)
  f.tick(20);assert.equal(f.server.progression.view().experiencePoints,100,'idle ticks never duplicate encounter XP')
  const corpse=f.server.combat.publicView().actors.find(actor=>actor.id===NPC_ID);assert.equal(corpse.life,'dead')
  assert.equal(f.server.map.isTileBlocked(9,5),false,'dead body is nonblocking')
  await f.move([9,5]);assert.equal((await f.command('save')).ok,true)
  const corpseSave=JSON.parse(await fs.readFile(f.checkpointPath,'utf8'))
  await f.move([8,5]);assert.equal((await f.command('load')).ok,true,'candidate corpse state permits restoring the player onto its tile')
  assert.equal(f.server.player.base.location.x,9)
  const forged=structuredClone(corpseSave);forged.combat.actors.find(actor=>actor.id===NPC_ID).healthDamage=0
  assert.throws(()=>f.server.validateCheckpoint(forged),{code:'CHECKPOINT_INVALID'},'live candidate cannot retain a completed encounter')
  f.server.applyCheckpoint(f.server.validateCheckpoint(initial))
  assert.equal(f.server.progression.view().experiencePoints,0)
  assert.equal(f.server.combat.publicView().actors.find(actor=>actor.id===NPC_ID).life,'conscious','initial checkpoint resurrects its own saved actor')
  assert.equal(f.server.map.isTileBlocked(9,5),true)
  await new Promise(resolve=>setTimeout(resolve,20));assert.ok(f.observed.length)
  for(const snapshot of f.observed){const text=JSON.stringify(snapshot);for(const secret of ['rngState','normalResistance','meleeSkill','completedEncounterIds','experiencePoints'])assert.equal(text.includes(secret),false)}
})
