import type { WebContents } from 'electron'
;('use strict')

const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface PaletteSmokeOptions {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  screenshotPath?: string
}
const ATTACK_PATH = 'Critter/Elf/Male/Barbarian/None/Axe/Attack'
const STAND_PATH = 'Critter/Elf/Male/Barbarian/None/Axe/Stand'

/** Tests private, freshly exported ART overlays as independent presentation
 * sprites. Expected pixels come from the source ART, not its generated PNG. */
async function runPaletteSmoke(
  contents: WebContents,
  { timeout = 59000, testInput = false, moduleId, screenshotPath }: PaletteSmokeOptions = {},
) {
  const started = Date.now(),
    report: Record<string, RendererValue> = { ok: false, scenario: 'original-art-palettes', nativeInput: testInput }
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
            () => reject(new Error('Palette witness exceeded its time limit')),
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
    evaluate(`(() => {
    const client=globalThis.AGate?._engine?.client,fixture=globalThis.__openArcanumPaletteSmoke;
    const original=client?.player?.visual?.classes?.current;
    const spriteState=sprite=>{
      if(!sprite) return null;
      const texture=sprite.iso.texture,frame=sprite.spritesheet?.frames?.[sprite.frameKey];
      return {path:sprite.path,palette:sprite.variant,stage:sprite.stage,frame:sprite.frame,frameKey:sprite.frameKey,stageKey:sprite.stageKey,
        frameRate:sprite.frameRate,triggerFrame:sprite.triggerFrame,totalFrames:sprite.totalFrames,totalElapsed:sprite.totalElapsed,
        frameInfo:frame?{center:frame.center,frame:{w:frame.frame.w,h:frame.frame.h}}:null,
        anchor:{x:texture.defaultAnchor.x,y:texture.defaultAnchor.y},rendered:!!sprite.iso.parent,visible:!!sprite.iso.visible,destroyed:!!sprite.iso.destroyed};
    };
    return {status:document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
      error:document.querySelector('[role="alert"]')?.textContent || client?.runtimeError || client?.scene?.error || fixture?.error || null,
      running:!!client?.ready && !client.scene.stopped,mapId:client?.map?.id,frameCount:client?.scene?.frameCount || 0,
      paused:client?.authorityState?.pause?.paused,pause:client?.getDevelopmentState()?.pause,
      player:client?.player?{id:client.player.id,location:[client.player.base.location.x,client.player.base.location.y],
        palette:original.palette??null,variant:original.variant??null,path:original.sprite.path}:null,
      fixture:fixture?{sprites:fixture.sprites.map(spriteState),callbacks:fixture.callbacks.slice(),ticks:fixture.ticks,disposed:fixture.disposed}:null};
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
        await evaluate(`(() => {const button=document.querySelector('[data-action="${action}"]');if(!button || button.disabled) return null;
        button.scrollIntoView({block:'nearest',inline:'nearest'});const rect=button.getBoundingClientRect(),x=Math.round(rect.left+rect.width/2),y=Math.round(rect.top+rect.height/2);
        return rect.width && rect.height && document.elementFromPoint(x,y)===button?{x,y}:null;})()`)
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
      'Palette pause/resume did not complete',
    )
  }
  const cleanup = () =>
    evaluate(`(() => {
    const fixture=globalThis.__openArcanumPaletteSmoke;if(!fixture) return {disposed:true};
    fixture.disposed=true;fixture.auto=false;if(fixture.request!==undefined) cancelAnimationFrame(fixture.request);
    const before=fixture.callbacks.length;
    for(const sprite of fixture.sprites){sprite.iso.destroy();sprite.update(10000);sprite.onTriggerFrame=undefined;}
    const result={disposed:true,cancelledFrameRequest:fixture.request!==undefined,callbacksBefore:before,callbacksAfter:fixture.callbacks.length,
      destroyed:fixture.sprites.every(sprite=>sprite.iso.destroyed && !sprite.iso.parent)};
    delete globalThis.__openArcanumPaletteSmoke;return result;
  })()`)
  try {
    check(!moduleId, 'Original palette smoke requires private Bates content')
    if (testInput) await button('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state => state.status === 'running' && state.running,
      'Bates did not start for the palette witness',
    )
    check(report.initial.mapId === 'Bates Mansion Lev 2', 'Palette witness loaded another map')
    report.witness = await evaluate(
      `globalThis.AGate._engine.client.scene.assetLoader.loadJsonFile('Gfx/PaletteWitness.json')`,
    )
    check(
      report.witness?.format === 'openarcanum-palette-witness' &&
        report.witness.version === 1 &&
        report.witness.attack?.path === ATTACK_PATH &&
        report.witness.stand?.path === STAND_PATH &&
        report.witness.sparse?.missingPalette === 1,
      'The source-derived palette witness is missing or incompatible',
    )
    await evaluate(`(async () => {
      const client=globalThis.AGate._engine.client,scene=client.scene,Sprite=client.player.visual.classes.current.sprite.constructor;
      const witness=await scene.assetLoader.loadJsonFile('Gfx/PaletteWitness.json');
      const visual={type:'Critter',race:'Elf',gender:'Male',armor:'Barbarian',shield:'None',weapon:'Axe',animation:'Attack',stage:witness.attack.stage,frame:witness.attack.frame};
      const sprites=[new Sprite(scene),new Sprite(scene)],fixture={sprites,visual,witness,callbacks:[],ticks:0,auto:false,disposed:false,request:undefined,error:null};
      globalThis.__openArcanumPaletteSmoke=fixture;
      await Promise.all(sprites.map((sprite,palette)=>sprite.load({...visual,palette})));
      const position=client.player.base.location;
      sprites.forEach((sprite,index)=>{scene.addSprite(sprite,client.map.objectGroup,(position.x+index*2)*40,(position.y+2)*40);sprite.iso.eventMode='none';});
      scene.setCameraLocation(position);
      fixture.observe=()=>sprites.forEach((sprite,index)=>{sprite.onTriggerFrame=()=>fixture.callbacks.push({sprite:index,palette:sprite.variant,frame:sprite.frame});});
      fixture.observe();
      fixture.sample=(sprite,point)=>{
        const texture=sprite.iso.texture,resource=texture.source.resource,canvas=document.createElement('canvas');
        canvas.width=1;canvas.height=1;const context=canvas.getContext('2d',{willReadFrequently:true});
        context.drawImage(resource,texture.frame.x+point.x,texture.frame.y+point.y,1,1,0,0,1,1);
        return Array.from(context.getImageData(0,0,1,1).data);
      };
      fixture.pixels=()=>sprites.map(sprite=>({palette:sprite.variant,color:fixture.sample(sprite,witness.attack.pixel),transparent:fixture.sample(sprite,witness.attack.transparent)}));
      let previous=performance.now();
      const animate=now=>{
        if(fixture.disposed || client.stopped || scene.stopped){fixture.disposed=true;return;}
        const elapsed=Math.min(250,Math.max(0,now-previous));previous=now;
        try{if(fixture.auto && !client.authorityState.pause.paused){sprites.forEach(sprite=>sprite.update(elapsed));fixture.ticks++;}}
        catch(error){fixture.error=error.message;fixture.auto=false;}
        fixture.request=requestAnimationFrame(animate);
      };
      fixture.request=requestAnimationFrame(animate);
    })()`)
    report.loaded = await read()
    report.pixels = await evaluate(`globalThis.__openArcanumPaletteSmoke.pixels()`)
    const sprites = report.loaded.fixture.sprites,
      expected = report.witness.attack
    check(
      sprites.every(
        (sprite: RendererValue, index: number) =>
          sprite.path === ATTACK_PATH &&
          sprite.palette === index &&
          sprite.frame === expected.frame &&
          sprite.frameRate === 14 &&
          sprite.triggerFrame === 7 &&
          sprite.totalFrames === 10 &&
          sprite.rendered &&
          sprite.visible,
      ),
      'Generated original Attack palette atlases did not load',
    )
    check(
      sprites[0].stageKey !== sprites[1].stageKey && sprites[0].frameKey !== sprites[1].frameKey,
      'Palette atlas cache identities overlap',
    )
    check(
      JSON.stringify(sprites[0].frameInfo) === JSON.stringify(expected.frameInfo) &&
        JSON.stringify(sprites[0].frameInfo) === JSON.stringify(sprites[1].frameInfo) &&
        JSON.stringify(sprites[0].anchor) === JSON.stringify(sprites[1].anchor),
      'Palette selection changed original dimensions or hotspots',
    )
    for (const pixel of report.pixels) {
      check(
        JSON.stringify(pixel.color) === JSON.stringify(expected.rgbaByPalette[String(pixel.palette)]),
        `Palette ${pixel.palette} did not preserve its source RGB bytes`,
      )
      check(pixel.transparent[3] === 0, `Palette ${pixel.palette} index zero is not transparent`)
    }
    check(
      JSON.stringify(report.pixels[0].color) !== JSON.stringify(report.pixels[1].color),
      'Two original palettes produced identical sampled colors',
    )
    report.cache = await evaluate(`(async()=>{
      const fixture=globalThis.__openArcanumPaletteSmoke,[sprite,other]=fixture.sprites,original=sprite.iso.texture;
      const independent=original!==other.iso.texture && original.source!==other.iso.texture.source;
      await sprite.change({...fixture.visual,palette:1});const shared=sprite.iso.texture===other.iso.texture;
      const one=fixture.sample(sprite,fixture.witness.attack.pixel);
      await sprite.change({...fixture.visual,palette:0});const restored=sprite.iso.texture===original;
      return {independent,shared,restored,one,zero:fixture.sample(sprite,fixture.witness.attack.pixel)};
    })()`)
    check(
      report.cache.independent &&
        report.cache.shared &&
        report.cache.restored &&
        JSON.stringify(report.cache.one) === JSON.stringify(expected.rgbaByPalette['1']) &&
        JSON.stringify(report.cache.zero) === JSON.stringify(expected.rgbaByPalette['0']),
      'Palette replacement contaminated cached textures or failed to restore palette zero',
    )
    report.rejected = await evaluate(`(async()=>{
      const fixture=globalThis.__openArcanumPaletteSmoke,sprite=fixture.sprites[0],before=sprite.iso.texture;
      const identity={path:sprite.path,palette:sprite.variant,frame:sprite.frame,frameKey:sprite.frameKey,totalElapsed:sprite.totalElapsed};
      let error=null;try{await sprite.change({...fixture.witness.sparse.visual,stage:fixture.witness.attack.stage,frame:0,palette:fixture.witness.sparse.missingPalette});}catch(value){error=value.message;}
      return {error,retainedTexture:before===sprite.iso.texture,identity,
        after:{path:sprite.path,palette:sprite.variant,frame:sprite.frame,frameKey:sprite.frameKey,totalElapsed:sprite.totalElapsed},
        color:fixture.sample(sprite,fixture.witness.attack.pixel)};
    })()`)
    check(
      report.rejected.error &&
        /palette/i.test(report.rejected.error) &&
        report.rejected.retainedTexture &&
        JSON.stringify(report.rejected.identity) === JSON.stringify(report.rejected.after) &&
        JSON.stringify(report.rejected.color) === JSON.stringify(expected.rgbaByPalette['0']),
      'An absent original palette did not reject atomically while retaining the prior texture',
    )
    report.stand = await evaluate(`(async()=>{
      const fixture=globalThis.__openArcanumPaletteSmoke;
      await Promise.all(fixture.sprites.map((sprite,palette)=>sprite.change({...fixture.visual,animation:'Stand',stage:fixture.witness.stand.stage,frame:fixture.witness.stand.frame,palette})));
      return fixture.sprites.map(sprite=>({path:sprite.path,palette:sprite.variant,frameRate:sprite.frameRate,triggerFrame:sprite.triggerFrame,totalFrames:sprite.totalFrames}));
    })()`)
    check(
      report.stand.every(
        (sprite: RendererValue, index: number) =>
          sprite.path === STAND_PATH &&
          sprite.palette === index &&
          sprite.frameRate === 5 &&
          sprite.triggerFrame === 4 &&
          sprite.totalFrames === 5,
      ),
      'Generated Stand palettes did not preserve their original timing',
    )
    await evaluate(
      `(async()=>{const fixture=globalThis.__openArcanumPaletteSmoke;await Promise.all(fixture.sprites.map((sprite,palette)=>sprite.change({...fixture.visual,palette})));fixture.observe();fixture.auto=true;})()`,
    )
    report.animated = await waitFor(
      state => state.fixture?.sprites.every((sprite: RendererValue) => sprite.frame > 0) && state.fixture.ticks > 0,
      'Palette sprites did not animate',
    )
    report.paused = await paused(true)
    await delay(700)
    report.frozen = await read()
    check(
      report.frozen.frameCount > report.paused.frameCount &&
        report.frozen.fixture.ticks === report.paused.fixture.ticks &&
        JSON.stringify(report.frozen.fixture.sprites) === JSON.stringify(report.paused.fixture.sprites) &&
        JSON.stringify(report.frozen.fixture.callbacks) === JSON.stringify(report.paused.fixture.callbacks),
      'Paused palette frames or callbacks advanced',
    )
    await paused(false)
    report.resumed = await waitFor(
      state => state.fixture.sprites[0].frame !== report.frozen.fixture.sprites[0].frame,
      'Palette sprites did not resume',
    )
    check(
      JSON.stringify(report.resumed.player) === JSON.stringify(report.initial.player),
      'Palette presentation changed the original player state',
    )
    if (screenshotPath) {
      const filename = path.resolve(screenshotPath)
      fs.mkdirSync(path.dirname(filename), { recursive: true })
      fs.writeFileSync(filename, (await bounded(contents.capturePage())).toPNG())
      report.screenshot = filename
    }
    report.cleanup = await cleanup()
    check(
      report.cleanup.destroyed &&
        report.cleanup.cancelledFrameRequest &&
        report.cleanup.callbacksBefore === report.cleanup.callbacksAfter,
      'Palette fixtures leaked callbacks or sprites',
    )
    report.final = await read()
    check(
      report.final.running &&
        !report.final.fixture &&
        JSON.stringify(report.final.player) === JSON.stringify(report.initial.player),
      'Palette cleanup changed the original game',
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

module.exports = { runPaletteSmoke }
