// SPDX-License-Identifier: GPL-3.0-or-later
import type { WebContents } from 'electron'
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
type Value = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface Options {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  screenshotPath?: string
  sourceActorId?: string
}

/** Native UI input and bounded replica/artwork observations only. No direct
 * attack request, clock/RNG edit, actor mutation or checkpoint injection. */
async function runSourceNativeCombatSmoke(
  contents: WebContents,
  { timeout = 179000, testInput = false, moduleId, screenshotPath, sourceActorId }: Options = {},
) {
  const started = Date.now(),
    report: Record<string, Value> = {
      ok: false,
      scenario: 'source-native-autonomous-attack-desktop',
      inputs: [],
      scope:
        'Explicit module-hostile-player-v1; one actual Source17208 NPC and current PC. Native Start/Pause/Resume, public body and actual atlas/frame/offset. No original faction/perception, projectile raster or Wine acceptance.',
    }
  let last: Value
  const check = (ok: unknown, message: string): void => {
    if (!ok) throw new Error(message)
  }
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  async function evaluate(source: string): Promise<Value> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        contents.executeJavaScript(source),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('Native combat renderer read timed out')),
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
      await evaluate(`(()=>{const c=globalThis.AGate?._engine?.client,a=c?.authorityState,id=${JSON.stringify(sourceActorId)},
      row=a?.npcs?.find(n=>n.id===id),e=c?.map&&[...c.map.entityManager.entities.values()].find(e=>e.sourcePath===id),
      body=row?.sourceBody,v=e?.visual?.classes.current,s=v?.sprite,iso=s?.iso,bounds=iso?.getBounds(),screen=c?.scene?.pixi?.screen,
      sheet=s?.stages&&!s.loading?s.spritesheet:null,frame=body?(body.currentAid>>>14&31):0,texture=sheet&&frame<sheet.totalFrames?sheet.getTextureByIndex(frame):null,
      expected=body&&iso?.projector.project({x:row.location[0]*40,y:row.location[1]*40,z:iso.isoZ||0},{x:body.screenOffset[0],y:body.screenOffset[1]}),
      canvas=document.querySelector('#render2d'),rect=canvas?.getBoundingClientRect(),style=canvas&&getComputedStyle(canvas),
      pause=document.querySelector('[data-action="toggle-pause"]');
      let attached=false,effectiveVisible=true,alpha=1;for(let node=iso;node;node=node.parent){effectiveVisible=effectiveVisible&&node.visible&&node.renderable;alpha*=node.alpha;if(node===c?.scene?.pixi?.stage){attached=true;break}}
      return{error:document.querySelector('[role="alert"]')?.textContent?.trim()||c?.runtimeError||c?.scene?.error||null,
        ready:!!c?.ready,running:!!c?.ready&&!c?.scene?.stopped,map:c?.map?.id??null,loading:!!c?.mapLoading,frameCount:c?.scene?.frameCount??0,
        session:{pid:c?.options?.authoritySession?.pid??null,socketId:c?.authority?.socket?.id??null,connected:!!c?.authority?.socket?.connected},
        authority:{version:a?.version,revision:a?.revision,mutationRevision:a?.mutationRevision,scriptEpoch:a?.scriptEpoch,mapEpoch:a?.mapEpoch,
          clockMs:a?.resources?.clockMs,animationMs:a?.originalOverlays?.animationMs,paused:a?.pause?.paused},
        player:a?.resources?.actors.find(row=>row.id==='0')??null,
        npc:row?{id:row.id,location:row.location,movement:row.movement,sourcePose:row.sourcePose,sourceBody:body??null,
          prototype:e?.base.prototype,localLocation:e?[e.base.location.x,e.base.location.y]:null,
          visual:v?{rawId:v.rawId,type:v.type,weapon:v.weapon,variant:v.variant}:null,
          artwork:s?{path:s.path,loading:!!s.loading,frame:s.frame,direction:s.stage,totalFrames:sheet?.totalFrames??0,
            actionFrame:s.triggerFrame,fps:s.frameRate,contentIdentity:s.meta?.authoritativeBodyContentIdentity??null,
            textureMatchesFrame:!!texture&&iso.texture===texture,attached,visible:!!iso?.visible,effectiveVisible,alpha,
            screenPosition:iso?[iso.x,iso.y]:null,expectedScreenPosition:expected?[Math.round(expected.x),Math.round(expected.y)]:null,
            onScreen:!!bounds&&!!screen&&bounds.width>0&&bounds.height>0&&bounds.x+bounds.width>0&&bounds.y+bounds.height>0&&bounds.x<screen.width&&bounds.y<screen.height}:null}:null,
        ui:{canvasVisible:!!canvas&&!canvas.hidden&&rect.width>0&&rect.height>0&&style.display!=='none'&&style.visibility!=='hidden',
          pauseEnabled:!!pause&&!pause.disabled,pausePressed:pause?.getAttribute('aria-pressed')}}})()`)
    return last
  }
  async function waitFor(predicate: (value: Value) => boolean, message: string, maximum = 60000) {
    console.log('OPENARCANUM_NATIVE_COMBAT_STEP ' + message)
    const end = Math.min(started + timeout, Date.now() + maximum)
    while (Date.now() < end) {
      const value = await read()
      check(!value.error, value.error)
      if (predicate(value)) return value
      await delay(30)
    }
    throw new Error(message)
  }
  async function button(action: string) {
    const point =
      await evaluate(`(()=>{const b=document.querySelector('[data-action='+${JSON.stringify(action)}+']');if(!b||b.disabled)return null;
      b.scrollIntoView({block:'nearest'});
      const r=b.getBoundingClientRect(),x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2);
      return b.isConnected&&!b.disabled&&r.width&&r.height&&document.elementFromPoint(x,y)===b?{x,y}:null})()`)
    check(point, 'Native combat UI control unavailable: ' + action)
    report.inputs.push({ action, kind: 'native-button', ...point })
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  const attacking = (value: Value) => [20, 21].includes((value.npc?.sourceBody?.currentAid >>> 6) & 31)
  const coherent = (value: Value) => {
    const npc = value.npc,
      body = npc?.sourceBody,
      art = npc?.artwork
    return (
      body?.profile === 'source-npc17208-attack-body-v1' &&
      art &&
      !art.loading &&
      art.contentIdentity === body.contentIdentity &&
      art.textureMatchesFrame &&
      art.frame === ((body.currentAid >>> 14) & 31) &&
      art.totalFrames === body.frameCount &&
      art.actionFrame === body.actionFrame &&
      art.fps === body.sourceFps &&
      same(art.screenPosition, art.expectedScreenPosition) &&
      same(npc.location, npc.localLocation) &&
      art.attached &&
      art.visible &&
      art.effectiveVisible &&
      art.alpha > 0 &&
      art.onScreen
    )
  }
  try {
    check(
      testInput && !moduleId && sourceActorId,
      'Native combat smoke requires original data, declared actor and native UI input',
    )
    check(
      screenshotPath &&
        path.isAbsolute(screenshotPath) &&
        path.extname(screenshotPath) === '.png' &&
        !fs.existsSync(screenshotPath),
      'Native combat smoke requires a fresh absolute PNG path',
    )
    report.beforeStart = await read()
    await button('start-game')
    report.initial = await waitFor(
      s =>
        s.ready &&
        s.running &&
        !s.loading &&
        s.map === 'Arcanum1-024-fixed' &&
        s.ui.canvasVisible &&
        s.ui.pauseEnabled &&
        s.ui.pausePressed === 'false',
      'Completed native combat game UI did not become ready',
      110000,
    )
    const session = report.initial.session
    check(
      session.connected && Number.isSafeInteger(session.pid) && session.pid > 0,
      'Native combat has no actual local authority',
    )
    report.attacking = await waitFor(
      s => attacking(s) && coherent(s),
      'Autonomous native attack did not reach its visible admitted ART frame',
    )
    check(
      report.attacking.npc.prototype === 17208 &&
        report.attacking.npc.movement === null &&
        report.attacking.npc.sourcePose === null,
      'Native attack artwork or placement owner differs',
    )
    await button('toggle-pause')
    report.paused = await waitFor(
      s => s.authority.paused && s.ui.pausePressed === 'true' && coherent(s),
      'Native attack did not pause coherently',
    )
    check(same(report.paused.session, session), 'Native combat restarted its authority')
    const frozen = (s: Value) => [s.authority.clockMs, s.authority.animationMs, s.npc, s.player]
    await delay(300)
    report.pausedAgain = await read()
    check(
      same(frozen(report.paused), frozen(report.pausedAgain)),
      'Native combat body or resources advanced while paused',
    )
    const file = path.resolve(screenshotPath!)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, (await contents.capturePage()).toPNG(), { flag: 'wx' })
    report.screenshotPath = file
    await button('toggle-pause')
    report.resumed = await waitFor(
      s => !s.authority.paused && s.authority.animationMs > report.paused.authority.animationMs,
      'Native combat did not resume',
    )
    check(same(report.resumed.session, session), 'Native combat resumed through a different authority')
    report.ok = true
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
  }
  report.last = last
  report.durationMs = Date.now() - started
  return report
}
module.exports = { runSourceNativeCombatSmoke }
