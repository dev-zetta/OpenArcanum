import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
;('use strict')

const { isDeepStrictEqual } = require('node:util') as typeof import('node:util')

const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const { PATROLLER_ID } = require('../../examples/inventory-workshop/generate.cts')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface FollowSmokeOptions {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
}

/** Native checks observe public poses and use ordinary owner controls; no teleport or AI debug RPC. */
async function runFollowSmoke(
  contents: WebContents,
  { timeout = 119000, testInput = false, moduleId, checkpointPath }: FollowSmokeOptions = {},
) {
  const started = Date.now(),
    snapshots: RendererValue[] = [],
    privateMessages: RendererValue[] = []
  const report: Record<string, RendererValue> = {
    ok: false,
    scenario: 'owned-companion-orders',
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
            () => reject(new Error('Companion smoke exceeded its time limit')),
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
        `globalThis.AGate._engine.client.orderCompanion(${JSON.stringify(PATROLLER_ID)},${JSON.stringify(order)})`,
      )
    return waitFor(
      state => state.game?.companions?.status === 'ready' && state.game.companions.companions[0]?.order === order,
      `The ${order} companion order did not complete`,
    )
  }
  async function moveFloor(target: number[]) {
    if (testInput) {
      const point = await evaluate(`(() => {
        const client=globalThis.AGate._engine.client,tile=client.map.getTile(...${JSON.stringify(target)});
        const bounds=tile.sprite.iso.getBounds(),canvas=document.querySelector('#render2d'),rect=canvas.getBoundingClientRect(),screen=client.scene.pixi.screen;
        const x=bounds.x+bounds.width/2,y=bounds.y+bounds.height/2;
        const boundary=new client.scene.pixi.renderer.events.rootBoundary.constructor(client.scene.pixi.stage);
        return {x:Math.round(rect.left+x*rect.width/screen.width),y:Math.round(rect.top+y*rect.height/screen.height),target:boundary.hitTest(x,y)===tile.sprite.iso};
      })()`)
      check(point.target, 'The native follower movement tile is obscured')
      contents.sendInputEvent({ type: 'mouseMove', x: point.x, y: point.y })
      contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, x: point.x, y: point.y })
      contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, x: point.x, y: point.y })
    } else await evaluate(`globalThis.AGate._engine.client.movePlayerTo(${JSON.stringify(target)})`)
    return waitFor(
      state =>
        JSON.stringify(state.game?.player?.location) === JSON.stringify(target) && !state.game.authority.actor.movement,
      'Native leader movement did not complete',
    )
  }
  const separation = (state: RendererValue) =>
    Math.abs(state.npc.location[0] - state.game.player.location[0]) +
    Math.abs(state.npc.location[1] - state.game.player.location[1])
  try {
    check(moduleId === 'inventory-workshop', 'Companion smoke requires the owned workshop')
    if (testInput) await button('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state => state.status === 'running' && state.game?.companions?.status === 'ready' && state.pose?.rendered,
      'The companion scene or initial owner-private capabilities failed to start',
    )
    check(
      report.initial.game.companions.companions.length === 1 &&
        report.initial.game.companions.companions[0].order === 'patrol',
      'The workshop companion did not start in patrol mode',
    )
    await connectObserver()
    report.follow = await giveOrder('follow')
    report.followMoving = await waitFor(
      state =>
        state.npc.movement?.elapsedMs >= 50 && state.npc.movement.elapsedMs < 300 && state.pose.animation === 'Walk',
      'Follow never began a visible movement segment',
    )
    report.wait = await giveOrder('wait')
    check(
      !report.wait.npc.movement && report.wait.pose.animation === 'Stand',
      'Wait did not cancel the pending follower segment',
    )
    collision(report.wait)
    await delay(1250)
    report.waitFrozen = await read()
    check(
      JSON.stringify(report.waitFrozen.npc.location) === JSON.stringify(report.wait.npc.location) &&
        !report.waitFrozen.npc.movement &&
        report.waitFrozen.game.frameCount > report.wait.game.frameCount,
      'Wait did not hold its committed tile while the game ran',
    )
    report.waitObserver = await convergence(report.waitFrozen)
    await giveOrder('follow')
    report.joinedLeader = await waitFor(
      state => !state.npc.movement && separation(state) >= 1 && separation(state) <= 2,
      'Follower failed to approach without overlapping its leader',
    )
    collision(report.joinedLeader)
    report.firstWalk = await moveFloor([2, 2])
    report.secondWalk = await moveFloor([5, 8])
    report.followed = await waitFor(
      state => !state.npc.movement && separation(state) >= 1 && separation(state) <= 2,
      'Follower did not track the leader through native floor movement',
    )
    collision(report.followed)
    report.followObserver = await convergence(report.followed)
    await action('pause')
    report.saved = await action('save')
    check(checkpointPath && fs.existsSync(checkpointPath), 'Companion smoke checkpoint is absent')
    const checkpoint = JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
    const savedBrain = checkpoint.ai?.maps?.[0]?.state?.brains?.find(value => value.id === PATROLLER_ID)
    check(
      checkpoint.version === 54 &&
        checkpoint.ai?.version === 2 &&
        checkpoint.ai.maps?.[0]?.state?.version === 4 &&
        savedBrain?.order?.kind === 'follow' &&
        savedBrain.order.leaderId === '0',
      'Checkpoint omitted the stable owner-bound follower order and leader identity',
    )
    await delay(700)
    report.paused = await read()
    check(
      JSON.stringify(report.paused.npc) === JSON.stringify(report.saved.npc) &&
        report.paused.pose.frame === report.saved.pose.frame,
      'Paused follower simulation or animation advanced',
    )
    await action('resume')
    report.changedOrder = await giveOrder('wait')
    await action('pause')
    report.loaded = await action('load')
    check(
      report.loaded.epoch > report.saved.epoch &&
        report.loaded.game.companions?.status === 'ready' &&
        report.loaded.game.companions.companions[0]?.order === 'follow' &&
        JSON.stringify(report.loaded.npc) === JSON.stringify(report.saved.npc),
      'Load failed to restore follower pose/order and refresh private capabilities',
    )
    collision(report.loaded)
    report.loadedObserver = await convergence(report.loaded)
    await action('resume')
    report.patrol = await giveOrder('patrol')
    report.returned = await waitFor(
      state =>
        !state.npc.movement && JSON.stringify(state.npc.location) === '[12,10]' && state.pose.animation === 'Stand',
      'Resume patrol failed to return the companion to its authored post',
    )
    collision(report.returned)
    report.finalObserver = await convergence(report.returned)
    for (const snapshot of snapshots)
      check(
        !/"(?:companions|ownerId|leaderId|order|actions)"\s*:/.test(JSON.stringify(snapshot)),
        'Observer received owner-private companion capabilities or order state',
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

module.exports = { runFollowSmoke }
