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
        "export { EditorAuthorityService } from './server/authority/EditorAuthorityService'",
        "export { StudioDvrRingBuffer } from './server/authority/StudioDvrRingBuffer'",
        "export { AI_PACKET_FIELD_GROUPS, BUILTIN_AI_PACKET_PRESETS, buildMergedAiPacketCatalog, computeCritterSightFan, evaluateWorldClockPhase, explainNpcAiDecision, isWithinForwardFiveOctants, probeAStarAndLineOfSight } from './shared/editor/AiPacketCatalog'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'worlded-timeline-dvr-and-ai-studio-entry.ts',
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

test('StudioDvrRingBuffer enforces keyframe and heap-byte bounds, prunes orphan pins, and truncates future redo frames on scrub+resume', () => {
  const dvr = new api.StudioDvrRingBuffer({
    maxKeyframes: 8,
    maxBytes: 128 * 1024,
    maxEvents: 32,
  })
  const clock = {
    day: 1,
    hour: 12,
    minute: 0,
    timeScale: 1,
    ...api.evaluateWorldClockPhase(12, 0),
  }

  for (let i = 0; i < 12; i++) {
    dvr.captureKeyframe({
      nowMs: 1000 + i * 1000,
      worldClock: { ...clock, minute: i, clockLabel: `12:${String(i).padStart(2, '0')}` },
      revision: i + 1,
      checkpointDoc: { tick: i, actors: [{ id: 'npc-1', hp: 40 - i }] },
      authoredEntities: new Map(),
      deletedStockIds: new Set(),
      hostileIds: new Set(),
    })
    dvr.recordEvent({
      kind: i % 2 === 0 ? 'combat' : 'flee',
      label: `Event #${i}`,
      clockLabel: `12:${String(i).padStart(2, '0')}`,
      nowMs: 1000 + i * 1000,
    })
  }

  // Oldest 4 keyframes & their orphan pins were evicted to stay strictly within maxKeyframes=8
  assert.equal(dvr.length, 8)
  assert.ok(dvr.byteLength <= 128 * 1024)
  const summaryBefore = dvr.getSummary()
  assert.equal(summaryBefore.keyframeCount, 8)
  assert.equal(summaryBefore.currentFrameIndex, 7)
  assert.equal(summaryBefore.keyframes[0].revision, 5)
  assert.ok(summaryBefore.events.every((e: any) => e.elapsedSec >= summaryBefore.keyframes[0].elapsedSec))

  // Scrub backward to index 3 (revision 8), then capture a new timeline branch
  const t0 = performance.now()
  const scrubbed = dvr.getKeyframe(3)
  const scrubMs = performance.now() - t0
  assert.ok(scrubbed)
  assert.equal(scrubbed.revision, 8)
  assert.ok(scrubMs < 25, `Expected in-memory DVR lookup < 25ms, got ${scrubMs}ms`)

  dvr.captureKeyframe({
    nowMs: 20_000,
    worldClock: { ...clock, minute: 30, clockLabel: '12:30' },
    revision: 99,
    checkpointDoc: { tick: 99 },
    authoredEntities: new Map(),
    deletedStockIds: new Set(),
    hostileIds: new Set(['npc-1']),
  })
  assert.equal(dvr.length, 5)
  assert.equal(dvr.getSummary().keyframes.at(-1)?.revision, 99)
})

