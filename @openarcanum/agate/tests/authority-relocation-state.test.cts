// SPDX-License-Identifier: GPL-3.0-or-later
// Bounded owned state participants only. Real Manager/placement integration is
// exercised by the server travel tests, not claimed by these coordinator cases.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof import('../dist-types/server/authority/AuthorityRelocationState')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/AuthorityRelocationState';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-relocation-state.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  const from = { id: 'Origin' },
    to = { id: 'Destination' },
    actor = (id: string, type: string) => ({
      id,
      sourcePath: id,
      map: from,
      base: { type, location: { x: 2, y: 3 } },
      wet: false,
    })
  const pc = actor('pc', 'Pc'),
    one = actor('one', 'Npc'),
    two = actor('two', 'Npc'),
    log: string[] = [],
    state = { discovered: false }
  const rows = [
    { entity: pc, destination: to, position: [12, 13] },
    { entity: one, destination: to, position: [14, 15] },
    { entity: two, destination: to, position: [16, 17] },
  ]
  const children: any[] = []
  const participant = (name: string, read: () => boolean, write: (value: boolean) => void) => {
    const before = read()
    let phase = 'prepared'
    const child = {
      apply() {
        assert.equal(phase, 'prepared')
        log.push('apply:' + name)
        write(true)
        phase = 'applied'
      },
      preflightRollback() {
        log.push('preflight:' + name)
        assert.equal(phase, 'applied')
      },
      rollback() {
        log.push('rollback:' + name)
        assert.equal(phase, 'applied')
        write(before)
        phase = 'finished'
      },
      discard() {
        log.push('discard:' + name)
      },
    }
    children.push(child)
    return child
  }
  const terrain = {
    prepareRefresh(entity: any, position: readonly [number, number]) {
      log.push('prepare:terrain:' + entity.id)
      assert.equal(entity.map === to, true)
      assert.deepEqual([entity.base.location.x, entity.base.location.y], [...position])
      return {
        ...participant(
          'terrain:' + entity.id,
          () => entity.wet,
          value => (entity.wet = value),
        ),
        changed: true,
      }
    },
  }
  const townmaps = {
    prepareRefresh(entity: any, position: readonly [number, number]) {
      log.push('prepare:townmap')
      assert.equal(entity === pc, true)
      assert.equal(
        rows.every(row => row.entity.wet),
        true,
      )
      assert.deepEqual([pc.base.location.x, pc.base.location.y], [...position])
      return {
        ...participant(
          'townmap',
          () => state.discovered,
          value => (state.discovered = value),
        ),
        changed: true,
      }
    },
  }
  const place = () => {
    for (const row of rows) {
      row.entity.map = row.destination
      row.entity.base.location.x = row.position[0]!
      row.entity.base.location.y = row.position[1]!
    }
  }
  const prepare = (services: any = { player: pc, terrain, townmaps }, input: any = rows) =>
    api.prepareAuthorityRelocationState(input, services)
  return { from, to, pc, one, two, rows, log, state, children, terrain, townmaps, place, prepare }
}
test('changed terrain applies in row order before controlled-PC townmap, and reverse rollback keeps destination pose', () => {
  const f = fixture(),
    pending = f.prepare()
  assert.deepEqual(f.log, [])
  f.place()
  pending.apply()
  assert.deepEqual(f.log, [
    'prepare:terrain:pc',
    'apply:terrain:pc',
    'prepare:terrain:one',
    'apply:terrain:one',
    'prepare:terrain:two',
    'apply:terrain:two',
    'prepare:townmap',
    'apply:townmap',
  ])
  assert.equal(f.pc.wet && f.one.wet && f.two.wet && f.state.discovered, true)
  f.log.length = 0
  pending.rollback()
  assert.deepEqual(f.log.slice(0, 8), [
    'preflight:terrain:pc',
    'preflight:terrain:one',
    'preflight:terrain:two',
    'preflight:townmap',
    'rollback:townmap',
    'rollback:terrain:two',
    'rollback:terrain:one',
    'rollback:terrain:pc',
  ])
  assert.equal(f.pc.wet || f.one.wet || f.two.wet || f.state.discovered, false)
  assert.equal(
    f.rows.every(row => row.entity.map === f.to),
    true,
  )
  assert.deepEqual([f.pc.base.location.x, f.pc.base.location.y], [12, 13])
  assert.throws(() => pending.apply(), /not pending/)
})
test('preparation copies row destinations and coordinates, while exact no-op rows perform no source queries', () => {
  const f = fixture(),
    input = [...f.rows],
    pending = f.prepare(undefined, input),
    original = f.rows.map(row => ({ entity: row.entity, destination: row.destination, position: [...row.position] }))
  input[0] = { entity: f.two, destination: f.from, position: [90, 91] }
  f.rows[0]!.position[0] = 99
  for (const row of original) {
    row.entity.map = row.destination
    row.entity.base.location.x = row.position[0]!
    row.entity.base.location.y = row.position[1]!
  }
  // The townmap stub examines all actors, not the later changed input arrays.
  pending.apply()
  assert.deepEqual([f.pc.base.location.x, f.pc.base.location.y], [12, 13])
  pending.rollback()
  const g = fixture(),
    noop = g.rows.map(row => ({ entity: row.entity, destination: g.from, position: [2, 3] })),
    quiet = g.prepare(undefined, noop)
  quiet.apply()
  quiet.rollback()
  assert.deepEqual(g.log, [])
})
test('same coordinates on a different map are changed, and NPC-only relocation does not discover the PC', () => {
  const f = fixture(),
    row = { entity: f.one, destination: f.to, position: [2, 3] },
    pending = f.prepare(
      {
        player: f.pc,
        terrain: f.terrain,
        townmaps: {
          prepareRefresh() {
            throw Error('unexpected PC query')
          },
        },
      },
      [row],
    )
  f.one.map = f.to
  pending.apply()
  assert.deepEqual(f.log, ['prepare:terrain:one', 'apply:terrain:one'])
  pending.rollback()
  assert.equal(f.one.wet, false)
})
test('later child preparation failure preflights and reverses prior terrain without replacing the original error', () => {
  const f = fixture(),
    original = Error('missing destination coverage'),
    terrain = {
      prepareRefresh(entity: any, position: readonly [number, number]) {
        if (entity === f.two) throw original
        return f.terrain.prepareRefresh(entity, position)
      },
    }
  const pending = f.prepare({ player: f.pc, terrain, townmaps: f.townmaps })
  f.place()
  assert.throws(
    () => pending.apply(),
    error => error === original,
  )
  assert.equal(f.pc.wet || f.one.wet || f.two.wet || f.state.discovered, false)
  assert.deepEqual(
    f.log.filter(row => row.startsWith('rollback:')),
    ['rollback:terrain:one', 'rollback:terrain:pc'],
  )
  assert.equal(f.log.includes('prepare:townmap'), false)
  assert.throws(() => pending.apply(), /not pending/)
  pending.preflightRollback?.()
  pending.rollback()
})
test('a child apply failure discards that prepared child and reverses already committed terrain', () => {
  const f = fixture(),
    original = Error('townmap apply failed'),
    townmaps = {
      prepareRefresh() {
        return {
          changed: true,
          apply() {
            throw original
          },
          rollback() {
            throw Error('unapplied child rollback')
          },
          discard() {
            f.log.push('discard:failed-townmap')
          },
        }
      },
    }
  const pending = f.prepare({ player: f.pc, terrain: f.terrain, townmaps })
  f.place()
  assert.throws(
    () => pending.apply(),
    error => error === original,
  )
  assert.equal(f.pc.wet || f.one.wet || f.two.wet, false)
  assert.equal(f.log.includes('discard:failed-townmap'), true)
  assert.deepEqual(
    f.log.filter(row => row.startsWith('rollback:')),
    ['rollback:terrain:two', 'rollback:terrain:one', 'rollback:terrain:pc'],
  )
})
test('all applied children preflight before any undo, and a preflight fault leaves every value intact', () => {
  // The service returns copied child objects. Capture the actually returned
  // participant explicitly in this case so the guard fault reaches the wrapper.
  const g = fixture(),
    fault = Error('superseded wet state'),
    terrain = {
      prepareRefresh(entity: any, position: readonly [number, number]) {
        const child = g.terrain.prepareRefresh(entity, position)
        if (entity === g.one)
          child.preflightRollback = () => {
            g.log.push('preflight:fault')
            throw fault
          }
        return child
      },
    },
    guarded = g.prepare({ player: g.pc, terrain, townmaps: g.townmaps })
  g.place()
  guarded.apply()
  g.log.length = 0
  assert.throws(
    () => guarded.rollback(),
    error => error === fault,
  )
  assert.deepEqual(g.log, ['preflight:terrain:pc', 'preflight:fault', 'preflight:terrain:two', 'preflight:townmap'])
  assert.equal(g.pc.wet && g.one.wet && g.two.wet && g.state.discovered, true)
  const before = [...g.log]
  assert.throws(
    () => guarded.preflightRollback?.(),
    error => error === fault,
  )
  assert.throws(
    () => guarded.rollback(),
    error => error === fault,
  )
  assert.deepEqual(g.log, before, 'a failed preflight stays failed without another cleanup attempt')
})
test('cleanup faults retain the triggering error and every rollback error', () => {
  const f = fixture(),
    original = Error('townmap failure'),
    undo = Error('wet rollback failure'),
    terrain = {
      prepareRefresh(entity: any, position: readonly [number, number]) {
        const child = f.terrain.prepareRefresh(entity, position)
        if (entity === f.one)
          child.rollback = () => {
            f.log.push('rollback:failed-one')
            throw undo
          }
        return child
      },
    },
    pending = f.prepare({
      player: f.pc,
      terrain,
      townmaps: {
        prepareRefresh() {
          throw original
        },
      },
    })
  f.place()
  let failure: unknown
  assert.throws(
    () => pending.apply(),
    error => {
      failure = error
      return (
        error instanceof AggregateError &&
        error.cause === original &&
        error.errors.includes(original) &&
        error.errors.includes(undo)
      )
    },
  )
  assert.equal(f.pc.wet, false)
  assert.equal(f.two.wet, false)
  assert.equal(f.one.wet, true)
  assert.equal(f.log.includes('rollback:terrain:pc'), true)
  const before = [...f.log]
  assert.throws(
    () => pending.preflightRollback?.(),
    error => error === failure,
  )
  assert.throws(
    () => pending.rollback(),
    error => error === failure,
  )
  assert.deepEqual(f.log, before)
})
test('a composed travel catch cannot undo physical placement after relocation cleanup faulted', () => {
  const f = fixture(),
    original = Error('townmap unavailable'),
    undo = Error('terrain undo unavailable'),
    terrain = {
      prepareRefresh(entity: any, position: readonly [number, number]) {
        const child = f.terrain.prepareRefresh(entity, position)
        if (entity === f.one)
          child.rollback = () => {
            throw undo
          }
        return child
      },
    },
    pending = f.prepare({
      player: f.pc,
      terrain,
      townmaps: {
        prepareRefresh() {
          throw original
        },
      },
    })
  let physicalUndo = false,
    trigger: unknown
  const travelApply = () => {
    f.place()
    try {
      pending.apply()
    } catch (error) {
      trigger = error
      pending.rollback()
      physicalUndo = true
      for (const row of f.rows) {
        row.entity.map = f.from
        row.entity.base.location.x = 2
        row.entity.base.location.y = 3
      }
      throw error
    }
  }
  assert.throws(
    travelApply,
    error =>
      error === trigger &&
      error instanceof AggregateError &&
      error.errors.includes(original) &&
      error.errors.includes(undo),
  )
  assert.equal(physicalUndo, false)
  assert.equal(
    f.rows.every(row => row.entity.map === f.to),
    true,
  )
  assert.deepEqual([f.one.base.location.x, f.one.base.location.y], [14, 15])
  assert.equal(f.one.wet, true)
})
test('failed discard remains a blocking cleanup fault even after every applied value was restored', () => {
  const f = fixture(),
    original = Error('townmap apply rejected'),
    resource = Error('townmap resource discard failed'),
    pending = f.prepare({
      player: f.pc,
      terrain: f.terrain,
      townmaps: {
        prepareRefresh() {
          return {
            changed: true,
            apply() {
              throw original
            },
            rollback() {
              throw Error('unapplied rollback')
            },
            discard() {
              throw resource
            },
          }
        },
      },
    })
  f.place()
  let failure: unknown
  assert.throws(
    () => pending.apply(),
    error => {
      failure = error
      return error instanceof AggregateError && error.cause === original && error.errors.includes(resource)
    },
  )
  assert.equal(f.pc.wet || f.one.wet || f.two.wet || f.state.discovered, false)
  assert.throws(
    () => pending.preflightRollback?.(),
    error => error === failure,
  )
  assert.throws(
    () => pending.rollback(),
    error => error === failure,
  )
  assert.throws(
    () => pending.discard?.(),
    error => error === failure,
  )
})
test('an explicit rollback undo fault is sticky and preserves the remaining applied child', () => {
  const f = fixture(),
    undo = Error('explicit terrain undo failed'),
    terrain = {
      prepareRefresh(entity: any, position: readonly [number, number]) {
        const child = f.terrain.prepareRefresh(entity, position)
        if (entity === f.one)
          child.rollback = () => {
            throw undo
          }
        return child
      },
    },
    pending = f.prepare({ player: f.pc, terrain, townmaps: f.townmaps })
  f.place()
  pending.apply()
  let failure: unknown
  assert.throws(
    () => pending.rollback(),
    error => {
      failure = error
      return error instanceof AggregateError && error.errors.includes(undo)
    },
  )
  assert.equal(f.one.wet, true)
  assert.equal(f.pc.wet || f.two.wet || f.state.discovered, false)
  assert.throws(
    () => pending.preflightRollback?.(),
    error => error === failure,
  )
  assert.throws(
    () => pending.rollback(),
    error => error === failure,
  )
})
test('stale base, pose, identity, service or actual destination rejects before queries and rollback checks destination first', () => {
  for (const tamper of [
    (f: ReturnType<typeof fixture>) => (f.pc.base = { ...f.pc.base }),
    (f: ReturnType<typeof fixture>) => (f.pc.base.location = { x: 12, y: 13 }),
    (f: ReturnType<typeof fixture>) => (f.pc.id = 'other'),
    (f: ReturnType<typeof fixture>) => (f.pc.map = f.from),
    (f: ReturnType<typeof fixture>) => (f.pc.base.location.x = 18),
    (f: ReturnType<typeof fixture>) =>
      (f.terrain.prepareRefresh = () => {
        throw Error('new service must not run')
      }),
  ]) {
    const f = fixture(),
      pending = f.prepare()
    f.place()
    tamper(f)
    assert.throws(() => pending.apply(), /superseded/)
    assert.deepEqual(f.log, [])
  }
  const f = fixture(),
    pending = f.prepare()
  f.place()
  pending.apply()
  f.log.length = 0
  f.pc.map = f.from
  assert.throws(() => pending.rollback(), /destination pose/)
  assert.deepEqual(f.log, [])
  assert.equal(f.pc.wet && f.state.discovered, true)
})
test('discard and duplicate admission are single-use without refreshing state', () => {
  const f = fixture(),
    pending = f.prepare()
  pending.discard?.()
  f.place()
  assert.throws(() => pending.apply(), /not pending/)
  assert.deepEqual(f.log, [])
  const g = fixture()
  assert.throws(() => g.prepare(undefined, [g.rows[0], g.rows[0]]), /duplicate/)
  assert.throws(() => g.prepare(undefined, []), /bounded/)
  assert.throws(() => g.prepare(undefined, [{ ...g.rows[0], position: [0, 0, 0] }]), /point/)
  const canceled = g.prepare()
  canceled.rollback()
  assert.throws(() => canceled.apply(), /not pending/)
  assert.deepEqual(g.log, [])
})
