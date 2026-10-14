import type { WebContents } from 'electron'
'use strict'

const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface ArtTrailerSmokeOptions { timeout?: number; testInput?: boolean; moduleId?: string; screenshotPath?: string }

/** Source trailers stay opaque in the importer. This presentation-only witness
 * verifies that opt-in source exports retain independently checked frame data;
 * it never adds world actors or sends authority commands. */
async function runArtTrailerSmoke(contents: WebContents, { timeout = 59000, testInput = false, moduleId, screenshotPath }: ArtTrailerSmokeOptions = {}) {
  const started = Date.now(), report: Record<string, RendererValue> = { ok: false, scenario: 'original-art-opaque-trailers', nativeInput: testInput }
  const check = (condition: unknown, message: string): void => { if (!condition) throw new Error(message) }
  async function bounded<T>(operation: Promise<T>): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      return await Promise.race([operation, new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('ART trailer witness exceeded its time limit')), Math.max(1, started + timeout - Date.now()))
      })])
    } finally { clearTimeout(timer) }
  }
  const evaluate = (source: string): Promise<RendererValue> => bounded(contents.executeJavaScript(source))
  const read = () => evaluate(`(() => {
    const client=globalThis.AGate?._engine?.client,fixture=globalThis.__openArcanumArtTrailerSmoke;
    const state=sprite=>{
      const texture=sprite.iso.texture,frame=sprite.spritesheet?.frames?.[sprite.frameKey],bounds=sprite.iso.getBounds();
      return {path:sprite.path,palette:sprite.variant,frame:sprite.frame,stage:sprite.stage,frameKey:sprite.frameKey,
        totalFrames:sprite.totalFrames,frameRate:sprite.frameRate,triggerFrame:sprite.triggerFrame,loading:sprite.loading,rendered:!!sprite.iso.parent,visible:!!sprite.iso.visible,
        inViewport:bounds.width>0 && bounds.height>0 && bounds.x<innerWidth && bounds.y<innerHeight && bounds.x+bounds.width>0 && bounds.y+bounds.height>0,
        frameInfo:frame?{center:frame.center,width:frame.frame.w,height:frame.frame.h}:null,
        textureSize:{width:texture.frame.width,height:texture.frame.height},anchor:{x:texture.defaultAnchor.x,y:texture.defaultAnchor.y}};
    };
    return {status:document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
      error:document.querySelector('[role="alert"]')?.textContent || client?.runtimeError || client?.scene?.error || null,
      running:!!client?.ready && !client?.scene?.stopped,mapId:client?.map?.id,frameCount:client?.scene?.frameCount || 0,
      entities:client?.world?.entityManager?.entities.size,
      player:client?.player?{id:client.player.id,location:[client.player.base.location.x,client.player.base.location.y],
        path:client.player.visual.classes.current.sprite.path}:null,
      fixture:fixture?{sprites:fixture.sprites.map(state),disposed:fixture.disposed}:null};
  })()`)
  async function waitFor(predicate: (state: RendererValue) => boolean, message: string) {
    while (Date.now() - started < timeout) {
      const state = await read(); check(!state.error, state.error)
      if (predicate(state)) return state
      await delay(20)
    }
    throw new Error(message)
  }
  async function button(action: string) {
    const until = Math.min(started + timeout, Date.now() + 2000)
    let point: RendererValue
    do {
      point = await evaluate(`(() => {const button=document.querySelector('[data-action="${action}"]');if(!button || button.disabled) return null;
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
  const cleanup = () => evaluate(`(() => {
    const fixture=globalThis.__openArcanumArtTrailerSmoke;if(!fixture) return {disposed:true};
    fixture.disposed=true;
    for(const sprite of fixture.sprites){sprite.iso.destroy();sprite.update(10000);sprite.onTriggerFrame=undefined;}
    const result={disposed:true,destroyed:fixture.sprites.every(sprite=>sprite.iso.destroyed && !sprite.iso.parent)};
    delete globalThis.__openArcanumArtTrailerSmoke;return result;
  })()`)
  try {
    check(!moduleId, 'Original ART trailer smoke requires private Bates content')
    if (testInput) await button('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(state => state.status === 'running' && state.running, 'Bates did not start for the ART trailer witness')
    check(report.initial.mapId === 'Bates Mansion Lev 2', 'ART trailer witness loaded another map')
    report.witness = await evaluate(`globalThis.AGate._engine.client.scene.assetLoader.loadJsonFile('Gfx/ArtTrailerWitness.json')`)
    const witness = report.witness
    check(witness?.format === 'openarcanum-art-trailer-witness' && witness.version === 1 && Array.isArray(witness.witnesses) &&
      witness.witnesses.length > 0 && witness.witnesses.length <= 8, 'Source-derived ART trailer witness is missing or incompatible')
    for (const item of witness.witnesses) {
      check(item.visual && typeof item.visual === 'object' && typeof item.resourcePath === 'string' && item.resourcePath.length > 0 &&
        Number.isInteger(item.frame) && item.frame >= 0 && Number.isInteger(item.width) && item.width > 0 &&
        Number.isInteger(item.height) && item.height > 0 && Number.isInteger(item.hotspot?.x) && Number.isInteger(item.hotspot?.y) &&
        Number.isInteger(item.opaque?.x) && item.opaque.x >= 0 && item.opaque.x < item.width &&
        Number.isInteger(item.opaque?.y) && item.opaque.y >= 0 && item.opaque.y < item.height &&
        Array.isArray(item.opaque.rgba) && item.opaque.rgba.length === 4 && item.opaque.rgba.every((value: unknown) => Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 255) &&
        item.opaque.rgba[3] === 255 && typeof item.source?.entry === 'string' && /^[a-f0-9]{64}$/.test(item.source.sha256) &&
        Number.isInteger(item.source.trailer?.sourceOffset) && item.source.trailer.sourceOffset > 0 &&
        Number.isInteger(item.source.trailer?.byteLength) && item.source.trailer.byteLength > 0 && /^[a-f0-9]{64}$/.test(item.source.trailer.sha256),
      'ART trailer witness has invalid frame or source provenance')
    }
    report.ingestion = await evaluate(`(async () => {
      const client=globalThis.AGate._engine.client,scene=client.scene,witness=await scene.assetLoader.loadJsonFile('Gfx/ArtTrailerWitness.json');
      const Sprite=client.player.visual.classes.current.sprite.constructor,sprites=witness.witnesses.map(()=>new Sprite(scene));
      const fixture={sprites,disposed:false};globalThis.__openArcanumArtTrailerSmoke=fixture;
      await Promise.all(sprites.map((sprite,index)=>sprite.load(witness.witnesses[index].visual,witness.witnesses[index].frame)));
      const position=client.player.base.location;
      sprites.forEach((sprite,index)=>{scene.addSprite(sprite,client.map.objectGroup,(position.x+1+index%3)*40,(position.y+1+Math.floor(index/3))*40);sprite.iso.eventMode='none';});
      scene.setCameraLocation(position);
      const pixels=sprites.map((sprite,index)=>{
        const texture=sprite.iso.texture,point=witness.witnesses[index].opaque,canvas=document.createElement('canvas');canvas.width=canvas.height=1;
        const context=canvas.getContext('2d',{willReadFrequently:true});
        if(!context) throw new Error('No browser pixel sampling context');
        context.drawImage(texture.source.resource,texture.frame.x+point.x,texture.frame.y+point.y,1,1,0,0,1,1);
        return Array.from(context.getImageData(0,0,1,1).data);
      });
      return {pixels};
    })()`)
    report.loaded = await read()
    for (let index = 0; index < witness.witnesses.length; index++) {
      const item = witness.witnesses[index], sprite = report.loaded.fixture.sprites[index]
      check(sprite.path === item.resourcePath && sprite.frame === item.frame && sprite.frameInfo?.width === item.width &&
        sprite.frameInfo?.height === item.height && sprite.textureSize.width === item.width && sprite.textureSize.height === item.height &&
        sprite.frameInfo?.center?.x === item.hotspot.x && sprite.frameInfo?.center?.y === item.hotspot.y &&
        Math.abs(sprite.anchor.x - item.hotspot.x / item.width) < 1e-12 && Math.abs(sprite.anchor.y - item.hotspot.y / item.height) < 1e-12,
      `ART trailer witness ${index} changed its ordinary resource path, selected frame, dimensions or hotspot`)
      check(JSON.stringify(report.ingestion.pixels[index]) === JSON.stringify(item.opaque.rgba),
        `ART trailer witness ${index} pixels differ from the independently decoded original source`)
      if (item.frameRate !== undefined) check(sprite.frameRate === item.frameRate, `ART trailer witness ${index} changed its source frame rate`)
      if (item.triggerFrame !== undefined) check(sprite.triggerFrame === item.triggerFrame, `ART trailer witness ${index} changed its source action frame`)
      if (item.totalFrames !== undefined) check(sprite.totalFrames === item.totalFrames, `ART trailer witness ${index} changed its source frame count`)
      check(sprite.visible && sprite.rendered && !sprite.loading, `ART trailer witness ${index} did not enter the live renderer`)
    }
    await delay(150)
    report.rendered = await read()
    check(report.rendered.frameCount > report.loaded.frameCount && report.rendered.fixture.sprites.every((sprite: RendererValue) => sprite.inViewport),
      'The live scene did not render every ART trailer witness inside the viewport')
    check(report.rendered.entities === report.initial.entities && JSON.stringify(report.rendered.player) === JSON.stringify(report.initial.player),
      'The presentation fixture changed game entities or player state')
    if (screenshotPath) {
      const filename = path.resolve(screenshotPath); fs.mkdirSync(path.dirname(filename), { recursive: true })
      fs.writeFileSync(filename, (await bounded(contents.capturePage())).toPNG()); report.screenshot = filename
    }
    report.cleanup = await cleanup()
    check(report.cleanup.destroyed, 'ART trailer fixtures were not disposed')
    report.final = await read()
    check(report.final.running && !report.final.fixture && report.final.entities === report.initial.entities && JSON.stringify(report.final.player) === JSON.stringify(report.initial.player),
      'ART trailer cleanup changed the running original game')
    report.ok = true
  } catch (error) { report.error = error instanceof Error ? error.message : String(error) }
  finally {
    try { const removed = await cleanup(); if (!report.cleanup) report.cleanup = removed }
    catch (error) { report.cleanupError = error instanceof Error ? error.message : String(error) }
  }
  report.elapsedMs = Date.now() - started
  return report
}

module.exports = { runArtTrailerSmoke }
