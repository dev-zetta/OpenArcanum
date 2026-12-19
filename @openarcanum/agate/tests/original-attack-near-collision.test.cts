// SPDX-License-Identifier: GPL-3.0-or-later
// Owned native collision controls. No Source writer or test capability mint.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './@openarcanum/agate/src/server/combat/OriginalAttackNearCollision'",
          "export * from './@openarcanum/agate/src/server/authority/OriginalActorCollision'",
          "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './@openarcanum/agate/src/shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'original-attack-near-collision-controls.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture(initial = 0x2000) {
  const events: any[] = [],
    state = {
      flags: initial,
      terrain: 0,
      traversal: { status: 0, hasBlocker: false, blockerClass: null as number | null },
    },
    host: any = {
      guard: <T,>(body: () => T) => body(),
      collisionFlags: () => {
        events.push('collisionFlags')
        return 3
      },
      terrainBlocked: () => {
        events.push('terrain')
        return state.terrain
      },
      targetFlags: () => {
        events.push('targetFlags')
        return state.flags
      },
      setTargetNoBlock: () => {
        events.push('set')
        state.flags |= 0x400
      },
      clearTargetNoBlock: () => {
        events.push('clear')
        state.flags &= ~0x400
      },
      traverse: (flags: number) => {
        events.push(['traverse', flags, state.flags])
        return state.traversal
      },
    }
  return { host, state, events }
}
test('native425840 skips target flags on blocked terrain and preserves an existing NoBlock bit', () => {
  const f = fixture()
  f.state.terrain = 1
  assert.equal(api.originalAttackNearCollision(f.host), 1)
  assert.deepEqual(f.events, ['collisionFlags', 'terrain'])
  assert.equal(f.state.flags, 0x2000)
  const g = fixture(0x2400)
  assert.equal(api.originalAttackNearCollision(g.host), 0)
  assert.deepEqual(g.events, ['collisionFlags', 'terrain', 'targetFlags', ['traverse', 3, 0x2400]])
  assert.equal(g.state.flags, 0x2400)
})
test('native425840 runs real43FDC0 allowing a living target while rejecting a Wall and ignoring target Scenery NoBlock', () => {
  const mover = {},
    target = {},
    wall = {},
    at = { low: 10, high: 20 },
    next = { low: 11, high: 20 }
  for (const kind of ['critter', 'wall', 'scenery']) {
    const f = fixture(),
      leases = new Map<object, readonly object[]>()
    let queries = 0
    const host: any = {
      queryLocation: (_at: any, mask: number) => {
        const q = {}
        queries++
        leases.set(q, mask === 3 && kind === 'wall' ? [wall] : mask === 0x3801f ? [target] : [])
        return q
      },
      handles: (q: object) => leases.get(q),
      cleanupQuery: (q: object) => assert.equal(leases.delete(q), true),
      objectType: (h: object) => (h === wall ? 0 : kind === 'critter' ? 15 : 3),
      currentArt: () => 0x10001800,
      artRotation: () => 3,
      wallPiece: () => 0,
      spellFlags: () => 0,
      objectFlags: (h: object) => {
        assert.equal(h === target, true)
        return f.state.flags
      },
      isDead: (h: object) => {
        assert.equal(h === target, true)
        return false
      },
      locationInDirection: () => next,
      portalDamage() {
        throw Error('unexpected Portal')
      },
      portalOpen() {
        throw Error('unexpected Portal')
      },
      portalBlocks() {
        throw Error('unexpected Portal')
      },
      leader() {
        throw Error('unexpected leader')
      },
      restrictionMode() {
        throw Error('unexpected restriction')
      },
      pcLedRestriction() {
        throw Error('unexpected restriction')
      },
      hasGoal() {
        throw Error('unexpected goal')
      },
    }
    f.host.traverse = (flags: number) => {
      assert.equal(f.state.flags, 0x2400)
      const r = api.originalActorCollisionTraversal({ mover, location: at, rotation: 3, flags }, host)
      return { status: r.status, hasBlocker: r.blocker !== null, blockerClass: r.blockerClass }
    }
    assert.equal(api.originalAttackNearCollision(f.host), kind === 'wall' ? 1 : 0, kind)
    assert.equal(f.state.flags, 0x2000)
    assert.equal(leases.size, 0)
    assert.equal(queries, kind === 'wall' ? 1 : 2)
  }
})
test('native425840 preserves out-slot laziness and refuses an unwritten class on a nonzero traversal status', () => {
  const f = fixture()
  let getters = 0
  f.host.traverse = () => ({
    status: 0,
    hasBlocker: false,
    get blockerClass() {
      getters++
      throw Error('must stay lazy')
    },
  })
  assert.equal(api.originalAttackNearCollision(f.host), 0)
  assert.equal(getters, 0)
  f.host.traverse = () => ({
    status: 1,
    get hasBlocker() {
      getters++
      throw Error('must stay lazy')
    },
    blockerClass: 0,
  })
  assert.equal(api.originalAttackNearCollision(f.host), 1)
  assert.equal(getters, 0)
  f.host.traverse = () => ({ status: 1, hasBlocker: false, blockerClass: null })
  assert.throws(() => api.originalAttackNearCollision(f.host), /indeterminate blocker class/)
  assert.equal(f.state.flags, 0x2000)
})
test('native425840 restores its bracket after setter traversal or asynchronous failure and preserves independent restore faults', () => {
  for (const operation of ['setTargetNoBlock', 'traverse']) {
    const f = fixture(),
      marker = Error(operation)
    f.host[operation] = () => {
      f.state.flags |= 0x400
      throw marker
    }
    assert.throws(
      () => api.originalAttackNearCollision(f.host),
      (e: unknown) => e === marker,
    )
    assert.equal(f.state.flags, 0x2000)
    assert.equal(f.events.at(-1), 'clear')
  }
  const f = fixture(),
    marker = Error('query'),
    restore = Error('restore')
  f.host.traverse = () => {
    throw marker
  }
  f.host.clearTargetNoBlock = () => {
    f.state.flags &= ~0x400
    throw restore
  }
  assert.throws(
    () => api.originalAttackNearCollision(f.host),
    (e: any) => e instanceof AggregateError && e.errors[0] === marker && e.errors[1] === restore,
  )
  assert.equal(f.state.flags, 0x2000)
  const g = fixture()
  g.host.setTargetNoBlock = () => {
    g.state.flags |= 0x400
    return Promise.reject(Error('asynchronous setter'))
  }
  assert.throws(() => api.originalAttackNearCollision(g.host), /synchronously/)
  assert.equal(g.state.flags, 0x2000)
  assert.equal(
    g.events.some(e => Array.isArray(e)),
    false,
  )
})
test('real Engine near-collision fault poisons caught draft changes and retains shared state RNG and effects for retry', () => {
  const script = api.defineScript({
      id: 'owned:near',
      name: 'near',
      realm: 'server',
      entryPoints: {
        0(ctx: any) {
          ctx.shared.variable(0).value = 17
          return api.flow.runDefault()
        },
      },
    }),
    engine = new api.Engine({
      host: {
        getObject() {
          return null
        },
        isOff() {
          return false
        },
        prepareObjectWrites() {
          return { apply() {}, rollback() {} }
        },
        emitPresentation() {},
      },
      resolver: {
        contentIdentity: 'owned-near',
        resolve(id: string) {
          return id === 'owned:near' ? script : undefined
        },
      },
    }),
    before = engine.snapshot(),
    marker = Error('actual traversal failed')
  let published = 0,
    caught = false,
    committed = 0,
    flags = 0
  const prepare = (fault: boolean) =>
    engine.prepareDraft((draft: any) => {
      draft.invoke({ scriptId: 'owned:near', entryLine: 0 })
      draft.enlist({
        apply() {
          committed++
        },
        rollback() {
          committed--
        },
        publish() {
          published++
        },
        discard() {},
      })
      const f = fixture()
      f.host.guard = <T,>(body: () => T) => draft.guard(body)
      f.host.traverse = () => {
        draft.random(1, 20)
        if (fault) throw marker
        return f.state.traversal
      }
      try {
        api.originalAttackNearCollision(f.host)
      } catch (error) {
        caught = String(error).includes(marker.message)
      } finally {
        flags = f.state.flags
      }
    })
  try {
    assert.throws(() => prepare(true))
    assert.equal(caught, true)
    assert.equal(flags, 0x2000)
    assert.deepEqual(engine.snapshot(), before)
    assert.equal(engine.phase, 'idle')
    assert.equal(committed, 0)
    assert.equal(published, 0)
    const tx = prepare(false)
    tx.commit()
    tx.flushEffects()
    assert.equal(committed, 1)
    assert.equal(published, 1)
    assert.equal(engine.snapshot().shared.variables['owned:0'], 17)
    assert.equal(flags, 0x2000)
  } finally {
    engine.dispose()
  }
})
