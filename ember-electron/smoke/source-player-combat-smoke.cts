// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const { installRendererTiming, finishRendererTiming, rendererTimingMarkScript } =
  require('../../dist-electron/renderer-timing.cjs') as typeof import('../renderer-timing.cjs')
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  checkpointPath?: string
  screenshotPath?: string
  sourceActorId?: string
  observeAtlasTiming?: boolean
}
const ACTOR = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'
const TARGET = 'AB557CA0-158F-11D4-8F1D-00E02920220C'
const MAP = 'Arcanum1-024-fixed'
const DIRECTIONS = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
const digest = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

/** All game changes use native UI input. The initial public Load consumes an
 * unchanged checkpoint previously produced by actual movement; no actor, RNG,
 * clock, source record, command implementation or checkpoint JSON is edited. */
async function runSourcePlayerCombatSmoke(
  contents: WebContents,
  {
    timeout = 179000,
    testInput = false,
    moduleId,
    checkpointPath,
    screenshotPath,
    sourceActorId,
    observeAtlasTiming = false,
  }: Options = {},
) {
  const started = Date.now(),
    report: Record<string, Value> = {
      ok: false,
      scenario: 'source-player-native-combat-desktop',
      inputs: [],
      samples: [],
      scope:
        'Declared no-wear PC16086, original adjacent opponent, actual native buttons and original atlas/frame/offset; exact genuine movement checkpoint loaded through UI. No forced hit, RNG edit, general actors, campaign or Wine parity.',
    }
  let last: Value
  const check = (ok: unknown, message: string): void => {
    if (!ok) throw Error(message)
  }
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  async function evaluate(source: string): Promise<Value> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(Error('Player combat renderer read timed out')),
            Math.max(1, Math.min(5000, started + timeout - Date.now())),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  async function read() {
    last =
      await evaluate(`(()=>{const c=globalThis.AGate?._engine?.client,a=c?.authorityState,p=c?.player,row=a?.actors.find(x=>x.id==='0'),pose=row?.sourcePose,
      v=p?.visual?.classes.current,s=v?.sprite,iso=s?.iso,sheet=s?.stages&&!s.loading?s.spritesheet:null,
      frame=pose?.attack?.frame??pose?.stand?.frame??pose?.animation?.frame??0,texture=sheet?.getTextureByIndex(frame),
      expected=pose&&iso?.projector.project({x:row.location[0]*40,y:row.location[1]*40,z:iso.isoZ||0},{x:pose.screenOffset[0],y:pose.screenOffset[1]}),
      bounds=iso?.getBounds(),screen=c?.scene?.pixi?.screen,canvas=document.querySelector('#render2d'),rect=canvas?.getBoundingClientRect(),style=canvas&&getComputedStyle(canvas);
      let attached=false,effectiveVisible=true,alpha=1;for(let node=iso;node;node=node.parent){effectiveVisible=effectiveVisible&&node.visible&&node.renderable;alpha*=node.alpha;if(node===c?.scene?.pixi?.stage){attached=true;break}}
      const button=action=>{const b=document.querySelector('[data-action="'+action+'"]');return b?{disabled:b.disabled,pressed:b.getAttribute('aria-pressed')}:null};
      return{error:document.querySelector('[role="alert"]')?.textContent?.trim()||c?.runtimeError||c?.scene?.error||null,
        ready:!!c?.ready,running:!!c?.ready&&!c?.scene?.stopped,map:c?.map?.id,loading:!!c?.mapLoading,
        session:{pid:c?.options?.authoritySession?.pid,socketId:c?.authority?.socket?.id,connected:!!c?.authority?.socket?.connected},
        authority:{version:a?.version,revision:a?.revision,mapEpoch:a?.mapEpoch,scriptEpoch:a?.scriptEpoch,paused:a?.pause?.paused,
          clockMs:a?.resources?.clockMs,animationMs:a?.originalOverlays?.animationMs,lastCommand:row?.lastCommand??null},
        player:p?{id:p.id,prototype:p.base.prototype,location:row?.location,localLocation:[p.base.location.x,p.base.location.y],sourcePose:pose,movement:row?.movement??null,
          visual:v?{rawId:v.rawId,animation:v.animation,weapon:v.weapon}:null,
          artwork:s?{path:s.path,loading:!!s.loading,frame:s.frame,direction:s.stage,totalFrames:sheet?.totalFrames,
            textureMatchesFrame:!!texture&&iso.texture===texture,screenPosition:iso?[iso.x,iso.y]:null,
            expectedScreenPosition:expected?[Math.round(expected.x),Math.round(expected.y)]:null,attached,effectiveVisible,alpha,
            onScreen:!!bounds&&!!screen&&bounds.width>0&&bounds.height>0&&bounds.x+bounds.width>0&&bounds.y+bounds.height>0&&bounds.x<screen.width&&bounds.y<screen.height}:null}:null,
        combat:c?.combatState??null,mode:c?.inventoryState?.nativeCombatMode??null,inventory:c?.inventoryState?{status:c.inventoryState.status,message:c.inventoryState.message}:null,checkpoint:c?.checkpointState??null,
        assetDiagnostic:c?{pending:[...c.assetLoader.pendingAssets.keys()].filter(k=>k.includes('Critter/Human/Male')).slice(0,16),
          loaded:[...c.assetLoader.loadedAssets.keys()].filter(k=>k.includes('Critter/Human/Male/Underwear/None/Default/Attack')).slice(0,16),
          visualLoading:!!c.authorityVisualLoading,wanted:c.authorityAnimation,signature:c.authorityVisualSignature??null,
          spriteRevision:s?.loadRevision,loadedRevision:s?.loadedRevision}:null,
        resources:a?.resources?.actors??null,experience:c?.characterState?.character?.experiencePoints??null,
        ui:{canvasVisible:!!canvas&&!canvas.hidden&&rect.width>0&&rect.height>0&&style.display!=='none'&&style.visibility!=='hidden',
          attack:button('attack-target'),cancel:button('cancel-attack'),pause:button('toggle-pause'),mode:button('toggle-combat-mode'),
          target:document.querySelector('#combat-target')?.value??null,health:document.querySelector('[data-combat-health]')?.textContent,
          targetHealth:document.querySelector('[data-combat-target-health]')?.textContent,inventoryMessage:document.querySelector('[data-inventory-status]')?.textContent,
          canvasBounds:rect?{x:rect.x,y:rect.y,width:rect.width,height:rect.height}:null}}})()`)
    return last
  }
  async function waitFor(predicate: (s: Value) => boolean, message: string, maximum = 15000) {
    console.log('OPENARCANUM_PLAYER_COMBAT_STEP ' + message)
    const end = Math.min(started + timeout, Date.now() + maximum)
    while (Date.now() < end) {
      const s = await read()
      check(!s.error, s.error)
      if (predicate(s)) return s
      await delay(20)
    }
    throw Error(message)
  }
  async function button(action: string) {
    if (observeAtlasTiming) await evaluate(rendererTimingMarkScript(action))
    const locate = `(()=>{const b=document.querySelector('[data-action='+${JSON.stringify(action)}+']');if(!b||b.disabled)return null;
      b.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});
      const r=b.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
      return b.isConnected&&!b.disabled&&r.width&&r.height&&document.elementFromPoint(x,y)===b?{x,y}:null})()`
    let point: Value
    const end = Math.min(started + timeout, Date.now() + 5000)
    while (Date.now() < end) {
      const before = await evaluate(locate)
      await delay(50)
      point = await evaluate(locate)
      if (point && same(before, point)) break
      point = null
    }
    check(point, 'Player combat native button unavailable: ' + action)
    report.inputs.push({ action, kind: 'native-button', ...point })
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  const idle = (s: Value) =>
    s.combat?.supported &&
    s.combat.backend === 'source-native' &&
    s.combat.status === 'ready' &&
    s.combat.phase === 'idle'
  const coherent = (s: Value) => {
    const p = s.player,
      pose = p?.sourcePose,
      art = p?.artwork,
      animation = pose?.attack?.animation ?? 'Stand',
      frame = pose?.attack?.frame ?? pose?.stand?.frame ?? 0
    return (
      p?.id === '0' &&
      p.prototype === 16086 &&
      pose &&
      !pose.animation &&
      p.movement === null &&
      same(p.location, p.localLocation) &&
      art &&
      !art.loading &&
      art.path === 'Critter/Human/Male/Underwear/None/Default/' + animation &&
      art.frame === frame &&
      art.direction === DIRECTIONS[pose.direction] &&
      art.textureMatchesFrame &&
      same(art.screenPosition, art.expectedScreenPosition) &&
      art.attached &&
      art.effectiveVisible &&
      art.alpha > 0 &&
      art.onScreen
    )
  }
  async function pause(paused: boolean) {
    await button('toggle-pause')
    return waitFor(
      s => s.authority.paused === paused && s.ui.pause?.pressed === String(paused),
      'Native ' + (paused ? 'Pause' : 'Resume') + ' acknowledged',
    )
  }
  async function checkpoint(kind: 'save' | 'load') {
    const before = (await read()).authority.lastCommand?.id ?? 0
    await button(kind + '-checkpoint')
    return waitFor(
      s => {
        if (s.checkpoint?.status === 'rejected') throw Error('Native ' + kind + ' rejected: ' + s.checkpoint.message)
        return (
          s.checkpoint?.status === 'completed' &&
          s.checkpoint.action === kind &&
          s.authority.lastCommand?.id > before &&
          s.authority.lastCommand.type === kind &&
          s.authority.lastCommand.status === 'completed' &&
          idle(s)
        )
      },
      'Native checkpoint ' + kind + ' completed',
      45000,
    )
  }
  try {
    check(
      testInput && !moduleId && sourceActorId === ACTOR,
      'Player combat smoke requires its exact original-data profile and native input',
    )
    check(
      checkpointPath && path.isAbsolute(checkpointPath) && !fs.existsSync(checkpointPath),
      'Player combat smoke needs a fresh isolated checkpoint slot',
    )
    check(
      screenshotPath &&
        path.isAbsolute(screenshotPath) &&
        path.extname(screenshotPath) === '.png' &&
        !fs.existsSync(screenshotPath),
      'Player combat smoke needs a fresh absolute PNG path',
    )
    const seedPath = path.resolve(
        __dirname,
        '../../local-data/test-results/2026-11-10-npc-knockdown-movement5916.checkpoint.json',
      ),
      seed = fs.readFileSync(seedPath)
    check(
      seed.length === 15634661 && digest(seed) === '20d1ee832b761863b825c4fd88bcc96c659beba970d8f74e3f098ecf2483b70a',
      'Genuine movement checkpoint changed',
    )
    fs.writeFileSync(checkpointPath!, seed, { flag: 'wx', mode: 0o600 })
    report.seed = { path: seedPath, bytes: seed.length, sha256: digest(seed) }
    await button('start-game')
    report.initial = await waitFor(
      s =>
        s.ready &&
        s.running &&
        !s.loading &&
        s.map === MAP &&
        s.ui.canvasVisible &&
        s.ui.pause &&
        !s.ui.pause.disabled &&
        idle(s),
      'Original-data game and private combat became ready',
      100000,
    )
    const prepared = new Set(report.initial.assetDiagnostic.loaded)
    check(
      ['Attack', 'AttackLow'].every(animation =>
        DIRECTIONS.every(direction =>
          prepared.has('Critter/Human/Male/Underwear/None/Default/' + animation + '/0/' + direction),
        ),
      ),
      'Original combat clips were not prepared before game readiness',
    )
    const session = report.initial.session
    if (observeAtlasTiming) report.rendererTimingInstalled = await installRendererTiming(contents)
    check(
      session.connected &&
        Number.isSafeInteger(session.pid) &&
        session.pid > 0 &&
        report.initial.authority.version === 37,
      'Actual local authority/protocol absent',
    )
    await pause(true)
    report.loaded = await checkpoint('load')
    check(
      same(report.loaded.session, session) && digest(fs.readFileSync(checkpointPath!)) === report.seed.sha256,
      'Public Load restarted authority or changed seed bytes',
    )
    check(
      same(report.loaded.player.location, [84163, 90219]) && report.loaded.combat.targets[0]?.id === TARGET,
      'Loaded actual player/opponent differs',
    )
    await pause(false)
    await button('toggle-combat-mode')
    report.lowered = await waitFor(
      s => s.mode?.enabled === false && idle(s) && s.combat.targets[0]?.attackable === false,
      'Native Lower fists disables attacks',
    )
    await button('toggle-combat-mode')
    report.readied = await waitFor(
      s => s.mode?.enabled === true && idle(s) && s.combat.targets[0]?.attackable === true && coherent(s),
      'Native Ready fists uses coherent original Stand',
    )
    check(
      report.readied.ui.target === TARGET &&
        report.readied.ui.health === String(report.readied.combat.actor.health) &&
        report.readied.ui.targetHealth === String(report.readied.combat.targets[0].vitals.health),
      'Combat DOM does not show actual private resources',
    )
    await button('attack-target')
    report.requested = await waitFor(
      s => s.combat?.phase === 'attacking' && s.combat.canCancel && !s.ui.cancel?.disabled,
      'Native Attack registers cancellable original goal',
    )
    await button('cancel-attack')
    report.cancelled = await waitFor(
      s =>
        idle(s) &&
        s.authority.lastCommand?.type === 'cancel-attack' &&
        s.authority.lastCommand.status === 'completed' &&
        coherent(s),
      'Native Cancel retires original goal',
      30000,
    )
    check(
      same(report.cancelled.combat.actor, report.readied.combat.actor) &&
        same(report.cancelled.combat.targets[0].vitals, report.readied.combat.targets[0].vitals),
      'Cancelled attack applied damage',
    )
    await pause(true)
    report.saved = await checkpoint('save')
    const savedBytes = fs.readFileSync(checkpointPath!),
      savedDigest = digest(savedBytes)
    report.savedFile = { bytes: savedBytes.length, sha256: savedDigest }
    await pause(false)
    await button('attack-target')
    report.animated = await waitFor(
      s =>
        s.combat?.phase === 'attacking' &&
        s.player?.sourcePose?.attack?.frame > 0 &&
        ['Attack', 'AttackLow'].includes(s.player.sourcePose.attack.animation) &&
        coherent(s),
      'Native player strike displays an actual original atlas frame',
    )
    fs.mkdirSync(path.dirname(screenshotPath!), { recursive: true })
    fs.writeFileSync(screenshotPath!, (await contents.capturePage()).toPNG(), { flag: 'wx' })
    report.screenshotPath = screenshotPath
    report.retired = await waitFor(
      s => idle(s) && coherent(s),
      'Original release and retirement return player controls',
      30000,
    )
    await pause(true)
    report.restored = await checkpoint('load')
    check(
      same(report.restored.session, session) && digest(fs.readFileSync(checkpointPath!)) === savedDigest,
      'Checkpoint restore changed authority or saved bytes',
    )
    check(
      same(report.restored.player.location, report.saved.player.location) &&
        same(report.restored.combat.actor, report.saved.combat.actor) &&
        same(report.restored.combat.targets[0].vitals, report.saved.combat.targets[0].vitals) &&
        coherent(report.restored),
      'Checkpoint did not restore actual combat resources and original Stand',
    )
    await pause(false)
    await button('attack-target')
    await waitFor(
      s => s.combat?.phase === 'attacking' && s.combat.canCancel,
      'Restored player accepts another native Attack',
    )
    await button('cancel-attack')
    report.afterRestore = await waitFor(s => idle(s) && coherent(s), 'Restored player accepts normal Cancel')
    check(same(report.afterRestore.session, session), 'Combat changed local authority identity')
    report.ok = true
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
    if (screenshotPath && !fs.existsSync(screenshotPath)) {
      fs.mkdirSync(path.dirname(screenshotPath), { recursive: true })
      fs.writeFileSync(screenshotPath, (await contents.capturePage()).toPNG(), { flag: 'wx' })
      report.screenshotPath = screenshotPath
      report.failureScreenshotPath = screenshotPath
    }
  }
  if (observeAtlasTiming) {
    try {
      report.rendererTiming = await finishRendererTiming(contents)
      if (report.rendererTiming && !report.rendererTiming.restored) {
        report.ok = false
        report.error = 'Renderer timing observer could not restore its methods'
      }
    } catch (error) {
      report.ok = false
      report.error = error instanceof Error ? error.message : String(error)
    }
  }
  report.last = last
  report.durationMs = Date.now() - started
  return report
}
module.exports = { runSourcePlayerCombatSmoke }
