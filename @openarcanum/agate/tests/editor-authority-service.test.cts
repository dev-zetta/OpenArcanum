// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const repoRoot = path.resolve(__dirname, '../../..')
const sourceDir = path.join(repoRoot, '@openarcanum/agate/src')

let EditorAuthorityService: typeof import('../src/server/authority/EditorAuthorityService').EditorAuthorityService
let EditorCommandStack: typeof import('../src/client/editor/EditorCommandStack').EditorCommandStack
let Sector: typeof import('../src/shared/map/Sector').default

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: repoRoot,
    stdin: {
      contents: `
        export { EditorAuthorityService } from './server/authority/EditorAuthorityService.ts';
        export { EditorCommandStack } from './client/editor/EditorCommandStack.ts';
        export { default as Sector } from './shared/map/Sector.ts';
      `,
      resolveDir: sourceDir,
      sourcefile: 'editor-authority-service-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(path.join(__dirname, 'editor-authority-service-bundle.cjs'), module)
  compiled.filename = path.join(__dirname, 'editor-authority-service-bundle.cjs')
  compiled.paths = Module._nodeModulePaths(repoRoot)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  EditorAuthorityService = compiled.exports.EditorAuthorityService
  EditorCommandStack = compiled.exports.EditorCommandStack
  Sector = compiled.exports.Sector
})

test('EditorAuthorityService enforces loopback bind host, mutates entities/sectors/scripts, and restores Playtest baseline in <50ms', async () => {
  // 1. Refuse non-loopback public server hosts
  assert.throws(
    () =>
      new EditorAuthorityService({
        hostPolicy: { bindHost: '0.0.0.0' },
        options: { host: '0.0.0.0' },
      } as never),
    /non-loopback/i,
  )

  // 2. Build bounded mock loopback AuthorityServer
  let worldHpState = 100
  const entities = new Map<string, Record<string, unknown>>()
  const sector00 = {
    id: Sector.makeId(0, 0),
    x: 0,
    y: 0,
    tiles: Array.from({ length: 64 }, () =>
      Array.from({ length: 64 }, () => ({ resourcePath: 'Original/tile/grass', blocked: false })),
    ),
    roofs: Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => null)),
    lights: [],
    entities: new Map<string, unknown>(),
    flatBufferView: { dummy: true },
  }
  const activeMap = {
    id: 'StudioTestMap',
    sectors: new Map([[sector00.id, sector00]]),
    entityManager: { entities },
  }

  const mockServer = {
    stopped: false,
    paused: true,
    mapId: 'StudioTestMap',
    map: activeMap,
    maps: new Map([['StudioTestMap', activeMap]]),
    revision: 1,
    mutationRevision: 1,
    scriptTickAt: 100,
    options: { host: '127.0.0.1', tickMs: 50 },
    hostPolicy: { bindHost: '127.0.0.1' },
    _p_cooperativeFrame: { busy: false, whenIdle: async () => {} },
    async setPausedAsync(cmd: { type: string }) {
      this.paused = cmd.type === 'pause'
      return { ok: true }
    },
    async advanceSimulationAsync(now: number) {
      this.scriptTickAt = now
      this.revision++
    },
    createCheckpoint() {
      return { savedAt: new Date().toISOString(), hp: worldHpState }
    },
    validateCheckpoint(doc: { hp: number }) {
      return doc
    },
    applyCheckpoint(candidate: { hp: number }) {
      worldHpState = candidate.hp
    },
    publish() {
      this.revision++
    },
  }

  const service = new EditorAuthorityService(mockServer as never)

  // Spawn an authored NPC before Playtest
  const spawned = await service.handleRequest({
    type: 'editor:spawn-entity',
    entityId: 'NPC-AUTHORED-1',
    subType: 'Npc',
    prototypeId: 14001,
    tile: [12, 14],
    rotation: 3,
  })
  assert.equal(spawned.ok, true)
  assert.equal(entities.has('NPC-AUTHORED-1'), true)

  // Patch sector blocker & verify flatBufferView invalidation
  const patched = await service.handleRequest({
    type: 'editor:patch-sector',
    mapId: 'StudioTestMap',
    sectorX: 0,
    sectorY: 0,
    tiles: [{ lx: 5, ly: 6, tile: { blocked: true } }],
  })
  assert.equal(patched.ok, true)
  assert.equal(sector00.tiles[6]![5]!.blocked, true)
  assert.equal(sector00.flatBufferView, null)

  // Validate TypeScript script hot-reload (good + syntax error)
  const goodScript = await service.handleRequest({
    type: 'editor:reload-script',
    scriptId: '90001_test',
    tsSource: `
      import { defineScript, flow } from '@openarcanum/agate/script-api'
      export default defineScript({
        apiVersion: 1,
        id: '90001_test',
        name: 'Test',
        realm: 'server',
        entryPoints: { 0(ctx) { return flow.runDefault() }, 10(ctx) { return flow.skipDefault() } },
      })
    `,
  })
  assert.equal(goodScript.ok, true)
  assert.deepEqual(goodScript.entryPoints, [0, 10])

  const badScript = await service.handleRequest({
    type: 'editor:reload-script',
    scriptId: '90002_bad',
    tsSource: `export default { broken syntax (((`,
  })
  assert.equal(badScript.ok, false)
  assert.ok((badScript.scriptDiagnostics?.length ?? 0) > 0)

  // Enter Playtest (snapshots baseline at worldHpState=100, NPC at [12,14]), mutate state during playtest, then Reset!
  const playReply = await service.handleRequest({ type: 'studio:set-sim-mode', mode: 'playtest' })
  assert.equal(playReply.ok, true)
  assert.equal(mockServer.paused, false)
  assert.equal(playReply.status?.hasBaseline, true)

  // Simulate playtest combat damage & NPC displacement/deletion
  worldHpState = 12
  await service.handleRequest({ type: 'editor:delete-entities', entityIds: ['NPC-AUTHORED-1'] })
  assert.equal(entities.has('NPC-AUTHORED-1'), false)

  const resetReply = await service.handleRequest({ type: 'studio:reset-baseline' })
  assert.equal(resetReply.ok, true)
  assert.equal(mockServer.paused, true)
  assert.equal(worldHpState, 100)
  assert.equal(entities.has('NPC-AUTHORED-1'), true)
  assert.ok((resetReply.resetDurationMs ?? 999) < 50)
})

