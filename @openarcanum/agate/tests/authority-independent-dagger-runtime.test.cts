// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const {test} = require('node:test') as typeof import('node:test')
const path: typeof import('node:path') = require('node:path')
const fs: typeof import('node:fs') = require('node:fs')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
type PresentationSocket = ReturnType<typeof io>
type FeedbackEvent = {type:string;text?:string;targetId?:string;revision:number;epoch:number}

const mapId = 'Arcanum1-024-fixed'
const setting = (name: string) => process.env['OPENARCANUM_INDEPENDENT_DAGGER_'+name]
const startServer = async (data: string) => {
  const api = require(path.resolve(setting('API')!))
  const server = api.createAuthorityServer({dataPath:path.resolve(data),mapId,port:0,tickMs:1000,allowPause:true,
    soundDirectory:path.resolve('local-data/sound-schemes-v2'),pcMotion:{profile:'selected-source-pc16086-private-walk-v1'}})
  const session = await server.start()
  clearInterval(server.timer)
  server.timer = null
  return {api,server,session}
}

test('the original dagger can be taken, equipped, restored and unequipped', {
  skip: !setting('EQUIP_DATA'), timeout: 270000,
}, async () => {
  const {api,server} = await startServer(setting('EQUIP_DATA')!)
  try {
    const targetId = setting('CONTAINER')!, itemId = setting('WEAPON')!
    const command = (id:number,type:string) => ({id,type,targetId,itemId,slot:'weapon',version:api.AUTHORITY_PROTOCOL_VERSION,
      expectedRevision:server.revision,scriptEpoch:server.scriptEpoch})
    assert.equal(server.changeEquipment(command(1,'equip')).ok,false)
    const inspected = server.inspectContainer(command(2,'inspect'))
    assert.equal(inspected.ok,true,JSON.stringify(inspected))
    assert.ok(inspected.result.items.some((item:{id:string}) => item.id === itemId))
    const taken = server.transferItem(command(3,'take'))
    assert.equal(taken.ok,true,JSON.stringify(taken))
    const equip = server.changeEquipment(command(4,'equip'))
    assert.equal(equip.ok,true,JSON.stringify(equip))
    const weapon = equip.result.inventory.equipment.weapon
    assert.equal(weapon.itemId,itemId)
    assert.deepEqual(weapon.damage,[1,4])
    assert.deepEqual(weapon.fatigue,[1,2])
    assert.equal(weapon.speedFactor,10)
    assert.equal(weapon.minStrength,3)
    const mode = server.changeEquipment({...command(5,'combat-mode'),enabled:true})
    assert.equal(mode.ok,true,JSON.stringify(mode))
    assert.equal(mode.result.inventory.equipment.combatMode,true)
    await server.setPausedAsync({id:6,type:'pause'})
    const saved = server.createCheckpoint()
    server.applyCheckpoint(server.validateCheckpoint(saved))
    assert.equal(server.equipment.view().weapon.itemId,itemId)
    await server.setPausedAsync({id:7,type:'resume'})
    const unequip = server.changeEquipment(command(8,'unequip'))
    assert.equal(unequip.ok,true,JSON.stringify(unequip))
    assert.equal(unequip.result.inventory.equipment.weapon,undefined)
    assert.ok(unequip.result.inventory.items.some((item:{id:string}) => item.id === itemId))
    server.assertHealthyWorld()
  } finally { await server.stop() }
})

interface ReplayStrike {
  seed: number
  damage: readonly [health:number,fatigue:number]
  rngAtContact?: number
  dodge?: true
}

