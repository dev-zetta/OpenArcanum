// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const { MAX_CHECKPOINT_BYTES } =
  require('../../@openarcanum/agate/src/server/authority/CheckpointStore.ts') as typeof import('../../@openarcanum/agate/src/server/authority/CheckpointStore')
const { BrowserWindow, screen: electronScreen } = require('electron') as typeof import('electron')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { attachSourceSpeechTurnObserver } = require('./source-lukan-speech-turn-observer.cts') as {
  attachSourceSpeechTurnObserver(
    contents: WebContents,
    context: {
      speakerId: string
      mapId: string
      pid: number
      socketId: string
      sessionId: string
      scriptEpoch: number
      mapEpoch: number
    },
    deadline: number,
  ): Promise<{ read(): Promise<Value>; dispose(): Promise<Value> }>
}
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  screenshotPath?: string
  checkpointPath?: string
}
const MAP = 'Arcanum1-024-fixed',
  LUKAN = MAP + '/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json'
const SOURCE = {
  stage: 'local-data/workshops/source-lukan-talk-attempt4',
  files: [
    ['staging-report.json', 8388608, 5756771, 'f9c0f87699d4e8dba1617f8549d3b883f1ed4be45275e9be7fe7c5111a4105b3'],
    [
      'data/rules/OriginalFloatingSpeech.json',
      65536,
      240,
      '98b11c1f58cccece20a4ec7f445ad08d3ee5276d52662d26e8f86b42bf19830a',
    ],
    [
      'data/Original/Fonts/229/Flare12Font.art',
      65536,
      21122,
      'fc88f695a07daf048888fd9101751c473a9af33dbe5115a0a68627c38f930fd8',
    ],
    [
      'data/rules/OriginalPcMotion.json',
      65536,
      9173,
      '613fd10c0a819b4224dffedd05be8d3f691698f32a67747e9d1c70b40ded5a37',
    ],
    [
      'data/scripts/arcanum/manifest.json',
      2097152,
      1424463,
      '5bc60ab4b9f64c51445773fb72cfb26d9ef22741a3bd02ff5fe3dc7e70e5d55c',
    ],
    [
      'data/rules/dialogues/01041.json',
      1048576,
      163547,
      '530268aa45db03ab871cb6e9238d99c38901033d2e4b0dc316a119c1031070d3',
    ],
    [
      'data/Arcanum1-024-fixed/Map.json',
      65536,
      280,
      '3c5db27566839f19ff8aa612707437f44efb394f2b8c562b312ee6fe382f4b31',
    ],
  ] as const,
}
const hash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')
/** Actual owner controls only. Renderer scripts observe bounded scalar state and
 * locate DOM controls; they never invoke gameplay, set flags/poses or clocks. */
