// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine Manager/item births/source facets/references/ScriptDraft/resources.
// Geometry/AP/notifications below are controlled owned backend services; these
// tests do not claim original-pc64/NPC82-68 resource or world ray parity.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { originalSpellCastingWorld, commit, prepareRestore, consumedRun } =
  require('./fixtures/original-spell-casting-world.cts') as import('./fixtures/original-spell-casting-world.cts').OriginalSpellCastingWorldFixtures
const { createSpellEyeCandyFixture } =
  require('./fixtures/original-spell-eye-candy.cts') as import('./fixtures/original-spell-eye-candy.cts').SpellEyeCandyFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const entry = `export {default as Casting,readAuthorityOriginalSpellCastingAnimationClock,readAuthorityOriginalSpellCastingEmptyClock,readAuthorityOriginalCastingSourceGoalSlot,notifyAuthorityOriginalCastingInventoryChanged} from './server/authority/AuthorityOriginalSpellCasting';
    export {loadOriginalSpellGoalContent} from './server/authority/OriginalSpellGoalContent';
    export {loadOriginalSpellEyeCandyContent} from './server/authority/OriginalSpellEyeCandyContent';
    export {default as OriginalMerchantInventoryHost,readOriginalItemSpellSource} from './server/authority/OriginalMerchantInventoryHost';
    export * from './server/authority/OriginalMerchantInventoryContent'; export * from './server/authority/OriginalGenerators';
    export * from './server/authority/OriginalInventorySources'; export * from './server/authority/OriginalStartup';
    export {originalStartingInventoryEcsItemMatches} from './server/authority/OriginalStartingInventoryEcs';
    export * from './server/authority/OriginalInventoryRecipeContent'; export * from './server/authority/OriginalItemBirthTerrain';
    export * from './server/trade/OriginalInventoryGrid'; export {default as Manager} from './shared/entity/Manager';
    export {default as InventoryOwnership} from './server/authority/InventoryOwnership';
    export {default as AuthorityItemTransactions,readAuthorityItemFinalCandidate} from './server/authority/AuthorityItemTransactions';
    export {default as AuthorityGold} from './server/authority/AuthorityGold'; export {default as AuthorityItemLifecycle} from './server/authority/AuthorityItemLifecycle';
    export {default as AuthorityNpcBirths} from './server/authority/AuthorityNpcBirths'; export {default as AuthorityItemBirths} from './server/authority/AuthorityItemBirths';
    export {default as AuthorityWholeItemTransfer} from './server/authority/AuthorityWholeItemTransfer';
    export {initializeOriginalBirthPrototypes} from './server/authority/OriginalInventoryRecipePrototypes';
    export {default as AuthoritySectorPlacement} from './server/authority/AuthoritySectorPlacement'; export {default as AuthorityScripts} from './server/authority/AuthorityScripts';
    export {default as References} from './server/authority/AuthorityRuntimeReferences'; export * from './server/authority/AuthorityReferenceUniverse';
    export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'; export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit';
    export {default as Runs} from './server/authority/AuthorityOriginalSpellRuns'; export {default as Resources} from './server/authority/AuthorityResources';
    export {default as Progression} from './server/authority/CharacterProgression'; export {parseCombatRules} from './shared/combat/Combat';
    export {loadOriginalItemSpellContent} from './server/authority/OriginalItemSpellContent';
    export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'; export * as social from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts';`
  const output = await build({
    stdin: {
      contents: entry,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-live-spell-casting.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const unsupported = { code: 'UNSUPPORTED_ORIGINAL_SPELL_CASTING' }
function row(bytes: Buffer, index: number, callback: number, yes: number, no = 0x90000000, params = [0, -1, -1]) {
  const o = 32 + index * 32
  bytes.writeUInt32LE(callback, o)
  params.forEach((v, i) => bytes.writeInt32LE(v, o + 4 + i * 4))
  bytes.writeUInt32LE(no, o + 16)
  bytes.writeUInt32LE(yes, o + 24)
}
async function goals() {
  const f = Buffer.alloc(512),
    o = Buffer.alloc(512)
  f.writeInt32LE(3)
  f.writeInt32LE(3, 4)
  f.writeInt32LE(1, 8)
  row(f, 0, 0x429b50, 2, 0x90000000, [0, 1, -1])
  row(f, 1, 0x429bc0, 3, 0x90000000, [0, 1, -1])
  row(f, 2, 0x4246c0, 0x7000001b, 0x90000000, [-1, -1, -1])
  o.writeInt32LE(3)
  o.writeInt32LE(4, 4)
  row(o, 0, 0x431320, 2)
  row(o, 1, 0x429f00, 0x90000000, 3, [11, -1, -1])
  row(o, 2, 0x429c80, 0x90000000, 0x90000000, [11, -1, -1])
  row(o, 14, 0x429cd0, 0, 0x90000000, [0, 11, 1])
  return api.loadOriginalSpellGoalContent(
    {
      format: 'openarcanum-original-spell-goals',
      version: 1,
      profile: 'original-item-spell-goals-v1',
      sources: {
        friendly: { path: 'owned/f.bin', sourceEntry: 'Arcanum.exe/005AE7D0-005AE9D0', sha256: hash(f) },
        ordinary: { path: 'owned/o.bin', sourceEntry: 'Arcanum.exe/005A8BD0-005A8DD0', sha256: hash(o) },
      },
    },
    {
      async readBytes(name: string) {
        return name === 'owned/f.bin' ? f : o
      },
    },
  )
}
async function fixture(
  t: import('node:test').TestContext,
  slots?: readonly [number, number, number, number, number],
  options: { emptyClock?: () => unknown } = {},
) {
  const q = await originalSpellCastingWorld(api, t, slots ? { slots } : {}),
    content = await goals(),
    ef = createSpellEyeCandyFixture({ castingEntries: true }),
    eyeCandy = await api.loadOriginalSpellEyeCandyContent(ef.document, ef.reader),
    calls: string[] = [],
    published: string[] = []
  // The shared authored merchant seed deliberately begins Off/Invulnerable
  // (native FLAGS0x404032). This owned combat target explicitly opts into
  // ordinary current eligibility; source prototype/bytes stay unchanged.
  q.target.base.flags.remove(['Off', 'Invulnerable'])
  assert.equal(q.target.base.flags.hasAny(['Off', 'Destroyed', 'Invulnerable']), false)
  let failFx = false,
    allowRange = true,
    failAp = false,
    blockValidation = false,
    fullChecks = 0,
    emptyChecks = 0,
    factsReads = 0
  const publish = (value: string, draft: any) => {
    let applied = false
    draft.enlist({
      apply() {
        applied = true
      },
      rollback() {
        applied = false
      },
      publish() {
        assert.equal(applied, true)
        published.push(value)
      },
    })
  }
  const read = (actor: any, draft: any) => {
    const value = q.resources.readResources(actor.id, draft)
    assert.ok(value)
    return value
  }
  const backend = {
    validate() {
      fullChecks++
      if (blockValidation) throw Error('controlled world retired')
      q.resources.validateCurrent()
    },
    facts(draft: any) {
      factsReads++
      return {
        objectType(actor: any) {
          return actor.base.type === 'Pc' ? 15 : actor.base.type === 'Npc' ? 16 : 9
        },
        objectFlags(actor: any) {
          return (
            (actor.base.flags.has('Destroyed') ? 1 : 0) |
            (actor.base.flags.has('Off') ? 2 : 0) |
            (actor.base.flags.has('ClickThrough') ? 0x800 : 0) |
            (actor.base.flags.has('Inventory') ? 0x1000 : 0) |
            (actor.base.flags.has('Invulnerable') ? 0x400000 : 0)
          )
        },
        objectLocation(actor: any) {
          return { low: actor.base.location.y, high: actor.base.location.x }
        },
        spellFlags() {
          return 0
        },
        critterFlags() {
          return 0
        },
        critterFlags2() {
          return 0
        },
        hitPointDamage(actor: any) {
          const value = read(actor, draft)
          return value.maxHitPoints - value.hitPoints
        },
        isSleeping() {
          return false
        },
        isDead(actor: any) {
          return read(actor, draft).life === 'dead'
        },
      }
    },
    initialTurnAllows() {
      calls.push('initial-turn')
      return true
    },
    initialRangeAllows() {
      calls.push('initial-range')
      return allowRange
    },
    initialRayAllows() {
      calls.push('initial-ray')
      return true
    },
    bypassesInitialTargetPredicate() {
      return true
    },
    isProne() {
      return false
    },
    isConcealed() {
      return false
    },
    spendActionPoints(_actor: any, amount: number) {
      calls.push(`ap:${amount}`)
      return !failAp
    },
    heal(target: any, amount: number, context: any, draft: any) {
      assert.equal(context === q.f.actor, true)
      calls.push(`heal:${amount}`)
      q.resources.healHp(target.id, amount, draft)
    },
    playSpellEyeCandy(_target: any, spell: number, component: number, draft: any) {
      calls.push(`fx:${spell}:${component}`)
      if (failFx) throw Error('controlled late FX fault')
      publish('fx902', draft)
    },
    removeOverlay(_actor: any, kind: number, index: number, draft: any) {
      calls.push(`remove:${kind}:${index}`)
      publish(`remove:${kind}:${index}`, draft)
    },
    removeLight(_actor: any, index: number, draft: any) {
      calls.push(`light:${index}`)
      publish(`light:${index}`, draft)
    },
    notifyRetired(_parent: any, _target: any, id: number, draft: any) {
      calls.push(`retire:${id}`)
      publish(`retire:${id}`, draft)
    },
    turnBased() {
      return false
    },
  }
  if (options.emptyClock)
    Object.defineProperty(backend, 'validateEmptyClock', {
      configurable: true,
      value() {
        emptyChecks++
        if (blockValidation) throw Error('controlled world retired')
        return options.emptyClock!()
      },
    })
  const caster = new api.Casting({
    manager: q.f.manager,
    map: q.f.map,
    player: q.f.actor,
    scripts: q.f.scripts,
    runs: q.runs,
    references: q.references,
    content: q.content,
    goals: content,
    eyeCandy,
    backend,
  })
  const wound = q.resources.snapshot()
  wound.actors.find((actor: any) => actor.id === q.target.id)!.healthDamage = 3
  const prepared = q.resources.prepareRestore(wound, wound.clockMs)
  prepared.preflightApply()
  prepared.apply()
  prepared.publish()
  prepared.discard()
  q.published.length = 0
  const result: any = {
    q,
    caster,
    content,
    eyeCandy,
    calls,
    published,
    backend,
    validationCounts: () => ({ full: fullChecks, empty: emptyChecks, facts: factsReads }),
    start() {
      let outcome: any
      commit(
        q.prepare(draft => {
          outcome = caster.stageItemUsed(q.item, q.target, draft)
          q.consume(draft)
        }),
      )
      return outcome
    },
    pump(elapsed = 5, paused = false) {
      return q.prepare(draft => {
        caster.advance(elapsed, paused, draft)
      })
    },
    failFx(value = true) {
      failFx = value
    },
    allowRange(value: boolean) {
      allowRange = value
    },
    failAp(value = true) {
      failAp = value
    },
    block(value = true) {
      blockValidation = value
    },
  }
  t.after(() => {
    caster.dispose()
    content.dispose()
    eyeCandy.dispose()
    ef.files.clear()
    for (const key of Object.keys(result)) delete result[key]
  })
  return result
}

test('owned casting backends cannot grant the Source goal policy, including a null backend', async t => {
  const f = await fixture(t),
    before = f.caster.snapshot(),
    counts = f.validationCounts()
  for (const backend of [null, f.backend, {}]) {
    assert.throws(() => f.caster.assertSourceGoalPolicy(backend), /Source|source|backend/)
  }
  assert.deepEqual(f.validationCounts(), counts, 'a passive policy check calls no owned backend services')
  assert.deepEqual(f.caster.snapshot(), before)
})
test('passive Source spell-goal queries reject copied and owned controllers before supplied cells or drafts', async t => {
  const f = await fixture(t)
  let reads = 0
  const trap = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('foreign cell')
      },
      getPrototypeOf() {
        reads++
        throw Error('foreign prototype')
      },
    },
  )
  const copied = Object.create(api.Casting.prototype),
    saved = api.Casting.prototype.readSourceGoalSlot
  api.Casting.prototype.readSourceGoalSlot = () => {
    reads++
    throw Error('shadow reader')
  }
  try {
    assert.throws(() => api.readAuthorityOriginalCastingSourceGoalSlot(copied, trap, trap, trap, trap), TypeError)
    assert.throws(
      () => api.readAuthorityOriginalCastingSourceGoalSlot(f.caster, trap, trap, trap, trap),
      /actual unreserved Source/,
    )
  } finally {
    api.Casting.prototype.readSourceGoalSlot = saved
  }
  assert.equal(reads, 0)
})
test('Source spell speed notifications reject copied controllers and fabricated grants before foreign cells or drafts', async t => {
  const f = await fixture(t)
  let reads = 0
  const trap = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('foreign speed input')
      },
      getPrototypeOf() {
        reads++
        throw Error('foreign speed prototype')
      },
    },
  )
  const copied = Object.create(api.Casting.prototype),
    saved = api.Casting.prototype.notifySourceInventoryChanged
  api.Casting.prototype.notifySourceInventoryChanged = () => {
    reads++
    throw Error('shadow speed writer')
  }
  try {
    assert.throws(
      () => api.notifyAuthorityOriginalCastingInventoryChanged(copied, trap, trap, {}, f.q.f.actor, trap, trap),
      TypeError,
    )
    assert.throws(
      () => api.notifyAuthorityOriginalCastingInventoryChanged(f.caster, trap, trap, {}, f.q.f.actor, trap, trap),
      /actual current private inventory speed grant/,
    )
  } finally {
    api.Casting.prototype.notifySourceInventoryChanged = saved
  }
  assert.equal(reads, 0)
})
test('real held source is consumed now while genuine49→1B casting heals and publishes902 only at its later committed pump', async t => {
  const f = await fixture(t),
    { q, caster } = f
  assert.deepEqual(f.start(), { admitted: 1, started: 1, refused: 0 })
  assert.equal(q.f.ownership.itemView(q.item.id)!.destroyed, true)
  assert.equal(caster.hasPending(), true)
  assert.equal(q.runs.snapshot().pool.cells[0].sourceType, -1)
  assert.equal(q.resources.snapshot().actors.find((a: any) => a.id === q.target.id).healthDamage, 3)
  const tx = f.pump()
  assert.equal(f.published.length, 0)
  assert.equal(q.resources.snapshot().actors.find((a: any) => a.id === q.target.id).healthDamage, 3)
  commit(tx)
  assert.equal(caster.hasPending(), false)
  assert.equal(q.runs.snapshot().pool.activeCount, 0)
  assert.equal(q.resources.snapshot().actors.find((a: any) => a.id === q.target.id).healthDamage, 0)
  assert.deepEqual(f.published, ['fx902', 'retire:0'])
  assert.deepEqual(
    f.calls.filter((c: string) => c.startsWith('ap:') || c.startsWith('heal:') || c.startsWith('fx:')),
    ['ap:4', 'heal:20', 'fx:150:2'],
  )
})
test('raw clock2 deadline honors pause and source>4 pump gate without advancing the saved SCR clock', async t => {
  const f = await fixture(t),
    { q, caster } = f
  f.start()
  const scriptClock = q.f.scripts.engine.snapshot().clockMs
  commit(f.pump(1000, true))
  assert.equal(caster.snapshot().goals.clockNative, 0)
  assert.equal(caster.hasPending(), true)
  commit(f.pump(4))
  assert.equal(caster.snapshot().goals.pumpRemainder, 4)
  assert.equal(f.published.length, 0)
  commit(f.pump(1))
  assert.equal(caster.snapshot().goals.clockNative, 40)
  assert.equal(caster.hasPending(), false)
  assert.equal(q.f.scripts.engine.snapshot().clockMs, scriptClock)
})
test('late staged FX fault and later world-apply fault both leave source consumption committed but rewind pending goal/resources atomically', async t => {
  const f = await fixture(t),
    { q, caster } = f
  f.start()
  const before = JSON.stringify({
    casting: caster.snapshot(),
    runs: q.runs.snapshot(),
    resources: q.resources.snapshot(),
  })
  f.failFx()
  assert.throws(() => f.pump(), /controlled late FX fault/)
  assert.equal(
    JSON.stringify({ casting: caster.snapshot(), runs: q.runs.snapshot(), resources: q.resources.snapshot() }),
    before,
  )
  assert.equal(f.published.length, 0)
  f.failFx(false)
  q.fault(true)
  const tx = f.pump()
  assert.throws(() => tx.commit(), /controlled late run failure/)
  q.fault(false)
  assert.equal(
    JSON.stringify({ casting: caster.snapshot(), runs: q.runs.snapshot(), resources: q.resources.snapshot() }),
    before,
  )
  assert.equal(f.published.length, 0)
  commit(f.pump())
  assert.equal(caster.hasPending(), false)
})
test('initial and friendly AP refusals retain their actual consumed-item and orphaned-run prefixes', async t => {
  const a = await fixture(t)
  a.allowRange(false)
  assert.deepEqual(a.start(), { admitted: 0, started: 0, refused: 1 })
  assert.equal(a.caster.hasPending(), false)
  assert.equal(a.q.f.ownership.itemView(a.q.item.id)!.destroyed, true)
  assert.equal(a.published.length, 0)
  const b = await fixture(t)
  b.start()
  b.failAp()
  commit(b.pump())
  assert.equal(b.caster.hasPending(), false)
  assert.equal(
    b.calls.some((s: string) => s.startsWith('heal:')),
    false,
  )
  assert.equal(
    b.q.runs.snapshot().pool.activeCount,
    1,
    'friendly AP refusal occurs before ordinary cleanup; native orphan remains represented',
  )
  const saved = b.caster.snapshot(),
    restore = prepareRestore(b.q, b.q.runs.snapshot()),
    cast = b.caster.prepareRestore(saved, restore.runs)
  restore.apply()
  cast.apply()
  restore.publish()
  cast.publish()
  cast.discard()
  assert.equal(b.caster.hasPending(), false)
  assert.equal(b.q.runs.snapshot().pool.activeCount, 1, 'restored orphan receives no invented Goal')
  commit(b.pump())
  assert.equal(
    b.calls.some((s: string) => s.startsWith('heal:')),
    false,
  )
})
test('multiple source slots share staged damage: first cast heals, later failed target checks cancel without another Heal orFX', async t => {
  const f = await fixture(t, [150, 150, 10000, 10000, 10000])
  assert.equal(f.start().started, 2)
  commit(f.pump())
  assert.equal(f.caster.hasPending(), false)
  assert.equal(f.calls.filter((s: string) => s === 'heal:20').length, 1)
  assert.equal(f.published.filter((s: string) => s === 'fx902').length, 1)
  assert.equal(f.q.runs.snapshot().pool.activeCount, 0)
})
test('foreign genuine drafts and canonical PRO replacement reject before staged gameplay, while disposal revokes pending controller calls', async t => {
  const a = await fixture(t),
    b = await fixture(t)
  a.start()
  assert.throws(() => b.q.prepare(draft => a.caster.advance(5, false, draft)), /draft|world|revoked/)
  const id = String(a.q.target.base.prototype),
    old = a.q.f.manager.prototypes.get(id),
    replacement = b.q.f.manager.prototypes.get(id)
  assert.ok(old && replacement)
  assert.equal(old === replacement, false, 'independent worlds own different genuine canonical allocations')
  // Replace the actual canonical allocation observed by Manager/resources.
  // An arbitrary superprototype insertion is not a component lease change.
  try {
    a.q.f.manager.prototypes.set(id, replacement)
    assert.throws(() => a.pump(), /allocation|component|canonical|binding/)
  } finally {
    a.q.f.manager.prototypes.set(id, old)
  }
  assert.equal(a.published.length, 0)
  assert.equal(a.caster.hasPending(), true)
  a.caster.dispose()
  assert.throws(() => a.pump(), /world disposed/)
})
test('pending same-world restore binds fresh private run and goal keys, publishes after facade reader revocation, then executes once', async t => {
  const f = await fixture(t),
    { q, caster } = f
  f.start()
  const image = caster.snapshot(),
    pool = q.runs.snapshot(),
    refs = q.references.snapshot(),
    resources = q.resources.snapshot()
  commit(f.pump())
  assert.equal(caster.hasPending(), false)
  f.published.length = 0
  const restore = prepareRestore(q, pool, refs, resources),
    cast = caster.prepareRestore(image, restore.runs)
  restore.apply()
  cast.preflightApply!()
  cast.apply()
  restore.publish()
  cast.publish()
  cast.discard()
  assert.equal(caster.hasPending(), true)
  commit(f.pump())
  assert.equal(f.published.filter((s: string) => s === 'fx902').length, 1)
})
test('fresh-controller restore rejects foreign facade candidates, copied receipts and modified goal subjects before applying', async t => {
  const a = await fixture(t),
    b = await fixture(t)
  a.start()
  const image = a.caster.snapshot()
  consumedRun(b.q)
  const restored = prepareRestore(b.q, a.q.runs.snapshot(), a.q.references.snapshot(), a.q.resources.snapshot())
  try {
    assert.throws(() => a.caster.prepareRestore(image, restored.runs), /owner|world|facade/)
    assert.throws(() => b.caster.prepareRestore(image, { ...restored.runs }), /genuine|pending/)
    const bad = structuredClone(image)
    bad.goals.slots[0].objects[0].currentHandle.low++
    assert.throws(() => b.caster.prepareRestore(bad, restored.runs), /subjects/)
    const cast = b.caster.prepareRestore(image, restored.runs)
    restored.apply()
    cast.apply()
    restored.publish()
    cast.publish()
    cast.discard()
    commit(b.pump())
    assert.equal(b.published.filter((s: string) => s === 'fx902').length, 1)
  } catch (error) {
    try {
      restored.rollback()
    } catch {}
    throw error
  }
})
test('empty casting restore still reauthenticates its genuine run candidate after discard or replacement', async t => {
  const f = await fixture(t),
    { q, caster } = f,
    image = caster.snapshot(),
    pool = q.runs.snapshot()
  const discard = (restore: any) => {
    restore.runs.discard()
    restore.references.discard()
    restore.resources.discard()
  }
  const first = prepareRestore(q, pool),
    old = caster.prepareRestore(image, first.runs)
  discard(first)
  assert.throws(() => old.preflightApply!(), /genuine pending spell restore/)
  old.discard()
  const second = prepareRestore(q, pool),
    replaced = caster.prepareRestore(image, second.runs)
  discard(second)
  const latest = prepareRestore(q, pool)
  assert.throws(() => replaced.apply(), /genuine pending spell restore/)
  replaced.discard()
  const current = caster.prepareRestore(image, latest.runs)
  latest.apply()
  current.apply()
  latest.publish()
  current.publish()
  current.discard()
  assert.equal(caster.snapshot().goals.slots.length, 0)
  assert.equal(q.runs.snapshot().pool.activeCount, 0)
})
test('optional empty pumping retains full entry validation without constructing actor facts; generic and active lanes stay full', async t => {
  const idle = await fixture(t, undefined, { emptyClock() {} }),
    before = idle.validationCounts(),
    tx = idle.pump(2)
  assert.equal(idle.validationCounts().full - before.full, 1, 'the public call still performs its full world guard')
  assert.equal(idle.validationCounts().facts, before.facts)
  commit(tx)
  assert.equal(idle.validationCounts().full - before.full, 1)
  assert.equal(idle.validationCounts().facts, before.facts)
  assert.equal(idle.caster.snapshot().goals.pumpRemainder, 2)
  idle.start()
  const active = idle.validationCounts()
  commit(idle.pump(5))
  assert.ok(idle.validationCounts().full > active.full)
  assert.ok(idle.validationCounts().facts > active.facts)
  assert.equal(idle.published.includes('fx902'), true)
  const generic = await fixture(t),
    counts = generic.validationCounts()
  commit(generic.pump(2))
  assert.ok(generic.validationCounts().full - counts.full > 1)
  assert.ok(generic.validationCounts().facts > counts.facts)
})
test('empty clock late rollback and genuine same/fresh restore retain remainder without actor effects', async t => {
  const f = await fixture(t, undefined, { emptyClock() {} }),
    { q, caster } = f
  commit(f.pump(2))
  const saved = caster.snapshot(),
    before = JSON.stringify(saved)
  q.fault()
  assert.throws(() => f.pump(2).commit(), /controlled late run failure/)
  q.fault(false)
  assert.equal(JSON.stringify(caster.snapshot()), before)
  assert.deepEqual(f.calls, [])
  assert.deepEqual(f.published, [])
  const restore = prepareRestore(q, q.runs.snapshot()),
    cast = caster.prepareRestore(saved, restore.runs)
  restore.apply()
  cast.apply()
  restore.publish()
  cast.publish()
  cast.discard()
  commit(f.pump(3))
  assert.deepEqual([caster.snapshot().goals.clockNative, caster.snapshot().goals.pumpRemainder], [40, 0])
  const fresh = await fixture(t, undefined, { emptyClock() {} }),
    candidate = prepareRestore(fresh.q, q.runs.snapshot(), q.references.snapshot(), q.resources.snapshot()),
    clock = fresh.caster.prepareRestore(saved, candidate.runs)
  candidate.apply()
  clock.apply()
  candidate.publish()
  clock.publish()
  clock.discard()
  commit(fresh.pump(3))
  assert.deepEqual([fresh.caster.snapshot().goals.clockNative, fresh.caster.snapshot().goals.pumpRemainder], [40, 0])
  assert.throws(
    () =>
      q.prepare(draft => {
        caster.advance(2, false, draft)
        caster.advance(2, false, draft)
      }),
    /one casting/,
  )
})
test('empty validator refuses real rejected Promises and own thenables, remains captured and rechecks later phases', async t => {
  let value: unknown
  const f = await fixture(t, undefined, { emptyClock: () => value }),
    before = f.caster.snapshot(),
    unhandled: unknown[] = []
  const onUnhandled = (error: unknown) => unhandled.push(error)
  process.on('unhandledRejection', onUnhandled)
  try {
    value = Promise.reject(Error('invalid async empty guard'))
    assert.throws(() => f.pump(), /synchronous void empty-clock/)
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(unhandled, [])
    let reads = 0
    value = Object.defineProperty({}, 'then', {
      get() {
        reads++
        throw Error('then getter must not execute')
      },
    })
    assert.throws(() => f.pump(), /synchronous void empty-clock/)
    assert.equal(reads, 0)
    value = undefined
    Object.defineProperty(f.backend, 'validateEmptyClock', {
      get() {
        throw Error('captured method must not be reread')
      },
    })
    const tx = f.pump(2)
    f.block()
    assert.throws(() => tx.commit(), /controlled world retired/)
    f.block(false)
    assert.deepEqual(f.caster.snapshot(), before)
    commit(f.pump(2))
    assert.equal(f.caster.snapshot().goals.pumpRemainder, 2)
  } finally {
    process.removeListener('unhandledRejection', onUnhandled)
  }
})

