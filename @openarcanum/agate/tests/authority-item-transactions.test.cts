const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as AuthorityItemTransactions} from './server/authority/AuthorityItemTransactions';
    export {readAuthorityItemFinalCandidate,prepareAuthorityProjectileWorldDelivery} from './server/authority/AuthorityItemTransactions';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-item-transaction-contract.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

/** Small authored participants isolate the coordinator's commit/publication
 * contract. Real Manager/ownership/birth integration has its own focused suite. */
function fixture(registrationFailure = false) {
  const originalRegistry = new Map<string, any>([['existing', { id: 'existing' }]]),
    manager = { entities: originalRegistry },
    originalOwnership = { value: 0 },
    originalFirst = { value: 1 },
    originalSecond = { value: 2 },
    state: Record<string, { value: number }> = {
      ownership: originalOwnership,
      first: originalFirst,
      second: originalSecond,
    },
    steps: string[] = [],
    pending = new Set<string>(),
    disposed: string[] = [],
    reports: any[] = [],
    metadata = new Map<string, any>()
  let batches = 0,
    registrationPublications = 0
  const sameRows = (map: Map<string, any>, rows: [string, any][]) => {
    const current = [...map]
    assert.equal(current.length, rows.length, 'registration size must retain its prepared identity')
    assert.ok(
      current.every(([id, entity], index) => id === rows[index][0] && entity === rows[index][1]),
      'registration rows must retain their prepared identities',
    )
  }
  const ownership = {
    bindingMap: { entityManager: manager },
    coordinateItemDraft(_draft: Draft) {
      const before = state.ownership,
        next = { value: before.value + 1 },
        beforeValue = before.value
      const preflight = (after: boolean) => {
        assert.equal(state.ownership, after ? next : before, 'ownership reference was superseded')
        assert.equal(before.value, beforeValue, 'detached ownership source was superseded')
        assert.equal(next.value, beforeValue + 1)
      }
      return {
        preflight,
        apply() {
          preflight(false)
          steps.push('apply:ownership')
          state.ownership = next
        },
        rollback() {
          preflight(true)
          steps.push('rollback:ownership')
          state.ownership = before
        },
      }
    },
    prepareNativeOwnerDraft(_draft: Draft, registry: Map<string, any>) {
      steps.push('prepare:owners')
      assert.ok(registry instanceof Map, 'owner preparation receives the common candidate registry')
    },
    prepareNativeItemDraft(_draft: Draft, registry: Map<string, any>) {
      steps.push('prepare:ownership')
      assert.notEqual(registry, undefined)
    },
    finalizeDraft(_draft: Draft) {
      steps.push('seal:ownership')
    },
  }
  const factory = {
    prepareStagedEntities(allocations: any[]) {
      batches++
      const before = manager.entities,
        after = new Map(before),
        beforeRows = [...before]
      for (const allocation of allocations) {
        assert.equal(after.has(allocation.entity.id), false)
        after.set(allocation.entity.id, allocation.entity)
      }
      const afterRows = [...after]
      let applied = false,
        finished = false
      const preflight = () => {
        assert.equal(finished, false, 'registration is irreversible after publication')
        assert.equal(manager.entities, applied ? after : before, 'registration reference was superseded')
        sameRows(before, beforeRows)
        sameRows(after, afterRows)
      }
      return {
        entities: allocations.map(allocation => allocation.entity),
        entityRegistry: after,
        preflight,
        apply() {
          preflight()
          steps.push('apply:registration')
          manager.entities = after
          applied = true
        },
        rollback() {
          preflight()
          steps.push('rollback:registration')
          manager.entities = before
          applied = false
          finished = true
        },
        publish() {
          preflight()
          steps.push('publish:registration')
          registrationPublications++
          finished = true
          if (registrationFailure) throw Error('registration observer failed')
        },
      }
    },
  }
  const coordinator = new api.AuthorityItemTransactions(ownership, factory)
  const contributor = (name: 'first' | 'second', publication?: () => unknown) => {
    pending.add(name)
    const allocation = {
      entity: { id: `born:${name}` },
      dispose() {
        disposed.push(name)
      },
    }
    return {
      allocations: () => [allocation],
      seal(registration: any) {
        assert.equal(
          registration.entityRegistry.get(allocation.entity.id),
          allocation.entity,
          'every contributor sees the complete common registry',
        )
        const before = state[name],
          beforeValue = before.value,
          next = { value: beforeValue + 10 }
        metadata.set(name, { before, next })
        const preflight = (after: boolean) => {
          assert.equal(state[name], after ? next : before, `${name} metadata reference was superseded`)
          assert.equal(before.value, beforeValue, `${name} detached metadata was superseded`)
          assert.equal(next.value, beforeValue + 10)
        }
        return {
          preflight,
          apply() {
            preflight(false)
            assert.equal(manager.entities, registration.entityRegistry, 'registration precedes metadata')
            steps.push(`apply:${name}`)
            state[name] = next
          },
          rollback() {
            preflight(true)
            steps.push(`rollback:${name}`)
            state[name] = before
          },
        }
      },
      validateCurrent() {
        assert.equal(state[name], metadata.get(name).next)
      },
      publish() {
        steps.push(`publish:${name}`)
        pending.delete(name)
        return publication?.()
      },
      discard() {
        steps.push(`discard:${name}`)
        pending.delete(name)
        if (manager.entities.get(allocation.entity.id) !== allocation.entity) allocation.dispose()
      },
    }
  }
  let lastDraft: Draft | undefined
  const engine = new api.ScriptEngine({
    seed: 123,
    resolver: { contentIdentity: 'owned-item-coordinator-v1', resolve: () => undefined },
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      finalizeDraft: (draft: Draft) => {
        lastDraft = draft
        coordinator.finalizeDraft(draft)
      },
      reportPublicationError: (error: unknown) => reports.push(error),
    },
  })
  const prepare = (...contributors: any[]) =>
    engine.prepareDraft((draft: Draft) => {
      for (const item of contributors) coordinator.contribute(draft, item)
    })
  return {
    coordinator,
    manager,
    state,
    steps,
    pending,
    disposed,
    reports,
    metadata,
    engine,
    contributor,
    prepare,
    originalRegistry,
    originalOwnership,
    originalFirst,
    originalSecond,
    draft: () => lastDraft!,
    batches: () => batches,
    registrationPublications: () => registrationPublications,
  }
}

