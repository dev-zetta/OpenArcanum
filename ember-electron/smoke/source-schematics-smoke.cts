// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
import type { SchematicSmokeFixture } from './source-schematics-options.cjs'
const { BrowserWindow, screen: electronScreen } = require('electron') as typeof import('electron')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto'),
  { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { LOCAL_AUTHORITY_PROTOCOL_VERSION } =
  require('../../dist-electron/local-server.cjs') as typeof import('../local-server.cjs')
const { installRecordingPresentation, selectRecordingPresentation } =
  require('../../dist-electron/recording-presentation.cjs') as typeof import('../recording-presentation.cjs')
import type { PresentationView } from '../recording-presentation.cjs'
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options {
  acquireOwnCapture?: () => () => void
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
  screenshotPath?: string
  schematicFixture?: SchematicSmokeFixture
}
const describe = (e: unknown): string => {
  const v = e as { name?: unknown; message?: unknown } | null
  return v && typeof v.message === 'string' ? (typeof v.name === 'string' ? v.name + ': ' : '') + v.message : String(e)
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const canonical = (v: any): any =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map(k => [k, canonical(v[k])]),
        )
      : v
/** Reads only DOM, public projections and the actual private renderer view.
 * Gameplay changes enter through native UI input. The seed itself contains
 * genuine server births; no replica, inventory, clock or Native word is set. */
async function runSourceSchematicsSmoke(
  contents: WebContents,
  {
    timeout = 239000,
    testInput = false,
    moduleId,
    checkpointPath,
    screenshotPath,
    schematicFixture,
    acquireOwnCapture,
  }: Options = {},
) {
  const started = Date.now(),
    report: Record<string, Value> = {
      ok: false,
      scenario: 'source-schematics-native-ui',
      inputs: [],
      scope:
        'One real Source Pc16086 server and Electron renderer; native pickup, found Learn, discipline purchase, Combine and checkpoint controls. Real textures and private receipts. No placed schematic MOB recovery, all-recipe coverage, original crafting artwork or Wine pixel parity.',
    }
  let releaseCapture: (() => void) | undefined
  const recordingPresentation = process.argv.includes('--devlog-presentation')
  const recordingHoldMs = Number(process.env.OPENARCANUM_SCHEMATICS_RECORDING_HOLD_MS ?? 0)
  if (!Number.isSafeInteger(recordingHoldMs) || recordingHoldMs < 0 || recordingHoldMs > 5000)
    throw Error('Recording hold must be an integer from0 to5000ms')
  report.recordingHoldMs = recordingHoldMs
  async function recordingView(view: PresentationView, label: string, proof = false) {
    if (!recordingPresentation) return
    const measurement = await selectRecordingPresentation(contents, view),
      entry: Record<string, Value> = { label, at: Date.now(), ...measurement }
    if (proof) {
      const semantic = await contents.executeJavaScript(
        `(()=>{const visible=e=>!!e&&!!e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden',recipe=document.querySelector('[data-schematic-id="2000"]'),button=recipe?.querySelector('[data-action="combine-schematic"]'),discipline=document.querySelector('[data-discipline-id="herbology"]');return{inventoryLabels:[...document.querySelectorAll('[data-inventory-items]>ul>li')].filter(visible).map(e=>e.querySelector('span')?.textContent?.trim()),recipe:{visible:visible(recipe),open:!!recipe?.closest('details')?.open,text:recipe?.textContent?.trim(),combineVisible:visible(button),combineEnabled:!!button&&!button.disabled},herbology:{visible:visible(discipline),degree:discipline?.querySelector('[data-discipline-degree]')?.textContent,points:document.querySelector('[data-character-points]')?.textContent}}})()`,
      )
      entry.semanticEvidence = semantic
      if (label === 'before-combine' || label === 'restored-complete-recipe')
        check(
          semantic.recipe.visible &&
            semantic.recipe.open &&
            semantic.recipe.combineVisible &&
            ['Healing Salve', 'Ginka Root', 'Kadura Stem', '× 5'].every(text => semantic.recipe.text?.includes(text)) &&
            (label !== 'before-combine' || semantic.recipe.combineEnabled),
          'Complete real recipe, ingredients, five outputs and Combine must be visibly open together',
        )
      if (label.includes('five') || label === 'created-five-healing-salves' || label === 'reloaded-five-healing-salves')
        check(
          semantic.inventoryLabels.filter((text: string) => text?.includes('Healing Salve')).length === 5,
          'All five actual Healing Salve labels must fit visibly together',
        )
      if (label === 'learned-herbology')
        check(
          semantic.herbology.visible && semantic.herbology.degree === '1',
          'Actual learned Herbology card must be visible',
        )
    }
    if (proof && screenshotPath) {
      const image = await contents.capturePage(),
        size = image.getSize()
      check(size.width === 1920 && size.height === 1080, 'Actual presentation screenshot is not native1920x1080')
      const bytes = image.toPNG()
      check(
        bytes.readUInt32BE(16) === 1920 && bytes.readUInt32BE(20) === 1080,
        'Actual PNG pixel dimensions differ from1920x1080',
      )
      const directory = path.join(path.dirname(screenshotPath), 'presentation')
      fs.mkdirSync(directory, { recursive: true })
      const file = path.join(
        directory,
        `${String((report.presentationViews ??= []).length).padStart(3, '0')}-${label.replace(/[^a-z0-9-]/gi, '-')}.png`,
      )
      fs.writeFileSync(file, bytes, { flag: 'wx' })
      entry.screenshot = {
        path: file,
        ...size,
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
      }
    }
    ;(report.presentationViews ??= []).push(entry)
    console.log('OPENARCANUM_SCHEMATICS_PRESENTATION ' + view + ' ' + label)
  }
  async function recordingHold(label: string) {
    if (recordingPresentation) {
      const view: PresentationView = label.includes('herbology')
        ? 'disciplines'
        : label === 'before-combine'
          ? 'recipe'
          : label.includes('salves') ||
              label.includes('inventory') ||
              label.startsWith('picked-') ||
              label.includes('paper')
            ? 'inventory'
            : 'world'
      await recordingView(view, label, true)
    }
    if (recordingHoldMs) {
      console.log('OPENARCANUM_SCHEMATICS_HOLD ' + label)
      ;(report.recordingHolds ??= []).push({ label, at: Date.now(), milliseconds: recordingHoldMs })
      await delay(recordingHoldMs)
    }
  }
  async function recordingInventory(label: string) {
    if (recordingPresentation) {
      await recordingView('inventory', label, true)
      await recordingHold(label)
    } else if (recordingHoldMs) {
      const view = await contents.executeJavaScript(
        `(()=>{const e=document.querySelector('[data-inventory-items]');if(!e)throw Error('Real inventory pane unavailable');e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return{text:e.textContent.trim(),bounds:{x:r.x,y:r.y,width:r.width,height:r.height}}})()`,
      )
      ;(report.recordingViews ??= []).push({ label, ...view })
      await recordingHold(label)
    }
  }
  let last: Value, session: { pid: number; socketId: string } | undefined
  const check = (v: unknown, message: string): void => {
    if (!v) throw Error(message)
  }
  async function evaluate(source: string): Promise<Value> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_r, reject) => {
          timer = setTimeout(
            () => reject(Error('Schematic renderer read timed out')),
            Math.max(1, Math.min(5000, started + timeout - Date.now())),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  async function read(): Promise<Value> {
    last =
      await evaluate(`(()=>{const c=globalThis.AGate?._engine?.client,a=c?.authorityState,p=c?.player,actor=a?.actors.find(r=>r.id===p?.id),v=p?.visual?.classes.current,s=v?.sprite,i=s?.iso,sheet=s?.meta&&!s.loading?s.spritesheet:null,pose=actor?.sourcePose,
   expected=pose&&i?.projector.project({x:actor.location[0]*40,y:actor.location[1]*40,z:i.isoZ||0},{x:pose.screenOffset[0],y:pose.screenOffset[1]}),canvas=document.querySelector('#render2d'),rect=canvas?.getBoundingClientRect(),style=canvas&&getComputedStyle(canvas),pause=document.querySelector('[data-action="toggle-pause"]'),ground=document.querySelector('#ground-target');
   const items=${JSON.stringify(schematicFixture?.items ?? [])}.map(source=>{const o=a?.nativeItems.objects.find(r=>r.id===source.id),t=o&&a.nativeItems.templates.find(r=>r.templateHash===o.templateHash),identity=c?.nativeItemRoster?.get(source.id),e=identity?.entity,visual=e?.visual?.classes.current,sprite=visual?.sprite,iso=sprite?.iso,b=iso?.getBounds(),screen=c?.scene?.pixi?.screen,desc=t?.document.Visual.classes.current,atlas=sprite?.meta&&!sprite.loading?sprite.spritesheet:null;
    let attached=false,effective=true,alpha=1;for(let n=iso,steps=0;n&&steps<32;n=n.parent,steps++){effective=effective&&n.visible&&n.renderable;alpha*=n.alpha;if(n===c?.scene?.pixi?.stage){attached=true;break}}
    return{id:source.id,state:o?.state??null,prototypeId:o?.prototypeId??null,presentation:e?{sourcePath:e.sourcePath,prototype:e.base.prototype,type:e.base.type,ground:e.ground===true,gameplayComponents:!!e.item||!!e.gold,tileRegistered:e.map.getTile(e.base.location.x,e.base.location.y)?.[e.base.type]?.[e.id]===e,sectorRegistered:e.map.getSectorFromLocation(e.base.location)?.entities.get(e.id)===e,artwork:{path:sprite?.path,expectedPath:desc?.resourcePath,loading:!sprite?.meta||!!sprite.loading,textureMatches:!!atlas&&iso?.texture===atlas.getTextureByIndex(desc?.frame??0),attached,effective,alpha,onScreen:!!b&&!!screen&&b.width>0&&b.height>0&&b.x+b.width>0&&b.y+b.height>0&&b.x<screen.width&&b.y<screen.height}}:null}});
   const recipe=document.querySelector('[data-schematic-id="2000"]'),title=recipe?.querySelector('h4')?.getBoundingClientRect(),description=recipe?.querySelector('p')?.getBoundingClientRect(),requirements=recipe?.querySelector('ul')?.getBoundingClientRect();
   return{error:document.querySelector('[role="alert"]')?.textContent?.trim()||c?.runtimeError||c?.scene?.error||null,visibility:document.visibilityState,focused:document.hasFocus(),ready:!!c?.ready,loading:!!c?.mapLoading||!!c?.mapActivationPending,map:c?.map?.id,frameCount:c?.scene?.frameCount??0,
    session:{pid:c?.options?.authoritySession?.pid??null,socketId:c?.authority?.socket?.id??null,connected:!!c?.authority?.socket?.connected},authority:{version:a?.version,scriptEpoch:a?.scriptEpoch,mapEpoch:a?.mapEpoch,revision:a?.revision,mutationRevision:a?.mutationRevision,paused:a?.pause?.paused,lastCommand:actor?.lastCommand?{id:actor.lastCommand.id,type:actor.lastCommand.type,status:actor.lastCommand.status,code:actor.lastCommand.code??null}:null},
    player:p?{id:p.id,sourcePath:p.sourcePath,prototype:p.base.prototype,location:[p.base.location.x,p.base.location.y],replicaLocation:actor?.location,movement:actor?.movement??null,sourcePose:pose??null,registered:c.world.entityManager.entities.get(p.id)===p&&c.world.maps.get(c.map.id)===c.map,tileRegistered:p.map.getTile(p.base.location.x,p.base.location.y)?.Pc?.[p.id]===p,sectorRegistered:p.map.getSectorFromLocation(p.base.location)?.entities.get(p.id)===p,visual:v?{type:v.type,rawId:v.rawId,resourcePath:v.resourcePath??null}:null,artwork:s?{path:s.path,loading:!!s.loading,frame:s.frame,textureMatches:!!sheet&&i?.texture===sheet.getTextureByIndex(s.frame),screenPosition:i?[i.x,i.y]:null,expected:expected?[Math.round(expected.x),Math.round(expected.y)]:null}:null}:null,
    inventory:{known:c?.inventoryState?.known,status:c?.inventoryState?.status,message:c?.inventoryState?.message,items:(c?.inventoryState?.items??[]).map(r=>({id:r.id,type:r.type,prototypeId:r.prototypeId,label:r.label,use:r.use?.profile??null,targetIds:r.use?.targetIds??null}))},character:c?.characterState?.supported?{status:c.characterState.status,cp:c.characterState.unspentPoints,degrees:c.characterState.disciplines?.rows.map(r=>r.degree)}:null,
    schematics:c?.schematicState?{status:c.schematicState.status,message:c.schematicState.message,revision:c.schematicState.revision,rows:c.schematicState.view?.supported?c.schematicState.view.rows.map(r=>({id:r.id,discipline:r.discipline,canCraft:r.canCraft,supported:r.supported,product:r.product,quantity:r.quantity,requirements:r.components.map(x=>x.requiredExpertise)})):null}:null,
    checkpoint:c?.checkpointState?{status:c.checkpointState.status,action:c.checkpointState.action,message:c.checkpointState.message}:null,ground:c?.groundState?{status:c.groundState.status,message:c.groundState.message}:null,
    requests:{inventory:!!c?.inventoryRequest,transfer:!!c?.transferRequest,ground:!!c?.groundRequest,schematic:!!c?.schematicSession?.busy,character:!!c?.characterRequest,checkpoint:!!c?.checkpointRequest||!!c?.checkpointPending},items,
    targets:(a?.nativePickupTargets??[]).map(r=>({id:r.id,prototypeId:r.prototypeId})),ui:{canvasVisible:!!canvas&&!canvas.hidden&&rect.width>0&&rect.height>0&&style.display!=='none'&&style.visibility!=='hidden',pauseEnabled:!!pause&&!pause.disabled,pausePressed:pause?.getAttribute('aria-pressed'),groundSelected:ground?.value??null,schematicLayout:recipe&&title&&description&&requirements?{width:recipe.clientWidth,scrollWidth:recipe.scrollWidth,titleBottom:title.bottom,descriptionTop:description.top,descriptionBottom:description.bottom,requirementsTop:requirements.top}:null,schematicText:document.querySelector('[data-schematics-panel]')?.textContent?.trim().slice(0,8192)??null}}})()`)
    if (session && last.ready)
      check(
        last.session.connected && last.session.pid === session.pid && last.session.socketId === session.socketId,
        'Schematic flow restarted its authority or socket',
      )
    return last
  }
  async function waitFor(predicate: (s: Value) => boolean, message: string, maximum = 30000): Promise<Value> {
    console.log('OPENARCANUM_SCHEMATICS_STEP ' + message)
    const end = Math.min(started + timeout, Date.now() + maximum)
    while (Date.now() < end) {
      const s = await read()
      check(!s.error, String(s.error))
      for (const state of [s.checkpoint, s.ground, s.schematics])
        if (state?.status === 'rejected') throw Error(state.message)
      if (predicate(s)) return s
      await delay(35)
    }
    throw Error(message)
  }
  function click(point: { x: number; y: number }) {
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function control(selector: string): Promise<Value> {
    if (recordingPresentation && selector === '#ground-target') await recordingView('ground', 'ground-item-selector')
    return evaluate(
      `(async()=>{const nodes=document.querySelectorAll(${JSON.stringify(selector)});if(nodes.length!==1)return null;const e=nodes[0];if(!e.isConnected||e.disabled)return null;e.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(r=>setTimeout(r,0));await new Promise(r=>setTimeout(r,0));const r=e.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);return e.isConnected&&!e.disabled&&r.width>0&&r.height>0&&document.elementFromPoint(x,y)===e?{x,y}:null})()`,
    )
  }
  async function locate(selector: string): Promise<Value> {
    const end = Math.min(started + timeout, Date.now() + 8000)
    do {
      const point = await control(selector)
      if (point) return point
      await delay(35)
    } while (Date.now() < end)
    throw Error('Visible enabled control unavailable: ' + selector)
  }
  async function native(selector: string, action: string) {
    if (recordingPresentation) {
      const view: PresentationView =
        action === 'start-game'
          ? 'world'
          : action === 'toggle-pause'
            ? 'pause'
            : action.includes('checkpoint')
              ? 'checkpoint'
              : selector.includes('inventory-item')
                ? 'inventory'
                : action.includes('herbology') && !action.includes('schematics')
                  ? 'disciplines'
                  : action.includes('schematic') || action.includes('combine')
                    ? 'recipe'
                    : action.includes('pickup')
                      ? 'ground'
                      : 'inventory'
      await recordingView(view, action)
    }
    const point = await locate(selector)
    if (action === 'combine-healing-salve') await recordingHold('before-combine')
    console.log('OPENARCANUM_SCHEMATICS_INPUT ' + action)
    report.inputs.push({ action, selector, kind: 'native-button', at: Date.now(), ...point })
    click(point)
  }
  const button = (action: string) => native('[data-action="' + action + '"]', action)
  const settled = (s: Value) =>
    s.inventory.known && s.inventory.status === 'ready' && !Object.values(s.requests).some(Boolean)
  function stand(s: Value) {
    const p = s.player,
      art = p?.artwork
    check(
      p?.id === '0' &&
        p.sourcePath === '16086.json' &&
        p.prototype === 16086 &&
        p.registered &&
        p.tileRegistered &&
        p.sectorRegistered &&
        same(p.location, p.replicaLocation) &&
        p.movement === null &&
        p.sourcePose?.animation === null,
      'Actual Source PC occupancy is not centered',
    )
    check(
      p.visual?.type === 'Critter' &&
        p.visual.rawId === 0x28002000 &&
        p.visual.resourcePath === null &&
        art &&
        !art.loading &&
        art.path === 'Critter/Human/Male/Underwear/None/Unarmed/Stand' &&
        art.frame === 0 &&
        art.textureMatches &&
        same(art.screenPosition, art.expected),
      'Source PC is not using its real current Stand texture/offset',
    )
  }
  function checkpoint() {
    check(checkpointPath && path.isAbsolute(checkpointPath), 'Private checkpoint path required')
    const stat = fs.statSync(checkpointPath!)
    check(stat.isFile() && stat.size > 0 && stat.size <= 64 * 1024 * 1024, 'Bounded checkpoint required')
    const bytes = fs.readFileSync(checkpointPath!),
      v = JSON.parse(bytes.toString('utf8')),
      sections = Object.fromEntries(
        Object.keys(v)
          .filter(k => k !== 'savedAt')
          .sort()
          .map(k => [
            k,
            createHash('sha256')
              .update(JSON.stringify(canonical(v[k])))
              .digest('hex'),
          ]),
      )
    return {
      version: v.version,
      rulesVersion: v.rulesVersion,
      contentIdentity: v.contentIdentity,
      found: v.originalSchematics?.found,
      sections,
      pin: { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') },
    }
  }
  try {
    check(
      testInput && !moduleId && schematicFixture?.items.length === 4,
      'Original Source fixture and native input required',
    )
    check(
      screenshotPath &&
        path.isAbsolute(screenshotPath) &&
        path.extname(screenshotPath) === '.png' &&
        !fs.existsSync(screenshotPath),
      'Fresh absolute PNG required',
    )
    report.seed = schematicFixture!.checkpoint
    const window = BrowserWindow.fromWebContents(contents)
    check(window && !window.isDestroyed(), 'Native schematic window unavailable')
    const bounds = window!.getBounds(),
      display = electronScreen.getDisplayMatching(bounds),
      area = display.workArea
    report.windowBefore = {
      bounds,
      visible: window!.isVisible(),
      focused: window!.isFocused(),
      minimized: window!.isMinimized(),
      workArea: area,
      scaleFactor: display.scaleFactor,
    }
    if (recordingPresentation) report.presentation = await installRecordingPresentation(contents)
    else {
      if (window!.isMinimized()) window!.restore()
      window!.setBounds({ x: area.x, y: area.y, width: Math.min(1280, area.width), height: Math.min(900, area.height) })
    }
    window!.show()
    window!.focus()
    window!.moveTop()
    check(acquireOwnCapture, 'Smoke-only own-window capture lease required')
    releaseCapture = acquireOwnCapture!()
    if (recordingPresentation && report.presentation?.window?.ozonePlatform === 'x11')
      report.capture = {
        videoTracks: 0,
        audioTracks: 0,
        strategy: 'own-app-cdp-only',
        streamCleanup: 'not-applicable',
        scope:
          'Own application CDP target only on the explicit X11 recording backend; no getDisplayMedia stream required.',
      }
    else {
      report.capture = await contents.executeJavaScript(
        `(async()=>{if(globalThis.__schematicSmokeCapture)throw Error('Capture already active');const stream=await navigator.mediaDevices.getDisplayMedia({audio:false,video:{frameRate:30}}).catch(e=>{throw new Error('Own-window capture: '+e.name+': '+e.message)});globalThis.__schematicSmokeCapture=stream;return{videoTracks:stream.getVideoTracks().length,audioTracks:stream.getAudioTracks().length,settings:stream.getVideoTracks()[0].getSettings(),scope:'Own WebContents only; capture keeps Wayland frame delivery active. This is not a performance measurement.'}})()`,
        true,
      )
      check(
        report.capture.videoTracks === 1 && report.capture.audioTracks === 0,
        'Own-window capture differs from its video-only scope',
      )
    }
    report.beforeStart = await read()
    await button('start-game')
    report.initial = await waitFor(
      s =>
        s.ready &&
        !s.loading &&
        s.frameCount > 2 &&
        s.map === 'Arcanum1-024-fixed' &&
        s.ui.canvasVisible &&
        s.ui.pauseEnabled &&
        settled(s),
      'Original schematic scene did not finish startup',
      110000,
    )
    if (recordingPresentation) {
      await recordingView('world', 'first-world-ready', true)
      report.firstWorldReady = { at: Date.now(), frameCount: report.initial.frameCount }
      console.log('OPENARCANUM_SCHEMATICS_READY first-world-ready')
    }
    check(report.initial.authority.version === LOCAL_AUTHORITY_PROTOCOL_VERSION, 'Schematic protocol differs')
    stand(report.initial)
    check(
      report.initial.session.connected &&
        Number.isSafeInteger(report.initial.session.pid) &&
        report.initial.session.pid > 0,
      'Actual local authority missing',
    )
    session = { pid: report.initial.session.pid, socketId: report.initial.session.socketId }
    await button('toggle-pause')
    await waitFor(s => s.authority.paused && s.ui.pauseEnabled, 'Initial pause did not settle')
    await button('load-checkpoint')
    report.loaded = await waitFor(
      s =>
        s.authority.scriptEpoch > report.initial.authority.scriptEpoch &&
        s.checkpoint?.status === 'completed' &&
        s.checkpoint.action === 'load' &&
        settled(s),
      'Native Load did not activate the genuine seed',
      45000,
    )
    const loadedEpoch = report.loaded.authority.scriptEpoch
    stand(report.loaded)
    report.ground = await waitFor(
      s => s.items.every((r: Value) => r.state === 'ground' && r.presentation && !r.presentation.artwork.loading),
      'Original ground item textures did not finish loading',
      20000,
    )
    await recordingHold('genuine-ground-items')
    for (const item of report.ground.items) {
      const e = item.presentation,
        art = e.artwork,
        source = schematicFixture!.items.find(r => r.id === item.id)!
      check(
        item.prototypeId === source.prototypeId &&
          e.sourcePath === source.id &&
          e.prototype === source.prototypeId &&
          e.ground &&
          !e.gameplayComponents &&
          e.tileRegistered &&
          e.sectorRegistered &&
          art.path === art.expectedPath &&
          art.textureMatches &&
          art.attached &&
          art.effective &&
          art.alpha > 0 &&
          art.onScreen,
        'Seed ground item is not an actual visible native presentation',
      )
    }
    await button('refresh-schematics')
    await waitFor(
      s => s.schematics?.status === 'ready' && same(s.schematics.rows, []) && settled(s),
      'Paused initial schematic read did not settle',
    )
    await button('toggle-pause')
    await waitFor(s => !s.authority.paused && s.ui.pauseEnabled, 'Resume for pickup did not settle')
    for (const item of schematicFixture!.items) {
      const point = await locate('#ground-target')
      const index = await evaluate(
        `(()=>{const s=document.querySelector('#ground-target');return s&&!s.disabled&&s.options.length<=512?Array.from(s.options).findIndex(o=>o.value===${JSON.stringify(item.id)}):-1})()`,
      )
      check(Number.isInteger(index) && index >= 0, 'Genuine seed item omitted from Ground choices')
      click(point)
      for (const key of ['Home', ...Array.from({ length: index }, () => 'Down'), 'Enter']) {
        contents.sendInputEvent({ type: 'keyDown', keyCode: key })
        contents.sendInputEvent({ type: 'keyUp', keyCode: key })
      }
      report.inputs.push({ action: 'select-ground-item', kind: 'native-select', itemId: item.id, index, ...point })
      await waitFor(s => s.ui.groundSelected === item.id && settled(s), 'Native Ground selection did not settle', 5000)
      await button('pickup-ground-item')
      await waitFor(
        s =>
          settled(s) &&
          s.authority.lastCommand?.type === 'pickup' &&
          s.authority.lastCommand.status === 'completed' &&
          s.inventory.items.some((r: Value) => r.id === item.id) &&
          !s.targets.some((r: Value) => r.id === item.id),
        'Public native pickup did not settle',
        25000,
      )
      await recordingHold('picked-' + item.basicPrototypeId)
    }
    report.picked = await read()
    stand(report.picked)
    await recordingInventory('ingredients-in-real-inventory')
    const first = schematicFixture!.items[0]!,
      second = schematicFixture!.items[1]!
    for (const item of [first, second])
      check(
        report.picked.inventory.items.find((r: Value) => r.id === item.id)?.use === 'original-schematic-use-v1',
        'Held schematic has no private Learn capability',
      )
    await native('[data-action="read-inventory-item"][data-item-id="' + first.id + '"]', 'learn-found-schematic')
    report.learned = await waitFor(
      s =>
        settled(s) &&
        s.schematics?.status === 'ready' &&
        s.schematics.rows.some((r: Value) => r.id === 4000) &&
        !s.inventory.items.some((r: Value) => r.id === first.id),
      'Found Learn did not settle its private knowledge and consumption',
    )
    await recordingHold('learned-invigorator-paper')
    await native('[data-action="read-inventory-item"][data-item-id="' + second.id + '"]', 'learn-duplicate-schematic')
    report.duplicate = await waitFor(
      s =>
        settled(s) &&
        s.inventory.items.some((r: Value) => r.id === second.id) &&
        s.inventory.message === 'You already know this schematic.',
      'Duplicate schematic was not retained',
    )
    const cp = report.duplicate.character?.cp
    check(Number.isInteger(cp) && cp > 0, 'Original Character Points unavailable')
    await native('[data-discipline-id="herbology"] [data-action="learn-discipline"]', 'learn-herbology')
    report.discipline = await waitFor(
      s => settled(s) && s.character?.status === 'ready' && s.character.degrees?.[0] === 1 && s.character.cp === cp - 1,
      'Original Herbology purchase did not settle',
    )
    await recordingHold('learned-herbology')
    await button('refresh-schematics')
    report.ready = await waitFor(
      s =>
        settled(s) &&
        s.schematics?.status === 'ready' &&
        s.schematics.rows.some((r: Value) => r.id === 2000 && r.canCraft),
      'Original salve recipe did not become ready',
    )
    const recipe = report.ready.schematics.rows.find((r: Value) => r.id === 2000)
    check(
      recipe.quantity === 5 && same(recipe.requirements, [10, 6]),
      'Original component requirements or output count changed',
    )
    await native('[data-schematic-discipline] summary', 'open-herbology-schematics')
    await native('[data-schematic-id="2000"] [data-action="combine-schematic"]', 'combine-healing-salve')
    report.crafted = await waitFor(
      s =>
        settled(s) &&
        s.authority.lastCommand?.type === 'craft' &&
        s.authority.lastCommand.status === 'completed' &&
        s.inventory.items.filter((r: Value) => r.prototypeId === 10079).length === 5,
      'Native Combine did not produce five private salves',
    )
    const outputs = report.crafted.inventory.items.filter((r: Value) => r.prototypeId === 10079)
    check(
      new Set(outputs.map((r: Value) => r.id)).size === 5 &&
        outputs.every((r: Value) => r.use === 'original-item-spell-use-v1'),
      'Craft did not expose five separate usable native salves',
    )
    check(
      schematicFixture!.items
        .slice(2)
        .every(item => !report.crafted.inventory.items.some((r: Value) => r.id === item.id)) &&
        report.crafted.character.cp === cp - 1,
      'Combine did not consume its ingredients or debited Character Points',
    )
    await recordingHold('created-five-healing-salves')
    await recordingInventory('five-real-salves-in-inventory')
    await button('toggle-pause')
    await waitFor(s => s.authority.paused && s.ui.pauseEnabled, 'Final pause did not settle')
    await button('save-checkpoint')
    await waitFor(
      s => s.checkpoint?.status === 'completed' && s.checkpoint.action === 'save' && settled(s),
      'Native crafting Save did not finish',
    )
    const saved = checkpoint(),
      expected = schematicFixture!.checkpoint
    check(
      saved.version === expected.version &&
        saved.rulesVersion === expected.rulesVersion &&
        saved.contentIdentity === expected.contentIdentity &&
        same(saved.found, [4000]) &&
        same(Object.keys(saved.sections).sort(), expected.sections),
      'Saved native schematic identity, sections or knowledge differs from the genuine seed',
    )
    report.saved = saved
    await button('load-checkpoint')
    report.restored = await waitFor(
      s =>
        s.authority.scriptEpoch > loadedEpoch &&
        s.checkpoint?.status === 'completed' &&
        s.checkpoint.action === 'load' &&
        settled(s),
      'Crafted checkpoint Load did not settle',
      45000,
    )
    check(
      same(
        report.restored.inventory.items.map((r: Value) => r.id).sort(),
        report.crafted.inventory.items.map((r: Value) => r.id).sort(),
      ),
      'Restored private inventory IDs changed',
    )
    stand(report.restored)
    check(
      report.restored.character.cp === report.crafted.character.cp &&
        same(report.restored.character.degrees, report.crafted.character.degrees),
      'Restored crafting Character Points or degrees changed',
    )
    await recordingHold('reloaded-five-healing-salves')
    await recordingInventory('reloaded-real-inventory')
    await button('refresh-schematics')
    report.final = await waitFor(
      s =>
        settled(s) &&
        s.schematics?.status === 'ready' &&
        s.schematics.rows.some((r: Value) => r.id === 4000) &&
        s.schematics.rows.some((r: Value) => r.id === 2000 && !r.canCraft),
      'Restored knowledge/readiness did not settle',
    )
    check(same(checkpoint().pin, saved.pin), 'Load changed its saved checkpoint bytes')
    // Capture a visible recipe. A fresh private view may replace its details node.
    const open = await evaluate(`document.querySelector('[data-schematic-id="2000"]')?.closest('details')?.open`)
    if (!open) await native('[data-schematic-discipline] summary', 'show-restored-schematics')
    if (recordingPresentation) await recordingView('recipe', 'restored-complete-recipe', true)
    await locate('[data-schematic-id="2000"] h4')
    report.visible = await read()
    const layout = report.visible.ui.schematicLayout
    check(
      layout &&
        layout.width > 0 &&
        layout.scrollWidth <= layout.width + 1 &&
        layout.descriptionTop >= layout.titleBottom - 1 &&
        layout.requirementsTop >= layout.descriptionBottom - 1,
      'Native recipe layout overflows or places paragraphs beside one another',
    )
    check(report.visible.ui.schematicText?.includes('Healing Salve'), 'Recipe absent from the native pane')
    const file = path.resolve(screenshotPath!)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, (await contents.capturePage()).toPNG(), { flag: 'wx' })
    report.screenshotPath = file
    report.ok = true
  } catch (error) {
    report.error = describe(error)
  } finally {
    if (releaseCapture) {
      try {
        report.captureCleanup = await contents.executeJavaScript(
          `(()=>{const stream=globalThis.__schematicSmokeCapture;if(!stream)return{tracks:0,allEnded:true,streamCleanup:'not-applicable-no-stream'};const tracks=stream.getTracks();tracks.forEach(t=>t.stop());delete globalThis.__schematicSmokeCapture;return{tracks:tracks.length,allEnded:tracks.every(t=>t.readyState==='ended')}})()`,
        )
        check(report.captureCleanup.allEnded, 'Capture track did not end')
      } catch (error) {
        report.error ??= describe(error)
        report.ok = false
      } finally {
        releaseCapture()
      }
    }
  }
  report.last = last
  report.durationMs = Date.now() - started
  return report
}
module.exports = { runSourceSchematicsSmoke }