test('24h World Clock curve, 5-octant forward sight cone occlusion, and door-aware A* / LoS probe behave deterministically', () => {
  const dawn = api.evaluateWorldClockPhase(6, 0)
  const shopMorning = api.evaluateWorldClockPhase(7, 15)
  const dusk = api.evaluateWorldClockPhase(19, 30)
  const night = api.evaluateWorldClockPhase(22, 0)

  assert.equal(dawn.phase, 'dawn')
  assert.equal(dawn.shopsOpen, false)
  assert.equal(shopMorning.shopsOpen, true)
  assert.equal(dusk.phase, 'dusk')
  assert.equal(dusk.shopsOpen, true)
  assert.equal(night.phase, 'night')
  assert.equal(night.shopsOpen, false)
  assert.ok(night.lightFactor < shopMorning.lightFactor)

  // 5-octant forward hemisphere: facing North (0) sees N(0), NE(1), E(2), W(6), NW(7), but NOT S(4), SE(3), SW(5)
  assert.equal(api.isWithinForwardFiveOctants(0, 0), true)
  assert.equal(api.isWithinForwardFiveOctants(2, 0), true)
  assert.equal(api.isWithinForwardFiveOctants(6, 0), true)
  assert.equal(api.isWithinForwardFiveOctants(4, 0), false)
  assert.equal(api.isWithinForwardFiveOctants(3, 0), false)
  assert.equal(api.isWithinForwardFiveOctants(5, 0), false)

  // Wall at (10, 8) occludes tiles behind it at (10, 6) when looking North from (10, 10)
  const fan = api.computeCritterSightFan({
    originX: 10,
    originY: 10,
    rotation: 0,
    perception: 7,
    lightFactor: 1,
    isOpaqueTile: (tx: number, ty: number) => tx === 10 && ty === 8,
  })
  const visibleSet = new Set(fan.visibleTiles.map((pt: [number, number]) => `${pt[0]},${pt[1]}`))
  assert.equal(visibleSet.has('10,9'), true)
  assert.equal(visibleSet.has('10,6'), false, 'Tile directly behind opaque wall must be occluded')
  assert.equal(visibleSet.has('10,12'), false, 'Tile behind NPC back must be outside 5-octant sight cone')

  // Door-aware A* & Bresenham LoS probe: full vertical wall at x=5 with a single unlocked door at (5, 5)
  const classifyTile = (tx: number, ty: number) => {
    if (tx === 5 && ty === 5) return 'unlocked-door'
    if (tx === 5) return 'blocked'
    return 'walkable'
  }
  const isOpaqueTile = (tx: number, _ty: number) => tx === 5

  const beastProbe = api.probeAStarAndLineOfSight({
    from: [2, 5],
    to: [8, 5],
    canOpenDoors: false,
    classifyTile,
    isOpaqueTile,
  })
  assert.equal(beastProbe.reachable, false)
  assert.equal(beastProbe.losClear, false)
  assert.deepEqual(beastProbe.losBlockedAt, [5, 5])

  const guardProbe = api.probeAStarAndLineOfSight({
    from: [2, 5],
    to: [8, 5],
    canOpenDoors: true,
    classifyTile,
    isOpaqueTile,
  })
  assert.equal(guardProbe.reachable, true)
  assert.deepEqual(guardProbe.doorTilesUsed, [[5, 5]])
  assert.ok(guardProbe.pathTiles.length >= 7)
})