test('EditorCommandStack coalesces continuous brush strokes sharing mergeKey into a single Undo entry', () => {
  const stack = new EditorCommandStack(50)
  const cells = new Map<string, string>()

  function paintCell(cellKey: string, nextColor: string, strokeKey: string) {
    const prevColor = cells.get(cellKey) ?? 'empty'
    const diffs = new Map([[cellKey, { prev: prevColor, next: nextColor }]])
    const cmd = {
      id: `paint-${cellKey}`,
      label: 'Paint tile stroke',
      mergeKey: strokeKey,
      dirtyPaths: ['MapA/Sector/0/0/Sector.json'],
      _diffs: diffs,
      execute() {
        for (const [k, v] of diffs) cells.set(k, v.next)
      },
      undo() {
        for (const [k, v] of diffs) cells.set(k, v.prev)
      },
      merge(other: unknown) {
        const o = other as { mergeKey?: string; _diffs?: Map<string, { prev: string; next: string }> }
        if (o.mergeKey !== strokeKey || !o._diffs) return false
        for (const [k, d] of o._diffs) {
          const ex = diffs.get(k)
          diffs.set(k, ex ? { prev: ex.prev, next: d.next } : d)
        }
        return true
      },
    }
    stack.execute(cmd)
  }

  paintCell('0,0', 'stone', 'stroke-1')
  paintCell('1,0', 'stone', 'stroke-1')
  paintCell('2,0', 'cobble', 'stroke-1')
  paintCell('0,0', 'cobble', 'stroke-1')

  assert.equal(cells.get('0,0'), 'cobble')
  assert.equal(cells.get('2,0'), 'cobble')

  // Single undo reverts the entire 4-step brush stroke back to 'empty'!
  stack.undo()
  assert.equal(cells.get('0,0'), 'empty')
  assert.equal(cells.get('1,0'), 'empty')
  assert.equal(cells.get('2,0'), 'empty')
  assert.equal(stack.canUndo, false)
})
