// SPDX-License-Identifier: GPL-3.0-or-later
import type AGateType from '../dist-types/AGate'
import type PixiType from '../dist-types/client/libs/PIXI'
import type { AuthoritySession } from '../dist-types/client/ClientTypes'

/** Real engine/socket/resource-loader/stage acceptance using an owned module.
 * The temporary visibility pair changes presentation only. It is not a Wine
 * or native buffered-light pixel comparison. */
export async function runObjectLightEnginePixels(
  options: {
    dataPath: string
    session: AuthoritySession
    outputPath: string
    mapIds: readonly string[]
    outboundId: string
  },
  api: { AGate: typeof AGateType; PIXI: typeof PixiType },
) {
  const { AGate, PIXI } = api
  const check: (value: unknown, message: string) => asserts value = (value, message) => {
    if (!value) throw new Error(message)
  }
  const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
  const core = new AGate({
    dataPath: options.dataPath,
    scriptsPath: options.dataPath + '/scripts',
    appProtocol: 'asset://',
    client: { serverURL: options.session.url },
    server: { listenPort: 0 },
  })
  globalThis.AGate = core
  const engine = core.createEngine(),
    canvas = document.querySelector('canvas')
  check(canvas, 'Engine light fixture canvas is missing')
  const client = await engine.createClient(canvas, {
    standaloneMode: true,
    authoredGui: false,
    mapId: options.mapIds[0],
    authoritySession: options.session,
  })
  const player = client.player,
    world = client.world,
    manager = world.entityManager,
    socket = client.authority.socket
  const stages: Record<string, unknown>[] = []
  const current = () => {
    check(
      client.ready && !client.stopped && !client.runtimeError && !client.scene.error,
      'Client stopped or reported a runtime error',
    )
    check(
      client.authority.socket === socket &&
        socket.connected &&
        client.player === player &&
        client.world === world &&
        world.entityManager === manager,
      'Actual world/player/Manager/socket allocation changed',
    )
    const adapter = Reflect.get(client, 'objectLightAdapter') as
      | import('../dist-types/client/ClientObjectLights').default
      | undefined
    check(adapter, 'ClientEngine did not install its production light adapter')
    const state = adapter.snapshot()
    check(!state.disposed && state.error === null, 'Current object-light adapter failed')
    return { adapter, state }
  }
  const settle = async (mapId = client.map.id!) => {
    const end = performance.now() + 10000
    while (performance.now() < end) {
      check(
        !client.runtimeError && !client.scene.error && !client.stopped,
        'Client failed while awaiting visual readiness',
      )
      await Promise.all([
        client.mapVisualReady,
        client.authorityVisualReady,
        client.groundVisualReady,
        client.npcVisualReady,
        client.scriptVisualReady,
        client.nativeItemVisualReady,
        client.nativeContainerVisualReady,
        Reflect.get(client, 'objectLightVisualReady') as Promise<unknown>,
      ])
      await nextFrame()
      await nextFrame()
      const latest = current()
      if (
        client.map.id === mapId &&
        !client.mapLoading &&
        Reflect.get(client, 'mapActivationPending') !== true &&
        latest.state.pendingRevision === null &&
        latest.state.revision === client.authorityState.revision
      )
        return latest
    }
    throw new Error('Production light resource readiness did not settle')
  }
  const renderer = client.scene.pixi.renderer as import('pixi.js').WebGLRenderer,
    gl = renderer.gl
  check(gl, 'Actual ClientEngine did not create WebGL')
  const draw = () => {
    client.scene.renderer.draw(performance.now(), 0)
    return renderer.extract.pixels({
      target: client.scene.pixi.stage,
      frame: new PIXI.Rectangle(0, 0, renderer.screen.width, renderer.screen.height),
      resolution: 1,
    })
  }
  const pixels = (label: string) => {
    const { state } = current(),
      layer = client.scene.lightLayer
    check(
      layer && !layer.destroyed && layer.worldLights.children.length === state.emitters.length,
      'Light nodes differ from accepted socket projection',
    )
    const nodes = [...layer.worldLights.children],
      visibility = nodes.map(node => node.visible),
      revision = client.authorityState.revision
    const transform = () => [
      client.scene.renderer.viewport.x,
      client.scene.renderer.viewport.y,
      client.scene.renderer.viewport.scale.x,
      client.scene.renderer.viewport.scale.y,
    ]
    const camera = transform(),
      lit = draw()
    let baseline: ReturnType<typeof draw> | undefined
    try {
      for (const node of nodes) node.visible = false
      baseline = draw()
    } finally {
      nodes.forEach((node, index) => {
        node.visible = visibility[index]!
      })
      draw()
    }
    check(
      baseline && baseline.width === lit.width && baseline.height === lit.height,
      'Stage readback dimensions changed',
    )
    check(
      revision === client.authorityState.revision && JSON.stringify(transform()) === JSON.stringify(camera),
      'Presentation pair changed authority or camera state',
    )
    let changed = 0,
      maxDelta = 0,
      opaque = 0
    for (let at = 0; at < lit.pixels.length; at += 4) {
      if (lit.pixels[at + 3]) opaque++
      const delta = Math.max(
        ...[0, 1, 2].map(channel => Math.abs(lit.pixels[at + channel]! - baseline!.pixels[at + channel]!)),
      )
      if (delta) changed++
      maxDelta = Math.max(maxDelta, delta)
    }
    check(opaque > 0 && changed > 0 && maxDelta > 0, `${label}: real stage has no visible light contribution`)
    check(gl.getError() === gl.NO_ERROR, `${label}: WebGL error after real stage extraction`)
    const output = document.createElement('canvas')
    output.width = lit.width
    output.height = lit.height
    const context = output.getContext('2d')
    check(context, 'Readback PNG canvas is unavailable')
    context.putImageData(new ImageData(Uint8ClampedArray.from(lit.pixels), lit.width, lit.height), 0, 0)
    require('node:fs').writeFileSync(
      require('node:path').join(options.outputPath, label + '.png'),
      Buffer.from(output.toDataURL('image/png').split(',')[1]!, 'base64'),
      { flag: 'wx' },
    )
    const row = {
      label,
      mapId: client.map.id,
      location: [player.base.location.x, player.base.location.y],
      emitters: state.emitters.length,
      resources: state.resources,
      dark: state.emitters.filter(row => row.dark).length,
      disabled: state.emitters.filter(row => !row.enabled).length,
      width: lit.width,
      height: lit.height,
      opaque,
      changed,
      maxDelta,
    }
    stages.push(row)
    return row
  }
  let finalAdapter: import('../dist-types/client/ClientObjectLights').default | undefined
  let finalMasks: import('pixi.js').ContainerChild[] = []
  try {
    const initial = await settle(options.mapIds[0])
    check(initial.state.emitters.length === 7, 'Expected five PC, one NPC and one raw SEC mask')
    check(
      initial.state.emitters.filter(row => !row.enabled).length === 1 && initial.state.emitters.some(row => row.dark),
      'Source Off/Dark slots were not preserved',
    )
    pixels('initial')
    await client.moveAuthoritativePlayer([4, 5])
    const moved = await settle(options.mapIds[0])
    check(
      player.base.location.x === 4 && player.base.location.y === 5,
      'Ordinary authoritative movement did not complete',
    )
    pixels('moved')
    const prior = new Map(moved.state.emitters.map(row => [row.id, row.resource])),
      idleEnd = performance.now() + 1500
    let framesChanged = false
    while (performance.now() < idleEnd && !framesChanged) {
      await nextFrame()
      const state = current().state
      framesChanged = state.emitters.some(row => prior.has(row.id) && prior.get(row.id) !== row.resource)
    }
    check(
      framesChanged && player.base.location.x === 4 && player.base.location.y === 5,
      'Idle authoritative light animation did not reach the real renderer',
    )
    await client.setPaused(true)
    const saved = await settle(options.mapIds[0])
    const savedEmitters = JSON.stringify(client.authorityState.objectLights!.emitters)
    await client.saveCheckpoint()
    await settle(options.mapIds[0])
    pixels('saved')
    await client.setPaused(false)
    const oldAdapter = saved.adapter,
      oldMasks = [...client.scene.lightLayer!.worldLights.children]
    // Walk around the owned scripted door. Both a source-only imported module
    // and the richer script fixture use this declared ordinary exit route.
    await client.moveAuthoritativePlayer([4, 4])
    await settle(options.mapIds[0])
    await client.moveAuthoritativePlayer([10, 4])
    await settle(options.mapIds[0])
    await client.travelToExit(options.outboundId)
    const annex = await settle(options.mapIds[1])
    check(client.map.id === options.mapIds[1], 'Advertised exit did not complete its declared map travel')
    check(
      oldAdapter.snapshot().disposed && oldMasks.every(node => node.destroyed) && annex.adapter !== oldAdapter,
      'Departed map adapter/masks were retained',
    )
    check(annex.state.emitters.length === 6, 'Annex should contain five PC masks and its raw SEC mask')
    pixels('annex')
    await client.setPaused(true)
    await settle(options.mapIds[1])
    const annexAdapter = current().adapter,
      annexMasks = [...client.scene.lightLayer!.worldLights.children]
    await client.loadCheckpoint()
    const restored = await settle(options.mapIds[0])
    check(
      client.map.id === options.mapIds[0] && player.base.location.x === 4 && player.base.location.y === 5,
      'Checkpoint did not restore the real actor/map',
    )
    check(
      JSON.stringify(client.authorityState.objectLights!.emitters) === savedEmitters,
      'Paused checkpoint did not restore exact saved node frames/offsets/colors/order',
    )
    check(
      annexAdapter.snapshot().disposed && annexMasks.every(node => node.destroyed) && restored.adapter !== annexAdapter,
      'Checkpoint retained the departed adapter/masks',
    )
    pixels('restored')
    finalAdapter = restored.adapter
    finalMasks = [...client.scene.lightLayer!.worldLights.children]
    const extension = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      gpu: extension ? gl.getParameter(extension.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
      actualClientEngine: true,
      actualSocketAuthority: true,
      hashVerifiedResourceLoader: true,
      fivePcSlots: true,
      npcAndStaticMasks: true,
      ordinaryMovement: true,
      idleAuthorityFrames: framesChanged,
      checkpoint: true,
      advertisedExitTravel: true,
      oldAdaptersRetired: true,
      sameWorldPlayerManagerSocket: true,
      realStageReadback: true,
      stages,
      scope:
        'Owned actual engine integration; modern direct-point-derived full-resolution model, no native buffered40x20 or Wine pixel parity',
    }
  } finally {
    client.stop()
    check(
      !socket.connected &&
        (!finalAdapter || finalAdapter.snapshot().disposed) &&
        finalMasks.every(node => node.destroyed),
      'Client stop retained socket or dynamic mask resources',
    )
    await Promise.all([client.generatedNpcTeardown, client.nativeItemTeardown, client.nativeContainerTeardown])
    await core.workerPool.pool.terminate(true)
    client.scene.lightLayer?.destroy()
    client.scene.pixi.destroy(false, { children: true })
  }
}
