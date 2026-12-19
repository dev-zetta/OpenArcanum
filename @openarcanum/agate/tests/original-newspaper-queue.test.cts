// SPDX-License-Identifier: GPL-3.0-or-later
import type { ServerScriptContext, ScriptTransactionDraft } from '../src/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any, bridge: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalNewspaperQueue'",
          "export {default as Campaign} from './server/authority/OriginalCampaignState'",
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
          "export {flow} from './shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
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
  mod._compile(result.outputFiles[0]!.text, mod.filename)
  api = mod.exports
  if (process.env.OPENARCANUM_NEWSPAPER_MANIFEST) {
    const fs = require('node:fs') as typeof import('node:fs'),
      crypto = require('node:crypto') as typeof import('node:crypto'),
      manifest = path.resolve(process.env.OPENARCANUM_NEWSPAPER_MANIFEST),
      image = JSON.parse(fs.readFileSync(manifest, 'utf8')),
      row = image.scripts.find((entry: any) => entry.id === 'arcanum:1707'),
      filename = path.resolve(path.dirname(manifest), row.compiled)
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(filename)).digest('hex'), row.sha256)
    bridge = require(filename).default
  }
})
test('fresh native newspaper image retains four history slots current5000 and zeroed pending storage', () => {
  const value = api.freshOriginalNewspaperQueue()
  assert.equal(value.count, 5)
  assert.deepEqual(value.slots, [-1, -1, -1, -1, 5000, ...Array(20).fill(0)])
  assert.ok(Object.isFrozen(value) && Object.isFrozen(value.slots))
})
test('bridge ordering preserves current edition and inserts priority stories at slot5', () => {
  let value = api.queueOriginalNewspaper(api.freshOriginalNewspaperQueue(), 1070, false)
  value = api.queueOriginalNewspaper(value, 1230, true)
  value = api.queueOriginalNewspaper(value, 1190, true)
  assert.equal(value.count, 8)
  assert.deepEqual(value.slots.slice(0, 8), [-1, -1, -1, -1, 5000, 1190, 1230, 1070])
})
test('duplicates scan all slots4..24 including unused tails but exclude published history0..3', () => {
  const initial = api.freshOriginalNewspaperQueue(),
    slots = [...initial.slots]
  slots[0] = 1010
  slots[24] = 1110
  const image = { ...initial, slots },
    duplicate = api.queueOriginalNewspaper(image, 1110, true)
  assert.deepEqual(duplicate, image)
  assert.deepEqual(api.queueOriginalNewspaper(image, 0, false), image)
  const history = api.queueOriginalNewspaper(image, 1010, false)
  assert.equal(history.count, 6)
  assert.equal(history.slots[5], 1010)
  const generic = api.queueOriginalNewspaper(initial, 5000, false)
  assert.equal(generic.count, 6)
  assert.equal(generic.slots[5], 5000)
})
test('full queue appends replace slot24 and priority insertion shifts the whole pending tail', () => {
  let image = api.freshOriginalNewspaperQueue()
  for (let i = 0; i < 20; i++) image = api.queueOriginalNewspaper(image, 1000 + i, false)
  const before = image,
    appended = api.queueOriginalNewspaper(image, 1200, false),
    priority = api.queueOriginalNewspaper(image, 1300, true)
  assert.equal(appended.count, 25)
  assert.equal(appended.slots[24], 1200)
  assert.deepEqual(appended.slots.slice(0, 24), before.slots.slice(0, 24))
  assert.equal(priority.count, 25)
  assert.deepEqual(priority.slots.slice(0, 5), before.slots.slice(0, 5))
  assert.equal(priority.slots[5], 1300)
  assert.deepEqual(priority.slots.slice(6), before.slots.slice(5, 24))
  assert.equal(before.slots[24], 1019)
})
test('codec refuses getters proxies sparse slots and malformed count without running suppliers', () => {
  let touched = 0
  const supplier = new Proxy(
      {},
      {
        get() {
          touched++
          throw Error('supplier')
        },
        ownKeys() {
          touched++
          throw Error('keys')
        },
      },
    ),
    getter = { ...api.freshOriginalNewspaperQueue() },
    hole = { ...api.freshOriginalNewspaperQueue(), slots: [...api.freshOriginalNewspaperQueue().slots] }
  Object.defineProperty(getter, 'slots', {
    enumerable: true,
    get() {
      touched++
      throw Error('getter')
    },
  })
  delete hole.slots[2]
  for (const value of [
    supplier,
    getter,
    hole,
    { ...api.freshOriginalNewspaperQueue(), count: 4 },
    { ...api.freshOriginalNewspaperQueue(), count: 26 },
    { ...api.freshOriginalNewspaperQueue(), slots: supplier },
    { ...api.freshOriginalNewspaperQueue(), slots: Array(25).fill(NaN) },
  ])
    assert.throws(() => api.readOriginalNewspaperQueue(value))
  assert.equal(touched, 0)
})
function fixture(
  definition?: any,
  options: {
    noQueue?: boolean
    queue?: (id: number, priority: boolean, draft: ScriptTransactionDraft) => unknown
  } = {},
) {
  const campaign = new api.Campaign({
    contentIdentity: 'a'.repeat(64),
    statePolicy: 'world-module-shared-v1',
    difficulty: 1,
    storyState: 0,
    quests: [{ id: 1000, experience: 0, alignmentAdjustment: 0 }],
    players: [{ id: 'pc', alignment: 0, skills: Array(12).fill(0) }],
    rumorIds: [],
    areas: [],
  })
  let handler: (ctx: ServerScriptContext) => void = () => {}
  const script = definition ?? {
    id: 'owned:news',
    name: 'Owned news',
    realm: 'server',
    entryPoints: {
      0(ctx: ServerScriptContext) {
        handler(ctx)
        return api.flow.runDefault()
      },
    },
  }
  const engine = new api.Engine({
    host: {
      getObject: (id: string) => ({ id, type: 'Pc', mapId: 'owned' }),
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft: (draft: ScriptTransactionDraft) => campaign.finalizeDraft(draft),
      campaign: options.noQueue
        ? {}
        : {
            queueNewspaper:
              options.queue ??
              ((id: number, priority: boolean, draft: ScriptTransactionDraft) =>
                campaign.queueNewspaper(id, priority, draft)),
          },
    },
    resolver: { contentIdentity: 'owned-news', resolve: () => script },
  })
  return {
    engine,
    campaign,
    prepare(body: typeof handler = () => {}) {
      handler = body
      return engine.prepare({ scriptId: script.id, playerId: 'pc', attacheeId: 'pc' })
    },
  }
}
test('SDK and SCR85 share atomic world state, retain signed operands, and observe same-draft writes', () => {
  const f = fixture(),
    other = fixture()
  try {
    const before = f.campaign.snapshot(),
      tx = f.prepare(ctx => {
        ctx.game.queueNewspaper(1070)
        ctx.game.actions.queueNewspaper(1230, -1)
        ctx.game.queueNewspaper(1190, true)
        assert.equal(f.campaign.newspaperQueue().count, 5)
      })
    tx.commit()
    assert.deepEqual(f.campaign.newspaperQueue().slots.slice(4, 8), [5000, 1190, 1230, 1070])
    assert.equal(other.campaign.newspaperQueue().count, 5)
    tx.rollback()
    assert.deepEqual(f.campaign.snapshot(), before)
  } finally {
    f.engine.dispose()
    other.engine.dispose()
    f.campaign.dispose()
    other.campaign.dispose()
  }
})
test('late faults roll back newspaper state with shared flags RNG and all earlier effects', () => {
  const f = fixture(),
    before = f.engine.snapshot(),
    campaign = f.campaign.snapshot()
  try {
    const tx = f.engine.prepareHostDraft((draft: ScriptTransactionDraft) => {
      draft.random(1, 100)
      f.campaign.queueNewspaper(1040, false, draft)
      draft.enlist({
        apply() {
          throw Error('Owned late newspaper fault')
        },
        rollback() {},
      })
    })
    assert.throws(() => tx.commit(), /Owned late newspaper fault/)
    tx.rollback()
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.campaign.snapshot(), campaign)
    assert.throws(() =>
      f.prepare(ctx => {
        ctx.shared.flag(1).value = 1
        ctx.game.random(1, 100)
        ctx.game.queueNewspaper(NaN)
      }),
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.campaign.snapshot(), campaign)
  } finally {
    f.engine.dispose()
    f.campaign.dispose()
  }
})
test('missing newspaper host reports original row and SCR85 and rolls back prior script writes', () => {
  const f = fixture(undefined, { noQueue: true }),
    before = f.engine.snapshot()
  try {
    assert.throws(
      () =>
        f.prepare(ctx => {
          ctx.shared.flag(1).value = 1
          ctx.game.random(1, 100)
          ctx.at(12)
          ctx.game.queueNewspaper(1070)
        }),
      (e: any) =>
        e.code === 'UNSUPPORTED_OPERATION' &&
        e.source?.scriptId === 'owned:news' &&
        e.source?.line === 12 &&
        e.source?.operation === 'queueNewspaper' &&
        e.source?.opcode === 85,
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.campaign.newspaperQueue().count, 5)
  } finally {
    f.engine.dispose()
    f.campaign.dispose()
  }
})
test('invalid or asynchronous host results poison caught queue calls without committing script state', () => {
  for (const result of [true, 0, Promise.resolve()]) {
    const f = fixture(undefined, { queue: () => result }),
      before = f.engine.snapshot()
    try {
      assert.throws(
        () =>
          f.prepare(ctx => {
            ctx.shared.flag(1).value = 1
            ctx.game.random(1, 100)
            try {
              ctx.game.queueNewspaper(1070)
            } catch {}
          }),
        { code: 'INVALID_EFFECT' },
      )
      assert.deepEqual(f.engine.snapshot(), before)
      assert.equal(f.campaign.newspaperQueue().count, 5)
    } finally {
      f.engine.dispose()
      f.campaign.dispose()
    }
  }
})
test('SDK rejects nonintegral and out-of-range articles and nonboolean priorities but retains signed32 endpoints', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  try {
    for (const article of [NaN, Infinity, 1.5, -0x80000001, 0x80000000]) {
      assert.throws(() =>
        f.prepare(ctx => {
          ctx.shared.flag(1).value = 1
          ctx.game.queueNewspaper(article)
        }),
      )
      assert.deepEqual(f.engine.snapshot(), before)
      assert.equal(f.campaign.newspaperQueue().count, 5)
    }
    for (const priority of [null, 1, 'true']) {
      assert.throws(() => f.prepare(ctx => ctx.game.queueNewspaper(1070, priority as unknown as boolean)))
      assert.equal(f.campaign.newspaperQueue().count, 5)
    }
    const tx = f.prepare(ctx => {
      ctx.game.queueNewspaper(-0x80000000)
      ctx.game.queueNewspaper(0x7fffffff)
    })
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(f.campaign.newspaperQueue().slots.slice(5, 7), [-0x80000000, 0x7fffffff])
  } finally {
    f.engine.dispose()
    f.campaign.dispose()
  }
})
test('campaign checkpoints retain the whole queue and restore it independently of character records', () => {
  const f = fixture(),
    fresh = fixture()
  try {
    const tx = f.prepare(ctx => {
      ctx.game.queueNewspaper(1070)
      ctx.game.queueNewspaper(1230, true)
    })
    tx.commit()
    tx.flushEffects()
    const saved = f.campaign.snapshot()
    assert.equal(saved.version, 2)
    const restored = fresh.campaign.prepareRestore(saved)
    restored.apply()
    assert.deepEqual(fresh.campaign.snapshot(), saved)
    restored.rollback()
    assert.equal(fresh.campaign.newspaperQueue().count, 5)
    const bad = structuredClone(saved)
    bad.newspaperQueue.slots.pop()
    assert.throws(() => fresh.campaign.prepareRestore(bad))
  } finally {
    f.engine.dispose()
    fresh.engine.dispose()
    f.campaign.dispose()
    fresh.campaign.dispose()
  }
})
test('private readable1707 commits flag2315 and its exact three-story queue and skips repeated crossings', {
  skip: !process.env.OPENARCANUM_NEWSPAPER_MANIFEST,
}, () => {
  assert.ok(bridge)
  const f = fixture(bridge)
  try {
    const tx = f.prepare()
    assert.equal(tx.runDefault, false)
    tx.commit()
    tx.flushEffects()
    assert.equal(f.engine.snapshot().shared.flags['arcanum:2315'], 1)
    assert.deepEqual(f.campaign.newspaperQueue().slots.slice(4, 8), [5000, 1190, 1230, 1070])
    const before = f.campaign.snapshot(),
      again = f.prepare()
    again.commit()
    again.flushEffects()
    assert.deepEqual(f.campaign.snapshot(), before)
  } finally {
    f.engine.dispose()
    f.campaign.dispose()
  }
})
