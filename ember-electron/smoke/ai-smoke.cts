import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
;('use strict')

const { isDeepStrictEqual } = require('node:util') as typeof import('node:util')

const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const { PATROLLER_ID } = require('../../examples/inventory-workshop/generate.cts')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface AiSmokeOptions {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
}

/** Native checks observe public poses and use ordinary owner controls; no teleport or AI debug RPC. */
async function runAiSmoke(
  contents: WebContents,
  { timeout = 119000, testInput = false, moduleId, checkpointPath }: AiSmokeOptions = {},
) {
  const started = Date.now(),
    snapshots: RendererValue[] = [],
    privateMessages: RendererValue[] = []
  const report: Record<string, RendererValue> = {
    ok: false,
    scenario: 'owned-hybrid-ai-patrol',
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
            () => reject(new Error('AI smoke exceeded its time limit')),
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
    const entity = client?.ready && [...client.world.entityManager.entities.values()].find(value => value.map === client.map && value.sourcePath === ${JSON.stringify(PATROLLER_ID)});
    const sprite = entity?.visual?.classes?.current?.sprite, location = entity?.base?.location;
    const tile = location && client.map.getTile(location.x,location.y);
    const sector = location && client.map.getSector(Math.floor(location.x/64),Math.floor(location.y/64));
    const occupants = sector && tile ? Object.values(sector.getTileEntities(tile,['Npc'])).map(value => value.sourcePath) : [];
    const originTile = client?.ready && client.map.getTile(8,10), originSector = client?.ready && client.map.getSector(0,0);
    const originOccupants = originTile && originSector ? Object.values(originSector.getTileEntities(originTile,['Npc'])).map(value => value.sourcePath) : [];
    return { status: document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
      error: document.querySelector('[role="alert"]')?.textContent || game?.error || null,
      game, epoch: client?.scriptEpoch, npc: game?.authority?.npcs.find(value => value.id === ${JSON.stringify(PATROLLER_ID)}) || null,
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
            !/"(?:intent|scores|score|blackboard|behavior|rng|program|tree|shared|players|scheduled)"\s*:/.test(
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
        state.pose.occupants.filter(value => value === PATROLLER_ID).length === 1 &&
        JSON.stringify(state.pose.location) === JSON.stringify(state.npc.location),
      'NPC artwork and authoritative collision occupancy disagree',
    )
    if (JSON.stringify(state.pose.location) !== '[8,10]')
      check(!state.pose.originOccupants.includes(PATROLLER_ID), 'NPC remained in its initial collision tile')
  }
  try {
    check(moduleId === 'inventory-workshop', 'AI smoke requires the owned Inventory workshop module')
    if (testInput) await button('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state => state.status === 'running' && state.game?.ready && state.npc && state.pose?.rendered,
      'AI scene failed to start',
    )
    check(
      report.initial.game.authority.protocolVersion === 24 && report.initial.game.authority.npcs.length === 1,
      'The scene lacks the bounded NPC pose protocol',
    )
    await connectObserver()
    const commandId = report.initial.game.authority.actor.lastCommand?.id || 0,
      frames = report.initial.game.frameCount
    report.walking = await waitFor(
      state =>
        state.npc?.movement &&
        state.pose.animation === 'Walk' &&
        state.npc.movement.elapsedMs > 0 &&
        state.game.frameCount > frames,
      'Patroller never started walking while the owner was idle',
    )
    collision(report.walking)
    check(
      (report.walking.game.authority.actor.lastCommand?.id || 0) === commandId &&
        report.walking.game.frameCount > frames,
      'NPC movement needed an owner command or a stopped scene',
    )
    report.animated = await waitFor(
      state => state.npc?.movement && state.pose.animation === 'Walk' && state.pose.frame !== report.walking.pose.frame,
      'The walking NPC never advanced its animation frame',
    )
    report.idle = await waitFor(
      state =>
        !state.npc?.movement && state.pose.animation === 'Stand' && JSON.stringify(state.pose.location) === '[12,10]',
      'Patroller never reached its post and stood idle',
    )
    collision(report.idle)
    report.idleObserver = await convergence(report.idle)
    report.patrolling = await waitFor(
      state => state.npc?.movement && state.pose.animation === 'Walk' && state.npc.movement.elapsedMs < 180,
      'Patroller never began its patrol route',
    )
    report.paused = await action('pause')
    check(report.paused.npc.movement, 'Pause missed the mid-step AI movement witness')
    const movement = report.paused.npc.movement,
      fraction = movement.elapsedMs / movement.durationMs
    const expected = movement.from.map((value, index) => (value + (movement.to[index] - value) * fraction) * 40)
    check(
      report.paused.pose.spritePosition.every((value, index) => Math.abs(value - expected[index]) < 0.001),
      'Paused NPC did not freeze at its committed fractional pose',
    )
    await delay(1250)
    report.frozen = await read()
    check(
      JSON.stringify(report.frozen.npc) === JSON.stringify(report.paused.npc) &&
        report.frozen.pose.frame === report.paused.pose.frame &&
        JSON.stringify(report.frozen.pose.spritePosition) === JSON.stringify(report.paused.pose.spritePosition) &&
        report.frozen.game.frameCount > report.paused.game.frameCount,
      'Paused wall time advanced NPC simulation, sprite animation or position',
    )
    report.saved = await action('save')
    const savedPose = report.saved.npc,
      savedEpoch = report.saved.epoch
    check(checkpointPath && fs.existsSync(checkpointPath), 'AI smoke did not create its isolated checkpoint')
    const checkpoint = JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
    check(
      checkpoint.version === 54 && checkpoint.ai?.version === 2 && checkpoint.ai.maps?.[0]?.state?.version === 4,
      'Checkpoint omitted versioned authoritative AI state',
    )
    report.resumed = await action('resume')
    report.advanced = await waitFor(
      state => JSON.stringify(state.npc.location) !== JSON.stringify(savedPose.location),
      'Resumed NPC never advanced beyond its saved tile',
    )
    collision(report.advanced)
    await action('pause')
    report.loaded = await action('load')
    check(
      report.loaded.epoch > savedEpoch &&
        report.loaded.game.authority.pause.paused &&
        JSON.stringify(report.loaded.npc) === JSON.stringify(savedPose),
      'Checkpoint failed to restore the exact NPC movement and a new epoch',
    )
    collision(report.loaded)
    report.loadedObserver = await convergence(report.loaded)
    await delay(700)
    report.loadedFrozen = await read()
    check(
      JSON.stringify(report.loadedFrozen.npc) === JSON.stringify(savedPose) &&
        report.loadedFrozen.pose.frame === report.loaded.pose.frame &&
        JSON.stringify(report.loadedFrozen.pose.spritePosition) === JSON.stringify(report.loaded.pose.spritePosition),
      'Loaded NPC replayed stale visual movement while paused',
    )
    await action('resume')
    report.finished = await waitFor(
      state => JSON.stringify(state.npc.location) !== JSON.stringify(savedPose.location),
      'Restored NPC failed to resume',
    )
    collision(report.finished)
    report.finalObserver = await convergence(report.finished)
    await delay(650)
    report.waiting = await read()
    check(
      JSON.stringify(report.waiting.npc.location) === JSON.stringify(report.finished.npc.location) &&
        !report.waiting.npc.movement &&
        report.waiting.pose.animation === 'Stand',
      'The patroller did not wait at its waypoint on the saved game clock',
    )
    report.nextWaypoint = await waitFor(
      state =>
        JSON.stringify(state.npc.location) === '[11,9]' && !state.npc.movement && state.pose.animation === 'Stand',
      'The idle waypoint timer did not continue the patrol',
    )
    collision(report.nextWaypoint)
    report.nextWaypointObserver = await convergence(report.nextWaypoint)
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

module.exports = { runAiSmoke }
