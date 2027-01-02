// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
import type { Stats } from 'node:fs'
import type {} from './source-npc-healing-observer.cts'
const { BrowserWindow, screen: electronScreen } = require('electron') as typeof import('electron')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { attachSourceNpcHealingObserver } = require('./source-npc-healing-observer.cts') as {
  attachSourceNpcHealingObserver(
    contents: WebContents,
    context: object,
    deadline: number,
  ): Promise<{ read(): Promise<Value>; dispose(): Promise<Value> }>
}
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
  screenshotPath?: string
}
const MAP = 'Arcanum1-024-fixed',
  ACTOR = MAP + '/Sector/1314/1409/Npc/77DF4103-12FE-11D4-8F1D-00E02920220C.json',
  ROOT = path.resolve(__dirname, '../..'),
  DATA = path.join(ROOT, 'local-data/workshops/source-npc-healing-attempt1/data'),
  ORIGINAL = path.join(ROOT, 'local-data/test-results/2026-10-26-npc-healing/public-paid-wound-save4-checkpoint.json'),
  OBSERVATION = path.join(
    ROOT,
    'local-data/test-results/2026-10-26-npc-healing/public-paid-wound-save4-observation.json',
  ),
  ORIGINAL_SHA = '366a0a6c0454eba28a9738edf505721b195b8074ede7688c58a12b938b66b69d',
  sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const SOURCE_PINS = [
  ['staging-report.json', 8388608, 7604700, 'df8bfc332805a1b3a4de76e392613f4e624df53cbfefaed5ee8b14ae32f57d3d'],
  [
    'animation-module-overlay1.json',
    1048576,
    132515,
    '1ec87914d9995eb1eff7d199899a8fdcd29081e31c3539a245e625b23707cf30',
  ],
  [
    'data/rules/OriginalNpcHealing.json',
    65536,
    527,
    '286211b3236adf180161ecea913ad759cefc0d2de6f2141629a8f982bed8d25f',
  ],
  [
    'data/rules/dialogues/01280.json',
    262144,
    153842,
    '220554e80df1d5f8cffdb1cd1fc30f2690bff384cd6967a4e40ee322d6b25633',
  ],
  [
    'data/scripts/arcanum/manifest.json',
    2097152,
    1424463,
    '5bc60ab4b9f64c51445773fb72cfb26d9ef22741a3bd02ff5fe3dc7e70e5d55c',
  ],
] as const
/** Actual Source and native UI only. Renderer evaluations read state/geometry;
 * they never send gameplay, change actors/DTOs, seed RNG or drive a clock. */