test('sealed candidate capability exposes only the common registry through prepare, apply and publication', () => {
  const f = fixture(),
    tx = f.prepare(f.contributor('first'), f.contributor('second')),
    token = f.coordinator.finalCandidate(f.draft())
  const before = api.readAuthorityItemFinalCandidate(token, f.coordinator)
  assert.equal(before.phase, 'prepared')
  assert.equal(before.entityRegistry.size, 3)
  assert.equal(before.entityRegistry === f.manager.entities, false)
  assert.equal(Object.isFrozen(token), true)
  assert.throws(() => api.readAuthorityItemFinalCandidate({ ...token }, f.coordinator), /unreviewed/)
  assert.throws(() => api.readAuthorityItemFinalCandidate(token, fixture().coordinator), /unreviewed/)
  tx.commit()
  const applied = api.readAuthorityItemFinalCandidate(token, f.coordinator)
  assert.equal(applied.phase, 'applied')
  assert.equal(applied.entityRegistry === f.manager.entities, true)
  tx.flushEffects()
  const published = api.readAuthorityItemFinalCandidate(token, f.coordinator)
  assert.equal(published.phase, 'published')
  assert.equal(published.entityRegistry === f.manager.entities, true)
})
test('candidate aliases, registry mutation and rolled back scopes cannot attest final allocations', () => {
  const f = fixture(),
    tx = f.prepare(f.contributor('first')),
    token = f.coordinator.finalCandidate(f.draft()),
    view = api.readAuthorityItemFinalCandidate(token, f.coordinator)
  view.entityRegistry.set('forged', { id: 'forged' })
  assert.throws(() => api.readAuthorityItemFinalCandidate(token, f.coordinator), /superseded/)
  view.entityRegistry.delete('forged')
  tx.rollback()
  assert.throws(() => api.readAuthorityItemFinalCandidate(token, f.coordinator), /expired/)
})

test('registration and contributor publication faults cannot skip later cleanup or replay committed state', () => {
  const f = fixture(true),
    first = f.contributor('first', () => {
      throw Error('first delivery failed')
    }),
    second = f.contributor('second')
  const tx = f.prepare(first, second)
  tx.commit()
  const saved = f.engine.snapshot(),
    registry = f.manager.entities,
    ownership = f.state.ownership
  assert.equal(f.batches(), 1)
  assert.equal(registry.size, 3)
  assert.equal(f.pending.size, 2)
  tx.flushEffects()
  assert.deepEqual(
    f.steps.filter(row => row.startsWith('publish:')),
    ['publish:registration', 'publish:first', 'publish:second'],
  )
  assert.equal(f.pending.size, 0)
  assert.equal(f.registrationPublications(), 1)
  assert.equal(tx.publicationErrors.length, 1)
  assert.match(tx.publicationErrors[0].message, /publication failed in 2 actions/)
  assert.equal(f.reports.length, 1)
  assert.equal(f.manager.entities, registry)
  assert.equal(f.state.ownership, ownership)
  assert.deepEqual(f.engine.snapshot(), saved)
  assert.deepEqual(f.disposed, [])
  tx.flushEffects()
  assert.equal(f.registrationPublications(), 1, 'publication faults never make delivery replayable')
  assert.throws(() => tx.rollback(), /Published script effects cannot be rolled back/)
  assert.equal(f.manager.entities, registry)
  assert.deepEqual(f.engine.snapshot(), saved)
})