async function runSourceLukanFloatingSmoke(
  contents: WebContents,
  { timeout = 179000, testInput = false, moduleId, screenshotPath, checkpointPath }: Options = {},
) {
  const turnWitness = process.env.OPENARCANUM_SOURCE_LUKAN_SPEECH_TURN === '1'
  const started = Date.now(),
    report: Record<string, Value> = {
      ok: false,
      scenario: 'source-lukan-native-talk-float400',
      inputs: [],
      pages: [],
      scope:
        'One real declared Source4 server and native owner UI; original first meeting, Persuasion purchase/replies, real GF1015/LF8 checkpoint proof, next Talk SCR1041 Float400, real Font229/200px bitmap sprite and strict local6000ms expiry while authority paused. No Wine raster comparison, turn-needed goal53, RunTo, audio or full campaign acceptance.',
    }
  let turnGoal: Value = null,
    turnObserver: Awaited<ReturnType<typeof attachSourceSpeechTurnObserver>> | null = null
  const directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
  let last: Value,
    phase = 'admission',
    session: { pid: number; socketId: string; sessionId: string; scriptEpoch: number; mapEpoch: number } | undefined
  const check = (value: unknown, message: string): void => {
      if (!value) throw Error(message)
    },
    same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  const mark = (value: string) => {
    phase = value
    console.log('OPENARCANUM_LUKAN_FLOAT_STEP ' + value)
  }
  async function evaluate(source: string): Promise<Value> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(Error('Lukan renderer read timed out')),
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
        'Lukan input is not a bounded regular file: ' +
          JSON.stringify({ file: path.basename(file), bytes: before.size, maximum, regular: before.isFile() }),
      )
      const bytes = Buffer.alloc(before.size + 1)
      let count = 0
      while (count < bytes.length) {
        const n = fs.readSync(fd, bytes, count, bytes.length - count, count)
        if (!n) break
        count += n
      }
      check(count === before.size, 'Lukan input size changed')
      for (const after of [fs.fstatSync(fd), fs.statSync(file)])
        check(
          same(
            [before.dev, before.ino, before.size, before.mtimeMs, before.ctimeMs],
            [after.dev, after.ino, after.size, after.mtimeMs, after.ctimeMs],
          ),
          'Lukan input changed during read',
        )
      return {
        path: file,
        bytes: count,
        sha256: hash(bytes.subarray(0, count)),
        ...(file === checkpointPath ? { document: JSON.parse(bytes.subarray(0, count).toString('utf8')) } : {}),
      }
    } finally {
      fs.closeSync(fd)
    }
  }
  function inputProof() {
    const root = path.resolve(__dirname, '../..'),
      stage = path.join(root, SOURCE.stage),
      data = path.join(stage, 'data'),
      manifest = path.join(data, 'scripts/arcanum/manifest.json')
    check(!moduleId && !process.env.OPENARCANUM_MODULE, 'Lukan needs real Source4, not an owned module')
    check(
      process.env.OPENARCANUM_DATA_PATH &&
        path.resolve(root, process.env.OPENARCANUM_DATA_PATH) === data &&
        process.env.OPENARCANUM_DEVELOPMENT_MAP === MAP,
      'Lukan needs exact Source4 data/map',
    )
    check(
      process.env.OPENARCANUM_SCRIPT_MANIFEST &&
        path.resolve(root, process.env.OPENARCANUM_SCRIPT_MANIFEST) === manifest,
      'Lukan script manifest differs',
    )
    check(
      !process.argv.some(v => v.startsWith('--script-flags')),
      'Lukan must earn original flags through native dialogue',
    )
    return SOURCE.files.map(([file, maximum, bytes, sha256]) => {
      const row = inputFile(path.join(stage, file), maximum)
      check(row.bytes === bytes && row.sha256 === sha256, 'Lukan derived input pin changed')
      return row
    })
  }
  async function read() {
    last =
      await evaluate(`(()=>{const c=globalThis.AGate?._engine?.client,a=c?.authorityState,p=c?.player,controller=c?.originalFloatingSpeech,group=controller?.group,model=controller?.state,
  canvas=document.querySelector('#render2d'),r=canvas?.getBoundingClientRect(),style=canvas&&getComputedStyle(canvas),speech=a?.originalFloatingSpeech,actor=speech?.actors.find(row=>row.id===${JSON.stringify(LUKAN)}),conv=c?.conversationState,
  pause=document.querySelector('[data-action="toggle-pause"]'),panels=document.querySelector('[data-interaction-stack]'),persuasion=c?.characterState?.skills?.rows?.find(row=>row.id==='persuasion');
  let speaker=null,count=0;for(const e of c?.map?.entityManager?.entities.values()??[]){if(++count>10000)throw Error('Lukan actor lookup bound exceeded');if(e.sourcePath==="Arcanum1-024-fixed/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json"){if(speaker)throw Error('Lukan actor allocation is ambiguous');speaker=e}}
  const npc=a?.npcs.find(row=>row.id==="Arcanum1-024-fixed/Sector/1315/1407/Npc/326EEB5C-FFE5-11D3-8F1D-00E02920220C.json"),v=speaker?.visual?.classes?.current,s=v?.sprite,artReady=!!s?.artworkReady,sheet=artReady?s.spritesheet:null,texture=sheet?.getTextureByIndex(0),keys=artReady?s.generateKeys():null;
  if((group?.children.length??0)>8||(model?.slots.length??0)>8||(speech?.actors.length??0)>128||(conv?.options.length??0)>5)throw Error('Lukan scalar read bounds exceeded');
  const rect=v=>v?{x:v.x,y:v.y,width:v.width,height:v.height}:null,slots=(model?.slots??[]).map((slot,index)=>{const sprite=group?.children[index],source=sprite?.texture?.source,rgba=source?.resource;let alpha=0;
   if((slot.flags&1)&&rgba instanceof Uint8Array){if(rgba.length!==160000)throw Error('Lukan real bitmap byte count differs');for(let at=3;at<rgba.length;at+=4)if(rgba[at])alpha++}
   const b=sprite?.getBounds(),px=b?b.x+b.width/2:0,py=b?b.y+b.height/2:0,point=r&&c?.scene?.pixi?.screen?{x:r.left+px*r.width/c.scene.pixi.screen.width,y:r.top+py*r.height/c.scene.pixi.screen.height}:null;
   return{index,...slot,visible:!!sprite?.visible,renderable:!!sprite?.renderable,textureFrame:rect(sprite?.texture?.frame),source:source?{uid:source.uid,width:source.width,height:source.height,format:source.format,scaleMode:source.scaleMode,rgbaBytes:rgba instanceof Uint8Array?rgba.length:null,alphaPixels:alpha}:null,
    scale:sprite?[sprite.scale.x,sprite.scale.y]:null,anchor:sprite?[sprite.anchor.x,sprite.anchor.y]:null,bounds:rect(b),canvasAtCenter:!!point&&document.elementFromPoint(point.x,point.y)===canvas}});
  const fingerprints=c?.authority?.floatingSpeechFingerprints,lines=fingerprints instanceof Map?[...fingerprints.values()].slice(-8).map(value=>JSON.parse(value)):[];
  return{ready:!!c?.ready,stopped:!!c?.stopped,mapLoading:!!c?.mapLoading,error:document.querySelector('[role="alert"]')?.textContent?.trim()||c?.runtimeError||c?.scene?.error||null,map:c?.map?.id,frameCount:c?.scene?.frameCount??0,presentationNow:Math.floor(performance.now())>>>0,
   session:{pid:c?.options?.authoritySession?.pid??null,socketId:c?.authority?.socket?.id??null,connected:!!c?.authority?.socket?.connected},authority:{version:a?.version,revision:a?.revision,scriptEpoch:a?.scriptEpoch,mapEpoch:a?.mapEpoch,paused:a?.pause?.paused,animationMs:a?.scriptEyeCandy?.animationMs??null,spellAnimationMs:a?.spellEyeCandy?.animationMs??null},
   player:p?{id:p.id,prototype:p.base?.prototype,location:[p.base.location.x,p.base.location.y],sourcePose:a?.actors.find(row=>row.id===p.id)?.sourcePose??null,movement:a?.actors.find(row=>row.id===p.id)?.movement??null,pending:!!c.movement||!!c.preparingMovement}:null,
   speaker:npc&&speaker?{id:npc.id,location:npc.location,sourcePose:npc.sourcePose,rawAid:v?.rawId??null,art:artReady?{path:s.path,loading:!!s.loading,direction:s.stage,frame:s.frame,palette:s.variant,stageKey:keys?.stageKey,frameKey:keys?.frameKey,textureMatchesFrame:!!texture&&s.iso.texture===texture,visible:!!s.iso.visible,renderable:!!s.iso.renderable,width:s.iso.texture.frame.width,height:s.iso.texture.frame.height}:null}:null,
   speech:speech?{version:speech.version,sessionId:speech.sessionId,font:speech.font,actor}:null,controller:controller?{disposed:controller.disposed,defaultDurationMs:model?.defaultDurationMs,slots,childCount:group?.children.length,visible:group?.visible,attached:group?.parent===c?.scene?.pixi?.stage}:null,
   lines:lines.map(line=>({sequence:line.sequence,text:line.text,style:line.style,durationSeconds:line.durationSeconds,speechId:line.speechId,actor:line.actor,revision:line.revision,scriptEpoch:line.scriptEpoch,mapEpoch:line.mapEpoch,sessionId:speech?.sessionId})),
   conversation:conv?{status:conv.status,targetId:conv.targetId,nodeId:conv.nodeId,options:conv.options?.map(row=>row.id)??[]}:null,
   character:c?.characterState?{status:c.characterState.status,experiencePoints:c.characterState.experiencePoints,unspentPoints:c.characterState.unspentPoints,persuasion:persuasion?{points:persuasion.points,value:persuasion.value}:null}:null,
   checkpoint:c?.checkpointState?{status:c.checkpointState.status,action:c.checkpointState.action}:null,
   ui:{canvasVisible:!!canvas&&!canvas.hidden&&r.width>0&&r.height>0&&style.display!=='none'&&style.visibility!=='hidden',canvas:rect(r),pauseEnabled:!!pause&&pause.isConnected&&!pause.disabled,pausePressed:pause?.getAttribute('aria-pressed'),selectedConversation:document.querySelector('#conversation-target')?.value??null,panelsHidden:panels?.hidden??null}}})()`)
    if (session && last.ready && !last.mapLoading)
      check(
        last.session.pid === session.pid &&
          last.session.socketId === session.socketId &&
          last.session.connected &&
          last.authority.scriptEpoch === session.scriptEpoch &&
          last.authority.mapEpoch === session.mapEpoch &&
          last.speech?.sessionId === session.sessionId,
        'Lukan session changed during one witness',
      )
    return last
  }
  async function waitFor(predicate: (state: Value) => boolean, message: string, maximum = 20000) {
    console.log('OPENARCANUM_LUKAN_FLOAT_WAIT ' + message)
    const end = Math.min(started + timeout, Date.now() + maximum)
    while (Date.now() < end) {
      const s = await read()
      check(!s.error && !s.stopped, 'Lukan renderer/runtime failed')
      if (predicate(s)) return s
      await delay(25)
    }
    throw Error(message)
  }
  function click(point: { x: number; y: number }) {
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  let lastControl: Value
  async function control(selector: string) {
    // DOM layout and hit testing are synchronous. Waiting on render frames here
    // can consume the entire UI deadline under software-rendered Source assets.
    lastControl =
      await evaluate(`(()=>{const selector=${JSON.stringify(selector)},rows=document.querySelectorAll(selector),describe=e=>e?{tag:e.tagName,id:e.id||null,action:e.getAttribute('data-action'),option:e.getAttribute('data-option-id'),className:String(e.className||'').slice(0,160)}:null,
   rect=r=>({x:r.x,y:r.y,width:r.width,height:r.height}),result={selector,matches:rows.length,point:null,reason:'not-unique',viewport:{width:innerWidth,height:innerHeight},clips:[],samples:[],active:describe(document.activeElement),frameCount:globalThis.AGate?._engine?.client?.scene?.frameCount??0};
   if(rows.length!==1)return result;const e=rows[0];result.target=describe(e);result.connected=e.isConnected;result.disabled=!!e.disabled;if(!e.isConnected||e.disabled){result.reason='disconnected-or-disabled';return result}
   e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});const r=e.getBoundingClientRect(),style=getComputedStyle(e);result.rect=rect(r);result.style={display:style.display,visibility:style.visibility,pointerEvents:style.pointerEvents,opacity:style.opacity};
   let left=Math.max(0,r.left),top=Math.max(0,r.top),right=Math.min(innerWidth,r.right),bottom=Math.min(innerHeight,r.bottom),depth=0;
   for(let a=e.parentElement;a;a=a.parentElement){if(++depth>32){result.reason='ancestor-bound';return result}const s=getComputedStyle(a),clipX=/^(auto|scroll|hidden|clip)$/.test(s.overflowX),clipY=/^(auto|scroll|hidden|clip)$/.test(s.overflowY);if(!clipX&&!clipY)continue;
    const ar=a.getBoundingClientRect(),sx=a.offsetWidth?ar.width/a.offsetWidth:1,sy=a.offsetHeight?ar.height/a.offsetHeight:1,l=ar.left+a.clientLeft*sx,t=ar.top+a.clientTop*sy,rr=l+a.clientWidth*sx,bb=t+a.clientHeight*sy;
    if(clipX){left=Math.max(left,l);right=Math.min(right,rr)}if(clipY){top=Math.max(top,t);bottom=Math.min(bottom,bb)}if(result.clips.length<12)result.clips.push({element:describe(a),overflowX:s.overflowX,overflowY:s.overflowY,rect:{x:l,y:t,width:rr-l,height:bb-t},scroll:[a.scrollLeft,a.scrollTop]})}
   result.visibleRect={x:left,y:top,width:right-left,height:bottom-top};if(!e.isConnected||e.disabled||style.display==='none'||style.visibility!=='visible'||right<=left||bottom<=top){result.reason='hidden-or-clipped';return result}
   for(const [fx,fy]of [[0.5,0.5],[0.25,0.25],[0.75,0.25],[0.25,0.75],[0.75,0.75]]){const x=Math.floor(left+(right-left)*fx),y=Math.floor(top+(bottom-top)*fy);if(x<left||x>=right||y<top||y>=bottom)continue;const hit=document.elementFromPoint(x,y),owned=hit===e||!!hit&&e.contains(hit);result.samples.push({x,y,owned,hit:describe(hit)});if(owned){result.point={x,y};result.reason='native-hit';break}}
   return result})()`)
    return lastControl.point
  }
  async function button(action: string, attribute?: string, value?: string) {
    const selector = '[data-action="' + action + '"]' + (attribute ? '[' + attribute + '="' + value + '"]' : ''),
      end = Math.min(started + timeout, Date.now() + 5000)
    let point: Value,
      attempts = 0
    do {
      attempts++
      point = await control(selector)
      if (point) break
      await delay(25)
    } while (Date.now() < end)
    if (!point) {
      report.controlFailure = { ...lastControl, attempts }
      console.log('OPENARCANUM_LUKAN_FLOAT_CONTROL ' + JSON.stringify(report.controlFailure))
    }
    check(point, 'Native Lukan control unavailable: ' + selector)
    report.inputs.push({
      action,
      attribute: attribute ?? null,
      value: value ?? null,
      kind: 'native-button',
      attempts,
      control: lastControl,
      ...point,
    })
    click(point)
  }
  async function pause(value: boolean) {
    const before = await read()
    if (before.authority.paused !== value) await button('toggle-pause')
    return waitFor(
      s => s.authority.paused === value && s.ui.pausePressed === String(value) && s.ui.pauseEnabled,
      'Lukan Pause/Resume did not settle',
      10000,
    )
  }
  async function talk() {
    await button('begin-conversation')
    return waitFor(
      s => s.conversation?.status === 'ready' && s.conversation.targetId === LUKAN,
      'Lukan Talk did not open its actual page',
      20000,
    )
  }
  async function reply(id: number, node: number) {
    const before = await read()
    check(
      before.conversation?.status === 'ready' && before.conversation.options.includes(String(id)),
      'Actual Lukan reply not offered: ' + id,
    )
    await button('reply-conversation', 'data-option-id', String(id))
    const after = await waitFor(
      s => s.conversation?.status === 'ready' && s.conversation.nodeId === String(node),
      'Lukan reply did not reach page ' + node,
      20000,
    )
    report.pages.push({ reply: id, node, revision: after.authority.revision })
    return after
  }
  const coherentSpeaker = (s: Value) => {
    const p = s.speaker,
      pose = p?.sourcePose,
      a = p?.art
    return (
      p?.id === LUKAN &&
      same(p.location, [84188, 90105]) &&
      pose?.animation === null &&
      same(pose.screenOffset, [0, 0]) &&
      a &&
      !a.loading &&
      a.path === 'Critter/Human/Male/Villager/None/Unarmed/Stand' &&
      a.direction === directions[pose.direction] &&
      a.frame === 0 &&
      a.stageKey === a.path + '/' + a.palette + '/' + a.direction &&
      a.frameKey === a.stageKey + '/0' &&
      a.textureMatchesFrame &&
      a.visible &&
      a.renderable &&
      a.width > 0 &&
      a.height > 0
    )
  }
  async function moveForSpeechTurn() {
    mark('native-turn-side-move')
    const before = await read()
    check(
      coherentSpeaker(before) && before.speaker.sourcePose.direction === 6,
      'Lukan initial West Stand is not coherent',
    )
    // Native4B8D50 on the two exact axis rays: runtime(+X,0)->3 and
    // runtime(0,-Y)->1. Both are three octants from the original West6.
    // Every choice is a real visible floor hit, then ordinary Server Move.
    const goal =
      await evaluate(`(()=>{const c=globalThis.AGate._engine.client,p=c.player.base.location,canvas=document.querySelector('#render2d'),r=canvas.getBoundingClientRect(),screen=c.scene.pixi.screen,boundary=new c.scene.pixi.renderer.events.rootBoundary.constructor(c.scene.pixi.stage),candidates=[];
   for(const [dx,dy,direction]of [[2,0,3],[1,0,3],[0,-2,1],[0,-1,1]]){const x=84188+dx,y=90105+dy,tile=c.map.getTile(x,y);if(!tile?.type||!tile.sprite||c.map.isTileBlocked(x,y))continue;
    const b=tile.sprite.iso.getBounds();if(b.width<=0||b.height<=0)continue;let point=null;
    for(const fy of [.5,.35,.65])for(const fx of [.5,.35,.65]){const px=b.x+b.width*fx,py=b.y+b.height*fy,x=Math.round(r.left+px*r.width/screen.width),y=Math.round(r.top+py*r.height/screen.height);if(!point&&px>=0&&py>=0&&px<screen.width&&py<screen.height&&boundary.hitTest(px,py)===tile.sprite.iso&&document.elementFromPoint(x,y)===canvas)point={x,y}}
    if(!point)continue;const route=c.map.pathFind.findPath(p,new p.constructor([x,y]));if(route.length<2||route.length>8||!route.every((step,index)=>index===0||!c.map.isTileBlocked(step.x,step.y)))continue;
    candidates.push({tile:[x,y],direction,...point,replicaPath:route.map(step=>[step.x,step.y])})}
   return candidates[0]??null})()`)
    check(goal, 'No visible unobscured Source floor admits a native three-octant speech side')
    report.turnMove = goal
    report.inputs.push({ action: 'move-for-speech-turn', kind: 'native-floor', tile: goal.tile, x: goal.x, y: goal.y })
    click(goal)
    const reached = await waitFor(
      s => same(s.player?.location, goal.tile) && s.player.sourcePose?.animation === null && !s.player.pending,
      'Native PC Move did not reach its real speech side',
      60000,
    )
    check(
      coherentSpeaker(reached) && reached.speaker.sourcePose.direction === 6,
      'PC movement must not rotate Lukan before speech',
    )
    turnGoal = goal
    report.turnMoveCompleted = reached
  }
  const simKey = (s: Value) => ({
    player: s.player,
    actor: s.speech?.actor,
    animationMs: s.authority.animationMs,
    spellAnimationMs: s.authority.spellAnimationMs,
    ...(turnWitness ? { speaker: { location: s.speaker?.location, sourcePose: s.speaker?.sourcePose } } : {}),
  })
  try {
    check(
      process.env.OPENARCANUM_SOURCE_LUKAN_SPEECH_TURN === undefined || turnWitness,
      'Native speech turn opt-in must be exactly1',
    )
    check(testInput, 'Lukan smoke requires --show and native input')
    check(
      process.argv.includes('--smoke-source-pc-walk'),
      'Lukan smoke requires the existing Source PC/capped launcher path',
    )
    check(
      checkpointPath && path.isAbsolute(checkpointPath) && !fs.existsSync(checkpointPath),
      'Lukan needs a fresh owned temporary checkpoint',
    )
    check(
      screenshotPath &&
        path.isAbsolute(screenshotPath) &&
        path.extname(screenshotPath) === '.png' &&
        !fs.existsSync(screenshotPath) &&
        screenshotPath.startsWith(path.join(path.resolve(__dirname, '../..'), 'local-data/test-results') + path.sep),
      'Lukan needs a fresh absolute PNG under local-data/test-results',
    )
    report.inputProof = inputProof()
    const window = BrowserWindow.fromWebContents(contents)
    check(window && !window.isDestroyed(), 'Lukan window unavailable')
    const outer = window!.getBounds(),
      content = window!.getContentBounds(),
      display = electronScreen.getDisplayMatching(outer),
      area = display.workArea
    report.window = { outer, content, display: { id: display.id, workArea: area, scaleFactor: display.scaleFactor } }
    check(
      content.width === 1280 &&
        content.height === 900 &&
        outer.x >= area.x &&
        outer.y >= area.y &&
        outer.x + outer.width <= area.x + area.width &&
        outer.y + outer.height <= area.y + area.height,
      'Lukan needs unchanged visible1280x900 window',
    )
    mark('native-start')
    await button('start-game')
    const initial = await waitFor(
      s =>
        s.ready &&
        !s.mapLoading &&
        s.frameCount > 2 &&
        s.map === MAP &&
        s.ui.canvasVisible &&
        s.ui.pauseEnabled &&
        s.speech &&
        s.controller?.childCount === 8,
      'Source4 Lukan native start/controller did not become ready',
      100000,
    )
    check(
      initial.authority.version === 24 &&
        !initial.authority.paused &&
        same(initial.player.location, [84186, 90107]) &&
        initial.player.prototype === 16086 &&
        initial.player.sourcePose?.animation === null,
      'Source4 Lukan spawn/profile differs',
    )
    check(
      initial.speech.font.sha256 === 'fc88f695a07daf048888fd9101751c473a9af33dbe5115a0a68627c38f930fd8' &&
        initial.controller.defaultDurationMs === 6000 &&
        initial.controller.slots.every((row: Value) => !(row.flags & 1)),
      'Source4 font/initial empty bubble state differs',
    )
    check(
      Number.isSafeInteger(initial.session.pid) &&
        initial.session.pid > 0 &&
        initial.session.connected &&
        typeof initial.session.socketId === 'string',
      'Lukan lacks genuine local authority',
    )
    session = {
      pid: initial.session.pid,
      socketId: initial.session.socketId,
      sessionId: initial.speech.sessionId,
      scriptEpoch: initial.authority.scriptEpoch,
      mapEpoch: initial.authority.mapEpoch,
    }
    report.initial = initial
    // One bounded startup observation only; no per-poll walk or new assertion.
    report.initialFloorCulling = await evaluate(
      `(()=>{const c=globalThis.AGate?._engine?.client,root=c?.map?.rootGroup,stack=root?[root]:[],result={available:!!root,mapId:c?.map?.id??null,visited:0,floorSprites:0,cullable:0,culled:0,visible:0,renderable:0,bounded:true};while(stack.length&&result.visited<50000){const node=stack.pop();result.visited++;const owner=node.data;if(owner?.placement==='original-ground'&&owner.meta?.type==='Tile'&&owner.data?.type==='Tile'){result.floorSprites++;if(node.cullable)result.cullable++;if(node.culled)result.culled++;if(node.visible)result.visible++;if(node.renderable)result.renderable++}const children=node.children;if(Array.isArray(children))for(let i=0;i<children.length;i++){if(stack.length>=50000){result.bounded=false;break}stack.push(children[i])}}if(stack.length)result.bounded=false;return result})()`,
    )
    console.log('OPENARCANUM_LUKAN_FLOAT_CULL ' + JSON.stringify(report.initialFloorCulling))
    mark('native-select-speaker')
    const select = await control('#conversation-target'),
      index = await evaluate(
        `(()=>{const e=document.querySelector('#conversation-target');return e&&e.options.length<=64?Array.from(e.options).findIndex(row=>row.value===${JSON.stringify(LUKAN)}):-1})()`,
      )
    check(select && Number.isInteger(index) && index >= 0, 'Native Lukan selector lacks actual target')
    click(select)
    await delay(25)
    const selectKeys = ['Home', ...Array.from({ length: index }, () => 'Down'), 'Enter', 'Escape']
    for (const key of selectKeys) {
      contents.sendInputEvent({ type: 'keyDown', keyCode: key })
      contents.sendInputEvent({ type: 'keyUp', keyCode: key })
      await delay(25)
    }
    report.inputs.push({ action: 'select-lukan', kind: 'native-select', index, keys: selectKeys, ...select })
    await waitFor(s => s.ui.selectedConversation === LUKAN, 'Native selector did not select Lukan', 5000)
    mark('first-meeting')
    await talk()
    await reply(2, 16)
    await button('reply-conversation', 'data-option-id', '21')
    await waitFor(s => s.conversation?.status === 'closed', 'Lukan first meeting did not close', 20000)
    mark('native-persuasion')
    await button('increase-skill', 'data-skill-id', 'persuasion')
    await waitFor(
      s =>
        s.character?.status === 'ready' && s.character.persuasion?.points === 1 && s.character.persuasion.value === 4,
      'Native Persuasion purchase did not settle',
      20000,
    )
    mark('native-reward-route')
    await talk()
    await reply(3, 26)
    await reply(28, 86)
    for (const [id, node] of [
      [90, 151],
      [152, 156],
      [157, 162],
      [164, 168],
      [171, 174],
      [176, 180],
      [181, 186],
      [189, 192],
      [193, 198],
      [200, 204],
      [206, 210],
      [212, 216],
      [217, 222],
      [223, 228],
    ] as const)
      await reply(id, node)
    await button('close-conversation')
    await waitFor(s => s.conversation?.status === 'closed', 'Lukan reward page did not close without RunTo', 20000)
    mark('native-checkpoint-flags')
    await pause(true)
    await button('save-checkpoint')
    await waitFor(
      s => s.checkpoint?.status === 'completed' && s.checkpoint.action === 'save' && !s.mapLoading,
      'Native Lukan checkpoint did not finish',
      20000,
    )
    const saved = inputFile(checkpointPath!, MAX_CHECKPOINT_BYTES),
      document = saved.document,
      engine = document?.scripts?.engine,
      flags = engine?.attachments?.[LUKAN + '#9']?.flags
    check(
      engine?.shared?.flags?.['arcanum:1015'] === 1 &&
        Number.isInteger(flags) &&
        ((flags >>> 8) & 1) === 1 &&
        ((flags >>> 11) & 1) === 1,
      'Native rewards did not persist actual GF1015/LF8/LF11',
    )
    report.flagWitness = {
      path: checkpointPath,
      bytes: saved.bytes,
      sha256: saved.sha256,
      global1015: 1,
      local8: 1,
      local11: 1,
    }
    await pause(false)
    if (turnWitness) {
      await button('toggle-interaction-panels')
      await waitFor(s => s.ui.panelsHidden === true, 'Interaction panels did not expose a real floor for Move', 5000)
      await moveForSpeechTurn()
      await button('toggle-interaction-panels')
      const armed = await waitFor(
        s => s.ui.panelsHidden === false && s.ui.selectedConversation === LUKAN,
        'Actual Lukan controls did not return after floor Move',
        5000,
      )
      turnObserver = await attachSourceSpeechTurnObserver(
        contents,
        {
          speakerId: LUKAN,
          mapId: MAP,
          pid: armed.session.pid,
          socketId: armed.session.socketId,
          sessionId: armed.speech.sessionId,
          scriptEpoch: armed.authority.scriptEpoch,
          mapEpoch: armed.authority.mapEpoch,
        },
        started + timeout,
      )
      report.turnObserverAttached = true
    }
    mark('native-retalk-float400')
    const before = await read()
    check(before.lines.length === 0, 'Lukan had an unexpected earlier floating line')
    await button('begin-conversation')
    const shown = await waitFor(
        s =>
          s.conversation?.status === 'closed' &&
          s.lines.length === 1 &&
          s.controller?.slots.filter((row: Value) => row.flags & 1).length === 1 &&
          s.controller.slots.some((row: Value) => row.flags & 1 && row.visible && row.source?.alphaPixels > 0),
        'Actual reTalk did not display Source Float400',
        20000,
      ),
      line = shown.lines[0],
      slot = shown.controller.slots.find((row: Value) => row.flags & 1)
    const dialogue = JSON.parse(
        fs.readFileSync(
          path.join(path.resolve(__dirname, '../..'), SOURCE.stage, 'data/rules/dialogues/01041.json'),
          'utf8',
        ),
      ),
      row = dialogue.records.find((value: Value) => value.id === 400)
    check(
      line.sequence === 1 &&
        line.actor.id === LUKAN &&
        same(line.actor.location, [84188, 90105]) &&
        line.actor.currentArtId === 672149520 &&
        line.style === 0 &&
        line.durationSeconds === -1 &&
        line.speechId === -1 &&
        (line.text === row.text || line.text === row.femaleText),
      'Actual floating line differs from native Source400',
    )
    check(
      shown.controller.childCount === 8 &&
        shown.controller.attached &&
        slot.durationMs === 6000 &&
        slot.source.width === 200 &&
        slot.source.height === 200 &&
        slot.source.rgbaBytes === 160000 &&
        slot.source.alphaPixels > 0 &&
        slot.textureFrame.width > 0 &&
        slot.textureFrame.width <= 200 &&
        slot.textureFrame.height > 0 &&
        slot.textureFrame.height <= 200 &&
        same(slot.scale, [1, 1]) &&
        same(slot.anchor, [0, 0]),
      'Actual Font229 cropped200px bubble sprite differs',
    )
    report.shown = shown
    if (turnWitness) {
      report.scenario = 'source-lukan-native-speech-queued-turn'
      report.scope =
        'Actual Source4 natural rewards and native canvas PC Move, immediate Float-before-turn packet order, real visible Font229 bubble at any coherent rotation, public Pause/strict local expiry at a frozen actual pose, then Resume/all adjacent octants and postResume final real Sprite. Intermediate draws and incomplete-at-pause pose are reported separately. Precise active Save/Load belongs to the focused authority witness. No clock/gameplay injection or Wine parity.'
      check(turnObserver, 'Speech-turn observer not installed')
    }
    mark('native-pause-capture')
    await pause(true)
    await button('toggle-interaction-panels')
    const paused = await waitFor(
        s =>
          s.authority.paused &&
          (!turnWitness || coherentSpeaker(s)) &&
          s.controller?.slots.some((value: Value) => value.flags & 1 && value.visible && value.canvasAtCenter),
        'Paused Lukan bubble is not exposed on actual canvas',
        3000,
      ),
      active = paused.controller.slots.find((value: Value) => value.flags & 1)
    report.captureRequestedAgeMs = (paused.presentationNow - active.timestamp) >>> 0
    check(report.captureRequestedAgeMs <= 6000, 'Lukan bubble expired before capture request')
    const image = await contents.capturePage()
    check(image.getSize().width === 1280 && image.getSize().height === 900, 'Lukan PNG dimensions differ')
    const png = image.toPNG()
    check(png.length > 1024, 'Lukan PNG is empty')
    fs.mkdirSync(path.dirname(screenshotPath!), { recursive: true })
    fs.writeFileSync(screenshotPath!, png, { flag: 'wx' })
    report.screenshotPath = path.resolve(screenshotPath!)
    report.screenshot = {
      bytes: png.length,
      sha256: hash(png),
      width: 1280,
      height: 900,
      phase: 'native-pause-visible-float400',
    }
    report.paused = paused
    const captured = await read()
    check(
      captured.authority.paused === true && same(simKey(captured), simKey(paused)),
      'Paused world pose or clocks changed across screenshot capture',
    )
    report.captureCompletedState = captured
    report.captureCompletedAgeMs = (captured.presentationNow - active.timestamp) >>> 0
    mark('unpaused-presentation-expiry')
    const frozen = simKey(paused),
      expired = await waitFor(
        s => s.authority.paused && s.controller?.slots.every((value: Value) => !(value.flags & 1)),
        'Lukan bubble did not expire on real local clock during authority Pause',
        9000,
      )
    check(
      (expired.presentationNow - active.timestamp) >>> 0 > 6000 &&
        same(simKey(expired), frozen) &&
        expired.controller.childCount === 8,
      'Lukan expiry boundary or paused authority pose/animation changed',
    )
    report.expired = expired
    if (turnWitness) {
      check(
        coherentSpeaker(paused) && same(expired.speaker.sourcePose, paused.speaker.sourcePose),
        'Public Pause did not freeze the actual native turn pose while the bubble expired',
      )
      report.turnPausedIncomplete = paused.speaker.sourcePose.direction !== turnGoal.direction
      check(
        active.timestamp === slot.timestamp && active.source.uid === slot.source.uid,
        'NPC turning replaced the original bubble bitmap or receipt timestamp',
      )
      await button('toggle-interaction-panels')
      await waitFor(s => s.ui.panelsHidden === false, 'Native turn Resume controls were not exposed', 5000)
      const beforeResume = await turnObserver!.read()
      check(
        beforeResume.profile === 'source-speech-turn-client-observer-v1' &&
          !beforeResume.detached &&
          same(beforeResume.errors, []) &&
          Number.isSafeInteger(beforeResume.ordinal) &&
          beforeResume.ordinal >= 0,
        'Speech-turn resume observation marker failed',
      )
      report.turnResumeObserverMark = { ordinal: beforeResume.ordinal, renderPasses: beforeResume.renderPasses }
      await pause(false)
      const resumed = await waitFor(
        s => coherentSpeaker(s) && s.speaker.sourcePose.direction === turnGoal.direction,
        'Native speech turn did not reach the final real Sprite after Resume',
        20000,
      )
      check(
        same(resumed.player.location, turnGoal.tile) &&
          resumed.lines.length === 1 &&
          resumed.controller.slots.every((row: Value) => !(row.flags & 1)),
        'Resume moved the PC or replayed expired speech',
      )
      let observed = await turnObserver!.read(),
        drawDeadline = Math.min(started + timeout, Date.now() + 5000)
      const finalDraw = (value: Value) =>
        value.frames?.find(
          (frame: Value) =>
            frame.coherent &&
            frame.direction === turnGoal.direction &&
            frame.paused === false &&
            frame.bubble === null &&
            frame.ordinal > report.turnResumeObserverMark.ordinal,
        )
      while (!finalDraw(observed) && Date.now() < drawDeadline) {
        await delay(25)
        observed = await turnObserver!.read()
      }
      check(
        observed.profile === 'source-speech-turn-client-observer-v1' &&
          !observed.detached &&
          same(observed.errors, []) &&
          finalDraw(observed),
        'No real postResume main-stage final Sprite draw pass was observed',
      )
      const visibleBubble = observed.frames?.find(
        (frame: Value) =>
          frame.coherent &&
          frame.paused === true &&
          frame.ordinal <= report.turnResumeObserverMark.ordinal &&
          frame.bubble?.visible &&
          frame.bubble.timestamp === slot.timestamp &&
          frame.bubble.sourceUid === slot.source.uid,
      )
      check(visibleBubble, 'No real main-stage coherent visible bubble draw pass was observed before Resume')
      const packets = observed.events.filter((event: Value) => event.kind === 'snapshot'),
        floats = observed.events.filter((event: Value) => event.kind === 'float')
      check(floats.length === 1, 'Speech-turn packet observer must witness exactly one accepted Float')
      const floating = floats[0],
        prior = packets
          .filter((event: Value) => event.ordinal < floating.ordinal && event.revision === floating.revision)
          .at(-1)
      check(
        prior &&
          prior.direction === 6 &&
          floating.publicDirection === 6 &&
          floating.sequence === 1 &&
          floating.currentArtId === line.actor.currentArtId &&
          floating.allocationId === line.actor.allocationId,
        'Float did not follow its original-facing same-revision snapshot',
      )
      let previous = 6
      const changed: number[] = [6],
        changes: Value[] = []
      for (const event of packets) {
        check(
          same(event.location, [84188, 90105]) && same(event.offset, [0, 0]) && event.animation === null,
          'Speech turning changed public LOCATION/offset/animation',
        )
        if (event.currentArtId !== null)
          check(
            (event.currentArtId & ~0x3800) === (line.actor.currentArtId & ~0x3800),
            'Speech turning changed nonrotation AID bits',
          )
        if (event.direction !== previous) {
          check([1, 7].includes((event.direction - previous + 8) % 8), 'Speech-turn packet skipped an octant')
          changed.push(event.direction)
          changes.push(event)
          previous = event.direction
        }
      }
      check(
        previous === turnGoal.direction &&
          new Set(changed).size === 4 &&
          changes.length === 3 &&
          changes[0].ordinal > floating.ordinal,
        'Immediate Float must precede all three real public turn packets',
      )
      const bubbleFrames = observed.frames.filter((frame: Value) => frame.bubble)
      check(
        bubbleFrames.length > 0 &&
          bubbleFrames.every(
            (frame: Value) => frame.bubble.timestamp === slot.timestamp && frame.bubble.sourceUid === slot.source.uid,
          ),
        'AID turning replaced the real bubble bitmap or receipt timestamp',
      )
      const intermediate = observed.frames.filter(
        (frame: Value) =>
          frame.coherent && frame.bubble?.visible && frame.direction !== 6 && frame.direction !== turnGoal.direction,
      )
      report.turnPacketProof = {
        initialDirection: 6,
        targetDirection: turnGoal.direction,
        observedDirections: changed,
        floatOrdinal: floating.ordinal,
        firstChangedOrdinal: changes[0].ordinal,
        finalOrdinal: changes.at(-1).ordinal,
        sameRevisionSnapshotOrdinal: prior.ordinal,
        scope: 'accepted client packet delivery order; not server callback timing',
      }
      report.turnIntermediateDrawPass = {
        observed: intermediate.length > 0,
        frames: intermediate,
        scope: 'actual coherent on-screen main-stage postrender samples; not inferred from packets or GPU pixel parity',
      }
      report.visibleBubbleDrawPass = visibleBubble
      report.finalTargetDrawPass = finalDraw(observed)
      report.turnFinalDrawPass = report.finalTargetDrawPass
      report.turnFinalSprite = resumed.speaker
      report.turnResumed = resumed
      report.turnObservedAfterResume = observed
      report.turn = {
        completed: true,
        ...report.turnPacketProof,
        scope:
          'independent visible main-stage bubble +paused local expiry +accepted packet turn order +postResume final actual Sprite',
        intermediateDrawPassObserved: report.turnIntermediateDrawPass.observed,
        pausedIncomplete: report.turnPausedIncomplete,
        pausedIncompleteScope: 'paused coherent direction differs from target; not an authority queue inspection',
        resumeObserverMark: report.turnResumeObserverMark,
        visibleBubbleDrawOrdinal: visibleBubble.ordinal,
        finalDrawOrdinal: report.finalTargetDrawPass.ordinal,
        activePauseAndPersistence: 'separate actual Source authority witness',
        publicPauseScope: 'actual coherent pose stays frozen during real local bubble expiry',
      }
    }
    check(same(inputProof(), report.inputProof), 'Lukan derived inputs changed')
    report.ok = true
    report.elapsedMs = Date.now() - started
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    report.phase = phase
    report.last = last ?? null
    report.elapsedMs = Date.now() - started
  } finally {
    if (turnObserver) {
      try {
        report.turnObserver = await turnObserver.dispose()
        check(
          report.turnObserver.detached === true && same(report.turnObserver.errors, []),
          'Speech-turn observer cleanup or callback failed',
        )
        report.turnObserverDetached = true
      } catch (error) {
        report.ok = false
        report.observerCleanupError = error instanceof Error ? error.message : String(error)
      }
    }
  }
  return report
}
module.exports = { runSourceLukanFloatingSmoke }
