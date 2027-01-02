// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const { BrowserWindow, screen: electronScreen } = require('electron') as typeof import('electron')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  screenshotPath?: string
  checkpointPath?: string
  checkpointExercise?: boolean
}
const MAP = 'Arcanum1-024-fixed'
const DOOR =
  MAP + '/Sector/1315/1409/Portal/static-b89ac203af28a701a648f7305fe2e6d7a9c5ffb555752e02bdba06ef168dd432.json'
const CLIP = 'Critter/Human/Male/Underwear/None/Unarmed/'
const DIRECTIONS = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

/** One optional Source7 native-input witness. Replica/path/art reads never set
 * actors, clips, source words, obstacles, simulation clocks or checkpoint data.
 * Walk Use is explicit through the genuine source Portal input; moving saves,
 * original raster fidelity and Wine remain outside this scope. */
async function runSourcePcApproachSmoke(
  contents: WebContents,
  {
    timeout = 179000,
    testInput = false,
    moduleId,
    screenshotPath,
    checkpointPath,
    checkpointExercise = false,
  }: Options = {},
) {
  const gait = 'walk',
    gaitName = 'Walk'
  const started = Date.now(),
    report: Record<string, RendererValue> = {
      ok: false,
      scenario: 'selected-source-pc16086-native-door-approach',
      gait,
      inputs: [],
      samples: [],
      nativeInputRequested: testInput,
      scope:
        'One real Source7 local server from unchanged spawn; native source Portal click approaches with Walk, Pause/Resume and centered same-Use completion, then native Show panels and near door toggles at unchanged1280x900. Native Hide exposes the Door without resizing/panning. No container/dialogue native claim, moving checkpoint, synthetic state/clock, original raster or Wine acceptance.' +
        (checkpointExercise
          ? ' Optional native paused centered-idle Save/Load exercise follows the original near Door checks.'
          : ' No checkpoint exercise.'),
    }
  let checkpointLoadEpoch: number | undefined
  let last: RendererValue, session: { pid: number; socketId: string; scriptEpoch: number; mapEpoch: number } | undefined
  const check = (value: unknown, message: string): void => {
    if (!value) throw new Error(message)
  }
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  async function evaluate(source: string): Promise<RendererValue> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('Source PC Walk renderer read exceeded its time limit')),
            Math.max(1, started + timeout - Date.now()),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  // These are selected input witnesses, not a replacement for the Root launcher's
  // complete Source7 census. The genuine engine performs full clip admission.
  function inputFile(file: string, maximum: number) {
    const fd = fs.openSync(file, 'r')
    try {
      const before = fs.fstatSync(fd)
      check(
        before.isFile() && before.size > 0 && before.size <= maximum,
        'Selected Source7 proof is not a bounded regular file',
      )
      const buffer = Buffer.alloc(before.size + 1)
      let count = 0
      while (count < buffer.length) {
        const size = fs.readSync(fd, buffer, count, buffer.length - count, count)
        if (!size) break
        count += size
      }
      check(count === before.size, 'Selected Source7 proof size changed')
      for (const after of [fs.fstatSync(fd), fs.statSync(file)])
        check(
          same(
            [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
            [after.dev, after.ino, after.size, after.mtimeMs, after.ctimeMs],
          ),
          'Selected Source7 proof changed during its read',
        )
      return { path: file, bytes: count, sha256: digest(buffer.subarray(0, count)) }
    } finally {
      fs.closeSync(fd)
    }
  }
  function captureInputs() {
    const root = path.resolve(__dirname, '../..'),
      stage = path.join(root, 'local-data/workshops/source-salve-17190-attempt7'),
      data = path.join(stage, 'data')
    check(!moduleId && !process.env.OPENARCANUM_MODULE, 'Source PC Walk must not run an owned module')
    check(
      process.env.OPENARCANUM_DATA_PATH && path.resolve(root, process.env.OPENARCANUM_DATA_PATH) === data,
      'Source PC Walk needs the exact separately staged Source7 data',
    )
    check(process.env.OPENARCANUM_DEVELOPMENT_MAP === MAP, 'Source PC Walk requires the original Source7 map')
    const manifest = path.join(data, 'scripts/arcanum/manifest.json')
    check(
      process.env.OPENARCANUM_SCRIPT_MANIFEST &&
        path.resolve(root, process.env.OPENARCANUM_SCRIPT_MANIFEST) === manifest,
      'Source PC Walk requires Source7 declared scripts, not a different live module',
    )
    const rows = [
      inputFile(path.join(stage, 'staging-report.json'), 6 * 1024 * 1024),
      inputFile(path.join(data, 'rules/OriginalPcMotion.json'), 65536),
      inputFile(manifest, 2 * 1024 * 1024),
    ]
    check(
      rows[0]!.bytes === 5753420 &&
        rows[0]!.sha256 === '4133fab1fd1ee50c1a6489b818392ebeaa0baaad2aee06ff65e426790d2ce506',
      'Source7 staging proof changed',
    )
    check(
      rows[1]!.bytes === 9173 && rows[1]!.sha256 === '613fd10c0a819b4224dffedd05be8d3f691698f32a67747e9d1c70b40ded5a37',
      'Source7 native clip declaration changed',
    )
    check(
      rows[2]!.bytes === 1008720 &&
        rows[2]!.sha256 === '4b7951d1bac375f18fbda2cc6609611e4a1ce0ebafe11f623c00a09890022f2d',
      'Source7 declared script manifest changed',
    )
    return rows
  }
  async function read() {
    last = await evaluate(`(()=>{const c=globalThis.AGate?._engine?.client,p=c?.player,a=c?.authorityState,
      actor=a?.actors.find(row=>row.id===p?.id),v=p?.visual?.classes?.current,s=v?.sprite,iso=s?.iso,canvas=document.querySelector('#render2d'),
      bounds=iso?.getBounds(),screen=c?.scene?.pixi?.screen,pose=actor?.sourcePose,
      expected=pose&&iso?.projector.project({x:actor.location[0]*40,y:actor.location[1]*40,z:iso.isoZ||0},{x:pose.screenOffset[0],y:pose.screenOffset[1]});
      let attached=false,effectiveVisible=true,effectiveAlpha=1;for(let node=iso;node;node=node.parent){effectiveVisible=effectiveVisible&&node.visible&&node.renderable;effectiveAlpha*=node.alpha;if(node===c?.scene?.pixi?.stage){attached=true;break}}
      const door=a?.doors?.find(row=>row.id===${JSON.stringify(DOOR)});
      const sheet=s?.stages&&!s.loading?s.spritesheet:null,texture=sheet?.getTextureByIndex(pose?.animation?.frame??0),keys=s?.generateKeys(),
        canvasBounds=canvas?.getBoundingClientRect(),canvasStyle=canvas&&getComputedStyle(canvas),pauseButton=document.querySelector('[data-action="toggle-pause"]'),movementSelect=document.querySelector('#movement-mode'),
        panelsToggle=document.querySelector('[data-action="toggle-interaction-panels"]'),panelsStack=document.querySelector('[data-interaction-stack]');
      return{error:document.querySelector('[role="alert"]')?.textContent?.trim()||c?.runtimeError||c?.scene?.error||null,
        ready:!!c?.ready,running:!!c?.ready&&!c?.scene?.stopped,frameCount:c?.scene?.frameCount??0,map:c?.map?.id??null,mapLoading:!!c?.mapLoading,
        session:{pid:c?.options?.authoritySession?.pid??null,socketId:c?.authority?.socket?.id??null,connected:!!c?.authority?.socket?.connected},
        authority:{protocolVersion:a?.version,movementModes:a?.movementModes??null,scriptEpoch:a?.scriptEpoch,mapEpoch:a?.mapEpoch,serverTime:a?.serverTime,paused:a?.pause?.paused,
          pauseSupported:a?.pause?.supported,checkpointSupported:a?.checkpoint?.supported,checkpoint:a?.checkpoint?{...a.checkpoint}:null,animationMs:a?.originalOverlays?.animationMs??null,
          lastCommand:actor?.lastCommand?{id:actor.lastCommand.id,type:actor.lastCommand.type??null,targetId:actor.lastCommand.targetId??null,status:actor.lastCommand.status,code:actor.lastCommand.code??null,result:actor.lastCommand.result?{targetId:actor.lastCommand.result.targetId,open:actor.lastCommand.result.open??null,kind:actor.lastCommand.result.kind??null,savedAt:actor.lastCommand.result.savedAt??null}:null}:null},
        player:p?{id:p.id,prototype:p.base.prototype,location:[p.base.location.x,p.base.location.y],
          replicaLocation:actor?.location??null,movement:actor?.movement??null,sourcePose:pose??null,localMovementPending:!!c.movement||!!c.preparingMovement,
          tileRegistered:p.map.getTile(p.base.location.x,p.base.location.y)?.Pc?.[p.id]===p,
          sectorRegistered:p.map.getSectorFromLocation(p.base.location)?.entities.get(p.id)===p,
          visual:v?{type:v.type,rawId:v.rawId,resourcePath:v.resourcePath??null,animation:v.animation}:null,
          artwork:s?{path:s.path,loading:!!s.loading,frame:s.frame,direction:s.stage,palette:s.variant,totalFrames:sheet?.totalFrames??0,
            stageKey:keys?.stageKey,frameKey:keys?.frameKey,width:iso?.texture?.frame?.width??0,height:iso?.texture?.frame?.height??0,
            attached,visible:!!iso?.visible,effectiveVisible,effectiveAlpha,
            textureMatchesFrame:!!texture&&iso.texture===texture,bounds:bounds?{x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height}:null,
            screen:screen?{width:screen.width,height:screen.height}:null,screenPosition:iso?[iso.x,iso.y]:null,
            expectedScreenPosition:expected?[Math.round(expected.x),Math.round(expected.y)]:null,
            onScreen:!!bounds&&!!screen&&bounds.width>0&&bounds.height>0&&bounds.x+bounds.width>0&&bounds.y+bounds.height>0&&bounds.x<screen.width&&bounds.y<screen.height}:null}:null,
        door:door?{id:door.id,location:door.location,open:door.open}:null,
        interaction:c?.interactionState?{targetId:c.interactionState.targetId,status:c.interactionState.status,kind:c.interactionState.kind,open:c.interactionState.open??null}:null,
        checkpoint:c?.checkpointState?{...c.checkpointState,pending:!!c.checkpointRequest||!!c.checkpointPending}:null,
         acceptedPath:Array.isArray(c?.authorityLastPath)&&c.authorityLastPath.length<=128?c.authorityLastPath.map(point=>[...point]):null,
        ui:{panels:panelsToggle&&panelsStack?{hidden:panelsStack.hidden,expanded:panelsToggle.getAttribute('aria-expanded'),label:panelsToggle.textContent?.trim(),
          controlsMatch:panelsToggle.getAttribute('aria-controls')===panelsStack.id,toggleAvailable:panelsToggle.isConnected&&!panelsToggle.disabled}:null,doorSelect:document.querySelector('#door-target')?{value:document.querySelector('#door-target').value,disabled:document.querySelector('#door-target').disabled}:null,movementPreference:c?.movementModeState?.selected??null,movementModes:c?.movementModeState?.modes??null,
          movementSelect:movementSelect?{value:movementSelect.value,disabled:movementSelect.disabled,options:Array.from(movementSelect.options).map(option=>option.value)}:null,
          pausePressed:pauseButton?.getAttribute('aria-pressed'),pauseEnabled:!!pauseButton&&pauseButton.isConnected&&!pauseButton.disabled,
          pauseBusy:c?.pauseState?.status==='pending',checkpointStatus:document.querySelector('[data-checkpoint-status]')?.getAttribute('data-checkpoint-status')??null,checkpointControls:document.querySelectorAll('[data-action="save-checkpoint"],[data-action="load-checkpoint"],[data-action="load-combat-checkpoint"],[data-action="load-creation-checkpoint"]').length,
          canvas:!!canvas,canvasVisible:!!canvas&&!canvas.hidden&&canvasBounds.width>0&&canvasBounds.height>0&&canvasStyle.display!=='none'&&canvasStyle.visibility!=='hidden',
          startupStatus:document.querySelector('[data-runtime-status]')?.getAttribute('data-runtime-status')??null}}})()`)
    if (session && last.ready) {
      check(
        last.session.connected && last.session.pid === session.pid && last.session.socketId === session.socketId,
        'Source PC Walk authority restarted or reconnected',
      )
      check(
        (last.authority.scriptEpoch === session.scriptEpoch ||
          (checkpointExercise &&
            checkpointLoadEpoch !== undefined &&
            last.authority.scriptEpoch === checkpointLoadEpoch)) &&
          last.authority.mapEpoch === session.mapEpoch,
        'Source PC Walk changed script/map epoch outside its exact checkpoint Load',
      )
    }
    return last
  }
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string, maximum = 30000) {
    console.log(`OPENARCANUM_SOURCE_PC_WALK_STEP ${message}`)
    const end = Math.min(started + timeout, Date.now() + maximum)
    while (Date.now() < end) {
      const state = await read()
      check(!state.error, state.error)
      if (predicate(state)) return state
      await delay(20)
    }
    throw new Error(message)
  }
  function click(point: { x: number; y: number }) {
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function button(action: string) {
    const end = Math.min(started + timeout, Date.now() + 5000)
    let point: RendererValue
    do {
      point =
        await evaluate(`(async()=>{const b=document.querySelector('[data-action='+${JSON.stringify(action)}+']');if(!b||b.disabled)return null;
        b.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
        const r=b.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
        return b.isConnected&&!b.disabled&&r.width&&r.height&&document.elementFromPoint(x,y)===b?{x,y}:null})()`)
      if (point) break
      await delay(20)
    } while (Date.now() < end)
    check(point, `Native ${action} control is unavailable`)
    report.inputs.push({ action, kind: 'native-button', ...point })
    click(point)
  }
  const motionKey = (state: RendererValue) => ({
    location: state.player.location,
    sourcePose: state.player.sourcePose,
    animationMs: state.authority.animationMs,
    lastCommand: state.authority.lastCommand,
  })
  const panelStateKey = (state: RendererValue) => ({
    location: state.player.location,
    sourcePose: state.player.sourcePose,
    lastCommand: state.authority.lastCommand,
    door: state.door,
    interaction: state.interaction,
    selectedDoor: state.ui.doorSelect?.value ?? null,
  })
  const coherent = (state: RendererValue) => {
    const p = state.player,
      art = p?.artwork,
      pose = p?.sourcePose
    return (
      !!pose &&
      !!art &&
      !art.loading &&
      art.path === CLIP + (pose.animation ? gaitName : 'Stand') &&
      art.textureMatchesFrame &&
      art.frame === (pose.animation?.frame ?? 0) &&
      art.direction === DIRECTIONS[pose.direction] &&
      same(art.screenPosition, art.expectedScreenPosition)
    )
  }
  function checkPose(state: RendererValue, animation: 'walk' | 'run' | null) {
    const p = state.player,
      art = p?.artwork,
      pose = p?.sourcePose
    check(
      p?.id === '0' &&
        p.prototype === 16086 &&
        p.movement === null &&
        pose &&
        (pose.animation?.mode ?? null) === animation,
      'Source PC Walk pose/profile or competing movement changed',
    )
    check(
      same(p.location, p.replicaLocation) && p.tileRegistered && p.sectorRegistered,
      'Source PC Walk logical occupancy is stale',
    )
    check(
      p.visual?.type === 'Critter' && p.visual.rawId === 0x28002000 && p.visual.resourcePath === null,
      'Source PC Walk lost its immutable dynamic Critter provenance',
    )
    check(
      art &&
        !art.loading &&
        art.path === CLIP + (animation ? gaitName : 'Stand') &&
        art.totalFrames === (animation ? 10 : 1) &&
        art.width > 0 &&
        art.height > 0 &&
        art.textureMatchesFrame,
      'Source PC Walk is not using the admitted live atlas texture',
    )
    check(
      art.direction === DIRECTIONS[pose.direction] &&
        art.frame === (pose.animation?.frame ?? 0) &&
        art.stageKey === art.path + '/' + art.palette + '/' + art.direction &&
        art.frameKey === art.stageKey + '/' + art.frame,
      'Source PC Walk artwork selectors differ from the authoritative frame/direction',
    )
    check(
      same(art.screenPosition, art.expectedScreenPosition),
      'Source PC Walk native offset was extrapolated or applied twice',
    )
    check(
      art.attached && art.visible && art.effectiveVisible && art.effectiveAlpha > 0 && art.onScreen,
      'Source PC Walk sprite is not visible on the native canvas',
    )
  }
  try {
    check(
      !process.env.OPENARCANUM_SOURCE_PC_GAIT || process.env.OPENARCANUM_SOURCE_PC_GAIT === 'walk',
      'Native Use approach cannot request Run',
    )
    check(testInput, 'Source PC Walk smoke requires --show and actual native mouse input')
    check(typeof checkpointExercise === 'boolean', 'Checkpoint exercise option must be boolean')
    if (checkpointExercise)
      check(
        typeof checkpointPath === 'string' && path.isAbsolute(checkpointPath) && !fs.existsSync(checkpointPath),
        'Native checkpoint exercise requires its fresh isolated Main checkpoint path',
      )
    check(
      screenshotPath && path.extname(screenshotPath).toLowerCase() === '.png',
      'Source PC Walk smoke requires a PNG screenshot path',
    )
    report.inputProof = captureInputs()
    // Read the ordinary default window; this witness never resizes or pans it.
    const window = BrowserWindow.fromWebContents(contents)
    if (!window || window.isDestroyed()) throw new Error('Native approach window is unavailable')
    const rect = (r: { x: number; y: number; width: number; height: number }) => ({
        x: r.x,
        y: r.y,
        width: r.width,
        height: r.height,
      }),
      contained = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ) =>
        a.width > 0 &&
        a.height > 0 &&
        a.x >= b.x &&
        a.y >= b.y &&
        a.x + a.width <= b.x + b.width &&
        a.y + a.height <= b.y + b.height,
      beforeWindow = { outer: rect(window.getBounds()), content: rect(window.getContentBounds()) },
      display = electronScreen.getDisplayMatching(beforeWindow.outer),
      workArea = rect(display.workArea),
      afterWindow = beforeWindow,
      viewport =
        await evaluate(`(async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
        const start=document.querySelector('[data-action="start-game"]');return{width:innerWidth,height:innerHeight,devicePixelRatio,
          startAvailable:!!start&&start.isConnected&&!start.disabled,gameReady:!!globalThis.AGate?._engine?.client?.ready}})()`)
    report.windowGeometry = {
      kind: 'unchanged-default-1280x900-before-start',
      display: { id: display.id, scaleFactor: display.scaleFactor, bounds: rect(display.bounds), workArea },
      before: beforeWindow,
      after: { ...afterWindow, displayId: display.id, workArea, viewport },
    }
    check(
      beforeWindow.content.width === 1280 &&
        beforeWindow.content.height === 900 &&
        contained(beforeWindow.outer, workArea) &&
        contained(beforeWindow.content, beforeWindow.outer) &&
        viewport.width === 1280 &&
        viewport.height === 900 &&
        viewport.startAvailable === true &&
        viewport.gameReady === false,
      'Native HUD pilot requires the unchanged default1280x900 content window inside the actual display work area',
    )
    await button('start-game')
    const initial = await waitFor(
      s => {
        const replicaReady =
          s.ready &&
          s.running &&
          !s.mapLoading &&
          s.frameCount > 2 &&
          s.map === MAP &&
          s.player?.sourcePose?.animation === null &&
          coherent(s)
        if (!replicaReady) return false
        if (!session) {
          check(
            Number.isSafeInteger(s.session.pid) &&
              s.session.pid > 0 &&
              typeof s.session.socketId === 'string' &&
              s.session.connected,
            'Source PC Walk has no actual local authority',
          )
          session = {
            pid: s.session.pid,
            socketId: s.session.socketId,
            scriptEpoch: s.authority.scriptEpoch,
            mapEpoch: s.authority.mapEpoch,
          }
          report.replicaReady = s
        }
        // startOffline exposes the genuine renderer before startLocalAuthority's
        // private views finish. Ember reveals the canvas/control only after that
        // full createClient promise resolves; wait instead of stopping it early.
        return s.ui.canvasVisible && s.ui.pauseEnabled && s.ui.pausePressed === 'false' && !s.ui.pauseBusy
      },
      'Source7 completed game UI did not expose its visible canvas and enabled Pause after authoritative Stand',
      100000,
    )
    check(
      initial.authority.protocolVersion === 24 &&
        initial.authority.pauseSupported === true &&
        initial.authority.paused === false &&
        initial.authority.checkpointSupported === true &&
        initial.ui.checkpointControls === 2,
      'Source PC Walk public capability/pause/protocol contract changed',
    )
    check(
      Number.isSafeInteger(initial.session.pid) &&
        initial.session.pid > 0 &&
        typeof initial.session.socketId === 'string' &&
        initial.session.connected,
      'Source PC Walk has no actual local authority',
    )
    session = {
      pid: initial.session.pid,
      socketId: initial.session.socketId,
      scriptEpoch: initial.authority.scriptEpoch,
      mapEpoch: initial.authority.mapEpoch,
    }
    check(
      same(initial.authority.movementModes, ['walk', 'run']) &&
        same(initial.ui.movementModes, ['walk', 'run']) &&
        same(initial.ui.movementSelect?.options, ['walk', 'run']) &&
        !initial.ui.movementSelect.disabled &&
        initial.ui.movementSelect.value === 'walk' &&
        initial.ui.movementPreference === 'walk',
      'Source PC motion UI must start with the genuine capability and default Walk preference',
    )
    checkPose(initial, null)
    report.initial = initial
    // Read builtins in this actual game renderer once, after completed UI startup.
    // This neither serializes game functions nor changes simulation/actor state.
    report.runtimeLimits =
      await evaluate(`(()=>{const fs=require('node:fs'),v8=require('node:v8'),read=(file,maximum=65536)=>{
      const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const buffer=Buffer.alloc(maximum+1);let count=0;
        while(count<buffer.length){const size=fs.readSync(fd,buffer,count,buffer.length-count,null);if(!size)break;count+=size}
        if(count>maximum)throw Error('Source PC Walk kernel cap observation exceeded its bound');return buffer.subarray(0,count).toString('utf8')
      }finally{fs.closeSync(fd)}};
      const limits=read('/proc/self/limits'),data=/^Max data size\\s+(\\d+)\\s+(\\d+)\\s+bytes\\s*$/m.exec(limits),
        core=/^Max core file size\\s+(\\d+)\\s+(\\d+)\\s+bytes\\s*$/m.exec(limits),stat=read('/proc/self/stat',4096),heap=v8.getHeapStatistics(),nodeOptions=process.env.NODE_OPTIONS,
        selected=values=>values.filter(value=>/^(?:--max[-_]old[-_]space[-_]size|--max[-_]semi[-_]space[-_]size|--js-flags)(?:=|$)/.test(value)).slice(0,16).map(value=>value.slice(0,1024));
      return{role:'renderer',pid:process.pid,processGroup:Number(stat.slice(stat.lastIndexOf(')')+1).trim().split(/\\s+/)[2]),
        heapLimitBytes:heap.heap_size_limit,totalHeapBytes:heap.total_heap_size,usedHeapBytes:heap.used_heap_size,
        dataSoftBytes:data?Number(data[1]):null,dataHardBytes:data?Number(data[2]):null,coreSoftBytes:core?Number(core[1]):null,coreHardBytes:core?Number(core[2]):null,
        nodeOptions:nodeOptions===undefined?null:nodeOptions.slice(0,512),nodeOptionsTruncated:typeof nodeOptions==='string'&&nodeOptions.length>512,
        selectedArgv:selected(process.argv),selectedExecArgv:selected(process.execArgv)}})()`)
    check(
      same(initial.player.location, [84191, 90237]),
      'Source door approach must start at the unchanged Source7 spawn',
    )
    check(
      initial.door?.id === DOOR && same(initial.door.location, [84196, 90234]) && initial.door.open === false,
      'Selected genuine Source7 door is not initially closed at its source location',
    )
    check(
      initial.ui.panels?.hidden === false &&
        initial.ui.panels.expanded === 'true' &&
        initial.ui.panels.label === 'Hide panels' &&
        initial.ui.panels.controlsMatch &&
        initial.ui.panels.toggleAvailable,
      'Default action panels must expose their real Hide control',
    )
    const beforeHide = panelStateKey(initial)
    await button('toggle-interaction-panels')
    const hidden = await waitFor(
      s =>
        s.ui.panels?.hidden === true &&
        s.ui.panels.expanded === 'false' &&
        s.ui.panels.label === 'Show panels' &&
        s.ui.panels.controlsMatch &&
        s.ui.panels.toggleAvailable,
      'Native Hide panels did not expose the map without removing its disclosure control',
      5000,
    )
    checkPose(hidden, null)
    check(
      same(panelStateKey(hidden), beforeHide),
      'Hide panels changed the actor, pending command, target selection or Door state',
    )
    report.panelsHidden = hidden
    // Select an actual unobscured source Portal sprite hit. Read-only projection
    // and hit tests never move the camera/player or dispatch a trusted command.
    const selection =
      await evaluate(`(async()=>{const c=globalThis.AGate._engine.client,canvas=document.querySelector('#render2d'),target=c.getInteractionTarget(${JSON.stringify(DOOR)}),
      diagnostic={stage:'target',targetId:${JSON.stringify(DOOR)},targetKind:target?.kind??null,targetUsable:target?.usable??null,canvasPresent:!!canvas,samples:[],ancestors:[]};
      const result=(hit=null,reason='unavailable')=>({hit,diagnostic:{...diagnostic,reason}}),text=value=>typeof value==='string'?value.slice(0,256):null,
        rectangle=r=>({x:r.x,y:r.y,width:r.width,height:r.height});
      if(target?.kind!=='door'||!canvas)return result(null,'target-or-canvas-unavailable');
      let entity=null,count=0;for(const value of c.world.entityManager.entities.values()){if(++count>4096)throw Error('Bounded door entity lookup exceeded');if(value.sourcePath===${JSON.stringify(DOOR)}){entity=value;break}}
      diagnostic.stage='sprite';diagnostic.entitiesVisited=count;diagnostic.entity=entity?{id:text(entity.id),sourcePath:text(entity.sourcePath),type:text(entity.base?.type),location:[entity.base.location.x,entity.base.location.y]}:null;
      const sprite=entity?.visual?.classes?.current?.sprite,iso=sprite?.iso;
      diagnostic.sprite=sprite?{path:text(sprite.path),loading:!!sprite.loading,frame:sprite.frame,stage:text(sprite.stage),hasIso:!!iso}:null;
      if(!entity)return result(null,'source-entity-unavailable');if(!iso||sprite.loading)return result(null,!iso?'source-iso-unavailable':'source-sprite-loading');
      canvas.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
      const b=iso.getBounds(),r=canvas.getBoundingClientRect(),screen=c.scene.pixi.screen,boundary=new c.scene.pixi.renderer.events.rootBoundary.constructor(c.scene.pixi.stage);
      diagnostic.stage='samples';diagnostic.bounds=rectangle(b);diagnostic.canvas=rectangle(r);diagnostic.screen={width:screen.width,height:screen.height};diagnostic.viewport={width:innerWidth,height:innerHeight,devicePixelRatio};
      diagnostic.texture={frame:rectangle(iso.texture.frame),orig:rectangle(iso.texture.orig),anchor:[iso.anchor.x,iso.anchor.y],scale:[iso.scale.x,iso.scale.y],eventMode:text(iso.eventMode),hasHitArea:typeof iso.hitArea?.contains==='function'};
      for(let node=iso,steps=0;node&&steps<32;steps++,node=node.parent)diagnostic.ancestors.push({eventMode:text(node.eventMode),visible:node.visible,renderable:node.renderable,alpha:node.alpha,type:text(node.data?.type),sourcePath:text(node.data?.sourcePath),isStage:node===c.scene.pixi.stage});
      diagnostic.hud=Array.from(document.querySelectorAll('.interaction-stack,.pause-panel,.inventory-panel')).slice(0,8).map(element=>({tag:element.tagName,id:text(element.id),className:text(element.className),bounds:rectangle(element.getBoundingClientRect()),pointerEvents:getComputedStyle(element).pointerEvents}));
      for(const fy of [.5,.35,.65,.2,.8])for(const fx of [.5,.35,.65,.2,.8]){const px=b.x+b.width*fx,py=b.y+b.height*fy,
        point={x:Math.round(r.left+px*r.width/screen.width),y:Math.round(r.top+py*r.height/screen.height)},inScreen=px>=0&&py>=0&&px<screen.width&&py<screen.height,
        dom=document.elementFromPoint(point.x,point.y),picked=inScreen?boundary.hitTest(px,py):null,local=iso.worldTransform.applyInverse({x:px,y:py});
        let node=picked,matches=false;const ancestry=[];
        for(let steps=0;node&&steps<32;steps++,node=node.parent){if(ancestry.length<8)ancestry.push({isTarget:node===iso,type:text(node.data?.type),sourcePath:text(node.data?.sourcePath)});if(node===iso){matches=true;break}}
        diagnostic.samples.push({fraction:[fx,fy],canvas:[px,py],client:[point.x,point.y],inScreen,targetOpaque:typeof iso.hitArea?.contains==='function'?!!iso.hitArea.contains(local.x,local.y):null,
          pixiTarget:matches,pixiLeaf:picked?{isTarget:picked===iso,type:text(picked.data?.type),sourcePath:text(picked.data?.sourcePath)}:null,ancestry,
          dom:dom?{isCanvas:dom===canvas,tag:dom.tagName,id:text(dom.id),className:text(dom.className)}:null});
        if(matches&&dom===canvas)return result({...point,targetId:entity.sourcePath,sourceLocation:[entity.base.location.x,entity.base.location.y],path:sprite.path},'hit-found')}
      return result(null,'no-unobscured-native-hit-among-25-samples')})()`)
    report.pickDiagnostic = selection?.diagnostic ?? null
    const hit = selection?.hit ?? null
    check(
      hit && hit.targetId === DOOR && same(hit.sourceLocation, [84196, 90234]),
      'Actual supported source door has no unobscured native sprite hit point',
    )
    report.target = hit
    report.inputs.push({ action: 'use-source-door', kind: 'native-sprite', ...hit })
    click(hit)
    const moving = await waitFor(
      s =>
        s.player?.sourcePose?.animation?.mode === 'walk' &&
        s.authority.lastCommand?.type === 'use' &&
        s.authority.lastCommand.targetId === DOOR &&
        s.authority.lastCommand.status === 'accepted' &&
        s.door?.open === false &&
        Array.isArray(s.acceptedPath) &&
        s.acceptedPath.length >= 4,
      'Native door click did not start a genuine delayed Walk Use',
      15000,
    )
    const commandId = moving.authority.lastCommand.id,
      route = moving.acceptedPath
    check(
      Number.isSafeInteger(commandId) &&
        commandId > 0 &&
        Array.isArray(route) &&
        route.length >= 4 &&
        route.length <= 16 &&
        same(route[0], initial.player.location),
      'Source door Use did not retain a bounded genuine accepted route',
    )
    check(
      route.every(
        (point, index) =>
          Array.isArray(point) &&
          point.length === 2 &&
          point.every(Number.isSafeInteger) &&
          (index === 0 ||
            Math.max(Math.abs(point[0] - route[index - 1][0]), Math.abs(point[1] - route[index - 1][1])) === 1),
      ),
      'Source door Use route is malformed',
    )
    check(
      moving.ui.movementPreference === 'walk' &&
        moving.ui.movementSelect?.value === 'walk' &&
        moving.ui.movementSelect.disabled,
      'Use must retain Walk and disable a competing mid-route preference',
    )
    report.route = { targetId: DOOR, replicaPath: route, goal: route[route.length - 1] }
    report.accepted = moving
    await button('toggle-pause')
    const paused = await waitFor(
      s =>
        s.authority.paused === true &&
        s.ui.pausePressed === 'true' &&
        !s.ui.pauseBusy &&
        s.player?.sourcePose?.animation?.mode === 'walk' &&
        coherent(s),
      'Pause did not retain an active loaded source door approach',
      15000,
    )
    check(
      paused.authority.lastCommand.id === commandId &&
        paused.authority.lastCommand.status === 'accepted' &&
        paused.door?.open === false,
      'Pause replaced pending Use or the door acted before the final center',
    )
    checkPose(paused, 'walk')
    report.paused = paused
    await delay(700)
    await evaluate(
      '(async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);return true})()',
    )
    const frozen = await read()
    check(!frozen.error, frozen.error)
    checkPose(frozen, 'walk')
    check(
      frozen.authority.paused === true &&
        same(motionKey(frozen), motionKey(paused)) &&
        same(frozen.player.artwork, paused.player.artwork) &&
        frozen.door?.open === false,
      'Paused pending source Use changed phase/clock/command, door or loaded artwork',
    )
    report.frozen = frozen
    const captureWindow = { outer: rect(window.getBounds()), content: rect(window.getContentBounds()) },
      captureDisplay = electronScreen.getDisplayMatching(captureWindow.outer),
      captureViewport = await evaluate('({width:innerWidth,height:innerHeight,devicePixelRatio})'),
      image = await contents.capturePage(),
      png = image.toPNG(),
      nativeSize = image.getSize()
    report.screenshotWindow = {
      ...captureWindow,
      displayId: captureDisplay.id,
      workArea: rect(captureDisplay.workArea),
      viewport: captureViewport,
      nativeImageSize: { width: nativeSize.width, height: nativeSize.height },
      png: { width: png.readUInt32BE(16), height: png.readUInt32BE(20) },
    }
    check(
      same(captureWindow, afterWindow) &&
        captureDisplay.id === display.id &&
        same(rect(captureDisplay.workArea), workArea) &&
        contained(captureWindow.outer, workArea) &&
        captureViewport.width === captureWindow.content.width &&
        captureViewport.height === captureWindow.content.height &&
        nativeSize.width === captureWindow.content.width &&
        nativeSize.height === captureWindow.content.height &&
        report.screenshotWindow.png.width === captureWindow.content.width &&
        report.screenshotWindow.png.height === captureWindow.content.height,
      'Native default window, renderer or captured PNG dimensions changed during the HUD pilot',
    )
    const file = path.resolve(screenshotPath!)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, png)
    report.screenshotPath = file
    report.screenshotScope =
      'Paused genuine source Door Use approaches with loaded native Walk direction/frame/offset; door remains closed.'
    await button('toggle-pause')
    await waitFor(
      s => s.authority.paused === false && s.ui.pausePressed === 'false' && !s.ui.pauseBusy,
      'Source door approach Resume did not acknowledge',
      12000,
    )
    let progressed = false
    const completed = await waitFor(
      s => {
        const command = s.authority.lastCommand,
          walk = s.player?.sourcePose?.animation?.mode === 'walk'
        if (command?.id === commandId && command.status === 'accepted')
          check(s.door?.open === false, 'Source door action ran before terminal centered Stand')
        if (walk && coherent(s)) {
          checkPose(s, 'walk')
          if (!same(s.player.sourcePose, frozen.player.sourcePose) || !same(s.player.location, frozen.player.location))
            progressed = true
          if (report.samples.length < 24)
            report.samples.push({
              location: s.player.location,
              sourcePose: s.player.sourcePose,
              artwork: s.player.artwork,
              doorOpen: s.door?.open,
              lastCommand: command,
            })
        }
        return (
          command?.id === commandId &&
          command.type === 'use' &&
          command.targetId === DOOR &&
          command.status === 'completed' &&
          command.result?.targetId === DOOR &&
          command.result.open === true &&
          s.player?.sourcePose?.animation === null &&
          same(s.player.location, route[route.length - 1]) &&
          s.door?.open === true &&
          s.interaction?.targetId === DOOR &&
          s.interaction.status === 'completed' &&
          !s.player.localMovementPending &&
          coherent(s)
        )
      },
      'The same source Door Use did not naturally finish centered Stand and open exactly once',
      80000,
    )
    checkPose(completed, null)
    check(same(completed.player.sourcePose.screenOffset, [0, 0]), 'Door Use did not finish at its native center')
    check(progressed, 'No genuine resumed source Walk progress was observed')
    report.completed = completed
    await delay(700)
    const idle = await read()
    checkPose(idle, null)
    check(
      same(idle.authority.lastCommand, completed.authority.lastCommand) &&
        idle.door?.open === true &&
        same(idle.player.location, completed.player.location),
      'Idle native ticks replayed or changed the completed door Use',
    )
    report.idle = idle
    check(
      idle.ui.panels?.hidden === true && idle.ui.panels.expanded === 'false' && idle.ui.panels.label === 'Show panels',
      'Native action panels did not remain hidden through the pending approach',
    )
    const beforeShow = panelStateKey(idle)
    await button('toggle-interaction-panels')
    const shown = await waitFor(
      s =>
        s.ui.panels?.hidden === false &&
        s.ui.panels.expanded === 'true' &&
        s.ui.panels.label === 'Hide panels' &&
        s.ui.panels.controlsMatch &&
        s.ui.panels.toggleAvailable,
      'Native Show panels did not restore the mounted selected-Door controls',
      5000,
    )
    checkPose(shown, null)
    check(
      same(panelStateKey(shown), beforeShow),
      'Show panels changed the actor, accepted Use result, target selection or Door state',
    )
    report.panelsShown = shown
    // The click-selected source target must be the genuine UI selection. Use
    // its ordinary button twice; no DOM value assignment/client function call.
    check(
      shown.ui.doorSelect?.value === DOOR && !shown.ui.doorSelect.disabled,
      'Native sprite Use did not select its real door UI target',
    )
    let previousId = commandId
    report.near = []
    for (const open of [false, true]) {
      await button('use-door')
      const state = await waitFor(
        s =>
          s.authority.lastCommand?.id > previousId &&
          s.authority.lastCommand.type === 'use' &&
          s.authority.lastCommand.targetId === DOOR &&
          s.authority.lastCommand.status === 'completed' &&
          s.authority.lastCommand.result?.open === open &&
          s.door?.open === open &&
          s.player?.sourcePose?.animation === null &&
          !s.player.localMovementPending &&
          coherent(s),
        'Native near Use did not perform its single real door toggle',
        12000,
      )
      checkPose(state, null)
      check(
        same(state.player.location, completed.player.location) && same(state.player.sourcePose.screenOffset, [0, 0]),
        'Near door action moved the player',
      )
      previousId = state.authority.lastCommand.id
      report.near.push(state)
    }

    if (checkpointExercise) {
      // All checkpoint effects use the installed UI controls. These reads only
      // inspect detached state and the isolated file written by the real host.
      const exercise: Record<string, RendererValue> = {
        kind: 'native-paused-centered-idle-checkpoint-v1',
        inputsStart: report.inputs.length,
      }
      report.checkpointExercise = exercise
      const centered = (state: RendererValue) =>
        state.player?.sourcePose?.animation === null &&
        same(state.player.sourcePose.screenOffset, [0, 0]) &&
        state.player.movement === null &&
        !state.player.localMovementPending &&
        coherent(state)
      const checkpointComplete = (state: RendererValue, kind: 'save' | 'load', previous: number) => {
        const command = state.authority.lastCommand,
          host = state.authority.checkpoint,
          local = state.checkpoint
        if (local?.action === kind && local.status === 'rejected')
          throw new Error('Native checkpoint ' + kind + ' was rejected: ' + String(local.message))
        check(!host?.error, 'Native checkpoint host reported an error: ' + String(host?.error?.code))
        return (
          command?.id > previous &&
          command.type === kind &&
          command.status === 'completed' &&
          command.result?.kind === kind &&
          typeof command.result.savedAt === 'string' &&
          Number.isFinite(Date.parse(command.result.savedAt)) &&
          host?.supported === true &&
          !host.busy &&
          host.lastAction === kind &&
          host.savedAt === command.result.savedAt &&
          local?.action === kind &&
          local.status === 'completed' &&
          local.savedAt === command.result.savedAt &&
          !local.pending &&
          state.ui.checkpointStatus === 'completed' &&
          centered(state)
        )
      }
      await button('toggle-pause')
      const saveReady = await waitFor(
        s => s.authority.paused === true && s.ui.pausePressed === 'true' && !s.ui.pauseBusy && centered(s),
        'Native checkpoint Save did not reach paused centered Stand',
        12000,
      )
      checkPose(saveReady, null)
      check(saveReady.door?.open === true, 'Checkpoint baseline Door must be open')
      exercise.beforeSave = saveReady
      await button('save-checkpoint')
      const saved = await waitFor(
        s => checkpointComplete(s, 'save', saveReady.authority.lastCommand.id) && s.authority.paused === true,
        'Native Save button did not complete its real checkpoint',
        30000,
      )
      checkPose(saved, null)
      check(
        same(saved.player.location, saveReady.player.location) &&
          same(saved.player.sourcePose, saveReady.player.sourcePose) &&
          saved.door?.open === true,
        'Native Save changed the centered player or Door',
      )
      const fd = fs.openSync(checkpointPath!, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0))
      let savedProof: { path: string; bytes: number; sha256: string }, savedAt: string
      try {
        const stat = fs.fstatSync(fd),
          entry = fs.lstatSync(checkpointPath!)
        check(
          stat.isFile() &&
            entry.isFile() &&
            !entry.isSymbolicLink() &&
            Number.isSafeInteger(stat.size) &&
            stat.size > 0 &&
            stat.size <= 32 * 1024 * 1024,
          'Native checkpoint is not a bounded regular file',
        )
        const bytes = Buffer.alloc(stat.size + 1)
        let count = 0
        while (count < bytes.length) {
          const n = fs.readSync(fd, bytes, count, bytes.length - count, count)
          if (!n) break
          count += n
        }
        check(count === stat.size, 'Native checkpoint size changed while reading')
        for (const after of [fs.fstatSync(fd), fs.lstatSync(checkpointPath!)])
          check(
            after.isFile() &&
              !after.isSymbolicLink() &&
              same(
                [stat.dev, stat.ino, stat.size, stat.mtimeMs, stat.ctimeMs],
                [after.dev, after.ino, after.size, after.mtimeMs, after.ctimeMs],
              ),
            'Native checkpoint changed while reading',
          )
        const document = JSON.parse(bytes.toString('utf8', 0, count)),
          pc = document.originalPcMotion,
          motion = pc?.motion,
          aid = pc?.currentAid,
          doors = Array.isArray(document.doors) ? document.doors.filter(row => row.id === DOOR) : []
        check(
          document.format === 'openarcanum-local-checkpoint' &&
            document.version === 66 &&
            Object.hasOwn(document, 'originalNpcHealing') &&
            document.originalNpcHealing === null &&
            document.mapId === MAP &&
            document.actor?.id === '0' &&
            same(document.actor.location, saved.player.location) &&
            document.savedAt === saved.authority.lastCommand.result.savedAt,
          'Native Save did not write the actual schema63 actor/map checkpoint',
        )
        check(
          pc &&
            same(Object.keys(pc).sort(), ['currentAid', 'motion', 'version']) &&
            pc.version === 1 &&
            motion &&
            same(Object.keys(motion).sort(), [
              'contentIdentity',
              'location',
              'mapId',
              'profile',
              'revision',
              'sourcePath',
              'version',
            ]) &&
            motion.version === 1 &&
            motion.profile === 'selected-source-pc16086-idle-checkpoint-v1' &&
            motion.sourcePath === '16086.json' &&
            motion.mapId === MAP &&
            /^[0-9a-f]{64}$/.test(motion.contentIdentity) &&
            Number.isSafeInteger(motion.revision) &&
            motion.revision >= 0 &&
            same(motion.location, saved.player.location) &&
            aid &&
            same(Object.keys(aid).sort(), [
              'currentAid',
              'profile',
              'revision',
              'sourceAid',
              'sourcePath',
              'version',
            ]) &&
            aid.version === 1 &&
            aid.profile === 'selected-source-pc16086-current-aid-v1' &&
            aid.sourcePath === '16086.json' &&
            aid.sourceAid === 0x28002000 &&
            Number.isSafeInteger(aid.currentAid) &&
            aid.currentAid >= 0 &&
            aid.currentAid <= 0xffffffff &&
            (aid.currentAid & ~0x3800) >>> 0 === 0x28000000 &&
            ((aid.currentAid >>> 11) & 7) === saved.player.sourcePose.direction &&
            Number.isSafeInteger(aid.revision) &&
            aid.revision >= 0,
          'Native Save did not retain the centered source PC motion/current-AID envelope',
        )
        check(doors.length === 1 && doors[0].open === true, 'Native Save did not retain the actual open source Door')
        savedProof = { path: path.resolve(checkpointPath!), bytes: count, sha256: digest(bytes.subarray(0, count)) }
        savedAt = document.savedAt
        exercise.savedFile = {
          ...savedProof,
          version: document.version,
          savedAt,
          actor: document.actor,
          originalPcMotion: pc,
          door: doors[0],
        }
      } finally {
        fs.closeSync(fd)
      }
      exercise.saved = saved
      await button('toggle-pause')
      await waitFor(
        s => s.authority.paused === false && s.ui.pausePressed === 'false' && !s.ui.pauseBusy && centered(s),
        'Native checkpoint mutation Resume did not acknowledge',
        12000,
      )
      await button('use-door')
      const changed = await waitFor(
        s =>
          s.authority.lastCommand?.id > saved.authority.lastCommand.id &&
          s.authority.lastCommand.type === 'use' &&
          s.authority.lastCommand.targetId === DOOR &&
          s.authority.lastCommand.status === 'completed' &&
          s.authority.lastCommand.result?.open === false &&
          s.door?.open === false &&
          centered(s),
        'Native pre-Load near Use did not close the saved Door',
        12000,
      )
      checkPose(changed, null)
      check(
        same(changed.player.location, saved.player.location),
        'Native pre-Load near mutation moved the centered player',
      )
      exercise.changed = changed
      await button('toggle-pause')
      const loadReady = await waitFor(
        s => s.authority.paused === true && s.ui.pausePressed === 'true' && !s.ui.pauseBusy && centered(s),
        'Native checkpoint Load did not reach paused centered Stand',
        12000,
      )
      const beforeEpoch = session!.scriptEpoch
      check(
        Number.isSafeInteger(beforeEpoch) && beforeEpoch > 0 && beforeEpoch < Number.MAX_SAFE_INTEGER,
        'Native checkpoint epoch is invalid',
      )
      checkpointLoadEpoch = beforeEpoch + 1
      await button('load-checkpoint')
      const loaded = await waitFor(
        s =>
          checkpointComplete(s, 'load', loadReady.authority.lastCommand.id) &&
          s.authority.paused === true &&
          s.authority.scriptEpoch === checkpointLoadEpoch &&
          s.door?.open === true &&
          same(s.player.location, saved.player.location) &&
          same(s.player.sourcePose, saved.player.sourcePose),
        'Native Load did not restore the saved source Door/player and exactly one Script epoch',
        45000,
      )
      checkPose(loaded, null)
      check(
        loaded.authority.lastCommand.result.savedAt === savedAt &&
          loaded.authority.lastCommand.id > changed.authority.lastCommand.id,
        'Native Load did not retain the saved timestamp and monotonically newer command',
      )
      session!.scriptEpoch = checkpointLoadEpoch
      checkpointLoadEpoch = undefined
      check(
        same(inputFile(checkpointPath!, 32 * 1024 * 1024), savedProof),
        'Native Load changed the saved checkpoint bytes',
      )
      exercise.loaded = loaded
      await button('toggle-pause')
      const recovered = await waitFor(
        s =>
          s.authority.paused === false &&
          s.ui.pausePressed === 'false' &&
          !s.ui.pauseBusy &&
          centered(s) &&
          s.ui.canvasVisible &&
          s.ui.panels?.toggleAvailable,
        'Native post-Load Resume did not recover the live scene',
        12000,
      )
      check(recovered.ui.panels?.hidden === false, 'Native checkpoint controls must remain in the shown mounted panels')
      await button('toggle-interaction-panels')
      const postLoadHidden = await waitFor(
        s => s.ui.panels?.hidden === true && s.ui.panels.expanded === 'false' && centered(s),
        'Native post-Load Hide did not expose the restored Door',
        5000,
      )
      check(
        same(postLoadHidden.player.location, saved.player.location) && postLoadHidden.door?.open === true,
        'Native panel disclosure changed restored world state',
      )
      const checkpointSelection =
        await evaluate(`(async()=>{const c=globalThis.AGate._engine.client,canvas=document.querySelector('#render2d'),target=c.getInteractionTarget(${JSON.stringify(DOOR)}),
        diagnostic={stage:'target',targetId:${JSON.stringify(DOOR)},targetKind:target?.kind??null,targetUsable:target?.usable??null,canvasPresent:!!canvas,samples:[],ancestors:[]};
        const result=(hit=null,reason='unavailable')=>({hit,diagnostic:{...diagnostic,reason}}),text=value=>typeof value==='string'?value.slice(0,256):null,
          rectangle=r=>({x:r.x,y:r.y,width:r.width,height:r.height});
        if(target?.kind!=='door'||!canvas)return result(null,'target-or-canvas-unavailable');
        let entity=null,count=0;for(const value of c.world.entityManager.entities.values()){if(++count>4096)throw Error('Bounded door entity lookup exceeded');if(value.sourcePath===${JSON.stringify(DOOR)}){entity=value;break}}
        diagnostic.stage='sprite';diagnostic.entitiesVisited=count;diagnostic.entity=entity?{id:text(entity.id),sourcePath:text(entity.sourcePath),type:text(entity.base?.type),location:[entity.base.location.x,entity.base.location.y]}:null;
        const sprite=entity?.visual?.classes?.current?.sprite,iso=sprite?.iso;
        diagnostic.sprite=sprite?{path:text(sprite.path),loading:!!sprite.loading,frame:sprite.frame,stage:text(sprite.stage),hasIso:!!iso}:null;
        if(!entity)return result(null,'source-entity-unavailable');if(!iso||sprite.loading)return result(null,!iso?'source-iso-unavailable':'source-sprite-loading');
        canvas.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
        const b=iso.getBounds(),r=canvas.getBoundingClientRect(),screen=c.scene.pixi.screen,boundary=new c.scene.pixi.renderer.events.rootBoundary.constructor(c.scene.pixi.stage);
        diagnostic.stage='samples';diagnostic.bounds=rectangle(b);diagnostic.canvas=rectangle(r);diagnostic.screen={width:screen.width,height:screen.height};diagnostic.viewport={width:innerWidth,height:innerHeight,devicePixelRatio};
        diagnostic.texture={frame:rectangle(iso.texture.frame),orig:rectangle(iso.texture.orig),anchor:[iso.anchor.x,iso.anchor.y],scale:[iso.scale.x,iso.scale.y],eventMode:text(iso.eventMode),hasHitArea:typeof iso.hitArea?.contains==='function'};
        for(let node=iso,steps=0;node&&steps<32;steps++,node=node.parent)diagnostic.ancestors.push({eventMode:text(node.eventMode),visible:node.visible,renderable:node.renderable,alpha:node.alpha,type:text(node.data?.type),sourcePath:text(node.data?.sourcePath),isStage:node===c.scene.pixi.stage});
        diagnostic.hud=Array.from(document.querySelectorAll('.interaction-stack,.pause-panel,.inventory-panel')).slice(0,8).map(element=>({tag:element.tagName,id:text(element.id),className:text(element.className),bounds:rectangle(element.getBoundingClientRect()),pointerEvents:getComputedStyle(element).pointerEvents}));
        for(const fy of [.5,.35,.65,.2,.8])for(const fx of [.5,.35,.65,.2,.8]){const px=b.x+b.width*fx,py=b.y+b.height*fy,
          point={x:Math.round(r.left+px*r.width/screen.width),y:Math.round(r.top+py*r.height/screen.height)},inScreen=px>=0&&py>=0&&px<screen.width&&py<screen.height,
          dom=document.elementFromPoint(point.x,point.y),picked=inScreen?boundary.hitTest(px,py):null,local=iso.worldTransform.applyInverse({x:px,y:py});
          let node=picked,matches=false;const ancestry=[];
          for(let steps=0;node&&steps<32;steps++,node=node.parent){if(ancestry.length<8)ancestry.push({isTarget:node===iso,type:text(node.data?.type),sourcePath:text(node.data?.sourcePath)});if(node===iso){matches=true;break}}
          diagnostic.samples.push({fraction:[fx,fy],canvas:[px,py],client:[point.x,point.y],inScreen,targetOpaque:typeof iso.hitArea?.contains==='function'?!!iso.hitArea.contains(local.x,local.y):null,
            pixiTarget:matches,pixiLeaf:picked?{isTarget:picked===iso,type:text(picked.data?.type),sourcePath:text(picked.data?.sourcePath)}:null,ancestry,
            dom:dom?{isCanvas:dom===canvas,tag:dom.tagName,id:text(dom.id),className:text(dom.className)}:null});
          if(matches&&dom===canvas)return result({...point,targetId:entity.sourcePath,sourceLocation:[entity.base.location.x,entity.base.location.y],path:sprite.path},'hit-found')}
        return result(null,'no-unobscured-native-hit-among-25-samples')})()`)
      exercise.pickDiagnostic = checkpointSelection?.diagnostic ?? null
      const postLoadHit = checkpointSelection?.hit ?? null
      check(
        postLoadHit && postLoadHit.targetId === DOOR && same(postLoadHit.sourceLocation, [84196, 90234]),
        'Restored source Door has no unobscured actual native sprite hit point',
      )
      report.inputs.push({ action: 'use-restored-source-door', kind: 'native-sprite', ...postLoadHit })
      click(postLoadHit)
      const postLoadUsed = await waitFor(
        s =>
          s.authority.lastCommand?.id > loaded.authority.lastCommand.id &&
          s.authority.lastCommand.type === 'use' &&
          s.authority.lastCommand.targetId === DOOR &&
          s.authority.lastCommand.status === 'completed' &&
          s.authority.lastCommand.result?.open === false &&
          s.door?.open === false &&
          s.interaction?.targetId === DOOR &&
          s.interaction.status === 'completed' &&
          centered(s),
        'Restored source Door did not accept a fresh native Use',
        15000,
      )
      checkPose(postLoadUsed, null)
      check(same(postLoadUsed.player.location, saved.player.location), 'Post-Load near sprite Use moved the player')
      exercise.postLoadUsed = postLoadUsed
      await button('toggle-interaction-panels')
      const postLoadShown = await waitFor(
        s =>
          s.ui.panels?.hidden === false &&
          s.ui.panels.expanded === 'true' &&
          s.ui.panels.controlsMatch &&
          s.ui.panels.toggleAvailable &&
          s.ui.doorSelect?.value === DOOR &&
          !s.ui.doorSelect.disabled &&
          centered(s),
        'Native post-Load Show did not recover the reselected Door controls',
        5000,
      )
      check(
        same(panelStateKey(postLoadShown), panelStateKey(postLoadUsed)),
        'Post-Load Show changed the reselected world state',
      )
      exercise.postLoadShown = postLoadShown
      exercise.inputsEnd = report.inputs.length
      check(exercise.inputsEnd - exercise.inputsStart === 10, 'Native checkpoint exercise input sequence changed')
    }
    check(same(captureInputs(), report.inputProof), 'Selected Source7 proofs changed during native approached Use')
    report.ok = true
    report.elapsedMs = Date.now() - started
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    report.last = last ?? null
    report.elapsedMs = Date.now() - started
  }
  return report
}
module.exports = { runSourcePcApproachSmoke }
