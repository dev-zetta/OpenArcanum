import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
;('use strict')

const { isDeepStrictEqual } = require('node:util') as typeof import('node:util')

const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const GUARD_IDS = ['E505FDB4', 'E505FDB5'].map(
  prefix => `Bates Mansion Lev 2/Sector/1/1/Npc/${prefix}-0E4E-11D4-8F1D-00E02920220C.json`,
)
const ART_PREFIX = 'Critter/Human/Male/ChainMail/None/Unarmed/'
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface OriginalAiSmokeOptions {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
}

/** Original content is local. This witness sends only ordinary owner controls;
 * private route progress is inspected solely in the isolated checkpoint file. */
async function runOriginalAiSmoke(
  contents: WebContents,
  { timeout = 79000, testInput = false, moduleId, checkpointPath }: OriginalAiSmokeOptions = {},
) {
  const started = Date.now(),
    snapshots: RendererValue[] = [],
    privacyErrors: string[] = []
  const report: Record<string, RendererValue> = {
    ok: false,
    scenario: 'original-bates-waypoint-patrol',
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
            () => reject(new Error('Original patrol witness exceeded its time limit')),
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
    const client=globalThis.AGate?._engine?.client, game=client?.ready ? client.getDevelopmentState() : null;
    const guards=${JSON.stringify(GUARD_IDS)}.map(id=>{
      const entity=client?.ready && [...client.world.entityManager.entities.values()].find(value=>value.map===client.map && value.sourcePath===id);
      const visual=entity?.visual?.classes?.current,sprite=visual?.sprite,location=entity?.base?.location;
      const tile=location && client.map.getTile(location.x,location.y),sector=location && client.map.getSector(Math.floor(location.x/64),Math.floor(location.y/64));
      return {id,npc:game?.authority?.npcs.find(value=>value.id===id) || null,pose:entity ? {
        location:[location.x,location.y],offset:[entity.base.offset?.x || 0,entity.base.offset?.y || 0],
        spritePosition:sprite ? [sprite.iso.isoX,sprite.iso.isoY] : null,animation:visual.animation,direction:sprite?.stage,frame:sprite?.frame,
        path:sprite?.path,frameKey:sprite?.frameKey,loading:!!sprite?.loading,frameCount:Object.keys(sprite?.spritesheet?.textures || {}).length,
        textureWidth:sprite?.iso.texture?.frame?.width || 0,textureHeight:sprite?.iso.texture?.frame?.height || 0,
        rendered:!!sprite?.iso.parent,visible:!!sprite?.iso.visible,off:entity.scriptOff ?? entity.base.flags.has('Off'),
        authoritative:entity.authoritativeNpc===true,blocked:client.map.isTileBlocked(location),
        waypoints:Array.from({length:entity.npc.waypoints.count},(_,index)=>{const point=entity.npc.waypoints.getAt(index);return [point.x,point.y];}),
        occupants:tile && sector ? Object.values(sector.getTileEntities(tile,['Npc'])).map(value=>value.sourcePath) : []} : null};
    });
    return {status:document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
      error:document.querySelector('[role="alert"]')?.textContent || game?.error || null,epoch:client?.scriptEpoch,
      ready:!!game?.ready,running:!!game?.running,frameCount:game?.frameCount || 0,map:game?.map || null,
      authority:game?.authority ? {protocolVersion:game.authority.protocolVersion,revision:game.authority.revision,mutationRevision:game.authority.mutationRevision,
        actor:game.authority.actor,npcs:game.authority.npcs,pause:game.authority.pause,checkpoint:game.authority.checkpoint} : null,
      pause:game?.pause || null,guards};
  })()`)
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string) {
    while (Date.now() - started < timeout) {
      const state = await read()
      check(!state.error, state.error)
      check(privacyErrors.length === 0, privacyErrors[0])
      if (predicate(state)) return state
      await delay(20)
    }
    throw new Error(message)
  }
  async function button(action: string) {
    const until = Math.min(started + timeout, Date.now() + 2000)
    let point: RendererValue
    do {
      point = await evaluate(`(() => {
        const button=document.querySelector('[data-action="${action}"]');if(!button || button.disabled) return null;
        button.scrollIntoView({block:'nearest',inline:'nearest'});
        const rect=button.getBoundingClientRect(),x=Math.round(rect.left+rect.width/2),y=Math.round(rect.top+rect.height/2);
        return rect.width && rect.height && document.elementFromPoint(x,y)===button ? {x,y} : null;
      })()`)
      if (point) break
      await delay(25)
    } while (Date.now() < until)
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
          ? state.authority?.pause.paused === (kind === 'pause') && state.pause?.status === 'completed'
          : state.authority?.actor.lastCommand?.id > (before.authority.actor.lastCommand?.id || 0) &&
            state.authority.actor.lastCommand.type === kind &&
            state.authority.actor.lastCommand.status === 'completed' &&
            state.authority.checkpoint.lastAction === kind &&
            !state.authority.checkpoint.busy,
      `The ${kind} original patrol control did not complete`,
    )
  }
  function receive(snapshot: RendererValue) {
    if (
      !snapshot ||
      snapshot.version !== 24 ||
      !Array.isArray(snapshot.npcs) ||
      snapshot.npcs.length !== GUARD_IDS.length ||
      snapshot.npcs.some(
        row =>
          !GUARD_IDS.includes(row.id) ||
          Object.keys(row).sort().join(',') !== 'id,location,movement,sourcePose' ||
          row.sourcePose !== null,
      )
    ) {
      privacyErrors.push('The observer received a different original patrol identity or public pose contract')
    }
    if (
      /"(?:intent|selection|scores|score|blackboard|behavior|rng|program|tree|shared|players|scheduled|waypointIndex|memory|nextThinkMs|blockedUntilMs|lastSeen|visible|nextSenseMs|seenAtMs|expiresAtMs|generation|consumedGeneration|sightingGeneration|companions|ownerId|leaderId|order|actions|pendingDoor)"\s*:/.test(
        JSON.stringify(snapshot),
      )
    ) {
      privacyErrors.push('The observer received private original patrol or script state')
    }
    snapshots.push({
      version: snapshot?.version,
      revision: snapshot?.revision,
      mutationRevision: snapshot?.mutationRevision,
      scriptEpoch: snapshot?.scriptEpoch,
      npcs: snapshot?.npcs,
    })
    if (snapshots.length > 256) snapshots.shift()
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
    observer.on('authority:snapshot', receive)
    observer.on('authority:presentation', () => privacyErrors.push('An observer received a private presentation'))
    await bounded(
      new Promise<void>((resolve, reject) => {
        observer!.once('connect', resolve)
        observer!.once('connect_error', reject)
        observer!.connect()
      }),
    )
    const joined = await bounded(observer.timeout(5000).emitWithAck('authority:join', { version: 24 }))
    check(joined?.ok && joined.version === 24 && joined.role === 'observer', 'Original patrol observer failed to join')
    receive(joined.snapshot)
  }
  async function convergence(state: RendererValue) {
    const until = Math.min(started + timeout, Date.now() + 5000)
    while (Date.now() < until) {
      check(privacyErrors.length === 0, privacyErrors[0])
      const snapshot = snapshots.find(value => value.revision === state.authority.revision)
      if (snapshot) {
        // Client validation normalizes movement field order. Compare values
        // and exact keys across the two public records independently of order.
        if (
          snapshot.scriptEpoch !== state.epoch ||
          snapshot.mutationRevision !== state.authority.mutationRevision ||
          !isDeepStrictEqual(snapshot.npcs, state.authority.npcs)
        ) {
          report.convergenceMismatch = {
            observer: snapshot,
            owner: {
              revision: state.authority.revision,
              scriptEpoch: state.epoch,
              mutationRevision: state.authority.mutationRevision,
              npcs: state.authority.npcs,
            },
          }
        }
        check(
          snapshot.scriptEpoch === state.epoch &&
            snapshot.mutationRevision === state.authority.mutationRevision &&
            isDeepStrictEqual(snapshot.npcs, state.authority.npcs),
          "Owner and observer disagree on the original guards' committed poses",
        )
        return snapshot
      }
      await delay(20)
    }
    throw new Error('Observer missed the committed original patrol snapshot')
  }
  function collision(state: RendererValue) {
    for (const guard of state.guards) {
      check(
        guard.npc &&
          guard.pose?.rendered &&
          guard.pose.visible &&
          guard.pose.authoritative &&
          guard.pose.blocked &&
          !guard.pose.off &&
          guard.pose.occupants.filter(id => id === guard.id).length === 1 &&
          JSON.stringify(guard.pose.location) === JSON.stringify(guard.npc.location),
        `Original guard rendering and authoritative occupancy disagree: ${guard.id}`,
      )
      check(
        guard.pose.path?.startsWith(ART_PREFIX) && guard.pose.textureWidth > 0 && guard.pose.textureHeight > 0,
        'Original guard did not load its converted ChainMail artwork',
      )
    }
  }
  function saved() {
    check(
      checkpointPath && fs.existsSync(checkpointPath),
      'The original patrol witness omitted its isolated checkpoint',
    )
    const value = JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
    check(
      value.version === 28 &&
        value.ai?.version === 2 &&
        value.ai.maps?.[0]?.state?.version === 4 &&
        value.ai.maps[0].state.clockMs === value.scripts?.engine?.clockMs &&
        value.ai.maps[0].state.brains.length === 2,
      'The saved original patrol omitted the common game clock or current schemas',
    )
    const brains = GUARD_IDS.map(id => value.ai.maps[0].state.brains.find(brain => brain.id === id))
    check(
      brains.every(
        brain =>
          brain &&
          Number.isInteger(brain.waypointIndex) &&
          brain.waypointIndex >= 0 &&
          brain.waypointIndex < 3 &&
          brain.fault === null,
      ),
      'The original route indices or brain identities were not saved',
    )
    return { clockMs: value.ai.maps[0].state.clockMs, brains }
  }
  const publicPoses = (state: RendererValue) => state.guards.map(guard => guard.npc)
  try {
    check(!moduleId, 'Original patrol smoke requires the default private Bates content')
    if (testInput) await button('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state =>
        state.status === 'running' &&
        state.ready &&
        state.authority?.npcs.length === 2 &&
        state.guards.every(guard => guard.npc && guard.pose?.rendered),
      'The default Bates map did not bind both original waypoint guards',
    )
    check(
      report.initial.map.id === 'Bates Mansion Lev 2' && report.initial.authority.protocolVersion === 24,
      'Original patrol loaded a different map or protocol',
    )
    await evaluate(
      `(()=>{const client=globalThis.AGate._engine.client;client.scene.setCameraLocation(new (client.player.base.location.constructor)([92,89]));})()`,
    )
    await connectObserver()
    const commandId = report.initial.authority.actor.lastCommand?.id || 0,
      frames = report.initial.frameCount
    const walking = new Map<string, RendererValue>(),
      animated = new Set<string>()
    report.walking = await waitFor(state => {
      for (const guard of state.guards) {
        if (
          !guard.npc?.movement ||
          guard.pose?.animation !== 'Walk' ||
          guard.pose.loading ||
          guard.pose.path !== ART_PREFIX + 'Walk'
        )
          continue
        const prior = walking.get(guard.id)
        if (!prior) walking.set(guard.id, { npc: guard.npc, pose: guard.pose })
        else if (prior.pose.frame !== guard.pose.frame) animated.add(guard.id)
      }
      return walking.size === 2 && animated.size === 2 && state.frameCount > frames
    }, 'Both original guards did not visibly animate their patrols after the idle heartbeat gates')
    collision(report.walking)
    check(
      (report.walking.authority.actor.lastCommand?.id || 0) === commandId,
      'Original guard movement required a new player command',
    )
    report.walkWitnesses = GUARD_IDS.map(id => ({ id, ...walking.get(id) }))
    report.walkObserver = await convergence(report.walking)
    let paused: RendererValue, selectedId: string | undefined
    for (let attempt = 0; attempt < 5; attempt++) {
      const early = await waitFor(
        state =>
          state.guards.some(
            guard =>
              guard.npc.movement &&
              guard.npc.movement.elapsedMs < guard.npc.movement.durationMs / 2 &&
              guard.pose.animation === 'Walk' &&
              !guard.pose.loading,
          ),
        'Original patrol did not expose an early movement segment for pause',
      )
      selectedId = early.guards.find(
        guard =>
          guard.npc.movement && guard.npc.movement.elapsedMs < guard.npc.movement.durationMs / 2 && !guard.pose.loading,
      )?.id
      paused = await action('pause')
      if (paused.guards.find(guard => guard.id === selectedId)?.npc.movement) break
      await action('resume')
    }
    check(
      selectedId &&
        paused?.authority.pause.paused &&
        paused.guards.find(guard => guard.id === selectedId)?.npc.movement,
      'Native pause missed all mid-step original patrol segments',
    )
    report.paused = await waitFor(
      state => state.authority.pause.paused && state.guards.every(guard => !guard.pose.loading),
      'Paused original artwork did not settle',
    )
    const selected = report.paused.guards.find(guard => guard.id === selectedId),
      movement = selected.npc.movement,
      fraction = movement.elapsedMs / movement.durationMs
    const expected = movement.from.map(
      (value, index) => (value + (movement.to[index] - value) * fraction) * 40 + selected.pose.offset[index],
    )
    check(
      selected.pose.spritePosition.every((value, index) => Math.abs(value - expected[index]) < 0.001),
      'The original guard did not freeze at its saved fractional pose',
    )
    await delay(900)
    report.frozen = await read()
    check(
      JSON.stringify(publicPoses(report.frozen)) === JSON.stringify(publicPoses(report.paused)) &&
        report.frozen.frameCount > report.paused.frameCount &&
        report.frozen.guards.every(
          (guard, index) =>
            guard.pose.frame === report.paused.guards[index].pose.frame &&
            JSON.stringify(guard.pose.spritePosition) ===
              JSON.stringify(report.paused.guards[index].pose.spritePosition),
        ),
      'Paused wall time advanced original patrol simulation or animation',
    )
    report.saved = await action('save')
    report.privateSaved = saved()
    const savedBrain = report.privateSaved.brains.find(brain => brain.id === selectedId),
      savedGuard = report.saved.guards.find(guard => guard.id === selectedId)
    check(
      savedBrain.movement &&
        savedBrain.selection?.intentId === 'patrol' &&
        savedBrain.selection.targetKey === savedGuard.pose.waypoints[savedBrain.waypointIndex]?.join(','),
      'The private checkpoint did not capture an active imported route segment with the matching original waypoint index',
    )
    await action('resume')
    report.advanced = await waitFor(
      state =>
        JSON.stringify(state.guards.find(guard => guard.id === selectedId).npc.location) !==
        JSON.stringify(selected.npc.location),
      'The original route did not advance after resume',
    )
    collision(report.advanced)
    await action('pause')
    report.loaded = await action('load')
    check(
      report.loaded.epoch > report.saved.epoch &&
        report.loaded.authority.pause.paused &&
        JSON.stringify(publicPoses(report.loaded)) === JSON.stringify(publicPoses(report.saved)),
      'Load did not restore both original guard poses in a fresh epoch',
    )
    await action('save')
    report.privateLoaded = saved()
    check(
      JSON.stringify(report.privateLoaded) === JSON.stringify(report.privateSaved),
      'Load changed an original waypoint index, task, timer or movement segment',
    )
    collision(report.loaded)
    report.loadedObserver = await convergence(report.loaded)
    await delay(600)
    report.loadedFrozen = await read()
    check(
      JSON.stringify(publicPoses(report.loadedFrozen)) === JSON.stringify(publicPoses(report.loaded)) &&
        report.loadedFrozen.guards.every((guard, index) => guard.pose.frame === report.loaded.guards[index].pose.frame),
      'The restored paused guards replayed obsolete animation or route state',
    )
    await action('resume')
    report.resumed = await waitFor(
      state =>
        JSON.stringify(state.guards.find(guard => guard.id === selectedId).npc.location) !==
        JSON.stringify(selected.npc.location),
      'The restored original guard did not resume its imported route',
    )
    collision(report.resumed)
    report.finalObserver = await convergence(report.resumed)
    check(privacyErrors.length === 0, privacyErrors[0])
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

module.exports = { runOriginalAiSmoke }
