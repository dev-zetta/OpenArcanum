// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createHash } = require('node:crypto') as typeof import('node:crypto')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: `export * from './server/authority/ConvertedSelectedDetails'; export * from './server/authority/OriginalCalendar';
      export {default as Calendar} from './server/authority/OriginalCalendar'; export {default as Manager} from './shared/entity/Manager';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-converted-selected-details.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
async function fixture(t: import('node:test').TestContext) {
  const files = new Map<string, any>(),
    manager = new api.Manager({
      options: { headless: true },
      events: { emit() {} },
      assetLoader: {
        async loadJsonFile(name: string) {
          return structuredClone(files.get(name))
        },
      },
    }),
    map = { world: { events: { emit() {} } } },
    actors: any[] = []
  const cell = { manager, files, actors }
  t.after(() => {
    for (const actor of [...cell.manager.entities.values()]) cell.manager.removeEntity(actor)
    cell.manager.prototypes.clear()
    cell.files.clear()
    cell.actors.length = 0
  })
  let serial = 0
  async function create(
    type: string,
    prototype = 900000 + ++serial,
    source: { health?: Record<string, unknown>; rawArt?: boolean } = {},
  ) {
    const document = {
      Base: {
        type,
        prototype,
        location: [1, 2],
        offset: [0, 0],
        flags: [],
        health: source.health ?? { points: 10, adjustment: 2, damage: 3 },
      },
      [type]: { flags: [] },
      Visual: {
        classes: {
          current: {
            type,
            ...(source.rawArt === false ? {} : { rawId: type === 'Portal' ? 0x30000000 : 0x20000000 }),
            stage: 'North',
            frame: 0,
          },
        },
      },
    }
    const file = `owned/${type}/${prototype}.json`
    files.set(file, document)
    await manager.loadPrototype(String(prototype), file)
    const actor = await manager.newEntity(`selected:${actors.length}`, { Base: { prototype } })
    actor.map = map
    actor.sourcePath = file
    actors.push(actor)
    const lease = manager.captureEntityAllocation(actor),
      events: string[] = [],
      host: any = {
        assertCurrent(current: any) {
          events.push('assert')
          assert.equal(current === actor && lease.isCurrent(), true, 'exact current allocation')
        },
      }
    return { actor, host, events, lease }
  }
  return { manager, create, actors }
}

