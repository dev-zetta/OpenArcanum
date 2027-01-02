// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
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
}
const MAP = 'Arcanum1-024-fixed'
const CLIP = 'Critter/Human/Male/Underwear/None/Unarmed/'
const DIRECTIONS = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

/** One optional Source7 native-input witness. Replica/path/art reads never set
 * actors, clips, source words, obstacles, simulation clocks or checkpoint data.
 * Run is explicit through the genuine UI preference; moving saves, original
 * raster fidelity and Wine remain outside this scope. */
async function runSourcePcMotionSmoke(
  contents: WebContents,
  { timeout = 179000, testInput = false, moduleId, screenshotPath }: Options = {},
) {
  const gait = process.env.OPENARCANUM_SOURCE_PC_GAIT ?? 'walk',
    gaitName = gait === 'run' ? 'Run' : 'Walk'
  const started = Date.now(),
    report: Record<string, RendererValue> = {
      ok: false,
      scenario: gait === 'run' ? 'selected-source-pc16086-native-run' : 'selected-source-pc16086-native-walk',
      gait,
      inputs: [],
      samples: [],
      nativeInputRequested: testInput,
      scope:
        'One real Source7 local server; native UI Walk/Run choice and Move/Pause/Resume, authoritative selected gait/frame/offset, loaded native-derived atlas and paused screenshot. No checkpoint, synthetic state/clock, original raster or Wine acceptance.',
    }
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
      const sheet=s?.stages&&!s.loading?s.spritesheet:null,texture=sheet?.getTextureByIndex(pose?.animation?.frame??0),keys=s?.generateKeys(),
        canvasBounds=canvas?.getBoundingClientRect(),canvasStyle=canvas&&getComputedStyle(canvas),pauseButton=document.querySelector('[data-action="toggle-pause"]'),movementSelect=document.querySelector('#movement-mode');
      return{error:document.querySelector('[role="alert"]')?.textContent?.trim()||c?.runtimeError||c?.scene?.error||null,
        ready:!!c?.ready,running:!!c?.ready&&!c?.scene?.stopped,frameCount:c?.scene?.frameCount??0,map:c?.map?.id??null,mapLoading:!!c?.mapLoading,
        session:{pid:c?.options?.authoritySession?.pid??null,socketId:c?.authority?.socket?.id??null,connected:!!c?.authority?.socket?.connected},
        authority:{protocolVersion:a?.version,movementModes:a?.movementModes??null,scriptEpoch:a?.scriptEpoch,mapEpoch:a?.mapEpoch,serverTime:a?.serverTime,paused:a?.pause?.paused,
          pauseSupported:a?.pause?.supported,checkpointSupported:a?.checkpoint?.supported,animationMs:a?.originalOverlays?.animationMs??null,
          lastCommand:actor?.lastCommand?{id:actor.lastCommand.id,status:actor.lastCommand.status,code:actor.lastCommand.code??null}:null},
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
        ui:{movementPreference:c?.movementModeState?.selected??null,movementModes:c?.movementModeState?.modes??null,
          movementSelect:movementSelect?{value:movementSelect.value,disabled:movementSelect.disabled,options:Array.from(movementSelect.options).map(option=>option.value)}:null,
          pausePressed:pauseButton?.getAttribute('aria-pressed'),pauseEnabled:!!pauseButton&&pauseButton.isConnected&&!pauseButton.disabled,
          pauseBusy:c?.pauseState?.status==='pending',checkpointControls:document.querySelectorAll('[data-action="save-checkpoint"],[data-action="load-checkpoint"],[data-action="load-combat-checkpoint"],[data-action="load-creation-checkpoint"]').length,
          canvas:!!canvas,canvasVisible:!!canvas&&!canvas.hidden&&canvasBounds.width>0&&canvasBounds.height>0&&canvasStyle.display!=='none'&&canvasStyle.visibility!=='hidden',
          startupStatus:document.querySelector('[data-runtime-status]')?.getAttribute('data-runtime-status')??null}}})()`)
    if (session && last.ready) {
      check(
        last.session.connected && last.session.pid === session.pid && last.session.socketId === session.socketId,
        'Source PC Walk authority restarted or reconnected',
      )
      check(
        last.authority.scriptEpoch === session.scriptEpoch && last.authority.mapEpoch === session.mapEpoch,
        'Source PC Walk changed script/map epoch',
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
    check(gait === 'walk' || gait === 'run', 'Source PC gait opt-in must be exactly walk or run')
    check(testInput, 'Source PC Walk smoke requires --show and actual native mouse input')
    check(
      screenshotPath && path.extname(screenshotPath).toLowerCase() === '.png',
      'Source PC Walk smoke requires a PNG screenshot path',
    )
    report.inputProof = captureInputs()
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
    if (gait === 'run') {
      const point =
        await evaluate(`(async()=>{const select=document.querySelector('#movement-mode');if(!select||select.disabled)return null;
        select.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
        const r=select.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
        return select.isConnected&&!select.disabled&&r.width>0&&r.height>0&&document.elementFromPoint(x,y)===select?{x,y}:null})()`)
      check(point, 'Native movement-mode control is unavailable')
      report.inputs.push({ action: 'select-run', kind: 'native-select', ...point })
      click(point)
      // Actual native select input; never assign a DOM value or call the client
      // setter from evaluation. This is a subsequent-Move preference only.
      for (const keyCode of ['Home', 'Down', 'Enter']) {
        contents.sendInputEvent({ type: 'keyDown', keyCode })
        contents.sendInputEvent({ type: 'keyUp', keyCode })
      }
      report.selected = await waitFor(
        s => s.ui.movementSelect?.value === 'run' && s.ui.movementPreference === 'run' && !s.ui.movementSelect.disabled,
        'Native movement-mode input did not select the real Run preference',
        5000,
      )
      checkPose(report.selected, null)
    }
    // Read-only candidates are bounded to the current camera and replica. The
    // actual Server independently plans/adjudicates the single floor intention.
    const goal =
      await evaluate(`(()=>{const c=globalThis.AGate._engine.client,p=c.player.base.location,canvas=document.querySelector('#render2d'),
      r=canvas.getBoundingClientRect(),screen=c.scene.pixi.screen,boundary=new c.scene.pixi.renderer.events.rootBoundary.constructor(c.scene.pixi.stage),candidates=[];
      for(let d=${gait === 'run' ? 5 : 2};d<=${gait === 'run' ? 7 : 3};d++)for(let dx=-d;dx<=d;dx++)for(let dy=-d;dy<=d;dy++)if(Math.max(Math.abs(dx),Math.abs(dy))===d){
        const x=p.x+dx,y=p.y+dy,tile=c.map.getTile(x,y);if(!tile?.type||!tile.sprite||c.map.isTileBlocked(x,y))continue;
        const b=tile.sprite.iso.getBounds();if(b.width<=0||b.height<=0||b.x+b.width<=0||b.y+b.height<=0||b.x>=screen.width||b.y>=screen.height)continue;
        let point=null;for(const fy of [.5,.35,.65])for(const fx of [.5,.35,.65]){const px=b.x+b.width*fx,py=b.y+b.height*fy,
          x=Math.round(r.left+px*r.width/screen.width),y=Math.round(r.top+py*r.height/screen.height);
          if(!point&&px>=0&&py>=0&&px<screen.width&&py<screen.height&&boundary.hitTest(px,py)===tile.sprite.iso&&document.elementFromPoint(x,y)===canvas)point={x,y}}
        if(point)candidates.push({tile:[x,y],point})}
      let best=null;for(const candidate of candidates.slice(0,64)){const target=new p.constructor(candidate.tile),route=c.map.pathFind.findPath(p,target);
        if(route.length<${gait === 'run' ? 6 : 3}||route.length>8||!route.every((step,index)=>index===0||!c.map.isTileBlocked(step.x,step.y)))continue;
        if(!best||route.length<best.replicaPath.length)best={tile:candidate.tile,...candidate.point,replicaPath:route.map(step=>[step.x,step.y])};
        if(route.length===${gait === 'run' ? 6 : 3})break}
      return best})()`)
    check(
      goal,
      `No visible unobscured real floor offers a bounded ${gait === 'run' ? 'six' : 'three'}-to-eight-point Source PC ${gaitName} route`,
    )
    report.route = goal
    report.inputs.push({ action: 'move', kind: 'native-floor', tile: goal.tile, x: goal.x, y: goal.y })
    click(goal)
    const moving = await waitFor(
      s => s.player?.sourcePose?.animation?.mode === gait && s.authority.lastCommand?.status === 'accepted',
      `Native floor input did not start a genuine source ${gaitName} command`,
      12000,
    )
    const commandId = moving.authority.lastCommand.id
    check(Number.isSafeInteger(commandId) && commandId > 0, 'Source PC Walk command has no accepted ID')
    check(
      moving.ui.movementPreference === gait &&
        moving.ui.movementSelect?.value === gait &&
        moving.ui.movementSelect.disabled,
      'Accepted source movement must retain its selected preference and disable mid-route changes',
    )
    if (gait === 'run')
      check(
        moving.player.sourcePose.animation.frameDurationMs === 50,
        'Actual ordinary Run frame duration differs from the admitted Source7 profile',
      )
    report.accepted = moving
    // Pause first, then let the actual asynchronous artwork settle at that
    // accepted native phase. Wall time never supplies a synthetic frame delta.
    await button('toggle-pause')
    const paused = await waitFor(
      s =>
        s.authority.paused === true &&
        s.ui.pausePressed === 'true' &&
        !s.ui.pauseBusy &&
        s.player?.sourcePose?.animation?.mode === gait &&
        coherent(s),
      `Pause did not retain an active loaded source ${gaitName}`,
      15000,
    )
    check(
      paused.authority.lastCommand.id === commandId && paused.authority.lastCommand.status === 'accepted',
      'Pause replaced the live movement command',
    )
    checkPose(paused, gait as 'walk' | 'run')
    report.paused = paused
    await delay(700)
    await evaluate(
      '(async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);return true})()',
    )
    const frozen = await read()
    check(!frozen.error, frozen.error)
    checkPose(frozen, gait as 'walk' | 'run')
    check(
      frozen.authority.paused === true && same(motionKey(frozen), motionKey(paused)),
      'Paused Source PC Walk advanced its accepted clock, phase or command',
    )
    check(
      same(frozen.player.artwork, paused.player.artwork),
      'Paused Source PC Walk sprite drifted after its authoritative pose froze',
    )
    report.frozen = frozen
    const file = path.resolve(screenshotPath!)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, (await contents.capturePage()).toPNG())
    report.screenshotPath = file
    report.screenshotScope = `Paused genuine PC ${gaitName} using the loaded Source7 atlas at its announced native direction/frame/screen offset.`
    await button('toggle-pause')
    await waitFor(
      s => s.authority.paused === false && s.ui.pausePressed === 'false' && !s.ui.pauseBusy,
      'Source PC Walk Resume did not acknowledge',
      12000,
    )
    let progressed = false
    const completed = await waitFor(
      s => {
        if (
          s.player?.sourcePose?.animation?.mode === gait &&
          !s.player.artwork?.loading &&
          s.player.artwork?.path === CLIP + gaitName &&
          s.player.artwork.textureMatchesFrame &&
          s.player.artwork.frame === s.player.sourcePose.animation.frame &&
          s.player.artwork.direction === DIRECTIONS[s.player.sourcePose.direction] &&
          same(s.player.artwork.screenPosition, s.player.artwork.expectedScreenPosition)
        ) {
          checkPose(s, gait as 'walk' | 'run')
          if (!same(s.player.sourcePose, frozen.player.sourcePose) || !same(s.player.location, frozen.player.location))
            progressed = true
          if (report.samples.length < 24)
            report.samples.push({
              location: s.player.location,
              sourcePose: s.player.sourcePose,
              artwork: s.player.artwork,
            })
        }
        return (
          s.authority.lastCommand?.id === commandId &&
          s.authority.lastCommand.status === 'completed' &&
          s.player?.sourcePose?.animation === null &&
          same(s.player.location, goal.tile) &&
          !s.player.localMovementPending &&
          coherent(s)
        )
      },
      `The original source ${gaitName} command did not naturally finish at its centered goal`,
      80000,
    )
    checkPose(completed, null)
    check(
      same(completed.player.sourcePose.screenOffset, [0, 0]),
      'Source PC Walk completion retained an uncentered offset',
    )
    check(progressed, `No genuine resumed ${gaitName} frame/offset progress was observed before completion`)
    check(
      completed.ui.movementPreference === gait && completed.ui.movementSelect?.value === gait,
      'Natural completion lost the subsequent-Move preference',
    )
    check(
      completed.authority.checkpointSupported === true && completed.ui.checkpointControls === 2,
      'Source PC idle checkpoint capability changed',
    )
    check(same(captureInputs(), report.inputProof), `Selected Source7 input proofs changed during native ${gaitName}`)
    report.completed = completed
    report.ok = true
    report.elapsedMs = Date.now() - started
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    report.last = last ?? null
    report.elapsedMs = Date.now() - started
  }
  return report
}
module.exports = { runSourcePcMotionSmoke }