test('End-to-end Live-Docked Sim, DVR Timeline Scrub, 17-Param AI Hot-Patch, and worlded_ai MCP Dispatcher work cleanly without mutating OriginalCalendar out-of-band', async () => {
  let activeState: any = {
    tick: 10,
    npcX: 14,
    npcY: 16,
    npcHp: 40,
  }
  const calendarClockMs = 43_200_000 // Strict lockstep game calendar must NOT be mutated out-of-band
  const aiDoorPermissions = new Map<number, boolean>([
    [0, true],
    [1, true],
    [8, false],
  ])

  const fakeServer: any = {
    paused: false,
    mapId: 'ShroudedHillsMod',
    options: { tickMs: 50 },
    scriptTickAt: 0,
    mutationRevision: 1,
    aiDoorPermissions,
    calendar: {
      snapshot() {
        return { clockGameMs: calendarClockMs, day: 1, hour: 12, minute: 0 }
      },
    },
    createCheckpoint() {
      return structuredClone(activeState)
    },
    validateCheckpoint(doc: any) {
      return structuredClone(doc)
    },
    applyCheckpoint(candidate: any) {
      activeState = structuredClone(candidate)
    },
    async setPausedAsync(cmd: { type: 'pause' | 'resume' }) {
      this.paused = cmd.type === 'pause'
    },
    async advanceSimulationAsync(nextNow: number) {
      this.scriptTickAt = nextNow
      activeState.tick += 1
      activeState.npcX += 1
      this.mutationRevision += 1
    },
    publish() {},
  }

  const authorityService = new api.EditorAuthorityService(fakeServer)

  const writtenFiles = new Map<string, unknown>()
  const atmosphereCalls: any[] = []

  const controller = new api.EditorController({
    getClient: () => ({
      map: { id: 'ShroudedHillsMod', name: 'ShroudedHillsMod' },
      scene: {
        applyEditorMapAtmosphere(s: unknown) {
          atmosphereCalls.push(s)
        },
      },
    }),
    getDesktopEditor: () => ({
      async readJson(relPath: string) {
        if (relPath === 'rules/ai_params.json') {
          return {
            ai_params: [
              {
                id: 1,
                fleeWhenHealthBelowPercent: 10,
                killOnSightWhenHeroReactionBelow: 10,
                minimumDistanceInCombat: 1,
                canOpenDoors: true,
              },
            ],
          }
        }
        return writtenFiles.get(relPath) ?? null
      },
      async writeJson(relPath: string, data: unknown) {
        writtenFiles.set(relPath, structuredClone(data))
        return { written: true, path: relPath, bytes: 96 }
      },
      async deleteFile(relPath: string) {
        writtenFiles.delete(relPath)
        return { deleted: true, path: relPath }
      },
      async listMaps() {
        return ['ShroudedHillsMod']
      },
      async createMap() {
        return { mapId: 'New', width: 2, height: 2, sectorsWritten: 4 }
      },
      async listCatalog() {
        return [
          {
            id: 'Npc/20',
            name: 'Shrouded Hills Constable',
            category: 'critters',
            subType: 'Npc',
            prototypeId: 20,
            resourcePath: 'Original/critter/hm_guard',
          },
        ]
      },
      async exportOamod() {
        return { outPath: 'test.oamod', entryCount: 1, totalBytes: 64 }
      },
      async studioAuthority(req: any) {
        return authorityService.handleRequest(req)
      },
    }),
    setSpriteHudHidden() {},
    isSpriteHudHidden: () => false,
  })

  try {
    await controller.enterEditorMode()
    assert.equal(controller.getSnapshot().active, true)
    assert.equal(controller.getSnapshot().simMode, 'paused')

    // Spawn an NPC via worlded_entity MCP dispatcher and assign AI Packet #1
    const placed = await controller.executeAutomationTool('entity', {
      action: 'place',
      category: 'critters',
      brushId: 'Constable',
      x: 14,
      y: 16,
    })
    assert.equal(placed.ok, true)
    const npcId = placed.selection.id
    await controller.executeAutomationTool('entity', {
      action: 'set-property',
      entityId: npcId,
      propertyPath: 'Npc.aiPacket',
      value: 1,
    })

    // 1. Toggle Live-Docked Simulation via worlded_playtest MCP
    const liveRes = await controller.executeAutomationTool('playtest', {
      action: 'live-docked',
      enabled: true,
    })
    assert.equal(liveRes.ok, true)
    assert.equal(controller.getSnapshot().active, true, 'WorldEd Studio must stay open during live-docked sim')
    assert.equal(controller.getSnapshot().liveDockedActive, true)
    assert.equal(fakeServer.paused, false)

    // Step simulation & set 24h World Clock to 21:30 Night without mutating server.calendar.clockGameMs
    await controller.executeAutomationTool('playtest', { action: 'step' })
    const clockRes = await controller.executeAutomationTool('playtest', {
      action: 'set-clock',
      hour: 21,
      minute: 30,
      timeScale: 10,
    })
    assert.equal(clockRes.ok, true)
    assert.equal(clockRes.worldClock.clockLabel, '21:30')
    assert.equal(clockRes.worldClock.shopsOpen, false)
    assert.equal(fakeServer.calendar.snapshot().clockGameMs, calendarClockMs)
    assert.equal(atmosphereCalls.at(-1)?.dayPhase, 'night')

    // 2. Tune AI Packet #1 (D1=55%, D17 canOpenDoors=false) via worlded_ai MCP -> hot-patches server.aiDoorPermissions!
    assert.equal(AI_FIELD_COUNT(), 17)
    const tuned = await controller.executeAutomationTool('ai', {
      action: 'tune-packet',
      packetId: 1,
      patch: {
        fleeWhenHealthBelowPercent: 55,
        canOpenDoors: false,
      },
    })
    assert.equal(tuned.ok, true)
    assert.equal(tuned.packet.fleeWhenHealthBelowPercent, 55)
    assert.equal(tuned.packet.canOpenDoors, false)
    assert.equal(aiDoorPermissions.get(1), false)

    // Undo restores canOpenDoors=true on both client catalog and live authority server; Redo re-applies false
    controller.undo()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(controller.getAiPacketById(1).canOpenDoors, true)
    assert.equal(aiDoorPermissions.get(1), true)
    controller.redo()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(controller.getAiPacketById(1).canOpenDoors, false)
    assert.equal(aiDoorPermissions.get(1), false)

    // Save dirty writes sparse db-overrides/ai-packets/1.json cleanly
    const saved = await controller.saveDirty()
    assert.ok(saved.savedFiles >= 1)
    assert.ok(writtenFiles.has('db-overrides/ai-packets/1.json'))

    // 3. Encounter Sandbox (provoke + calm) and DVR Timeline Scrub
    const provoked = await controller.executeAutomationTool('ai', {
      action: 'sandbox',
      sandboxAction: 'provoke',
      entityId: npcId,
    })
    assert.equal(provoked.ok, true)

    const tlStatus = await controller.executeAutomationTool('playtest', {
      action: 'timeline-status',
    })
    assert.equal(tlStatus.ok, true)
    assert.ok(tlStatus.timeline.keyframeCount >= 2)

    const scrubbed = await controller.executeAutomationTool('playtest', {
      action: 'timeline-scrub',
      frameIndex: 0,
    })
    assert.equal(scrubbed.ok, true)
    assert.equal(activeState.tick, 10, 'Scrubbing DVR to frame #0 must restore initial checkpoint state in-memory')

    // Out-of-range scrub must fail cleanly without corrupting currentFrameIndex
    const badScrub = await authorityService.handleRequest({ type: 'studio:scrub-timeline', frameIndex: 999 })
    assert.equal(badScrub.ok, false)
    assert.equal(badScrub.code, 'KEYFRAME_OUT_OF_RANGE')

    // Custom cloned AI packet #25 persists _index.json and reloads cleanly
    await controller.tuneAiPacket(25, {
      name: 'Clockwork Sentinel',
      fleeWhenHealthBelowPercent: 999,
      canOpenDoors: false,
    })
    assert.equal(controller.getAiPacketById(25).fleeWhenHealthBelowPercent, 100, 'D1 must clamp to 0..100')
    await controller.saveDirty()
    assert.ok(writtenFiles.has('db-overrides/ai-packets/25.json'))
    assert.ok(writtenFiles.has('db-overrides/ai-packets/_index.json'))

    // 4. worlded_ai probe-path-los
    const probe = await controller.executeAutomationTool('ai', {
      action: 'probe-path-los',
      from: [14, 16],
      to: [18, 16],
      canOpenDoors: true,
    })
    assert.equal(probe.ok, true)
    assert.equal(probe.probeReport.reachable, true)
    assert.equal(probe.probeReport.losClear, true)
  } finally {
    controller.dispose()
    authorityService.dispose()
  }
})

function AI_FIELD_COUNT(): number {
  return api.AI_PACKET_FIELD_GROUPS.reduce((sum: number, g: any) => sum + g.fields.length, 0)
}