test('current Portal, Container and Scenery HP reads use source-facing fields without a critter or combat formula', async t => {
  const f = await fixture(t)
  for (const type of ['Portal', 'Container', 'Scenery']) {
    const { actor, host, events } = await f.create(type)
    actor.combatLife = 'dead'
    assert.equal(api.readConvertedSelectedCurrentHp(actor, host), 9)
    assert.equal(api.readConvertedSelectedMaximumHp(actor, host), 12)
    assert.deepEqual(events, ['assert', 'assert'])
    actor.base.health.damage = 50
    assert.equal(api.readConvertedSelectedCurrentHp(actor, host), -38, 'native current HP is not clamped to zero')
    actor.base.health.points = -7
    actor.base.health.adjustment = -4
    assert.equal(api.readConvertedSelectedMaximumHp(actor, host), -11)
  }
})
test('noncritter ADD and SUB wrap at signed32 boundaries and a later maximum call rereads current fields', async t => {
  const f = await fixture(t),
    { actor, host } = await f.create('Container')
  actor.base.health.points = 0x7fffffff
  actor.base.health.adjustment = 1
  actor.base.health.damage = 1
  assert.equal(api.readConvertedSelectedMaximumHp(actor, host), -0x80000000)
  assert.equal(api.readConvertedSelectedCurrentHp(actor, host), 0x7fffffff)
  actor.base.health.points = -0x80000000
  actor.base.health.adjustment = -1
  actor.base.health.damage = -1
  assert.equal(api.readConvertedSelectedMaximumHp(actor, host), 0x7fffffff)
  assert.equal(api.readConvertedSelectedCurrentHp(actor, host), -0x80000000)
  actor.base.health.points = 20
  actor.base.health.adjustment = 0
  actor.base.health.damage = 7
  assert.equal(api.readConvertedSelectedCurrentHp(actor, host), 13)
  actor.base.health.points = 30
  assert.equal(
    api.readConvertedSelectedMaximumHp(actor, host),
    30,
    'the second native maximum call does not reuse the first result',
  )
})
test('missing or nonintegral health stays unsupported, while maximum does not require a damage field', async t => {
  const f = await fixture(t),
    { actor, host } = await f.create('Scenery', undefined, { health: { points: 10, adjustment: 2 } })
  assert.equal(api.readConvertedSelectedMaximumHp(actor, host), 12)
  assert.throws(() => api.readConvertedSelectedCurrentHp(actor, host), /explicit signed32/)
  const missing = await f.create('Scenery', undefined, { health: { adjustment: 2, damage: 3 } })
  assert.throws(() => api.readConvertedSelectedMaximumHp(missing.actor, missing.host), /explicit signed32/)
  for (const value of [null, 0.5, 0x80000000, -0x80000001, NaN]) {
    actor.base.health.points = value
    assert.throws(() => api.readConvertedSelectedMaximumHp(actor, host), /explicit signed32/)
  }
  actor.base.health.points = undefined
  assert.equal(
    api.readConvertedSelectedMaximumHp(actor, host),
    12,
    'undefined restores the genuine inherited points rather than deleting that source field',
  )
})
test('current flag mappings retain all whitelisted bits and refuse cross-type fields or unknown names', async t => {
  const f = await fixture(t),
    portal = await f.create('Portal'),
    container = await f.create('Container'),
    scenery = await f.create('Scenery')
  const names = [
    'Locked',
    'Jammed',
    'MagicallyHeld',
    'NeverLocked',
    'AlwaysLocked',
    'LockedDay',
    'LockedNight',
    'Busted',
    'Sticky',
  ]
  portal.actor.portal.flags.add(names)
  container.actor.container.flags.add([...names, 'InvenSpawnOnce', 'InvenSpawnIndependent'])
  scenery.actor.scenery.flags.add(
    'NoAutoAnimate Busted Nocturnal MarksTownmap IsFire Respawnable SoundSmall SoundMedium SoundExtraLarge UnderAll Respawning'.split(
      ' ',
    ),
  )
  assert.equal(api.readConvertedSelectedFlags(portal.actor, 0x2e, portal.host), 0x1ff)
  assert.equal(api.readConvertedSelectedFlags(container.actor, 0x38, container.host), 0x7ff)
  assert.equal(api.readConvertedSelectedFlags(scenery.actor, 0x45, scenery.host), 0x7ff)
  portal.actor.base.flags.add(['Invulnerable', 'Teleported', 'Off'])
  assert.equal(api.readConvertedSelectedFlags(portal.actor, 0x13, portal.host), 0x40400002)
  assert.throws(() => api.readConvertedSelectedFlags(portal.actor, 0x38, portal.host), /field does not belong/)
  portal.actor.portal.flags.remove('Sticky')
  portal.actor.portal.flags.add('InventedFlag')
  assert.throws(() => api.readConvertedSelectedFlags(portal.actor, 0x2e, portal.host), /unknown converted flag/)
})
test('Scenery icon requires no health, lock, calendar or raw ART field', async t => {
  const f = await fixture(t),
    { actor, host, events } = await f.create('Scenery')
  actor.base.health.points = undefined
  actor.visual.classes.current.rawId = undefined
  Object.defineProperty(host, 'hour', {
    get() {
      throw Error('unreached calendar capability was read')
    },
  })
  assert.equal(api.readConvertedSelectedIcon(actor, host), 437)
  assert.deepEqual(events, ['assert'])
})
test('Portal icon uses the current raw family3 bit10 and never substitutes legacy art selectors', async t => {
  const f = await fixture(t),
    { actor, host } = await f.create('Portal')
  for (const [aid, expected] of [
    [0x30000000, 786],
    [0x30000400, 436],
    [0x30000401, 436],
    [0x20000400, 786],
    [0, 786],
  ]) {
    actor.visual.classes.current.rawId = aid
    assert.equal(api.readConvertedSelectedIcon(actor, host), expected)
  }
  const missing = await f.create('Portal', undefined, { rawArt: false })
  assert.throws(() => api.readConvertedSelectedIcon(missing.actor, missing.host), /raw ART identity/)
})
test('all nine native Container prototype cases subtract20 exactly once and preserve the default icon', async t => {
  const f = await fixture(t)
  for (const [basic, expected] of [
    [3023, 832],
    [3033, 834],
    [3034, 834],
    [3055, 835],
    [3056, 833],
    [3057, 837],
    [3058, 838],
    [3059, 839],
    [3060, 836],
    [900003, 435],
  ]) {
    const { actor, host } = await f.create('Container', basic + 20)
    assert.equal(api.readConvertedSelectedIcon(actor, host), expected)
  }
})
test('Container icon rejects a replaced canonical prototype and mismatched current prototype metadata', async t => {
  const f = await fixture(t),
    { actor, host } = await f.create('Container', 3043),
    prototype = f.manager.prototypes.get('3043')
  assert.equal(api.readConvertedSelectedIcon(actor, host), 832)
  f.manager.prototypes.delete('3043')
  assert.throws(() => api.readConvertedSelectedIcon(actor, host), /canonical prototype identity/)
  f.manager.prototypes.set('3043', prototype)
  actor.base.prototype = 3044
  assert.throws(() => api.readConvertedSelectedIcon(actor, host), /canonical prototype identity/)
  actor.base.prototype = 3043
})
test('readonly allocation review precedes every field access and expired or asynchronous capabilities cannot grant reads', async t => {
  const f = await fixture(t),
    { actor, host, events } = await f.create('Scenery')
  const operations = [
    () => api.readConvertedSelectedFlags(actor, 0x45, host),
    () => api.readConvertedSelectedMaximumHp(actor, host),
    () => api.readConvertedSelectedCurrentHp(actor, host),
    () => api.readConvertedSelectedIcon(actor, host),
  ]
  for (const operation of operations) operation()
  assert.deepEqual(events, ['assert', 'assert', 'assert', 'assert'])
  let reads = 0
  const guarded = {
      get base() {
        reads++
        throw Error('unreviewed fields')
      },
    },
    rejects = {
      assertCurrent() {
        throw Error('expired allocation')
      },
    }
  assert.throws(() => api.readConvertedSelectedCurrentHp(guarded, rejects), /expired allocation/)
  assert.equal(reads, 0)
  for (const assertCurrent of [async () => {}, () => Promise.resolve(), () => ({ then() {} }), () => 1])
    assert.throws(() => api.readConvertedSelectedMaximumHp(actor, { assertCurrent }), /synchronous|no value/)
  const lease = host.assertCurrent
  f.manager.removeEntity(actor)
  assert.throws(() => api.readConvertedSelectedIcon(actor, { assertCurrent: lease }), /exact current allocation/)
})

