// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
const {
  CAMP_MAP,
  EXPEDITION_MAP,
  CAMP_EXIT_ID,
  RETURN_EXIT_ID,
  WET_WAYSTONE_ID,
  DRY_WAYSTONE_ID,
  WET_ARRIVAL,
  DRY_ARRIVAL,
  CAMP_JUMP_ID,
  RETURN_JUMP_ID,
  SAME_MAP_JUMP_ID,
  CAMP_JUMP_DESTINATION,
  RETURN_JUMP_DESTINATION,
} = require('../../examples/travel-workshop/generate.cts') as {
  CAMP_MAP: string
  EXPEDITION_MAP: string
  CAMP_EXIT_ID: string
  RETURN_EXIT_ID: string
  WET_WAYSTONE_ID: string
  DRY_WAYSTONE_ID: string
  WET_ARRIVAL: readonly [number, number]
  DRY_ARRIVAL: readonly [number, number]
  CAMP_JUMP_ID: string
  RETURN_JUMP_ID: string
  SAME_MAP_JUMP_ID: string
  CAMP_JUMP_DESTINATION: readonly [number, number]
  RETURN_JUMP_DESTINATION: readonly [number, number]
}
interface RelocationSmokeOptions {
  timeout?: number
  testInput?: boolean
  screenshotPath?: string
  checkpointPath?: string
  originalJumpPoints?: boolean
}
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>

/** Owned fixture, ordinary client actions and real Electron rendering. Native
 * pointer coverage is recorded per action; Use/travel use the client API. This
 * grants no original executable/bootstrap/rendering equivalence. */
