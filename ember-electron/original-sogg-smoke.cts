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
const GAYLIN_SEED = `${MAIN}/Sector/1314/1409/Npc/E15F5BEB-54BF-4531-82DA-84DA2BC623FC.json`
const staticPath = (map: string, x: number, y: number, ordinal: number) =>
  `${map}/Sector/${y}/${x}/Scenery/static-${createHash('sha256').update(JSON.stringify([map, x, y, ordinal])).digest('hex')}.json`
const ENTRANCES = [83, 85].map(ordinal => staticPath(MAIN, 1409, 1315, ordinal))
const RETURN = staticPath(TEMPLE, 1, 1, 102)

/** Optional private-source witness. All mutations use ordinary controls/client
 * intentions. Reads may inspect the replica/checkpoint, never edit its stats,
 * scripts, membership, NPC placement, saves or collision to make a test pass. */
async function runOriginalSoggSmoke(contents: WebContents, { timeout = 539000, testInput = false, moduleId, checkpointPath, screenshotPath }: Options = {}) {
  const verifyStartup = process.argv.includes('--verify-original-startup')
  const verifyGenerator = process.argv.includes('--verify-original-generator')
  const started = Date.now(), report: Record<string, RendererValue> = { ok: false, scenario: 'original-sogg-social-world-travel', nativeInputRequested: testInput,
    inputs: [], limitations: 'Bounded original Sogg DLG/SCR, source FOLLOW/SO/SC ranges and reviewed ordinary-critter ART frame motion/cadence, plus SCR1321/1322 temple travel. Route selection, distinct safe arrivals, private dialogue freezing and retained runtime instances are modern engine policies. No complete dialogue/campaign, full original navigation or Wine runtime parity claim.' }
  const privacyErrors: string[] = [], observerSnapshots: RendererValue[] = [], walkingArtwork: RendererValue[] = [], runningArtwork: RendererValue[] = [], sourceMotion: RendererValue[] = []
  let observer: Socket | undefined, last: RendererValue, originalPid: number, originalSocket: string, expectedMap = MAIN
  let starterIds: { gold: string; clothing: string } | undefined
  let generatedIdentity: { id: string; sourceId: string; templateHash: string } | undefined
  let generatorSource: RendererValue, generatorCheckpoint: RendererValue
  const authorityTrace: RendererValue[] = [], timingErrors: string[] = []
  let checkpointCopySequence = 0, droppedAuthorityTimings = 0
  const check = (condition: unknown, message: string): void => { if (!condition) throw new Error(message) }
  async function evaluate(source: string): Promise<RendererValue> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try { return await Promise.race([contents.executeJavaScript(source), new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Original Sogg witness exceeded its time limit')), Math.max(1, started + timeout - Date.now()))
    })]) } finally { clearTimeout(timer) }
  }
  // Optional diagnostics observe the actual transport and callback boundaries;
  // they preserve the command's original Promise, result and rejection.
  async function installAuthorityTiming() {
    if (!verifyGenerator) return
    const installed = await evaluate(`(()=>{const authority=globalThis.AGate?._engine?.client?.authority;
      if(!authority||typeof authority.command!=='function'||typeof authority.onSnapshot!=='function')return false;
      const previous=globalThis.__openArcanumSoggAuthorityTiming;
      if(previous?.authority===authority)return true;
      const diagnostic={authority,trace:[],dropped:0,sequence:0,commandDescriptor:Object.getOwnPropertyDescriptor(authority,'command'),
        snapshotDescriptor:Object.getOwnPropertyDescriptor(authority,'onSnapshot'),originalCommand:authority.command,originalSnapshot:authority.onSnapshot};
      const record=row=>{try{if(diagnostic.trace.length<50000)diagnostic.trace.push({sequence:++diagnostic.sequence,...row});else diagnostic.dropped++}catch{}};
      const identity=self=>({hostPid:${originalPid},socketId:typeof self.socket?.id==='string'?self.socket.id:null,
        revision:self.snapshot?.revision??null,mapId:self.snapshot?.mapId??null,mapEpoch:self.snapshot?.mapEpoch??null,scriptEpoch:self.snapshot?.scriptEpoch??null});
      const errorFields=error=>({message:typeof error?.message==='string'?error.message:String(error),code:typeof error?.code==='string'?error.code:null});
      diagnostic.commandWrapper=function(...args){const start=performance.now(),startedAt=Date.now(),commandId=this.nextId,
        actorId=typeof args[0]==='string'?args[0]:null,type=typeof args[1]==='string'?args[1]:null,initial=identity(this);
        record({event:'command-start',commandId,actorId,type,startedAt,...initial});
        const completed=(status,value)=>{try{record({event:'command-end',commandId,actorId,type,startedAt,endedAt:Date.now(),durationMs:performance.now()-start,status,
          ...identity(this),...(status==='resolved'?{ackId:value?.id??null,ackMapId:value?.mapId??null,ackMapEpoch:value?.mapEpoch??null}:errorFields(value))})}catch{}};
        try{const result=Reflect.apply(diagnostic.originalCommand,this,args);result.then(value=>completed('resolved',value),error=>completed('rejected',error));return result}
        catch(error){completed('threw',error);throw error}};
      diagnostic.snapshotWrapper=function(...args){const start=performance.now(),startedAt=Date.now(),snapshot=args[0],
        actor=snapshot?.actors?.find(row=>row.id===authority.actorId),terminal=actor?.lastCommand;
        let failure=null;
        try{return Reflect.apply(diagnostic.originalSnapshot,this,args)}catch(error){failure=errorFields(error);throw error}
        finally{record({event:'snapshot-callback',hostPid:${originalPid},socketId:authority.socket?.id??null,startedAt,endedAt:Date.now(),durationMs:performance.now()-start,
          revision:snapshot?.revision??null,mutationRevision:snapshot?.mutationRevision??null,mapId:snapshot?.mapId??null,mapEpoch:snapshot?.mapEpoch??null,scriptEpoch:snapshot?.scriptEpoch??null,
          checkpointBusy:snapshot?.checkpoint?.busy??null,terminal:terminal?{id:terminal.id,type:terminal.type,status:terminal.status,
            kind:terminal.result?.kind??null,savedAt:terminal.result?.savedAt??null}:null,error:failure})}};
      authority.command=diagnostic.commandWrapper;authority.onSnapshot=diagnostic.snapshotWrapper;
      globalThis.__openArcanumSoggAuthorityTiming=diagnostic;return true})()`)
    check(installed, 'Original generator authority timing did not attach to the actual client')
  }
  async function collectAuthorityTiming(restore = false) {
    if (!verifyGenerator) return
    try {
      const collected = await evaluate(`(()=>{const diagnostic=globalThis.__openArcanumSoggAuthorityTiming;if(!diagnostic)return null;
        const result={trace:diagnostic.trace.splice(0),dropped:diagnostic.dropped};diagnostic.dropped=0;
        if(${restore}){const authority=diagnostic.authority;
          if(authority.command===diagnostic.commandWrapper){if(diagnostic.commandDescriptor)Object.defineProperty(authority,'command',diagnostic.commandDescriptor);else delete authority.command}
          if(authority.onSnapshot===diagnostic.snapshotWrapper){if(diagnostic.snapshotDescriptor)Object.defineProperty(authority,'onSnapshot',diagnostic.snapshotDescriptor);else delete authority.onSnapshot}
          delete globalThis.__openArcanumSoggAuthorityTiming}return result})()`)
      if (collected) { authorityTrace.push(...collected.trace); droppedAuthorityTimings += collected.dropped }
    } catch (error) { timingErrors.push(error instanceof Error ? error.message : String(error)) }
  }
  function preserveCheckpoint() {
    if (!verifyGenerator) return
    check(checkpointPath && screenshotPath, 'Original generator diagnostics need a private report sibling for checkpoints')
    const bytes = fs.readFileSync(checkpointPath!), prefix = path.resolve(screenshotPath!.replace(/\.png$/i, ''))
    if (process.env.OPENARCANUM_DATA_PATH) {
      const relative = path.relative(path.resolve(process.env.OPENARCANUM_DATA_PATH), prefix)
      check(path.isAbsolute(relative) || relative.startsWith(`..${path.sep}`), 'Checkpoint diagnostics must stay outside the source fixture')
    }
    fs.mkdirSync(path.dirname(prefix), { recursive: true })
    let file: string
    for (;;) {
      file = `${prefix}.checkpoint-${String(++checkpointCopySequence).padStart(3, '0')}.json`
      try { fs.writeFileSync(file, bytes, { flag: 'wx' }); break }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error }
    }
    ;(report.originalGenerator.savedCheckpointFiles ||= []).push({ path: file, sha256: createHash('sha256').update(bytes).digest('hex'), byteLength: bytes.length })
  }
  async function read() {
    last = await evaluate(`(()=>{const client=globalThis.AGate?._engine?.client,game=client?.ready?client.getDevelopmentState():null;
      const entities=client?.ready?[...client.world.entityManager.entities.values()]:[],entity=entities.find(row=>row.sourcePath===${JSON.stringify(SOGG)}),armor=entities.find(row=>row.sourcePath===${JSON.stringify(ARMOR)});
      const sprite=entity?.visual?.classes?.current?.sprite,iso=sprite?.iso,pose=client?.authorityState?.npcs?.find(row=>row.id===${JSON.stringify(SOGG)});
      const expected=pose?.sourcePose&&iso?.projector.project({x:pose.location[0]*40,y:pose.location[1]*40,z:iso.isoZ||0},{x:pose.sourcePose.screenOffset[0],y:pose.sourcePose.screenOffset[1]});
      const attached=node=>{for(;node;node=node.parent)if(node===client?.scene?.pixi?.stage)return true;return false};
      const generatedNpcs=${verifyGenerator}?client?.authorityState?.generatedNpcs:null;
      const generated=generatedNpcs?.objects.map(row=>{const entity=entities.find(entity=>entity.sourcePath===row.id),sprite=entity?.visual?.classes?.current?.sprite,iso=sprite?.iso,
        template=client?.generatedNpcTemplates?.get(row.sourceId),source=entities.find(entity=>entity.sourcePath===row.sourceId),current=entity?.visual?.classes?.current,
        bounds=iso?.getBounds(),screen=client?.scene?.pixi?.screen,tile=entity?.map?.getTile(entity.base.location.x,entity.base.location.y),
        active=!!entity&&entity.map===client.map&&!client.stopped&&!client.mapLoading,off=entity?.scriptOff??entity?.base.flags.has('Off'),
        visibilityBlocked=!!entity?.base.flags.hasAny(['Destroyed','Inventory','DontDraw']),roofCovered=active&&tile?.outdoor===false&&!!client?.scene?.roofLayer?.isCovered(entity.base.location,true),
        expectedVisible=active&&!off&&!visibilityBlocked&&!roofCovered;
        return{id:row.id,sourceId:row.sourceId,templateHash:row.templateHash,instances:entities.filter(entity=>entity.sourcePath===row.id).length,
          entity:entity?{id:entity.id,sourcePath:entity.sourcePath,type:entity.base.type,prototype:entity.base.prototype,mapId:entity.map.id,
            location:[entity.base.location.x,entity.base.location.y],components:entity.components.map(type=>type.componentName||type.name).sort(),
            hasPrototype:!!entity.prototype,off:entity.scriptOff??entity.base.flags.has('Off'),privateComponents:['npc','critter','item','container','spell'].filter(key=>!!entity[key]),
            same:!globalThis.__openArcanumGeneratedNpcReference||globalThis.__openArcanumGeneratedNpcReference===entity,
            tileRegistered:entity.map.getTile(entity.base.location.x,entity.base.location.y)?.Npc?.[entity.id]===entity,
            sectorRegistered:entity.map.getSectorFromLocation(entity.base.location)?.entities.get(entity.id)===entity,
            rendered:!!iso&&attached(iso),visible:!!iso?.visible,loading:!!sprite?.loading,path:sprite?.path,frame:sprite?.frame,direction:sprite?.stage,
            active,tileOutdoor:tile?.outdoor,roofCovered,visibilityBlocked,expectedVisible,
            onScreen:!!bounds&&!!screen&&bounds.width>0&&bounds.height>0&&bounds.x+bounds.width>0&&bounds.y+bounds.height>0&&bounds.x<screen.width&&bounds.y<screen.height,
            palette:sprite?.variant,width:iso?.texture?.frame?.width||0,height:iso?.texture?.frame?.height||0,
            art:current?Object.fromEntries(['type','artIdentityVersion','resourcePath','rawId','race','gender','armor','shield','weapon','animation','stage','frame','variant','palette'].filter(key=>current[key]!==undefined).map(key=>[key,current[key]])):null}:null,
          template:template?{sourceId:template.sourceId,templateHash:template.templateHash,document:template.document}:null,
          sourceOff:source?.base.flags.has('Off'),sourceRendered:attached(source?.visual?.classes?.current?.sprite?.iso),
          privateChildReplica:entities.some(entity=>entity.id.startsWith(row.id+'#child:')||entity.sourcePath?.startsWith(row.id+'#child:'))}})||null;
      let commandReady=false,pauseReady=false;try{client.assertAuthorityCommandReady({allowPaused:true,allowCombatAction:true,allowUnable:true});commandReady=pauseReady=true}
      catch(error){pauseReady=error.code==='BUSY'&&error.message==='Player is already moving'}
      return{error:document.querySelector('[role="alert"]')?.textContent||game?.error||null,game,
        session:{pid:game?.authority?.serverPid,socketId:client?.authority?.socket?.id,connected:!!client?.authority?.socket?.connected},
        npc:entity?{id:entity.id,sourcePath:entity.sourcePath,prototype:entity.base.prototype,mapId:entity.map.id,
          location:[entity.base.location.x,entity.base.location.y],npcFlags:[...entity.npc.flags],critterFlags:[...entity.critter.flags],
          inventory:entity.critter.inventory.map(row=>({...row})),rendered:!!iso&&attached(iso),visible:!!iso?.visible,
          loading:!!sprite?.loading,path:sprite?.path,frame:sprite?.frame,direction:sprite?.stage,
          screenPosition:iso?[iso.x,iso.y]:null,expectedScreenPosition:expected?[Math.round(expected.x),Math.round(expected.y)]:null,
          pose,width:iso?.texture?.frame?.width||0,height:iso?.texture?.frame?.height||0,
          tileRegistered:entity.map.getTile(entity.base.location.x,entity.base.location.y)?.Npc?.[entity.id]===entity,
          sectorRegistered:entity.map.getSectorFromLocation(entity.base.location)?.entities.get(entity.id)===entity,
          sourceInstances:entities.filter(row=>row.sourcePath===${JSON.stringify(SOGG)}).length,
          same:!globalThis.__openArcanumSoggReference||globalThis.__openArcanumSoggReference===entity}:null,
        armor:armor?{id:armor.sourcePath,prototype:armor.base.prototype,mapId:armor.map.id,location:[armor.base.location.x,armor.base.location.y],
          parent:armor.item.parent,invLocation:armor.item.invLocation,inventoryFlag:armor.base.flags.has('Inventory'),hasSprite:!!armor.visual?.classes?.current?.sprite,
          same:!globalThis.__openArcanumSoggArmorReference||globalThis.__openArcanumSoggArmorReference===armor}:null,
        managedNpcs:client?.authorityState?.managedNpcs,activeNpcIds:client?.authorityState?.npcs?.map(row=>row.id),
        generatedNpcs,generated,scriptObjectIds:${verifyGenerator}?[...client?.scriptObjects?.keys()||[]]:null,
        activeSpeakerIds:client?.authorityState?.conversationTargets?.map(row=>row.id),
        targets:client?.authorityState?.scriptTargets?.map(row=>({...row,mapId:entities.find(entity=>entity.sourcePath===row.id)?.map.id})),
        checkpoint:client?.checkpointState||null,ui:{mapLoading:!!document.querySelector('[data-map-loading]'),
          inventoryText:[...document.querySelectorAll('[data-inventory-items] li span')].map(row=>row.textContent.trim()),
          checkpointBusy:document.querySelector('[data-checkpoint-panel]')?.getAttribute('aria-busy')==='true',commandReady,pauseReady,
          options:[...document.querySelectorAll('[data-option-id]')].map(row=>row.dataset.optionId)}}})()`)
    const npc = last?.npc, animation = npc?.pose?.sourcePose?.animation
    if (npc?.rendered && npc.visible && !npc.loading && npc.width > 0 && npc.height > 0 && npc.pose?.sourcePose) {
      check(npc.pose.movement === null && JSON.stringify(npc.pose.location) === JSON.stringify(npc.location), 'Source Sogg received competing tile interpolation or stale logical occupancy')
      const matchedClip = npc.path?.endsWith(animation ? animation.mode === 'run' ? '/Run' : '/Walk' : '/Stand')
      if (matchedClip) {
        check(npc.frame === (animation?.frame || 0), 'Source Sogg artwork frame disagrees with its announced motion frame')
        check(JSON.stringify(npc.screenPosition) === JSON.stringify(npc.expectedScreenPosition), 'Source Sogg screen position disagrees with its announced native offset')
      }
      const artwork = animation?.mode === 'walk' ? walkingArtwork : animation?.mode === 'run' ? runningArtwork : undefined
      if (matchedClip && artwork && artwork.length < 16) artwork.push({ path: npc.path, location: [...npc.location], width: npc.width, height: npc.height,
        frame: npc.frame, direction: npc.direction, sourcePose: npc.pose.sourcePose, screenPosition: npc.screenPosition })
    }
    return last
  }
  const ready = (state: RendererValue, allowMovingPause = false) => state.game?.ready && state.session.connected && state.game.map.id === expectedMap &&
    !state.ui.mapLoading && !state.ui.checkpointBusy && (state.ui.commandReady || allowMovingPause && state.ui.pauseReady) && !!state.npc && !state.npc.loading &&
    (state.npc.mapId === state.game.map.id ? state.npc.rendered && state.npc.visible && state.npc.width > 0 && state.npc.height > 0 : !state.npc.rendered)
  const idle = (state: RendererValue) => ready(state) && !state.game.player.moving
  const sourceIdle = (state: RendererValue) => state.npc?.pose?.sourcePose?.animation === null
  const separation = (state: RendererValue) => Math.max(...state.npc.location.map((value: number, axis: number) => Math.abs(value - state.game.player.location[axis])))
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
  async function reply(id: number, line: number | null, allowSourceArtworkLoading = false) {
    check(!allowSourceArtworkLoading || id === 191 && line === null, 'Artwork-loading acknowledgement is restricted to the one-shot source SO reply')
    const before = await read(); check(before.game.conversation?.status === 'ready' && before.game.conversation.options.some((row: RendererValue) => row.id === String(id)), `Source Sogg response${id} was not offered`)
    await input('reply-conversation', `globalThis.AGate._engine.client.replyConversation(${JSON.stringify(String(id))})`, String(id))
    // SO can finish while its first Walk clip loads. Acknowledge the private
    // close from authority readiness, then pause its actual moving pose; the
    // existing pause/checkpoint checks still require loaded, rendered artwork.
    const closed = (state: RendererValue) => (allowSourceArtworkLoading ? state.game?.ready && state.session.connected &&
      state.game.map.id === expectedMap && !state.ui.mapLoading && !state.ui.checkpointBusy && state.ui.commandReady &&
      !state.game.player.moving && state.npc?.mapId === expectedMap : idle(state)) && state.game.conversation?.status === 'closed'
    return line === null ? waitFor(closed, `Source Sogg reply${id} did not close`) : page(line, `Source Sogg reply${id} did not continue`)
  }
  async function close() {
    await input('close-conversation', 'globalThis.AGate._engine.client.closeConversation()')
    return waitFor(state => idle(state) && state.game.conversation?.status === 'closed', 'Authoritative original Close did not acknowledge')
  }
  async function pause(paused: boolean, allowMoving = false) {
    if ((await read()).game.authority.pause?.paused !== paused) await input('toggle-pause', `globalThis.AGate._engine.client.setPaused(${paused})`)
    return waitFor(state => (allowMoving ? ready(state, true) : idle(state)) && state.game.authority.pause?.paused === paused, 'Original Sogg pause did not settle')
  }
  async function refreshCharacter() {
    await input('refresh-character', 'globalThis.AGate._engine.client.refreshCharacter()')
    return waitFor(state => idle(state) && state.game?.character?.status === 'ready', 'Private character view did not refresh')
  }
  function captureGeneratorSource() {
    const dataPath = process.env.OPENARCANUM_DATA_PATH
    check(dataPath, 'Original generator witness requires its explicit frozen private data directory')
    const root = path.resolve(dataPath!), readFile = (relative: string) => {
      check(typeof relative === 'string' && relative.length > 0 && !relative.includes('\\') && !relative.split('/').some(part => !part || part === '.' || part === '..'), 'Invalid generator proof path')
      const file = path.resolve(root, relative); check(file.startsWith(`${root}${path.sep}`), 'Generator proof escaped the private data directory')
      return fs.readFileSync(file)
    }
    const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
    const descriptorBytes = readFile('rules/OriginalGenerators.json'), descriptor = JSON.parse(descriptorBytes.toString('utf8'))
    check(descriptor.format === 'openarcanum-original-generators' && descriptor.version === 1 && descriptor.profile === 'source-gaylin-generator-copy-v1' &&
      descriptor.mapId === MAIN && descriptor.seed.sourceId === GAYLIN_SEED && descriptor.children.length === 7, 'Original generator proof is not the exact reviewed Gaylin closure')
    const verified = (file: RendererValue) => { const bytes = readFile(file.path); check(digest(bytes) === file.sha256, 'Original generator source proof hash changed'); return bytes }
    verified(descriptor.seed.source)
    const facts = JSON.parse(verified(descriptor.seed.facts).toString('utf8')), runtime = JSON.parse(verified(descriptor.seed.runtime).toString('utf8'))
    const current = runtime.Visual?.classes?.current, rawId = facts.effectiveFields?.CURRENT_AID >>> 0
    check(runtime.Base?.prototype === 17139 && rawId === 0x24802020 && current?.type === 'Critter' && current.artIdentityVersion === 1 &&
      current.race === 'Human' && current.gender === 'Female' && current.armor === 'CityDweller' && current.shield === 'None' &&
      current.weapon === 'Unarmed' && current.animation === 'Stand' && current.stage === 'South' && current.frame === 0 && current.variant === 2,
      'Original generator proof lost its source-normalized Stand artwork')
    const art = descriptor.visualSources.arts.find((row: RendererValue) => row.rawId === rawId)
    check(art?.sourceEntry === 'art/critter/hmf/hmfcdxaa.ART', 'Original generator source Stand ART is missing'); verified(art.file)
    const clipPath = ['Critter', current.race, current.gender, current.armor, current.shield, current.weapon, current.animation].join('/')
    const stageBytes = readFile(`Gfx/2D/${clipPath}/${current.variant}/${current.stage}/Stage.json`), stage = JSON.parse(stageBytes.toString('utf8'))
    const frame = stage.frames?.[`${clipPath}/${current.variant}/${current.stage}/${current.frame}`]
    check(frame?.frame?.w > 0 && frame.frame.h > 0 && frame.trimmed === false, 'Original generator source atlas frame is missing')
    generatorSource = { sourceId: descriptor.seed.sourceId, descriptorSha256: digest(descriptorBytes), sourceSha256: descriptor.seed.source.sha256,
      runtimeSha256: descriptor.seed.runtime.sha256, art: { rawId, sourceEntry: art.sourceEntry, sha256: art.file.sha256 },
      clipPath, direction: current.stage, frame: current.frame, palette: current.variant, width: frame.frame.w, height: frame.frame.h, atlasSha256: digest(stageBytes) }
    report.originalGenerator = { requested: true, source: generatorSource, stages: [], checkpoints: [], restores: [],
      limitations: 'The camera only changes client presentation. Births and event10 callbacks use the authoritative source scheduler/interest policy. This tour witnesses saved peaceful/far recurrence, the attached exact source Stand atlas and correct roof occlusion. Visible NPC frame acceptance is deferred until ordinary interior entry when the shop roof covers Gaylin. The tour does not move the PC near Gaylin or claim completed barter.' }
  }
  function assertGeneratedNpc(state: RendererValue, stage: string) {
    const roster = state.generatedNpcs, row = roster?.objects?.[0], replica = state.generated?.[0], entity = replica?.entity, template = replica?.template
    check(roster?.version === 1 && roster.templates?.length === 1 && roster.objects?.length === 1 && state.generated?.length === 1 &&
      row?.sourceId === GAYLIN_SEED && row.mapId === MAIN && !row.off && JSON.stringify(row.location) === '[84107,90215]' &&
      Object.keys(row).sort().join(',') === 'id,location,mapId,off,sourceId,templateHash' &&
      roster.templates[0].sourceId === row.sourceId && roster.templates[0].templateHash === row.templateHash,
      `Original generator must retain exactly one approved public birth: ${stage}`)
    check(template?.sourceId === row.sourceId && template.templateHash === row.templateHash && /^[a-f0-9]{64}$/.test(row.templateHash) &&
      createHash('sha256').update(JSON.stringify(template.document)).digest('hex') === row.templateHash,
      `Original generated presentation disagrees with the captured source hash: ${stage}`)
    check(replica.instances === 1 && entity?.id === row.id && entity.sourcePath === row.id && entity.type === 'Npc' && entity.prototype === 17139 &&
      entity.mapId === row.mapId && JSON.stringify(entity.location) === JSON.stringify(row.location) && entity.off === false && entity.same &&
      JSON.stringify(entity.components) === '["Base","Visual"]' && !entity.hasPrototype && entity.privateComponents.length === 0 &&
      entity.tileRegistered && entity.sectorRegistered && replica.sourceOff && !replica.sourceRendered && !replica.privateChildReplica,
      `Original generated client graph lost identity/placement or acquired private source components: ${stage}`)
    check(!entity.loading && entity.path === generatorSource.clipPath && entity.direction === generatorSource.direction && entity.frame === generatorSource.frame &&
      entity.palette === generatorSource.palette && entity.width === generatorSource.width && entity.height === generatorSource.height &&
      entity.art.artIdentityVersion === 1 && entity.art.animation === 'Stand', `Original generated NPC lost its exact retained source Stand atlas/frame: ${stage}`)
    check(!entity.visibilityBlocked && entity.visible === entity.expectedVisible && entity.active === (state.game.map.id === MAIN) &&
      (!entity.active || entity.rendered) && (!entity.roofCovered || entity.tileOutdoor === false && !entity.visible),
      `Original generated NPC visibility disagrees with active-map/source flags/roof occlusion: ${stage}`)
    check(!JSON.stringify({ roster, active: state.activeNpcIds, speakers: state.activeSpeakerIds, targets: state.targets, scripts: state.scriptObjectIds,
      ground: state.game.authority.groundItems }).includes(`${row.id}#child:`), `Original generated child identity leaked into the client public view: ${stage}`)
    if (generatedIdentity) check(row.id === generatedIdentity.id && row.sourceId === generatedIdentity.sourceId && row.templateHash === generatedIdentity.templateHash,
      `Original generated birth identity/hash changed across travel or host restore: ${stage}`)
    else generatedIdentity = { id: row.id, sourceId: row.sourceId, templateHash: row.templateHash }
    if (state.game.map.id !== MAIN) check(!entity.rendered && !state.activeNpcIds.includes(row.id) && !state.activeSpeakerIds.includes(row.id),
      `Inactive original generated NPC acquired an active-map sprite/target: ${stage}`)
    return { stage, roster, replica }
  }
  async function verifyGeneratedNpc(stage: string) {
    const state = await waitFor(state => { const entity = state.generated?.[0]?.entity; return idle(state) && state.generatedNpcs?.objects?.length === 1 &&
      !!entity && !entity.loading && entity.width > 0 && entity.height > 0 && (!entity.active || entity.rendered) },
      `Original generator did not publish its real scheduled birth: ${stage}`, 30000)
    report.originalGenerator.stages.push(assertGeneratedNpc(state, stage))
    await evaluate(`(()=>{const client=globalThis.AGate._engine.client;globalThis.__openArcanumGeneratedNpcReference||=[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(generatedIdentity!.id)})})()`)
    if (stage !== 'initial fresh world') return
    report.inputs.push({ action: 'camera-original-generated-npc', kind: 'presentation-only', id: generatedIdentity!.id })
    try {
      await evaluate(`(()=>{const client=globalThis.AGate._engine.client,entity=[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(generatedIdentity!.id)});
        if(!entity||entity.map!==client.map)throw new Error('Generated NPC camera target is not on the active map');client.scene.setCameraLocation(entity.base.location)})()`)
      const rendered = await waitFor(state => { const entity = state.generated?.[0]?.entity; return !!entity && entity.rendered && entity.visible === entity.expectedVisible &&
        (entity.roofCovered || entity.expectedVisible && entity.onScreen) && !entity.loading && entity.width > 0 && entity.height > 0 },
        'Original generated NPC Stand atlas or source roof visibility did not settle', 30000)
      const entity = rendered.generated[0].entity
      check(entity.path === generatorSource.clipPath && entity.direction === generatorSource.direction && entity.frame === generatorSource.frame &&
        entity.palette === generatorSource.palette && entity.width === generatorSource.width && entity.height === generatorSource.height &&
        entity.art.artIdentityVersion === 1 && entity.art.animation === 'Stand', 'Original generated NPC did not retain the exact source Stand frame/palette/bounds')
      report.originalGenerator.render = { ...assertGeneratedNpc(rendered, 'source Stand atlas and roof camera witness'),
        atlasAcceptance: 'accepted', visibleFrameAcceptance: entity.roofCovered ? 'deferred-until-ordinary-interior-entry' : 'witnessed',
        screenshotScope: entity.roofCovered ? 'Shop exterior with correctly roof-occluded NPC; exact attached Stand atlas verified from renderer state.' : 'Visible source Stand frame after camera-only pan.' }
      const file = path.resolve(screenshotPath ? screenshotPath.replace(/\.png$/i, '') + '.generator.png' : checkpointPath! + '.generator.png')
      fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, (await contents.capturePage()).toPNG()); report.originalGenerator.screenshotPath = file
    } finally {
      report.inputs.push({ action: 'camera-return-to-player', kind: 'presentation-only' })
      await evaluate('(()=>{const client=globalThis.AGate._engine.client;client.scene.setCameraLocation(client.player.base.location)})()')
    }
  }
  function assertGeneratedCheckpoint(document: RendererValue) {
    const world = document.originalGenerators, calendar = document.originalCalendar, clock = document.scripts?.engine?.clockMs,
      retained = world?.retained?.[0], birth = retained?.birth, ai = retained?.ai, social = document.originalSocial,
      npcFlags = social?.flags?.find((row: RendererValue) => row.id === birth?.id)?.npcFlags
    check(world?.version === 3 && world.retained?.length === 1 && world.generator?.births?.length === 1 && world.generator.concurrent === 1 &&
      retained.active && birth.id === generatedIdentity?.id && birth.sourceId === GAYLIN_SEED && birth.mapId === MAIN && JSON.stringify(birth.location) === '[84107,90215]' &&
      JSON.stringify(world.generator.births[0]) === JSON.stringify(birth), 'Checkpoint lost the exact active retained original generator birth')
    const delays = new Set(Array.from({ length: 31 }, (_, distance) => 250 + Math.floor(4750 * distance / 30)))
    check(Number.isSafeInteger(clock) && clock >= 0 && ai?.version === 2 && ai.objectId === birth.id && ai.sourceId === birth.sourceId &&
      ai.profile === 'source-gaylin79-330-66' && /^[a-f0-9]{64}$/.test(ai.contentIdentity) && ai.contentIdentity === world.generator.contentIdentity &&
      Number.isSafeInteger(ai.callbacks) && ai.callbacks >= 0 &&
      Number.isSafeInteger(ai.clockGameMs) && ai.clockGameMs >= birth.createdAtGameMs && ai.clockGameMs <= clock &&
      Number.isSafeInteger(ai.nextDueGameMs) && delays.has(ai.nextDueGameMs - ai.clockGameMs) && [0x700042, 0x700202].includes(npcFlags) && !Object.hasOwn(ai, 'npcFlags') &&
      (ai.callbacks !== 0 || ai.nextDueGameMs === birth.initialAiDueGameMs), 'Checkpoint lost the native event10 schedule or shared NPC flags')
    check(calendar?.version === 1 && calendar.clockGameMs === clock && /^[a-f0-9]{64}$/.test(calendar.contentIdentity) &&
      Number.isSafeInteger(calendar.days) && calendar.days >= 0 && Number.isSafeInteger(calendar.milliseconds) && calendar.milliseconds >= 0 && calendar.milliseconds <= 86400000 &&
      BigInt(calendar.days) * 86400000n + BigInt(calendar.milliseconds) === 54000000n + BigInt(clock), 'Checkpoint original calendar disagrees with the saved elapsed game clock')
    check(social?.party?.members?.some((row: RendererValue) => row.id === birth.id) &&
      social?.party?.members?.some((row: RendererValue) => row.id === GAYLIN_SEED) &&
      social?.reaction?.npcs?.some((row: RendererValue) => row.id === birth.id) &&
      social?.reaction?.npcs?.some((row: RendererValue) => row.id === GAYLIN_SEED), 'Generated social registration replaced the source actor or lost saved memory')
    return { clockGameMs: clock, birth, ai, calendar, npcFlags }
  }
  async function verifyStartingInventory(stage: string) {
    if (verifyGenerator) await verifyGeneratedNpc(stage)
    if (!verifyStartup) return
    // Inventory refresh has no dedicated UI button. This is a private read;
    // all gameplay changes in this witness still use ordinary controls.
    report.inputs.push({ action: 'refresh-inventory', kind: 'private-read' })
    await evaluate('globalThis.AGate._engine.client.refreshInventory()')
    const state = await waitFor(state => idle(state) && state.game.inventory?.status === 'ready', `Original starter inventory did not settle: ${stage}`)
    const rows = state.game.inventory.items, gold = rows.find((row: RendererValue) => row.type === 'Gold'), clothing = rows.find((row: RendererValue) => row.type === 'Armor')
    check(rows.length === 2 && gold?.prototypeId === 9076 && gold.quantity === 400 && gold.weight === 0 && gold.slot === 0 &&
      clothing?.prototypeId === 8069 && clothing.weight === 40 && clothing.slot === 1 && clothing.equippedSlot === undefined && clothing.equipSlots === undefined &&
      clothing.weightProfile === 'original-starting-armor-v1' && clothing.canDrop === undefined,
      `Original starter quantities, list order or carried clothing changed: ${stage}`)
    check(state.game.inventory.carrying?.supported && state.game.inventory.carrying.weight === 40 && state.game.inventory.carrying.capacity === 4000 &&
      state.ui.inventoryText.some((text: string) => text.includes(gold.label) && text.includes('400')) && state.ui.inventoryText.some((text: string) => text.includes(clothing.label)),
      `Original starter inventory text or source carrying weight is missing: ${stage}`)
    if (starterIds) check(gold.id === starterIds.gold && clothing.id === starterIds.clothing, `Original starter identities changed: ${stage}`)
    else starterIds = { gold: gold.id, clothing: clothing.id }
    ;(report.startingInventory ||= []).push({ stage, inventory: state.game.inventory, text: state.ui.inventoryText })
  }
  async function refreshCompanions() {
    // The empty companion pane has no Refresh button. This is a read-only
    // owner projection; all membership changes above still use dialogue UI.
    const available = await evaluate(`!!document.querySelector('[data-action="refresh-companions"]')`)
    if (available) await input('refresh-companions', 'globalThis.AGate._engine.client.refreshCompanions()')
    else { report.inputs.push({ action: 'refresh-companions', kind: 'private-read' }); await evaluate('globalThis.AGate._engine.client.refreshCompanions()') }
    return waitFor(state => idle(state) && state.game?.companions?.status === 'ready', 'Private dynamic companion view did not refresh')
  }
  async function checkpoint(action: 'save' | 'load', allowMoving = false) {
    const before = await read()
    const restoring = verifyGenerator && action === 'load' ? saved() : null
    await input(action === 'save' ? 'save-checkpoint' : 'load-checkpoint', `globalThis.AGate._engine.client.${action === 'save' ? 'saveCheckpoint()' : 'loadCheckpoint()'}`)
    const state = await waitFor(state => (allowMoving ? ready(state) : idle(state)) && state.checkpoint?.status === 'completed' && state.game.authority.actor.lastCommand?.id > (before.game.authority.actor.lastCommand?.id || 0) &&
      state.game.authority.actor.lastCommand.type === action, `Original Sogg ${action} did not settle`, 90000)
    if (action === 'save') preserveCheckpoint()
    if (verifyGenerator) {
      if (restoring) {
        assertGeneratedNpc(state, 'checkpoint load')
        generatorCheckpoint = { originalGenerators: restoring.originalGenerators, originalCalendar: restoring.originalCalendar, originalSocial: restoring.originalSocial, clockGameMs: restoring.scripts.engine.clockMs }
        report.originalGenerator.restores.push({ ...assertGeneratedCheckpoint(restoring), roster: state.generatedNpcs, pid: state.session.pid })
      } else {
        const document = saved(), witness = assertGeneratedCheckpoint(document)
        if (generatorCheckpoint) {
          check(JSON.stringify(document.originalGenerators) === JSON.stringify(generatorCheckpoint.originalGenerators) &&
            JSON.stringify(document.originalCalendar) === JSON.stringify(generatorCheckpoint.originalCalendar) &&
            JSON.stringify(document.originalSocial) === JSON.stringify(generatorCheckpoint.originalSocial) && document.scripts.engine.clockMs === generatorCheckpoint.clockGameMs,
            'Paused original generated AI/calendar/social state changed after same/fresh-host checkpoint restore')
          generatorCheckpoint = undefined
        }
        report.originalGenerator.checkpoints.push(witness)
      }
    }
    return state
  }
  function saved() {
    check(checkpointPath, 'Original Sogg witness needs its isolated save slot')
    const document = JSON.parse(fs.readFileSync(checkpointPath!, 'utf8'))
    if (verifyStartup) {
      const marker = document.originalStartup, owner = document.ownership.owners.find((row: RendererValue) => row.id === '16086.json')
      check(document.version === 54 && marker?.phase === 'complete' && marker.goldId === starterIds?.gold && marker.clothingId === starterIds?.clothing &&
        marker.clothingPrototypeId === 8069 && marker.rejectedClothingId === null && owner?.inventoryIndex === 2 &&
        JSON.stringify(owner.items) === JSON.stringify([{ id: marker.goldId, slot: 0 }, { id: marker.clothingId, slot: 1 }]) &&
        document.currency.quantities.find((row: RendererValue) => row.id === marker.goldId)?.quantity === 400 &&
        document.currency.caches.find((row: RendererValue) => row.id === '16086.json')?.goldId === marker.goldId &&
        document.ownership.items.find((row: RendererValue) => row.id === marker.goldId)?.inventoryLocation === 0,
        'Checkpoint lost the original initializer marker, Gold grid or retained carried inventory')
    }
    if (verifyGenerator) assertGeneratedCheckpoint(document)
    return document
  }
  function member(document: RendererValue) { return document.originalSocial?.party.members.find((row: RendererValue) => row.id === SOGG) }
  function savedBrain(document: RendererValue) {
    const rows = document.ai?.maps?.flatMap((row: RendererValue) => row.state.brains.filter((brain: RendererValue) => brain.id === SOGG))
    check(rows?.length === 1, 'Source Sogg checkpoint requires exactly one authoritative brain')
    return rows[0]
  }
  function assertWaiting(document: RendererValue) {
    check(document.version === 54 && member(document)?.state === 'waiting' && member(document).leaderId === '0' &&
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
      if(${verifyGenerator})globalThis.__openArcanumGeneratedNpcReference=rows.find(row=>row.sourcePath===${JSON.stringify(generatedIdentity?.id || '')});
      return !!globalThis.__openArcanumSoggReference&&!!globalThis.__openArcanumSoggArmorReference})()`)
  }
  function assertSavedPlacement(document: RendererValue, mapId: string, point: readonly number[]) {
    const partitions = document.ai?.maps?.filter((row: RendererValue) => row.state.brains.some((brain: RendererValue) => brain.id === SOGG))
    check(document.version === 54 && document.ai?.version === 2 && partitions?.length === 1 && partitions[0].mapId === mapId &&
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
  async function sourceMovingCheckpoint() {
    const mode = 'walk'
    const moving = await waitFor(state => state.game?.ready && state.session.connected && state.game.map.id === expectedMap &&
      !state.ui.mapLoading && !state.ui.checkpointBusy && state.ui.pauseReady && state.npc.pose?.sourcePose?.animation?.mode === mode &&
      !state.game.player.moving, 'Source SO did not announce a native Walk frame with the PC idle', 30000)
    const paused = await pause(true, true), pose = paused.npc.pose
    check(pose?.sourcePose?.animation !== null, 'Native pause arrived after the source movement child finished')
    await delay(175); const frozen = await read()
    check(JSON.stringify(frozen.npc.pose) === JSON.stringify(pose) && frozen.npc.frame === paused.npc.frame &&
      JSON.stringify(frozen.npc.screenPosition) === JSON.stringify(paused.npc.screenPosition), 'Paused wall time advanced the native source frame, tile or offset')
    await checkpoint('save', true); const document = saved(), brain = savedBrain(document)
    check(brain.originalFollow?.locomotion?.mode === mode && brain.movement === null &&
      JSON.stringify(brain.location) === JSON.stringify(pose.location) && brain.originalFollow.locomotion.frame === pose.sourcePose.animation.frame &&
      JSON.stringify(brain.originalFollow.locomotion.screenOffset) === JSON.stringify(pose.sourcePose.screenOffset),
      'Moving source checkpoint lost exact native frame, offset, gait or logical tile')
    const loaded = await checkpoint('load', true)
    check(loaded.game.authority.pause.paused && JSON.stringify(loaded.npc.pose) === JSON.stringify(pose) && loaded.npc.frame === paused.npc.frame &&
      JSON.stringify(loaded.npc.screenPosition) === JSON.stringify(paused.npc.screenPosition), 'Moving source checkpoint restore changed the accepted native pose')
    await delay(175); const replayFrozen = await read()
    check(JSON.stringify(replayFrozen.npc.pose) === JSON.stringify(pose), 'Restored source clock consumed paused wall time')
    await checkpoint('save', true); const restored = savedBrain(saved())
    check(JSON.stringify(restored.originalFollow) === JSON.stringify(brain.originalFollow), 'Moving source checkpoint replay changed its captured path, frame deadline or center phase')
    await pause(false, true)
    return { moving, paused, frozen, savedBrain: brain, loaded, replayFrozen, restoredBrain: restored }
  }
  async function moveForFollow(preferred: readonly [number, number] = [84194, 90237], nearRange: 2 | 5 = 2) {
    const before = await read(), motionStart = sourceMotion.length
    // Camera-only framing keeps the preferred source floor and starting actor
    // inside one native view; all logical travel still uses ordinary input.
    await evaluate(`(()=>{const client=globalThis.AGate._engine.client,p=client.player.base.location;client.scene.setCameraLocation(new p.constructor([Math.floor((p.x+${preferred[0]})/2),Math.floor((p.y+${preferred[1]})/2)]))})()`)
    await delay(100)
    const goal = await evaluate(`(()=>{const client=globalThis.AGate._engine.client,p=client.player.base.location,npc=[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(SOGG)}),n=npc.base.location;
      const candidates=[${JSON.stringify(preferred)}];for(let d=${nearRange + 3};d<=12;d++)for(let dx=-d;dx<=d;dx++)for(let dy=-d;dy<=d;dy++)if(Math.max(Math.abs(dx),Math.abs(dy))===d)candidates.push([p.x+dx,p.y+dy]);
      for(const [x,y] of candidates){
        const tile=client.map.getTile(x,y);if(!tile?.type||!tile.sprite||client.map.isTileBlocked(x,y)||Math.max(Math.abs(x-n.x),Math.abs(y-n.y))<=${nearRange + 2})continue;
        const route=client.map.pathFind.findPath(p,new p.constructor([x,y]));if(route.length<2||route.length>48)continue;
        const b=tile.sprite.iso.getBounds(),canvas=document.querySelector('#render2d'),r=canvas.getBoundingClientRect(),s=client.scene.pixi.screen,boundary=new client.scene.pixi.renderer.events.rootBoundary.constructor(client.scene.pixi.stage);
        for(const fy of [.5,.35,.65])for(const fx of [.5,.35,.65]){const px=b.x+b.width*fx,py=b.y+b.height*fy;
          const screenX=Math.round(r.left+px*r.width/s.width),screenY=Math.round(r.top+py*r.height/s.height);
          if(px>=0&&py>=0&&px<s.width&&py<s.height&&boundary.hitTest(px,py)===tile.sprite.iso&&document.elementFromPoint(screenX,screenY)===canvas)return{tile:[x,y],x:screenX,y:screenY};
        }
      }return null})()`)
    check(goal, 'No ordinary reachable unobscured floor goal can witness Sogg follow in the bounded source region')
    if (testInput) { report.inputs.push({ action: 'move-for-follow', kind: 'native-floor', ...goal }); click(goal) }
    else { report.inputs.push({ action: 'move-for-follow', kind: 'client-intention', tile: goal.tile }); await evaluate(`(()=>{globalThis.AGate._engine.client.movePlayerTo(${JSON.stringify(goal.tile)}).catch(()=>{});return true})()`) }
    const moved = await waitFor(state => idle(state) && JSON.stringify(state.game.player.location) === JSON.stringify(goal.tile), 'Normal leader floor movement did not complete', 90000)
    const followed = await waitFor(state => idle(state) && sourceIdle(state) && JSON.stringify(state.npc.location) !== JSON.stringify(before.npc.location) && separation(state) <= nearRange + 2,
      'Same original Sogg did not follow through source collision to its declared spacing', 30000)
    const childStops = sourceMotion.slice(motionStart).filter(row => row.mapId === expectedMap && row.stopped && row.stoppedMode === 'run' && row.distance <= nearRange)
    check(childStops.length > 0, `Source FOLLOW never stopped its running child inside the captured near range${nearRange}`)
    return { goal: goal.tile, nearRange, finalActivationRange: nearRange + 2, childStops, before: before.npc.location, moved, followed }
  }
  async function positionForSpread() {
    const goal = await evaluate(`(()=>{const client=globalThis.AGate._engine.client,p=client.player.base.location,npc=[...client.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(SOGG)}),n=npc.base.location;
      for(const [dx,dy] of [[0,2],[2,0],[0,-2],[-2,0],[2,2],[2,-2],[-2,2],[-2,-2]]){
        const x=n.x+dx,y=n.y+dy,target=[x-Math.sign(dx)*6,y-Math.sign(dy)*6],tile=client.map.getTile(x,y);
        if(!tile?.type||!tile.sprite||client.map.isTileBlocked(x,y)||client.map.isTileBlocked(...target))continue;
        const route=client.map.pathFind.findPath(p,new p.constructor([x,y])),separation=client.map.pathFind.findPath(n,new p.constructor(target));
        if(route.length<2||route.length>24||separation.length<2||separation.length>24)continue;
        const b=tile.sprite.iso.getBounds(),canvas=document.querySelector('#render2d'),r=canvas.getBoundingClientRect(),s=client.scene.pixi.screen,boundary=new client.scene.pixi.renderer.events.rootBoundary.constructor(client.scene.pixi.stage);
        for(const fy of [.5,.35,.65])for(const fx of [.5,.35,.65]){const px=b.x+b.width*fx,py=b.y+b.height*fy,screenX=Math.round(r.left+px*r.width/s.width),screenY=Math.round(r.top+py*r.height/s.height);
          if(px>=0&&py>=0&&px<s.width&&py<s.height&&boundary.hitTest(px,py)===tile.sprite.iso&&document.elementFromPoint(screenX,screenY)===canvas)return{tile:[x,y],separationTarget:target,x:screenX,y:screenY}}
      }return null})()`)
    check(goal, 'No normal reachable leader floor yields an open source SO separation path in this region')
    if (testInput) { report.inputs.push({ action: 'position-for-spread', kind: 'native-floor', ...goal }); click(goal) }
    else { report.inputs.push({ action: 'position-for-spread', kind: 'client-intention', ...goal }); await evaluate(`globalThis.AGate._engine.client.movePlayerTo(${JSON.stringify(goal.tile)})`) }
    const state = await waitFor(state => idle(state) && sourceIdle(state) && JSON.stringify(state.game.player.location) === JSON.stringify(goal.tile), 'Ordinary leader positioning for source SO did not finish')
    check(separation(state) < 3, 'Source SO requires the normally moved leader inside the strict spread separation range')
    return { goal, state }
  }
  function receive(snapshot: RendererValue) {
    const forbidden = new Set(['conversationId', 'journal', 'originalSocial', 'originalStartup', 'currency', 'goldId', 'party', 'reaction', 'offeredOptions', 'leaderId', 'unspentPoints', 'attributes'])
    const inspect = (value: RendererValue) => { if (!value || typeof value !== 'object') return; for (const [key, child] of Object.entries(value)) {
      if (forbidden.has(key)) privacyErrors.push(`Observer received private field ${key}`); inspect(child)
    } }
    inspect(snapshot)
    if (starterIds && [starterIds.gold, starterIds.clothing].some(id => JSON.stringify(snapshot).includes(id))) privacyErrors.push('Observer received a private original starting-item identity')
    if (verifyGenerator) {
      const roster = snapshot.generatedNpcs, row = roster?.objects?.[0]
      if (roster?.version !== 1 || roster.templates?.length !== 1 || roster.templates[0].sourceId !== GAYLIN_SEED ||
        roster.templates[0].templateHash !== generatedIdentity?.templateHash || !Array.isArray(roster.objects) || roster.objects.length > 1 ||
        row && (row.id !== generatedIdentity?.id || row.sourceId !== GAYLIN_SEED || row.templateHash !== generatedIdentity?.templateHash ||
          Object.keys(row).sort().join(',') !== 'id,location,mapId,off,sourceId,templateHash')) privacyErrors.push('Observer received an unreviewed original generated NPC roster')
      if (generatedIdentity && JSON.stringify(snapshot).includes(`${generatedIdentity.id}#child:`)) privacyErrors.push('Observer received a private generated inventory child identity')
    }
    const placements = snapshot.managedNpcs?.objects?.filter((row: RendererValue) => row.id === SOGG)
    if (snapshot.version !== 24 || snapshot.managedNpcs?.version !== 1 || placements?.length !== 1 ||
        Object.keys(placements[0]).sort().join(',') !== 'id,location,mapId' ||
        snapshot.npcs.some((row: RendererValue) => row.id === SOGG) !== (placements[0].mapId === snapshot.mapId)) {
      privacyErrors.push('Observer received an incomplete original NPC world placement or an inactive-map pose')
    }
    const npc = snapshot.npcs.find((row: RendererValue) => row.id === SOGG)
    if (npc) {
      if (Object.keys(npc).sort().join(',') !== 'id,location,movement,sourcePose' || npc.movement !== null || !npc.sourcePose) privacyErrors.push('Source Sogg observer pose has competing movement or missing native frame metadata')
      const previous = sourceMotion.at(-1), identity = JSON.stringify(npc)
      const leader = snapshot.actors.find((row: RendererValue) => row.id === '0'), distance = leader ? Math.max(...npc.location.map((value: number, axis: number) => Math.abs(value - leader.location[axis]))) : null
      if (previous?.identity !== identity && sourceMotion.length < 3000) sourceMotion.push({ revision: snapshot.revision, serverTime: snapshot.serverTime, mapId: snapshot.mapId,
        location: npc.location, leaderLocation: leader?.location, distance, sourcePose: npc.sourcePose, identity,
        stopped: previous?.mapId === snapshot.mapId && !!previous?.sourcePose?.animation && npc.sourcePose?.animation === null,
        stoppedMode: previous?.sourcePose?.animation?.mode || null,
        crossing: !!previous && previous.mapId === snapshot.mapId && JSON.stringify(previous.location) !== JSON.stringify(npc.location) })
    }
    observerSnapshots.push(snapshot); if (observerSnapshots.length > 1000) observerSnapshots.shift()
  }
  async function observe() {
    const session = await evaluate('globalThis.AGate._engine.client.options.authoritySession')
    observer = io(session.url, { auth: { version: 24, token: session.observerToken }, transports: ['websocket'], reconnection: false, autoConnect: false, forceNew: true, timeout: 5000 })
    observer.on('authority:snapshot', receive); observer.on('authority:presentation', () => privacyErrors.push('Observer received private presentation'))
    await new Promise<void>((resolve, reject) => { observer!.once('connect', resolve); observer!.once('connect_error', reject); observer!.connect() })
    const joined = await observer.timeout(5000).emitWithAck('authority:join', { version: 24 })
    check(joined?.ok && joined.role === 'observer', 'Original Sogg observer did not join'); receive(joined.snapshot)
  }
  async function reload() {
    await collectAuthorityTiming()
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
    await installAuthorityTiming()
    await rememberInstances(); await observe()
    await pause(true)
    const loaded = await checkpoint('load'); await refreshCharacter(); await refreshCompanions()
    const restored = await read(); continuity(restored)
    return { initial, loaded, restored }
  }
  try {
    check(!moduleId && checkpointPath, 'Original Sogg smoke requires a declared private source default and isolated checkpoint')
    if (verifyGenerator) captureGeneratorSource()
    await input('start-game', `document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(state => idle(state) && state.game.authority.conversationTargets.some((row: RendererValue) => row.id === SOGG), 'Private source Sogg region did not start', 90000)
    originalPid = report.initial.session.pid; originalSocket = report.initial.session.socketId
    await installAuthorityTiming()
    await rememberInstances()
    await verifyStartingInventory('initial fresh world')
    await observe(); await refreshCharacter(); check(attribute(await read(), 'charisma') === 8, 'Initial checked source CH must be8')
    report.firstTalk = await talk(1); await reply(2, 27); await reply(29, 41); await reply(43, 60)
    report.ch8Refusal = await reply(62, 76); await reply(78, null)
    await refreshCharacter(); await input('increase-attribute', `globalThis.AGate._engine.client.spendCharacterPoint('charisma')`, 'charisma', 'statId')
    report.purchased = await waitFor(state => attribute(state, 'charisma') === 9 && state.game.character.unspentPoints === 4, 'Normal CH9 purchase did not spend exactly one CP')
    await talk(1); await reply(3, 41); report.joined = await reply(44, 73); await reply(74, null)
    report.activeFollower = await refreshCompanions(); check(report.activeFollower.game.companions.companions.some((row: RendererValue) => row.id === SOGG && row.ownerId === '0' && row.order === 'follow'), 'Source JO did not grant private same-NPC follow capability')
    report.follow = await moveForFollow([84201, 90250])
    report.crossSectorFollow = report.follow
    check(Math.floor(report.crossSectorFollow.followed.game.player.location[1] / 64) === 1410 &&
      Math.floor(report.crossSectorFollow.followed.npc.location[1] / 64) === 1410, 'Both original actors must reach the adjacent sector before checkpoint restoration'); continuity(report.follow.followed)
    report.spreadPosition = await positionForSpread()
    await talk(79); await reply(82, 190); report.spreadReply = await reply(191, null, true)
    report.spreadMovingCheckpoint = await sourceMovingCheckpoint()
    report.spreadOut = await waitFor(state => idle(state) && sourceIdle(state) && separation(state) >= 3 && separation(state) <= 6 &&
      JSON.stringify(state.npc.location) !== JSON.stringify(report.spreadPosition.state.npc.location), 'Original DLG191 SO did not finish its source separation child', 30000)
    await pause(true); await checkpoint('save'); report.spreadCheckpoint = saved()
    check((report.spreadCheckpoint.originalSocial.flags.find((row: RendererValue) => row.id === SOGG)?.npcFlags & 0x10) !== 0,
      'Original DLG191 SO did not persist the source AiSpreadOut flag')
    await pause(false)
    report.spreadFollow = await moveForFollow([84196, 90247], 5)
    await talk(79); await reply(82, 190); report.stayCloseReply = await reply(193, null)
    await pause(true); await checkpoint('save'); report.stayCloseCheckpoint = saved()
    check((report.stayCloseCheckpoint.originalSocial.flags.find((row: RendererValue) => row.id === SOGG)?.npcFlags & 0x10) === 0,
      'Original DLG193 SC did not clear the saved source AiSpreadOut flag')
    await pause(false)
    report.stayCloseFollow = await moveForFollow([84194, 90245], 2)
    report.templeFollowerTravel = await travel(TEMPLE, [83, 98], 1321, ENTRANCES, true)
    report.templeFollower = await refreshCompanions()
    await verifyStartingInventory('temple travel')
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
    await verifyStartingInventory('same-host checkpoint')
    check(attribute(await read(), 'charisma') === 9 && !(await read()).game.companions.companions.some((row: RendererValue) => row.id === SOGG), 'Same-host load lost purchased CH or waiting membership')
    const waitingFreshHost = await freshHostLoad('waiting-follower')
    report.freshInitial = waitingFreshHost.initial; report.freshLoaded = waitingFreshHost.loaded; report.freshRestored = waitingFreshHost.restored
    await verifyStartingInventory('fresh-host waiting checkpoint')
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
    await verifyStartingInventory('fresh-host dismissed checkpoint')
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
    check(walkingArtwork.length > 0, 'Original Sogg SO did not render its resolved source Walk artwork')
    check(runningArtwork.length > 0, 'Original Sogg FOLLOW did not render its exact source Run artwork')
    check(sourceMotion.some(row => row.crossing && row.sourcePose?.animation && row.sourcePose.screenOffset.some((value: number) => value !== 0)),
      'Source logical crossing never retained a nonzero native frame offset')
    report.walkingArtwork = walkingArtwork; report.runningArtwork = runningArtwork
    report.sourceMotion = sourceMotion.map(({ identity: _identity, ...row }) => row)
    if (verifyGenerator) {
      check(report.originalGenerator.stages.length === 5 && report.originalGenerator.checkpoints.some((row: RendererValue) => row.ai.callbacks > 0) &&
        report.originalGenerator.restores.length >= 3 && report.originalGenerator.render && report.originalGenerator.screenshotPath,
        'Original generator witness did not cover all five stages, native AI recurrence, restores and attached source atlas/roof visibility')
      report.originalGenerator.ok = true
    }
    if (screenshotPath) { const file = path.resolve(screenshotPath); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, (await contents.capturePage()).toPNG()); report.screenshotPath = file }
    report.ok = true
  } catch (error) { report.error = error instanceof Error ? error.message : String(error); report.state = last || await read().catch(() => null); report.privacyErrors = privacyErrors }
  finally {
    await collectAuthorityTiming(true)
    if (verifyGenerator && report.originalGenerator) report.originalGenerator.authorityTiming = { trace: authorityTrace, dropped: droppedAuthorityTimings, errors: timingErrors,
      scope: 'Observed actual authority.command Promise settlement and synchronous onSnapshot callbacks. No command payloads, private responses or transport deadlines are modified.' }
    observer?.removeAllListeners(); observer?.disconnect()
    report.walkingArtwork = walkingArtwork; report.runningArtwork = runningArtwork
    report.sourceMotion = sourceMotion.map(({ identity: _identity, ...row }) => row)
    await evaluate('delete globalThis.__openArcanumSoggReference;delete globalThis.__openArcanumSoggArmorReference;delete globalThis.__openArcanumGeneratedNpcReference').catch(() => {})
  }
  return report
}
module.exports = { runOriginalSoggSmoke }