test('native lockability checks basic prototype before flags and does not read an unreached clock', async t => {
  const f = await fixture(t),
    junk = await f.create('Container', 3043),
    scenery = await f.create('Scenery'),
    portal = await f.create('Portal')
  for (const row of [junk, scenery, portal])
    Object.defineProperty(row.host, 'hour', {
      get() {
        throw Error('unreached hour getter')
      },
    })
  junk.actor.container.flags.add('Locked')
  assert.equal(
    api.readConvertedSelectedLocked(junk.actor, junk.host),
    false,
    'raw prototype3043 maps once to native junk-pile basic3023',
  )
  assert.equal(api.readConvertedSelectedLocked(scenery.actor, scenery.host), false)
  portal.actor.portal.flags.add(['Locked', 'Busted'])
  assert.equal(api.readConvertedSelectedLocked(portal.actor, portal.host), false)
  portal.actor.portal.flags.remove('Busted')
  portal.actor.portal.flags.add('NeverLocked')
  assert.equal(api.readConvertedSelectedLocked(portal.actor, portal.host), false)
  assert.deepEqual(junk.events, ['assert'])
  assert.deepEqual(scenery.events, ['assert'])
  assert.deepEqual(portal.events, ['assert', 'assert'])
})
test('ordinary lock getter reaches the native hour read and never invents Locked from other flags', async t => {
  const f = await fixture(t),
    row = await f.create('Portal')
  assert.throws(() => api.readConvertedSelectedLocked(row.actor, row.host), /hour capability/)
  row.events.length = 0
  row.host.hour = () => {
    row.events.push('hour')
    return 15
  }
  row.actor.portal.flags.add(['AlwaysLocked', 'MagicallyHeld', 'Jammed'])
  assert.equal(api.readConvertedSelectedLocked(row.actor, row.host), false)
  assert.deepEqual(row.events, ['assert', 'hour', 'assert'])
  row.actor.portal.flags.add('Locked')
  assert.equal(api.readConvertedSelectedLocked(row.actor, row.host), true)
})
test('day and night lock boundaries are7 and22 independently of the general6/18 daytime predicate', async t => {
  const f = await fixture(t)
  for (const type of ['Portal', 'Container']) {
    const row = await f.create(type),
      flags = type === 'Portal' ? row.actor.portal.flags : row.actor.container.flags
    let hour = 0
    row.host.hour = () => hour
    flags.add(['Locked', 'LockedDay'])
    for (const [value, expected] of [
      [0, false],
      [6, false],
      [7, true],
      [18, true],
      [21, true],
      [22, false],
      [23, false],
    ]) {
      hour = value as number
      assert.equal(api.readConvertedSelectedLocked(row.actor, row.host), expected)
    }
    flags.remove('LockedDay')
    flags.add('LockedNight')
    for (const [value, expected] of [
      [0, true],
      [6, true],
      [7, false],
      [18, false],
      [21, false],
      [22, true],
      [23, true],
    ]) {
      hour = value as number
      assert.equal(api.readConvertedSelectedLocked(row.actor, row.host), expected)
    }
    flags.add('LockedDay')
    for (hour = 0; hour < 24; hour++)
      assert.equal(
        api.readConvertedSelectedLocked(row.actor, row.host),
        false,
        'both time flags have no common allowed hour',
      )
  }
})
test('clock return validation is synchronous and a clock callback cannot reuse an expired object lease', async t => {
  const f = await fixture(t),
    row = await f.create('Container')
  row.actor.container.flags.add('Locked')
  for (const value of [-1, 24, 1.5, undefined, null]) {
    row.host.hour = () => value
    assert.throws(() => api.readConvertedSelectedLocked(row.actor, row.host), /native calendar hour/)
  }
  row.host.hour = () => Promise.resolve(15)
  assert.throws(() => api.readConvertedSelectedLocked(row.actor, row.host), /synchronously/)
  row.host.hour = () => {
    f.manager.removeEntity(row.actor)
    return 15
  }
  assert.throws(() => api.readConvertedSelectedLocked(row.actor, row.host), /exact current allocation/)
})
test('the existing saved OriginalCalendar serves owned timed locks without another clock or mutation during read', async t => {
  const f = await fixture(t),
    row = await f.create('Portal'),
    bytes = Buffer.from('// Owned clock source\n{4}{1885}\n{5}{15}\n'),
    descriptor = {
      format: 'openarcanum-original-calendar',
      version: 1,
      profile: 'source-arcanum-calendar-v1',
      sourceEntry: 'rules/gameinit.mes',
      source: { path: 'owned/GameInit.mes', sha256: createHash('sha256').update(bytes).digest('hex') },
    },
    content = await api.loadOriginalCalendar(descriptor, {
      async readBytes() {
        return bytes
      },
    }),
    calendar = new api.Calendar(content)
  t.after(() => calendar.dispose())
  row.actor.portal.flags.add(['Locked', 'LockedDay'])
  const before = calendar.snapshot()
  row.host.hour = () => calendar.hour()
  assert.equal(api.readConvertedSelectedLocked(row.actor, row.host), true)
  assert.deepEqual(calendar.snapshot(), before)
  row.host.hour = () => api.originalDateTimeHour(calendar.dateTimeAt(10 * 3600000))
  assert.equal(api.readConvertedSelectedLocked(row.actor, row.host), false, 'candidate world clock reaches01:00')
  assert.deepEqual(calendar.snapshot(), before, 'projecting a sealed candidate time does not advance live state')
})
