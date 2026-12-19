// SPDX-License-Identifier: GPL-3.0-or-later
// Owned call-order/current-field witnesses; no native widget/pixel claim.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
interface Subject {
  id: string
  mapId: string
  flags: Map<number, number>
  current: number
  maximum: number
}
interface Health {
  readonly current: number
  readonly maximum: number
  readonly text: string
}
interface Host {
  clear(): void
  icon(source: Subject, target: Subject): void
  name(text: string, layout: 'ordinary' | 'scenery'): void
  readFlags(target: Subject, field: 0x13 | 0x2e | 0x38 | 0x45): number
  locked(target: Subject): boolean
  message(id: 9 | 10 | 26 | 27): string
  status(text: string): void
  currentHp(target: Subject): number
  maximumHp(target: Subject): number
  health(value: Health): void
  markTownmap(target: Subject): void
}
interface TextHost {
  feedbackRegistered(): boolean
  feedback(type: 6, text: string): void
  uiCreated(): boolean
  centeredText(text: string): void
}
interface Api {
  displayOriginalPortalDetails(source: Subject, target: Subject, text: string, host: Host): void
  displayOriginalContainerDetails(source: Subject, target: Subject, text: string, host: Host): void
  displayOriginalSceneryDetails(source: Subject, target: Subject, text: string, host: Host): void
  displayOriginalSelectedText(text: string, host: TextHost): void
}
let api: Api
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents: "export * from './server/authority/OriginalSelectedDetails';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-selected-details.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports as Api
})
function fixture() {
  const source: Subject = { id: 'pc', mapId: 'entry-map', flags: new Map(), current: 70, maximum: 80 }
  const target: Subject = {
    id: 'selected',
    mapId: 'entry-map',
    flags: new Map([
      [0x13, 0],
      [0x2e, 0],
      [0x38, 0],
      [0x45, 0],
    ]),
    current: 37,
    maximum: 50,
  }
  const calls: (readonly (string | number | boolean)[])[] = [],
    facts = { locked: false }
  const host: Host = {
    clear() {
      calls.push(['clear'])
    },
    icon(a, b) {
      calls.push(['icon', a === source, b === target])
    },
    name(value, layout) {
      calls.push(['name', value, layout])
    },
    readFlags(object, field) {
      calls.push(['flags', object === target, field])
      return object.flags.get(field)!
    },
    locked(object) {
      calls.push(['locked', object === target])
      return facts.locked
    },
    message(id) {
      calls.push(['message', id])
      return `Owned MES${id}`
    },
    status(value) {
      calls.push(['status', value])
    },
    currentHp(object) {
      calls.push(['current', object === target])
      return object.current
    },
    maximumHp(object) {
      calls.push(['maximum', object === target])
      return object.maximum
    },
    health(value) {
      assert.equal(Object.isFrozen(value), true)
      calls.push(['health', value.current, value.maximum, value.text])
    },
    markTownmap(object) {
      calls.push(['marker', object === target])
    },
  }
  return {
    source,
    target,
    calls,
    facts,
    host,
    portal: (name = 'Owned portal') => api.displayOriginalPortalDetails(source, target, name, host),
    container: (name = 'Owned container') => api.displayOriginalContainerDetails(source, target, name, host),
    scenery: (name = 'Owned scenery') => api.displayOriginalSceneryDetails(source, target, name, host),
  }
}
test('Portal orders clear, genuine icon delegate, name, current lock text and independent HP reads', () => {
  const f = fixture()
  f.portal()
  assert.deepEqual(f.calls, [
    ['clear'],
    ['icon', true, true],
    ['name', 'Owned portal', 'ordinary'],
    ['flags', true, 0x2e],
    ['locked', true],
    ['message', 10],
    ['status', 'Owned MES10'],
    ['current', true],
    ['maximum', true],
    ['health', 37, 50, '37/50'],
  ])
})
test('Jammed wins MagicallyHeld and both bypass the lock getter for Portal and Container', () => {
  for (const kind of ['portal', 'container'] as const)
    for (const [word, id] of [
      [6, 26],
      [4, 27],
      [2, 26],
    ] as const) {
      const f = fixture()
      f.target.flags.set(kind === 'portal' ? 0x2e : 0x38, word)
      f.host.locked = () => {
        throw Error('lock must not be queried')
      }
      f[kind]()
      assert.deepEqual(
        f.calls.find(row => row[0] === 'message'),
        ['message', id],
      )
    }
})
test('ordinary locked and unlocked statuses use source MES9 and MES10 without an English fallback', () => {
  for (const locked of [true, false]) {
    const f = fixture()
    f.facts.locked = locked
    f.container()
    assert.deepEqual(
      f.calls.find(row => row[0] === 'status'),
      ['status', `Owned MES${locked ? 9 : 10}`],
    )
  }
})
test('Container reads Invulnerable after status, suppressing HP without suppressing prior display', () => {
  const f = fixture()
  f.host.status = value => {
    f.calls.push(['status', value])
    f.target.flags.set(0x13, 0x400000)
  }
  f.host.currentHp = () => {
    throw Error('HP must be suppressed')
  }
  f.container()
  assert.deepEqual(f.calls.at(-1), ['flags', true, 0x13])
  assert.equal(
    f.calls.some(row => row[0] === 'status'),
    true,
  )
  assert.equal(
    f.calls.some(row => row[0] === 'health'),
    false,
  )
})
test('Portal always reads HP even when Base is Invulnerable and name is empty', () => {
  const f = fixture()
  f.target.flags.set(0x13, 0x400000)
  f.portal('')
  assert.deepEqual(f.calls.at(-1), ['health', 37, 50, '37/50'])
  assert.equal(
    f.calls.some(row => row[0] === 'flags' && row[2] === 0x13),
    false,
  )
})
test('empty Scenery text leaves the prior UI untouched and requires no reached host service', () => {
  const f = fixture()
  Reflect.deleteProperty(f.host, 'clear')
  Reflect.deleteProperty(f.host, 'icon')
  f.scenery('')
  assert.deepEqual(f.calls, [])
})
test('Scenery uses its own name layout and commits HP before current marker flags and effect', () => {
  const f = fixture()
  f.target.flags.set(0x45, 8)
  f.scenery()
  assert.deepEqual(f.calls, [
    ['clear'],
    ['icon', true, true],
    ['name', 'Owned scenery', 'scenery'],
    ['flags', true, 0x13],
    ['current', true],
    ['maximum', true],
    ['health', 37, 50, '37/50'],
    ['flags', true, 0x45],
    ['marker', true],
  ])
})
test('Invulnerable Scenery still reads marker flags and invokes the real marker delegate', () => {
  const f = fixture()
  f.target.flags.set(0x13, 0x400000)
  f.target.flags.set(0x45, 8)
  f.scenery()
  assert.equal(
    f.calls.some(row => row[0] === 'current'),
    false,
  )
  assert.deepEqual(f.calls.at(-1), ['marker', true])
})
test('earlier callbacks may change fields and maps while the original selected reference remains captured', () => {
  const f = fixture(),
    original = f.target
  let selected: Subject = original
  f.host.icon = (source, target) => {
    assert.equal(source === f.source && target === original, true)
    f.calls.push(['icon-captured'])
    selected = { id: 'replacement', mapId: 'unrelated-map', flags: new Map([[0x2e, 2]]), current: 999, maximum: 999 }
    original.mapId = 'after-jump'
    original.flags.set(0x2e, 4)
    original.current = 3
  }
  f.host.status = value => {
    f.calls.push(['status', value])
    original.maximum = 60
  }
  f.host.maximumHp = object => {
    assert.equal(object === original, true)
    assert.equal(object.mapId, 'after-jump')
    f.calls.push(['maximum', true])
    return object.maximum
  }
  f.portal()
  assert.equal(selected === original, false)
  assert.deepEqual(f.calls.at(-1), ['health', 3, 60, '3/60'])
  assert.deepEqual(
    f.calls.find(row => row[0] === 'message'),
    ['message', 27],
  )
})
test('current and maximum HP are distinct reached reads and signed values are not clamped or wrapped', () => {
  const f = fixture()
  f.target.current = -0x80000000
  f.host.currentHp = object => {
    f.calls.push(['current', object === f.target])
    object.maximum = 0x7fffffff
    return object.current
  }
  f.portal()
  assert.deepEqual(f.calls.at(-1), ['health', -0x80000000, 0x7fffffff, '-2147483648/2147483647'])
  const g = fixture()
  g.target.current = 0
  g.target.maximum = 0
  g.portal()
  assert.deepEqual(g.calls.at(-1), ['health', 0, 0, '0/0'])
})
test('native DWORD high bits preserve status decisions without signed rollover corrupting Jammed', () => {
  for (const word of [0x80000002, -0x7ffffffe, 0xfffffffe, -2]) {
    const f = fixture()
    f.target.flags.set(0x2e, word)
    f.portal()
    assert.deepEqual(
      f.calls.find(row => row[0] === 'message'),
      ['message', 26],
    )
  }
})
test('getter and presentation faults preserve the exact completed prefix without later HP or marker effects', () => {
  const f = fixture(),
    fault = Error('owned status publication fault')
  f.host.status = value => {
    f.calls.push(['status', value])
    throw fault
  }
  assert.throws(
    () => f.container(),
    error => error === fault,
  )
  assert.equal(
    f.calls.some(row => ['current', 'maximum', 'health'].includes(String(row[0]))),
    false,
  )
  assert.deepEqual(f.calls.at(-1), ['status', 'Owned MES10'])
  const g = fixture()
  g.target.flags.set(0x45, 8)
  g.host.maximumHp = () => {
    throw fault
  }
  assert.throws(
    () => g.scenery(),
    error => error === fault,
  )
  assert.equal(
    g.calls.some(row => row[0] === 'marker'),
    false,
  )
  assert.equal(
    g.calls.some(row => row[0] === 'name'),
    true,
  )
})
test('a marker failure keeps completed Scenery health and does not replay prior effects', () => {
  const f = fixture(),
    fault = Error('owned marker fault')
  f.target.flags.set(0x45, 8)
  f.host.markTownmap = () => {
    f.calls.push(['marker-fault'])
    throw fault
  }
  assert.throws(
    () => f.scenery(),
    error => error === fault,
  )
  assert.equal(f.calls.filter(row => row[0] === 'clear').length, 1)
  assert.equal(f.calls.filter(row => row[0] === 'health').length, 1)
  assert.deepEqual(f.calls.at(-1), ['marker-fault'])
})
test('missing reached services, asynchronous results, unavailable values and overflow fail at their reached boundary', () => {
  const missing = fixture()
  Reflect.deleteProperty(missing.host, 'icon')
  assert.throws(() => missing.portal(), /missing icon/)
  assert.deepEqual(missing.calls, [['clear']])
  const asynchronous = fixture()
  Reflect.set(asynchronous.host, 'locked', () => Promise.resolve(false))
  assert.throws(() => asynchronous.portal(), /synchronous/)
  assert.equal(
    asynchronous.calls.some(row => row[0] === 'message'),
    false,
  )
  const absent = fixture()
  Reflect.set(absent.host, 'currentHp', () => undefined)
  assert.throws(() => absent.portal(), /signed HP/)
  const overflow = fixture()
  overflow.target.maximum = 0x80000000
  assert.throws(() => overflow.portal(), /signed HP/)
  assert.equal(
    overflow.calls.some(row => row[0] === 'health'),
    false,
  )
  const flags = fixture()
  flags.target.flags.set(0x2e, 0x100000000)
  assert.throws(() => flags.portal(), /flag DWORD/)
  const message = fixture()
  Reflect.set(message.host, 'message', () => 'bad\0text')
  assert.throws(() => message.portal(), /bounded current text/)
})
test('plain text uses registered feedback type6 and never queries the window alternative', () => {
  const calls: (string | number)[][] = []
  const host: TextHost = {
    feedbackRegistered() {
      calls.push(['registered'])
      return true
    },
    feedback(type, value) {
      calls.push(['feedback', type, value])
    },
    uiCreated() {
      throw Error('window must not be queried')
    },
    centeredText() {
      throw Error('must not draw')
    },
  }
  api.displayOriginalSelectedText('Owned feedback', host)
  assert.deepEqual(calls, [['registered'], ['feedback', 6, 'Owned feedback']])
})
test('plain text without callback draws only in a created UI, including an empty string', () => {
  for (const created of [false, true]) {
    const calls: (string | boolean)[][] = []
    const host: TextHost = {
      feedbackRegistered() {
        calls.push(['registered'])
        return false
      },
      feedback() {
        throw Error('feedback unavailable')
      },
      uiCreated() {
        calls.push(['created', created])
        return created
      },
      centeredText(value) {
        calls.push(['center', value])
      },
    }
    api.displayOriginalSelectedText('', host)
    assert.deepEqual(
      calls,
      created ? [['registered'], ['created', true], ['center', '']] : [['registered'], ['created', false]],
    )
  }
})
test('text validation precedes effects while synchronous feedback failure propagates without fallback', () => {
  const calls: string[] = [],
    fault = Error('owned feedback fault')
  const host: TextHost = {
    feedbackRegistered() {
      calls.push('registered')
      return true
    },
    feedback() {
      calls.push('feedback')
      throw fault
    },
    uiCreated() {
      calls.push('created')
      return true
    },
    centeredText() {
      calls.push('center')
    },
  }
  assert.throws(() => api.displayOriginalSelectedText('x'.repeat(2000), host), /bounded current text/)
  assert.deepEqual(calls, [])
  assert.throws(
    () => api.displayOriginalSelectedText('Owned', host),
    error => error === fault,
  )
  assert.deepEqual(calls, ['registered', 'feedback'])
})
