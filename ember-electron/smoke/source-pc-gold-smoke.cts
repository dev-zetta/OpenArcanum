// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const { BrowserWindow, screen: electronScreen } = require('electron') as typeof import('electron')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  screenshotPath?: string
}
const SOURCE = {
  stage: 'local-data/workshops/source-gold-ground-attempt3',
  files: [
    [
      'staging-report.json',
      6 * 1024 * 1024,
      5728218,
      '2bf4a2bdf0a7e453f446d2b4a4ad03a654738a2e93d5c10674b4a7013fc228df',
    ],
    [
      'data/rules/OriginalItemBirthTerrain.json',
      65536,
      7178,
      '3dd74bd72d73014950c758f2439c6c0a9abd1f00f9b38328ff2d787628e8c74d',
    ],
    [
      'data/rules/OriginalObjectLights.json',
      1024 * 1024,
      60188,
      'b35f9f699f170a38ed8f6d8026236f15a9c71c9e5718dc75e7fcd1fb4349319a',
    ],
    [
      'data/rules/OriginalContainerBirths.json',
      65536,
      1064,
      '1a2a54da4bb058c10158db4e49016dd412d66364273df5c4c53e81ababf8d632',
    ],
    [
      'data/rules/OriginalPcMotion.json',
      65536,
      9173,
      '613fd10c0a819b4224dffedd05be8d3f691698f32a67747e9d1c70b40ded5a37',
    ],
    [
      'data/scripts/arcanum/manifest.json',
      2 * 1024 * 1024,
      1008720,
      '4b7951d1bac375f18fbda2cc6609611e4a1ce0ebafe11f623c00a09890022f2d',
    ],
  ] as const,
}
const MAP = 'Arcanum1-024-fixed',
  CLIP = 'Critter/Human/Male/Underwear/None/Unarmed/Stand'
const DIRECTIONS = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
/** Native owner UI only. Reads never call a gameplay command, alter an actor,
 * source word, clock, terrain, asset or private inventory. Piles are separate. */
