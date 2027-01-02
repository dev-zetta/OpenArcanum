// SPDX-License-Identifier: GPL-3.0-or-later
// A rendered owned-content witness, using the same UI/server as gameplay.
const { PILE_BUILDER_ID, PILE_LOCATION } = require('../../examples/inventory-workshop/generate.cts')

async function runNativeContainerWorkshopSlice(
  contents,
  { evaluate, read, waitFor, button, use, checkpoint, matchObserver, check, testInput, onProgress },
) {
  const report: Record<string, any> = { inputs: [] }
  onProgress?.(report)
  report.initial = await read()
  check(
    report.initial.nativeContainers.templates.length === 1 && report.initial.nativeContainers.objects.length === 0,
    'Owned workshop did not start with its separate empty Container declaration',
  )
  report.beforeBirth = await checkpoint('save')
  const activate = async () => {
    const before = await read()
    if (testInput) {
      const point = await evaluate(`(() => {
        const c=globalThis.AGate._engine.client,e=[...c.world.entityManager.entities.values()].find(row=>row.sourcePath===${JSON.stringify(PILE_BUILDER_ID)}),sprite=e?.visual?.classes.current?.sprite?.iso;
        if(!sprite||!c.getInteractionTarget(${JSON.stringify(PILE_BUILDER_ID)}))return null;
        c.scene.setCameraLocation(e.base.location);c.scene.pixi.renderer.render(c.scene.pixi.stage);
        const b=sprite.getBounds(),canvas=document.querySelector('#render2d').getBoundingClientRect(),screen=c.scene.pixi.screen,boundary=new c.scene.pixi.renderer.events.rootBoundary.constructor(c.scene.pixi.stage);
        for(let y=Math.ceil(b.y);y<b.y+b.height;y+=2)for(let x=Math.ceil(b.x);x<b.x+b.width;x+=2){let hit=boundary.hitTest(x,y),matches=false;for(;hit;hit=hit.parent)if(hit===sprite){matches=true;break}
          const p={x:Math.round(canvas.left+x*canvas.width/screen.width),y:Math.round(canvas.top+y*canvas.height/screen.height)};
          if(matches&&document.elementFromPoint(p.x,p.y)?.id==='render2d')return p}return null;
      })()`)
      check(point, 'Pile builder artwork has no unobscured native hit point')
      report.inputs.push({ action: 'create-container', kind: 'native-sprite', ...point })
      contents.sendInputEvent({ type: 'mouseMove', ...point })
      contents.sendInputEvent({ type: 'mouseDown', button: 'left', clickCount: 1, ...point })
      contents.sendInputEvent({ type: 'mouseUp', button: 'left', clickCount: 1, ...point })
    } else {
      await use(PILE_BUILDER_ID)
      report.inputs.push({ action: 'create-container', kind: 'client-intention' })
    }
    return waitFor(
      state =>
        state.game.authority.actor.lastCommand?.status === 'completed' &&
        state.game.authority.actor.lastCommand.id > (before.game.authority.actor.lastCommand?.id || 0) &&
        state.game.scriptMessage?.targetId === PILE_BUILDER_ID,
      'Pile builder did not complete its server script and private message',
    )
  }
  const visible = state =>
    state.nativeContainers.objects.length === 1 &&
    state.nativeContainers.objects[0].state === 'visible' &&
    state.nativeContainerReplicas.length === 1 &&
    state.nativeContainerReplicas[0].visible &&
    state.nativeContainerReplicas[0].attached &&
    state.nativeContainerReplicas[0].tileRegistered &&
    state.nativeContainerReplicas[0].sectorRegistered &&
    state.nativeContainerReplicas[0].instances === 1
  await activate()
  report.created = await waitFor(visible, 'Script-created Container did not render and register exactly once')
  report.created.observer = await matchObserver(report.created)
  const id = report.created.nativeContainers.objects[0].id
  check(
    JSON.stringify(report.created.nativeContainers.objects[0].location) === JSON.stringify(PILE_LOCATION) &&
      report.created.nativeContainerReplicas[0].components.join(',') === 'Base,Visual' &&
      report.created.nativeContainerReplicas[0].ownedPresentation,
    'Container replica inherited private gameplay components or lost its source destination',
  )
  await evaluate(
    `(() => {const c=globalThis.AGate._engine.client;globalThis.__workshopContainer=[...c.world.entityManager.entities.values()].find(e=>e.sourcePath===${JSON.stringify(id)})})()`,
  )
  report.pixels = await evaluate(`(() => {
    const c=globalThis.AGate._engine.client,e=globalThis.__workshopContainer,s=e.visual.classes.current.sprite.iso;
    c.scene.setCameraLocation(e.base.location);c.scene.pixi.renderer.render(c.scene.pixi.stage);
    const renderer=c.scene.pixi.renderer,stage=c.scene.pixi.stage;
    const summarize=result=>{const pixels=result.pixels;let opaque=0,maxAlpha=0;
      for(let index=3;index<pixels.length;index+=4){if(pixels[index])opaque++;maxAlpha=Math.max(maxAlpha,pixels[index])}
      return {width:result.width,height:result.height,bytes:pixels.length,opaque,maxAlpha}};
    const bounds=s.getBounds(),local=s.getLocalBounds(),t=s.texture;
    // Extract the stage, never the live sprite: Pixi promotes a sprite target
    // to a render group, invalidating its cached batch transform in this version.
    const frame=bounds.rectangle,source=renderer.extract.pixels({target:t}),visible=renderer.extract.pixels({target:stage,frame,resolution:1});
    const wasVisible=s.visible;let absent;
    try{s.visible=false;absent=renderer.extract.pixels({target:stage,frame,resolution:1})}
    finally{s.visible=wasVisible;renderer.render({container:stage})}
    let matchedOwnedPixels=0;const colors=new Set();
    for(let index=0;index<source.pixels.length;index+=4){
      const expected=source.pixels,actual=visible.pixels,hidden=absent.pixels;
      if(expected[index+3]!==255||![0,1,2,3].every(channel=>expected[index+channel]===actual[index+channel]))continue;
      if(![0,1,2,3].some(channel=>actual[index+channel]!==hidden[index+channel]))continue;
      matchedOwnedPixels++;colors.add([expected[index],expected[index+1],expected[index+2]].join(','));
    }
    return {...summarize(source),art:e.visual.classes.current.resourcePath,texture:summarize(source),
      stage:{...summarize(visible),matchedOwnedPixels,distinctOwnedColors:colors.size},
      sprite:{visible:s.visible,renderable:s.renderable,alpha:s.alpha,worldAlpha:s.worldAlpha,eventMode:s.eventMode,renderPipeId:s.renderPipeId,
        bounds:[bounds.x,bounds.y,bounds.width,bounds.height],localBounds:[local.x,local.y,local.width,local.height],
        frame:[t.frame.x,t.frame.y,t.frame.width,t.frame.height],orig:[t.orig.width,t.orig.height],source:[t.source.width,t.source.height]}};
  })()`)
  check(
    report.pixels.width > 0 &&
      report.pixels.height > 0 &&
      report.pixels.opaque > 100 &&
      report.pixels.stage.matchedOwnedPixels > 100 &&
      report.pixels.stage.distinctOwnedColors >= 3,
    'Created Container has no rendered source artwork pixels',
  )
  await checkpoint('load')
  report.rewound = await waitFor(
    state =>
      state.nativeContainers.objects.length === 1 &&
      state.nativeContainers.objects[0].id === id &&
      state.nativeContainers.objects[0].state === 'inactive' &&
      state.nativeContainerReplicas[0]?.same &&
      !state.nativeContainerReplicas[0].visible &&
      !state.nativeContainerReplicas[0].attached &&
      !state.nativeContainerReplicas[0].tileRegistered &&
      !state.nativeContainerReplicas[0].sectorRegistered,
    'Checkpoint rewind left a visible or spatial future Container',
  )
  report.rewound.observer = await matchObserver(report.rewound)
  await activate()
  report.replayed = await waitFor(
    state => visible(state) && state.nativeContainers.objects[0].id === id && state.nativeContainerReplicas[0].same,
    'Matching creation replay did not reuse the retained Container instance',
  )
  await checkpoint('save')
  await checkpoint('load')
  report.restored = await waitFor(
    state => visible(state) && state.nativeContainers.objects[0].id === id && state.nativeContainerReplicas[0].same,
    'Active Container checkpoint lost, duplicated or hid its replica',
  )
  report.restored.observer = await matchObserver(report.restored)
  await activate()
  report.idempotent = await read()
  check(
    visible(report.idempotent) && report.idempotent.nativeContainers.objects[0].id === id,
    'Using the already-completed station duplicated its Container',
  )
  report.scope =
    'Owned byte-authored Container only: native station input, visible Base/Visual replica, observer privacy, save, rewind, same-instance replay and active restore. Retail gift/drop/decay parity remains pending.'
  report.ok = true
  return report
}
module.exports = { runNativeContainerWorkshopSlice }
export type NativeContainerWorkshopSlice = typeof runNativeContainerWorkshopSlice
