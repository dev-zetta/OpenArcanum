import type { WebContents } from 'electron'
;('use strict')

const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
type RendererValue = Awaited<ReturnType<WebContents['executeJavaScript']>>
interface CritterArtSmokeOptions {
  timeout?: number
  testInput?: boolean
  moduleId?: string
  screenshotPath?: string
}
const ELF_PATH = 'Critter/Elf/Male/Underwear/None/Unarmed/Stand'
const HUMAN_PATH = 'Critter/Human/Male/Underwear/None/Unarmed/Stand'

/** The original Elf prototype is not present in Bates. These independent
 * presentation sprites witness imported metadata without adding game actors. */
async function runCritterArtSmoke(
  contents: WebContents,
  { timeout = 59000, testInput = false, moduleId, screenshotPath }: CritterArtSmokeOptions = {},
) {
  const started = Date.now(),
    report: Record<string, RendererValue> = { ok: false, scenario: 'original-critter-artwork', nativeInput: testInput }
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
            () => reject(new Error('Critter artwork witness exceeded its time limit')),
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
    const client=globalThis.AGate?._engine?.client,fixture=globalThis.__openArcanumCritterArtSmoke,visual=client?.player?.visual?.classes?.current;
    const state=sprite=>{
      const texture=sprite.iso.texture,frame=sprite.spritesheet?.frames?.[sprite.frameKey];
      return {path:sprite.path,palette:sprite.variant,frame:sprite.frame,stage:sprite.stage,frameKey:sprite.frameKey,frameRate:sprite.frameRate,
        triggerFrame:sprite.triggerFrame,totalFrames:sprite.totalFrames,rendered:!!sprite.iso.parent,visible:!!sprite.iso.visible,
        frameInfo:frame?{center:frame.center,frame:{w:frame.frame.w,h:frame.frame.h}}:null,
        anchor:{x:texture.defaultAnchor.x,y:texture.defaultAnchor.y}};
    };
    return {status:document.querySelector('[data-runtime-state]')?.getAttribute('data-runtime-state'),
      error:document.querySelector('[role="alert"]')?.textContent || client?.runtimeError || client?.scene?.error || null,
      running:!!client?.ready && !client.scene.stopped,mapId:client?.map?.id,frameCount:client?.scene?.frameCount || 0,
      entities:client?.world?.entityManager?.entities.size,
      player:client?.player?{id:client.player.id,location:[client.player.base.location.x,client.player.base.location.y],
        path:visual.sprite.path,palette:visual.palette??null,variant:visual.variant??null}:null,
      fixture:fixture?{sprites:fixture.sprites.map(state),prototype:fixture.prototypeState(),inherited:fixture.inheritedState(),disposed:fixture.disposed}:null};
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
    const fixture=globalThis.__openArcanumCritterArtSmoke;if(!fixture) return {disposed:true};
    fixture.disposed=true;
    for(const sprite of fixture.sprites){sprite.iso.destroy();sprite.update(10000);sprite.onTriggerFrame=undefined;}
    const result={disposed:true,destroyed:fixture.sprites.every(sprite=>sprite.iso.destroyed && !sprite.iso.parent)};
    delete globalThis.__openArcanumCritterArtSmoke;return result;
  })()`)
  try {
    check(!moduleId, 'Original critter artwork smoke requires private Bates content')
    if (testInput) await button('start-game')
    else await evaluate(`document.querySelector('[data-action="start-game"]').click()`)
    report.initial = await waitFor(
      state => state.status === 'running' && state.running,
      'Bates did not start for the critter artwork witness',
    )
    check(report.initial.mapId === 'Bates Mansion Lev 2', 'Critter artwork witness loaded another map')
    report.witness = await evaluate(
      `globalThis.AGate._engine.client.scene.assetLoader.loadJsonFile('Gfx/CritterArtworkWitness.json')`,
    )
    check(
      report.witness?.format === 'openarcanum-critter-artwork-witness' &&
        report.witness.version === 1 &&
        report.witness.prototype === 17132 &&
        report.witness.rawArtId === 0x2c002000 &&
        report.witness.sourceEntry === 'art/critter/efm/efmuwxaa.ART' &&
        report.witness.stage === 'South' &&
        report.witness.frame === 0 &&
        report.witness.oldVisual?.race === 'Human' &&
        report.witness.correctedVisual?.race === 'Elf',
      'Source-derived critter artwork witness is missing or incompatible',
    )
    report.ingestion = await evaluate(`(async () => {
      const client=globalThis.AGate._engine.client,scene=client.scene,witness=await scene.assetLoader.loadJsonFile('Gfx/CritterArtworkWitness.json');
      const prototype=client.world.entityManager.prototypes.get(String(witness.prototype));
      if(!prototype) throw new Error('The ordinary entity manager did not ingest prototype17132');
      const current=prototype.visual.classes.current,keys=Object.keys(witness.correctedVisual);
      const prototypeState=()=>Object.fromEntries(keys.map(key=>[key,current[key]]));
      if(JSON.stringify(prototypeState())!==JSON.stringify(witness.correctedVisual)) throw new Error('The entity manager loaded unrepaired or different prototype metadata');
      const inherited=prototype.constructor.wrapComponentToProxy('current',{}, {},current);
      const inheritedState=()=>({race:inherited.race,type:inherited.type,ownsRace:Object.hasOwn(inherited,'race'),ownsType:Object.hasOwn(inherited,'type')});
      const modded={...witness.correctedVisual,race:'Human',rawArtId:witness.rawArtId};
      const Sprite=client.player.visual.classes.current.sprite.constructor,sprites=[new Sprite(scene),new Sprite(scene),new Sprite(scene)];
      const fixture={sprites,prototypeState,inheritedState,disposed:false};globalThis.__openArcanumCritterArtSmoke=fixture;
      await Promise.all([sprites[0].load(witness.oldVisual),sprites[1].load(inherited),sprites[2].load(modded)]);
      const position=client.player.base.location;
      sprites.forEach((sprite,index)=>{scene.addSprite(sprite,client.map.objectGroup,(position.x+index*2)*40,(position.y+2)*40);sprite.iso.eventMode='none';});
      scene.setCameraLocation(position);
      const sample=(sprite,point)=>{
        const texture=sprite.iso.texture,canvas=document.createElement('canvas');canvas.width=canvas.height=1;
        const context=canvas.getContext('2d',{willReadFrequently:true});
        context.drawImage(texture.source.resource,texture.frame.x+point.x,texture.frame.y+point.y,1,1,0,0,1,1);
        return Array.from(context.getImageData(0,0,1,1).data);
      };
      return {prototype:prototypeState(),inherited:inheritedState(),pixels:{color:sample(sprites[1],witness.pixel),transparent:sample(sprites[1],witness.transparent)},
        modded:{race:modded.race,rawArtId:modded.rawArtId,resource:modded.resource},
        modUsesOriginalHumanTexture:sprites[0].iso.texture===sprites[2].iso.texture};
    })()`)
    report.loaded = await read()
    const [old, corrected, modded] = report.loaded.fixture.sprites
    check(
      report.ingestion.inherited.race === 'Elf' &&
        report.ingestion.inherited.type === 'Critter' &&
        !report.ingestion.inherited.ownsRace &&
        !report.ingestion.inherited.ownsType,
      'The repaired prototype was not tested through inherited visual properties',
    )
    check(
      old.path === HUMAN_PATH && old.frameInfo.frame.w === 30 && old.frameInfo.frame.h === 77,
      'The old metadata did not reproduce the original wrong Human rendering',
    )
    check(
      corrected.path === ELF_PATH &&
        corrected.palette === 0 &&
        corrected.stage === 'South' &&
        corrected.frame === 0 &&
        corrected.frameRate === 6 &&
        corrected.triggerFrame === 0 &&
        corrected.totalFrames === 1 &&
        corrected.frameInfo.frame.w === 28 &&
        corrected.frameInfo.frame.h === 79 &&
        JSON.stringify(corrected.frameInfo) === JSON.stringify(report.witness.frameInfo),
      'The imported raw art ID did not render the original Elf body and hotspot',
    )
    check(
      JSON.stringify(report.ingestion.pixels.color) === JSON.stringify(report.witness.rgba) &&
        report.ingestion.pixels.transparent[3] === 0,
      'Repaired Elf artwork pixels differ from the original ART palette or transparency',
    )
    check(
      modded.path === HUMAN_PATH &&
        modded.palette === 0 &&
        report.ingestion.modUsesOriginalHumanTexture &&
        report.ingestion.modded.rawArtId === 0x2c002000 &&
        report.ingestion.modded.resource === report.witness.correctedVisual.resource,
      'The renderer overrode an intentional modder race edit using retained original metadata',
    )
    check(
      report.loaded.fixture.sprites.every((sprite: RendererValue) => sprite.visible && sprite.rendered) &&
        report.loaded.entities === report.initial.entities &&
        JSON.stringify(report.loaded.player) === JSON.stringify(report.initial.player),
      'The artwork fixture was invisible or changed game entities or player state',
    )
    await delay(150)
    report.rendered = await read()
    check(
      report.rendered.frameCount > report.loaded.frameCount,
      'The live scene did not render the three critter artwork fixtures',
    )
    if (screenshotPath) {
      const filename = path.resolve(screenshotPath)
      fs.mkdirSync(path.dirname(filename), { recursive: true })
      fs.writeFileSync(filename, (await bounded(contents.capturePage())).toPNG())
      report.screenshot = filename
    }
    report.cleanup = await cleanup()
    check(report.cleanup.destroyed, 'Critter artwork fixtures were not disposed')
    report.final = await read()
    check(
      report.final.running &&
        !report.final.fixture &&
        report.final.entities === report.initial.entities &&
        JSON.stringify(report.final.player) === JSON.stringify(report.initial.player),
      'Critter artwork cleanup changed the running original game',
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

module.exports = { runCritterArtSmoke }
