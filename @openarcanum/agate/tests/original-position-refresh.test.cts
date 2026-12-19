// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalPositionRefresh'; export {default as Engine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-full-position-refresh.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const SUBJECT = { low: 0x100a, high: 1 },
  OTHER = { low: 0x200a, high: 1 },
  ZERO = { low: 0, high: 0 }
function fixture() {
  const events: string[] = [],
    state = {
      flags: 0,
      render: 0x06000011,
      type: 15,
      local: true,
      wet: false,
      editor: false,
      suppress: false,
      alive: true,
      map: 'source',
      location: { low: 131, high: 258 },
      selected: ZERO,
      pc: SUBJECT,
    }
  const hit = (name: string) => {
      events.push(name)
    },
    at = (name: string, p: any) => {
      assert.equal(Object.isFrozen(p), true)
      events.push(`${name}:${state.map}:${p.low},${p.high}`)
    }
  const host: any = {
    assertCurrent() {
      if (!state.alive) throw Error('owned allocation expired')
    },
    readFlags() {
      hit('flags')
      return state.flags
    },
    readRenderFlags() {
      hit('render')
      return state.render
    },
    readLocation() {
      hit('location')
      return state.location
    },
    readTypeId() {
      hit('type')
      return state.type
    },
    mode0RenderWriteSuppressed() {
      hit('suppressed')
      return state.suppress
    },
    editor() {
      hit('editor')
      return state.editor
    },
    sinkable(p: any) {
      at('sinkable', p)
      return state.wet
    },
    setWading() {
      hit('set-wading')
      state.flags |= 0x20000
      state.render &= ~0x02000000
    },
    clearWading() {
      hit('clear-wading')
      state.flags &= ~0x20000
      state.render &= ~0x02000000
    },
    writeFlags(_h: any, flags: number) {
      hit('write-flags')
      state.flags = flags
    },
    isLocalPc() {
      hit('local')
      return state.local
    },
    townmap(_h: any, p: any) {
      at('townmap', p)
    },
    roof(_h: any, p: any) {
      at('roof', p)
    },
    wall(_h: any, p: any) {
      at('wall', p)
    },
    camera(_h: any, p: any) {
      at('camera', p)
    },
    jump(_h: any, p: any) {
      at('jump', p)
    },
    tileUse(_h: any, p: any) {
      at('tile', p)
    },
    selected() {
      hit('selected')
      return state.selected
    },
    localPc() {
      hit('local-pc')
      return state.pc
    },
    selectedRefresh(pc: any, selected: any) {
      hit(`selected-refresh:${pc.low}:${selected.low}`)
    },
    sectorNotification(_h: any, p: any) {
      at('sector', p)
    },
    synchronizeLights() {
      hit('lights')
      state.render = (state.render | 0x80000000) >>> 0
    },
    writeRenderFlags(_h: any, flags: number) {
      hit('write-render')
      state.render = flags
    },
    invalidate(_h: any, kind: number) {
      assert.equal(kind, 7)
      hit('invalidate7')
    },
  }
  return { events, state, host, run: (mode: 0 | 1 | 2 = 2) => api.executeOriginalPositionRefresh(SUBJECT, mode, host) }
}
test('mode0 reads entry words then only conditionally overwrites render147 and invalidates', () => {
  for (const suppress of [false, true]) {
    const f = fixture()
    f.state.suppress = suppress
    const result = f.run(0)
    assert.equal(
      f.events.join('|'),
      suppress ? 'flags|render|suppressed|invalidate7' : 'flags|render|suppressed|write-render|invalidate7',
    )
    assert.equal(result.capturedLocation, null)
    assert.equal(f.state.render, suppress ? 0x06000011 : 0x11)
  }
})
test('mode2 runs every ordinary local-PC substage in primary order and overwrites the captured entry render word', () => {
  const f = fixture()
  f.state.wet = true
  f.state.selected = OTHER
  const result = f.run()
  assert.equal(
    f.events.join('|'),
    'flags|render|location|sinkable:source:131,258|set-wading|editor|type|local|townmap:source:131,258|roof:source:131,258|wall:source:131,258|camera:source:131,258|jump:source:131,258|type|tile:source:131,258|selected|local|local-pc|selected-refresh:4106:8202|type|local|sector:source:131,258|lights|write-render|invalidate7',
  )
  assert.equal(f.state.flags, 0x20000)
  assert.equal(f.state.render, 0x11, 'light-created bit31 is overwritten, not merged')
  assert.equal(result.entryRenderFlags, 0x06000011)
  assert.equal(result.finalRenderFlags, 0x11)
  assert.deepEqual(result.capturedLocation, { low: 131, high: 258 })
  assert.equal(Object.isFrozen(result), true)
})
test('mode1 retains PC display jump tile and selected callbacks while skipping sector and light synchronization', () => {
  const f = fixture()
  f.state.selected = SUBJECT
  f.run(1)
  assert.equal(f.events.includes('lights'), false)
  assert.equal(
    f.events.some(row => row.startsWith('sector:')),
    false,
  )
  assert.equal(
    f.events.some(row => row.startsWith('jump:')),
    true,
  )
  assert.equal(
    f.events.some(row => row.startsWith('tile:')),
    true,
  )
  assert.equal(f.events.includes('selected-refresh:4106:4106'), true)
  assert.equal(
    f.events.filter(row => row === 'local').length,
    1,
    'same selected subject bypasses second local-PC predicate',
  )
})
test('all eighteen types receive terrain and mode2 lights; only PC and NPC receive their exact reached branches', () => {
  for (let type = 0; type < 18; type++) {
    const f = fixture()
    f.state.type = type
    f.state.local = false
    f.state.wet = true
    f.run()
    assert.equal(f.events.includes('set-wading'), true)
    assert.equal(f.events.includes('lights'), true)
    assert.equal(
      f.events.some(row => row.startsWith('jump:')),
      type === 15,
    )
    assert.equal(
      f.events.some(row => row.startsWith('tile:')),
      type === 15 || type === 16,
    )
    assert.equal(
      f.events.some(row => row.startsWith('roof:') || row.startsWith('sector:')),
      false,
    )
  }
})
test('terrain decisions use entry Wading and DisallowWading independently of later mutations', () => {
  for (const [flags, wet, expected] of [
    [0, false, 'none'],
    [0, true, 'set-wading'],
    [0x20000, true, 'none'],
    [0x20000, false, 'clear-wading'],
    [0x04000000, true, 'none'],
    [0x04020000, false, 'none'],
  ] as const) {
    const f = fixture()
    f.state.flags = flags
    f.state.wet = wet
    f.run()
    assert.equal(f.events.includes('set-wading'), expected === 'set-wading')
    assert.equal(f.events.includes('clear-wading'), expected === 'clear-wading')
    assert.equal(
      f.events.some(row => row.startsWith('sinkable:')),
      !(flags & 0x04000000),
    )
  }
})
test('editor mode keeps set-clear side effects then restores entry FLAGS and entry-masked render before invalidation', () => {
  const f = fixture()
  f.state.editor = true
  f.state.wet = true
  f.state.flags = 0x80
  f.run()
  assert.equal(
    f.events.join('|'),
    'flags|render|location|sinkable:source:131,258|set-wading|editor|write-render|write-flags|invalidate7',
  )
  assert.equal(f.state.flags, 0x80)
  assert.equal(f.state.render, 0x11)
})
test('each reached host reads its current map while captured LOCATION survives jumps tile teleports and mutable caller storage', () => {
  const f = fixture()
  f.host.jump = (_h: any, p: any) => {
    f.events.push(`jump:${f.state.map}:${p.low},${p.high}`)
    f.state.map = 'jumped'
    f.state.location.low = 900
  }
  f.host.tileUse = (_h: any, p: any) => {
    f.events.push(`tile:${f.state.map}:${p.low},${p.high}`)
    f.state.map = 'tile-teleported'
    f.state.location.high = 901
  }
  f.run()
  assert.equal(f.events.includes('townmap:source:131,258'), true)
  assert.equal(f.events.includes('tile:jumped:131,258'), true)
  assert.equal(f.events.includes('sector:tile-teleported:131,258'), true)
})
test('native TYPE and local-PC gates are read again after callbacks rather than frozen at entry', () => {
  const f = fixture()
  f.host.jump = () => {
    f.state.type = 14
    f.state.local = false
  }
  f.run()
  assert.equal(
    f.events.some(row => row.startsWith('townmap:')),
    true,
  )
  assert.equal(
    f.events.some(row => row.startsWith('tile:')),
    false,
  )
  assert.equal(
    f.events.some(row => row.startsWith('sector:')),
    false,
  )
  assert.equal(f.events.includes('lights'), true)
})
test('selected refresh preserves both UI arguments and the native short circuits', () => {
  for (const [selected, local, expected] of [
    [ZERO, true, false],
    [OTHER, false, false],
    [SUBJECT, false, true],
    [OTHER, true, true],
  ] as const) {
    const f = fixture()
    f.state.selected = selected
    f.state.local = local
    f.state.pc = ZERO
    f.run(1)
    assert.equal(
      f.events.some(row => row.startsWith('selected-refresh:')),
      expected,
    )
    if (expected) assert.equal(f.events.includes(`selected-refresh:0:${selected.low}`), true)
  }
})
test('a later fault preserves earlier effects and does not execute final cleanup or following delegates', () => {
  const f = fixture()
  f.state.wet = true
  f.host.tileUse = () => {
    f.events.push('tile-fault')
    throw Error('owned tile failure')
  }
  assert.throws(() => f.run(), /owned tile failure/)
  assert.equal(f.state.flags, 0x20000)
  assert.equal(
    f.events.some(row => row.startsWith('townmap:')),
    true,
  )
  assert.equal(f.events.includes('selected'), false)
  assert.equal(f.events.includes('lights'), false)
  assert.equal(f.events.includes('write-render'), false)
  assert.equal(f.events.includes('invalidate7'), false)
})
test('recycled execution subjects stop at the next substage without dispatching through their replacement', () => {
  const f = fixture()
  f.host.tileUse = () => {
    f.events.push('tile-retired')
    f.state.alive = false
  }
  assert.throws(() => f.run(), /allocation expired/)
  assert.equal(f.events.includes('tile-retired'), true)
  assert.equal(f.events.includes('selected'), false)
  assert.equal(f.events.includes('lights'), false)
})
test('host methods are captured before dispatch and missing asynchronous accessor or proxy capabilities reject', () => {
  const f = fixture(),
    original = f.host.synchronizeLights
  f.host.tileUse = () => {
    f.host.synchronizeLights = () => {
      throw Error('replacement host must not run')
    }
  }
  f.run()
  assert.equal(f.events.includes('lights'), true)
  assert.equal(typeof original, 'function')
  for (const alter of [
    (h: any) => {
      delete h.synchronizeLights
    },
    (h: any) => {
      h.wall = async () => {}
    },
    (h: any) => {
      Object.defineProperty(h, 'roof', {
        get() {
          throw Error('accessor ran')
        },
      })
    },
    (h: any) => {
      h.camera = new Proxy(() => {}, {})
    },
  ]) {
    const v = fixture()
    alter(v.host)
    assert.throws(() => v.run(0), /synchronous/)
    assert.equal(v.events.length, 0)
  }
})
test('ordinary Promise and thenable results reject synchronously without invoking a then getter', () => {
  const f = fixture()
  f.host.wall = () => Promise.resolve()
  assert.throws(() => f.run(), /synchronously/)
  assert.equal(
    f.events.some(row => row.startsWith('roof:')),
    true,
  )
  assert.equal(
    f.events.some(row => row.startsWith('camera:')),
    false,
  )
  const v = fixture()
  let touched = 0
  v.host.wall = () =>
    Object.defineProperty({}, 'then', {
      get() {
        touched++
        throw Error('then getter ran')
      },
    })
  assert.throws(() => v.run(), /asynchronous result/)
  assert.equal(touched, 0)
})
test('actual ScriptEngine tile and selected commits remain after a later sector rollback and render write is not invented', () => {
  const f = fixture(),
    effects: any[] = [],
    definitions = new Map<string, any>(),
    engine = new api.Engine({
      seed: 123,
      resolver: { contentIdentity: 'owned-refresh-script-chain', resolve: (id: string) => definitions.get(id) },
      host: {
        getObject: (id: string) => ({ id, type: 'Pc' }),
        isOff: () => false,
        prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
        emitPresentation: (effect: any) => effects.push(effect),
      },
    })
  for (const [id, handler] of [
    [
      'tile',
      (ctx: any) => {
        ctx.shared.variable(1).value = 17
        ctx.ui.message('owned tile')
      },
    ],
    [
      'selected',
      (ctx: any) => {
        ctx.shared.variable(2).value = 23
      },
    ],
    [
      'sector',
      (ctx: any) => {
        ctx.shared.variable(1).value = 99
        ctx.game.random(1, 100)
        ctx.ui.message('must rollback')
        throw Error('owned sector failure')
      },
    ],
  ] as const)
    definitions.set(`owned:${id}`, { id: `owned:${id}`, name: id, realm: 'server', entryPoints: { 0: handler } })
  const commit = (id: string) => {
    const scriptId = `owned:${id}`,
      tx = engine.prepareWithHeader(
        { scriptId, attachmentPoint: 1, triggererId: '0', attacheeId: null, extraId: null, playerId: '0' },
        { scriptId, flags: 0, counters: [0, 0, 0, 0] },
      )
    tx.commit()
    tx.flushEffects()
  }
  f.state.selected = SUBJECT
  f.host.tileUse = () => commit('tile')
  f.host.selectedRefresh = () => commit('selected')
  f.host.sectorNotification = () => commit('sector')
  const rng = engine.snapshot().rng
  assert.throws(() => f.run(), /owned sector failure/)
  const saved = engine.snapshot()
  assert.equal(saved.shared.variables['owned:1'], 17)
  assert.equal(saved.shared.variables['owned:2'], 23)
  assert.equal(saved.rng, rng)
  assert.equal(effects.length, 1)
  assert.equal(f.events.includes('lights'), false)
  assert.equal(f.events.includes('write-render'), false)
  engine.dispose()
})
export type OwnedOriginalPositionRefreshTests = never