async function runSourcePcGoldSmoke(
  contents: WebContents,
  { timeout = 179000, testInput = false, moduleId, screenshotPath }: Options = {},
) {
  const started = Date.now(),
    report: Record<string, Value> = {
      ok: false,
      scenario: 'selected-source-pc16086-native-partial-gold-drop-pickup',
      inputs: [],
      scope:
        'One real Source Gold3 local server at unchanged spawn; native amount input, partial Drop and native selected Ground Pickup. Actual source/public presentation and owner-private quantities are observed. No pile Container, Save/Load, far approach, original raster or Wine claim.',
    }
  let last: Value,
    selectedId: string | undefined,
    droppedId: string | undefined,
    session: { pid: number; socketId: string; scriptEpoch: number; mapEpoch: number } | undefined
  const check = (value: unknown, message: string): void => {
      if (!value) throw Error(message)
    },
    same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  async function evaluate(source: string): Promise<Value> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(Error('Native Gold renderer read timed out')),
            Math.max(1, started + timeout - Date.now()),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  function inputFile(file: string, maximum: number) {
    const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
    try {
      const before = fs.fstatSync(fd)
      check(
        before.isFile() && before.size > 0 && before.size <= maximum,
        'Native Gold input is not a bounded regular file',
      )
      const bytes = Buffer.alloc(before.size + 1)
      let count = 0
      while (count < bytes.length) {
        const n = fs.readSync(fd, bytes, count, bytes.length - count, count)
        if (!n) break
        count += n
      }
      check(count === before.size, 'Native Gold input size changed')
      for (const after of [fs.fstatSync(fd), fs.statSync(file)])
        check(
          same(
            [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
            [after.dev, after.ino, after.size, after.mtimeMs, after.ctimeMs],
          ),
          'Native Gold input changed while reading',
        )
      return { path: file, bytes: count, sha256: sha(bytes.subarray(0, count)) }
    } finally {
      fs.closeSync(fd)
    }
  }
  function inputProof() {
    const root = path.resolve(__dirname, '../..'),
      stage = path.join(root, SOURCE.stage),
      data = path.join(stage, 'data'),
      manifest = path.join(data, 'scripts/arcanum/manifest.json')
    check(
      !moduleId && !process.env.OPENARCANUM_MODULE,
      'Native Gold requires the actual Source world, not an owned module',
    )
    check(
      process.env.OPENARCANUM_DATA_PATH &&
        path.resolve(root, process.env.OPENARCANUM_DATA_PATH) === data &&
        process.env.OPENARCANUM_DEVELOPMENT_MAP === MAP,
      'Native Gold requires exact separately derived Source Gold3 data/map',
    )
    check(
      process.env.OPENARCANUM_SCRIPT_MANIFEST &&
        path.resolve(root, process.env.OPENARCANUM_SCRIPT_MANIFEST) === manifest,
      'Native Gold script manifest differs',
    )
    const rows = SOURCE.files.map(([file, maximum, bytes, sha256]) => {
      const row = inputFile(path.join(stage, file), maximum)
      check(row.bytes === bytes && row.sha256 === sha256, 'Native Gold derived source input pin changed')
      return row
    })
    return rows
  }

  async function read() {
    last =
      await evaluate(`(()=>{const c=globalThis.AGate?._engine?.client,p=c?.player,a=c?.authorityState,actor=a?.actors.find(row=>row.id===p?.id),canvas=document.querySelector('#render2d'),r=canvas?.getBoundingClientRect(),style=canvas&&getComputedStyle(canvas),pause=document.querySelector('[data-action="toggle-pause"]'),items=c?.inventoryState?.items??[];
    if(items.length>64||(a?.nativePickupTargets?.length??0)>1024||(a?.nativeItems?.objects?.length??0)>4096)throw Error('Native Gold read bounds exceeded');
    const selected=${JSON.stringify(selectedId)}??null,dropped=${JSON.stringify(droppedId)}??null,number=Array.from(document.querySelectorAll('[data-gold-drop-amount]')).find(e=>e.dataset.itemId===selected),drop=Array.from(document.querySelectorAll('[data-action="drop-gold-amount"]')).find(e=>e.dataset.itemId===selected),ground=document.querySelector('#ground-target'),pickup=document.querySelector('[data-action="pickup-ground-item"]'),pose=actor?.sourcePose,
      visual=p?.visual?.classes?.current,sprite=visual?.sprite,iso=sprite?.iso,screen=c?.scene?.pixi?.screen,texture=sprite?.meta&&!sprite.loading?sprite.spritesheet?.getTextureByIndex(pose?.animation?.frame??0):null,expected=pose&&iso?.projector.project({x:actor.location[0]*40,y:actor.location[1]*40,z:iso.isoZ||0},{x:pose.screenOffset[0],y:pose.screenOffset[1]});
    const target=a?.nativePickupTargets?.find(row=>row.id===dropped),object=a?.nativeItems?.objects.find(row=>row.id===dropped),template=object&&a.nativeItems.templates.find(row=>row.templateHash===object.templateHash),identity=dropped&&c?.nativeItemRoster?.get(dropped),e=identity?.entity,v=e?.visual?.classes?.current,s=v?.sprite,i=s?.iso,b=i?.getBounds(),descriptor=template?.document.Visual.classes.current,sheet=s?.meta&&!s.loading?s.spritesheet:null;
    let attached=false,effective=true,alpha=1;for(let n=i,steps=0;n&&steps<32;n=n.parent,steps++){effective=effective&&n.visible&&n.renderable;alpha*=n.alpha;if(n===c?.scene?.pixi?.stage){attached=true;break}}
    return{error:document.querySelector('[role="alert"]')?.textContent?.trim()||c?.runtimeError||c?.scene?.error||null,ready:!!c?.ready,frameCount:c?.scene?.frameCount??0,map:c?.map?.id,mapLoading:!!c?.mapLoading,
      session:{pid:c?.options?.authoritySession?.pid??null,socketId:c?.authority?.socket?.id??null,connected:!!c?.authority?.socket?.connected},authority:{version:a?.version,scriptEpoch:a?.scriptEpoch,mapEpoch:a?.mapEpoch,revision:a?.revision,mutationRevision:a?.mutationRevision,paused:a?.pause?.paused,lastCommand:actor?.lastCommand?{id:actor.lastCommand.id,type:actor.lastCommand.type,status:actor.lastCommand.status,code:actor.lastCommand.code??null,result:actor.lastCommand.result?{kind:actor.lastCommand.result.kind,targetId:actor.lastCommand.result.targetId??null}:null}:null},
      player:p?{id:p.id,prototype:p.base.prototype,location:[p.base.location.x,p.base.location.y],replicaLocation:actor?.location,movement:actor?.movement??null,sourcePose:pose??null,pending:!!c.movement||!!c.preparingMovement,
        tileRegistered:p.map.getTile(p.base.location.x,p.base.location.y)?.Pc?.[p.id]===p,sectorRegistered:p.map.getSectorFromLocation(p.base.location)?.entities.get(p.id)===p,
        artwork:{path:sprite?.path,loading:!!sprite?.loading,frame:sprite?.frame,direction:sprite?.stage,textureMatches:!!texture&&iso?.texture===texture,screenPosition:iso?[iso.x,iso.y]:null,expected:expected?[Math.round(expected.x),Math.round(expected.y)]:null},visual:visual?{type:visual.type,rawId:visual.rawId,resourcePath:visual.resourcePath??null}:null}:null,
      inventory:{known:c?.inventoryState?.known,status:c?.inventoryState?.status,revision:c?.inventoryState?.revision,items:items.map(row=>({id:row.id,slot:row.slot,type:row.type,prototypeId:row.prototypeId,quantity:row.quantity??null,weight:row.weight??null,canDrop:row.canDrop===true,transfer:row.transfer?.profile??null}))},
      ground:c?.groundState?{action:c.groundState.action,status:c.groundState.status,message:c.groundState.message}:null,requests:{ground:!!c?.groundRequest,transfer:!!c?.transferRequest,inventory:!!c?.inventoryRequest},
      targets:(a?.nativePickupTargets??[]).map(row=>({id:row.id,type:row.type,prototypeId:row.prototypeId,location:[...row.location],mapId:row.mapId??null,hasQuantity:Object.hasOwn(row,'quantity')})),nearbyContainers:(a?.containers??[]).filter(row=>actor&&row.location[0]===actor.location[0]&&row.location[1]===actor.location[1]).map(row=>({id:row.id,location:row.location})),
      dropped:object?{id:object.id,state:object.state,location:object.location,prototypeId:object.prototypeId,hasQuantity:Object.hasOwn(object,'quantity'),target:target?{id:target.id,type:target.type,prototypeId:target.prototypeId,location:target.location,available:c.getInteractionTarget(target.id)?.kind==='ground'}:null,template:template?{type:template.type,prototypeId:template.prototypeId,hash:template.templateHash,keys:Object.keys(template.document).sort()}:null,
        presentation:e?{sourcePath:e.sourcePath,type:e.base.type,prototype:e.base.prototype,ground:e.ground===true,gameplayComponents:!!e.gold||!!e.item,tileRegistered:e.map.getTile(e.base.location.x,e.base.location.y)?.Gold?.[e.id]===e,sectorRegistered:e.map.getSectorFromLocation(e.base.location)?.entities.get(e.id)===e,
          artwork:{path:s?.path,loading:!s?.meta||!!s.loading,frame:s?.frame,stage:s?.stage,width:i?.texture?.frame.width??0,height:i?.texture?.frame.height??0,textureMatches:!!sheet&&i?.texture===sheet.getTextureByIndex(descriptor?.frame??0),expectedPath:descriptor?.resourcePath,expectedStage:descriptor?.stage??'North',expectedFrame:descriptor?.frame??0,attached,effective,alpha,onScreen:!!b&&!!screen&&b.width>0&&b.height>0&&b.x+b.width>0&&b.y+b.height>0&&b.x<screen.width&&b.y<screen.height}}:null}:null,
      ui:{canvasVisible:!!canvas&&!canvas.hidden&&r.width>0&&r.height>0&&style.display!=='none'&&style.visibility!=='hidden',pauseEnabled:!!pause&&pause.isConnected&&!pause.disabled,pausePressed:pause?.getAttribute('aria-pressed'),amount:number?{value:number.value,disabled:number.disabled,max:number.max}:null,dropEnabled:!!drop&&!drop.disabled,groundSelected:ground?.value??null,pickupEnabled:!!pickup&&!pickup.disabled}}})()`)
    if (session && last.ready)
      check(
        last.session.connected &&
          last.session.pid === session.pid &&
          last.session.socketId === session.socketId &&
          last.authority.scriptEpoch === session.scriptEpoch &&
          last.authority.mapEpoch === session.mapEpoch,
        'Native Gold restarted or changed authority/map epochs',
      )
    return last
  }
  async function waitFor(predicate: (state: Value) => boolean, message: string, maximum = 30000) {
    console.log('OPENARCANUM_SOURCE_PC_GOLD_STEP ' + message)
    const end = Math.min(started + timeout, Date.now() + maximum)
    while (Date.now() < end) {
      const s = await read()
      check(!s.error, String(s.error))
      if (s.ground?.status === 'rejected') throw Error('Native Gold action refused: ' + s.ground.message)
      if (predicate(s)) return s
      await delay(25)
    }
    throw Error(message)
  }
  function click(p: { x: number; y: number }) {
    contents.sendInputEvent({ type: 'mouseMove', ...p })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...p })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...p })
  }
  async function control(selector: string, itemId?: string) {
    return evaluate(
      `(async()=>{const candidates=Array.from(document.querySelectorAll(${JSON.stringify(selector)})).filter(e=>${JSON.stringify(itemId)}===undefined||e.dataset.itemId===${JSON.stringify(itemId)});if(candidates.length!==1)return null;const e=candidates[0];if(!e.isConnected||e.disabled)return null;e.scrollIntoView({block:'nearest',inline:'nearest'});await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);const r=e.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);return e.isConnected&&!e.disabled&&r.width>0&&r.height>0&&document.elementFromPoint(x,y)===e?{x,y}:null})()`,
    )
  }
  async function button(action: string, itemId?: string) {
    const end = Math.min(started + timeout, Date.now() + 5000)
    let point: Value
    do {
      point = await control('[data-action="' + action + '"]', itemId)
      if (point) break
      await delay(25)
    } while (Date.now() < end)
    check(point, 'Native ' + action + ' control is unavailable')
    report.inputs.push({ action, kind: 'native-button', ...(itemId ? { itemId } : {}), ...point })
    click(point)
  }
  async function visibleControl(selector: string, itemId?: string) {
    const end = Math.min(started + timeout, Date.now() + 5000)
    do {
      const point = await control(selector, itemId)
      if (point) return point
      await delay(25)
    } while (Date.now() < end)
    return null
  }
  const centered = (s: Value) =>
    s.player?.sourcePose?.animation === null &&
    same(s.player.sourcePose.screenOffset, [0, 0]) &&
    s.player.movement === null &&
    !s.player.pending
  function checkStand(s: Value) {
    const p = s.player,
      a = p?.artwork
    check(
      p?.id === '0' &&
        p.prototype === 16086 &&
        centered(s) &&
        same(p.location, p.replicaLocation) &&
        p.tileRegistered &&
        p.sectorRegistered,
      'Native Gold lost centered actual Source PC occupancy',
    )
    check(
      p.visual?.type === 'Critter' &&
        p.visual.rawId === 0x28002000 &&
        p.visual.resourcePath === null &&
        a &&
        !a.loading &&
        a.path === CLIP &&
        a.frame === 0 &&
        a.direction === DIRECTIONS[p.sourcePose.direction] &&
        a.textureMatches &&
        same(a.screenPosition, a.expected),
      'Native Gold Source PC artwork or native offset is stale',
    )
  }
  try {
    check(testInput, 'Native Gold requires --show and native input')
    check(
      !process.env.OPENARCANUM_SOURCE_PC_GAIT || process.env.OPENARCANUM_SOURCE_PC_GAIT === 'walk',
      'Native Gold uses the default Walk intent',
    )
    check(
      screenshotPath &&
        path.isAbsolute(screenshotPath) &&
        path.extname(screenshotPath) === '.png' &&
        !fs.existsSync(screenshotPath) &&
        screenshotPath.startsWith(path.join(path.resolve(__dirname, '../..'), 'local-data/test-results') + path.sep),
      'Native Gold needs a fresh absolute PNG under local-data/test-results',
    )
    report.inputProof = inputProof()
    const window = BrowserWindow.fromWebContents(contents)
    check(window && !window.isDestroyed(), 'Native Gold window unavailable')
    const outer = window!.getBounds(),
      content = window!.getContentBounds(),
      display = electronScreen.getDisplayMatching(outer),
      area = display.workArea,
      contained = (
        a: { x: number; y: number; width: number; height: number },
        b: { x: number; y: number; width: number; height: number },
      ) =>
        a.width > 0 &&
        a.height > 0 &&
        a.x >= b.x &&
        a.y >= b.y &&
        a.x + a.width <= b.x + b.width &&
        a.y + a.height <= b.y + b.height
    report.windowGeometry = {
      kind: 'unchanged-default-1280x900',
      outer,
      content,
      display: { id: display.id, scaleFactor: display.scaleFactor, bounds: display.bounds, workArea: area },
    }
    check(
      content.width === 1280 && content.height === 900 && contained(content, outer) && contained(outer, area),
      'Native Gold default window is outside actual display',
    )
    await button('start-game')
    const initial = await waitFor(
      s =>
        s.ready &&
        !s.mapLoading &&
        s.frameCount > 2 &&
        s.map === MAP &&
        centered(s) &&
        s.ui.canvasVisible &&
        s.ui.pauseEnabled &&
        s.ui.pausePressed === 'false' &&
        s.inventory.known &&
        s.inventory.status === 'ready',
      'Native Gold completed UI/inventory did not become ready',
      100000,
    )
    checkStand(initial)
    check(
      initial.authority.version === 24 && !initial.authority.paused && same(initial.player.location, [84191, 90237]),
      'Native Gold protocol/spawn changed',
    )
    check(
      Number.isSafeInteger(initial.session.pid) &&
        initial.session.pid > 0 &&
        typeof initial.session.socketId === 'string' &&
        initial.session.connected,
      'Native Gold has no actual local authority',
    )
    session = { ...initial.session, scriptEpoch: initial.authority.scriptEpoch, mapEpoch: initial.authority.mapEpoch }
    const gold = initial.inventory.items.filter(
      (row: Value) =>
        row.type === 'Gold' &&
        row.prototypeId === 9076 &&
        row.canDrop &&
        row.weight === 0 &&
        Number.isInteger(row.quantity) &&
        row.quantity > 1 &&
        row.quantity <= 0x7fffffff,
    )
    check(gold.length === 1, 'Native Gold requires one actual positive partial-drop holding')
    selectedId = gold[0].id
    const originalQuantity = gold[0].quantity,
      amount = Math.min(7, originalQuantity - 1),
      location = initial.player.location
    check(
      !initial.targets.some((row: Value) => row.type === 'Gold' && same(row.location, location)) &&
        initial.nearbyContainers.length === 0,
      'Native Gold at-feet tile already contains a Gold/junk-pile target',
    )
    report.initial = initial
    report.selected = { id: selectedId, quantity: originalQuantity, amount, location }
    report.runtimeLimits = await evaluate(
      String.raw`(()=>{const fs=require('node:fs'),v8=require('node:v8'),read=file=>{const fd=fs.openSync(file,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW);try{const b=Buffer.alloc(65537);let n=0;while(n<b.length){const x=fs.readSync(fd,b,n,b.length-n,null);if(!x)break;n+=x}if(n>65536)throw Error('Native Gold limit read exceeded bounds');return b.toString('utf8',0,n)}finally{fs.closeSync(fd)}},limits=read('/proc/self/limits'),data=/^Max data size\s+(\d+)\s+(\d+)\s+bytes\s*$/m.exec(limits),core=/^Max core file size\s+(\d+)\s+(\d+)\s+bytes\s*$/m.exec(limits),stat=read('/proc/self/stat'),heap=v8.getHeapStatistics(),selected=values=>values.filter(v=>/^(?:--max[-_]old[-_]space[-_]size|--max[-_]semi[-_]space[-_]size|--js-flags)(?:=|$)/.test(v)).slice(0,16).map(v=>v.slice(0,1024)),nodeOptions=process.env.NODE_OPTIONS;return{role:'renderer',pid:process.pid,processGroup:Number(stat.slice(stat.lastIndexOf(')')+1).trim().split(/\s+/)[2]),heapLimitBytes:heap.heap_size_limit,totalHeapBytes:heap.total_heap_size,usedHeapBytes:heap.used_heap_size,dataSoftBytes:data?Number(data[1]):null,dataHardBytes:data?Number(data[2]):null,coreSoftBytes:core?Number(core[1]):null,coreHardBytes:core?Number(core[2]):null,nodeOptions:nodeOptions===undefined?null:nodeOptions.slice(0,512),nodeOptionsTruncated:typeof nodeOptions==='string'&&nodeOptions.length>512,selectedArgv:selected(process.argv),selectedExecArgv:selected(process.execArgv)}})()`,
    )
    await waitFor(
      s => s.ui.amount?.max === String(originalQuantity) && !s.ui.amount.disabled && s.ui.dropEnabled,
      'Native Gold selected amount control did not become ready',
      5000,
    )
    const field = await visibleControl('[data-gold-drop-amount]', selectedId)
    check(field, 'Native Gold amount input unavailable')
    click(field)
    contents.sendInputEvent({ type: 'keyDown', keyCode: 'A', modifiers: ['control'] })
    contents.sendInputEvent({ type: 'keyUp', keyCode: 'A', modifiers: ['control'] })
    for (const char of String(amount)) contents.sendInputEvent({ type: 'char', keyCode: char })
    report.inputs.push({
      action: 'type-gold-amount',
      kind: 'native-text',
      itemId: selectedId,
      value: String(amount),
      ...field,
    })
    await waitFor(
      s => s.ui.amount?.value === String(amount) && !s.ui.amount.disabled && s.ui.dropEnabled,
      'Native Gold amount input did not settle',
      5000,
    )
    await button('drop-gold-amount', selectedId)
    const dropped = await waitFor(
      s => {
        const cmd = s.authority.lastCommand
        if (
          cmd?.type !== 'drop' ||
          cmd.status !== 'completed' ||
          cmd.id <= (initial.authority.lastCommand?.id ?? 0) ||
          s.ground?.action !== 'drop' ||
          s.ground.status !== 'completed' ||
          !s.inventory.known ||
          s.inventory.status !== 'ready' ||
          s.requests.ground ||
          s.requests.transfer
        )
          return false
        const target = s.targets.find((row: Value) => row.id === cmd.result?.targetId)
        return (
          target?.type === 'Gold' &&
          target.prototypeId === 9076 &&
          target.id !== selectedId &&
          same(target.location, location) &&
          s.inventory.items.some((row: Value) => row.id === selectedId && row.quantity === originalQuantity - amount)
        )
      },
      'Native Gold partial Drop did not publish its actual new target/private remainder',
      40000,
    )
    checkStand(dropped)
    check(same(dropped.player.location, location), 'Native Gold partial Drop moved its owner')
    droppedId = dropped.authority.lastCommand.result.targetId
    report.dropped = dropped
    const published = await waitFor(
        s =>
          s.dropped?.id === droppedId &&
          s.dropped.state === 'ground' &&
          !!s.dropped.presentation &&
          !s.dropped.presentation.artwork.loading,
        'Native Gold public presentation did not load',
        20000,
      ),
      publicGold = published.dropped,
      e = publicGold.presentation,
      art = e.artwork
    check(
      publicGold.target?.id === droppedId &&
        publicGold.target.available &&
        publicGold.prototypeId === 9076 &&
        publicGold.template?.type === 'Gold' &&
        same(publicGold.template.keys, ['Base', 'Visual']) &&
        !publicGold.hasQuantity &&
        !published.targets.find((row: Value) => row.id === droppedId).hasQuantity,
      'Native Gold public projection leaked private quantity or lost its template',
    )
    check(
      e.sourcePath === droppedId &&
        e.type === 'Gold' &&
        e.prototype === 9076 &&
        e.ground &&
        !e.gameplayComponents &&
        e.tileRegistered &&
        e.sectorRegistered &&
        art.path === art.expectedPath &&
        art.stage === art.expectedStage &&
        art.frame === art.expectedFrame &&
        art.textureMatches &&
        art.width > 0 &&
        art.height > 0 &&
        art.attached &&
        art.effective &&
        art.alpha > 0 &&
        art.onScreen,
      'Native Gold actual sprite/texture/occupancy is not coherent',
    )
    report.publicGold = published
    const choice = await visibleControl('#ground-target')
    check(choice, 'Native Ground select unavailable')
    const index = await evaluate(
      `(()=>{const s=document.querySelector('#ground-target');if(!s||s.disabled||s.options.length>128)return -1;return Array.from(s.options).findIndex(o=>o.value===${JSON.stringify(droppedId)})})()`,
    )
    check(Number.isInteger(index) && index >= 0, 'Native Ground select omits actual dropped Gold')
    click(choice)
    for (const key of ['Home', ...Array.from({ length: index }, () => 'Down'), 'Enter']) {
      contents.sendInputEvent({ type: 'keyDown', keyCode: key })
      contents.sendInputEvent({ type: 'keyUp', keyCode: key })
    }
    report.inputs.push({ action: 'select-dropped-gold', kind: 'native-select', targetId: droppedId, index, ...choice })
    const selected = await waitFor(
      s => s.ui.groundSelected === droppedId && s.ui.pickupEnabled,
      'Native Ground select did not choose dropped Gold',
      5000,
    )
    checkStand(selected)
    const image = await contents.capturePage()
    check(image.getSize().width === 1280 && image.getSize().height === 900, 'Native Gold PNG dimensions changed')
    const png = image.toPNG()
    check(png.length > 1024, 'Native Gold PNG is empty')
    fs.mkdirSync(path.dirname(screenshotPath!), { recursive: true })
    fs.writeFileSync(screenshotPath!, png, { flag: 'wx' })
    report.screenshot = path.resolve(screenshotPath!)
    report.screenshotProof = {
      bytes: png.length,
      sha256: sha(png),
      width: 1280,
      height: 900,
      phase: 'after-partial-drop-before-pickup',
    }
    await button('pickup-ground-item')
    const picked = await waitFor(
      s =>
        s.authority.lastCommand?.type === 'pickup' &&
        s.authority.lastCommand.status === 'completed' &&
        s.authority.lastCommand.id > dropped.authority.lastCommand.id &&
        s.ground?.action === 'pickup' &&
        s.ground.status === 'completed' &&
        s.inventory.known &&
        s.inventory.status === 'ready' &&
        !s.requests.ground &&
        !s.requests.transfer &&
        !s.targets.some((row: Value) => row.id === droppedId) &&
        s.dropped?.state !== 'ground' &&
        s.inventory.items.some((row: Value) => row.id === selectedId && row.quantity === originalQuantity),
      'Native Gold Pickup did not restore the actual selected holding and hide its incoming target',
      40000,
    )
    checkStand(picked)
    check(same(picked.player.location, location), 'At-feet native Gold Pickup moved its owner')
    report.picked = picked
    await delay(700)
    const idle = await waitFor(
      s => s.inventory.known && s.inventory.status === 'ready' && !s.requests.inventory,
      'Native Gold private inventory did not settle after idle',
      5000,
    )
    check(
      !idle.error &&
        same(idle.authority.lastCommand, picked.authority.lastCommand) &&
        same(idle.inventory.items, picked.inventory.items) &&
        !idle.targets.some((row: Value) => row.id === droppedId),
      'Idle native ticks replayed or changed completed Gold transfer',
    )
    checkStand(idle)
    report.idle = idle
    check(same(inputProof(), report.inputProof), 'Native Gold selected derived inputs changed')
    check(report.inputs.length === 5, 'Native Gold input sequence changed')
    report.ok = true
    report.elapsedMs = Date.now() - started
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    report.last = last ?? null
    report.elapsedMs = Date.now() - started
  }
  return report
}
module.exports = { runSourcePcGoldSmoke }
