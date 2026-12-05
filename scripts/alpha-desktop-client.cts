// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import childProcess, {type ChildProcess} from 'node:child_process'
import {createHash} from 'node:crypto'
import {mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs'
import path from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {app, BrowserWindow, dialog, type WebContents} from 'electron'

const {ALPHA_BENCH_WORK: work, ALPHA_BENCH_PROFILE: profile, ALPHA_BENCH_MELEE: meleeMode,
  ALPHA_BENCH_TRAVEL_RESTART: restartPhase, ALPHA_BENCH_DAGGER: dagger, ALPHA_BENCH_SOGG: sogg,
  ALPHA_BENCH_MICROPROFILER: microprofiler} = process.env
const nativeRestart = meleeMode === '1' && !!restartPhase
assert.ok(work)
const root = process.cwd(), engine = path.join(root, '@openarcanum/agate/dist/authority.cjs')
let authority: ChildProcess | undefined
const originalFork = childProcess.fork
childProcess.fork = function(filename, ...args: unknown[]) {
  if (path.resolve(String(filename)) !== engine) return Reflect.apply(originalFork, this, [filename, ...args])
  assert.equal(authority, undefined, 'Expected a single local authority')
  authority = Reflect.apply(originalFork, this, [path.join(work, 'authority.cjs'), ...args]) as ChildProcess
  authority.stderr?.pipe(process.stderr, {end: false})
  return authority
}

app.setPath('userData', path.join(work, 'electron-profile'))
const town = 'Arcanum1-024-fixed', temple = 'Shrouded Hills-Panarii Temple Lev 1'
const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex')
const entrance = town + '/Sector/1315/1409/Scenery/static-' + hash(JSON.stringify([town, 1409, 1315, 83])) + '.json'
const exit = temple + '/Sector/1/1/Scenery/27848CE5-A764-4660-B979-1A6C6FEC4CC9.json'
const opponent = town + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const errors: string[] = []
let profileDirectory: string | undefined
const profileFiles: {name: string; html: string; trace: string; events: number; collectionP95Ms?: number; collectionSamples: number; exportLongTasks: number}[] = []
if (microprofiler === '1') {
  const showOpenDialog = dialog.showOpenDialog
  dialog.showOpenDialog = ((...args: Parameters<typeof showOpenDialog>) => {
    const options = args.at(-1) as {title?: string}
    if (options.title === 'Save MicroProfiler capture' && profileDirectory) return Promise.resolve({canceled: false, filePaths: [profileDirectory]})
    return Reflect.apply(showOpenDialog, dialog, args)
  }) as typeof showOpenDialog
}

async function waitForProfiler(contents: WebContents, expression: string) {
  for (const deadline = Date.now() + 25_000; Date.now() < deadline; await delay(100)) {
    if (await contents.executeJavaScript(expression)) return
  }
  throw Error('MicroProfiler did not reach the expected state')
}

async function openProfiler(contents: WebContents) {
  if (microprofiler !== '1') return
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'F6',ctrlKey:true}));`)
  await waitForProfiler(contents, `!!document.querySelector('[data-microprofiler]:not([hidden])[data-profile-state="live"]')`)
  await waitForProfiler(contents, `!document.querySelector('[data-profile-status]').textContent.includes('Incomplete: authority')`)
  // Leave native game clicks unobscured while collecting the route.
  await contents.executeJavaScript(`document.querySelector('[data-microprofiler]').style.pointerEvents='none'`)
}

async function saveProfiler(contents: WebContents, label: string, expectedEvent?: string) {
  if (microprofiler !== '1') return
  const name = (restartPhase ?? 'desktop') + '-' + label
  profileDirectory = path.join(work!, 'profile-' + name)
  mkdirSync(profileDirectory)
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP',ctrlKey:true}));`)
  await waitForProfiler(contents, `!!document.querySelector('[data-microprofiler][data-profile-state="frozen"]')`)
  await contents.executeJavaScript(`(() => {
    const select=document.querySelector('[data-profile-filter="view"]');
    select.value='timers'; select.dispatchEvent(new Event('change',{bubbles:true}));
    if (!document.querySelector('[data-profile-list] li')) throw Error('Timer view is empty');
    select.value='timeline'; select.dispatchEvent(new Event('change',{bubbles:true}));
    document.querySelector('[data-profile-action="zoom-in"]').click();
    document.querySelector('[data-profile-action="reset"]').click();
    window.__profileExportTasks=[];
    window.__profileExportObserver=new PerformanceObserver(list=>window.__profileExportTasks.push(...list.getEntries().map(row=>row.duration)));
    window.__profileExportObserver.observe({type:'longtask'});
    document.querySelector('[data-profile-action="export"]').click();
  })()`)
  await waitForProfiler(contents, `document.querySelector('[data-profile-status]').textContent.includes('Saved HTML and Trace JSON')`)
  const exportLongTasks = await contents.executeJavaScript(`window.__profileExportObserver.disconnect(); window.__profileExportTasks.filter(ms=>ms >= 50).length`) as number
  const [folder] = readdirSync(profileDirectory)
  assert.ok(folder)
  const html = path.join(profileDirectory, folder, 'capture.html'), trace = path.join(profileDirectory, folder, 'capture.trace.json')
  assert.match(readFileSync(html, 'utf8'), /OpenArcanum MicroProfiler/)
  const document = JSON.parse(readFileSync(trace, 'utf8')) as import('@openarcanum/agate/microprofiler').ChromeTraceDocument
  const context = document.otherData.contexts as {id: string}[]
  assert.deepEqual(context.map(row => row.id).sort(), ['authority', 'host', 'renderer'])
  assert.deepEqual(document.otherData.incompleteContexts, [])
  if (expectedEvent) assert.ok(document.traceEvents.some(event => event.name === expectedEvent), 'Missing MicroProfiler event ' + expectedEvent)
  const collection = document.traceEvents.flatMap(event => event.name === 'Refresh work' && typeof event.args?.value === 'number' ? [event.args.value] : []).sort((a,b) => a-b)
  profileFiles.push({name, html: path.relative(work!, html), trace: path.relative(work!, trace), events: document.traceEvents.length,
    collectionP95Ms: collection[Math.ceil(collection.length * .95) - 1], collectionSamples: collection.length, exportLongTasks})
  profileDirectory = undefined
  await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'Escape'}));`)
  await waitForProfiler(contents, `document.querySelector('[data-microprofiler]').hidden`)
}

async function verifyOfflineProfile() {
  const capture = profileFiles.at(-1)
  if (!capture) return
  const viewer = new BrowserWindow({show: false, webPreferences: {partition: 'microprofiler-offline-verification'}})
  let networkRequests = 0
  viewer.webContents.session.webRequest.onBeforeRequest({urls: ['http://*/*', 'https://*/*']}, (_details, callback) => {
    networkRequests++
    callback({cancel: true})
  })
  try {
    await viewer.loadFile(path.join(work!, capture.html))
    assert.ok(await viewer.webContents.executeJavaScript(
      `document.title.includes('OpenArcanum MicroProfiler') && !!document.querySelector('#timers tr')`))
    assert.equal(networkRequests, 0)
  } finally { viewer.destroy() }
}

interface State {
  click: {x: number; y: number} | null
  error: string | null
  ready: boolean
  frame: number
  map: string
  location: number[]
  epoch: number
  scriptEpoch: number
  revision: number
  mutationRevision: number
  sound: number[] | null
  targets: string[]
  paused: boolean
  overlays: {
    mapId: string; mapEpoch: number; epoch: number; spellActors: string[]; laneActors: string[]
    playback: {mapId: string; mapEpoch: number; epoch: number; disposed: boolean; error: string | null} | null
  } | null
  checkpoint: {action?: string; status?: string; message?: string} | null
  lastCommand?: {type: string; targetId?: string; status: string; message?: string}
  interaction?: {targetId?: string; status: string; message?: string}
  commandReady: boolean
  commandBlock?: string
  equipment: {weapon: string | null; drawn: boolean; owned: boolean; ground: boolean; inventoryStatus?: string; inventoryMessage?: string;
    groundStatus?: string; groundMessage?: string} | null
  dialogue?: {status: string; targetId?: string; nodeId?: string; speaker?: string; message?: string; options: string[]}
  party?: {
    charisma: number | null; points: number | null; characterStatus: string | null
    follower: {id: string; ownerId: string; order: string} | null; companionStatus: string | null
    placement: {mapId: string; location: number[]} | null
  }
  pickupReceipt?: unknown
}

async function state(contents: WebContents): Promise<State> {
  return contents.executeJavaScript(`(() => {
    const client = globalThis.AGate?._engine?.client, snapshot = client?.authorityState;
    const start = document.querySelector('[data-action="start-game"]:enabled')?.getBoundingClientRect();
    const canvas = document.querySelector('#render2d');
    const dagger = ${JSON.stringify(dagger)}, sogg = ${JSON.stringify(sogg)}, conversation = client?.conversationState;
    const follower = sogg && client?.companionState?.companions?.find(row => row.id === sogg);
    const placement = sogg && snapshot?.managedNpcs?.objects.find(row => row.id === sogg);
    const numberFrom = selector => {
      const value = document.querySelector(selector)?.textContent?.trim();
      return value ? Number(value) : null;
    };
    const frame = client?.scene?.frameCount ?? 0;
    let commandBlock;
    try {client?.assertAuthorityCommandReady()} catch (error) {commandBlock = error.message}
    return {click: start ? {x: Math.round(start.x + start.width / 2), y: Math.round(start.y + start.height / 2)} : null,
      error: document.querySelector('[role="alert"]')?.textContent || client?.runtimeError || null,
      ready: client?.ready === true && !client.mapLoading && !client.mapActivationPending && !!canvas && !canvas.hidden,
      frame, map: snapshot?.mapId, location: snapshot?.actors?.find(actor => actor.id === '0')?.location,
      epoch: snapshot?.mapEpoch, scriptEpoch: snapshot?.scriptEpoch, revision: snapshot?.revision, mutationRevision: snapshot?.mutationRevision,
      sound: snapshot?.soundScheme ? [snapshot.soundScheme.music, snapshot.soundScheme.ambient] : null,
      paused: snapshot?.pause?.paused === true,
      overlays: snapshot?.originalOverlays ? {mapId: snapshot.originalOverlays.mapId, mapEpoch: snapshot.originalOverlays.mapEpoch,
        epoch: snapshot.originalOverlays.epoch, spellActors: snapshot.spellEyeCandy.actors.map(row=>row.id),
        laneActors: snapshot.originalOverlays.lanes.map(row=>row.actorId), playback: client.spellEyeCandySnapshot()} : null,
      lastCommand: snapshot?.actors?.find(actor=>actor.id==='0')?.lastCommand,
      interaction: client?.interactionState,
      commandReady: !!client && commandBlock === undefined, commandBlock,
      equipment: dagger ? {
        weapon: document.querySelector('[data-equipment-slot="weapon"]')?.getAttribute('data-equipment-item-id') || null,
        drawn: document.querySelector('[data-equipment-panel] [data-action="toggle-combat-mode"]')?.getAttribute('aria-pressed') === 'true',
        owned: !!client?.inventoryState?.items?.some(row => row.id === dagger),
        ground: !!snapshot?.groundItems?.some(row => row.id === dagger) || !!snapshot?.nativePickupTargets?.some(row => row.id === dagger),
        inventoryStatus: client?.inventoryState?.status, inventoryMessage: client?.inventoryState?.message,
        groundStatus: client?.groundState?.status, groundMessage: client?.groundState?.message,
      } : null,
      dialogue: dagger && conversation ? {status: conversation.status, targetId: conversation.targetId, nodeId: conversation.nodeId,
        speaker: conversation.speaker, message: conversation.message, options: conversation.options?.map(row => row.id) ?? []} : undefined,
      party: sogg ? {
        charisma: numberFrom('[data-attribute-id="charisma"] [data-attribute-value]'),
        points: numberFrom('[data-character-points]'),
        characterStatus: client?.characterState?.status ?? null,
        follower: follower ? {id: follower.id, ownerId: follower.ownerId, order: follower.order} : null,
        companionStatus: client?.companionState?.status ?? null,
        placement: placement ? {mapId: placement.mapId, location: placement.location} : null,
      } : undefined,
      pickupReceipt: dagger && client?.groundState?.status === 'rejected' ? globalThis.__alphaDesktopCapture?.pickupReceipt : undefined,
      targets: snapshot?.scriptTargets?.map(target => target.id) ?? [], checkpoint: client?.checkpointState ?? null};
  })()`)
}

async function waitFor(contents: WebContents, predicate: (value: State) => boolean, timeout: number) {
  let value
  for (const deadline = Date.now() + timeout; Date.now() < deadline; await delay(200)) {
    value = await state(contents)
    if (value.error) throw new Error(value.error)
    if (predicate(value)) return value
  }
  throw new Error('Timed out waiting for desktop state ' + JSON.stringify(value))
}

async function request(type: 'start' | 'stop' | 'dialogue') {
  const child = authority
  assert.ok(child)
  const reply = type === 'start' ? 'alpha-bench-started' : type === 'dialogue' ? 'alpha-bench-dialogue-state' : 'alpha-bench-samples'
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const settle = (error: Error | null, message?: Record<string, unknown>) => {
      child.off('message', onMessage)
      child.off('exit', onExit)
      clearTimeout(timer)
      if (error) reject(error)
      else resolve(message!)
    }
    const onMessage = (message: unknown) => {
      if (!message || typeof message !== 'object' || !('type' in message)) return
      if (message.type === 'alpha-bench-error') settle(new Error(String('error' in message && message.error)))
      if (message.type === reply) settle(null, message as Record<string, unknown>)
    }
    const onExit = () => settle(new Error('The local authority exited during measurement'))
    const timer = setTimeout(() => settle(new Error('The local authority did not confirm measurement')), 10_000)
    child.on('message', onMessage)
    child.once('exit', onExit)
    child.send({type: 'alpha-bench-' + type, profile: profile === '1'}, error => {if (error) settle(error)})
  })
}

const startFrames = `(() => {
  const client = globalThis.AGate._engine.client;
  const capture = {active: true, frames: [], uses: [], attackAcknowledgements: [], attackPoses: [], firstFrame: client.scene.frameCount};
  let previous;
  const sample = time => {
    if (!capture.active) return;
    if (previous !== undefined && capture.frames.length < 10000) capture.frames.push(time - previous);
    previous = time;
    const pose = client.authorityState.actors.find(actor => actor.id === '0')?.sourcePose?.attack;
    if (pose && capture.attackPoses.length < 1000) {
      const previousPose = capture.attackPoses.at(-1);
      if (previousPose?.frame !== pose.frame || previousPose?.animation !== pose.animation) capture.attackPoses.push(pose);
    }
    requestAnimationFrame(sample);
  };
  const use = client.authority.use;
  client.authority.use = async function(...args) {
    const start = performance.now();
    const ack = await use.apply(this, args);
    capture.uses.push({targetId: args[1], ackMs: performance.now() - start, path: ack.path});
    return ack;
  };
  const attack = client.authority.attack;
  client.authority.attack = async function(...args) {
    const start = performance.now();
    const ack = await attack.apply(this, args);
    capture.attackAcknowledgements.push(performance.now() - start);
    return ack;
  };
  if (${!!dagger}) {
    const pickup = client.authority.pickup;
    client.authority.pickup = async function(...args) {
      const ack = await pickup.apply(this, args);
      capture.pickupReceipt = ack.result?.inventory?.items?.find(row => row.id === args[1]);
      return ack;
    };
  }
  globalThis.__alphaDesktopCapture = capture;
  requestAnimationFrame(sample);
})()`

type CombatReading = {
  phase: string; backend: string; status: string; target: {id: string; attackable: boolean; reason?: string; vitals: {health: number; fatigue: number}};
  canReady: boolean; canAttack: boolean; poses: number; acknowledgements: number; command?: string; connected: boolean;
  clock?: number; revision?: number;
}

async function readCombat(contents: WebContents): Promise<CombatReading> {
  return contents.executeJavaScript(`(() => {
    const client = globalThis.AGate._engine.client, combat = client.combatState, capture = globalThis.__alphaDesktopCapture;
    return {phase: combat?.phase, backend: combat?.backend, status: combat?.status,
      target: combat?.targets?.find(row => row.id === ${JSON.stringify(opponent)}),
      canReady: !!document.querySelector('[data-action="toggle-combat-mode"]:enabled'),
      canAttack: !!document.querySelector('[data-action="attack-target"]:enabled'),
      poses: capture?.attackPoses?.length ?? 0, acknowledgements: capture?.attackAcknowledgements?.length ?? 0,
      command: client.authorityState.actors.find(actor => actor.id === '0')?.lastCommand?.type,
      clock: client.authorityState.resources?.clockMs, revision: client.authorityState.revision,
      connected: client.authority.socket?.connected === true};
  })()`)
}

async function waitForCombat(contents: WebContents, predicate: (reading: CombatReading) => boolean, timeout = 90_000) {
  let last: CombatReading | undefined
  for (const deadline = Date.now() + timeout; Date.now() < deadline; await delay(100)) {
    last = await readCombat(contents)
    if (!last.connected) throw Error('The desktop authority disconnected during combat')
    if (predicate(last)) return last
  }
  throw new Error('Timed out waiting for desktop combat ' + JSON.stringify(last))
}

async function click(contents: WebContents, point: {x: number; y: number}) {
  contents.sendInputEvent({type: 'mouseMove', ...point})
  contents.sendInputEvent({type: 'mouseDown', button: 'left', clickCount: 1, ...point})
  contents.sendInputEvent({type: 'mouseUp', button: 'left', clickCount: 1, ...point})
}

async function clickButton(contents: WebContents, action: string, attribute?: {name: 'item-id' | 'option-id' | 'stat-id'; value: string}) {
  const selector = `[data-action="${action}"]${attribute ? `[data-${attribute.name}=${JSON.stringify(attribute.value)}]` : ''}`
  let reason = 'unavailable'
  for (const deadline = Date.now() + 30_000; Date.now() < deadline; await delay(100)) {
    const button = await contents.executeJavaScript(`(() => {
      const error = document.querySelector('[role="alert"]')?.textContent;
      if (error) return {error};
      const button = document.querySelector(${JSON.stringify(selector)});
      if (!button) return {reason: 'absent'};
      if (button.disabled) return {reason: 'disabled'};
      button.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
      const rect = button.getBoundingClientRect(), x = Math.round(rect.left + rect.width / 2), y = Math.round(rect.top + rect.height / 2);
      return button.contains(document.elementFromPoint(x, y)) ? {point: {x, y}} : {reason: 'obscured'};
    })()`) as {point: {x: number; y: number}} | {reason: string} | {error: string}
    if ('error' in button) throw new Error(button.error)
    if ('point' in button) {
      await click(contents, button.point)
      return
    }
    reason = button.reason
  }
  throw new Error(`Desktop button unavailable: ${selector} (${reason})`)
}

async function selectOption(contents: WebContents, selector: string, value: string) {
  await waitFor(contents, state => state.ready && state.commandReady, 30_000)
  let reason: unknown
  for (const deadline = Date.now() + 30_000; Date.now() < deadline; await delay(150)) {
    reason = await contents.executeJavaScript(`(() => {
      const selected = document.querySelector(${JSON.stringify(selector)}), value = ${JSON.stringify(value)};
      if (!selected?.options) return {reason: 'absent', targets: globalThis.AGate?._engine?.client?.authorityState?.conversationTargets?.map(row=>row.id)};
      if (selected.disabled) return {reason: 'disabled'};
      if (![...selected.options].some(row => row.value === value)) return {reason: 'missing option', options: [...selected.options].map(row=>row.value)};
      if (selected.value !== value) {
        selected.value = value;
        selected.dispatchEvent(new Event('change', {bubbles: true}));
      }
      return null;
    })()`)
    if (!reason) return
  }
  throw new Error(`Desktop choice unavailable: ${selector} ${value} ${JSON.stringify(reason)}`)
}

function equipped(reading: State, item: string, drawn = false) {
  return reading.equipment?.weapon === item && reading.equipment.owned && !reading.equipment.ground && reading.equipment.drawn === drawn
}

function waitForDialogue(contents: WebContents, targetId: string, node?: string, timeout = 45_000) {
  return waitFor(contents, row => {
    if (row.dialogue?.status === 'rejected') throw new Error('Dialogue rejected: ' + JSON.stringify(row))
    return row.commandReady && (node ? row.dialogue?.status === 'ready' && row.dialogue.targetId === targetId && row.dialogue.nodeId === node :
      row.dialogue?.status === 'closed')
  }, timeout)
}

async function recruitSogg(contents: WebContents, id: string) {
  const talk = async (node: string) => {
    await selectOption(contents, '#conversation-target', id)
    await clickButton(contents, 'begin-conversation')
    const reading = await waitForDialogue(contents, id, node, 240_000)
    assert.equal(reading.dialogue?.speaker, 'Sogg Mead Mug')
    return reading
  }
  const reply = async (option: string, node?: string) => {
    try {
      // Wait for the ordinary Talk facing turns to finish. The private page
      // can arrive before the renderer has seen those authority revisions.
      let reading = await request('dialogue')
      for (const deadline = Date.now() + 20_000; reading.turning === true && Date.now() < deadline;) reading = await request('dialogue')
      const {revision, turning} = reading
      assert.equal(turning, false, 'Sogg dialogue facing did not settle')
      assert.ok(typeof revision === 'number' && Number.isSafeInteger(revision))
      await waitFor(contents, row => {
        if (row.dialogue?.status === 'rejected') throw new Error(row.dialogue.message)
        return row.revision >= revision && row.commandReady && row.dialogue?.status === 'ready' &&
          row.dialogue.targetId === id && row.dialogue.options.includes(option)
      }, 20_000)
      await clickButton(contents, 'reply-conversation', {name: 'option-id', value: option})
      return await waitForDialogue(contents, id, node)
    } catch (error) {
      throw new Error(`Sogg reply ${option} failed`, {cause: error})
    }
  }

  await talk('1')
  for (const [option, node] of [['2', '27'], ['29', '41'], ['43', '60'], ['62', '76'], ['78', undefined]] as const) await reply(option, node)
  await clickButton(contents, 'refresh-character')
  const initial = await waitFor(contents, row => row.party?.characterStatus === 'ready' && row.party.charisma === 8 && row.party.points === 5, 45_000)
  await clickButton(contents, 'increase-attribute', {name: 'stat-id', value: 'charisma'})
  const purchased = await waitFor(contents, row => row.party?.characterStatus === 'ready' && row.party.charisma === 9 && row.party.points === 4, 45_000)
  console.info('Alpha party route verified the refusal and the Charisma purchase')

  await talk('1')
  await reply('3', '41')
  await reply('44', '73')
  await reply('74')
  await clickButton(contents, 'refresh-companions')
  const joined = await waitFor(contents, row => row.party?.companionStatus === 'ready' && row.party.follower?.order === 'follow', 45_000)
  assert.deepEqual(joined.party?.follower, {id, ownerId: '0', order: 'follow'})

  await talk('79')
  await reply('82', '190')
  await reply('195', '211')
  await reply('212')
  console.info('Alpha party route recruited Sogg and asked him to wait in Shrouded Hills')
  return {id, initialCharisma: initial.party!.charisma, purchasedCharisma: purchased.party!.charisma,
    points: purchased.party!.points, joined: joined.party!.follower}
}

async function prepareCampaign(contents: WebContents, item: string, origin: State) {
  assert.ok(origin.equipment?.ground && !origin.equipment.owned && !origin.equipment.weapon, 'Expected the original dagger on the ground')
  await selectOption(contents, '#ground-target', item)
  await clickButton(contents, 'pickup-ground-item')
  const picked = await waitFor(contents, row => {
    if (row.equipment?.groundStatus === 'rejected') throw new Error('Dagger pickup rejected: ' + JSON.stringify(row))
    return !!row.equipment?.owned && !row.equipment.ground && row.commandReady
  }, 45_000)
  await clickButton(contents, 'equip-item', {name: 'item-id', value: item})
  const armed = await waitFor(contents, row => {
    if (row.equipment?.inventoryStatus === 'rejected') throw new Error('Dagger equip rejected: ' + JSON.stringify(row))
    return equipped(row, item) && row.commandReady
  }, 45_000)
  console.info('Alpha route picked up and equipped the original dagger')

  await selectOption(contents, '#conversation-target', opponent)
  await clickButton(contents, 'begin-conversation')
  const opening = await waitForDialogue(contents, opponent, '1', 600_000)
  await saveProfiler(contents, 'walk', 'PC Walk draft')
  await openProfiler(contents)
  assert.equal(opening.dialogue?.speaker, 'William Radcliffe')
  assert.deepEqual(opening.dialogue?.options, ['2', '3', '4'])
  assert.ok(equipped(opening, item))
  const nodes = [opening.dialogue!.nodeId]
  for (const [reply, node] of [['2', '13'], ['14', '17'], ['18', '38'], ['39', undefined]] as const) {
    await clickButton(contents, 'reply-conversation', {name: 'option-id', value: reply})
    nodes.push((await waitForDialogue(contents, opponent, node)).dialogue!.nodeId)
  }
  console.info('Alpha route completed the original William Radcliffe dialogue')
  return {item, pickup: picked.location, equipped: armed.equipment, speaker: opening.dialogue?.speaker,
    conversationAt: opening.location, nodes: nodes.slice(0, -1), closed: true}
}

async function clickTravelTarget(contents: WebContents, id: string) {
  // Pan the viewport for the witness, then send input to the actual sprite.
  // The test driver never sends an authority Use command in restart mode.
  const target = `[...client.world.entityManager.entities.values()].find(row => row.sourcePath === ${JSON.stringify(id)})`
  await contents.executeJavaScript(`(() => {
    const client = globalThis.AGate._engine.client, entity = ${target};
    if (!entity) throw new Error('Travel sprite is absent');
    client.scene.setCameraLocation(entity.base.location);
  })()`)
  const point = await contents.executeJavaScript(`(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const client = globalThis.AGate._engine.client, entity = ${target};
    const sprite = entity?.visual?.classes?.current?.sprite?.iso, canvas = client.scene.pixi.canvas;
    if (!sprite || !canvas) return null;
    const bounds = sprite.getBounds(), rect = canvas.getBoundingClientRect(), screen = client.scene.pixi.screen;
    const stage = client.scene.pixi.stage;
    const boundary = new client.scene.pixi.renderer.events.rootBoundary.constructor(stage);
    for (const y of [.5, .35, .65, .2, .8]) for (const x of [.5, .35, .65, .2, .8]) {
      const px = bounds.x + bounds.width * x, py = bounds.y + bounds.height * y;
      if (px < 0 || px >= screen.width || py < 0 || py >= screen.height) continue;
      const point = {x: Math.round(rect.left + px * rect.width / screen.width), y: Math.round(rect.top + py * rect.height / screen.height)};
      if (document.elementFromPoint(point.x, point.y) !== canvas) continue;
      for (let node = boundary.hitTest(px, py); node; node = node.parent) if (node === sprite) return point;
    }
    return null;
  })()`)
  assert.ok(point, `No clickable point for the rendered travel target ${id}`)
  await waitFor(contents, value => value.ready && value.commandReady, 30_000)
  await click(contents, point)
}

async function fight(contents: WebContents, recording: boolean) {
  await contents.executeJavaScript('globalThis.AGate._engine.client.refreshCombat()')
  const initial = await waitForCombat(contents, row => row.backend === 'source-native' && !!row.target && row.canReady, 60_000)
  await clickButton(contents, 'toggle-combat-mode')
  const ready = (row: CombatReading) => row.phase === 'idle' && row.status === 'ready' && row.target?.attackable && row.canAttack
  const before = await waitForCombat(contents, ready)
  if (!recording) {
    await contents.executeJavaScript(startFrames)
    await request('start')
  }
  const attacks = []
  const maxAttacks = process.env.ALPHA_BENCH_MELEE_SEED === undefined ? 6 : 1
  for (let attempt = 0; attempt < maxAttacks; attempt++) {
    const started = performance.now()
    await clickButton(contents, 'attack-target')
    await waitForCombat(contents, row => row.acknowledgements > attempt && row.phase === 'attacking' && row.command === 'attack')
    const after = await waitForCombat(contents, row => row.acknowledgements > attempt && ready(row), 180_000)
    attacks.push({wallMs: performance.now() - started, targetVitals: after.target.vitals})
    if (after.target.vitals.health < before.target.vitals.health && after.target.vitals.fatigue < before.target.vitals.fatigue) {
      assert.ok(after.poses > 0, 'The renderer never observed an attack pose')
      return {supported: true, target: initial.target.id, before: before.target.vitals, after: after.target.vitals, attacks}
    }
  }
  throw new Error('The desktop attacks produced no HP and fatigue damage: ' + JSON.stringify(attacks))
}

app.once('browser-window-created', (_event, window) => {
  const contents = window.webContents
  contents.setAudioMuted(true)
  contents.on('console-message', details => {
    if (details.level === 'error' && errors.length < 50) errors.push(details.message)
  })
  contents.once('did-finish-load', () => {
    void (async () => {
      const menu = await waitFor(contents, value => !!value.click, 20_000)
      assert.ok(menu.click)
      window.focus()
      await click(contents, menu.click)
      const origin = await waitFor(contents, value => value.ready && value.map === town && value.frame > 2, 90_000)
      const manifest = readFileSync(path.join(process.env.OPENARCANUM_DATA_PATH!, 'alpha-world-manifest.json'))
      if (meleeMode === '1') assert.deepEqual(origin.location, JSON.parse(manifest.toString()).melee.spawn)
      const measuredFight = meleeMode === '1' && restartPhase !== 'load'
      await openProfiler(contents)
      if (microprofiler === '1' && restartPhase !== 'load') {
        await contents.executeJavaScript(`document.querySelector('[data-profile-action="timed"][data-seconds="2"]').click()`)
        await waitForProfiler(contents, `document.querySelector('[data-profile-status]').textContent.includes('Recording 2 seconds')`)
        await waitForProfiler(contents, `!!document.querySelector('[data-microprofiler][data-profile-state="frozen"]')`)
        await contents.executeJavaScript(`window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyP',ctrlKey:true}));`)
        await waitForProfiler(contents, `!!document.querySelector('[data-microprofiler][data-profile-state="live"]')`)
      }
      const campaign = dagger && measuredFight ? await (async () => {
        await contents.executeJavaScript(startFrames)
        await request('start')
        return prepareCampaign(contents, dagger, origin)
      })() : undefined
      const melee = measuredFight ? await fight(contents, !!campaign) : nativeRestart ? undefined : await contents.executeJavaScript(`(async () => {
        const client = globalThis.AGate._engine.client;
        const combat = await client.refreshCombat();
        return {supported: combat?.supported === true, targets: combat?.targets?.length ?? 0,
          attackButton: !!document.querySelector('[data-action="attack-target"]:enabled')};
      })()`)
      if (nativeRestart && measuredFight) {
        await saveProfiler(contents, 'melee', 'Melee and recovery')
        await openProfiler(contents)
        await clickButton(contents, 'toggle-combat-mode')
        await waitForCombat(contents, row => row.phase === 'idle' && !row.canAttack)
      }
      if (dagger && measuredFight) await waitFor(contents, row => equipped(row, dagger) && row.commandReady, 45_000)
      const party = sogg && measuredFight ? await recruitSogg(contents, sogg) : undefined

      const assertOverlays = (reading: State, map: string) => {
        if (!nativeRestart) return
        assert.ok(reading.overlays)
        assert.deepEqual([reading.overlays.mapId, reading.overlays.mapEpoch, reading.overlays.epoch],
          [map, reading.epoch, reading.scriptEpoch])
        const {playback} = reading.overlays
        assert.ok(playback)
        assert.deepEqual([playback.mapId, playback.mapEpoch, playback.epoch, playback.disposed, playback.error],
          [map, reading.epoch, reading.scriptEpoch, false, null])
        assert.ok(reading.overlays.spellActors.includes('0'))
        if (map === temple) {
          assert.deepEqual(reading.overlays.spellActors, ['0'])
          assert.ok(reading.overlays.laneActors.every(id => id === '0'))
        } else assert.ok(reading.overlays.spellActors.includes(opponent))
      }

      const follow = async (id: string, map: string, epoch: number) => {
        const start = performance.now()
        if (restartPhase) {
          await clickTravelTarget(contents, id)
          await waitFor(contents, value => value.map === map && value.epoch > epoch || value.interaction?.targetId === id, 15_000)
        }
        const [landing] = await Promise.all([
          waitFor(contents, value => {
            const command = value.lastCommand
            if (command?.type === 'use' && command.targetId === id && command.status === 'interrupted')
              throw new Error(command.message || `Use of travel sprite ${id} was interrupted`)
            const interaction = value.interaction
            if (interaction?.targetId === id && interaction.status === 'rejected')
              throw new Error(interaction.message || `Use of travel sprite ${id} was rejected`)
            return value.ready && value.map === map && value.epoch > epoch
          }, nativeRestart ? 270_000 : 95_000),
          restartPhase ? undefined :
            contents.executeJavaScript(`globalThis.AGate._engine.client.useTarget(${JSON.stringify(id)}).then(() => true)`),
        ])
        assertOverlays(landing, map)
        return {map, location: landing.location, sound: landing.sound, epoch: landing.epoch, overlays: landing.overlays, elapsedMs: performance.now() - start}
      }
      const checkpoint = async (action: 'save' | 'load', map: string) => {
        if (nativeRestart) {
          await clickButton(contents, 'toggle-pause')
          await waitFor(contents, value => value.paused, 30_000)
        }
        await clickButton(contents, action === 'save' ? 'save-checkpoint' : 'load-checkpoint')
        const reading = await waitFor(contents, value => {
          if (value.checkpoint?.status === 'rejected') throw new Error(`Checkpoint ${action} rejected: ${value.checkpoint.message || 'No reason given'}`)
          return value.ready && value.map === map && value.checkpoint?.action === action && value.checkpoint.status === 'completed'
        }, 60_000)
        assertOverlays(reading, map)
        if (dagger) assert.ok(equipped(reading, dagger), 'The paused checkpoint did not retain the stowed dagger in its weapon slot')
        if (nativeRestart) {
          await clickButton(contents, 'toggle-pause')
          await waitFor(contents, value => !value.paused, 30_000)
        }
        return reading
      }
      const routes = []
      let restart
      if (meleeMode !== '1' || nativeRestart) {
        if (!nativeRestart) assert.deepEqual(origin.location, [84191, 90237])
        assert.ok(origin.targets.includes(entrance))
        const resumed = restartPhase === 'load' ? await checkpoint('load', temple) : undefined
        if (resumed) {
          assert.ok(resumed.scriptEpoch > origin.scriptEpoch, 'Load must activate a new script session')
          assert.deepEqual(resumed.location, [83, 98])
          assert.deepEqual(resumed.sound, [0, 0])
          assert.ok(resumed.targets.includes(exit))
          await saveProfiler(contents, 'checkpoint', 'Install checkpoint')
          await openProfiler(contents)
        }
        if (!measuredFight) {
          await contents.executeJavaScript(startFrames)
          await request('start')
        }
        const inside = resumed ?? await follow(entrance, temple, origin.epoch)
        if (!resumed) {
          assert.deepEqual(inside.location, [83, 98])
          assert.deepEqual(inside.sound, [0, 0])
          routes.push(inside)
          await saveProfiler(contents, 'travel', 'Prepare map transition')
          await openProfiler(contents)
        }
        const saved = restartPhase === 'save' ? await checkpoint('save', temple) : undefined
        if (saved) {
          assert.deepEqual(saved.location, inside.location)
          if (sogg) {
            const reloaded = await checkpoint('load', temple)
            assert.deepEqual(reloaded.location, saved.location)
            console.info('Alpha party route saved and reloaded the temple checkpoint in the same process')
          }
        }
        if (!saved || nativeRestart) {
          const returned = await follow(exit, town, inside.epoch)
          assert.deepEqual(returned.location, [84178, 90220])
          assert.deepEqual(returned.sound, [4, 30])
          routes.push(returned)
        }
        if (restartPhase) {
          assert.ok(authority?.pid)
          const returnedVitals = nativeRestart ? await contents.executeJavaScript(`(async () => {
            const combat = await globalThis.AGate._engine.client.refreshCombat();
            return combat?.targets?.find(row=>row.id===${JSON.stringify(opponent)})?.vitals;
          })()`) : undefined
          if (nativeRestart) assert.ok(returnedVitals, 'The town encounter vanished after travel')
          const returnedEquipment = dagger && (await waitFor(contents, row => equipped(row, dagger), 45_000)).equipment
          let returnedParty
          if (sogg) {
            await clickButton(contents, 'refresh-character')
            // The HUD only mounts companion controls while someone follows.
            // Read the same owner view directly to inspect the waiting case.
            await contents.executeJavaScript('globalThis.AGate._engine.client.refreshCompanions().then(() => true)')
            const reading = await waitFor(contents, row => row.party?.characterStatus === 'ready' && row.party.charisma === 9 &&
              row.party.points === 4 && row.party.companionStatus === 'ready' && !row.party.follower && row.party.placement?.mapId === town, 45_000)
            const {charisma, points, placement} = reading.party!
            returnedParty = {charisma, points, placement}
            console.info('Alpha party route returned to Sogg’s waiting location')
          }
          restart = {electronPid: process.pid, authorityPid: authority.pid, saved, resumed, returnedVitals, returnedEquipment, returnedParty}
        }
      }
      const renderer = await contents.executeJavaScript(`(() => {
        const capture = globalThis.__alphaDesktopCapture, client = globalThis.AGate._engine.client;
        capture.active = false;
        return {...capture, lastFrame: client.scene.frameCount};
      })()`)
      const {profile: cpu, ...samples} = await request('stop')
      if (restartPhase === 'load' && microprofiler === '1') await verifyOfflineProfile()
      writeFileSync(path.join(work, 'samples.json'), JSON.stringify({
        worldSha256: hash(manifest), electron: process.versions.electron, origin, routes, melee, renderer, authority: samples, errors,
        ...(restart ? {restart} : {}), ...(campaign ? {campaign: {...campaign, ...(party ? {party} : {})}} : {}),
        ...(microprofiler === '1' ? {microprofiler: profileFiles} : {}),
      }) + '\n')
      if (cpu) writeFileSync(path.join(work, 'authority.cpuprofile'), JSON.stringify(cpu))
      assert.equal(errors.length, 0, 'Renderer logged errors')
      app.quit()
    })().catch(error => {
      console.error(error)
      app.exit(1)
    })
  })
})

require(path.join(root, 'dist-electron/main.cjs'))
