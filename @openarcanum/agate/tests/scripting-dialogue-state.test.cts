// SPDX-License-Identifier: GPL-3.0-or-later
// Authored source-backed boundary checks. No retail speaker admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export {defineScript,flow} from './shared/scripting/ScriptApi';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-dialogue-script-state.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const binding = Object.freeze({ id: 'speaker#9', scriptId: 'arcanum:100' })
function fixture(handler: (ctx: any) => unknown = () => api.flow.runDefault()) {
  const definitions = new Map<string, any>(),
    messages: unknown[] = []
  definitions.set(
    'arcanum:100',
    api.defineScript({
      id: 'arcanum:100',
      name: 'authored retail namespace',
      realm: 'server',
      entryPoints: { 0: handler },
    }),
  )
  definitions.set(
    'arcanum:200',
    api.defineScript({
      id: 'arcanum:200',
      name: 'authored replacement',
      realm: 'server',
      entryPoints: { 0: () => api.flow.runDefault() },
    }),
  )
  const engine = new api.ScriptEngine({
    resolver: { contentIdentity: 'owned-dialogue-script-state', resolve: (id: string) => definitions.get(id) },
    host: {
      getObject: (id: string) => (id === 'speaker' ? { id, type: 'Npc' } : null),
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation: (effect: unknown) => messages.push(effect),
    },
  })
  engine.registerAttachment(binding.id, { scriptId: binding.scriptId, flags: 0, counters: [1, 2, 3, 4], data: {} })
  return { engine, definitions, messages, prepare: (action: (draft: Draft) => void) => engine.prepareDraft(action) }
}

test('DLG GF and LC share the same retail SCR candidate before commit and remain world-owned', () => {
  const observed: number[][] = [],
    f = fixture(ctx => {
      observed.push([ctx.shared.flag(2363).value, ctx.attachment.counter(2).value])
      ctx.shared.flag(2676).value = 1
      ctx.attachment.counter(1).value = 40
      return api.flow.runDefault()
    }),
    other = fixture(),
    before = f.engine.snapshot()
  const tx = f.prepare(draft => {
    assert.equal(draft.sharedFlag('arcanum', 2363), 0)
    draft.setSharedFlag('arcanum', 2363, 1)
    draft.setSharedFlag('owned', 2363, 0)
    assert.equal(draft.sharedFlag('arcanum', 2363), 1)
    assert.equal(draft.sharedFlag('owned', 2363), 0)
    draft.setAttachmentCounter(binding, 2, 77)
    draft.invoke({ scriptId: binding.scriptId, attachmentId: binding.id, attacheeId: 'speaker' })
    assert.equal(draft.sharedFlag('arcanum', 2676), 1)
    assert.equal(draft.attachmentCounter(binding, 1), 40)
  })
  assert.deepEqual(observed, [[1, 77]])
  assert.deepEqual(f.engine.snapshot(), before)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.engine.snapshot().shared.flags['arcanum:2363'], 1)
  assert.equal(f.engine.snapshot().shared.flags['arcanum:2676'], 1)
  assert.equal(f.engine.snapshot().shared.flags['owned:2363'], 0)
  assert.deepEqual(f.engine.snapshot().attachments[binding.id].counters, [1, 40, 77, 4])
  assert.equal(other.engine.snapshot().shared.flags['arcanum:2363'], undefined)
  assert.deepEqual(other.engine.snapshot().attachments[binding.id].counters, [1, 2, 3, 4])
})

test('native LC writes retain the low byte and a fresh checkpoint restores the exact counters and GF', () => {
  const f = fixture(),
    tx = f.prepare(draft => {
      for (const [index, value] of [-1, 256, 511, -2147483648].entries())
        draft.setAttachmentCounter(binding, index, value)
      draft.setSharedFlag('arcanum', 65535, 1)
    })
  tx.commit()
  const saved = f.engine.snapshot(),
    fresh = fixture()
  assert.deepEqual(saved.attachments[binding.id].counters, [255, 0, 255, 0])
  const restore = fresh.engine.prepareRestore(saved)
  restore.commit()
  restore.flushEffects()
  assert.deepEqual(fresh.engine.snapshot(), saved)
})

test('late default failure rolls back dialogue GF, counters and nested script presentation together', () => {
  const f = fixture(ctx => {
      ctx.shared.flag(1).value = 1
      ctx.ui.message('must remain pending')
      return api.flow.runDefault()
    }),
    before = f.engine.snapshot()
  const tx = f.prepare(draft => {
    draft.setSharedFlag('arcanum', 2363, 1)
    draft.setAttachmentCounter(binding, 3, 200)
    draft.invoke({ scriptId: binding.scriptId, attachmentId: binding.id, attacheeId: 'speaker' })
    draft.enlist({
      apply() {
        throw Error('owned late dialogue failure')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned late dialogue failure/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.messages, [])
})

test('stale and expired Dialog references cannot mutate counters and caught errors poison all earlier GF writes', () => {
  const f = fixture(ctx => {
      ctx.attachment.replace('arcanum:200')
      return api.flow.runDefault()
    }),
    before = f.engine.snapshot()
  assert.throws(
    () =>
      f.prepare(draft => {
        draft.setSharedFlag('arcanum', 2363, 1)
        draft.invoke({ scriptId: binding.scriptId, attachmentId: binding.id, attacheeId: 'speaker' })
        try {
          draft.setAttachmentCounter(binding, 0, 90)
        } catch {}
      }),
    /binding changed/,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  let retained: Draft | undefined
  const tx = f.prepare(draft => {
    retained = draft
    assert.equal(draft.attachmentCounter(binding, 0), 1)
  })
  for (const action of [
    () => retained!.sharedFlag('arcanum', 1),
    () => retained!.setSharedFlag('arcanum', 1, 1),
    () => retained!.attachmentCounter(binding, 0),
    () => retained!.setAttachmentCounter(binding, 0, 1),
  ])
    assert.throws(action, /no longer active/)
  tx.commit()
  assert.deepEqual(f.engine.snapshot(), before)
})

test('native dialogue state rejects invalid identities, bits, indices and values inside the one fault boundary', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  const actions: ((draft: Draft) => void)[] = [
    draft => {
      draft.sharedFlag('arcanum', -1)
    },
    draft => {
      draft.sharedFlag('arcanum', 65536)
    },
    draft => {
      draft.sharedFlag('bad:module', 1)
    },
    draft => draft.setSharedFlag('arcanum', 1, 2 as 0 | 1),
    draft => {
      draft.attachmentCounter(binding, 4)
    },
    draft => draft.setAttachmentCounter(binding, 0, 0x80000000),
    draft => {
      draft.attachmentCounter({ ...binding, scriptId: 'arcanum:200' }, 0)
    },
  ]
  for (const action of actions) {
    assert.throws(
      () =>
        f.prepare(draft => {
          draft.setSharedFlag('arcanum', 2363, 1)
          try {
            action(draft)
          } catch {}
        }),
      /Invalid integer|Invalid module|binding changed/,
    )
    assert.deepEqual(f.engine.snapshot(), before)
  }
})