async function replayDaggerStrikes(t:import('node:test').TestContext,data:string,strikes:readonly ReplayStrike[],checkRoster=false) {
  let now = performance.now()
  t.mock.method(performance,'now',()=>now)
  const {api,server,session} = await startServer(data)
  const sockets: PresentationSocket[] = []
  try {
    const world = server.sourceSpellWorld, player = server.player
    const actorId = setting('ACTOR')!, itemId = setting('WEAPON')!, containerId = setting('CONTAINER')!
    const target = [...server.world.entityManager.entities.values()].find((entity: any) => entity.sourcePath === actorId) as any
    assert.ok(target)
    // The combat fixture puts the player next to the original target. Move the
    // dagger through the ownership ledger during setup, then use player commands.
    const crate = server.containers.states.get(containerId).entity
    assert.equal(server.ownership.take(crate,itemId).code,undefined)
    const command = (id:number,type:string) => ({id,type,version:api.AUTHORITY_PROTOCOL_VERSION,
      expectedRevision:server.revision,scriptEpoch:server.scriptEpoch,slot:'weapon',itemId,targetId:target.id})
    assert.equal(server.changeEquipment(command(1,'equip')).ok,true)
    assert.equal(server.changeEquipment({...command(2,'combat-mode'),enabled:true}).ok,true)

    const feedback: {event:FeedbackEvent;revision:number;attackFrame:number|undefined}[] = []
    const observerFeedback: FeedbackEvent[] = []
    let dodgeMessage: string|undefined
    if (checkRoster) {
      const targetLabel = server.inspectCombat(command(50,'combat')).result.targets.find((row:{id:string})=>row.id===target.id).label
      if (setting('DODGE_LABEL')) assert.equal(targetLabel,setting('DODGE_LABEL'))
      dodgeMessage = `${targetLabel} dodged your attack.`
      const join = async (token:string,role:'owner'|'observer') => {
        const socket = io(session.url,{auth:{version:api.AUTHORITY_PROTOCOL_VERSION,token},transports:['websocket'],autoConnect:false,reconnection:false})
        sockets.push(socket)
        let latest: {revision:number;actors:{id:string;sourcePose?:{attack?:{frame:number}}}[]}
        socket.on('authority:snapshot',state=>{latest=state})
        socket.on('authority:presentation',(event:FeedbackEvent)=>{
          if (event.text !== dodgeMessage) return
          if (role === 'observer') observerFeedback.push(event)
          else feedback.push({event,revision:latest.revision,attackFrame:latest.actors.find(actor=>actor.id===player.id)?.sourcePose?.attack?.frame})
        })
        socket.connect()
        const joined = await socket.timeout(10000).emitWithAck('authority:join',{version:api.AUTHORITY_PROTOCOL_VERSION})
        assert.equal(joined.role,role)
        latest = joined.snapshot
      }
      await join(session.ownerToken,'owner')
      await join(session.observerToken,'observer')
    }
    const vitals = () => api.readAuthorityResourceActor(server.resources,target)
    const bodyAid = () => world.readActorAnimationBody(target).currentAid as number
    const attackStatus = () => api.readAuthorityOriginalSourcePcAttackRequest(world,player)
    const engine = server.scripts.engine
    const results = []
    for (const [index,strike] of strikes.entries()) {
      const before = vitals(), beforeAid = bodyAid()
      const messagesBefore = feedback.length
      const request = server.changeCombat(command(3+index,'attack'))
      assert.equal(request.ok,true,JSON.stringify(request))
      assert.deepEqual(vitals(),before)
      assert.equal(server.changeEquipment(command(100+index,'unequip')).code,'COMBAT_BUSY')

      const windUp = new Set<number>()
      let contact: {frame:number,bodyAid:number,rng:number,after:ReturnType<typeof vitals>}|undefined
      for (let step=0;step<110&&attackStatus().length;step++) {
        now = Math.max(now,server.scriptTickAt)+15
        await server.advanceSimulationAsync(now)
        await new Promise<void>(resolve=>setImmediate(resolve))
        server.assertHealthyWorld()
        const pose = server.pcMotionOwner.sourcePose().attack
        const after = vitals()
        if (pose?.weapon === 2 && pose.frame < 3) {
          assert.deepEqual(after,before)
          assert.equal(feedback.length,messagesBefore)
          if (pose.frame === 2 && !windUp.has(2)) {
            // Voice and approach rolls have finished before this reproducible draw.
            const transaction = engine.prepareDraft((draft:import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) =>
              draft.seedOriginalRandom(strike.seed),{scriptId:'engine:independent-dagger-replay',line:0})
            transaction.commit()
            transaction.flushEffects()
            assert.deepEqual(transaction.publicationErrors,[])
          }
          windUp.add(pose.frame)
        }
        if (!contact && pose?.weapon === 2 && pose.frame === 3) {
          contact = {frame:pose.frame,bodyAid:bodyAid(),rng:engine.snapshot().rng,after}
        }
      }
      assert.equal(attackStatus().length,0)
      assert.ok(contact,'observed original dagger contact frame')
      assert.deepEqual([...windUp],[0,1,2])
      const [health,fatigue] = strike.damage
      assert.equal(before.hitPoints-contact.after.hitPoints,health)
      assert.equal(before.fatiguePoints-contact.after.fatiguePoints,fatigue)
      if (strike.rngAtContact !== undefined) assert.equal(contact.rng,strike.rngAtContact)
      if (health || fatigue) assert.equal(contact.bodyAid>>>6&31,23)
      else assert.equal(contact.bodyAid,beforeAid)
      assert.equal(contact.after.healthSequence,before.healthSequence+Number(health>0))
      assert.equal(contact.after.fatigueSequence,before.fatigueSequence+Number(fatigue>0))
      assert.equal(contact.after.life,'conscious')
      assert.equal(vitals().healthSequence,contact.after.healthSequence)
      assert.equal(vitals().fatigueSequence,contact.after.fatigueSequence)
      assert.equal(server.pcMotionOwner.sourcePose().attack,undefined)
      if (strike.dodge) {
        const deadline = process.hrtime.bigint()+5_000_000_000n
        while (feedback.length===messagesBefore && process.hrtime.bigint()<deadline) await new Promise(resolve=>setTimeout(resolve,5))
        assert.equal(feedback.length,messagesBefore+1)
        const published = feedback[messagesBefore]!
        assert.equal(published.event.type,'message')
        assert.equal(published.event.targetId,player.id)
        assert.equal(published.event.epoch,server.scriptEpoch)
        assert.equal(published.event.revision,published.revision)
        assert.equal(published.attackFrame,3)
      } else assert.equal(feedback.length,messagesBefore)
      results.push({seed:strike.seed,before,windUp:[...windUp],contact})
    }
    if (checkRoster) {
      await server.setPausedAsync({id:200,type:'pause'})
      const before = vitals(), aid = bodyAid(), saved = server.createCheckpoint()
      const words = saved.originalActorAnimation.actors as {actorId:string}[]
      const effects = (saved.originalOverlayWords.actors as {id:string}[]).map(actor=>actor.id)
      assert.ok(words.some(actor=>actor.actorId===actorId))
      assert.ok(words.some(actor=>actor.actorId!==actorId&&effects.includes(actor.actorId)))
      assert.ok(!effects.includes(actorId),'the second body has no spell-effect target allocation')
      server.applyCheckpoint(server.validateCheckpoint(saved))
      server.publish()
      assert.deepEqual(vitals(),before)
      assert.equal(bodyAid(),aid)
      server.assertHealthyWorld()
      // The join acknowledgement arrives after the restored snapshot and any
      // earlier events on each connection, so a replay cannot race this check.
      for (const socket of sockets) {
        const joined = await socket.timeout(10000).emitWithAck('authority:join',{version:api.AUTHORITY_PROTOCOL_VERSION})
        assert.equal(joined.snapshot.scriptEpoch,server.scriptEpoch)
      }
      assert.equal(feedback.length,1)
      assert.deepEqual(observerFeedback,[])
    }
    const report = setting('REPORT')
    if (report) fs.writeFileSync(report,JSON.stringify({actorId,itemId,strikes:results,restored:checkRoster,feedback,observerFeedback},null,2)+'\n')
  } finally {
    for (const socket of sockets) socket.close()
    await server.stop()
  }
}

test('the equipped dagger wounds an enrolled NPC only at the original action frame', {
  skip: !setting('STRIKE_DATA'), timeout: 270000,
}, async t => replayDaggerStrikes(t,setting('STRIKE_DATA')!,[{seed:92,damage:[2,1]}]))

test('an enrolled NPC can dodge a dagger hit at contact', {
  skip: !setting('DODGE_DATA'), timeout: 270000,
}, async t => replayDaggerStrikes(t,setting('DODGE_DATA')!,[
  // Hit 2, Dodge 3, secondary Dodge 97. Only the three skill draws are consumed.
  {seed:783,damage:[0,0],rngAtContact:4063515812,dodge:true},
  {seed:654,damage:[1,1]},
],true))
