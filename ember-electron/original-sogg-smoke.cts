// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options { timeout?: number; testInput?: boolean; moduleId?: string; checkpointPath?: string; screenshotPath?: string }
const MAIN = 'Arcanum1-024-fixed', TEMPLE = 'Shrouded Hills-Panarii Temple Lev 1'
const SOGG = `${MAIN}/Sector/1315/1409/Npc/AFD80937-0F1B-4C5D-A3F3-9D39E314F538.json`
const ARMOR = `${MAIN}/Sector/1315/1409/Armor/56C65B90-73B2-11D4-8F1D-00A0CC6511C6.json`
const staticPath = (map: string, x: number, y: number, ordinal: number) =>
  `${map}/Sector/${y}/${x}/Scenery/static-${createHash('sha256').update(JSON.stringify([map, x, y, ordinal])).digest('hex')}.json`
const ENTRANCES = [83, 85].map(ordinal => staticPath(MAIN, 1409, 1315, ordinal))
const RETURN = staticPath(TEMPLE, 1, 1, 102)

/** Optional private-source witness. All mutations use ordinary controls/client
 * intentions. Reads may inspect the replica/checkpoint, never edit its stats,
 * scripts, membership, NPC placement, saves or collision to make a test pass. */
async function runOriginalSoggSmoke(contents: WebContents, { timeout = 539000, testInput = false, moduleId, checkpointPath, screenshotPath }: Options = {}) {
  const started = Date.now(), report: Record<string, RendererValue> = { ok: false, scenario: 'original-sogg-social-world-travel', nativeInputRequested: testInput,
    inputs: [], limitations: 'Bounded original Sogg DLG/SCR and SCR1321/1322 temple travel, checked neutral Human PC and explicit engine hybrid follow policy. Distinct safe arrivals and retained runtime instances are modern engine policies. No complete dialogue/campaign, original AI timing/navigation or Wine runtime parity claim.' }
  const privacyErrors: string[] = [], observerSnapshots: RendererValue[] = [], walkingArtwork: RendererValue[] = []
  let observer: Socket | undefined, last: RendererValue, originalPid: number, originalSocket: string, expectedMap = MAIN
  const check = (condition: unknown, message: string): void => { if (!condition) throw new Error(message) }
  async function evaluate(source: string): Promise<RendererValue> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try { return await Promise.race([contents.executeJavaScript(source), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Original Sogg witness exceeded its time limit')), Math.max(1, started + timeout - Date.now()))
    })]) } finally { clearTimeout(timer) }
  }
  async function read() {
    last = await evaluate(`(()=>{const client=globalThis.AGate?._engine?.client,game=client?.ready?client.getDevelopmentState():null;
      const entities=client?.ready?[...client.world.entityManager.entities.values()]:[],entity=entities.find(row=>row.sourcePath===${JSON.stringify(SOGG)}),armor=entities.find(row=>row.sourcePath===${JSON.stringify(ARMOR)});
      const sprite=entity?.visual?.classes?.current?.sprite,iso=sprite?.iso;
      const attached=node=>{for(;node;node=node.parent)if(node===client?.scene?.pixi?.stage)return true;return false};
      const commandReady=(()=>{try{client.assertAuthorityCommandReady({allowPaused:true,allowCombatAction:true,allowUnable:true});return true}catch{return false}})();
      return{error:document.querySelector('[role="alert"]')?.textContent||game?.error||null,game,
        session:{pid:game?.authority?.serverPid,socketId:client?.authority?.socket?.id,connected:!!client?.authority?.socket?.connected},
        npc:entity?{id:entity.id,sourcePath:entity.sourcePath,prototype:entity.base.prototype,mapId:entity.map.id,
          location:[entity.base.location.x,entity.base.location.y],npcFlags:[...entity.npc.flags],critterFlags:[...entity.critter.flags],
          inventory:entity.critter.inventory.map(row=>({...row})),rendered:!!iso&&attached(iso),visible:!!iso?.visible,
          loading:!!sprite?.loading,path:sprite?.path,width:iso?.texture?.frame?.width||0,height:iso?.texture?.frame?.height||0,
          tileRegistered:entity.map.getTile(entity.base.location.x,entity.base.location.y)?.Npc?.[entity.id]===entity,
          sectorRegistered:entity.map.getSectorFromLocation(entity.base.location)?.entities.get(entity.id)===entity,
          sourceInstances:entities.filter(row=>row.sourcePath===${JSON.stringify(SOGG)}).length,
          same:!globalThis.__openArcanumSoggReference||globalThis.__openArcanumSoggReference===entity}:null,
        armor:armor?{id:armor.sourcePath,prototype:armor.base.prototype,mapId:armor.map.id,location:[armor.base.location.x,armor.base.location.y],
          parent:armor.item.parent,invLocation:armor.item.invLocation,inventoryFlag:armor.base.flags.has('Inventory'),hasSprite:!!armor.visual?.classes?.current?.sprite,
          same:!globalThis.__openArcanumSoggArmorReference||globalThis.__openArcanumSoggArmorReference===armor}:null,
        managedNpcs:client?.authorityState?.managedNpcs,activeNpcIds:client?.authorityState?.npcs?.map(row=>row.id),
        activeSpeakerIds:client?.authorityState?.conversationTargets?.map(row=>row.id),
        targets:client?.authorityState?.scriptTargets?.map(row=>({...row,mapId:entities.find(entity=>entity.sourcePath===row.id)?.map.id})),
        checkpoint:client?.checkpointState||null,ui:{mapLoading:!!document.querySelector('[data-map-loading]'),
          checkpointBusy:document.querySelector('[data-checkpoint-panel]')?.getAttribute('aria-busy')==='true',commandReady,
          options:[...document.querySelectorAll('[data-option-id]')].map(row=>row.dataset.optionId)}}})()`)
    if (last?.npc?.path?.endsWith('/Walk') && last.npc.rendered && last.npc.visible && !last.npc.loading && last.npc.width > 0 && last.npc.height > 0 && walkingArtwork.length < 8) {
      walkingArtwork.push({ path: last.npc.path, location: [...last.npc.location], width: last.npc.width, height: last.npc.height, frame: last.game?.frameCount })
    }
    return last
  }
  const idle = (state: RendererValue) => state.game?.ready && state.session.connected && state.game.map.id === expectedMap &&
    !state.ui.mapLoading && !state.ui.checkpointBusy && state.ui.commandReady && !state.game.player.moving && !!state.npc && !state.npc.loading &&
    (state.npc.mapId === state.game.map.id ? state.npc.rendered && state.npc.visible && state.npc.width > 0 && state.npc.height > 0 : !state.npc.rendered)
  const attribute = (state: RendererValue, id: string) => state.game?.character?.attributes?.find((row: RendererValue) => row.id === id)?.value
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string, limit = 30000) {
    console.log(`OPENARCANUM_ORIGINAL_SOGG_STEP ${message}`)
    const end = Math.min(started + timeout, Date.now() + limit)
    while (Date.now() < end) { const state = await read(); check(!state.error, state.error); check(!privacyErrors.length, privacyErrors[0]); if (predicate(state)) return state; await delay(30) }
    throw new Error(message)
  }
  function click(point: { x: number; y: number }) {
    contents.sendInputEvent({ type: 'mouseMove', ...point }); contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point }); contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function input(action: string, expression: string, value: string | null = null, attributeName = 'optionId') {
    if (!testInput) { report.inputs.push({ action, value, kind: 'client-intention' }); await evaluate(expression); return }
    const end = Math.min(started + timeout, Date.now() + 5000)
    let point: RendererValue
    do {
      point = await evaluate(`(async()=>{const button=[...document.querySelectorAll('[data-action="${action}"]')].find(row=>${JSON.stringify(value)}===null||row.dataset[${JSON.stringify(attributeName)}]===${JSON.stringify(value)});
        if(!button||button.disabled)return null;button.scrollIntoView({block:'nearest',inline:'nearest'});
        await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
        const r=button.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
        return button.isConnected&&!button.disabled&&r.width&&r.height&&document.elementFromPoint(x,y)===button?{x,y}:null})()`)
      if (point) break
      await delay(20)
    } while (Date.now() < end)
    check(point, `Native ${action}/${value || ''} control is unavailable`)
    report.inputs.push({ action, value, kind: 'native-button', ...point }); click(point)
  }
  async function talk(line: number) {
    await evaluate(`(()=>{const select=document.getElementById('conversation-target');if(!select||![...select.options].some(row=>row.value===${JSON.stringify(SOGG)}))throw new Error('Original Sogg public target is absent');
      select.value=${JSON.stringify(SOGG)};select.dispatchEvent(new Event('change',{bubbles:true}))})()`)
    report.inputs.push({ action: 'select-speaker', id: SOGG, kind: 'dom-selector' })
    await input('begin-conversation', `globalThis.AGate._engine.client.beginConversation(${JSON.stringify(SOGG)})`)
    return page(line, 'Original Sogg Talk did not select its source page')
  }
  async function page(line: number, message: string) {
    return waitFor(state => idle(state) && state.game.conversation?.status === 'ready' && state.game.conversation.targetId === SOGG &&
      state.game.conversation.nodeId === String(line), `${message} (${line})`, 90000)
  }
  async function reply(id: number, line: number | null) {
    const before = await read(); check(before.game.conversation?.status === 'ready' && before.game.conversation.options.some((row: RendererValue) => row.id === String(id)), `Source Sogg response${id} was not offered`)
    await input('reply-conversation', `globalThis.AGate._engine.client.replyConversation(${JSON.stringify(String(id))})`, String(id))
    return line === null ? waitFor(state => idle(state) && state.game.conversation?.status === 'closed', `Source Sogg reply${id} did not close`) : page(line, `Source Sogg reply${id} did not continue`)
  }
  async function close() {
    await input('close-conversation', 'globalThis.AGate._engine.client.closeConversation()')
    return waitFor(state => idle(state) && state.game.conversation?.status === 'closed', 'Authoritative original Close did not acknowledge')
  }
  async function pause(paused: boolean) {
    if ((await read()).game.authority.pause?.paused !== paused) await input('toggle-pause', `globalThis.AGate._engine.client.setPaused(${paused})`)
    return waitFor(state => idle(state) && state.game.authority.pause?.paused === paused, 'Original Sogg pause did not settle')
  }
  async function refreshCharacter() {
    await input('refresh-character', 'globalThis.AGate._engine.client.refreshCharacter()')
    return waitFor(state => idle(state) && state.game?.character?.status === 'ready', 'Private character view did not refresh')
  }
  async function refreshCompanions() {
    // The empty companion pane has no Refresh button. This is a read-only
    // owner projection; all membership changes above still use dialogue UI.
    const available = await evaluate(`!!document.querySelector('[data-action="refresh-companions"]')`)
    if (available) await input('refresh-companions', 'globalThis.AGate._engine.client.refreshCompanions()')
    else { report.inputs.push({ action: 'refresh-companions', kind: 'private-read' }); await evaluate('globalThis.AGate._engine.client.refreshCompanions()') }
    return waitFor(state => idle(state) && state.game?.companions?.status === 'ready', 'Private dynamic companion view did not refresh')
  }
  async function checkpoint(action: 'save' | 'load') {
    const before = await read()
    await input(action === 'save' ? 'save-checkpoint' : 'load-checkpoint', `globalThis.AGate._engine.client.${action === 'save' ? 'saveCheckpoint()' : 'loadCheckpoint()'}`)
    return waitFor(state => idle(state) && state.checkpoint?.status === 'completed' && state.game.authority.actor.lastCommand?.id > (before.game.authority.actor.lastCommand?.id || 0) &&
      state.game.authority.actor.lastCommand.type === action, `Original Sogg ${action} did not settle`, 90000)
  }
  function saved() { check(checkpointPath, 'Original Sogg witness needs its isolated save slot'); return JSON.parse(fs.readFileSync(checkpointPath!, 'utf8')) }
  function member(document: RendererValue) { return document.originalSocial?.party.members.find((row: RendererValue) => row.id === SOGG) }
  function assertWaiting(document: RendererValue) {
    check(document.version === 17 && member(document)?.state === 'waiting' && member(document).leaderId === '0' &&
      document.originalSocial.party.leaders.find((row: RendererValue) => row.id === '0')?.followers.length === 0, 'Checkpoint lost retained waiting membership')
    check(document.originalSocial.reaction.npcs.find((row: RendererValue) => row.id === SOGG)?.slots[0]?.pcId === null, 'Checkpoint serialized an open private conversation')
    check((document.originalSocial.flags.find((row: RendererValue) => row.id === SOGG)?.npcFlags & 8) !== 0, 'Checkpoint lost the authoritative source Wait flag')
    check(document.character.attributes.charisma === 9 && document.character.unspentPoints === 4 && document.character.history.some((row: RendererValue) => row.kind === 'attribute' && row.statId === 'charisma'), 'Checkpoint lost normal CH purchase/CP cost')
  }
  function continuity(state: RendererValue) {
    check(state.session.pid === originalPid && state.session.socketId === originalSocket && state.npc.same && state.armor?.same, 'Original Sogg client session or retained source instances changed')
    check(state.npc.sourcePath === SOGG && state.npc.prototype === 17256 && state.npc.sourceInstances === 1 && state.npc.tileRegistered && state.npc.sectorRegistered,
      'Original Sogg identity or tile/sector registration changed')
    check(state.npc.inventory.length === 1 && state.npc.inventory[0].id === ARMOR && state.npc.inventory[0].slot === 0 &&
      state.armor.id === ARMOR && state.armor.prototype === 8146 && state.armor.parent === SOGG && state.armor.invLocation === 1006 &&
      state.armor.inventoryFlag && !state.armor.hasSprite && state.armor.mapId === MAIN && JSON.stringify(state.armor.location) === '[84190,90238]',
      'Original Sogg held armor lost its retained instance, reciprocal ownership or stored nonspatial geometry')
    const placement = state.managedNpcs?.objects?.find((row: RendererValue) => row.id === SOGG)
    check(state.managedNpcs?.version === 1 && placement?.mapId === state.npc.mapId && JSON.stringify(placement.location) === JSON.stringify(state.npc.location),
      'Public managed NPC placement disagrees with the original source replica')
    if (state.npc.mapId !== state.game.map.id) {
      check(!state.npc.rendered && !state.activeNpcIds.includes(SOGG) && !state.activeSpeakerIds.includes(SOGG),
        'Inactive original Sogg acquired a sprite, target or AI pose on the active map')
    }
  }
  async function rememberInstances() {
    await evaluate(`(()=>{const rows=[...globalThis.AGate._engine.client.world.entityManager.entities.values()];
      globalThis.__openArcanumSoggReference=rows.find(row=>row.sourcePath===${JSON.stringify(SOGG)});
      globalThis.__openArcanumSoggArmorReference=rows.find(row=>row.sourcePath===${JSON.stringify(ARMOR)});
      return !!globalThis.__openArcanumSoggReference&&!!globalThis.__openArcanumSoggArmorReference})()`)
  }
  function assertSavedPlacement(document: RendererValue, mapId: string, point: readonly number[]) {
    const partitions = document.ai?.maps?.filter((row: RendererValue) => row.state.brains.some((brain: RendererValue) => brain.id === SOGG))
    check(document.version === 17 && document.ai?.version === 2 && partitions?.length === 1 && partitions[0].mapId === mapId &&
      JSON.stringify(partitions[0].state.brains.find((brain: RendererValue) => brain.id === SOGG).location) === JSON.stringify(point),
      'Checkpoint lost the original dynamic NPC unique map partition or exact pose')
    const armor = document.ownership?.items?.find((row: RendererValue) => row.id === ARMOR), owner = document.ownership?.owners?.find((row: RendererValue) => row.id === SOGG)
    check(armor?.parent === SOGG && armor.groundLocation === null && armor.groundMapId === null && owner?.inventoryIndex === 1 &&
      owner.items?.length === 1 && owner.items[0].id === ARMOR && owner.items[0].slot === 0, 'Checkpoint lost reciprocal original armor ownership')
  }
  async function useTravelTarget(id: string, scriptId: number) {
    if (testInput) {
      await evaluate(`(()=>{const client=globalThis.AGate._engine.client,entity=[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(id)});
        if(entity)client.scene.setCameraLocation(entity.base.location)})()`)
      await delay(100)
      const hit = await evaluate(`(()=>{const client=globalThis.AGate._engine.client,entity=[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(id)}),iso=entity?.visual?.classes?.current?.sprite?.iso;
        if(!iso)return null;const b=iso.getBounds(),canvas=document.querySelector('#render2d'),r=canvas.getBoundingClientRect(),s=client.scene.pixi.screen;
        const boundary=new client.scene.pixi.renderer.events.rootBoundary.constructor(client.scene.pixi.stage);
        for(const fy of [.5,.35,.65,.2,.8])for(const fx of [.5,.35,.65,.2,.8]){const x=b.x+b.width*fx,y=b.y+b.height*fy,target=boundary.hitTest(x,y);
          let matches=false;for(let node=target;node;node=node.parent)if(node===iso){matches=true;break}
          const screenX=Math.round(r.left+x*r.width/s.width),screenY=Math.round(r.top+y*r.height/s.height);
          if(matches&&x>=0&&y>=0&&x<s.width&&y<s.height&&document.elementFromPoint(screenX,screenY)===canvas)return{x:screenX,y:screenY};
        }return null})()`)
      if (hit) { report.inputs.push({ action: 'use-original-entrance', id, scriptId, kind: 'native-sprite-click', ...hit }); click(hit); return }
    }
    report.inputs.push({ action: 'use-original-entrance', id, scriptId, kind: 'client-intention', reason: testInput ? 'Requested sprite has no unobscured hit-test point' : 'Programmatic diagnostic mode' })
    await evaluate(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(id)})`)
  }
  async function travel(mapId: string, destination: readonly [number, number], scriptId: number, ids: readonly string[], following: boolean) {
    const before = await read(), epoch = before.game.travel.mapEpoch
    const source = before.targets.find((row: RendererValue) => ids.includes(row.id) && row.mapId === before.game.map.id)
    check(source, `Recovered original Use${scriptId} object is absent from public script targets`)
    expectedMap = mapId
    await useTravelTarget(source.id, scriptId)
    const arrived = await waitFor(state => idle(state) && state.game.travel.mapEpoch > epoch && state.game.authority.actor.lastCommand?.status === 'completed',
      `Original Use${scriptId} did not arrive on ${mapId}`, 90000)
    check(JSON.stringify(arrived.game.player.location) === JSON.stringify(destination), `Original Use${scriptId} changed its exact player arrival tile`)
    continuity(arrived)
    if (following) {
      check(arrived.npc.mapId === mapId && JSON.stringify(arrived.npc.location) !== JSON.stringify(destination) &&
        Math.abs(arrived.npc.location[0] - destination[0]) + Math.abs(arrived.npc.location[1] - destination[1]) <= 2,
        'Following Sogg did not reach a distinct nearby arrival on the destination map')
    } else check(arrived.npc.mapId === before.npc.mapId && JSON.stringify(arrived.npc.location) === JSON.stringify(before.npc.location),
      'Waiting or dismissed Sogg moved with a travelling player')
    return { source, following, state: arrived }
  }
  async function moveForFollow(preferred: readonly [number, number] = [84194, 90237]) {
    const before = await read()
    const goal = await evaluate(`(()=>{const client=globalThis.AGate._engine.client,p=client.player.base.location,npc=[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(SOGG)}),n=npc.base.location;
      const candidates=[${JSON.stringify(preferred)}];for(let d=2;d<=5;d++)for(let dx=-d;dx<=d;dx++)for(const dy of [...new Set([d-Math.abs(dx),Math.abs(dx)-d])])candidates.push([p.x+dx,p.y+dy]);
      for(const [x,y] of candidates){
        const tile=client.map.getTile(x,y);if(!tile?.type||!tile.sprite||client.map.isTileBlocked(x,y)||Math.abs(x-n.x)+Math.abs(y-n.y)<4)continue;
        const route=client.map.pathFind.findPath(p,new p.constructor([x,y]));if(route.length<2||route.length>16)continue;
        const b=tile.sprite.iso.getBounds(),canvas=document.querySelector('#render2d'),r=canvas.getBoundingClientRect(),s=client.scene.pixi.screen,boundary=new client.scene.pixi.renderer.events.rootBoundary.constructor(client.scene.pixi.stage);
        for(const fy of [.5,.35,.65])for(const fx of [.5,.35,.65]){const px=b.x+b.width*fx,py=b.y+b.height*fy;
          const screenX=Math.round(r.left+px*r.width/s.width),screenY=Math.round(r.top+py*r.height/s.height);
          if(px>=0&&py>=0&&px<s.width&&py<s.height&&boundary.hitTest(px,py)===tile.sprite.iso&&document.elementFromPoint(screenX,screenY)===canvas)return{tile:[x,y],x:screenX,y:screenY};
        }
      }return null})()`)
    check(goal, 'No ordinary reachable unobscured floor goal can witness Sogg follow in the bounded source region')
    if (testInput) { report.inputs.push({ action: 'move-for-follow', kind: 'native-floor', ...goal }); click(goal) }
    else { report.inputs.push({ action: 'move-for-follow', kind: 'client-intention', tile: goal.tile }); await evaluate(`globalThis.AGate._engine.client.movePlayerTo(${JSON.stringify(goal.tile)})`) }
    const moved = await waitFor(state => idle(state) && JSON.stringify(state.game.player.location) === JSON.stringify(goal.tile), 'Normal leader floor movement did not complete', 90000)
    const followed = await waitFor(state => idle(state) && JSON.stringify(state.npc.location) !== JSON.stringify(before.npc.location) &&
      Math.abs(state.npc.location[0] - state.game.player.location[0]) + Math.abs(state.npc.location[1] - state.game.player.location[1]) <= 1,
      'Same original Sogg did not follow through source collision to its declared spacing', 30000)
    return { goal: goal.tile, before: before.npc.location, moved, followed }
  }
  function receive(snapshot: RendererValue) {
    const forbidden = new Set(['conversationId', 'journal', 'originalSocial', 'party', 'reaction', 'offeredOptions', 'leaderId', 'unspentPoints', 'attributes'])
    const inspect = (value: RendererValue) => { if (!value || typeof value !== 'object') return; for (const [key, child] of Object.entries(value)) {
      if (forbidden.has(key)) privacyErrors.push(`Observer received private field ${key}`); inspect(child)
    } }
    inspect(snapshot)
    const placements = snapshot.managedNpcs?.objects?.filter((row: RendererValue) => row.id === SOGG)
    if (snapshot.version !== 4 || snapshot.managedNpcs?.version !== 1 || placements?.length !== 1 ||
        Object.keys(placements[0]).sort().join(',') !== 'id,location,mapId' ||
        snapshot.npcs.some((row: RendererValue) => row.id === SOGG) !== (placements[0].mapId === snapshot.mapId)) {
      privacyErrors.push('Observer received an incomplete original NPC world placement or an inactive-map pose')
    }
    observerSnapshots.push(snapshot); if (observerSnapshots.length > 1000) observerSnapshots.shift()
  }
  async function observe() {
    const session = await evaluate('globalThis.AGate._engine.client.options.authoritySession')
    observer = io(session.url, { auth: { version: 4, token: session.observerToken }, transports: ['websocket'], reconnection: false, autoConnect: false, forceNew: true, timeout: 5000 })
    observer.on('authority:snapshot', receive); observer.on('authority:presentation', () => privacyErrors.push('Observer received private presentation'))
    await new Promise<void>((resolve, reject) => { observer!.once('connect', resolve); observer!.once('connect_error', reject); observer!.connect() })
    const joined = await observer.timeout(5000).emitWithAck('authority:join', { version: 4 })
    check(joined?.ok && joined.role === 'observer', 'Original Sogg observer did not join'); receive(joined.snapshot)
  }
  async function reload() {
    let listener: (() => void) | undefined, timer: ReturnType<typeof setTimeout> | undefined
    const loaded = new Promise<void>((resolve, reject) => { listener = () => resolve(); contents.once('did-finish-load', listener)
      timer = setTimeout(() => reject(new Error('Fresh original Sogg document did not load')), Math.min(30000, Math.max(1, started + timeout - Date.now()))) })
    try { contents.reload(); await loaded } finally { if (listener) contents.off('did-finish-load', listener); clearTimeout(timer) }
  }
  async function freshHostLoad(label: string) {
    observer?.removeAllListeners(); observer?.disconnect(); observer = undefined
    await reload(); expectedMap = MAIN
    await input('start-game', `document.querySelector('[data-action="start-game"]').click()`)
    const initial = await waitFor(state => idle(state) && state.session.pid !== originalPid && state.session.socketId !== originalSocket,
      `Reload did not create a fresh ${label} source host`, 90000)
    check(initial.npc.mapId === MAIN && initial.npc.rendered, 'Fresh startup silently loaded or misplaced the original authored Sogg')
    originalPid = initial.session.pid; originalSocket = initial.session.socketId
    await rememberInstances(); await observe()
    const loaded = await checkpoint('load'); await pause(true); await refreshCharacter(); await refreshCompanions()
    const restored = await read(); continuity(restored)
    return { initial, loaded, restored }
  }
  try {
    check(!moduleId && checkpointPath, 'Original Sogg smoke requires a declared private source default and isolated checkpoint')
    await input('start-game', `document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(state => idle(state) && state.game.authority.conversationTargets.some((row: RendererValue) => row.id === SOGG), 'Private source Sogg region did not start', 90000)
    originalPid = report.initial.session.pid; originalSocket = report.initial.session.socketId
    await rememberInstances()
    await observe(); await refreshCharacter(); check(attribute(await read(), 'charisma') === 8, 'Initial checked source CH must be8')
    report.firstTalk = await talk(1); await reply(2, 27); await reply(29, 41); await reply(43, 60)
    report.ch8Refusal = await reply(62, 76); await reply(78, null)
    await refreshCharacter(); await input('increase-attribute', `globalThis.AGate._engine.client.spendCharacterPoint('charisma')`, 'charisma', 'statId')
    report.purchased = await waitFor(state => attribute(state, 'charisma') === 9 && state.game.character.unspentPoints === 4, 'Normal CH9 purchase did not spend exactly one CP')
    await talk(1); await reply(3, 41); report.joined = await reply(44, 73); await reply(74, null)
    report.activeFollower = await refreshCompanions(); check(report.activeFollower.game.companions.companions.some((row: RendererValue) => row.id === SOGG && row.ownerId === '0' && row.order === 'follow'), 'Source JO did not grant private same-NPC follow capability')
    report.follow = await moveForFollow()
    report.crossSectorFollow = await moveForFollow([84194, 90242])
    check(Math.floor(report.crossSectorFollow.followed.game.player.location[1] / 64) === 1410 &&
      Math.floor(report.crossSectorFollow.followed.npc.location[1] / 64) === 1410, 'Both original actors must reach the adjacent sector before checkpoint restoration'); continuity(report.follow.followed)
    report.templeFollowerTravel = await travel(TEMPLE, [83, 98], 1321, ENTRANCES, true)
    report.templeFollower = await refreshCompanions()
    check(report.templeFollower.game.companions.companions.some((row: RendererValue) => row.id === SOGG && row.ownerId === '0' && row.order === 'follow'),
      'Original temple transfer lost source JO membership or private companion authority')
    await talk(79); await reply(82, 190); await reply(195, 211); report.waiting = await reply(212, null)
    report.waiting = await refreshCompanions(); check(!report.waiting.game.companions.companions.some((row: RendererValue) => row.id === SOGG), 'Source Wait left an active follower')
    const waitingLocation = report.waiting.npc.location; await delay(1200)
    check(JSON.stringify((await read()).npc.location) === JSON.stringify(waitingLocation), 'Waiting source NPC moved while idle')
    await talk(79); report.privateClose = await close()
    report.mainLeavingWaiter = await travel(MAIN, [84178, 90220], 1322, [RETURN], false)
    await pause(true)
    report.saved = await checkpoint('save'); const baseline = saved(); assertWaiting(baseline); assertSavedPlacement(baseline, TEMPLE, waitingLocation)
    check(baseline.mapId === MAIN, 'Waiting follower checkpoint did not save the player on the separate main map')
    report.savedCheckpoint = baseline; continuity(report.saved)
    report.sameHostLoaded = await checkpoint('load'); await refreshCharacter(); await refreshCompanions(); continuity(await read())
    check(attribute(await read(), 'charisma') === 9 && !(await read()).game.companions.companions.some((row: RendererValue) => row.id === SOGG), 'Same-host load lost purchased CH or waiting membership')
    const waitingFreshHost = await freshHostLoad('waiting-follower')
    report.freshInitial = waitingFreshHost.initial; report.freshLoaded = waitingFreshHost.loaded; report.freshRestored = waitingFreshHost.restored
    check(attribute(report.freshRestored, 'charisma') === 9 && report.freshRestored.game.character.unspentPoints === 4 &&
      report.freshRestored.game.map.id === MAIN && report.freshRestored.npc.mapId === TEMPLE && !report.freshRestored.npc.rendered &&
      JSON.stringify(report.freshRestored.npc.location) === JSON.stringify(waitingLocation) &&
      !report.freshRestored.game.companions.companions.some((row: RendererValue) => row.id === SOGG), 'Fresh-host load lost purchased character, retained waiting membership or exact source pose')
    await checkpoint('save'); report.freshCheckpoint = saved(); assertWaiting(report.freshCheckpoint); assertSavedPlacement(report.freshCheckpoint, TEMPLE, waitingLocation)
    check(JSON.stringify(report.freshCheckpoint.originalSocial) === JSON.stringify(baseline.originalSocial) &&
      JSON.stringify(report.freshCheckpoint.character) === JSON.stringify(baseline.character), 'Fresh-host serialization changed restored social or character state')
    await pause(false); report.templeWaitingReturn = await travel(TEMPLE, [83, 98], 1321, ENTRANCES, false)
    check(report.templeWaitingReturn.state.npc.mapId === TEMPLE && report.templeWaitingReturn.state.npc.rendered &&
      JSON.stringify(report.templeWaitingReturn.state.npc.location) === JSON.stringify(waitingLocation), 'Returning to temple did not show the exact waiting migrant')
    await talk(79); await reply(84, 208); await reply(209, null)
    report.unwaited = await refreshCompanions(); check(report.unwaited.game.companions.companions.some((row: RendererValue) => row.id === SOGG), 'Source UW did not resume same-NPC follow')
    await talk(79); await reply(82, 190); await reply(199, 214); await reply(215, null)
    report.dismissed = await refreshCompanions(); check(!report.dismissed.game.companions.companions.some((row: RendererValue) => row.id === SOGG), 'Source dismissal retained active follow permission')
    const dismissedLocation = report.dismissed.npc.location
    report.mainLeavingDismissed = await travel(MAIN, [84178, 90220], 1322, [RETURN], false)
    await pause(true); await checkpoint('save'); report.finalCheckpoint = saved()
    check(member(report.finalCheckpoint)?.state === 'unaffiliated' && member(report.finalCheckpoint).leaderId === null, 'Final dismissed party ledger retained a leader')
    assertSavedPlacement(report.finalCheckpoint, TEMPLE, dismissedLocation)
    report.dismissedFreshHost = await freshHostLoad('dismissed-follower')
    check(report.dismissedFreshHost.restored.game.map.id === MAIN && report.dismissedFreshHost.restored.npc.mapId === TEMPLE &&
      !report.dismissedFreshHost.restored.npc.rendered && JSON.stringify(report.dismissedFreshHost.restored.npc.location) === JSON.stringify(dismissedLocation) &&
      !report.dismissedFreshHost.restored.game.companions.companions.some((row: RendererValue) => row.id === SOGG),
      'Fresh-host dismissed migrant restored a main-map ghost, wrong pose or follow permission')
    await checkpoint('save'); report.dismissedFreshCheckpoint = saved(); assertSavedPlacement(report.dismissedFreshCheckpoint, TEMPLE, dismissedLocation)
    check(JSON.stringify(report.dismissedFreshCheckpoint.originalSocial) === JSON.stringify(report.finalCheckpoint.originalSocial),
      'Fresh-host serialization changed the dismissed party or reaction state')
    await pause(false); report.templeDismissedReturn = await travel(TEMPLE, [83, 98], 1321, ENTRANCES, false)
    check(report.templeDismissedReturn.state.npc.mapId === TEMPLE && report.templeDismissedReturn.state.npc.rendered,
      'Returning to temple did not render the restored dismissed migrant')
    await pause(true)
    report.final = await read(); continuity(report.final); check(!privacyErrors.length, privacyErrors[0]); report.observerSnapshots = observerSnapshots.length; report.privacyErrors = privacyErrors
    check(walkingArtwork.length > 0, 'Original Sogg movement did not render its resolved source Walk artwork'); report.walkingArtwork = walkingArtwork
    if (screenshotPath) { const file = path.resolve(screenshotPath); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, (await contents.capturePage()).toPNG()); report.screenshotPath = file }
    report.ok = true
  } catch (error) { report.error = error instanceof Error ? error.message : String(error); report.state = last || await read().catch(() => null); report.privacyErrors = privacyErrors }
  finally { observer?.removeAllListeners(); observer?.disconnect(); await evaluate('delete globalThis.__openArcanumSoggReference;delete globalThis.__openArcanumSoggArmorReference').catch(() => {}) }
  return report
}
module.exports = { runOriginalSoggSmoke }