test('an asynchronous publication is consumed, reported and followed by remaining contributor publication', async () => {
  const f = fixture(),
    tx = f.prepare(
      f.contributor('first', () => Promise.reject(Error('async delivery failed'))),
      f.contributor('second'),
    )
  tx.commit()
  tx.flushEffects()
  await Promise.resolve()
  assert.deepEqual(
    f.steps.filter(row => row.startsWith('publish:')),
    ['publish:registration', 'publish:first', 'publish:second'],
  )
  assert.equal(f.pending.size, 0)
  assert.equal(tx.publicationErrors.length, 1)
  assert.match(tx.publicationErrors[0].message, /publication failed in 1 actions/)
  assert.deepEqual(f.disposed, [])
})

test('async contributor preflight, allocation and seal failures discard all unpublished resources', async () => {
  for (const phase of ['preflight', 'allocations', 'seal'] as const) {
    const f = fixture(),
      first: any = f.contributor('first'),
      second = f.contributor('second'),
      saved = f.engine.snapshot()
    first[phase] = () => Promise.reject(Error(`async ${phase}`))
    assert.throws(() => f.prepare(first, second), /contributors must finish synchronously/)
    await Promise.resolve()
    assert.equal(f.manager.entities, f.originalRegistry)
    assert.equal(f.state.ownership, f.originalOwnership)
    assert.equal(f.state.first, f.originalFirst)
    assert.equal(f.state.second, f.originalSecond)
    assert.deepEqual(f.engine.snapshot(), saved)
    assert.equal(f.pending.size, 0)
    assert.deepEqual([...f.disposed].sort(), ['first', 'second'])
    assert.equal(f.registrationPublications(), 0)
    assert.ok(!f.steps.some(row => row.startsWith('apply:') || row.startsWith('publish:')))
  }
})

test('a stale metadata member blocks the entire rollback before any registered or owned state rewinds', () => {
  const f = fixture(),
    tx = f.prepare(f.contributor('first'), f.contributor('second'))
  tx.commit()
  const saved = f.engine.snapshot(),
    registry = f.manager.entities,
    ownership = f.state.ownership,
    first = f.state.first,
    second = f.state.second,
    newer = { value: 500 }
  f.state.second = newer
  assert.throws(() => tx.rollback(), /second metadata reference was superseded/)
  assert.equal(f.manager.entities, registry)
  assert.equal(f.state.ownership, ownership)
  assert.equal(f.state.first, first)
  assert.equal(f.state.second, newer)
  assert.deepEqual(f.engine.snapshot(), saved)
  assert.ok(!f.steps.some(row => row.startsWith('rollback:')))
  assert.deepEqual(f.disposed, [])
  f.state.second = second
  tx.rollback()
  assert.deepEqual(
    f.steps.filter(row => row.startsWith('rollback:')),
    ['rollback:second', 'rollback:first', 'rollback:ownership', 'rollback:registration'],
  )
  assert.equal(f.manager.entities, f.originalRegistry)
  assert.equal(f.state.ownership, f.originalOwnership)
  assert.equal(f.state.first, f.originalFirst)
  assert.equal(f.state.second, f.originalSecond)
  assert.deepEqual([...f.disposed].sort(), ['first', 'second'])
  assert.equal(f.pending.size, 0)
})

test('deferred Native allocations require an actual World grant before engine ownership factory or candidate suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('unexpected allocation delivery supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('unexpected allocation delivery supplier')
      },
    },
  )
  const owner = new api.AuthorityItemTransactions(supplier, supplier)
  assert.throws(() => api.prepareAuthorityProjectileWorldDelivery(owner, {}, supplier, supplier, supplier))
  assert.throws(() =>
    api.prepareAuthorityProjectileWorldDelivery(Object.create(owner), supplier, supplier, supplier, supplier),
  )
  assert.equal(calls, 0)
})
