// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const {test} = require('node:test') as typeof import('node:test')
const path: typeof import('node:path') = require('node:path')
const fs: typeof import('node:fs') = require('node:fs')

const mapId = 'Arcanum1-024-fixed'
const setting = (name: string) => process.env['OPENARCANUM_INDEPENDENT_DAGGER_'+name]
const startServer = async (data: string) => {
  const api = require(path.resolve(setting('API')!))
  const server = api.createAuthorityServer({dataPath:path.resolve(data),mapId,port:0,tickMs:1000,allowPause:true,
    soundDirectory:path.resolve('local-data/sound-schemes-v2'),pcMotion:{profile:'selected-source-pc16086-private-walk-v1'}})
  await server.start()
  clearInterval(server.timer)
  server.timer = null
  return {api,server}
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

test('the equipped dagger wounds an enrolled NPC only at the original action frame', {
  skip: !setting('STRIKE_DATA'), timeout: 270000,
}, async t => {
  let now = performance.now()
  t.mock.method(performance,'now',()=>now)
  const {api,server} = await startServer(setting('STRIKE_DATA')!)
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
    const vitals = () => api.readAuthorityResourceActor(server.resources,target)
    const attackStatus = () => api.readAuthorityOriginalSourcePcAttackRequest(world,player)
    const before = vitals()
    const windUp = new Set<number>()
    let seeded = false
    let hit: {frame:number,bodyFrame:number,after:ReturnType<typeof vitals>}|undefined
    for (let attempt=0;attempt<6&&!hit;attempt++) {
      const request = server.changeCombat(command(3+attempt,'attack'))
      assert.equal(request.ok,true,JSON.stringify(request))
      assert.deepEqual(vitals(),before)
      assert.equal(server.changeEquipment(command(100+attempt,'unequip')).code,'COMBAT_BUSY')
      for (let step=0;step<110&&attackStatus().length;step++) {
        now = Math.max(now,server.scriptTickAt)+15
        await server.advanceSimulationAsync(now)
        await new Promise<void>(resolve=>setImmediate(resolve))
        server.assertHealthyWorld()
        const pose = server.pcMotionOwner.sourcePose().attack
        const after = vitals()
        if (pose?.weapon === 2 && pose.frame < 3) {
          windUp.add(pose.frame)
          assert.deepEqual(after,before)
          if (pose.frame === 2 && !seeded) {
            // Aim for a reproducible ordinary hit using the genuine native RNG.
            // Seed at the end of wind-up so voice and approach draws are over.
            const engine = server.scripts.engine
            const transaction = engine.prepareDraft((draft:import('../src/shared/scripting/ScriptApi').ScriptTransactionDraft) =>
              draft.seedOriginalRandom(130),{scriptId:'engine:independent-dagger-replay',line:0})
            transaction.commit()
            transaction.flushEffects()
            assert.deepEqual(transaction.publicationErrors,[])
            seeded = true
          }
        }
        if (!hit && after.healthSequence !== before.healthSequence) {
          assert.equal(pose?.weapon,2)
          assert.equal(pose.frame,3)
          const bodyAid = world.readActorAnimationBody(target).currentAid
          assert.equal(bodyAid>>>6&31,23)
          hit = {frame:pose.frame,bodyFrame:bodyAid>>>14&31,after}
        }
      }
      assert.equal(attackStatus().length,0)
    }
    assert.ok(hit)
    assert.deepEqual([...windUp],[0,1,2])
    assert.equal(hit.after.healthSequence,before.healthSequence+1)
    assert.equal(hit.after.fatigueSequence,before.fatigueSequence+1)
    assert.equal(before.hitPoints-hit.after.hitPoints,2)
    assert.equal(before.fatiguePoints-hit.after.fatiguePoints,1)
    assert.equal(hit.after.life,'conscious')
    assert.equal(vitals().healthSequence,hit.after.healthSequence)
    assert.equal(vitals().fatigueSequence,hit.after.fatigueSequence)
    assert.equal(server.pcMotionOwner.sourcePose().attack,undefined)
    const report = setting('REPORT')
    if (report) fs.writeFileSync(report,JSON.stringify({actorId,itemId,before,windUp:[...windUp],hit},null,2)+'\n')
  } finally { await server.stop() }
})