async function runRelocationSmoke(
  contents: WebContents,
  {
    timeout = 170000,
    testInput = false,
    screenshotPath,
    checkpointPath,
    originalJumpPoints = false,
  }: RelocationSmokeOptions = {},
) {
  const started = Date.now(),
    report: Record<string, Value> = {
      ok: false,
      scenario: originalJumpPoints ? 'owned-original-jump-points' : 'owned-relocation-terrain-townmaps',
      nativeInput: testInput,
      actions: [],
    }
  let observer: Socket | undefined,
    lastRead: Value,
    baselinePid: number,
    baselineSocket: string,
    baselineSourceWading: boolean
  let observerCount = 0,
    privateEvents = 0,
    privacyFault: string | null = null
  const observerRows: { revision: number; mapId: string; mapEpoch: number; wading: boolean | undefined }[] = []
  function check(value: unknown, message: string): asserts value {
    if (!value) throw Error(message)
  }
  async function bounded<T>(
    operation: Promise<T>,
    label = 'Relocation witness exceeded its time limit',
    limit = timeout,
  ): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        operation,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(Error(label)), Math.max(1, Math.min(limit, started + timeout - Date.now())))
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  const evaluate = (source: string) => bounded(contents.executeJavaScript(source))
  async function read() {
    lastRead = await evaluate(`(() => {
      const c=globalThis.AGate?._engine?.client,s=c?.authorityState,p=c?.player,sp=p?.visual?.classes?.current?.sprite,iso=sp?.iso;
      let attached=false;for(let node=iso;node;node=node.parent)if(node===c.scene.pixi.stage)attached=true;
      const refs=globalThis.__openArcanumRelocationSmoke;
      const pane=document.querySelector('[data-townmap-pane]'),box=pane?.getBoundingClientRect(),style=pane?getComputedStyle(pane):null;
      return {status:document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
        error:document.querySelector('[role="alert"]')?.textContent?.trim()||c?.scene?.error||null,
        ready:!!c?.ready,running:!!c?.ready&&!c.scene.stopped,frames:c?.scene?.frameCount||0,
        visibility:document.visibilityState,mapId:c?.map?.id,mapEpoch:s?.mapEpoch,scriptEpoch:s?.scriptEpoch,revision:s?.revision,
        command:s?.actors?.find(row=>row.id==='0')?.lastCommand||null,
        commandReady:(()=>{try{c.assertAuthorityCommandReady();return true}catch{return false}})(),
        busy:!!c?.mapLoading||!!c?.mapActivationPending||!!c?.checkpointRequest||!!c?.checkpointPending,
        travel:c?.travelState?{status:c.travelState.status,mapId:c.travelState.mapId,mapEpoch:c.travelState.mapEpoch,
          targets:c.travelState.targets.map(row=>({id:row.id,location:row.location,destinationMapId:row.destinationMapId}))}:null,
        checkpoint:c?.checkpointState?{status:c.checkpointState.status,action:c.checkpointState.action}:null,
        player:p?{location:[p.base.location.x,p.base.location.y],wading:p.terrainWading??p.base.flags.has('Wading'),
          sourceWading:p.base.flags.has('Wading'),publicWading:s?.critterTerrain?.objects.find(row=>row.id==='0')?.wading,
          attached,visible:!!iso?.visible,loading:!!sp?.loading,offsetY:iso?.presentationOffsetY??0,
          artSize:iso?[iso.texture.orig.width,iso.texture.orig.height]:null}:null,
        identity:refs?{player:refs.player.deref()===p,world:refs.world.deref()===c.world,manager:refs.manager.deref()===c.world.entityManager,
          camp:refs.camp.deref()===c.world.maps.get(${JSON.stringify(CAMP_MAP)}),
          expedition:refs.expedition.deref()===c.world.maps.get(${JSON.stringify(EXPEDITION_MAP)})}:null,
        session:{pid:c?.getDevelopmentState?.().authority?.serverPid,socketId:c?.authority?.socket?.id,connected:!!c?.authority?.socket?.connected},
        townmap:c?.townmapState||null,pane:pane?{width:box.width,height:box.height,display:style.display,visibility:style.visibility}:null,
        canvas:(()=>{const e=document.querySelector('[data-townmap-canvas]');return e?[e.offsetWidth,e.offsetHeight]:null})(),
        images:[...document.querySelectorAll('[data-townmap-cell]')].map(image=>({index:Number(image.dataset.townmapCell),
          src:image.getAttribute('src'),currentSrc:image.currentSrc,complete:image.complete,width:image.naturalWidth,height:image.naturalHeight}))};
    })()`)
    return lastRead
  }
  async function waitFor(predicate: (state: Value) => boolean, message: string, limit = 15000) {
    const end = Math.min(started + timeout, Date.now() + limit)
    while (Date.now() < end) {
      const state = await read()
      check(!state.error, state.error || 'Renderer error')
      check(!privacyFault, privacyFault || 'Observer privacy fault')
      if (predicate(state)) return state
      await delay(20)
    }
    throw Error(message)
  }
  async function button(action: string) {
    const selector = `[data-action="${action}"]`
    if (!testInput) {
      check(
        await evaluate(
          `(()=>{const b=document.querySelector(${JSON.stringify(selector)});if(!b||b.disabled)return false;b.click();return true})()`,
        ),
        `${action} button unavailable`,
      )
      report.actions.push({ action, method: 'dom-click' })
      return
    }
    let point: Value = null
    const end = Math.min(started + timeout, Date.now() + 5000)
    while (Date.now() < end && !point) {
      point = await bounded(
        contents.executeJavaScript(`(async()=>{const b=document.querySelector(${JSON.stringify(selector)});if(!b||b.disabled)return null;
        b.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);
        if(!b.isConnected||b.disabled)return null;const r=b.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
        return r.width&&r.height&&document.elementFromPoint(x,y)===b?{x,y}:null})()`),
        'Native button did not receive a frame',
        3000,
      )
      if (!point) await delay(20)
    }
    check(point, `${action} button is not available for native pointer input`)
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
    report.actions.push({ action, method: 'native-pointer', ...point })
  }
  async function closePane() {
    if (!(await read()).pane) return
    await button('close-townmap')
    await waitFor(state => !state.pane, 'Townmap pane did not close', 5000)
  }
  const canonical = (input: string) => {
    const url = new URL(input)
    return url.protocol + '//' + url.hostname.toLowerCase() + url.pathname + url.search + url.hash
  }
  function checkImages(state: Value, mapId: number, required: number) {
    const selected = state.townmap?.view?.selected
    check(
      state.townmap?.status === 'ready' && selected?.id === mapId && selected.currentCell === required,
      'Townmap selected/current cell differs from the completed position',
    )
    check(
      state.pane?.width > 0 &&
        state.pane.height > 0 &&
        state.pane.display !== 'none' &&
        state.pane.visibility === 'visible',
      'Townmap pane is not visible',
    )
    check(
      JSON.stringify(state.canvas) === '[640,320]' &&
        selected.geometry.columns === 8 &&
        selected.geometry.rows === 8 &&
        selected.geometry.tileWidth === 80 &&
        selected.geometry.tileHeight === 40,
      'Owned TMI raster geometry differs',
    )
    const expected = selected.cells
      .map((cell: Value) => [cell.index, canonical(cell.assetPath)])
      .sort((a: Value, b: Value) => a[0] - b[0])
    const actual = state.images
      .map((image: Value) => [image.index, canonical(image.src)])
      .sort((a: Value, b: Value) => a[0] - b[0])
    check(JSON.stringify(actual) === JSON.stringify(expected), 'DOM images differ from the disclosed cell/index URLs')
    check(
      state.images.length > 0 &&
        state.images.every(
          (image: Value) =>
            image.complete &&
            image.width === 80 &&
            image.height === 40 &&
            canonical(image.currentSrc) === canonical(image.src),
        ),
      'Owned bitmap cell did not finish decoding at 80×40',
    )
  }
  async function pane(mapId: number, cell: number) {
    const state = await waitFor(
      value =>
        value.townmap?.status === 'ready' &&
        value.townmap.view?.selected?.id === mapId &&
        value.townmap.view.selected.currentCell === cell &&
        value.images.length === value.townmap.view.selected.cells.length &&
        value.images.every((image: Value) => image.complete && image.width > 0 && image.height > 0),
      'Townmap did not refetch its completed relocation cell',
    )
    checkImages(state, mapId, cell)
    return state
  }
  function continuity(state: Value) {
    check(
      state.running &&
        state.session.connected &&
        state.session.pid === baselinePid &&
        state.session.socketId === baselineSocket,
      'Relocation restarted the renderer or authority connection',
    )
    check(
      state.identity && Object.values(state.identity).every(value => value === true),
      'Relocation replaced a retained client/world/player/map allocation',
    )
    check(
      state.player.attached && state.player.visible && !state.player.loading,
      'Player sprite is not attached and visible',
    )
    check(state.player.sourceWading === baselineSourceWading, 'Runtime terrain changed the source Wading flag')
  }
  async function position(mapId: string, location: readonly [number, number], wet: boolean, previous: Value) {
    const state = await waitFor(
      value =>
        value.ready &&
        value.mapId === mapId &&
        !value.busy &&
        value.commandReady &&
        value.travel?.status === 'ready' &&
        JSON.stringify(value.player?.location) === JSON.stringify(location) &&
        value.player.wading === wet &&
        value.player.publicWading === wet &&
        value.player.offsetY === (wet ? 15 : 0) &&
        value.frames > previous.frames &&
        value.mapEpoch > previous.mapEpoch &&
        value.scriptEpoch > previous.scriptEpoch,
      'Relocation did not settle placement, terrain, map epochs and real rendered frames',
      30000,
    )
    continuity(state)
    return state
  }
  function summary(state: Value) {
    return {
      mapId: state.mapId,
      mapEpoch: state.mapEpoch,
      scriptEpoch: state.scriptEpoch,
      revision: state.revision,
      frames: state.frames,
      player: state.player,
      identity: state.identity,
      townmap: state.townmap?.view
        ? {
            status: state.townmap.status,
            revision: state.townmap.revision,
            id: state.townmap.view.selected?.id,
            currentCell: state.townmap.view.selected?.currentCell,
            indices: state.townmap.view.selected?.cells.map((cell: Value) => cell.index),
            images: state.images,
            canvas: state.canvas,
          }
        : null,
    }
  }
  async function use(id: string) {
    report.actions.push({ action: 'use-waystone', targetId: id, method: 'client-api' })
    await evaluate(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(id)})`)
  }
  async function travel(id: string) {
    report.actions.push({ action: 'travel-to-exit', targetId: id, method: 'client-api' })
    await evaluate(`globalThis.AGate._engine.client.travelToExit(${JSON.stringify(id)})`)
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
    const receive = (snapshot: Value) => {
      observerCount++
      const text = JSON.stringify(snapshot)
      if (
        /"(?:townmap|townmaps|knownMaps|currentCell)"\s*:/.test(text) ||
        /asset:\/\/(?:originaltownmaps\/|source\/relocations\/)/i.test(text)
      )
        privacyFault = 'Observer received private townmap state or bitmap URLs'
      observerRows.push({
        revision: snapshot.revision,
        mapId: snapshot.mapId,
        mapEpoch: snapshot.mapEpoch,
        wading: snapshot.critterTerrain?.objects.find((row: Value) => row.id === '0')?.wading,
      })
      if (observerRows.length > 256) observerRows.shift()
    }
    observer.on('authority:snapshot', receive)
    observer.on('authority:townmap', () => {
      privateEvents++
      privacyFault = 'Observer received an owner townmap invalidation'
    })
    await bounded(
      new Promise<void>((resolve, reject) => {
        observer!.once('connect', resolve)
        observer!.once('connect_error', reject)
        observer!.connect()
      }),
      'Observer did not connect',
      6000,
    )
    const joined = await bounded(observer.timeout(5000).emitWithAck('authority:join', { version: 24 }))
    check(joined?.ok && joined.role === 'observer', 'Relocation observer did not join')
    receive(joined.snapshot)
  }
  async function observed(state: Value) {
    const end = Math.min(started + timeout, Date.now() + 5000)
    while (Date.now() < end) {
      check(!privacyFault, privacyFault || 'Observer privacy fault')
      const row = observerRows.find(
        row =>
          row.revision >= state.revision &&
          row.mapId === state.mapId &&
          row.mapEpoch === state.mapEpoch &&
          row.wading === state.player.wading,
      )
      if (row) return { ...row, privateTownmapAbsent: true }
      await delay(20)
    }
    throw Error('Observer did not receive the relocated public terrain/map state')
  }
  try {
    await button('start-game')
    const initial = await waitFor(
      state =>
        state.ready &&
        state.running &&
        state.frames > 0 &&
        state.mapId === CAMP_MAP &&
        state.commandReady &&
        state.travel?.status === 'ready',
      'Owned relocation world did not start',
      30000,
    )
    check(
      JSON.stringify(initial.player.location) === JSON.stringify(DRY_ARRIVAL) &&
        !initial.player.wading &&
        initial.player.publicWading === false,
      'Owned baseline is not dry camp',
    )
    if (originalJumpPoints) {
      check(
        initial.travel.targets.some(
          (row: Value) => row.id === CAMP_JUMP_ID && row.destinationMapId === EXPEDITION_MAP,
        ) &&
          initial.travel.targets.some((row: Value) => row.id === SAME_MAP_JUMP_ID && row.destinationMapId === CAMP_MAP),
        'Source-backed runtime-ID and current-map jumps were not advertised',
      )
      report.originalJumpTargets = initial.travel.targets
    }
    baselinePid = initial.session.pid
    baselineSocket = initial.session.socketId
    baselineSourceWading = initial.player.sourceWading
    report.rafProbe = await bounded(
      contents.executeJavaScript(
        `new Promise(resolve=>{const timestamps=[];function frame(t){timestamps.push(t);if(timestamps.length===3)resolve({timestamps,visibility:document.visibilityState});else requestAnimationFrame(frame)}requestAnimationFrame(frame)})`,
      ),
      'Independent three-frame rAF probe stalled',
      3000,
    )
    check(
      report.rafProbe.timestamps.length === 3 &&
        report.rafProbe.timestamps.every(
          (value: number, index: number, rows: number[]) =>
            Number.isFinite(value) && (!index || value > rows[index - 1]!),
        ),
      'Independent rAF timestamps did not advance',
    )
    await evaluate(`(()=>{const c=globalThis.AGate._engine.client;globalThis.__openArcanumRelocationSmoke={player:new WeakRef(c.player),world:new WeakRef(c.world),manager:new WeakRef(c.world.entityManager),
      camp:new WeakRef(c.world.maps.get(${JSON.stringify(CAMP_MAP)})),expedition:new WeakRef(c.world.maps.get(${JSON.stringify(EXPEDITION_MAP)}))}})()`)
    await connectObserver()
    await button('open-townmap')
    const baseline = await pane(1, 36)
    continuity(baseline)
    check(
      JSON.stringify(baseline.townmap.view.selected.cells.map((cell: Value) => cell.index)) === '[36]',
      'Fresh owned camp disclosed unexpected cells',
    )
    report.initial = summary(baseline)
    report.actions.push({ action: 'save-checkpoint', method: 'client-api' })
    await evaluate('globalThis.AGate._engine.client.saveCheckpoint()')
    check(checkpointPath && fs.existsSync(checkpointPath), 'Baseline checkpoint was not written to the isolated slot')
    const stat = fs.statSync(checkpointPath)
    check(stat.isFile() && stat.size > 0 && stat.size <= 4 * 1024 * 1024, 'Owned checkpoint is missing or oversized')
    const raw = fs.readFileSync(checkpointPath)
    report.checkpoint = { bytes: raw.length, sha256: createHash('sha256').update(raw).digest('hex') }
    await closePane()
    if (originalJumpPoints) await travel(SAME_MAP_JUMP_ID)
    else await use(WET_WAYSTONE_ID)
    const wet = await position(CAMP_MAP, WET_ARRIVAL, true, baseline)
    await button('open-townmap')
    const wetPane = await pane(1, 44)
    check(
      wetPane.townmap.view.selected.cells.some((cell: Value) => cell.index === 36),
      'Wet relocation erased previously known camp cells',
    )
    report.wet = { ...summary(wetPane), observer: await observed(wet) }
    await closePane()
    await use(DRY_WAYSTONE_ID)
    const dry = await position(CAMP_MAP, DRY_ARRIVAL, false, wetPane)
    await button('open-townmap')
    const dryPane = await pane(1, 36)
    check(
      dryPane.townmap.view.selected.cells.some((cell: Value) => cell.index === 44),
      'Dry relocation erased wet-cell discovery',
    )
    report.dry = summary(dryPane)
    report.actions.push({ action: 'load-checkpoint-open-pane', method: 'client-api' })
    report.loadStart = await evaluate(`(()=>{const c=globalThis.AGate._engine.client,pending=c.loadCheckpoint();
      const immediate={viewCleared:c.townmapState?.view===null,checkpointPending:c.checkpointState?.status==='pending'};return pending.then(()=>immediate)})()`)
    check(
      report.loadStart.viewCleared && report.loadStart.checkpointPending,
      'Real load admission did not immediately expire the townmap view',
    )
    const restored = await pane(1, 36)
    continuity(restored)
    check(
      restored.scriptEpoch > dryPane.scriptEpoch &&
        JSON.stringify(restored.player.location) === JSON.stringify(DRY_ARRIVAL) &&
        restored.player.wading === false &&
        restored.player.publicWading === false &&
        restored.player.offsetY === 0 &&
        JSON.stringify(restored.townmap.view.selected.cells.map((cell: Value) => cell.index)) === '[36]' &&
        restored.townmap.revision > dryPane.revision,
      'Load did not rewind discovery/terrain or required a manual private refresh',
    )
    report.restored = summary(restored)
    await travel(originalJumpPoints ? CAMP_JUMP_ID : CAMP_EXIT_ID)
    const expedition = await position(
      EXPEDITION_MAP,
      originalJumpPoints ? CAMP_JUMP_DESTINATION : [2, 5],
      true,
      restored,
    )
    const expeditionPane = await pane(2, originalJumpPoints ? 35 : 27)
    check(
      expeditionPane.townmap.view.knownMaps.some((row: Value) => row.id === 1) &&
        expeditionPane.townmap.view.knownMaps.some((row: Value) => row.id === 2),
      'Cross-map discovery lost the owner known-map catalog',
    )
    report.expedition = { ...summary(expeditionPane), observer: await observed(expedition) }
    await travel(originalJumpPoints ? RETURN_JUMP_ID : RETURN_EXIT_ID)
    const returned = await position(
        CAMP_MAP,
        originalJumpPoints ? RETURN_JUMP_DESTINATION : [10, 5],
        false,
        expeditionPane,
      ),
      returnedPane = await pane(1, originalJumpPoints ? 28 : 36)
    report.returned = { ...summary(returnedPane), observer: await observed(returned) }
    check(
      returned.frames > baseline.frames && !privacyFault && privateEvents === 0 && observerCount > 0,
      'Frame continuity or observer privacy failed',
    )
    report.scope = {
      ordinaryClientApiUseAndTravel: true,
      privateOwnerRaster: true,
      rawSourceFlagsUnmodified: returned.player.sourceWading === baseline.player.sourceWading,
      originalExecutableOrPixelParity: false,
      requestJournalClaim: false,
      ...(originalJumpPoints ? { sourceBackedJumpPoints: true } : {}),
    }
    if (screenshotPath) {
      await bounded(
        contents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))'),
        'Final pane did not receive painted frames',
        3000,
      )
      const filename = path.resolve(screenshotPath)
      fs.mkdirSync(path.dirname(filename), { recursive: true })
      const image = await bounded(
        contents.capturePage(undefined, { stayHidden: true, stayAwake: true }),
        'Final pane capture timed out',
        10000,
      )
      fs.writeFileSync(filename, image.toPNG(), { flag: 'wx' })
      report.screenshotPath = filename
    }
    check(!privacyFault && privateEvents === 0, privacyFault || 'Observer received a private event during capture')
    report.observer = {
      snapshots: observerCount,
      privateTownmapEvents: privateEvents,
      privateTownmapAbsent: !privacyFault,
    }
    report.ok = true
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    report.last = lastRead ? summary(lastRead) : null
  } finally {
    observer?.removeAllListeners()
    observer?.disconnect()
    await closePane().catch(error => {
      report.cleanupError = error instanceof Error ? error.message : String(error)
      report.ok = false
    })
    await bounded(
      contents.executeJavaScript(`(()=>{const c=globalThis.AGate?._engine?.client;delete globalThis.__openArcanumRelocationSmoke;
      return c?.setTownmapOpen(false).catch(()=>{})})()`),
      'Relocation pane cleanup timed out',
      3000,
    ).catch(error => {
      report.cleanupError = error instanceof Error ? error.message : String(error)
      report.ok = false
    })
  }
  report.elapsedMs = Date.now() - started
  return report
}
module.exports = { runRelocationSmoke }
