// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface OriginalRegionSmokeOptions {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
  screenshotPath?: string
}
const MAIN = 'Arcanum1-024-fixed',
  TEMPLE = 'Shrouded Hills-Panarii Temple Lev 1'
const SOGG = `${MAIN}/Sector/1315/1409/Npc/AFD80937-0F1B-4C5D-A3F3-9D39E314F538.json`
const ARMOR = `${MAIN}/Sector/1315/1409/Armor/56C65B90-73B2-11D4-8F1D-00A0CC6511C6.json`
const staticPath = (map: string, x: number, y: number, ordinal: number) =>
  `${map}/Sector/${y}/${x}/Scenery/static-${createHash('sha256')
    .update(JSON.stringify([map, x, y, ordinal]))
    .digest('hex')}.json`
const ENTRANCES = [83, 85].map(ordinal => staticPath(MAIN, 1409, 1315, ordinal))
const RETURN = staticPath(TEMPLE, 1, 1, 102)

/** Optional private-source witness. It reads the replica and sends ordinary
 * client intentions/native input. It never edits actors, inventory, scripts or
 * checkpoints, and does not claim original dialogue, recruitment or Wine parity. */
async function runOriginalRegionSmoke(
  contents: WebContents,
  { timeout = 239000, testInput = false, moduleId, checkpointPath, screenshotPath }: OriginalRegionSmokeOptions = {},
) {
  const started = Date.now(),
    report: Record<string, RendererValue> = {
      ok: false,
      scenario: 'original-shrouded-hills-region',
      nativeInputRequested: testInput,
      inputs: [],
      limitations:
        'Private source PRP/SEC/MOB/PRO and ART conversion of two bounded original sectors. SCR1321/1322 travel only; no original dialogue, recruitment, complete campaign, ambient-light fidelity or Wine runtime parity claimed.',
    }
  let lastRead: RendererValue, originalPid: number, originalSocket: string, ownershipIdentity: string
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
            () => reject(new Error('Original region witness exceeded its time limit')),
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
      const describe=entity=>{const sprite=entity?.visual?.classes?.current?.sprite;return {
        id:entity?.sourcePath||entity?.id,type:entity?.base?.type,prototype:entity?.base?.prototype,mapId:entity?.map?.id,
        location:entity?.base?[entity.base.location.x,entity.base.location.y]:null,parent:entity?.item?.parent,invLocation:entity?.item?.invLocation,
        inventory:entity?.critter?.inventory||entity?.container?.inventory,inventoryFlag:!!entity?.base?.flags?.has('Inventory'),
        off:entity?.scriptOff??entity?.base?.flags?.has('Off')??false,hidden:!!entity?.base?.flags?.hasAny(['DontDraw','Destroyed','Inventory']),
        hasSprite:!!sprite,rendered:!!sprite&&attached(sprite.iso),visible:!!sprite?.iso.visible,path:sprite?.path,
        frame:sprite?.frame,palette:sprite?.variant,loading:!!sprite?.loading,width:sprite?.iso.texture?.frame?.width||0,height:sprite?.iso.texture?.frame?.height||0}};
      const maps=client?.ready?[...client.world.maps].map(([id,map])=>{
        const ground={tiles:0,facades:0,rendered:0,renderedFacades:0,visible:0,unsettled:0,invalid:0};
        for(const sector of map.getActiveSectors())sector.inspectTiles(tile=>{if(!tile?.type)return;ground.tiles++;
          if(tile.type==='Facade')ground.facades++;const sprite=tile.sprite,isAttached=!!sprite&&attached(sprite.iso);
          if(isAttached){ground.rendered++;if(tile.type==='Facade')ground.renderedFacades++;if(sprite.iso.visible)ground.visible++}
          if(sprite?.loading)ground.unsettled++;
          if(sprite&&(!sprite.path?.startsWith('Original/')||!sprite.iso.texture?.frame?.width||!sprite.iso.texture?.frame?.height))ground.invalid++;
        });
        const rows=entities.filter(row=>row!==client.player&&row.map===map&&row.sourcePath),statics=rows.filter(row=>/^static-[0-9a-f]{64}[.]json$/.test(row.sourcePath.split('/').at(-1)));
        return{id,ground,statics:statics.length,mobiles:rows.length-statics.length,rootAttached:!!map.rootGroup&&attached(map.rootGroup),
          rootVisible:!!map.rootGroup?.visible,region:map.loadedSectorRegion,nonSpatial:(map.nonSpatialEntities||[]).map(path=>describe(rows.find(row=>row.sourcePath===path)))};
      }):[];
      const rows=entities.filter(row=>row!==client.player&&row.sourcePath).map(describe),targets=client?.authorityState?.scriptTargets||[];
      return {error:document.querySelector('[role="alert"]')?.textContent||game?.error||null,game,checkpoint:client?.checkpointState||null,
        ui:{mapLoading:!!document.querySelector('[data-map-loading]'),checkpointBusy:document.querySelector('[data-checkpoint-panel]')?.getAttribute('aria-busy')==='true'},
        session:{pid:game?.authority?.serverPid,socketId:client?.authority?.socket?.id,connected:!!client?.authority?.socket?.connected},
        player:describe(client?.player),maps,entities:rows,targets:targets.map(row=>({...row,art:rows.find(entity=>entity.id===row.id)})),
        references:globalThis.__openArcanumOriginalRegionReferences?[...globalThis.__openArcanumOriginalRegionReferences].map(([id,entity])=>({id,
          same:id==='0'?entity===client.player:entities.find(row=>row.sourcePath===id)===entity})):[]};
    })()`)
    return lastRead
  }
  const ready = (state: RendererValue) =>
    state.game?.ready &&
    !state.ui.mapLoading &&
    !state.ui.checkpointBusy &&
    state.game.frameCount > 2 &&
    state.game.travel?.status === 'ready' &&
    !state.game.player.moving &&
    !state.player.loading &&
    state.maps.find(row => row.id === state.game.map.id)?.ground.rendered === 4096 &&
    state.entities
      .filter(row => row.mapId === state.game.map.id && !row.off && !row.hidden)
      .every(row => row.rendered && !row.loading && row.width > 0 && row.height > 0)
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string, maximum = 90000) {
    console.log(`OPENARCANUM_ORIGINAL_REGION_STEP ${message}`)
    const end = Math.min(started + timeout, Date.now() + maximum)
    while (Date.now() < end) {
      const state = await read()
      check(!state.error, state.error)
      if (predicate(state)) return state
      await delay(40)
    }
    throw new Error(message)
  }
  function continuity(state: RendererValue, both = false) {
    check(
      state.session.connected && state.session.pid === originalPid && state.session.socketId === originalSocket,
      'Original region restarted or reconnected the authority',
    )
    check(
      state.references.length > 1 && state.references.every(row => row.same),
      'Original region replaced retained player or portable ECS objects',
    )
    check(
      state.player.rendered && state.player.visible && state.player.width > 0 && state.player.height > 0,
      'Original player artwork is missing or detached',
    )
    check(
      state.maps.filter(row => row.rootAttached).length === 1 &&
        state.maps.find(row => row.rootAttached)?.id === state.game.map.id,
      'Original region attached the wrong or multiple map roots',
    )
    check(
      state.entities.filter(row => row.mapId !== state.game.map.id).every(row => !row.rendered),
      'Inactive original entities remain attached to the active renderer',
    )
    const main = state.maps.find(row => row.id === MAIN),
      temple = state.maps.find(row => row.id === TEMPLE)
    check(
      main?.ground.tiles === 4096 && main.ground.facades === 782 && main.statics === 401 && main.mobiles === 34,
      'Main region lost original ground, Facades, static objects or MOBs',
    )
    check(
      main.region?.x === 1315 && main.region?.y === 1409 && main.region?.width === 1 && main.region?.height === 1,
      'Main original coordinates were rebased',
    )
    if (state.game.map.id === MAIN)
      check(main.ground.renderedFacades === 782, 'Main Facade artwork is absent from the active renderer')
    for (const map of state.maps) {
      check(
        map.ground.invalid === 0 && map.ground.unsettled === 0,
        `Original ground artwork is invalid or unsettled: ${map.id}`,
      )
      for (const item of map.nonSpatial)
        check(
          item.id && item.inventoryFlag && item.parent && !item.hasSprite && !item.rendered,
          'Nonspatial held inventory acquired field artwork or lost its owner',
        )
    }
    check(main.nonSpatial.length === 4, 'Original region omitted its four nonspatial inventory records')
    const sogg = state.entities.find(row => row.id === SOGG),
      armor = state.entities.find(row => row.id === ARMOR)
    check(
      sogg?.prototype === 17256 &&
        JSON.stringify(sogg.location) === '[84191,90239]' &&
        sogg.path === 'Critter/HalfOgre/Male/Villager/None/Unarmed/Stand',
      'Sogg source identity, coordinates or canonical artwork changed',
    )
    check(
      armor?.prototype === 8146 &&
        JSON.stringify(armor.location) === '[84190,90238]' &&
        armor.parent === SOGG &&
        armor.invLocation === 1006 &&
        armor.inventoryFlag &&
        !armor.hasSprite &&
        sogg.inventory?.length === 1 &&
        sogg.inventory[0].id === ARMOR &&
        sogg.inventory[0].slot === 0,
      'Sogg armor lost exact reciprocal ownership, stored coordinates or worn location',
    )
    if (both) {
      check(
        temple?.ground.tiles === 4096 &&
          temple.ground.facades === 0 &&
          temple.statics === 200 &&
          temple.mobiles === 22 &&
          temple.nonSpatial.length === 0,
        'Temple region lost original ground, static objects or MOBs',
      )
      check(
        temple.region?.x === 1 && temple.region?.y === 1 && temple.region?.width === 1 && temple.region?.height === 1,
        'Temple original coordinates were rebased',
      )
      check(
        state.maps.reduce((sum, row) => sum + row.ground.tiles, 0) === 8192 &&
          state.entities.length === 657 &&
          state.game.entities === 658,
        'Two-map region omitted original records or the player',
      )
      const currentOwnership = JSON.stringify(
        state.entities
          .filter(row => row.inventoryFlag || row.inventory)
          .map(row => [row.id, row.parent, row.invLocation, row.location, row.inventory])
          .sort((a, b) => a[0].localeCompare(b[0])),
      )
      if (ownershipIdentity)
        check(
          currentOwnership === ownershipIdentity,
          'Travel or checkpoint changed original ownership or inventory locations',
        )
      else ownershipIdentity = currentOwnership
    }
  }
  function click(point: { x: number; y: number }) {
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function nativeButton(action: string) {
    const point =
      await evaluate(`(async()=>{const button=document.querySelector('[data-action="${action}"]');if(!button||button.disabled)return null;
      button.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
      const r=button.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
      return !button.disabled&&r.width&&r.height&&document.elementFromPoint(x,y)===button?{x,y}:null})()`)
    check(point, `Native ${action} control is unavailable`)
    report.inputs.push({ action, kind: 'native-button', ...point })
    click(point)
  }
  async function useTarget(id: string, scriptId: number) {
    if (testInput) {
      await evaluate(`(()=>{const client=globalThis.AGate._engine.client,entity=[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(id)});
        if(entity)client.scene.setCameraLocation(entity.base.location)})()`)
      await delay(100)
      const hit =
        await evaluate(`(()=>{const client=globalThis.AGate._engine.client,entity=[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(id)}),iso=entity?.visual?.classes?.current?.sprite?.iso;
        if(!iso)return null;const b=iso.getBounds(),r=document.querySelector('#render2d').getBoundingClientRect(),s=client.scene.pixi.screen;
        const boundary=new client.scene.pixi.renderer.events.rootBoundary.constructor(client.scene.pixi.stage);
        for(const fy of [.5,.35,.65,.2,.8])for(const fx of [.5,.35,.65,.2,.8]){const x=b.x+b.width*fx,y=b.y+b.height*fy,target=boundary.hitTest(x,y);
          let matches=false;for(let node=target;node;node=node.parent)if(node===iso){matches=true;break}
          if(matches&&x>=0&&y>=0&&x<s.width&&y<s.height)return{x:Math.round(r.left+x*r.width/s.width),y:Math.round(r.top+y*r.height/s.height)};
        }return null})()`)
      if (hit) {
        report.inputs.push({ action: 'use-original-entrance', id, scriptId, kind: 'native-sprite-click', ...hit })
        click(hit)
        return
      }
    }
    report.inputs.push({
      action: 'use-original-entrance',
      id,
      scriptId,
      kind: 'client-intention',
      reason: testInput ? 'Requested sprite has no unobscured hit-test point' : 'Programmatic diagnostic mode',
    })
    await evaluate(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(id)})`)
  }
  async function travel(mapId: string, destination: [number, number], scriptId: number, ids: readonly string[]) {
    const before = await read(),
      epoch = before.game.travel.mapEpoch
    const source = before.targets.find(
      row => ids.includes(row.id) && row.art?.mapId === before.game.map.id && row.art.rendered && row.art.width > 0,
    )
    check(source, `Recovered original Use${scriptId} object is absent from public script targets`)
    await useTarget(source.id, scriptId)
    const arrived = await waitFor(
      state =>
        ready(state) &&
        state.game.map.id === mapId &&
        state.game.travel.mapEpoch > epoch &&
        state.game.authority.actor.lastCommand?.status === 'completed',
      `Original Use${scriptId} did not arrive on ${mapId}`,
    )
    check(
      JSON.stringify(arrived.game.player.location) === JSON.stringify(destination),
      `Original Use${scriptId} changed its exact destination tile`,
    )
    continuity(arrived, true)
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
      `Original region checkpoint ${action} did not settle`,
    )
    continuity(state, true)
    return state
  }
  try {
    check(
      !moduleId && !!checkpointPath,
      'Original region needs private default content and an isolated checkpoint slot',
    )
    if (testInput) await nativeButton('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state => ready(state) && state.game.map.id === MAIN && state.targets.some(row => ENTRANCES.includes(row.id)),
      'Private original Shrouded Hills region did not start',
    )
    originalPid = report.initial.session.pid
    originalSocket = report.initial.session.socketId
    report.referenceCount =
      await evaluate(`(()=>{const client=globalThis.AGate._engine.client,rows=[...client.world.entityManager.entities.values()].filter(row=>row!==client.player&&row.sourcePath&&!/^static-[0-9a-f]{64}[.]json$/.test(row.sourcePath.split('/').at(-1)));
      globalThis.__openArcanumOriginalRegionReferences=new Map([['0',client.player],...rows.map(row=>[row.sourcePath,row])]);return rows.length+1})()`)
    continuity(await read())
    if (screenshotPath) {
      await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
      const destination = path.resolve(screenshotPath),
        initialScreenshotPath = path.join(
          path.dirname(destination),
          `${path.basename(destination, path.extname(destination))}-initial-main.png`,
        )
      fs.mkdirSync(path.dirname(initialScreenshotPath), { recursive: true })
      fs.writeFileSync(initialScreenshotPath, (await contents.capturePage()).toPNG())
      report.initialScreenshotPath = initialScreenshotPath
    }
    report.temple = await travel(TEMPLE, [83, 98], 1321, ENTRANCES)
    report.saved = await checkpoint('save')
    const saved = JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
    check(
      saved.version === 54 && saved.mapId === TEMPLE && saved.ai?.version === 2 && saved.ai.maps?.length === 2,
      'Original region checkpoint omitted active map or world schema',
    )
    const savedArmor = saved.ownership?.items?.find(row => row.id === ARMOR),
      savedSogg = saved.ownership?.owners?.find(row => row.id === SOGG)
    check(
      savedArmor?.parent === SOGG &&
        savedArmor.groundLocation === null &&
        savedArmor.groundMapId === null &&
        savedSogg?.inventoryIndex === 1 &&
        savedSogg.items?.length === 1 &&
        savedSogg.items[0].id === ARMOR &&
        savedSogg.items[0].slot === 0,
      'Original region checkpoint lost Sogg reciprocal armor ownership',
    )
    report.checkpoint = {
      version: saved.version,
      activeMapId: saved.mapId,
      worldMaps: saved.ai.maps.length,
      ownershipItems: saved.ownership.items.length,
    }
    report.main = await travel(MAIN, [84178, 90220], 1322, [RETURN])
    report.restored = await checkpoint('load')
    check(
      report.restored.game.map.id === TEMPLE && JSON.stringify(report.restored.game.player.location) === '[83,98]',
      'Original region checkpoint restored the wrong map or tile',
    )
    await evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
    report.settled = await read()
    check(ready(report.settled), 'Original region retained a loading overlay after restore')
    continuity(report.settled, true)
    report.entranceInputKinds = report.inputs.filter(row => row.action === 'use-original-entrance').map(row => row.kind)
    report.ok = true
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    report.state = lastRead || (await read().catch(() => null))
  } finally {
    await evaluate(`delete globalThis.__openArcanumOriginalRegionReferences`).catch(() => {})
  }
  return report
}
module.exports = { runOriginalRegionSmoke }
