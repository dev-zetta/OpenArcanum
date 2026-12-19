import type { WebContents } from 'electron'
;('use strict')

const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface ArtTrailerSmokeOptions {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  screenshotPath?: string
}

/** Presentation-only witnesses share the ordinary sprite loading path and
 * independently checked original frame data. Neither adds world actors nor
 * sends authority commands; optional source trailers remain opaque. */
async function runSourceArtSmoke(
  contents: WebContents,
  kind: 'trailer' | 'monster',
  { timeout = 59000, testInput = false, moduleId, screenshotPath }: ArtTrailerSmokeOptions = {},
) {
  const label = kind === 'trailer' ? 'ART trailer' : 'Monster ART'
  const witnessPath = kind === 'trailer' ? 'Gfx/ArtTrailerWitness.json' : 'Gfx/MonsterArtWitness.json'
  const witnessFormat = kind === 'trailer' ? 'openarcanum-art-trailer-witness' : 'openarcanum-monster-art-witness'
  const fixtureName = kind === 'trailer' ? '__openArcanumArtTrailerSmoke' : '__openArcanumMonsterArtSmoke'
  const fixtureKey = JSON.stringify(fixtureName),
    witnessKey = JSON.stringify(witnessPath)
  const started = Date.now(),
    report: Record<string, RendererValue> = {
      ok: false,
      scenario: kind === 'trailer' ? 'original-art-opaque-trailers' : 'original-monster-art-identity',
      nativeInput: testInput,
    }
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
            () => reject(new Error(`${label} witness exceeded its time limit`)),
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
    const client=globalThis.AGate?._engine?.client,fixture=globalThis[${fixtureKey}];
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
      fixture:fixture?{sprites:fixture.sprites.map(state),sources:fixture.sourceStates(),prototypesUnchanged:fixture.prototypesUnchanged(),
        sourcesUnchanged:fixture.sourcesUnchanged(),cache:fixture.cacheProof(),disposed:fixture.disposed}:null};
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
  const cleanup = () =>
    evaluate(`(() => {
    const fixture=globalThis[${fixtureKey}];if(!fixture) return {disposed:true};
    fixture.disposed=true;
    fixture.restoreSourceAnimations();
    for(const sprite of fixture.sprites){sprite.iso.destroy();sprite.update(10000);sprite.onTriggerFrame=undefined;}
    const result={disposed:true,destroyed:fixture.sprites.every(sprite=>sprite.iso.destroyed && !sprite.iso.parent),
      prototypesUnchanged:fixture.prototypesUnchanged(),sourcesUnchanged:fixture.sourcesUnchanged()};
    delete globalThis[${fixtureKey}];return result;
  })()`)
  try {
    check(
      !moduleId,
      `${kind === 'trailer' ? 'Original ART trailer' : 'Original Monster ART'} smoke requires private Bates content`,
    )
    if (testInput) await button('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state => state.status === 'running' && state.running,
      `Bates did not start for the ${label} witness`,
    )
    check(report.initial.mapId === 'Bates Mansion Lev 2', `${label} witness loaded another map`)
    report.witness = await evaluate(`globalThis.AGate._engine.client.scene.assetLoader.loadJsonFile(${witnessKey})`)
    const witness = report.witness
    check(
      witness?.format === witnessFormat &&
        witness.version === 1 &&
        Array.isArray(witness.witnesses) &&
        witness.witnesses.length > 0 &&
        witness.witnesses.length <= 16,
      `Source-derived ${label} witness is missing or incompatible`,
    )
    const validFrame = (item: RendererValue): void => {
      check(
        typeof item.resourcePath === 'string' &&
          item.resourcePath.length > 0 &&
          Number.isInteger(item.frame) &&
          item.frame >= 0 &&
          Number.isInteger(item.width) &&
          item.width > 0 &&
          Number.isInteger(item.height) &&
          item.height > 0 &&
          Number.isInteger(item.hotspot?.x) &&
          Number.isInteger(item.hotspot?.y) &&
          Number.isInteger(item.opaque?.x) &&
          item.opaque.x >= 0 &&
          item.opaque.x < item.width &&
          Number.isInteger(item.opaque?.y) &&
          item.opaque.y >= 0 &&
          item.opaque.y < item.height &&
          Array.isArray(item.opaque.rgba) &&
          item.opaque.rgba.length === 4 &&
          item.opaque.rgba.every(
            (value: unknown) => Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 255,
          ) &&
          item.opaque.rgba[3] === 255 &&
          (item.renderedPalette === undefined ||
            (Number.isInteger(item.renderedPalette) && item.renderedPalette >= 0 && item.renderedPalette <= 3)),
        `${label} witness has invalid frame or rendered palette`,
      )
    }
    for (const item of witness.witnesses) {
      validFrame(item)
      if (item.walk !== undefined) validFrame(item.walk)
      if (item.prototypeId !== undefined || item.prototypeVisual !== undefined) {
        check(
          Number.isSafeInteger(item.prototypeId) &&
            item.prototypeId > 0 &&
            item.prototypeVisual &&
            typeof item.prototypeVisual === 'object' &&
            !Array.isArray(item.prototypeVisual) &&
            Object.keys(item.prototypeVisual).length > 0,
          `${label} witness has invalid prototype metadata`,
        )
      }
      check(
        item.visual &&
          typeof item.visual === 'object' &&
          typeof item.resourcePath === 'string' &&
          item.resourcePath.length > 0 &&
          Number.isInteger(item.frame) &&
          item.frame >= 0 &&
          Number.isInteger(item.width) &&
          item.width > 0 &&
          Number.isInteger(item.height) &&
          item.height > 0 &&
          Number.isInteger(item.hotspot?.x) &&
          Number.isInteger(item.hotspot?.y) &&
          Number.isInteger(item.opaque?.x) &&
          item.opaque.x >= 0 &&
          item.opaque.x < item.width &&
          Number.isInteger(item.opaque?.y) &&
          item.opaque.y >= 0 &&
          item.opaque.y < item.height &&
          Array.isArray(item.opaque.rgba) &&
          item.opaque.rgba.length === 4 &&
          item.opaque.rgba.every(
            (value: unknown) => Number.isInteger(value) && Number(value) >= 0 && Number(value) <= 255,
          ) &&
          item.opaque.rgba[3] === 255 &&
          typeof item.source?.entry === 'string' &&
          /^[a-f0-9]{64}$/.test(item.source.sha256),
        `${label} witness has invalid frame or source provenance`,
      )
      if (kind === 'trailer' || item.source.trailer !== undefined) {
        check(
          Number.isInteger(item.source.trailer?.sourceOffset) &&
            item.source.trailer.sourceOffset > 0 &&
            Number.isInteger(item.source.trailer?.byteLength) &&
            item.source.trailer.byteLength > 0 &&
            /^[a-f0-9]{64}$/.test(item.source.trailer.sha256),
          `${label} witness has invalid frame or source provenance`,
        )
      }
      if (kind === 'monster') {
        check(
          item.visual.type === 'Monster' &&
            Number.isSafeInteger(item.source.originalArtId) &&
            item.source.originalArtId >= 0 &&
            item.source.originalArtId <= 0xffffffff &&
            item.source.originalArtId >>> 28 === 12 &&
            typeof item.source.nameTableSha256 === 'string' &&
            /^[a-f0-9]{64}$/.test(item.source.nameTableSha256),
          'Monster ART witness has invalid original identity or name-table provenance',
        )
      }
    }
    report.ingestion = await evaluate(`(async () => {
      const client=globalThis.AGate._engine.client,scene=client.scene,witness=await scene.assetLoader.loadJsonFile(${witnessKey});
      const Sprite=client.player.visual.classes.current.sprite.constructor,sprites=witness.witnesses.map(()=>new Sprite(scene));
      const prototypes=[],sources=[],originalAnimations=[],sourceSnapshots=[];
      const pick=(value,keys)=>Object.fromEntries(keys.map(key=>[key,value[key]]));
      witness.witnesses.forEach((item,index)=>{
        let source=item.visual;
        if(item.prototypeId!==undefined){
          const prototype=client.world.entityManager.prototypes.get(String(item.prototypeId));
          if(!prototype) throw new Error('The ordinary entity manager did not ingest prototype '+item.prototypeId);
          const current=prototype.visual.classes.current,keys=Object.keys(item.prototypeVisual);
          if(JSON.stringify(pick(current,keys))!==JSON.stringify(item.prototypeVisual)) throw new Error('The ordinary entity manager loaded different prototype metadata: '+item.prototypeId);
          const snapshotKeys=[...new Set([...keys,...Object.keys(current._originalData||{})])];
          prototypes[index]={current,keys:snapshotKeys,expected:JSON.stringify(pick(current,snapshotKeys))};
          source=prototype.constructor.wrapComponentToProxy('current',{}, {},current);
        }
        sources.push(source);originalAnimations.push({value:source.animation,own:Object.hasOwn(source,'animation')});
        const keys=[...new Set([...Object.keys(item.visual),...Object.keys(item.prototypeVisual||{})])];
        sourceSnapshots.push({keys,expected:JSON.stringify(pick(source,keys))});
      });
      const fixture={sprites,sources,disposed:false,
        sourceStates:()=>sources.map((source,index)=>({prototypeId:witness.witnesses[index].prototypeId??null,inherited:!!prototypes[index],
          type:source.type,weapon:source.weapon,rawVariant:source.variant??null,variant:source.variant??0,palette:source.palette??null,animation:source.animation,
          ownsType:Object.hasOwn(source,'type'),ownsVariant:Object.hasOwn(source,'variant'),ownsWeapon:Object.hasOwn(source,'weapon')})),
        prototypesUnchanged:()=>prototypes.every(record=>!record || JSON.stringify(pick(record.current,record.keys))===record.expected),
        sourcesUnchanged:()=>sources.every((source,index)=>JSON.stringify(pick(source,sourceSnapshots[index].keys))===sourceSnapshots[index].expected),
        restoreSourceAnimations:()=>sources.forEach((source,index)=>{if(originalAnimations[index].own) source.animation=originalAnimations[index].value;else Reflect.deleteProperty(source,'animation');}),
        cacheProof:()=>{
          let sharedComparisons=0,distinctPaletteComparisons=0,ok=true;
          for(let first=0;first<sprites.length;first++) for(let second=first+1;second<sprites.length;second++){
            const a=sprites[first],b=sprites[second];if(a.path!==b.path) continue;
            if(a.variant===b.variant && a.stage===b.stage && a.frame===b.frame){sharedComparisons++;if(a.iso.texture!==b.iso.texture) ok=false;}
            else if(a.variant!==b.variant){distinctPaletteComparisons++;if(a.iso.texture===b.iso.texture) ok=false;}
          }
          return {ok,sharedComparisons,distinctPaletteComparisons};
        },
        pixels:items=>sprites.map((sprite,index)=>{
          if(!items[index]) return null;
          const texture=sprite.iso.texture,point=items[index].opaque,canvas=document.createElement('canvas');canvas.width=canvas.height=1;
          const context=canvas.getContext('2d',{willReadFrequently:true});
          if(!context) throw new Error('No browser pixel sampling context');
          context.drawImage(texture.source.resource,texture.frame.x+point.x,texture.frame.y+point.y,1,1,0,0,1,1);
          return Array.from(context.getImageData(0,0,1,1).data);
        }),
        paletteMetadata:()=>Promise.all(sprites.map(sprite=>scene.assetLoader.loadJsonFile(globalThis.AGate.getDataPath('Gfx/2D')+'/'+sprite.path+'/Meta.json'))),
      };globalThis[${fixtureKey}]=fixture;
      await Promise.all(sprites.map((sprite,index)=>sprite.load(sources[index],witness.witnesses[index].frame)));
      const position=client.player.base.location;
      sprites.forEach((sprite,index)=>{scene.addSprite(sprite,client.map.objectGroup,(position.x+1+index%4)*40,(position.y+1+Math.floor(index/4))*40);sprite.iso.eventMode='none';});
      scene.setCameraLocation(position);
      return {pixels:fixture.pixels(witness.witnesses),paletteMetadata:await fixture.paletteMetadata()};
    })()`)
    report.loaded = await read()
    const checkPresentation = (
      item: RendererValue,
      visual: RendererValue,
      sprite: RendererValue,
      pixel: RendererValue,
      metadata: RendererValue,
      index: number,
      phase: string,
    ): void => {
      const requestedPalette = visual.palette ?? visual.variant ?? 0,
        palette = item.renderedPalette ?? requestedPalette,
        direction = visual.stage ?? 'North'
      check(
        sprite.palette === palette &&
          sprite.stage === direction &&
          sprite.frameKey === `${item.resourcePath}/${palette}/${direction}/${item.frame}`,
        `${label} ${phase} witness ${index} changed its selected palette, direction or atlas frame key`,
      )
      if (palette !== requestedPalette)
        check(
          palette === 0 &&
            metadata?.paletteFallback === 'zero' &&
            Array.isArray(metadata.paletteSlots) &&
            metadata.paletteSlots.includes(0) &&
            !metadata.paletteSlots.includes(requestedPalette),
          `${label} ${phase} witness ${index} used an undeclared absent-palette fallback`,
        )
      check(
        sprite.path === item.resourcePath &&
          sprite.frame === item.frame &&
          sprite.frameInfo?.width === item.width &&
          sprite.frameInfo?.height === item.height &&
          sprite.textureSize.width === item.width &&
          sprite.textureSize.height === item.height &&
          sprite.frameInfo?.center?.x === item.hotspot.x &&
          sprite.frameInfo?.center?.y === item.hotspot.y &&
          Math.abs(sprite.anchor.x - item.hotspot.x / item.width) < 1e-12 &&
          Math.abs(sprite.anchor.y - item.hotspot.y / item.height) < 1e-12,
        `${label} ${phase} witness ${index} changed its ordinary resource path, selected frame, dimensions or hotspot`,
      )
      check(
        JSON.stringify(pixel) === JSON.stringify(item.opaque.rgba),
        `${label} ${phase} witness ${index} pixels differ from the independently decoded original source`,
      )
      if (item.frameRate !== undefined)
        check(sprite.frameRate === item.frameRate, `${label} ${phase} witness ${index} changed its source frame rate`)
      if (item.triggerFrame !== undefined)
        check(
          sprite.triggerFrame === item.triggerFrame,
          `${label} ${phase} witness ${index} changed its source action frame`,
        )
      if (item.totalFrames !== undefined)
        check(
          sprite.totalFrames === item.totalFrames,
          `${label} ${phase} witness ${index} changed its source frame count`,
        )
      check(
        sprite.visible && sprite.rendered && !sprite.loading,
        `${label} ${phase} witness ${index} did not enter the live renderer`,
      )
    }
    for (let index = 0; index < witness.witnesses.length; index++) {
      const item = witness.witnesses[index],
        source = report.loaded.fixture.sources[index]
      check(
        source.variant === (item.visual.variant ?? 0) &&
          source.type === item.visual.type &&
          source.weapon === item.visual.weapon,
        `${label} witness ${index} changed requested source variant, type or weapon`,
      )
      if (item.prototypeId !== undefined)
        check(
          source.prototypeId === item.prototypeId &&
            source.inherited &&
            !source.ownsType &&
            !source.ownsVariant &&
            !source.ownsWeapon,
          `${label} witness ${index} did not use inherited prototype selectors`,
        )
      checkPresentation(
        item,
        item.visual,
        report.loaded.fixture.sprites[index],
        report.ingestion.pixels[index],
        report.ingestion.paletteMetadata[index],
        index,
        'initial',
      )
    }
    check(
      report.loaded.fixture.prototypesUnchanged &&
        report.loaded.fixture.sourcesUnchanged &&
        report.loaded.fixture.cache.ok,
      `${label} prototype/source metadata or shared palette textures changed during loading`,
    )
    report.cache = report.loaded.fixture.cache
    await delay(150)
    report.rendered = await read()
    check(
      report.rendered.frameCount > report.loaded.frameCount &&
        report.rendered.fixture.sprites.every((sprite: RendererValue) => sprite.inViewport),
      `The live scene did not render every ${label} witness inside the viewport`,
    )
    check(
      report.rendered.entities === report.initial.entities &&
        JSON.stringify(report.rendered.player) === JSON.stringify(report.initial.player),
      'The presentation fixture changed game entities or player state',
    )
    if (witness.witnesses.some((item: RendererValue) => item.walk !== undefined)) {
      report.walkIngestion = await evaluate(`(async () => {
        const fixture=globalThis[${fixtureKey}],witness=await globalThis.AGate._engine.client.scene.assetLoader.loadJsonFile(${witnessKey});
        await Promise.all(witness.witnesses.map(async(item,index)=>{
          if(!item.walk) return;
          const source=fixture.sources[index],sprite=fixture.sprites[index];source.animation='Walk';
          await sprite.change(source);sprite.setFrame(item.walk.frame);
        }));
        return {pixels:fixture.pixels(witness.witnesses.map(item=>item.walk)),paletteMetadata:await fixture.paletteMetadata()};
      })()`)
      report.walk = await read()
      for (let index = 0; index < witness.witnesses.length; index++) {
        const item = witness.witnesses[index]
        if (!item.walk) continue
        const source = report.walk.fixture.sources[index]
        check(
          source.animation === 'Walk' &&
            source.variant === (item.visual.variant ?? 0) &&
            source.type === item.visual.type &&
            source.weapon === item.visual.weapon,
          `${label} Walk witness ${index} changed requested source selectors`,
        )
        checkPresentation(
          item.walk,
          item.walk.visual ?? item.visual,
          report.walk.fixture.sprites[index],
          report.walkIngestion.pixels[index],
          report.walkIngestion.paletteMetadata[index],
          index,
          'Walk',
        )
      }
      check(
        report.walk.fixture.prototypesUnchanged &&
          report.walk.fixture.cache.ok &&
          report.walk.entities === report.initial.entities &&
          JSON.stringify(report.walk.player) === JSON.stringify(report.initial.player),
        `${label} Walk loading changed original prototypes, cache isolation or game state`,
      )
      report.walkCache = report.walk.fixture.cache
      report.restoreIngestion = await evaluate(`(async () => {
        const fixture=globalThis[${fixtureKey}],witness=await globalThis.AGate._engine.client.scene.assetLoader.loadJsonFile(${witnessKey});
        fixture.restoreSourceAnimations();
        await Promise.all(witness.witnesses.map(async(item,index)=>{
          if(item.walk) await fixture.sprites[index].load(fixture.sources[index],item.frame);
        }));
        return {pixels:fixture.pixels(witness.witnesses),paletteMetadata:await fixture.paletteMetadata()};
      })()`)
      report.restored = await read()
      check(
        report.restored.fixture.prototypesUnchanged &&
          report.restored.fixture.sourcesUnchanged &&
          report.restored.fixture.cache.ok,
        `${label} Walk replacement did not restore requested Stand selectors and source prototypes`,
      )
      for (let index = 0; index < witness.witnesses.length; index++) {
        const item = witness.witnesses[index]
        checkPresentation(
          item,
          item.visual,
          report.restored.fixture.sprites[index],
          report.restoreIngestion.pixels[index],
          report.restoreIngestion.paletteMetadata[index],
          index,
          'restored',
        )
      }
    }
    if (screenshotPath) {
      const filename = path.resolve(screenshotPath)
      fs.mkdirSync(path.dirname(filename), { recursive: true })
      fs.writeFileSync(filename, (await bounded(contents.capturePage())).toPNG())
      report.screenshot = filename
    }
    report.cleanup = await cleanup()
    check(
      report.cleanup.destroyed && report.cleanup.prototypesUnchanged && report.cleanup.sourcesUnchanged,
      `${label} fixtures were not disposed or original source metadata changed`,
    )
    report.final = await read()
    check(
      report.final.running &&
        !report.final.fixture &&
        report.final.entities === report.initial.entities &&
        JSON.stringify(report.final.player) === JSON.stringify(report.initial.player),
      `${label} cleanup changed the running original game`,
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

function runArtTrailerSmoke(contents: WebContents, options: ArtTrailerSmokeOptions = {}) {
  return runSourceArtSmoke(contents, 'trailer', options)
}

function runMonsterArtSmoke(contents: WebContents, options: ArtTrailerSmokeOptions = {}) {
  return runSourceArtSmoke(contents, 'monster', options)
}

module.exports = { runArtTrailerSmoke, runMonsterArtSmoke }
