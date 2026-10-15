// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
import type { Socket } from 'socket.io-client'
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { io } = require('socket.io-client') as typeof import('socket.io-client')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options { timeout?: number; testInput?: boolean; moduleId?: string; checkpointPath?: string; screenshotPath?: string }
const MAIN = 'Arcanum1-024-fixed'
const SOGG = `${MAIN}/Sector/1315/1409/Npc/AFD80937-0F1B-4C5D-A3F3-9D39E314F538.json`

/** Optional private-source witness. All mutations use ordinary controls/client
 * intentions. Reads may inspect the replica/checkpoint, never edit its stats,
 * scripts, membership, NPC placement, saves or collision to make a test pass. */
async function runOriginalSoggSmoke(contents: WebContents, { timeout = 359000, testInput = false, moduleId, checkpointPath, screenshotPath }: Options = {}) {
  const started = Date.now(), report: Record<string, RendererValue> = { ok: false, scenario: 'original-sogg-social', nativeInputRequested: testInput,
    inputs: [], limitations: 'Bounded original Sogg DLG/SCR, checked neutral Human PC and explicit engine hybrid follow policy. No complete dialogue/campaign, original AI timing/navigation, follower travel or Wine parity claim.' }
  const privacyErrors: string[] = [], observerSnapshots: RendererValue[] = [], walkingArtwork: RendererValue[] = []
  let observer: Socket | undefined, last: RendererValue, originalPid: number, originalSocket: string
  const check = (condition: unknown, message: string): void => { if (!condition) throw new Error(message) }
  async function evaluate(source: string): Promise<RendererValue> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try { return await Promise.race([contents.executeJavaScript(source), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Original Sogg witness exceeded its time limit')), Math.max(1, started + timeout - Date.now()))
    })]) } finally { clearTimeout(timer) }
  }
  async function read() {
    last = await evaluate(`(()=>{const client=globalThis.AGate?._engine?.client,game=client?.ready?client.getDevelopmentState():null;
      const entity=client?.ready?[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(SOGG)}):null;
      const sprite=entity?.visual?.classes?.current?.sprite,iso=sprite?.iso;
      const attached=node=>{for(;node;node=node.parent)if(node===client?.scene?.pixi?.stage)return true;return false};
      const commandReady=(()=>{try{client.assertAuthorityCommandReady({allowPaused:true,allowCombatAction:true,allowUnable:true});return true}catch{return false}})();
      return{error:document.querySelector('[role="alert"]')?.textContent||game?.error||null,game,
        session:{pid:game?.authority?.serverPid,socketId:client?.authority?.socket?.id,connected:!!client?.authority?.socket?.connected},
        npc:entity?{id:entity.id,sourcePath:entity.sourcePath,prototype:entity.base.prototype,mapId:entity.map.id,
          location:[entity.base.location.x,entity.base.location.y],npcFlags:[...entity.npc.flags],critterFlags:[...entity.critter.flags],
          inventory:entity.critter.inventory.map(row=>({...row})),rendered:!!iso&&attached(iso),visible:!!iso?.visible,
          loading:!!sprite?.loading,path:sprite?.path,width:iso?.texture?.frame?.width||0,height:iso?.texture?.frame?.height||0,
          same:!globalThis.__openArcanumSoggReference||globalThis.__openArcanumSoggReference===entity}:null,
        checkpoint:client?.checkpointState||null,ui:{mapLoading:!!document.querySelector('[data-map-loading]'),
          checkpointBusy:document.querySelector('[data-checkpoint-panel]')?.getAttribute('aria-busy')==='true',commandReady,
          options:[...document.querySelectorAll('[data-option-id]')].map(row=>row.dataset.optionId)}}})()`)
    if (last?.npc?.path?.endsWith('/Walk') && last.npc.rendered && last.npc.visible && !last.npc.loading && last.npc.width > 0 && last.npc.height > 0 && walkingArtwork.length < 8) {
      walkingArtwork.push({ path: last.npc.path, location: [...last.npc.location], width: last.npc.width, height: last.npc.height, frame: last.game?.frameCount })
    }
    return last
  }
  const idle = (state: RendererValue) => state.game?.ready && state.session.connected && state.game.map.id === MAIN &&
    !state.ui.mapLoading && !state.ui.checkpointBusy && state.ui.commandReady && !state.game.player.moving && !state.npc.loading && state.npc.rendered && state.npc.visible && state.npc.width > 0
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
    check(document.version === 16 && member(document)?.state === 'waiting' && member(document).leaderId === '0' &&
      document.originalSocial.party.leaders.find((row: RendererValue) => row.id === '0')?.followers.length === 0, 'Checkpoint lost retained waiting membership')
    check(document.originalSocial.reaction.npcs.find((row: RendererValue) => row.id === SOGG)?.slots[0]?.pcId === null, 'Checkpoint serialized an open private conversation')
    check((document.originalSocial.flags.find((row: RendererValue) => row.id === SOGG)?.npcFlags & 8) !== 0, 'Checkpoint lost the authoritative source Wait flag')
    check(document.character.attributes.charisma === 9 && document.character.unspentPoints === 4 && document.character.history.some((row: RendererValue) => row.kind === 'attribute' && row.statId === 'charisma'), 'Checkpoint lost normal CH purchase/CP cost')
  }
  function continuity(state: RendererValue) {
    check(state.session.pid === originalPid && state.session.socketId === originalSocket && state.npc.same, 'Original Sogg client session or retained source instance changed')
    check(state.npc.sourcePath === SOGG && state.npc.prototype === 17256 && state.npc.inventory.length === 1, 'Original Sogg identity or held source armor changed')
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
    inspect(snapshot); observerSnapshots.push(snapshot); if (observerSnapshots.length > 1000) observerSnapshots.shift()
  }
  async function observe() {
    const session = await evaluate('globalThis.AGate._engine.client.options.authoritySession')
    observer = io(session.url, { auth: { version: 3, token: session.observerToken }, transports: ['websocket'], reconnection: false, autoConnect: false, forceNew: true, timeout: 5000 })
    observer.on('authority:snapshot', receive); observer.on('authority:presentation', () => privacyErrors.push('Observer received private presentation'))
    await new Promise<void>((resolve, reject) => { observer!.once('connect', resolve); observer!.once('connect_error', reject); observer!.connect() })
    const joined = await observer.timeout(5000).emitWithAck('authority:join', { version: 3 })
    check(joined?.ok && joined.role === 'observer', 'Original Sogg observer did not join'); receive(joined.snapshot)
  }
  async function reload() {
    let listener: (() => void) | undefined, timer: ReturnType<typeof setTimeout> | undefined
    const loaded = new Promise<void>((resolve, reject) => { listener = () => resolve(); contents.once('did-finish-load', listener)
      timer = setTimeout(() => reject(new Error('Fresh original Sogg document did not load')), Math.min(30000, Math.max(1, started + timeout - Date.now()))) })
    try { contents.reload(); await loaded } finally { if (listener) contents.off('did-finish-load', listener); clearTimeout(timer) }
  }
  try {
    check(!moduleId && checkpointPath, 'Original Sogg smoke requires a declared private source default and isolated checkpoint')
    await input('start-game', `document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(state => idle(state) && state.game.authority.conversationTargets.some((row: RendererValue) => row.id === SOGG), 'Private source Sogg region did not start', 90000)
    originalPid = report.initial.session.pid; originalSocket = report.initial.session.socketId
    await evaluate(`(()=>{globalThis.__openArcanumSoggReference=[...globalThis.AGate._engine.client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(SOGG)});return !!globalThis.__openArcanumSoggReference})()`)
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
    await talk(79); await reply(82, 190); await reply(195, 211); report.waiting = await reply(212, null)
    report.waiting = await refreshCompanions(); check(!report.waiting.game.companions.companions.some((row: RendererValue) => row.id === SOGG), 'Source Wait left an active follower')
    const waitingLocation = report.waiting.npc.location; await delay(1200)
    check(JSON.stringify((await read()).npc.location) === JSON.stringify(waitingLocation), 'Waiting source NPC moved while idle')
    await talk(79); report.privateClose = await close(); await pause(true)
    report.saved = await checkpoint('save'); const baseline = saved(); assertWaiting(baseline); report.savedCheckpoint = baseline; continuity(report.saved)
    report.sameHostLoaded = await checkpoint('load'); await refreshCharacter(); await refreshCompanions(); continuity(await read())
    check(attribute(await read(), 'charisma') === 9 && !(await read()).game.companions.companions.some((row: RendererValue) => row.id === SOGG), 'Same-host load lost purchased CH or waiting membership')
    observer?.removeAllListeners(); observer?.disconnect(); observer = undefined
    await reload(); await input('start-game', `document.querySelector('[data-action="start-game"]').click()`)
    report.freshInitial = await waitFor(state => idle(state) && state.session.pid !== originalPid && state.session.socketId !== originalSocket, 'Reload did not create a fresh original source host', 90000)
    originalPid = report.freshInitial.session.pid; originalSocket = report.freshInitial.session.socketId
    await evaluate(`(()=>{globalThis.__openArcanumSoggReference=[...globalThis.AGate._engine.client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(SOGG)});return !!globalThis.__openArcanumSoggReference})()`)
    await observe(); report.freshLoaded = await checkpoint('load'); await pause(true); await refreshCharacter(); await refreshCompanions()
    report.freshRestored = await read(); continuity(report.freshRestored)
    check(attribute(report.freshRestored, 'charisma') === 9 && report.freshRestored.game.character.unspentPoints === 4 &&
      JSON.stringify(report.freshRestored.npc.location) === JSON.stringify(waitingLocation) &&
      !report.freshRestored.game.companions.companions.some((row: RendererValue) => row.id === SOGG), 'Fresh-host load lost purchased character, retained waiting membership or exact source pose')
    await checkpoint('save'); report.freshCheckpoint = saved(); assertWaiting(report.freshCheckpoint)
    check(JSON.stringify(report.freshCheckpoint.originalSocial) === JSON.stringify(baseline.originalSocial) &&
      JSON.stringify(report.freshCheckpoint.character) === JSON.stringify(baseline.character), 'Fresh-host serialization changed restored social or character state')
    await pause(false); await talk(79); await reply(84, 208); await reply(209, null)
    report.unwaited = await refreshCompanions(); check(report.unwaited.game.companions.companions.some((row: RendererValue) => row.id === SOGG), 'Source UW did not resume same-NPC follow')
    await talk(79); await reply(82, 190); await reply(199, 214); await reply(215, null)
    report.dismissed = await refreshCompanions(); check(!report.dismissed.game.companions.companions.some((row: RendererValue) => row.id === SOGG), 'Source dismissal retained active follow permission')
    await pause(true); await checkpoint('save'); report.finalCheckpoint = saved()
    check(member(report.finalCheckpoint)?.state === 'unaffiliated' && member(report.finalCheckpoint).leaderId === null, 'Final dismissed party ledger retained a leader')
    report.final = await read(); continuity(report.final); check(!privacyErrors.length, privacyErrors[0]); report.observerSnapshots = observerSnapshots.length; report.privacyErrors = privacyErrors
    check(walkingArtwork.length > 0, 'Original Sogg movement did not render its resolved source Walk artwork'); report.walkingArtwork = walkingArtwork
    if (screenshotPath) { const file = path.resolve(screenshotPath); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, (await contents.capturePage()).toPNG()); report.screenshotPath = file }
    report.ok = true
  } catch (error) { report.error = error instanceof Error ? error.message : String(error); report.state = last || await read().catch(() => null); report.privacyErrors = privacyErrors }
  finally { observer?.removeAllListeners(); observer?.disconnect(); await evaluate('delete globalThis.__openArcanumSoggReference').catch(() => {}) }
  return report
}
module.exports = { runOriginalSoggSmoke }
