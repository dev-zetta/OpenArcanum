// SPDX-License-Identifier: GPL-3.0-or-later
// One actual full Source scene/bundle per fresh opt-in process. The unborrowed
// control disables only the metadata memo, never a Source body or its checks.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const selected = process.env.OPENARCANUM_SOURCE_IDENTITY_BORROW === '1',
  control = process.env.OPENARCANUM_IDENTITY_CONTROL,
  faultMode = process.env.OPENARCANUM_IDENTITY_FAULT,
  root = path.resolve(__dirname, '../../..'),
  MAP = 'Arcanum1-024-fixed',
  dataPath = path.join(root, 'local-data/workshops/source-npc-roster-attempt1/data')
let api: any
before(async () => {
  if (!selected) return
  assert.equal(['borrowed', 'unborrowed'].includes(control!), true)
  assert.equal(['undefined', 'primary-close'].includes(faultMode!), true)
  const { build } = await import('esbuild'),
    rawFile = path.join(root, '@openarcanum/agate/src/server/authority/AuthorityRawPlanningData.ts')
  const plugins =
    control === 'unborrowed'
      ? [
          {
            name: 'identity-memo-only-unborrowed-control',
            setup(builder: any) {
              builder.onLoad({ filter: /AuthorityRawPlanningData\.ts$/ }, async (args: { path: string }) => {
                assert.equal(args.path, rawFile)
                const source = await fs.readFile(rawFile, 'utf8'),
                  start = source.indexOf('export function withAuthorityLookupPlanningIdentityBorrow<T>('),
                  end = source.indexOf('\nexport function disposeAuthorityLookupPlanningData(', start)
                assert.equal(start >= 0 && end > start, true)
                // Same genuine owner admission and every ordinary assertion. This removes
                // only metadata memoization; no Source or semantic callback is replaced.
                return {
                  contents:
                    source.slice(0, start) +
                    'export function withAuthorityLookupPlanningIdentityBorrow<T>(recipe:AuthorityLookupPlanningData,body:()=>T):T {lookupScope(recipe);return body()}\n' +
                    source.slice(end),
                  loader: 'ts',
                }
              })
            },
          },
        ]
      : []
  const built = await build({
    plugins,
    stdin: {
      contents: [
        "export {createAuthorityServer,readAuthorityOriginalNpcScriptMovementRoot,resolveAuthorityOriginalNpcScriptMovementOwners} from './@openarcanum/agate/src/server/authority/AuthorityServer'",
        "export {snapshotAuthorityOriginalNpcAgenda,prepareAuthorityOriginalNpcAgendaDueCallback,readAuthorityOriginalNpcAgendaDiagnostics} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcAgenda'",
        "export {readAuthorityOriginalNpcRouteStaticQueries} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcRouteWorld'",
      ].join('\n'),
      resolveDir: root,
      loader: 'ts',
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
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function errorProjection(value: unknown): unknown {
  let nodes = 0
  const visit = (item: unknown, depth: number): unknown => {
    assert.equal(++nodes <= 96 && depth <= 10, true, 'bounded actual error tree')
    if (item === undefined) return { kind: 'undefined' }
    if (item === null || typeof item === 'boolean' || typeof item === 'number') return item
    if (typeof item === 'string') return { kind: 'string', value: item.slice(0, 4096) }
    if (typeof item !== 'object') return { kind: typeof item }
    const result: any = { kind: 'object' }
    for (const key of ['name', 'code', 'message', 'source', 'cause']) {
      const d = Object.getOwnPropertyDescriptor(item, key)
      if (d && Object.hasOwn(d, 'value')) {
        if (key === 'source' && d.value && typeof d.value === 'object') {
          const source: any = {}
          for (const field of ['scriptId', 'line', 'operation']) {
            const f = Object.getOwnPropertyDescriptor(d.value, field)
            if (f && Object.hasOwn(f, 'value')) source[field] = f.value
          }
          result.source = source
        } else result[key] = visit(d.value, depth + 1)
      }
    }
    const errors = Object.getOwnPropertyDescriptor(item, 'errors')
    if (errors && Object.hasOwn(errors, 'value')) {
      assert.equal(Array.isArray(errors.value) && errors.value.length <= 16, true)
      result.errors = errors.value.map((entry: unknown) => visit(entry, depth + 1))
    }
    return result
  }
  return visit(value, 0)
}
for (const lane of ['borrowed', 'unborrowed'])
  for (const mode of ['undefined', 'primary-close'])
    test('actual Source Agenda preserves original ' + mode + ' disposal fault order [' + lane + ']', {
      skip: !selected || control !== lane || faultMode !== mode,
      timeout: 300000,
    }, async t => {
      const server = api.createAuthorityServer({
        dataPath,
        mapId: MAP,
        tickMs: 1000,
        pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
        npcMotion: { profile: 'source-critter-motion-v1' },
        npcRun: { profile: 'source-critter-scripted-movement-v1' },
        npcAgenda: { profile: 'source-critter-recurring-agenda-v1' },
      })
      let stopped = false
      const stop = async () => {
        if (stopped) return
        await server.stop()
        assert.equal(server.timer, null)
        assert.equal(server.httpServer?.listening ?? false, false)
        assert.equal(server.world?.entityManager.entities.size ?? 0, 0)
        assert.equal(server.assetLoader.archives.length, 0)
        stopped = true
      }
      t.after(stop)
      await server.start()
      clearInterval(server.timer)
      server.timer = null
      const schedule = () => api.snapshotAuthorityOriginalNpcAgenda(server),
        snapshot = schedule(),
        roots = api.readAuthorityOriginalNpcScriptMovementRoot(server),
        queryOwners = new Map<string, any>()
      assert.equal(snapshot.actors.length, 3)
      assert.equal(server.worldFault, null)
      assert.equal(server.scripts.fault, null)
      const acquire = server.scripts.engine.prepareDraft((draft: any) => {
        for (const row of snapshot.actors) {
          const actual = api.resolveAuthorityOriginalNpcScriptMovementOwners(server, roots, row.id)
          assert.ok(actual)
          queryOwners.set(row.id, api.readAuthorityOriginalNpcRouteStaticQueries(actual.options.route, draft))
        }
      })
      acquire.commit()
      acquire.flushEffects()
      assert.deepEqual(acquire.publicationErrors, [])
      const descriptor = Object.getOwnPropertyDescriptor(server, 'advanceNpcAgenda'),
        advance = server.advanceNpcAgenda,
        apply = Reflect.apply,
        aggregateDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'AggregateError')!,
        NativeAggregate = AggregateError,
        aggregates: unknown[] = []
      let observed = false,
        injections = 0,
        result: any = null
      Object.defineProperty(server, 'advanceNpcAgenda', {
        configurable: true,
        writable: true,
        value: function (...args: any[]) {
          if (observed) return false
          const now = schedule(),
            due = now.actors
              .map((row: any, index: number) => ({ row, index }))
              .filter(
                (entry: any) =>
                  entry.row.state.nextDueGameMs !== null && entry.row.state.nextDueGameMs <= now.clockGameMs,
              )
              .sort(
                (a: any, b: any) => a.row.state.nextDueGameMs - b.row.state.nextDueGameMs || a.index - b.index,
              )[0]?.row
          if (!due) return apply(advance, this, args)
          observed = true
          const queries = queryOwners.get(due.id)
          assert.ok(queries)
          const revision = server.liveReferences.allocationRevision,
            prior = Object.getOwnPropertyDescriptor(server.liveReferences, 'allocationRevision'),
            rng = server.scripts.engine.snapshot().rng,
            clock = server.scripts.clockMs
          class RecordingAggregate extends NativeAggregate {
            constructor(errors: Iterable<unknown>, message?: string, options?: ErrorOptions) {
              super(errors, message, options)
              aggregates.push(errorProjection(this))
            }
          }
          class ReentrantPrimary extends Error {
            constructor() {
              super('actual Source identity-borrow primary')
              Object.defineProperty(this, 'code', { value: 'IDENTITY_BORROW_PRIMARY', enumerable: true })
              queries.dispose()
            }
          }
          let failed = false,
            fault: unknown
          try {
            Object.defineProperty(globalThis, 'AggregateError', { ...aggregateDescriptor, value: RecordingAggregate })
            Object.defineProperty(server.liveReferences, 'allocationRevision', {
              configurable: true,
              writable: true,
              value: function (...fields: any[]) {
                const value = apply(revision, this, fields),
                  diag = api.readAuthorityOriginalNpcAgendaDiagnostics(server)
                if (
                  injections === 0 &&
                  diag?.nativeAdmitted === true &&
                  diag.closed === false &&
                  diag.operation !== null &&
                  diag.checking === 'closing' &&
                  diag.proofStage === 'route' &&
                  diag.passivePhysical === true
                ) {
                  injections++
                  if (mode === 'undefined') {
                    queries.dispose()
                    throw undefined
                  }
                  throw new ReentrantPrimary()
                }
                return value
              },
            })
            try {
              const prepared = api.prepareAuthorityOriginalNpcAgendaDueCallback(server, due.id)
              if (prepared) prepared.rollback()
            } catch (error) {
              failed = true
              fault = error
            }
          } finally {
            Object.defineProperty(globalThis, 'AggregateError', aggregateDescriptor)
            if (prior) Object.defineProperty(server.liveReferences, 'allocationRevision', prior)
            else Reflect.deleteProperty(server.liveReferences, 'allocationRevision')
          }
          assert.equal(injections, 1, 'actual native Host closing provider was reached')
          assert.equal(failed, true)
          const diag = api.readAuthorityOriginalNpcAgendaDiagnostics(server)
          assert.equal(diag.nativeAdmitted, true)
          assert.equal(diag.closed, true)
          assert.equal(diag.poisoned, true)
          assert.equal(diag.operation, null)
          assert.equal(queries.diagnostics().disposed, true)
          assert.equal(aggregates.length > 0, true, 'original provider/closing composition ran')
          const projection = errorProjection(fault),
            text = JSON.stringify(aggregates)
          assert.equal(
            mode === 'undefined' ? text.includes('"kind":"undefined"') : text.includes('IDENTITY_BORROW_PRIMARY'),
            true,
            'original injected primary survives in actual ordered aggregate errors',
          )
          assert.equal(
            text.includes('lookup identity borrow owner changed') ||
              text.includes('identity scope ended during operation'),
            false,
            'metadata borrowing invents no closing fault',
          )
          assert.equal(server.scripts.engine.snapshot().rng, rng)
          assert.equal(server.scripts.clockMs, clock)
          result = {
            format: 'actual-source-agenda-identity-fault-v1',
            control: lane,
            mode,
            sourceActor: due.id,
            injections,
            clockGameMs: clock,
            root: projection,
            aggregates,
            nativeAdmitted: true,
            hostClosed: true,
            hostPoisoned: true,
            queryDisposed: true,
            noSeedOrClockPatch: true,
            qualification:
              'One actual Source scene in this fresh process. Unborrowed control replaces only the identity memo helper. Error trees are bounded own-DATA projections; no pooled graphs are compared.',
          }
          return false
        },
      })
      try {
        for (let frame = 0; frame < 32 && !observed; frame++) {
          const before = server.scripts.clockMs
          server.advanceSimulation(server.scriptTickAt + 250)
          assert.equal(server.scripts.clockMs - before, 2000, 'ordinary accepted Source clock only')
          if (!observed) assert.equal(server.worldFault, null)
          await new Promise<void>(resolve => setImmediate(resolve))
        }
        assert.equal(observed, true)
        assert.ok(result)
        result.terminalWorldFault = server.worldFault === null ? null : errorProjection(server.worldFault)
      } finally {
        if (descriptor) Object.defineProperty(server, 'advanceNpcAgenda', descriptor)
        else Reflect.deleteProperty(server, 'advanceNpcAgenda')
      }
      await stop()
      const output = path.join(
        root,
        'local-data/test-results/2026-10-27-engine-reimplementation/identity-borrow-agenda-' +
          lane +
          '-' +
          mode +
          '.json',
      )
      await fs.writeFile(output, JSON.stringify(result, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
      t.diagnostic('Detached fault projection: ' + path.relative(root, output))
    })
