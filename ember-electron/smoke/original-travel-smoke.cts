// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
;('use strict')
const fs = require('node:fs') as typeof import('node:fs')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface OriginalTravelSmokeOptions {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
}
const LOWER = 'Bates Mansion Lev 1',
  UPPER = 'Bates Mansion Lev 2'

/** Optional local-retail witness. Public script targets and ordinary client
 * intentions execute recovered SCR1267/1266; diagnostics never move an actor,
 * edit a checkpoint or inject authoritative game state. */
async function runOriginalTravelSmoke(
  contents: WebContents,
  { timeout = 179000, testInput = false, moduleId, checkpointPath }: OriginalTravelSmokeOptions = {},
) {
  const started = Date.now(),
    report: Record<string, RendererValue> = {
      ok: false,
      scenario: 'original-bates-scripted-travel',
      nativeInputRequested: testInput,
      inputs: [],
      limitations:
        'Private original-data overlay; recovered legacy map geometry and the two original stair scripts. No Wine runtime comparison or outdoor/follower travel claimed.',
    }
  let lastRead: RendererValue, originalPid: number, originalSocket: string, originalInventoryLocations: RendererValue
  const check = (value: unknown, message: string): void => {
    if (!value) throw new Error(message)
  }
  async function evaluate(source: string): Promise<RendererValue> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('Original travel witness exceeded its time limit')),
            Math.max(1, started + timeout - Date.now()),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  async function read() {
    lastRead = await evaluate(`(() => {
      const client=globalThis.AGate?._engine?.client,game=client?.ready?client.getDevelopmentState():null;
      const entities=client?.ready?[...client.world.entityManager.entities.values()]:[];
      const attached=iso=>{for(let node=iso;node;node=node.parent)if(node===client.scene.pixi.stage)return true;return false};
      const describe=entity=>{const visual=entity?.visual?.classes?.current,sprite=visual?.sprite;return {
        id:entity?.sourcePath||entity?.id,type:entity?.base?.type,mapId:entity?.map?.id,location:entity?.base?[entity.base.location.x,entity.base.location.y]:null,
        off:entity?.scriptOff??entity?.base?.flags?.has('Off')??false,hidden:!!entity?.base?.flags?.hasAny(['DontDraw','Destroyed','Inventory']),rendered:!!sprite&&attached(sprite.iso),visible:!!sprite?.iso.visible,
        path:sprite?.path,frame:sprite?.frame,palette:sprite?.variant,loading:!!sprite?.loading,
        width:sprite?.iso.texture?.frame?.width||0,height:sprite?.iso.texture?.frame?.height||0}};
      const targets=client?.authorityState?.scriptTargets||[];
      return {error:document.querySelector('[role="alert"]')?.textContent||game?.error||null,game,checkpoint:client?.checkpointState||null,
        ui:{mapLoading:!!document.querySelector('[data-map-loading]'),checkpointBusy:document.querySelector('[data-checkpoint-panel]')?.getAttribute('aria-busy')==='true'},
        session:{pid:game?.authority?.serverPid,socketId:client?.authority?.socket?.id,connected:!!client?.authority?.socket?.connected},
        player:describe(client?.player),npcs:entities.filter(row=>row.base?.type==='Npc').map(describe),
        targets:targets.map(row=>({...row,art:describe(entities.find(entity=>entity.sourcePath===row.id))})),
        roots:client?.ready?[...client.world.maps].map(([id,map])=>({id,attached:!!map.rootGroup&&attached(map.rootGroup),visible:!!map.rootGroup?.visible})):[],
        references:globalThis.__openArcanumOriginalTravelReferences?[...globalThis.__openArcanumOriginalTravelReferences].map(([id,entity])=>({id,
          same:id==='0'?entity===client.player:entities.find(row=>row.sourcePath===id)===entity,invLocation:entity.item?.invLocation})):[]};
    })()`)
    return lastRead
  }
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string, maximum = 60000) {
    console.log(`OPENARCANUM_ORIGINAL_TRAVEL_STEP ${message}`)
    const end = Math.min(started + timeout, Date.now() + maximum)
    while (Date.now() < end) {
      const state = await read()
      check(!state.error, state.error)
      if (predicate(state)) return state
      await delay(20)
    }
    throw new Error(message)
  }
  const ready = (state: RendererValue) =>
    state.game?.ready &&
    !state.ui.mapLoading &&
    !state.ui.checkpointBusy &&
    state.game.frameCount > 2 &&
    state.game.travel?.status === 'ready' &&
    !state.game.player.moving &&
    !state.player.loading &&
    state.npcs
      .filter(row => row.mapId === state.game.map.id && !row.off && !row.hidden)
      .every(row => row.rendered && !row.loading && row.width > 0 && row.height > 0)
  function continuity(state: RendererValue) {
    check(
      state.session.connected && state.session.pid === originalPid && state.session.socketId === originalSocket,
      'Original travel restarted or reconnected the authority',
    )
    check(
      state.references.length > 1 && state.references.every(row => row.same),
      'Travel replaced the retained player or initial portable ECS objects',
    )
    if (originalInventoryLocations)
      check(
        JSON.stringify(state.references.map(row => [row.id, row.invLocation])) === originalInventoryLocations,
        'Travel changed immutable original inventory locations',
      )
    check(
      state.player.rendered && state.player.visible && state.player.width > 0 && state.player.height > 0,
      'Original player artwork is missing or detached',
    )
    check(
      state.roots.filter(row => row.attached).length === 1 &&
        state.roots.find(row => row.attached)?.id === state.game.map.id,
      'Original travel left multiple map roots or selected the wrong renderer root',
    )
    check(
      state.npcs.filter(row => row.mapId !== state.game.map.id).every(row => !row.rendered),
      'Inactive original NPCs remain attached to the active renderer',
    )
    for (const npc of state.npcs.filter(row => row.mapId === state.game.map.id && !row.off && !row.hidden))
      check(
        npc.rendered && !npc.loading && npc.width > 0 && npc.height > 0,
        `Original NPC artwork is missing or unsettled: ${npc.id}`,
      )
    const guards = state.npcs.filter(row => row.mapId === UPPER && row.rendered && /E505FDB[45]-/.test(row.id))
    check(
      (state.game.map.id !== UPPER || guards.length === 2) &&
        guards.every(row => row.path?.startsWith('Critter/Human/Male/ChainMail/None/Unarmed/') && row.palette === 0),
      'Original guard artwork or physical palette changed across travel',
    )
  }
  async function nativeButton(action: string) {
    const end = Math.min(started + timeout, Date.now() + 4000)
    let point: RendererValue,
      diagnostics: RendererValue,
      previous: string | undefined,
      stableAt = 0
    do {
      const candidate =
        await evaluate(`(async()=>{const button=document.querySelector('[data-action="${action}"]'),client=globalThis.AGate?._engine?.client;
        const diagnostics={present:!!button,disabled:button?.disabled??null,checkpoint:client?.checkpointState,
          preparingMovement:client?.preparingMovement??null,mapLoading:client?.mapLoading??null,
          inventory:client?.inventoryState?.status,character:client?.characterState?.status,combat:client?.combatState?.status,travel:client?.travelState?.status};
        if(!button||button.disabled)return{point:null,diagnostics};
        button.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);
        if(!button.isConnected||button.disabled)return{point:null,diagnostics:{...diagnostics,disabled:button.disabled}};
        const r=button.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2),visible=r.width&&r.height&&document.elementFromPoint(x,y)===button;
        return{point:visible?{x,y}:null,diagnostics:{...diagnostics,visible:!!visible}}})()`)
      point = candidate.point
      diagnostics = candidate.diagnostics
      const identity = point ? JSON.stringify(point) : undefined
      if (!identity || identity !== previous) {
        previous = identity
        stableAt = Date.now()
      }
      if (point && Date.now() - stableAt >= 80) break
      await delay(10)
    } while (Date.now() < end)
    if (!point || Date.now() - stableAt < 80)
      report.buttonReadinessFailure = { action, diagnostics, state: await read() }
    check(point && Date.now() - stableAt >= 80, `Native ${action} control is unavailable or unsettled`)
    report.inputs.push({ action, kind: 'native-button', stableMs: Date.now() - stableAt, ...point })
    click(point)
  }
  function click(point: { x: number; y: number }) {
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function stairInput(id: string) {
    // Camera placement changes presentation only. A native click is accepted
    // only when Pixi's actual hit-test resolves the requested object's sprite.
    const point = testInput
      ? await evaluate(`(()=>{const client=globalThis.AGate._engine.client,entity=[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(id)}),iso=entity?.visual?.classes?.current?.sprite?.iso;
      if(!iso)return null;client.scene.setCameraLocation(entity.base.location);return true})()`)
      : null
    if (point) {
      await delay(80)
      const hit =
        await evaluate(`(()=>{const client=globalThis.AGate._engine.client,entity=[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(id)}),iso=entity?.visual?.classes?.current?.sprite?.iso;
        if(!iso)return null;const b=iso.getBounds(),r=document.querySelector('#render2d').getBoundingClientRect(),s=client.scene.pixi.screen;
        const boundary=new client.scene.pixi.renderer.events.rootBoundary.constructor(client.scene.pixi.stage);
        for(const fy of [.5,.35,.65,.2,.8])for(const fx of [.5,.35,.65,.2,.8]){const x=b.x+b.width*fx,y=b.y+b.height*fy,target=boundary.hitTest(x,y);
          let matches=false;for(let node=target;node;node=node.parent)if(node===iso){matches=true;break}
          if(matches&&x>=0&&y>=0&&x<s.width&&y<s.height)return{x:Math.round(r.left+x*r.width/s.width),y:Math.round(r.top+y*r.height/s.height)};
        }return null})()`)
      if (hit) {
        report.inputs.push({ action: 'use-original-stair', id, kind: 'native-sprite-click', ...hit })
        click(hit)
        return
      }
    }
    report.inputs.push({
      action: 'use-original-stair',
      id,
      kind: 'client-intention',
      reason: testInput ? 'Requested sprite has no unobscured hit-test point' : 'Programmatic diagnostic mode',
    })
    await evaluate(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(id)})`)
  }
  async function travel(mapId: string, destination: [number, number]) {
    const before = await read(),
      epoch = before.game.travel.mapEpoch
    const source = before.targets.find(
      row =>
        row.location[0] === (mapId === LOWER ? 92 : 97) &&
        row.location[1] === 101 &&
        /stair/i.test(row.art?.path || ''),
    )
    check(
      source && source.art.mapId === before.game.map.id && source.art.rendered && source.art.width > 0,
      'A verified original stair is absent from the public active-map script targets',
    )
    await stairInput(source.id)
    const arrived = await waitFor(
      state =>
        ready(state) &&
        state.game.map.id === mapId &&
        state.game.travel.mapEpoch > epoch &&
        state.game.authority.actor.lastCommand?.status === 'completed',
      `Original stair Use did not arrive on ${mapId}`,
    )
    check(
      JSON.stringify(arrived.game.player.location) === JSON.stringify(destination),
      'Original teleport did not preserve its exact destination tile',
    )
    continuity(arrived)
    return { source, state: arrived }
  }
  async function checkpoint(action: 'save' | 'load') {
    const before = await read()
    if (testInput) await nativeButton(action === 'save' ? 'save-checkpoint' : 'load-checkpoint')
    else {
      report.inputs.push({ action, kind: 'client-intention' })
      await evaluate(`globalThis.AGate._engine.client.${action === 'save' ? 'saveCheckpoint()' : 'loadCheckpoint()'}`)
    }
    const state = await waitFor(
      row =>
        ready(row) &&
        row.checkpoint?.status === 'completed' &&
        row.game.authority.actor.lastCommand?.id > (before.game.authority.actor.lastCommand?.id || 0) &&
        row.game.authority.actor.lastCommand?.type === action,
      `Original world checkpoint ${action} did not settle`,
    )
    continuity(state)
    return state
  }
  try {
    check(
      !moduleId && !!checkpointPath,
      'Original travel needs private default Bates content and an isolated checkpoint slot',
    )
    if (testInput) await nativeButton('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state => ready(state) && state.game.map.id === UPPER && state.targets.length >= 2,
      'Private original two-map world did not start',
    )
    originalPid = report.initial.session.pid
    originalSocket = report.initial.session.socketId
    report.referenceCount =
      await evaluate(`(()=>{const client=globalThis.AGate._engine.client,items=[...client.world.entityManager.entities.values()].filter(row=>row.item&&row.sourcePath);
      globalThis.__openArcanumOriginalTravelReferences=new Map([['0',client.player],...items.map(row=>[row.sourcePath,row])]);return items.length+1})()`)
    const retained = await read()
    originalInventoryLocations = JSON.stringify(retained.references.map(row => [row.id, row.invLocation]))
    continuity(retained)
    report.level1 = await travel(LOWER, [92, 104])
    report.saved = await checkpoint('save')
    const saved = JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
    check(
      saved.version === 54 && saved.mapId === LOWER && saved.ai?.version === 2 && saved.ai.maps?.length === 2,
      'Original checkpoint omitted active map or the world schema',
    )
    report.checkpoint = {
      version: saved.version,
      activeMapId: saved.mapId,
      worldMaps: saved.ai.maps.length,
      ownershipItems: saved.ownership.items.length,
    }
    report.level2 = await travel(UPPER, [91, 99])
    report.restored = await checkpoint('load')
    check(
      report.restored.game.map.id === LOWER && JSON.stringify(report.restored.game.player.location) === '[92,104]',
      'Original world checkpoint restored the wrong map or tile',
    )
    report.retainedPortableReferences = report.restored.references.length - 1
    report.stairInputKinds = report.inputs.filter(row => row.action === 'use-original-stair').map(row => row.kind)
    await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    report.settled = await read()
    check(ready(report.settled), 'Original world UI retained a loading overlay after its restored state settled')
    report.ok = true
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    report.state = lastRead || (await read().catch(() => null))
  } finally {
    await evaluate(`delete globalThis.__openArcanumOriginalTravelReferences`).catch(() => {})
  }
  return report
}
module.exports = { runOriginalTravelSmoke }
