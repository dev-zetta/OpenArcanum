import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
;('use strict')

const { isDeepStrictEqual } = require('node:util') as typeof import('node:util')

const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const { SENTINEL_ID, DOOR_ID, SENTINEL_HOME } = require('../../examples/perception-workshop/generate.cts')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface NpcDoorsSmokeOptions {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
}

/** Native checks observe public poses and use ordinary owner controls; no teleport or AI debug RPC. */
async function runNpcDoorsSmoke(
  contents: WebContents,
  { timeout = 119000, testInput = false, moduleId, checkpointPath }: NpcDoorsSmokeOptions = {},
) {
  const started = Date.now(),
    snapshots: RendererValue[] = [],
    privateMessages: RendererValue[] = []
  const report: Record<string, RendererValue> = {
    ok: false,
    scenario: 'owned-npc-door-traversal',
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
            () => reject(new Error('NPC door smoke exceeded its time limit')),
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
    const doorEntity=client?.ready && [...client.world.entityManager.entities.values()].find(value => value.map===client.map && value.sourcePath===${JSON.stringify(DOOR_ID)});
    const doorSprite=doorEntity?.visual?.classes?.current?.sprite;
    return { door:game?.authority?.doors.find(value=>value.id===${JSON.stringify(DOOR_ID)}) || null, doorPose:doorEntity ? {open:doorEntity.portalOpen,frame:doorSprite?.frame,blocked:client.map.isTileBlocked(6,5)} : null,
      doorStatus:document.querySelector('[data-interaction-status]')?.textContent?.trim() || null,
      status: document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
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
            snapshot.mutationRevision === state.game.authority.mutationRevision &&
            JSON.stringify(snapshot.doors) === JSON.stringify(state.game.authority.doors),
          'Owner rendering and observer disagree on public NPC poses',
        )
        check(
          privateMessages.length === 0 &&
            !/"(?:intent|scores|score|blackboard|behavior|rng|program|tree|shared|players|scheduled|lastSeen|visible|nextSenseMs|seenAtMs|expiresAtMs|generation|consumedGeneration|sightingGeneration|companions|ownerId|leaderId|order|actions|pendingDoor)"\s*:/.test(
              JSON.stringify(snapshot),
            ),
          'Observer received private AI or script state',
        )
        return {
          revision: snapshot.revision,
          mutationRevision: snapshot.mutationRevision,
          epoch: snapshot.scriptEpoch,
          npcs: snapshot.npcs,
          doors: snapshot.doors,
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
  async function refresh() {
    if (testInput) await button('refresh-companions')
    else await evaluate('globalThis.AGate._engine.client.refreshCompanions()')
    return waitFor(
      state => state.game?.companions?.status === 'ready',
      'Private companion capabilities did not refresh',
    )
  }
  async function giveOrder(order: 'follow' | 'wait' | 'patrol') {
    const before = await read()
    if (before.game?.companions?.status !== 'ready') await refresh()
    if (testInput) {
      const point = await evaluate(`(() => {
        const button=document.querySelector('[data-action="companion-order"][data-order="${order}"]');
        if(!button || button.disabled) return null;
        button.scrollIntoView({block:'nearest',inline:'nearest'});
        const rect=button.getBoundingClientRect(),x=Math.round(rect.left+rect.width/2),y=Math.round(rect.top+rect.height/2);
        return document.elementFromPoint(x,y)===button ? {x,y} : null;
      })()`)
      check(point, `The ${order} companion button is unavailable`)
      contents.sendInputEvent({ type: 'mouseMove', ...point })
      contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
      contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
    } else
      await evaluate(
        `globalThis.AGate._engine.client.orderCompanion(${JSON.stringify(SENTINEL_ID)},${JSON.stringify(order)})`,
      )
    return waitFor(
      state => state.game?.companions?.status === 'ready' && state.game.companions.companions[0]?.order === order,
      `The ${order} companion order did not complete`,
    )
  }
  async function move(target: readonly number[]) {
    await evaluate(`globalThis.AGate._engine.client.movePlayerTo(${JSON.stringify(target)})`)
    return waitFor(
      state =>
        JSON.stringify(state.game?.player?.location) === JSON.stringify(target) && !state.game.authority.actor.movement,
      'Ordinary leader movement did not complete',
    )
  }
  async function useDoor(open: boolean, occupied = false) {
    if (testInput) {
      await evaluate(
        `(() => {const select=document.getElementById('door-target');select.value=${JSON.stringify(DOOR_ID)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`,
      )
      await button('use-door')
    } else {
      const result = await evaluate(
        `globalThis.AGate._engine.client.useTarget(${JSON.stringify(DOOR_ID)}).catch(error=>({code:error.code,message:error.message}))`,
      )
      if (occupied) check(result?.code === 'OCCUPIED', 'Occupied doorway did not reject ordinary Use with OCCUPIED')
      else check(!result?.code, result?.message || 'Ordinary door Use failed')
    }
    return waitFor(
      state =>
        state.game.interaction?.targetId === DOOR_ID &&
        state.door?.open === open &&
        (occupied
          ? state.game.interaction.status === 'rejected' && /occupied/i.test(state.game.interaction.message)
          : state.game.interaction.status === 'completed'),
      occupied ? 'The occupied doorway did not reject closing' : 'Ordinary door Use did not reach its committed state',
    )
  }
  function portal(state: RendererValue, open: boolean, occupied = false) {
    check(
      state.door?.open === open &&
        state.doorPose?.open === open &&
        state.doorPose.frame === (open ? state.door.openFrame : state.door.closedFrame) &&
        state.doorPose.blocked === (!open || occupied),
      'Authoritative door artwork, open state and collision disagree',
    )
  }
  function saved() {
    check(checkpointPath && fs.existsSync(checkpointPath), 'NPC door smoke checkpoint is absent')
    const value = JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
    const brain = value.ai?.maps?.[0]?.state?.brains?.find(row => row.id === SENTINEL_ID)
    check(
      value.version === 54 && value.ai?.version === 2 && value.ai.maps?.[0]?.state?.version === 4 && brain,
      'Checkpoint omitted versioned NPC door state',
    )
    return { clockMs: value.ai.maps[0].state.clockMs, brain, door: value.doors.find(row => row.id === DOOR_ID) }
  }
  async function autonomousOpen(label: string) {
    const before = await read(),
      commandId = before.game.authority.actor.lastCommand?.id
    check(!before.door.open, 'Autonomous opening must start with a closed portal')
    const opened = await waitFor(
      state => state.door?.open === true && state.npc.location[0] >= 5 && state.npc.location[0] <= 7,
      `${label}: the following NPC never opened the closed portal`,
    )
    check(
      opened.game.authority.actor.lastCommand?.id === commandId &&
        opened.game.authority.mutationRevision > before.game.authority.mutationRevision,
      'Autonomous door Use changed the player command or omitted its authoritative mutation',
    )
    // Use must commit while adjacent. The movement into the portal is a later
    // segment; the open snapshot itself cannot teleport collision occupancy.
    check(JSON.stringify(opened.npc.location) !== '[6,5]', 'NPC entered the portal before its open state was committed')
    portal(opened, true)
    return opened
  }
  const separation = (state: RendererValue) =>
    Math.abs(state.npc.location[0] - state.game.player.location[0]) +
    Math.abs(state.npc.location[1] - state.game.player.location[1])
  try {
    check(moduleId === 'perception-workshop', 'NPC door smoke requires the existing perception workshop')
    if (testInput) await button('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state => state.status === 'running' && state.game?.companions?.status === 'ready' && state.pose?.rendered,
      'The sentinel or owner-private companion controls failed to start',
    )
    check(
      report.initial.game.companions.companions.length === 1 &&
        report.initial.game.companions.companions[0].id === SENTINEL_ID &&
        report.initial.game.companions.companions[0].order === 'patrol' &&
        JSON.stringify(report.initial.npc.location) === JSON.stringify(SENTINEL_HOME),
      'The sentinel did not start at its ordinary patrol post',
    )
    portal(report.initial, false)
    await evaluate(
      `(() => {const client=globalThis.AGate._engine.client;client.scene.setCameraLocation(new (client.player.base.location.constructor)([6,5]));})()`,
    )
    await connectObserver()
    report.follow = await giveOrder('follow')
    report.opened = await autonomousOpen('Initial Follow')
    report.openObserver = await convergence(report.opened)
    report.entering = await waitFor(
      state =>
        state.npc.movement && JSON.stringify(state.npc.movement.to) === '[6,5]' && state.pose.animation === 'Walk',
      'The NPC did not visibly walk through the portal it opened',
    )
    collision(report.entering)
    report.inDoor = await waitFor(
      state =>
        JSON.stringify(state.npc.location) === '[6,5]' && !state.npc.movement && state.pose.animation === 'Stand',
      'Follow did not stop safely in the doorway at its authored leader spacing',
    )
    collision(report.inDoor)
    portal(report.inDoor, true, true)
    report.occupied = await useDoor(true, true)
    portal(report.occupied, true, true)
    check(JSON.stringify(report.occupied.npc.location) === '[6,5]', 'A rejected closing moved the doorway occupant')
    await move([2, 5])
    report.cleared = await waitFor(
      state => !state.npc.movement && state.npc.location[0] < 6 && separation(state) <= 2,
      'The follower failed to clear the doorway after its leader moved west',
    )
    report.wait = await giveOrder('wait')
    report.closed = await useDoor(false)
    portal(report.closed, false)
    await action('pause')
    report.saved = await action('save')
    report.savedState = saved()
    check(
      report.savedState.brain.order?.kind === 'wait' && report.savedState.door.open === false,
      'Checkpoint omitted the Wait order or closed portal',
    )
    await delay(700)
    report.frozen = await read()
    check(
      JSON.stringify(report.frozen.npc) === JSON.stringify(report.saved.npc) &&
        report.frozen.pose.frame === report.saved.pose.frame &&
        !report.frozen.door.open,
      'Paused NPC movement, door state or animation advanced',
    )
    await action('resume')
    await move([9, 5])
    report.changed = await giveOrder('follow')
    report.changedOpen = await autonomousOpen('Changed world before load')
    await action('pause')
    await action('load')
    report.loaded = await waitFor(
      state =>
        state.epoch > report.saved.epoch &&
        state.game.companions?.status === 'ready' &&
        state.game.companions.companions[0]?.order === 'wait',
      'Restored owner capabilities did not refresh after the new epoch',
    )
    check(
      report.loaded.epoch > report.saved.epoch &&
        JSON.stringify(report.loaded.npc) === JSON.stringify(report.saved.npc) &&
        report.loaded.game.companions?.status === 'ready' &&
        report.loaded.game.companions.companions[0]?.order === 'wait',
      'Load did not restore the Wait pose and refresh owner capabilities in a new epoch',
    )
    portal(report.loaded, false)
    await action('save')
    report.loadedState = saved()
    check(
      JSON.stringify(report.loadedState) === JSON.stringify(report.savedState),
      'Load changed the saved NPC task, clock or portal state',
    )
    report.loadedObserver = await convergence(report.loaded)
    await action('resume')
    await move([9, 5])
    report.reFollow = await giveOrder('follow')
    report.reopened = await autonomousOpen('Restored Follow')
    report.reopenedStatus = await waitFor(
      state => state.door?.open && state.doorStatus === 'Door is now open.',
      'The visible door status retained the old manual closed response after the NPC reopened it',
    )
    check(
      report.reopenedStatus.game.interaction?.open === false &&
        report.reopenedStatus.game.interaction.message === 'Door closed.',
      'The door status projection rewrote the original manual response',
    )
    report.crossed = await waitFor(
      state =>
        !state.npc.movement &&
        state.npc.location[0] > 6 &&
        separation(state) >= 1 &&
        separation(state) <= 2 &&
        state.pose.animation === 'Stand',
      'The restored follower did not cross the reopened doorway and stop at safe spacing',
    )
    collision(report.crossed)
    portal(report.crossed, true)
    const lastCommand = report.crossed.game.authority.actor.lastCommand.id
    await delay(700)
    report.idle = await read()
    check(
      report.idle.door.open &&
        report.idle.game.authority.actor.lastCommand.id === lastCommand &&
        !report.idle.npc.movement,
      'Repeated idle Follow ticks toggled the open portal or changed the player command',
    )
    report.finalObserver = await convergence(report.idle)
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

module.exports = { runNpcDoorsSmoke }