async function runSourceNpcHealingSmoke(
  contents: WebContents,
  { timeout = 179000, testInput = false, moduleId, checkpointPath, screenshotPath }: Options = {},
) {
  const started = Date.now(),
    deadline = started + timeout,
    report: Record<string, Value> = {
      ok: false,
      scenario: 'actual-source-doc-public-active-H-save-load-render',
      inputs: [],
      captures: [],
      scope:
        'Load exact accepted paid Save4 through native UI; healthy PC30; repeat original G205/H207/skill10/yes through native controls. Public paused active schema63 Save/retained Load and a second paused Save verify exact stored H/216 state, independent clocks, RNG, fee and uses before the effect; rebind the actual renderer observer to the new epoch, then resume to frame8 and Standing. Exact early-H/restored-H/Standing PNGs and real postrender frame8 evidence; no frame8 PNG, new HP gain, fixed RNG rolls, native PC Walk, fresh-world native Load or original Wine raster parity claim.',
    }
  const check = (v: unknown, m: string): void => {
      if (!v) throw Error(m)
    },
    same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  let captureGeometry:
    | {
        dipWidth: number
        dipHeight: number
        scaleFactor: number
        displayId: number
        pixelWidth: number
        pixelHeight: number
      }
    | undefined
  let last: Value,
    observer: Awaited<ReturnType<typeof attachSourceNpcHealingObserver>> | undefined,
    session: { pid: number; socketId: string; scriptEpoch: number; mapEpoch: number } | undefined
  const evaluate = async (source: string): Promise<Value> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(Error('Native H renderer read timed out')),
            Math.max(1, deadline - Date.now()),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  function input(file: string, maximum: number) {
    const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
    try {
      const before = fs.fstatSync(fd)
      check(before.isFile() && before.size > 0 && before.size <= maximum, 'H input is not a bounded regular file')
      const bytes = Buffer.alloc(before.size + 1)
      let count = 0
      while (count < bytes.length) {
        const n = fs.readSync(fd, bytes, count, bytes.length - count, count)
        if (!n) break
        count += n
      }
      const stamp = (v: Stats) => [v.dev, v.ino, v.size, v.mtimeMs, v.ctimeMs].join(':')
      check(
        count === before.size &&
          stamp(before) === stamp(fs.fstatSync(fd)) &&
          stamp(before) === stamp(fs.lstatSync(file)),
        'H input changed while reading',
      )
      return {
        pin: { path: file, bytes: count, sha256: sha(bytes.subarray(0, count)) },
        bytes: bytes.subarray(0, count),
      }
    } finally {
      fs.closeSync(fd)
    }
  }
  // This is expected evidence only, never a checkpoint loader or authority DTO.
  // The real public Server loader still parses/validates the entire exact image.
  function expectedSeed() {
    const copied = input(checkpointPath!, 16 * 1024 * 1024).pin,
      small = input(OBSERVATION, 65536)
    check(copied.bytes === 12168058 && copied.sha256 === ORIGINAL_SHA, 'Main seed copy differs')
    check(
      small.pin.bytes === 6726 &&
        small.pin.sha256 === 'f0f319137123c623c66947db64b91ce3e71af0747c0454695f4a53f2e0c8fd02',
      'Accepted Save4 observation differs',
    )
    const observed = JSON.parse(small.bytes.toString('utf8'))
    check(
      observed.format === 'actual-source-public-H-paid-idle-observation-v1' &&
        observed.mapId === MAP &&
        observed.checkpoint.path === ORIGINAL &&
        observed.checkpoint.bytes === copied.bytes &&
        observed.checkpoint.sha256 === copied.sha256,
      'Accepted observation is not bound to exact copied Save4',
    )
    check(
      observed.checkpointVersion === 63 &&
        /-active-native-npc-healing-checkpoints-v89$/.test(observed.rulesVersion) &&
        observed.healing.version === 2 &&
        observed.healing.queue.version === 2 &&
        observed.healing.queue.cell === null &&
        observed.pc.gold === 300 &&
        observed.npc.id === ACTOR &&
        observed.npc.gold === 100 &&
        observed.healing.uses.kits.length === 1 &&
        observed.healing.uses.kits[0].usageCountRemaining === 9 &&
        observed.body.currentAid === observed.healing.queue.currentAid,
      'Accepted expected Gold/kit/body differs',
    )
    return {
      pin: copied,
      observation: small.pin,
      expected: {
        pcGold: observed.pc.gold,
        npcGold: observed.npc.gold,
        uses: observed.healing.uses,
        bodyAid: observed.body.currentAid,
      },
    }
  }
  function checkpoint(file: string) {
    const read = input(file, 32 * 1024 * 1024),
      x = JSON.parse(read.bytes.toString('utf8')),
      h = x.originalNpcHealing,
      q = h?.queue,
      s = q?.scheduler,
      digest = (v: Value) =>
        sha(
          Buffer.from(
            JSON.stringify(v, (_key, item) =>
              item && typeof item === 'object' && !Array.isArray(item)
                ? Object.fromEntries(
                    Object.keys(item)
                      .sort()
                      .map(key => [key, item[key]]),
                  )
                : item,
            ),
          ),
        ),
      cache = (id: string) => {
        const entry = x.currency.caches.find((v: Value) => v.id === id),
          quantity = x.currency.quantities.find((v: Value) => v.id === entry?.goldId)
        return quantity?.quantity ?? 0
      }
    check(
      x.version === 66 &&
        /-active-native-npc-healing-checkpoints-authoritative-ammunition-defender-attack-payload-portal-frame-data-concurrent-tasks-use-object-move-near-interactive-policy-v95$/.test(
          x.rulesVersion,
        ) &&
        h?.version === 2 &&
        h.profile === 'source-npc17102-healing-checkpoint-v2' &&
        q?.version === 2 &&
        q.profile === 'source-npc17102-healing-animation-checkpoint-v1',
      'H checkpoint contract differs',
    )
    check(
      Array.isArray(s.physicalScratch) && s.physicalScratch.length === 216,
      'H checkpoint lacks the actual common216 scratch bank',
    )
    // Keep only detached scalar summaries/hashes after the scoped full parse.
    // This proves a real Server-produced roundtrip, not an unchanged input file.
    return {
      pin: read.pin,
      pcGold: cache('16086.json'),
      npcGold: cache(ACTOR),
      uses: h.uses,
      bodyAid: q.currentAid,
      queueCell: q.cell,
      scheduler: {
        clockNative: s.clockNative,
        pumpRemainder: s.pumpRemainder,
        phase: s.phase,
        cells: s.cells,
        main: s.main,
        pending: s.pending,
        inFlight: s.inFlight,
      },
      observedRng: x.scripts.engine.rng,
      scriptClockMs: x.scripts.engine.clockMs,
      canonical: {
        healing: digest(h),
        scripts: digest(x.scripts),
        resources: digest(x.resources),
        ownership: digest(x.ownership),
        currency: digest(x.currency),
        calendar: digest(x.originalCalendar),
        actor: digest(x.actor),
        ai: digest(x.ai),
        references: digest(x.objectReferences),
      },
    }
  }
  const proof = () => {
    check(!moduleId && !process.env.OPENARCANUM_MODULE, 'H renderer requires Source, not an owned module')
    check(
      process.env.OPENARCANUM_DATA_PATH &&
        path.resolve(ROOT, process.env.OPENARCANUM_DATA_PATH) === DATA &&
        process.env.OPENARCANUM_DEVELOPMENT_MAP === MAP,
      'H renderer Source data/map differs',
    )
    check(
      process.env.OPENARCANUM_SCRIPT_MANIFEST &&
        path.resolve(ROOT, process.env.OPENARCANUM_SCRIPT_MANIFEST) ===
          path.join(DATA, 'scripts/arcanum/manifest.json'),
      'H Source scripts differ',
    )
    const original = input(ORIGINAL, 16 * 1024 * 1024).pin
    check(original.bytes === 12168058 && original.sha256 === ORIGINAL_SHA, 'Original accepted Save4 pin differs')
    const observed = input(OBSERVATION, 65536).pin
    check(
      observed.bytes === 6726 && observed.sha256 === 'f0f319137123c623c66947db64b91ce3e71af0747c0454695f4a53f2e0c8fd02',
      'Accepted Save4 observation pin differs',
    )
    return {
      original,
      observation: observed,
      source: SOURCE_PINS.map(([relative, maximum, bytes, sha256]) => {
        const pin = input(path.join(path.dirname(DATA), relative), maximum).pin
        check(pin.bytes === bytes && pin.sha256 === sha256, 'Exact H Source input pin differs: ' + relative)
        return pin
      }),
    }
  }
  async function read() {
    last =
      await evaluate(`(()=>{const c=globalThis.AGate?._engine?.client,a=c?.authorityState,p=c?.player,canvas=document.querySelector('#render2d'),r=canvas?.getBoundingClientRect(),style=canvas&&getComputedStyle(canvas),conv=c?.conversationState;
  if((a?.npcs.length??0)>4096||(conv?.options.length??0)>5)throw Error('H renderer projection bound');const bodies=a?.npcs.filter(x=>x.id===${JSON.stringify(ACTOR)})??[],body=bodies.length===1?bodies[0].sourceBody:null;
  return{error:document.querySelector('[role="alert"]')?.textContent?.trim()||c?.runtimeError||c?.scene?.error||null,ready:!!c?.ready,map:c?.map?.id,mapLoading:!!c?.mapLoading,frameCount:c?.scene?.frameCount??0,
   session:{pid:c?.options?.authoritySession?.pid,socketId:c?.authority?.socket?.id,connected:!!c?.authority?.socket?.connected},authority:{version:a?.version,scriptEpoch:a?.scriptEpoch,mapEpoch:a?.mapEpoch,paused:a?.pause?.paused,revision:a?.revision},
   player:p?{id:p.id,prototype:p.base.prototype,location:[p.base.location.x,p.base.location.y],sourceDamage:p.base.health.damage,hitPoints:a?.resources.actors.find(x=>x.id==='0')?.hitPoints,moving:!!c.movement||!!c.preparingMovement}:null,
   conversation:conv?{status:conv.status,targetId:conv.targetId,nodeId:conv.nodeId,text:conv.text,options:conv.options?.map(x=>({id:x.id,text:x.text}))??[]}:null,
   checkpoint:c?.checkpointState?{status:c.checkpointState.status,action:c.checkpointState.action,savedAt:c.checkpointState.savedAt}:null,body,
   ui:{canvasVisible:!!r&&r.width>0&&r.height>0&&style.display!=='none'&&style.visibility!=='hidden',selectedConversation:document.querySelector('#conversation-target')?.value,pauseEnabled:!!document.querySelector('[data-action="toggle-pause"]')&&!document.querySelector('[data-action="toggle-pause"]').disabled}}})()`)
    check(!last.error, String(last.error))
    if (session && last.ready)
      check(
        last.session.pid === session.pid &&
          last.session.socketId === session.socketId &&
          last.session.connected &&
          last.authority.scriptEpoch === session.scriptEpoch &&
          last.authority.mapEpoch === session.mapEpoch,
        'H authority session/epoch changed outside its public Load',
      )
    return last
  }
  async function waitFor(test: (v: Value) => boolean, message: string, maximum = 30000) {
    const end = Math.min(deadline, Date.now() + maximum)
    while (Date.now() < end) {
      const v = await read()
      if (test(v)) return v
      await delay(15)
    }
    throw Error(message)
  }
  const click = (point: { x: number; y: number }) => {
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function control(selector: string) {
    return evaluate(
      `(async()=>{const rows=Array.from(document.querySelectorAll(${JSON.stringify(selector)}));if(rows.length!==1)return null;const e=rows[0];if(!e.isConnected||e.disabled)return null;const point=()=>{const matches=document.querySelectorAll(${JSON.stringify(selector)});if(matches.length!==1||matches[0]!==e||!e.isConnected||e.disabled)return null;const r=e.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);return [r.left,r.top,r.width,r.height,x,y].every(Number.isFinite)&&r.width>0&&r.height>0&&x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&document.elementFromPoint(x,y)===e?{x,y}:null},visible=point();if(visible)return visible;e.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);return point()})()`,
    )
  }
  async function button(action: string, option?: string) {
    const requestedAtMs = Date.now() - started,
      selector = '[data-action="' + action + '"]' + (option === undefined ? '' : '[data-option-id="' + option + '"]'),
      end = Math.min(deadline, Date.now() + 5000)
    let point: Value,
      attempts = 0
    while (Date.now() < end) {
      attempts++
      point = await control(selector)
      if (point) break
      await delay(20)
    }
    if (!point && action === 'start-game') {
      report.startUnavailable = await evaluate(
        `(()=>{const status=document.querySelector('[data-runtime-status]'),start=document.querySelector('[data-action="start-game"]'),r=start?.getBoundingClientRect();return{runtimeStatus:status?.getAttribute('data-runtime-status')??null,assetsState:status?.getAttribute('data-assets-state')??null,statusText:(status?.textContent??'').trim().slice(0,4096),startPresent:!!start,startDisabled:start?!!start.disabled:null,startConnected:!!start?.isConnected,startHidden:start?!!start.hidden:null,startBounds:r?{x:r.x,y:r.y,width:r.width,height:r.height}:null,alert:(document.querySelector('[role="alert"]')?.textContent??'').trim().slice(0,2048)}})()`,
      )
      throw Error('Native H Start unavailable: ' + JSON.stringify(report.startUnavailable))
    }
    check(point, 'Native H control unavailable: ' + action + '/' + (option ?? ''))
    report.inputs.push({
      action,
      option: option ?? null,
      kind: 'native-button',
      requestedAtMs,
      atMs: Date.now() - started,
      attempts,
      ...point,
    })
    click(point)
  }
  async function pause(value: boolean) {
    const state = await read()
    if (state.authority.paused !== value) await button('toggle-pause')
    return waitFor(
      s => s.authority.paused === value && s.ui.pauseEnabled,
      'Native H Pause/Resume did not settle',
      10000,
    )
  }
  async function save(message: string) {
    const prior = (await read()).checkpoint?.savedAt
    await button('save-checkpoint')
    return waitFor(
      s =>
        s.checkpoint?.status === 'completed' &&
        s.checkpoint.action === 'save' &&
        typeof s.checkpoint.savedAt === 'string' &&
        s.checkpoint.savedAt !== prior,
      message,
      20000,
    )
  }
  async function page(option: string, node?: string) {
    return waitFor(
      s =>
        s.conversation?.status === 'ready' &&
        s.conversation.targetId === ACTOR &&
        (node === undefined || s.conversation.nodeId === node) &&
        s.conversation.options.some((o: Value) => o.id === option),
      'Original H option/page not offered: ' + option,
      20000,
    )
  }
  async function draw() {
    const v = await observer!.read()
    check(same(v.errors, []), 'Actual H postrender observer failed: ' + JSON.stringify(v.errors))
    return v
  }
  async function waitDraw(test: (v: Value) => boolean, message: string, maximum = 10000) {
    const end = Math.min(deadline, Date.now() + maximum)
    while (Date.now() < end) {
      const v = await draw()
      if (test(v)) return v
      await delay(10)
    }
    throw Error(message)
  }
  const simulation = (s: Value) => ({
    body: s.body,
    action: s.action,
    frame: s.frame,
    location: s.location,
    pcHp: s.pcHp,
  })
  // read().current samples the Sprite now; frames are actual postrender records.
  // Require the latest recorded draw to show that same phase and simulation.
  const latestRecordedDrawMatches = (value: Value, expected: (pose: Value) => boolean) => {
    const current = value.current,
      frames = value.frames
    if (!current?.coherent || !expected(current) || !Array.isArray(frames) || frames.length < 1 || frames.length > 64)
      return false
    const recorded = frames[frames.length - 1]
    return (
      !!recorded?.coherent &&
      expected(recorded) &&
      recorded.paused === current.paused &&
      same(simulation(recorded), simulation(current))
    )
  }
  // Before Pause, packet updates may lead the last real draw by one frame.
  // Both must show the same bound world/actor and Pause-trigger0..6 phase;
  // Frame0 only triggers input; paused artifacts still require exact1..6,
  // and effect8 still uses exact latestRecordedDrawMatches.
  const latestRecordedPauseTrigger = (value: Value) => {
    const current = value.current,
      frames = value.frames,
      early = (s: Value) => s?.coherent && s.action === 12 && s.frame >= 0 && s.frame <= 6
    if (!early(current) || !Array.isArray(frames) || frames.length < 1 || frames.length > 64) return false
    const recorded = frames[frames.length - 1]
    return (
      !!early(recorded) &&
      recorded.paused === current.paused &&
      recorded.body?.profile === current.body?.profile &&
      recorded.body?.contentIdentity === current.body?.contentIdentity &&
      recorded.rawAid === current.rawAid &&
      recorded.pcHp === current.pcHp &&
      same(recorded.location, current.location)
    )
  }
  async function capture(file: string, phase: string, expected: (pose: Value) => boolean) {
    const before = await draw(),
      s = before.current
    check(
      latestRecordedDrawMatches(before, expected),
      'H capture has no matching actual postrender draw in its required phase',
    )
    const window = BrowserWindow.fromWebContents(contents)
    check(window && !window.isDestroyed() && captureGeometry, 'H capture window/geometry unavailable')
    const content = window!.getContentBounds(),
      display = electronScreen.getDisplayMatching(window!.getBounds()),
      geometry = captureGeometry!
    check(
      content.width === geometry.dipWidth &&
        content.height === geometry.dipHeight &&
        display.id === geometry.displayId &&
        display.scaleFactor === geometry.scaleFactor,
      'Native H DIP window/display changed before capture',
    )
    const image = await contents.capturePage(),
      nativeSize = image.getSize(),
      bytes = image.toPNG()
    check(
      bytes.length > 1024 &&
        bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' &&
        bytes.toString('ascii', 12, 16) === 'IHDR',
      'Native H screenshot is not a genuine PNG',
    )
    const size = { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
    check(
      size.width === geometry.pixelWidth && size.height === geometry.pixelHeight,
      'Native H PNG pixels differ from actual DIP bounds times display scale',
    )
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, bytes, { flag: 'wx' })
    const after = await draw()
    check(
      latestRecordedDrawMatches(after, expected) && same(simulation(after.current), simulation(s)),
      'Native H pose or actual postrender phase changed across screenshot capture',
    )
    const row = {
      path: file,
      bytes: bytes.length,
      sha256: sha(bytes),
      width: size.width,
      height: size.height,
      contentDip: { width: geometry.dipWidth, height: geometry.dipHeight },
      displayId: geometry.displayId,
      displayScaleFactor: geometry.scaleFactor,
      expectedPixels: { width: geometry.pixelWidth, height: geometry.pixelHeight },
      nativeImageSize: nativeSize,
      phase,
      renderPass: before.renderPasses,
      pose: s,
    }
    report.captures.push(row)
    return row
  }
  try {
    check(
      testInput && process.argv.includes('--smoke-source-npc-healing'),
      'H renderer requires dedicated flag and --show/native input',
    )
    check(checkpointPath && path.isAbsolute(checkpointPath), 'H needs Main isolated checkpoint path')
    check(
      screenshotPath &&
        path.isAbsolute(screenshotPath) &&
        path.extname(screenshotPath) === '.png' &&
        screenshotPath.startsWith(path.join(ROOT, 'local-data/test-results') + path.sep),
      'H needs fresh absolute PNG output',
    )
    const idlePng = screenshotPath!.replace(/\.png$/, '-idle.png'),
      restoredPng = screenshotPath!.replace(/\.png$/, '-restored-active.png'),
      savedImage = screenshotPath!.replace(/\.png$/, '.checkpoint.json'),
      activeImage = screenshotPath!.replace(/\.png$/, '.active.checkpoint.json'),
      restoredImage = screenshotPath!.replace(/\.png$/, '.active-restored.checkpoint.json')
    for (const f of [screenshotPath!, idlePng, restoredPng, savedImage, activeImage, restoredImage])
      check(!fs.existsSync(f), 'Native H output already exists')
    report.inputProof = proof()
    const seeded = expectedSeed()
    report.seed = {
      pin: seeded.pin,
      observation: seeded.observation,
      expectedFromAcceptedObservation: seeded.expected,
      actualLogicalStateObserved: false,
    }
    const window = BrowserWindow.fromWebContents(contents)
    check(window && !window.isDestroyed(), 'Native H window unavailable')
    const outer = window!.getBounds(),
      content = window!.getContentBounds(),
      display = electronScreen.getDisplayMatching(outer),
      area = display.workArea
    check(
      content.width === 1280 &&
        content.height === 900 &&
        outer.x >= area.x &&
        outer.y >= area.y &&
        outer.x + outer.width <= area.x + area.width &&
        outer.y + outer.height <= area.y + area.height,
      'H needs default visible1280x900 window',
    )
    check(Number.isFinite(display.scaleFactor) && display.scaleFactor > 0, 'Actual H display scale is invalid')
    captureGeometry = {
      dipWidth: content.width,
      dipHeight: content.height,
      scaleFactor: display.scaleFactor,
      displayId: display.id,
      pixelWidth: Math.round(content.width * display.scaleFactor),
      pixelHeight: Math.round(content.height * display.scaleFactor),
    }
    report.window = {
      outer,
      content,
      workArea: area,
      scaleFactor: display.scaleFactor,
      displayId: display.id,
      expectedPixels: { width: captureGeometry.pixelWidth, height: captureGeometry.pixelHeight },
    }
    await button('start-game')
    const initial = await waitFor(
      s => s.ready && !s.mapLoading && s.frameCount > 2 && s.map === MAP && s.ui.canvasVisible && s.ui.pauseEnabled,
      'H real Source client did not start',
      100000,
    )
    check(
      initial.authority.version === 24 && initial.player.hitPoints === 30 && initial.player.sourceDamage === 0,
      'H Source protocol/healthy seed differs',
    )
    report.initial = initial
    await pause(true)
    const oldEpoch = (await read()).authority.scriptEpoch
    await button('load-checkpoint')
    const loaded = await waitFor(
      s =>
        s.ready &&
        !s.mapLoading &&
        s.checkpoint?.status === 'completed' &&
        s.checkpoint.action === 'load' &&
        s.authority.scriptEpoch > oldEpoch,
      'Native H public Load did not install paid Save4',
      30000,
    )
    check(
      loaded.authority.paused &&
        same(loaded.player.location, [84149, 90208]) &&
        loaded.player.hitPoints === 30 &&
        loaded.player.sourceDamage === 0 &&
        loaded.body?.currentAid === seeded.expected.bodyAid,
      'Loaded H Source state differs',
    )
    session = {
      pid: loaded.session.pid,
      socketId: loaded.session.socketId,
      scriptEpoch: loaded.authority.scriptEpoch,
      mapEpoch: loaded.authority.mapEpoch,
    }
    check(
      session.pid > 0 && typeof session.socketId === 'string' && loaded.session.connected,
      'H has no real local authority',
    )
    report.loaded = loaded
    report.runtimeLimits = await evaluate(
      String.raw`(()=>{const fs=require('node:fs'),v8=require('node:v8'),read=file=>{const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const b=Buffer.alloc(65537);let n=0;while(n<b.length){const x=fs.readSync(fd,b,n,b.length-n,null);if(!x)break;n+=x}if(n>65536)throw Error('Native H limit read exceeded bounds');return b.toString('utf8',0,n)}finally{fs.closeSync(fd)}},limits=read('/proc/self/limits'),data=/^Max data size\s+(\d+)\s+(\d+)\s+bytes\s*$/m.exec(limits),core=/^Max core file size\s+(\d+)\s+(\d+)\s+bytes\s*$/m.exec(limits),stat=read('/proc/self/stat'),heap=v8.getHeapStatistics(),selected=values=>values.filter(v=>/^(?:--max[-_]old[-_]space[-_]size|--max[-_]semi[-_]space[-_]size|--js-flags)(?:=|$)/.test(v)).slice(0,16).map(v=>v.slice(0,1024)),nodeOptions=process.env.NODE_OPTIONS;return{role:'renderer',pid:process.pid,processGroup:Number(stat.slice(stat.lastIndexOf(')')+1).trim().split(/\s+/)[2]),heapLimitBytes:heap.heap_size_limit,totalHeapBytes:heap.total_heap_size,usedHeapBytes:heap.used_heap_size,dataSoftBytes:data?Number(data[1]):null,dataHardBytes:data?Number(data[2]):null,coreSoftBytes:core?Number(core[1]):null,coreHardBytes:core?Number(core[2]):null,nodeOptions:nodeOptions===undefined?null:nodeOptions.slice(0,512),nodeOptionsTruncated:typeof nodeOptions==='string'&&nodeOptions.length>512,selectedArgv:selected(process.argv),selectedExecArgv:selected(process.execArgv)}})()`,
    )
    observer = await attachSourceNpcHealingObserver(contents, { actorId: ACTOR, mapId: MAP, ...session }, deadline)
    await waitDraw(
      v => latestRecordedDrawMatches(v, s => s.action === 0),
      'Loaded Standing texture did not become a real on-screen draw',
      30000,
    )
    await pause(false)
    const point = await control('#conversation-target'),
      index = await evaluate(
        `(()=>{const e=document.querySelector('#conversation-target');return e&&e.options.length<=64?Array.from(e.options).findIndex(o=>o.value===${JSON.stringify(ACTOR)}):-1})()`,
      )
    check(point && Number.isInteger(index) && index >= 0, 'Native H select lacks Doc')
    const selectAtMs = Date.now() - started
    click(point)
    const keys = ['Home', ...Array.from({ length: index }, () => 'Down'), 'Enter', 'Escape']
    for (const key of keys) {
      contents.sendInputEvent({ type: 'keyDown', keyCode: key })
      contents.sendInputEvent({ type: 'keyUp', keyCode: key })
      await delay(25)
    }
    report.inputs.push({ action: 'select-Doc', kind: 'native-select', atMs: selectAtMs, index, keys, ...point })
    await waitFor(s => s.ui.selectedConversation === ACTOR, 'Native H select did not choose Doc', 5000)
    await button('begin-conversation')
    report.repeatedGreeting = await page('207', '205')
    await button('reply-conversation', '207')
    report.menu = await page('skill:10')
    await button('reply-conversation', 'skill:10')
    report.price = await page('yes')
    await button('reply-conversation', 'yes')
    await page('acknowledge')
    report.pauseTrigger = await waitDraw(
      v => latestRecordedPauseTrigger(v),
      'No actual coherent Pickpocket Pause-trigger draw',
      15000,
    )
    await pause(true)
    const frozen = await waitDraw(
      v => latestRecordedDrawMatches(v, s => s.paused && s.action === 12 && s.frame >= 1 && s.frame <= 6),
      'Native Pause missed the early H Sprite',
      3000,
    )
    report.screenshot = await capture(
      screenshotPath!,
      'native-paused-H-frame',
      s => s.paused && s.action === 12 && s.frame >= 1 && s.frame <= 6,
    )
    report.screenshotPath = path.resolve(screenshotPath!)
    await delay(200)
    const still = await draw()
    check(
      latestRecordedDrawMatches(still, s => s.paused && s.action === 12 && s.frame >= 1 && s.frame <= 6) &&
        same(simulation(still.current), simulation(frozen.current)),
      'Paused H body advanced',
    )
    report.pausedDraw = frozen.current
    await button('close-conversation')
    await waitFor(
      s => s.conversation?.status === 'closed',
      'Native Close while paused at paid H acknowledgement did not close',
      20000,
    )

    await save('Native active-H public Save failed')
    const active = checkpoint(checkpointPath!)
    check(
      active.pcGold === 200 &&
        active.npcGold === 200 &&
        active.uses.kits.length === 1 &&
        active.uses.kits[0].usageCountRemaining === 9,
      'Pre-effect public Save did not preserve actual paid fee100 and canonical kit9',
    )
    check(
      active.queueCell?.state?.active === true &&
        active.scheduler.cells.length === 1 &&
        active.scheduler.phase === 'idle' &&
        active.scheduler.inFlight === null,
      'Public active Save lacks the genuine scheduled H/common216 cell',
    )
    check(
      active.bodyAid === frozen.current.body.currentAid &&
        ((active.bodyAid >>> 6) & 31) === 12 &&
        ((active.bodyAid >>> 14) & 31) >= 1 &&
        ((active.bodyAid >>> 14) & 31) <= 6,
      'Saved active AID differs from the actual paused early-H draw',
    )
    fs.copyFileSync(checkpointPath!, activeImage, fs.constants.COPYFILE_EXCL)
    fs.chmodSync(activeImage, 0o600)
    check(input(activeImage, 32 * 1024 * 1024).pin.sha256 === active.pin.sha256, 'Copied active checkpoint differs')
    report.activeSave = { ...active, preserved: input(activeImage, 32 * 1024 * 1024).pin }
    const oldSession = session!,
      oldPaused = await read()
    check(oldSession && oldPaused.authority.paused, 'Active Load needs the actual paused authority session')
    report.beforeActiveLoadDraw = await observer.dispose()
    observer = undefined
    check(
      report.beforeActiveLoadDraw.detached && same(report.beforeActiveLoadDraw.errors, []),
      'Old actual H observer did not detach before Load',
    )
    // A public Load legitimately changes script epoch. Suspend only this old
    // observer/session guard before the native command, then bind fresh reality.
    session = undefined
    await button('load-checkpoint')
    const activeLoaded = await waitFor(
      s =>
        s.ready &&
        !s.mapLoading &&
        s.checkpoint?.status === 'completed' &&
        s.checkpoint.action === 'load' &&
        s.authority.scriptEpoch > oldSession.scriptEpoch,
      'Native active-H public Load did not install the saved continuation',
      30000,
    )
    check(
      activeLoaded.map === MAP &&
        activeLoaded.authority.version === 24 &&
        activeLoaded.authority.paused &&
        activeLoaded.session.connected &&
        activeLoaded.session.pid === oldSession.pid &&
        same(activeLoaded.player.location, [84149, 90208]) &&
        activeLoaded.player.hitPoints === 30 &&
        activeLoaded.player.sourceDamage === 0 &&
        same(activeLoaded.body, oldPaused.body),
      'Public active Load differs from the saved paused Source body/HP/position',
    )
    session = {
      pid: activeLoaded.session.pid,
      socketId: activeLoaded.session.socketId,
      scriptEpoch: activeLoaded.authority.scriptEpoch,
      mapEpoch: activeLoaded.authority.mapEpoch,
    }
    check(
      typeof session.socketId === 'string' &&
        session.socketId.length > 0 &&
        Number.isInteger(session.scriptEpoch) &&
        Number.isInteger(session.mapEpoch),
      'Restored H has no actual session epochs',
    )
    report.activeLoad = activeLoaded
    observer = await attachSourceNpcHealingObserver(contents, { actorId: ACTOR, mapId: MAP, ...session }, deadline)
    const restoredFrozen = await waitDraw(
      v =>
        latestRecordedDrawMatches(v, s => s.paused && s.action === 12 && s.frame >= 1 && s.frame <= 6) &&
        same(simulation(v.current), simulation(frozen.current)),
      'Restored active H did not become the exact actual paused postrender body',
      30000,
    )
    report.restoredCapture = await capture(
      restoredPng,
      'native-paused-restored-active-H',
      s => s.paused && s.action === 12 && s.frame >= 1 && s.frame <= 6,
    )
    await save('Native restored active-H roundtrip Save failed')
    const roundtrip = checkpoint(checkpointPath!)
    check(
      same(roundtrip.canonical, active.canonical) &&
        roundtrip.bodyAid === active.bodyAid &&
        roundtrip.pcGold === 200 &&
        roundtrip.npcGold === 200 &&
        same(roundtrip.uses, active.uses) &&
        roundtrip.observedRng === active.observedRng &&
        roundtrip.scriptClockMs === active.scriptClockMs &&
        same(roundtrip.scheduler, active.scheduler),
      'Real restored public Save did not preserve exact H/216/RNG/clock/Gold/uses state',
    )
    fs.copyFileSync(checkpointPath!, restoredImage, fs.constants.COPYFILE_EXCL)
    fs.chmodSync(restoredImage, 0o600)
    check(
      input(restoredImage, 32 * 1024 * 1024).pin.sha256 === roundtrip.pin.sha256 &&
        input(activeImage, 32 * 1024 * 1024).pin.sha256 === active.pin.sha256,
      'Preserved active/roundtrip checkpoint changed',
    )
    report.activeRoundtrip = {
      ...roundtrip,
      preserved: input(restoredImage, 32 * 1024 * 1024).pin,
      exactCanonicalState: true,
    }
    await pause(false)
    const actionEvidence = await waitDraw(
      v =>
        v.frames.some(
          (f: Value) =>
            f.coherent &&
            !f.paused &&
            f.action === 12 &&
            f.frame === 8 &&
            f.receivedAt > restoredFrozen.current.receivedAt,
        ),
      'No actual on-screen Pickpocket action-frame8 draw after Resume',
      15000,
    )
    report.actionDraw = actionEvidence.frames.find(
      (f: Value) =>
        f.coherent && !f.paused && f.action === 12 && f.frame === 8 && f.receivedAt > restoredFrozen.current.receivedAt,
    )
    report.actionEvidenceScope =
      'Actual bound new-epoch main-stage postrender frame8 row after public active Save/Load, exact paused restored H and Resume; no unpaused frame8 PNG produced or claimed.'
    await waitDraw(
      v =>
        latestRecordedDrawMatches(v, s => s.action === 0 && s.frame === 0) &&
        v.frames.some((f: Value) => f.coherent && f.action === 12 && f.frame === 8),
      'Public H did not render cleanup Standing',
      15000,
    )
    await pause(true)
    await waitDraw(
      v => latestRecordedDrawMatches(v, s => s.paused && s.action === 0 && s.frame === 0),
      'Paused Standing did not reach actual postrender',
      3000,
    )
    report.idleCapture = await capture(
      idlePng,
      'post-H-native-paused-Standing',
      s => s.paused && s.action === 0 && s.frame === 0,
    )
    await save('Native post-H public Save failed')
    const final = checkpoint(checkpointPath!)
    check(final.pcGold === 200 && final.npcGold === 200, 'Repeated native H did not settle actual fee100')
    check(
      final.uses.kits.length === 1 && final.uses.kits[0].usageCountRemaining === 8,
      'Repeated H did not charge canonical9→8',
    )
    check(
      final.scheduler.phase === 'idle' &&
        final.scheduler.cells.length === 0 &&
        final.scheduler.main.length === 0 &&
        final.scheduler.pending.length === 0 &&
        final.scheduler.inFlight === null,
      'Post-H save is not genuine empty idle',
    )
    check(
      ((final.bodyAid >>> 6) & 31) === 0 && ((final.bodyAid >>> 14) & 31) === 0,
      'Post-H saved body is not Standing0',
    )
    fs.copyFileSync(checkpointPath!, savedImage, fs.constants.COPYFILE_EXCL)
    fs.chmodSync(savedImage, 0o600)
    check(input(savedImage, 32 * 1024 * 1024).pin.sha256 === final.pin.sha256, 'Copied final checkpoint differs')
    const state = await read()
    check(state.player.hitPoints === 30 && state.player.sourceDamage === 0, 'Healthy visual slice changed HP')
    report.final = {
      retainedActiveLoadObserved: true,
      exactCanonicalRoundtrip: true,
      pcHp: 30,
      hpGainObserved: false,
      pcGold: 200,
      npcGold: 200,
      canonicalUses: 8,
      fee: 100,
      checkpoint: input(savedImage, 32 * 1024 * 1024).pin,
      observedRng: final.observedRng,
      rollExpectationClaim: false,
      body: state.body,
    }
    report.drawObservation = await observer.dispose()
    observer = undefined
    check(
      report.drawObservation.detached &&
        same(report.drawObservation.errors, []) &&
        report.drawObservation.renderPasses > 0,
      'H draw observer did not close',
    )
    check(same(proof(), report.inputProof), 'Native H inputs changed')
    report.ok = true
    report.elapsedMs = Date.now() - started
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    report.last = last ?? null
    report.elapsedMs = Date.now() - started
  } finally {
    if (observer)
      try {
        report.drawObservation = await observer.dispose()
      } catch (error) {
        report.cleanupError = error instanceof Error ? error.message : String(error)
      }
  }
  return report
}
module.exports = { runSourceNpcHealingSmoke }
export type {}
