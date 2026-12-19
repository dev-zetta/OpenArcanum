// SPDX-License-Identifier: GPL-3.0-or-later
const path = require('node:path') as typeof import('node:path')

async function run() {
  const [apiPath, dataPath, checkpointPath, targetId] = process.argv.slice(2)
  const api = require(path.resolve(apiPath!))
  const server = api.createAuthorityServer({
    dataPath: path.resolve(dataPath!),
    checkpointPath,
    mapId: 'Arcanum1-024-fixed',
    port: 0,
    tickMs: 1000,
    allowPause: true,
    soundDirectory: path.resolve('local-data/sound-schemes-v2'),
    pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
  })
  process.once('disconnect', () => {
    void server.stop()
  })
  const session = await server.start()
  clearInterval(server.timer)
  server.timer = null
  const player = server.player,
    world = server.sourceSpellWorld
  type AuthorityEntity = import('../../src/server/authority/AuthorityTypes').AuthorityEntity
  const entities: Iterable<AuthorityEntity> = server.world.entityManager.entities.values()
  const target = [...entities].find(entity => entity.sourcePath === targetId)
  if (!target || !server.hasIndependentNpcMelee(target))
    throw new Error('Expected an independently enrolled campaign defender')
  let now = server.scriptTickAt
  let collections = 0
  const mib = 1024 * 1024
  const collectReplayHeap = () => {
    // Each IPC message follows the completed previous frame. Reclaim its
    // temporary planning data before the next operation under the fixed cap.
    const before = process.memoryUsage().heapUsed
    if (before < 320 * mib || !globalThis.gc) return
    globalThis.gc()
    if (++collections === 1)
      console.info('Replay heap collected between frames', {
        beforeMiB: Math.round(before / mib),
        afterMiB: Math.round(process.memoryUsage().heapUsed / mib),
      })
  }
  const engine: import('../../src/shared/scripting/ScriptEngine').default = server.scripts.engine
  const playerVitals = () => api.readAuthorityResourceActor(server.resources, player)
  const recoveryDue = () =>
    engine
      .snapshot()
      .scheduled.find(
        row =>
          row.event?.kind === 'original-fatigue' &&
          row.event.nativeType === 8 &&
          row.event.holderId === player.id &&
          row.event.subtype === 0,
      )?.dueMs
  const state = () => {
    const cpu = process.cpuUsage()
    return {
      position: [player.base.location.x, player.base.location.y],
      clock: server.scripts.clockMs,
      stance: api.readAuthorityOriginalPcCombatMode(world, player)?.enabled,
      weapon: server.equipment.view().weapon?.itemId,
      pose: server.pcMotionOwner.sourcePose(),
      knockdownActive: world
        .animationSchedulerView()
        .cells.some(
          (cell: import('../../src/server/authority/OriginalAnimationScheduler').OriginalAnimationCellView) =>
            cell.subject === player.sourcePath && cell.lane === 'knockdown',
        ),
      activeStrikes: api.readAuthorityOriginalSourcePcAttackRequest(world, player).length,
      vitals: api.readAuthorityResourceActor(server.resources, target),
      playerVitals: playerVitals(),
      cpuMs: Math.round((cpu.user + cpu.system) / 1000),
    }
  }
  process.on('message', async (message: { action: string; elapsed?: number }) => {
    try {
      if (message.action === 'stop') {
        await server.stop()
        process.disconnect?.()
        return
      }
      collectReplayHeap()
      let due: number | undefined
      let stepWallMs: number | undefined
      if (message.action === 'step') {
        now = Math.max(now, server.scriptTickAt) + message.elapsed!
        const started = performance.now()
        await server.advanceSimulationAsync(now)
        stepWallMs = performance.now() - started
        await new Promise<void>(resolve => setImmediate(resolve))
      } else if (message.action === 'seed') {
        const tx = server.scripts.engine.prepareDraft(
          (draft: import('../../src/shared/scripting/ScriptApi').ScriptTransactionDraft) =>
            draft.seedOriginalRandom(92),
          { scriptId: 'engine:recovered-dagger-armed-walk', line: 0 },
        )
        tx.commit()
        tx.flushEffects()
        if (tx.publicationErrors.length) throw new Error('Could not publish the deterministic strike seed')
      } else if (message.action === 'near-exhaustion') {
        const amount = playerVitals().fatiguePoints - 1,
          resources = engine.host.resources
        if (amount <= 0 || !resources?.damage) throw new Error('Expected the original fatigue damage host')
        const invocation = Object.freeze({ scriptId: 'engine:recovered-dagger-near-exhaustion', playerId: player.id })
        const tx = engine.prepareHostDraft(draft => resources.damage!(player.id, amount, 4, draft, invocation))
        tx.commit()
        tx.flushEffects()
        if (tx.publicationErrors.length) throw new Error('Could not publish fatigue setup')
      } else if (message.action === 'recover') {
        due = recoveryDue()
        if (due === undefined || due <= server.scripts.clockMs)
          throw new Error('Expected a pending original fatigue timer')
        await server.passGameTimeAsync(due - server.scripts.clockMs)
      }
      server.assertHealthyWorld()
      process.send?.({ state: { ...state(), recoveryDue: due, stepWallMs } })
    } catch (error) {
      process.send?.({ error: error instanceof Error ? error.message : String(error) })
    }
  })
  process.send?.({
    session: { url: session.url, token: session.ownerToken, protocolVersion: api.AUTHORITY_PROTOCOL_VERSION },
  })
}

void run().catch(error => {
  process.send?.({ error: error instanceof Error ? error.message : String(error) })
  process.exitCode = 1
  process.disconnect?.()
})

export type {}