test('genuine Salve Casting exposes its committed shared clock while retaining the pending cast and empty-clock refusal', async t => {
  const f = await fixture(t),
    { q, caster } = f,
    read = () => api.readAuthorityOriginalSpellCastingAnimationClock(caster)
  const idle = read()
  assert.deepEqual([idle.clockNative, idle.pumpRemainder], [0, 0])
  assert.equal(Object.isFrozen(idle), true)
  f.start()
  const before = { casting: caster.snapshot(), runs: q.runs.snapshot(), resources: q.resources.snapshot() },
    calls = [...f.calls],
    published = [...f.published],
    counts = f.validationCounts(),
    clock = read()
  assert.deepEqual(clock, idle)
  assert.equal(caster.hasPending(), true)
  assert.throws(() => api.readAuthorityOriginalSpellCastingEmptyClock(caster), /quiescent empty Casting/)
  assert.deepEqual({ casting: caster.snapshot(), runs: q.runs.snapshot(), resources: q.resources.snapshot() }, before)
  assert.deepEqual(f.calls, calls)
  assert.deepEqual(f.published, published)
  assert.equal(f.validationCounts().facts, counts.facts)
  commit(f.pump(1000, true))
  assert.deepEqual(read(), clock, 'paused pumping does not invent an actor-animation clock')
  commit(f.pump(4))
  assert.deepEqual(read(), { ...clock, pumpRemainder: 4 })
  assert.equal(caster.hasPending(), true)
  commit(f.pump(1))
  assert.deepEqual(read(), { ...clock, clockNative: 40, pumpRemainder: 0 })
  assert.equal(caster.hasPending(), false)
  assert.equal(q.resources.snapshot().actors.find((row: any) => row.id === q.target.id).healthDamage, 0)
  assert.equal(
    f.published.filter((value: string) => value === 'fx902').length,
    1,
    'only the real Casting pump executes Salve and publishes its effect',
  )
})

test('shared Casting clock rejects real prepared drafts restore reservations and retired owners without changing the committed timeline', async t => {
  const f = await fixture(t),
    { q, caster } = f,
    read = () => api.readAuthorityOriginalSpellCastingAnimationClock(caster),
    before = read(),
    pending = f.pump(2)
  assert.throws(read, /quiescent Casting/)
  pending.rollback()
  assert.deepEqual(read(), before)
  f.start()
  const saved = caster.snapshot(),
    runs = q.runs.snapshot(),
    refs = q.references.snapshot(),
    resources = q.resources.snapshot(),
    active = read(),
    restore = prepareRestore(q, runs, refs, resources),
    cast = caster.prepareRestore(saved, restore.runs)
  assert.throws(read, /quiescent Casting/)
  cast.discard()
  restore.rollback()
  assert.deepEqual(read(), active)
  assert.equal(caster.hasPending(), true)
  f.block()
  assert.throws(read, /controlled world retired/)
  f.block(false)
  assert.deepEqual(read(), active)
  caster.dispose()
  assert.throws(read, /world disposed/)
})
