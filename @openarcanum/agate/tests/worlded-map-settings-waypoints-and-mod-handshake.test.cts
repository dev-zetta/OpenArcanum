// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

let api: Record<string, any>

before(async () => {
  const root = path.resolve(__dirname, '../../..')
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export { EditorController } from './client/editor/EditorController'",
        "export { evaluateMultiplayerModHandshake, normalizeMultiplayerModSummaries, parseMultiplayerModSummariesStrict } from './shared/modules/MultiplayerModHandshake'",
        "export { createDedicatedHostPolicy } from './server/authority/DedicatedHostPolicy'",
        "export { EditorAuthorityService } from './server/authority/EditorAuthorityService'",
        "export { default as IsoSprite } from './client/isometric/Sprite'",
        "export { default as Isometric } from './client/isometric/Isometric'",
        "export { default as PIXI } from './client/libs/PIXI'",
        "export { default as Scene } from './client/Scene'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'worlded-map-settings-waypoints-and-mod-handshake-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(`${__filename}.bundle.cjs`, module)
  compiled.filename = `${__filename}.bundle.cjs`
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

test('WorldEd Map Settings & Lighting Wizard updates live scene atmosphere, supports Undo/Redo, and persists Map.json', async () => {
  const writtenFiles = new Map<string, unknown>()
  const atmosphereCalls: any[] = []
  const authorityRequests: any[] = []

  const controller = new api.EditorController({
    getClient: () => ({
      map: { id: 'ShroudedHillsMod', name: 'ShroudedHillsMod' },
      scene: {
        applyEditorMapAtmosphere(settings: unknown) {
          atmosphereCalls.push(settings)
        },
      },
    }),
    getDesktopEditor: () => ({
      async readJson(relPath: string) {
        if (relPath === 'ShroudedHillsMod/Map.json') {
          return writtenFiles.get(relPath) ?? { name: 'ShroudedHillsMod', width: 4, height: 4 }
        }
        return null
      },
      async writeJson(relPath: string, data: unknown) {
        writtenFiles.set(relPath, structuredClone(data))
        return { written: true, path: relPath, bytes: 128 }
      },
      async deleteFile() {
        return { deleted: false, path: '' }
      },
      async listMaps() {
        return ['ShroudedHillsMod']
      },
      async createMap() {
        return { mapId: 'New', width: 2, height: 2, sectorsWritten: 4 }
      },
      async listCatalog() {
        return []
      },
      async exportOamod() {
        return { outPath: 'out.oamod', entryCount: 1, totalBytes: 64 }
      },
      async studioAuthority(req: unknown) {
        authorityRequests.push(req)
        return { ok: true }
      },
    }),
    setSpriteHudHidden() {},
    isSpriteHudHidden: () => false,
  })

  controller.updateMapSettings({
    displayName: 'Stormy Shrouded Hills',
    areaId: 3,
    startLocation: [42, 58],
    outdoorAmbientRgb: [59, 77, 107],
    indoorAmbientRgb: [110, 93, 79],
    dayPhase: 'night',
    weather: 'storm',
    torchLightPreview: true,
    dayNightCycle: false,
  })

  assert.equal(atmosphereCalls.length, 1)
  assert.equal(atmosphereCalls[0].weather, 'storm')
  assert.equal(atmosphereCalls[0].dayPhase, 'night')
  assert.equal(authorityRequests.at(-1)?.type, 'editor:update-map-settings')
  assert.equal(controller.getSnapshot().dirtyCount, 1)

  // Async workspace load after a local edit must not clobber the newer local edit
  await controller.loadMapSettingsFromWorkspace()
  assert.equal(controller.getSnapshot().mapSettings.displayName, 'Stormy Shrouded Hills')

  // Undo restores default day/clear settings and re-syncs live atmosphere
  controller.undo()
  assert.equal(controller.getSnapshot().mapSettings.weather, 'clear')
  assert.equal(atmosphereCalls.at(-1)?.weather, 'clear')

  // Redo re-applies storm settings and saveDirty writes merged Map.json without losing width/height
  controller.redo()
  assert.equal(controller.getSnapshot().mapSettings.displayName, 'Stormy Shrouded Hills')
  const saved = await controller.saveDirty()
  assert.equal(saved.savedFiles, 1)
  const mapDoc = writtenFiles.get('ShroudedHillsMod/Map.json') as any
  assert.equal(mapDoc.width, 4)
  assert.deepEqual(mapDoc.startLocation, [42, 58])
  assert.deepEqual(mapDoc.ambient, [59, 77, 107])
  assert.equal(mapDoc.worldedStudio.weather, 'storm')
  controller.dispose()
})

test('WorldEd draggable NPC waypoint vertex handles coalesce continuous drags into one Undo step and update label', () => {
  const navRequests: any[] = []
  const controller = new api.EditorController({
    getClient: () => ({
      map: { id: 'TarantPatrol', name: 'TarantPatrol' },
      scene: {},
    }),
    getDesktopEditor: () => ({
      async readJson() {
        return null
      },
      async writeJson() {
        return { written: true, path: '', bytes: 0 }
      },
      async deleteFile() {
        return { deleted: false, path: '' }
      },
      async listMaps() {
        return []
      },
      async createMap() {
        return { mapId: 'x', width: 1, height: 1, sectorsWritten: 1 }
      },
      async listCatalog() {
        return []
      },
      async exportOamod() {
        return { outPath: '', entryCount: 0, totalBytes: 0 }
      },
      async studioAuthority(req: any) {
        if (req.type === 'editor:update-navigation') navRequests.push(req)
        return { ok: true }
      },
    }),
    setSpriteHudHidden() {},
    isSpriteHudHidden: () => false,
  })

  controller.placeEntityAt(10, 10, {
    id: 'proto-npc-guard',
    name: 'Tarant Guard',
    kind: 'prototype',
    subType: 'Npc',
    prototypeId: 17102,
    resourcePath: 'Original/critter/hm_m_le_gd',
  })
  controller.toggleWaypointAt(14, 10)
  controller.toggleWaypointAt(20, 16)
  assert.equal(controller.findWaypointVertexAtTile(14, 10), 0)
  assert.equal(controller.findWaypointVertexAtTile(20, 16), 1)

  // Drag waypoint #0 across 3 intermediate tiles with one stroke mergeKey
  controller.moveWaypointVertex(0, 15, 11, 'wp-drag-1')
  controller.moveWaypointVertex(0, 16, 12, 'wp-drag-1')
  controller.moveWaypointVertex(0, 18, 14, 'wp-drag-1')
  assert.match(controller.getSnapshot().undoLabel ?? '', /\[18, 14\]/)

  const afterDrag = (controller.getSnapshot().selection?.data?.Npc as any)?.waypoints
  assert.deepEqual(afterDrag, [
    [18, 14],
    [20, 16],
  ])
  assert.deepEqual(navRequests.at(-1)?.waypoints?.points, [
    [18, 14],
    [20, 16],
  ])

  // Single Undo snaps waypoint #0 all the way back to [14, 10]
  controller.undo()
  const afterUndo = (controller.getSnapshot().selection?.data?.Npc as any)?.waypoints
  assert.deepEqual(afterUndo, [
    [14, 10],
    [20, 16],
  ])
  controller.dispose()
})

test('MultiplayerModHandshake fails closed on null hash, spoofed isMapOnly, missing contentHash, and malformed lists', () => {
  const baseHash = 'a'.repeat(64)
  const mapOnlyServerHash = 'b'.repeat(64)
  const fullModServerHash = 'c'.repeat(64)
  const armoryDigest = '1'.repeat(64)

  // 1. Server with only isMapOnly mods admits unmodded vanilla client when clientManifestHash === baseManifestHash
  const mapOnlyResult = api.evaluateMultiplayerModHandshake({
    serverManifestHash: mapOnlyServerHash,
    baseManifestHash: baseHash,
    serverMods: [{ id: 'tarant-arena-map', name: 'Tarant Arena', semver: '0.3.0', isMapOnly: true }],
    clientManifestHash: baseHash,
    clientMods: [],
  })
  assert.equal(mapOnlyResult.compatible, true)
  assert.equal(mapOnlyResult.isMapOnlyServer, true)

  // 2. Map-only server REJECTS client omitting clientManifestHash when baseManifestHash is configured
  const nullHashOnMapOnly = api.evaluateMultiplayerModHandshake({
    serverManifestHash: mapOnlyServerHash,
    baseManifestHash: baseHash,
    serverMods: [{ id: 'tarant-arena-map', name: 'Tarant Arena', semver: '0.3.0', isMapOnly: true }],
    clientManifestHash: null,
    clientMods: [],
  })
  assert.equal(nullHashOnMapOnly.compatible, false)

  // 3. Client spoofing `isMapOnly: true` on an unapproved rogue mod is rejected via unexpectedClientMods
  const spoofedMapOnly = api.evaluateMultiplayerModHandshake({
    serverManifestHash: mapOnlyServerHash,
    baseManifestHash: baseHash,
    serverMods: [{ id: 'tarant-arena-map', name: 'Tarant Arena', semver: '0.3.0', isMapOnly: true }],
    clientManifestHash: baseHash,
    clientMods: [{ id: 'rogue-cheat-mod', name: 'Cheat', semver: '1.0.0', isMapOnly: true }],
  })
  assert.equal(spoofedMapOnly.compatible, false)
  assert.deepEqual(spoofedMapOnly.unexpectedClientMods, ['rogue-cheat-mod@1.0.0'])

  // 4. Server requiring contentHash REJECTS client omitting contentHash or sending wrong contentHash
  const omittedDigest = api.evaluateMultiplayerModHandshake({
    serverManifestHash: fullModServerHash,
    baseManifestHash: baseHash,
    serverMods: [
      {
        id: 'steamworks-armory',
        name: 'Steamworks Armory',
        semver: '0.2.0',
        isMapOnly: false,
        contentHash: armoryDigest,
      },
      { id: 'bonus-arena', name: 'Bonus Arena', semver: '0.1.0', isMapOnly: true },
    ],
    clientManifestHash: 'd'.repeat(64),
    clientMods: [{ id: 'steamworks-armory', name: 'Steamworks Armory', semver: '0.2.0', isMapOnly: false }],
  })
  assert.equal(omittedDigest.compatible, false)
  assert.deepEqual(omittedDigest.contentHashMismatches, ['steamworks-armory@0.2.0'])

  // 5. Strict parser rejects >64 entries and malformed contentHash; DedicatedHostPolicy throws on invalid activeMods
  assert.equal(
    api.parseMultiplayerModSummariesStrict([{ id: 'bad-digest', semver: '1.0.0', contentHash: 'not-a-sha256' }]).ok,
    false,
  )
  const oversized = Array.from({ length: 65 }, (_, i) => ({
    id: `mod-${i}`,
    semver: '0.1.0',
    isMapOnly: true,
  }))
  assert.equal(api.parseMultiplayerModSummariesStrict(oversized).ok, false)
  assert.throws(() =>
    api.createDedicatedHostPolicy({
      maxPlayers: 4,
      manifestHash: fullModServerHash,
      activeMods: [{ id: 'bad-mod', semver: 'not-semver' } as any],
    }),
  )
})

test('EditorAuthorityService validates mapSettings, Scene marker preserves label after sprite insertion, and IsoSprite caches stationary occlusion dirty state', async () => {
  // 1. EditorAuthorityService validates and bounds editor:update-map-settings and rejects path traversal mapId
  const svc = new api.EditorAuthorityService({
    paused: true,
    hostPolicy: { bindHost: '127.0.0.1' },
    options: { tickMs: 50 },
  })
  const badReply = await svc.handleRequest({
    type: 'editor:update-map-settings',
    mapId: '../escape',
    settings: {},
  })
  assert.equal(badReply.ok, false)
  assert.equal(badReply.code, 'INVALID_MAP_ID')

  const okReply = await svc.handleRequest({
    type: 'editor:update-map-settings',
    mapId: 'ShroudedHills',
    settings: {
      displayName: 'Shrouded Hills Dusk',
      areaId: -99,
      startLocation: [12, 34],
      outdoorAmbientRgb: [300, -10, 128.4],
      dayPhase: 'dusk',
      weather: 'fog',
      torchLightPreview: true,
    },
  })
  assert.equal(okReply.ok, true)
  const stored = svc.getLiveMapSettings('ShroudedHills')
  assert.equal(stored.areaId, 0)
  assert.deepEqual(stored.outdoorAmbientRgb, [255, 0, 128])
  assert.equal(stored.dayPhase, 'dusk')
  assert.equal(stored.weather, 'fog')

  // 2. Scene.upsertEditorEntityMarker updates labelNode.text even after _artPreview sprite is inserted at child index 1
  const fakeStage = new api.PIXI.Container()
  const fakeScene = Object.create(api.Scene.prototype)
  fakeScene.activeMap = { objectGroup: fakeStage }
  fakeScene.renderer = { stage: fakeStage }
  fakeScene.editorOverlaySprites = new Map()
  fakeScene.resolveEditorBrushPreviewTexture = async () => api.PIXI.Texture.WHITE

  fakeScene.upsertEditorEntityMarker('npc-1', {
    subType: 'Npc',
    label: 'Npc #17102',
    tileX: 10,
    tileY: 12,
    resourcePath: 'Original/critter/hm_m_le_gd',
  })
  await new Promise(resolve => setImmediate(resolve))
  const marker = fakeScene.editorOverlaySprites.get('npc-1')
  assert.equal(marker.children.length, 3)

  fakeScene.upsertEditorEntityMarker('npc-1', {
    subType: 'Npc',
    label: 'Virgil Renamed',
    tileX: 11,
    tileY: 12,
    resourcePath: 'Original/critter/hm_m_le_gd',
  })
  assert.equal(marker._label.text, 'Virgil Renamed')
  fakeStage.destroy({ children: true })

  // 3. IsoSprite.markOcclusionRenderDirty skips redundant onViewUpdate() on stationary frames & destroy skips ground epoch bump
  const iso = new api.Isometric({ x: 800, y: 600 })
  const spr = new api.IsoSprite(iso)
  spr.setInlineOcclusion({ kind: 'wall', alphaLeft: 1, alphaRight: 0.25 })
  let viewUpdates = 0
  const origOnViewUpdate = spr.onViewUpdate.bind(spr)
  spr.onViewUpdate = () => {
    viewUpdates++
    origOnViewUpdate()
  }
  const screen = { x: 0, y: 0, width: 800, height: 600 }
  spr.markOcclusionRenderDirty(screen)
  assert.equal(viewUpdates, 1)
  spr.markOcclusionRenderDirty(screen)
  spr.markOcclusionRenderDirty(screen)
  assert.equal(viewUpdates, 1)

  const epochBeforeDestroy = api.IsoSprite._getGroundCullingEpoch()
  spr.clearInlineOcclusionOnDestroy()
  spr.destroy()
  assert.equal(api.IsoSprite._getGroundCullingEpoch(), epochBeforeDestroy)
})
