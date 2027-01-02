import type { WebContents } from 'electron'
;('use strict')

const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface ArtSmokeOptions {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  screenshotPath?: string
}
const EFFECT_PATH = 'EyeCandy/BoxDestroy/Foreground'
const ATTACK_PATH = 'Critter/Elf/Male/Barbarian/None/Axe/Attack'
const STAND_PATH = 'Critter/Elf/Male/Barbarian/None/Axe/Stand'

/** Local converted artwork, attached as presentation-only sprites. The fixture
 * owns its render clock/listener; it never registers a world entity or sends a
 * gameplay effect, action, teleport or new authority command. */
async function runArtSmoke(
  contents: WebContents,
  { timeout = 59000, testInput = false, moduleId, screenshotPath }: ArtSmokeOptions = {},
) {
  const started = Date.now(),
    report: Record<string, RendererValue> = { ok: false, scenario: 'original-art-presentation', nativeInput: testInput }
  const check = (condition: unknown, message: string): void => {
    if (!condition) throw new Error(message)
  }
  async function bounded<T>(operation: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([
        operation,
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(new Error('Art presentation witness exceeded its time limit')),
            Math.max(1, started + timeout - Date.now()),
          )
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  const evaluate = (source: string): Promise<RendererValue> => bounded(contents.executeJavaScript(source))
  const read = () =>
    evaluate(`(()=>{
    const client=globalThis.AGate?._engine?.client,fixture=globalThis.__openArcanumArtSmoke;
    const spriteState=sprite=>sprite ? {path:sprite.path,frame:sprite.frame,triggerFrame:sprite.triggerFrame,frameRate:sprite.frameRate,totalFrames:sprite.totalFrames,
      totalElapsed:sprite.totalElapsed,loading:sprite.loading,width:sprite.iso.texture?.frame?.width || 0,height:sprite.iso.texture?.frame?.height || 0,
      rendered:!!sprite.iso.parent,visible:!!sprite.iso.visible,destroyed:!!sprite.iso.destroyed,frameKey:sprite.frameKey} : null;
    return {status:document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
      error:document.querySelector('[role="alert"]')?.textContent || client?.runtimeError || client?.scene?.error || fixture?.error || null,
      ready:!!client?.ready,running:!!client?.ready && !client?.scene?.stopped,mapId:client?.map?.id,frameCount:client?.scene?.frameCount || 0,
      player:client?.player ? [client.player.base.location.x,client.player.base.location.y] : null,
      paused:client?.authorityState?.pause?.paused,pause:client?.getDevelopmentState()?.pause,
      fixture:fixture ? {effect:spriteState(fixture.effect),actor:spriteState(fixture.actor),callbacks:fixture.callbacks.slice(),
        auto:fixture.auto,disposed:fixture.disposed,ticks:fixture.ticks} : null};
  })()`)
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string) {
    while (Date.now() - started < timeout) {
      const state = await read()
      check(!state.error, state.error)
      if (predicate(state)) return state
      await delay(20)
    }
    throw new Error(message)
  }
  async function button(action: string) {
    const until = Math.min(started + timeout, Date.now() + 2000)
    let point: RendererValue
    do {
      point =
        await evaluate(`(()=>{const button=document.querySelector('[data-action="${action}"]');if(!button || button.disabled) return null;
        button.scrollIntoView({block:'nearest',inline:'nearest'});const rect=button.getBoundingClientRect(),x=Math.round(rect.left+rect.width/2),y=Math.round(rect.top+rect.height/2);
        return rect.width && rect.height && document.elementFromPoint(x,y)===button ? {x,y} : null;})()`)
      if (point) break
      await delay(25)
    } while (Date.now() < until)
    check(point, `Native ${action} control is unavailable`)
    contents.sendInputEvent({ type: 'mouseMove', ...point })
    contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
    contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
  }
  async function paused(value: boolean) {
    if (testInput) await button('toggle-pause')
    else await evaluate(`globalThis.AGate._engine.client.setPaused(${value})`)
    return waitFor(
      state => state.paused === value && state.pause?.status === 'completed',
      'The native art pause/resume did not complete',
    )
  }
  const cleanup = () =>
    evaluate(`(()=>{
    const fixture=globalThis.__openArcanumArtSmoke;if(!fixture) return {disposed:true};
    fixture.disposed=true;fixture.auto=false;if(fixture.request!==undefined) cancelAnimationFrame(fixture.request);
    const before=fixture.callbacks.length;
    for(const sprite of [fixture.effect,fixture.actor]){sprite.iso.destroy();sprite.update(10000);sprite.onTriggerFrame=undefined;}
    const result={disposed:true,cancelledFrameRequest:fixture.request!==undefined,callbacksBefore:before,callbacksAfter:fixture.callbacks.length,
      destroyed:[fixture.effect,fixture.actor].every(sprite=>sprite.iso.destroyed && !sprite.iso.parent)};
    delete globalThis.__openArcanumArtSmoke;return result;
  })()`)
  try {
    check(!moduleId, 'Original art smoke requires default private Bates content')
    if (testInput) await button('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state => state.status === 'running' && state.ready,
      'Bates renderer did not start for the artwork witness',
    )
    check(report.initial.mapId === 'Bates Mansion Lev 2', 'The artwork witness loaded another map')
    await evaluate(`(async()=>{
      const client=globalThis.AGate._engine.client,scene=client.scene,Sprite=client.player.visual.classes.current.sprite.constructor;
      const effect=new Sprite(scene),actor=new Sprite(scene);
      const effectVisual={type:'EyeCandy',name:'BoxDestroy',layer:'Foreground',stage:'North',frame:0};
      const actorVisual={type:'Critter',race:'Elf',gender:'Male',armor:'Barbarian',shield:'None',weapon:'Axe',animation:'Attack',stage:'South',frame:0};
      const fixture={effect,actor,effectVisual,actorVisual,callbacks:[],auto:false,disposed:false,ticks:0,request:undefined,error:null};
      globalThis.__openArcanumArtSmoke=fixture;
      await Promise.all([effect.load(effectVisual),actor.load(actorVisual)]);
      const position=client.player.base.location;
      scene.addSprite(effect,client.map.objectGroup,(position.x+2)*40,position.y*40);
      scene.addSprite(actor,client.map.objectGroup,position.x*40,(position.y+2)*40);
      effect.iso.eventMode=actor.iso.eventMode='none';
      scene.setCameraLocation(position);
      fixture.observe=()=>{actor.onTriggerFrame=()=>fixture.callbacks.push({path:actor.path,frame:actor.frame,triggerFrame:actor.triggerFrame,totalElapsed:actor.totalElapsed});};
      fixture.observe();
      let previous=performance.now();
      const animate=now=>{
        if(fixture.disposed || client.stopped || scene.stopped){fixture.disposed=true;return;}
        const elapsed=Math.min(250,Math.max(0,now-previous));previous=now;
        try{
          if(fixture.auto && !client.authorityState.pause.paused){effect.update(elapsed);actor.update(elapsed);fixture.ticks++;}
        }catch(error){fixture.error=error.message;fixture.auto=false;}
        fixture.request=requestAnimationFrame(animate);
      };
      fixture.request=requestAnimationFrame(animate);
    })()`)
    report.loaded = await read()
    const effect = report.loaded.fixture.effect,
      actor = report.loaded.fixture.actor
    check(
      effect.path === EFFECT_PATH &&
        effect.totalFrames === 12 &&
        effect.frameRate === 15 &&
        effect.width === 134 &&
        effect.height === 143 &&
        effect.rendered &&
        effect.visible,
      'The real named BoxDestroy foreground atlas did not load with its original frame dimensions',
    )
    check(
      actor.path === ATTACK_PATH &&
        actor.totalFrames === 10 &&
        actor.frameRate === 14 &&
        actor.triggerFrame === 7 &&
        actor.width === 64 &&
        actor.height === 81 &&
        actor.rendered &&
        actor.visible,
      'The real Attack atlas did not consume the reviewed non-1 action-frame metadata',
    )
    await evaluate(
      `(()=>{const fixture=globalThis.__openArcanumArtSmoke,actor=fixture.actor;actor.update((actor.triggerFrame-0.5)*1000/actor.frameRate);})()`,
    )
    report.beforeAction = await read()
    check(
      report.beforeAction.fixture.actor.frame === 6 && report.beforeAction.fixture.callbacks.length === 0,
      'The action callback fired before original metadata frame7',
    )
    await evaluate(
      `(()=>{const actor=globalThis.__openArcanumArtSmoke.actor;actor.update(0.6*1000/actor.frameRate);})()`,
    )
    report.action = await read()
    check(
      report.action.fixture.actor.frame === 7 &&
        report.action.fixture.callbacks.length === 1 &&
        report.action.fixture.callbacks[0].path === ATTACK_PATH &&
        report.action.fixture.callbacks[0].frame === 7 &&
        report.action.fixture.callbacks[0].triggerFrame === 7,
      'The presentation callback did not observe the committed metadata action frame',
    )
    await evaluate(`(async()=>{
      const fixture=globalThis.__openArcanumArtSmoke,actor=fixture.actor;
      const old=actor.change({...fixture.actorVisual,animation:'Attack',frame:0});
      const latest=actor.change({...fixture.actorVisual,animation:'Stand',frame:0});
      await Promise.all([old,latest]);fixture.observe();actor.update(150);
    })()`)
    report.replaced = await read()
    check(
      report.replaced.fixture.actor.path === STAND_PATH &&
        report.replaced.fixture.callbacks.length === 1 &&
        report.replaced.fixture.actor.frame < report.replaced.fixture.actor.triggerFrame,
      'An obsolete Attack load or clock emitted an action callback after Stand replaced it',
    )
    await evaluate(`(async()=>{
      const fixture=globalThis.__openArcanumArtSmoke;
      await Promise.all([fixture.effect.change({...fixture.effectVisual,frame:0}),fixture.actor.change({...fixture.actorVisual,frame:0})]);
      fixture.observe();fixture.auto=true;
    })()`)
    report.animated = await waitFor(
      state => state.fixture?.effect.frame > 0 && state.fixture.actor.frame > 0 && state.fixture.ticks > 0,
      'The loaded original effect and Attack sprites did not animate in the live renderer',
    )
    report.paused = await paused(true)
    await delay(700)
    report.frozen = await read()
    check(
      report.frozen.frameCount > report.paused.frameCount &&
        report.frozen.fixture.effect.frame === report.paused.fixture.effect.frame &&
        report.frozen.fixture.actor.frame === report.paused.fixture.actor.frame &&
        report.frozen.fixture.actor.totalElapsed === report.paused.fixture.actor.totalElapsed &&
        report.frozen.fixture.callbacks.length === report.paused.fixture.callbacks.length &&
        report.frozen.fixture.ticks === report.paused.fixture.ticks,
      'Paused presentation frames or callbacks advanced while the renderer remained active',
    )
    await paused(false)
    report.resumed = await waitFor(
      state =>
        state.fixture.actor.frame !== report.frozen.fixture.actor.frame &&
        state.fixture.effect.frame !== report.frozen.fixture.effect.frame,
      'Original presentation sprites did not continue after resume',
    )
    check(
      JSON.stringify(report.resumed.player) === JSON.stringify(report.initial.player),
      'Presentation sprites changed the authoritative player location',
    )
    if (screenshotPath) {
      const filename = path.resolve(screenshotPath)
      fs.mkdirSync(path.dirname(filename), { recursive: true })
      fs.writeFileSync(filename, (await bounded(contents.capturePage())).toPNG())
      report.screenshot = filename
    }
    await evaluate(`(async()=>{
      const fixture=globalThis.__openArcanumArtSmoke;fixture.auto=false;
      await fixture.actor.change({...fixture.actorVisual,frame:0});fixture.observe();
      fixture.actor.update((fixture.actor.triggerFrame-0.5)*1000/fixture.actor.frameRate);
    })()`)
    report.cleanup = await cleanup()
    check(
      report.cleanup.destroyed &&
        report.cleanup.cancelledFrameRequest &&
        report.cleanup.callbacksBefore === report.cleanup.callbacksAfter,
      'Destroyed presentation sprites retained a frame listener or emitted stale callbacks',
    )
    report.final = await read()
    check(
      report.final.running && !report.final.fixture && report.final.frameCount >= report.resumed.frameCount,
      'Presentation cleanup stopped the scene or retained its fixture',
    )
    report.ok = true
  } catch (error) {
    report.error = error instanceof Error ? error.message : String(error)
  } finally {
    try {
      const removed = await cleanup()
      if (!report.cleanup) report.cleanup = removed
    } catch (error) {
      report.cleanupError = error instanceof Error ? error.message : String(error)
    }
  }
  report.elapsedMs = Date.now() - started
  return report
}

module.exports = { runArtSmoke }
