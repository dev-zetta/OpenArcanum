// SPDX-License-Identifier: GPL-3.0-or-later
// Opt-in private editable module; owned host boundaries, not Source acceptance.
import type { ScriptHost, ScriptObject, ServerScriptContext } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module')
const enabled = !!process.env.OPENARCANUM_AGENT_HEARTBEAT_MANIFEST
const options = { skip: !enabled }
let api: any, heartbeat: any, symbols: any
before(async () => {
  if (!enabled) return
  const manifestPath = path.resolve(process.env.OPENARCANUM_AGENT_HEARTBEAT_MANIFEST!)
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  const entry = manifest.scripts.find((row: any) => row.id === 'arcanum:1330')
  assert.ok(entry)
  symbols = manifest.symbols
  const filename = path.resolve(path.dirname(manifestPath), entry.compiled)
  assert.equal(createHash('sha256').update(fs.readFileSync(filename)).digest('hex'), entry.sha256)
  heartbeat = require(filename).default
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'original-agent-heartbeat-boundaries.ts',
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
  })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, mod.filename)
  api = mod.exports
})
function fixture() {
  const objects = new Map<string, ScriptObject>([
    ['speaker', { id: 'speaker', type: 'Npc', mapId: 'owned', location: [0, 0] }],
    ['other', { id: 'other', type: 'Npc', mapId: 'owned', location: [1, 0] }],
    ['pc', { id: 'pc', type: 'Pc', mapId: 'owned', location: [4, 0] }],
    ['far', { id: 'far', type: 'Pc', mapId: 'owned', location: [5, 0] }],
    ['near', { id: 'near', type: 'Pc', mapId: 'owned', location: [1, 0] }],
  ])
  const selected: string[] = [],
    selections: number[] = [],
    calls: any[] = [],
    presentations: unknown[] = []
  let off = false,
    application = false,
    failInvitation = false
  const host: ScriptHost = {
    getObject: id => objects.get(id) ?? null,
    isOff: () => off,
    select(selector) {
      selections.push(selector)
      assert.equal(selector, 8)
      return selected.map(id => objects.get(id)!)
    },
    prepareObjectWrites(writes) {
      const before = off
      return {
        apply() {
          for (const row of writes) {
            assert.equal(row.targetId, 'speaker')
            off = row.off
          }
        },
        rollback() {
          off = before
        },
      }
    },
    emitPresentation: effect => presentations.push(effect),
    dialogueState: { npcInterlocutor: () => null, applicationState: () => application },
  }
  const invitation = {
    id: 'arcanum:1329',
    name: 'Owned invitation probe',
    realm: 'server',
    entryPoints: {
      0(ctx: ServerScriptContext) {
        calls.push({
          triggerer: ctx.triggerer?.id,
          attachee: ctx.attachee?.id,
          player: ctx.playerObject?.id,
          attachment: ctx.attachment.id,
          local: ctx.number(ctx.localNumber(0)),
        })
        assert.equal(ctx.number(ctx.localNumber(0)), 0, 'nested calls receive fresh invocation locals')
        ctx.localNumber(0).value = 999
        ctx.shared.variable(42).value++
        if (failInvitation) throw Error('Owned invitation fault')
        return api.flow.runDefault()
      },
    },
  }
  const departure = {
    id: 'arcanum:1338',
    name: 'Owned departure identity only',
    realm: 'server',
    entryPoints: { 0: () => api.flow.runDefault() },
  }
  const definitions = new Map([
    [heartbeat.id, heartbeat],
    [invitation.id, invitation],
    [departure.id, departure],
  ])
  const engine = new api.Engine({
    host,
    symbols,
    seed: 7,
    resolver: { contentIdentity: 'owned-agent-heartbeat-boundaries', resolve: (id: string) => definitions.get(id) },
  })
  engine.registerAttachment('speaker#19', { scriptId: heartbeat.id, flags: 0, counters: [0, 0, 0, 0], data: {} })
  const invoke = (entryLine = 0) =>
    engine.prepare({
      scriptId: heartbeat.id,
      attachmentId: 'speaker#19',
      attachmentPoint: 19,
      triggererId: 'speaker',
      attacheeId: 'speaker',
      playerId: 'pc',
      entryLine,
    })
  const run = (entryLine = 0) => {
    const tx = invoke(entryLine)
    tx.commit()
    tx.flushEffects()
    assert.equal(tx.publicationErrors.length, 0)
    return tx
  }
  const flag = (id: number) => {
    const tx = engine.prepareDraft((draft: any) => draft.setSharedFlag('arcanum', id, 1))
    tx.commit()
    tx.flushEffects()
  }
  return {
    engine,
    objects,
    selected,
    selections,
    calls,
    presentations,
    invoke,
    run,
    flag,
    setOff(value: boolean) {
      off = value
    },
    isOff: () => off,
    setApplication(value: boolean) {
      application = value
    },
    failInvitation() {
      failInvitation = true
    },
  }
}
function use(body: (f: ReturnType<typeof fixture>) => void) {
  const f = fixture()
  try {
    body(f)
  } finally {
    f.engine.dispose()
  }
}
test('migrated heartbeat preserves all original entry identities and exact loop scanner rows', options, () => {
  assert.deepEqual(
    Object.keys(heartbeat.entryPoints).map(Number),
    Array.from({ length: 17 }, (_, i) => i),
  )
  assert.deepEqual(heartbeat.loopFlow, {
    version: 1,
    rows: [
      [4, 3, 0],
      [4, 3, 0],
      [0, 18, 0],
      [0, 34, 0],
      [4, 0, 3],
      [0, 71, 0],
      [5, 0, 20],
      [26, 20, 0],
      [0, 7, 0],
      [0, 19, 0],
      [0, 1, 0],
      [0, 6, 0],
      [0, 1, 0],
      [27, 3, 0],
      [0, 56, 0],
      [0, 68, 0],
      [0, 2, 0],
    ].map(([condition, action, otherwise]) => ({ condition, action, otherwise })),
  })
  assert.equal(symbols.flags.thePcHasCrossedTheBridgeInShroudedHills, 2315)
  assert.equal(symbols.flags.thePcHasFinishedSpeakingWithTheAgentOfTheMolocheanHand, 2132)
})
test('empty vicinity skips the loop and suppresses default AI without a dialogue call', options, () =>
  use(f => {
    assert.equal(f.run().runDefault, false)
    assert.deepEqual(f.selections, [8])
    assert.deepEqual(f.calls, [])
  }),
)
test(
  'native type filtering skips NPCs and invokes the player with fresh locals and correct attachment targets',
  options,
  () =>
    use(f => {
      f.selected.push('other', 'pc', 'speaker')
      assert.equal(f.run().runDefault, false)
      assert.deepEqual(f.calls, [{ triggerer: 'pc', attachee: 'speaker', player: 'pc', attachment: '', local: 0 }])
      assert.equal(f.engine.snapshot().shared.variables['arcanum:42'], 1)
      assert.deepEqual(f.selections, [8])
    }),
)
test('a player beyond four tiles breaks the whole loop before a later nearby player', options, () =>
  use(f => {
    f.selected.push('far', 'near')
    assert.equal(f.run().runDefault, false)
    assert.deepEqual(f.calls, [])
  }),
)
test('an existing application dialogue breaks the loop without repeating the invitation', options, () =>
  use(f => {
    f.selected.push('pc', 'near')
    f.setApplication(true)
    assert.equal(f.run().runDefault, false)
    assert.deepEqual(f.calls, [])
  }),
)
test('the completed-conversation flag replaces its actual heartbeat slot with departure1338', options, () =>
  use(f => {
    f.flag(2132)
    assert.equal(f.run().runDefault, false)
    assert.equal(f.engine.snapshot().attachments['speaker#19'].scriptId, 'arcanum:1338')
    assert.deepEqual(f.selections, [])
    assert.deepEqual(f.calls, [])
  }),
)
test(
  'bridge crossing takes precedence and an already disabled agent returns default without destruction',
  options,
  () =>
    use(f => {
      f.flag(2315)
      f.flag(2132)
      f.setOff(true)
      assert.equal(f.run().runDefault, true)
      assert.equal(f.engine.snapshot().attachments['speaker#19'].scriptId, 'arcanum:1330')
      assert.deepEqual(f.selections, [])
    }),
)
test('unsupported live-agent destruction reports original row15 and rolls back its preceding Off write', options, () =>
  use(f => {
    f.flag(2315)
    const before = f.engine.snapshot()
    assert.throws(
      () => f.invoke(),
      (error: any) =>
        error.code === 'UNSUPPORTED_OPERATION' &&
        error.source?.scriptId === 'arcanum:1330' &&
        error.source?.line === 15 &&
        error.source?.operation === 'destroy',
    )
    assert.equal(f.isOff(), false)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.presentations, [])
  }),
)
test('nested invitation faults discard shared writes and a later invocation gets fresh loop focus', options, () =>
  use(f => {
    f.selected.push('pc')
    f.failInvitation()
    const before = f.engine.snapshot()
    assert.throws(() => f.invoke(), /Owned invitation fault/)
    assert.deepEqual(f.engine.snapshot(), before)
    f.selected.splice(0)
    assert.equal(f.run().runDefault, false)
    assert.deepEqual(f.selections, [8, 8])
  }),
)
test('a late failed apply rolls back invitation state, and independent worlds retain independent flags', options, () =>
  use(f => {
    f.selected.push('pc')
    const before = f.engine.snapshot()
    const tx = f.engine.prepareDraft((draft: any) => {
      draft.invoke({
        scriptId: heartbeat.id,
        attachmentId: 'speaker#19',
        attachmentPoint: 19,
        triggererId: 'speaker',
        attacheeId: 'speaker',
        playerId: 'pc',
      })
      draft.enlist({
        apply() {
          throw Error('Owned late heartbeat failure')
        },
        rollback() {},
      })
    })
    assert.throws(() => tx.commit(), /Owned late heartbeat failure/)
    assert.deepEqual(f.engine.snapshot(), before)
    f.flag(2132)
    use(other => {
      assert.equal(other.run().runDefault, false)
      assert.equal(other.engine.snapshot().shared.flags['arcanum:2132'], undefined)
    })
  }),
)
