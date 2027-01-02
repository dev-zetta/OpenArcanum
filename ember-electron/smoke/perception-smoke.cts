import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
;('use strict')

const { isDeepStrictEqual } = require('node:util') as typeof import('node:util')

const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const { SENTINEL_ID, DOOR_ID, SENTINEL_HOME, HIDE_LOCATION } = require('../../examples/perception-workshop/generate.cts')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface PerceptionSmokeOptions {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
}

/** Native checks observe public poses and use ordinary owner controls; no teleport or AI debug RPC. */
async function runPerceptionSmoke(
  contents: WebContents,
  { timeout = 119000, testInput = false, moduleId, checkpointPath }: PerceptionSmokeOptions = {},
) {
  const started = Date.now(),
    snapshots: RendererValue[] = [],
    privateMessages: RendererValue[] = []
  const report: Record<string, RendererValue> = {
    ok: false,
    scenario: 'owned-perception-investigation',
    nativeInput: testInput,
  }
  let observer: Socket | undefined
  const check = (condition: unknown, message: string): void => {
    if (!condition) throw new Error(message)
  }
  async function bounded<T>(operation: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        operation,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('Perception smoke exceeded its time limit')),
            Math.max(1, started + timeout - Date.now()),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  const evaluate = (source: string): Promise<RendererValue> => bounded(contents.executeJavaScript(source))
  const read = () =>
    evaluate(`(() => {
    const client = globalThis.AGate?._engine?.client;
    const game = client?.ready ? client.getDevelopmentState() : null;
    const entity = client?.ready && [...client.world.entityManager.entities.values()].find(value => value.map === client.map && value.sourcePath === ${JSON.stringify(SENTINEL_ID)});
    const sprite = entity?.visual?.classes?.current?.sprite, location = entity?.base?.location;
    const tile = location && client.map.getTile(location.x,location.y);
    const sector = location && client.map.getSector(Math.floor(location.x/64),Math.floor(location.y/64));
    const occupants = sector && tile ? Object.values(sector.getTileEntities(tile,['Npc'])).map(value => value.sourcePath) : [];
    const originTile = client?.ready && client.map.getTile(9,5), originSector = client?.ready && client.map.getSector(0,0);
    const originOccupants = originTile && originSector ? Object.values(originSector.getTileEntities(originTile,['Npc'])).map(value => value.sourcePath) : [];
    return { status: document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
      error: document.querySelector('[role="alert"]')?.textContent || game?.error || null,
      game, epoch: client?.scriptEpoch, npc: game?.authority?.npcs.find(value => value.id === ${JSON.stringify(SENTINEL_ID)}) || null,
      pose: entity ? { location:[location.x,location.y], spritePosition: sprite ? [sprite.iso.isoX,sprite.iso.isoY] : null,
        animation:entity.visual.classes.current.animation, direction:sprite?.stage, frame:sprite?.frame,
        rendered:!!sprite?.iso.parent, visible:!!sprite?.iso.visible, eventMode:sprite?.iso.eventMode,
        blocked:client.map.isTileBlocked(location), occupants, originOccupants,
        inheritedOff:entity.base.flags.has('Off'), off:entity.scriptOff ?? entity.base.flags.has('Off') } : null };
  })()`)
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string) {
    while (Date.now() - started < timeout) {
      const state = await read()
      check(!state.error, state.error)
      if (predicate(state)) return state
      await delay(25)
    }
    throw new Error(message)
  }
  async function button(action: string) {
    const point = await evaluate(`(() => {
      const button=document.querySelector('[data-action="${action}"]');
      if(!button || button.disabled) return null;
      button.scrollIntoView({block:'nearest',inline:'nearest'});
      const rect=button.getBoundingClientRect(), x=Math.round(rect.left+rect.width/2), y=Math.round(rect.top+rect.height/2);
      return rect.width && rect.height && document.elementFromPoint(x,y)===button ? {x,y} : null;
    })()`)
    check(point, `Native ${action} control is unavailable`)
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function action(kind: 'pause' | 'resume' | 'save' | 'load') {
    const before = await read()
    if (testInput)
      await button(
        kind === 'pause' || kind === 'resume'
          ? 'toggle-pause'
          : kind === 'save'
            ? 'save-checkpoint'
            : 'load-checkpoint',
      )
    else
      await evaluate(
        `globalThis.AGate._engine.client.${kind === 'pause' || kind === 'resume' ? `setPaused(${kind === 'pause'})` : kind === 'save' ? 'saveCheckpoint()' : 'loadCheckpoint()'}`,
      )
    return waitFor(
      state =>
        kind === 'pause' || kind === 'resume'
          ? state.game?.authority.pause?.paused === (kind === 'pause') && state.game.pause?.status === 'completed'
          : state.game?.authority.actor.lastCommand?.id > (before.game.authority.actor.lastCommand?.id || 0) &&
            state.game.authority.actor.lastCommand.type === kind &&
            state.game.authority.actor.lastCommand.status === 'completed' &&
            state.game.authority.checkpoint.lastAction === kind &&
            !state.game.authority.checkpoint.busy,
      `The ${kind} AI smoke action did not complete`,
    )
  }
  async function connectObserver() {
    const session = await evaluate('globalThis.AGate._engine.client.options.authoritySession')
    observer = io(session.url, {
      auth: { version: 24, token: session.observerToken },
      transports: ['websocket'],
      reconnection: false,
      autoConnect: false,
      forceNew: true,
      timeout: 5000,
    })
    observer.on('authority:snapshot', value => {
      snapshots.push(value)
      if (snapshots.length > 512) snapshots.shift()
    })
    observer.on('authority:presentation', value => privateMessages.push(value))
    await bounded(
      new Promise<void>((resolve, reject) => {
        observer!.once('connect', resolve)
        observer!.once('connect_error', reject)
        observer!.connect()
      }),
    )
    const joined = await bounded(observer.timeout(5000).emitWithAck('authority:join', { version: 24 }))
    check(joined?.ok && joined.version === 24 && joined.role === 'observer', 'AI observer failed to join')
    snapshots.push(joined.snapshot)
  }
  async function convergence(state: RendererValue) {
    const until = Math.min(started + timeout, Date.now() + 5000)
    while (Date.now() < until) {
      const snapshot = snapshots.find(value => value.revision === state.game.authority.revision)
      if (snapshot) {
        check(
          isDeepStrictEqual(snapshot.npcs, state.game.authority.npcs) &&
            snapshot.scriptEpoch === state.epoch &&
            snapshot.mutationRevision === state.game.authority.mutationRevision,
          'Owner rendering and observer disagree on public NPC poses',
        )
        check(
          privateMessages.length === 0 &&
            !/"(?:intent|scores|score|blackboard|behavior|rng|program|tree|shared|players|scheduled|lastSeen|visible|nextSenseMs|seenAtMs|expiresAtMs|generation|consumedGeneration|sightingGeneration)"\s*:/.test(
              JSON.stringify(snapshot),
            ),
          'Observer received private AI or script state',
        )
        return {
          revision: snapshot.revision,
          mutationRevision: snapshot.mutationRevision,
          epoch: snapshot.scriptEpoch,
          npcs: snapshot.npcs,
        }
      }
      await delay(20)
    }
    throw new Error('Observer missed the committed AI snapshot')
  }
  function collision(state: RendererValue) {
    check(
      state.pose?.rendered &&
        state.pose.visible &&
        state.pose.blocked &&
        !state.pose.inheritedOff &&
        !state.pose.off &&
        state.pose.occupants.filter(value => value === SENTINEL_ID).length === 1 &&
        JSON.stringify(state.pose.location) === JSON.stringify(state.npc.location),
      'NPC artwork and authoritative collision occupancy disagree',
    )
    if (JSON.stringify(state.pose.location) !== '[9,5]')
      check(!state.pose.originOccupants.includes(SENTINEL_ID), 'NPC remained in its initial collision tile')
  }
  function saved() {
    check(checkpointPath && fs.existsSync(checkpointPath), 'Perception smoke checkpoint is absent')
    const checkpoint = JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
    const brain = checkpoint.ai?.maps?.[0]?.state?.brains?.find(value => value.id === SENTINEL_ID)
    check(
      checkpoint.version === 54 &&
        checkpoint.ai?.version === 2 &&
        checkpoint.ai.maps?.[0]?.state?.version === 4 &&
        brain,
      'The checkpoint omitted versioned perception state',
    )
    return { clockMs: checkpoint.ai.maps[0].state.clockMs, brain }
  }
  async function useDoor(open: boolean) {
    const before = await read(),
      priorId = before.game.authority.actor.lastCommand?.id || 0
    if (testInput) {
      await evaluate(
        `(() => { const select=document.getElementById('door-target');select.value=${JSON.stringify(DOOR_ID)};select.dispatchEvent(new Event('change',{bubbles:true})); })()`,
      )
      await button('use-door')
    } else await evaluate(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(DOOR_ID)})`)
    return waitFor(
      state =>
        state.game?.authority.actor.lastCommand?.id > priorId &&
        state.game.authority.actor.lastCommand.status === 'completed' &&
        state.game.authority.doors.find(value => value.id === DOOR_ID)?.open === open,
      'The ordinary door Use did not reach its committed state',
    )
  }
  const move = (target: readonly number[]) =>
    evaluate(`globalThis.AGate._engine.client.movePlayerTo(${JSON.stringify(target)})`)
  try {
    check(moduleId === 'perception-workshop', 'Perception smoke requires its isolated owned module')
    if (testInput) await button('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state => state.status === 'running' && state.game?.ready && state.npc && state.pose?.rendered,
      'Perception scene did not start',
    )
    check(
      report.initial.game.authority.protocolVersion === 24 &&
        report.initial.game.map.id === 'Perception workshop' &&
        report.initial.game.authority.npcs.length === 1 &&
        report.initial.game.authority.doors.find(value => value.id === DOOR_ID)?.open === false,
      'The perception scene or initial closed door is incorrect',
    )
    await evaluate(
      `(() => { const client=globalThis.AGate._engine.client; client.scene.setCameraLocation(new (client.player.base.location.constructor)([6,5])); })()`,
    )
    await connectObserver()
    await delay(350)
    report.closed = await action('save')
    report.closedMemory = saved()
    check(
      report.closedMemory.brain.lastSeen === null &&
        !report.closedMemory.brain.visible &&
        JSON.stringify(report.closed.npc.location) === JSON.stringify(SENTINEL_HOME),
      'Closed portal allowed the sentinel to acquire an unseen player',
    )
    report.open = await useDoor(true)
    await delay(250)
    report.seen = await action('save')
    report.seenMemory = saved()
    const observed = report.seenMemory.brain.lastSeen
    check(
      report.seenMemory.brain.visible &&
        observed?.targetId === '0' &&
        JSON.stringify(observed.position) === JSON.stringify(report.seen.game.player.location),
      'Opening the door failed to sample the visible player',
    )
    check(
      report.seenMemory.brain.selection?.intentId !== 'investigate',
      'The noncombat sentinel investigated a still-visible player',
    )
    report.closedAgain = await useDoor(false)
    await move([4, 5])
    report.hidden = await action('save')
    report.hiddenMemory = saved()
    check(
      !report.hiddenMemory.brain.visible &&
        report.hiddenMemory.brain.lastSeen &&
        JSON.stringify(report.hiddenMemory.brain.lastSeen.position) === JSON.stringify(observed.position) &&
        JSON.stringify(report.hidden.game.player.location) !== JSON.stringify(observed.position) &&
        report.hiddenMemory.brain.selection?.intentId === 'investigate',
      'Lost sight did not trigger investigation of the remembered position',
    )
    report.investigating = await waitFor(
      state => !!state.npc.movement && state.pose.animation === 'Walk',
      'The remembered sighting did not produce visible investigation movement',
    )
    collision(report.investigating)
    await action('pause')
    report.pausedSave = await action('save')
    report.pausedMemory = saved()
    await delay(1250)
    report.pausedAgain = await action('save')
    report.frozenMemory = saved()
    check(
      report.pausedMemory.clockMs === report.frozenMemory.clockMs &&
        JSON.stringify(report.pausedMemory.brain) === JSON.stringify(report.frozenMemory.brain) &&
        JSON.stringify(report.pausedSave.npc) === JSON.stringify(report.pausedAgain.npc) &&
        report.pausedSave.pose.frame === report.pausedAgain.pose.frame,
      'Paused wall time advanced perception memory, investigation movement or animation',
    )
    const restored = report.frozenMemory,
      restoredPose = report.pausedAgain.npc
    await action('resume')
    report.advanced = await waitFor(
      state => JSON.stringify(state.npc.location) !== JSON.stringify(restoredPose.location),
      'Investigation failed to advance before the restoration check',
    )
    await action('pause')
    report.loaded = await action('load')
    check(
      report.loaded.epoch > report.pausedAgain.epoch &&
        JSON.stringify(report.loaded.npc) === JSON.stringify(restoredPose),
      'Load did not restore the saved investigation pose and a new epoch',
    )
    report.loadedObserver = await convergence(report.loaded)
    // Saving the restored paused world reads only its existing state; it does not
    // inject knowledge, reset the NPC or install a debug command.
    await action('save')
    report.loadedMemory = saved()
    check(
      report.loadedMemory.clockMs === restored.clockMs &&
        JSON.stringify(report.loadedMemory.brain) === JSON.stringify(restored.brain),
      'Load did not preserve the exact saved last-seen data and remaining memory lifetime',
    )
    await action('resume')
    await move([4, 9])
    await move([2, 9])
    await move(HIDE_LOCATION)
    report.covered = await action('save')
    report.coveredMemory = saved()
    const remembered = report.coveredMemory.brain.lastSeen
    check(
      remembered &&
        !report.coveredMemory.brain.visible &&
        JSON.stringify(remembered) === JSON.stringify(restored.brain.lastSeen),
      'Hidden movement behind the door and cover refreshed or replaced the remembered player position',
    )
    const remaining = Math.max(0, remembered.expiresAtMs - report.coveredMemory.clockMs) / 8
    const idleCommand = report.covered.game.authority.actor.lastCommand.id
    await delay(remaining + 700)
    report.idle = await read()
    check(
      report.idle.game.authority.actor.lastCommand.id === idleCommand &&
        report.idle.game.frameCount > report.covered.game.frameCount,
      'Memory expiry required a new player command or a stopped renderer',
    )
    report.expired = await action('save')
    report.expiredMemory = saved()
    check(
      report.expiredMemory.brain.lastSeen === null &&
        !report.expiredMemory.brain.visible &&
        report.expiredMemory.brain.selection?.intentId !== 'investigate',
      'The idle game clock did not expire hidden knowledge and cancel investigation',
    )
    report.returned = await waitFor(
      state =>
        !state.npc.movement &&
        JSON.stringify(state.npc.location) === JSON.stringify(SENTINEL_HOME) &&
        state.pose.animation === 'Stand',
      'The sentinel did not resume its authored post after memory expired',
    )
    collision(report.returned)
    report.finalObserver = await convergence(report.returned)
    for (const snapshot of snapshots)
      check(
        !/"(?:lastSeen|visible|nextSenseMs|seenAtMs|expiresAtMs|generation|consumedGeneration|sightingGeneration|companions|ownerId|leaderId|order|actions)"\s*:/.test(
          JSON.stringify(snapshot),
        ),
        'Observer received private perception, knowledge or companion state',
      )
    report.ok = true
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
  } finally {
    observer?.removeAllListeners()
    observer?.disconnect()
  }
  report.elapsedMs = Date.now() - started
  return report
}

module.exports = { runPerceptionSmoke }
