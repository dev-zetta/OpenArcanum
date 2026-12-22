// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

const root = path.resolve(__dirname, '../../..')
const source = path.join(root, '@openarcanum/agate/src')

let GameplayRuntime: typeof import('../dist-types/server/authority/GameplayRuntime').default
let ModuleScriptHost: typeof import('../dist-types/server/authority/ModuleScriptHost').ModuleScriptHost
let ActorSessionStateStore: typeof import('../dist-types/server/authority/ActorSessionStateStore').ActorSessionStateStore

before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
        export { default as GameplayRuntime } from './server/authority/GameplayRuntime.ts';
        export { ModuleScriptHost } from './server/authority/ModuleScriptHost.ts';
        export { ActorSessionStateStore } from './server/authority/ActorSessionStateStore.ts';
      `,
      resolveDir: source,
      sourcefile: 'module-script-host-test-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const ModCtor = Module as unknown as {
    new (id: string): {
      filename: string
      paths: string[]
      _compile(code: string, filename: string): void
      exports: Record<string, unknown>
    }
    _nodeModulePaths(from: string): string[]
  }
  const mod = new ModCtor('module-script-host-test-bundle')
  mod.filename = path.join(source, 'module-script-host-test-bundle.cjs')
  mod.paths = ModCtor._nodeModulePaths(source)
  mod._compile(result.outputFiles[0]!.text, mod.filename)
  GameplayRuntime = mod.exports.GameplayRuntime as typeof GameplayRuntime
  ModuleScriptHost = mod.exports.ModuleScriptHost as typeof ModuleScriptHost
  ActorSessionStateStore = mod.exports.ActorSessionStateStore as typeof ActorSessionStateStore
})

test('ModuleScriptHost loads converted .ts scripts from arcanum-scripts.oamod and honors loose .ts hot-reload overrides', () => {
  const oamodPath = path.join(root, 'local-data', 'modules', 'arcanum-1074', 'archives', 'arcanum-scripts.oamod')
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oa-mod-scripts-'))

  try {
    const rt = new GameplayRuntime(new ActorSessionStateStore(), false)
    const host = new ModuleScriptHost({
      looseDirs: [tmpDir],
      oamodPaths: fs.existsSync(oamodPath) ? [oamodPath] : [],
    })
    rt.setScriptHost(host)

    // 1. Execute real converted 00997_endslides.ts straight from arcanum-scripts.oamod
    if (fs.existsSync(oamodPath)) {
      rt._globalScriptFlags.set(2050, true)
      const res = rt.invokeModuleScript('0', 'Arcanum1-024-fixed', 'arcanum:997', 0, 'EndSlides')
      assert.equal(res.ok, true, res.error)
      assert.equal(res.sourceKind, 'oamod-ts')
      assert.equal(res.flowResult, 'run-default')
      assert.ok(res.stepsExecuted >= 3)
      assert.ok(rt._queuedEndSlides.includes(4), '00997_endslides.ts with globalFlag2050=1 must queue slide 4')
    }

    // 2. Drop a loose .ts mod override into tmpDir — must take precedence over .oamod!
    const modScriptPath = path.join(tmpDir, '00997_endslides.ts')
    fs.writeFileSync(
      modScriptPath,
      `import { defineScript, flow, type ServerScriptContext, type ScriptFlow } from '@openarcanum/agate/script-api'
function custom_entry_0(ctx: ServerScriptContext): ScriptFlow {
  ctx.at(0, "adjustGold", 10)
  ctx.game.actions.adjustGold(ctx.triggerer, 75)
  ctx.game.actions.setGlobalFlag(1005, true)
  ctx.game.actions.queueSlide(42)
  return flow.skipDefault()
}
export default defineScript({
  apiVersion: 1,
  id: "arcanum:997",
  name: "EndSlidesMod",
  realm: 'server',
  entryPoints: { 0: custom_entry_0 },
})
`,
      'utf8',
    )

    const goldBefore = rt.actorStates.ensureActor('0').gold
    const modRes = rt.invokeModuleScript('0', 'Arcanum1-024-fixed', 997, 0, 'EndSlides')
    assert.equal(modRes.ok, true, modRes.error)
    assert.equal(modRes.sourceKind, 'loose-ts')
    assert.equal(modRes.flowResult, 'skip-default')
    assert.equal(rt.actorStates.ensureActor('0').gold, goldBefore + 75)
    assert.equal(rt._globalScriptFlags.get(1005), true)
    assert.ok(rt._queuedEndSlides.includes(42))

    // 3. Edit the loose .ts file on disk — must hot-reload immediately without restarting!
    fs.writeFileSync(
      modScriptPath,
      `import { defineScript, flow, type ServerScriptContext, type ScriptFlow } from '@openarcanum/agate/script-api'
function custom_entry_v2(ctx: ServerScriptContext): ScriptFlow {
  ctx.at(0, "addExperience", 11)
  ctx.game.actions.addExperience(ctx.triggerer, 250)
  ctx.game.actions.setQuestState(1010, 3)
  return flow.runDefault()
}
export default defineScript({
  apiVersion: 1,
  id: "arcanum:997",
  name: "EndSlidesModV2",
  realm: 'server',
  entryPoints: { 0: custom_entry_v2 },
})
`,
      'utf8',
    )
    const future = new Date(Date.now() + 2000)
    fs.utimesSync(modScriptPath, future, future)

    const xpBefore = rt.actorStates.ensureActor('0').experiencePoints
    const hotRes = rt.executeCommand(
      'invoke-script',
      { scriptId: 'arcanum:997', entryLine: 0, attacheeName: 'EndSlides' },
      {
        actorId: '0',
        mapId: 'Arcanum1-024-fixed',
        location: [0, 0],
        activePlayerIds: ['0'],
        activePlayerPositions: new Map(),
        isMultiplayer: false,
        nowMs: Date.now(),
      },
    )
    assert.equal(hotRes.ok, true)
    assert.equal(rt.actorStates.ensureActor('0').experiencePoints, xpBefore + 250)
    assert.equal(rt._sharedQuests.get('quest:1010')?.status, 'completed')

    host.dispose()
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
})
