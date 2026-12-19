// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  fs = require('node:fs/promises') as typeof import('node:fs/promises'),
  os = require('node:os') as typeof import('node:os'),
  crypto = require('node:crypto') as typeof import('node:crypto'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './@openarcanum/original-formats/src/mes/OriginalWeaponEyeCandy.cts'",
          "export * from './@openarcanum/agate/src/server/authority/OriginalWeaponEyeCandyContent'",
          "export * from './@openarcanum/agate/src/server/combat/OriginalAttackWeaponEffects'",
          "export {captureContentIdentity} from './@openarcanum/agate/src/server/authority/ContentIdentity'",
          "export {default as AssetLoader} from './@openarcanum/agate/src/shared/assets/AssetLoader'",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'weapon-eye-candy-tests.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const hash = (b: Uint8Array) => crypto.createHash('sha256').update(b).digest('hex')
async function fixture(
  t: import('node:test').TestContext,
  source = '{0}{owned name}{1}{}{2}{populated owned effect}{11}{}',
) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'weapon-fx-owned-')),
    bytes = Buffer.from(source),
    loader = new api.AssetLoader(),
    old = Object.getOwnPropertyDescriptor(globalThis, 'lle'),
    oldAGate = Object.getOwnPropertyDescriptor(globalThis, 'AGate')
  Object.defineProperty(globalThis, 'lle', { configurable: true, value: () => {} })
  Object.defineProperty(globalThis, 'AGate', {
    configurable: true,
    value: {
      getDataPath: (file: string) => (path.isAbsolute(file) ? file : path.join(directory, file)),
      getAppPath: (file: string) => (path.isAbsolute(file) ? file : path.join(directory, file)),
    },
  })
  await fs.mkdir(path.join(directory, 'rules'), { recursive: true })
  await fs.mkdir(path.join(directory, 'source/rules'), { recursive: true })
  await fs.writeFile(path.join(directory, 'source/rules/WeaponEyeCandy.mes'), bytes)
  const header = {
    format: 'openarcanum-original-weapon-eye-candy',
    version: 1,
    source: { path: 'source/rules/WeaponEyeCandy.mes', bytes: bytes.length, sha256: hash(bytes) },
  }
  const headerFile = path.join(directory, 'rules/OriginalWeaponEyeCandy.json')
  await fs.writeFile(headerFile, JSON.stringify(header))
  const capture = api.captureContentIdentity(loader, { dataPath: directory })
  await loader.loadJsonFile(headerFile)
  const owners: any[] = []
  const load = async () => {
    const owner = await api.loadOriginalWeaponEyeCandyContent(capture, loader)
    owners.push(owner)
    return owner
  }
  t.after(async () => {
    for (const owner of owners) owner.dispose()
    try {
      capture.finish('owned')
    } catch {}
    loader.loadedAssets.clear()
    loader.pendingAssets.clear()
    if (old) Object.defineProperty(globalThis, 'lle', old)
    else Reflect.deleteProperty(globalThis, 'lle')
    if (oldAGate) Object.defineProperty(globalThis, 'AGate', oldAGate)
    else Reflect.deleteProperty(globalThis, 'AGate')
    await fs.rm(directory, { recursive: true, force: true })
  })
  return { directory, bytes, loader, capture, load, header, headerFile }
}
test('weapon catalog starts at row1 with five fields and stops at the first missing first-field row', () => {
  const bytes = Buffer.from(
      '{0}{name}{1}{}{3}{owned effect}{10}{next name}{11}{}{15}{last}{20}{gap name}{31}{unreachable}',
    ),
    index = api.parseOriginalWeaponEyeCandy(bytes)
  assert.equal(index.loadedGroups, 2)
  assert.equal(index.stoppedAtRow, 21)
  assert.equal(index.entries.length, 10)
  assert.deepEqual(index.entries[0], { id: 0, row: 1, basicPrototypeId: 6029, componentIndex: 0, text: '' })
  assert.equal(index.entries[1].text, null)
  assert.equal(index.entries[2].text, 'owned effect')
  assert.equal(index.entries[9].text, 'last')
  assert.deepEqual(
    index.unaddressedRows.map(row => row.row),
    [0, 10, 20, 31],
  )
  bytes.fill(0)
  assert.equal(index.entries[2].text, 'owned effect')
  assert.ok(Object.isFrozen(index.entries[2]))
  assert.deepEqual(api.originalWeaponEyeCandyAddress(6035, 0), { id: 30, row: 61 })
  assert.equal(api.parseOriginalWeaponEyeCandy(Buffer.from('{0}{only name}{11}{}')).loadedGroups, 0)
  for (const [basic, component] of [
    [6028, 0],
    [6541, 0],
    [6029, -1],
    [6029, 5],
    [6029, 0.1],
  ])
    assert.throws(() => api.originalWeaponEyeCandyAddress(basic, component), /WeaponEyeCandy/)
})
test('weapon catalog capacity750 does not truncate a longer contiguous native prefix', () => {
  const rows = Array.from({ length: 151 }, (_, i) => `{${i * 10 + 1}}{}`),
    index = api.parseOriginalWeaponEyeCandy(Buffer.from(rows.join('')))
  assert.equal(index.entries.length, 755)
  assert.equal(index.loadedGroups, 151)
  assert.throws(
    () =>
      api.parseOriginalWeaponEyeCandy(Buffer.from(Array.from({ length: 513 }, (_, i) => `{${i * 10 + 1}}{}`).join(''))),
    /exceeds512/,
  )
})
test('real captured catalog seals exact bytes preserves empty versus missing rows and revokes disposed owners', async t => {
  const f = await fixture(t),
    owner = await f.load()
  assert.match(owner.identity, /^[a-f0-9]{64}$/)
  assert.equal(api.readOriginalWeaponEyeCandyEntry(owner, 6029, 0).text, '')
  assert.equal(api.readOriginalWeaponEyeCandyEntry(owner, 6029, 2).text, null)
  assert.equal(api.readOriginalWeaponEyeCandyEntry(owner, 6029, 1).text, 'populated owned effect')
  const identity = f.capture.finish('owned')
  assert.match(identity, /^[a-f0-9]{64}$/)
  assert.equal(api.readOriginalWeaponEyeCandyEntry(owner, 6030, 0).text, '')
  assert.throws(() => api.readOriginalWeaponEyeCandyEntry(owner, 6031, 0), /loaded prefix/)
  await assert.rejects(f.load(), /finalized or replaced/)
  assert.throws(() => api.readOriginalWeaponEyeCandyEntry({ ...owner }, 6029, 0), /unminted/)
  owner.dispose()
  assert.throws(() => api.readOriginalWeaponEyeCandyEntry(owner, 6029, 0), /disposed/)
})
test('captured weapon catalogs reject foreign loaders replaced byte readers and changed source bytes', async t => {
  const f = await fixture(t),
    other = new api.AssetLoader()
  await assert.rejects(api.loadOriginalWeaponEyeCandyContent(f.capture, other), /Foreign captured/)
  await assert.rejects(
    api.loadOriginalWeaponEyeCandyContent(f.capture, Object.create(api.AssetLoader.prototype)),
    /constructed|AssetLoader/,
  )
  const original = f.loader.loadFile
  f.loader.loadFile = original
  await assert.rejects(f.load(), /canonical AssetLoader/)
  delete f.loader.loadFile
  await fs.writeFile(path.join(f.directory, 'source/rules/WeaponEyeCandy.mes'), Buffer.from('{1}{changed}'))
  await assert.rejects(f.load(), /bytes\/hash differ/)
})
function effectFixture(type = 16) {
  const calls: any[] = [],
    host = {
      guard: <T,>(body: () => T): T => body(),
      objectType: (id: string) => {
        calls.push(['type', id])
        return type
      },
      equippedWeapon: (id: string, slot: number) => {
        calls.push(['equipped', id, slot])
        return 'weapon'
      },
      currentAid: (id: string) => {
        calls.push(['aid', id])
        return 0x2a101d28
      },
      basicPrototype: (id: string) => {
        calls.push(['prototype', id])
        return 6035
      },
      artRotation: (aid: number) => {
        calls.push(['rotation', aid])
        return 3
      },
      effect: (target: string, index: number, rotation: number, component: number) => {
        calls.push(['effect', target, index, rotation, component])
        return 0
      },
      assertion: (line: number): never => {
        throw Error('assertion ' + line)
      },
    }
  return { calls, host }
}
test('native4377C0 preserves actor weapon lookup current AID basic-prototype index and rotation order', () => {
  const f = effectFixture()
  assert.equal(api.startOriginalAttackWeaponEyeCandy('source', 'target', 0, f.host), 0)
  assert.deepEqual(f.calls, [
    ['type', 'source'],
    ['equipped', 'source', 1004],
    ['aid', 'source'],
    ['prototype', 'weapon'],
    ['rotation', 0x2a101d28],
    ['effect', 'target', 30, 3, 0],
  ])
  const weapon = effectFixture(5)
  assert.equal(api.startOriginalAttackWeaponEyeCandy('weapon', 'target', 0, weapon.host), 0)
  assert.equal(
    weapon.calls.some(row => row[0] === 'equipped'),
    false,
  )
  assert.deepEqual(
    weapon.calls.find(row => row[0] === 'prototype'),
    ['prototype', 'weapon'],
  )
})
test('native4377C0 keeps null invalid type and unequipped paths lazy and refuses unowned secondary effects', () => {
  const f = effectFixture()
  assert.equal(api.startOriginalAttackWeaponEyeCandy(null, 'target', 0, f.host), 0)
  assert.deepEqual(f.calls, [])
  const invalid = effectFixture(3)
  assert.equal(api.startOriginalAttackWeaponEyeCandy('source', 'target', 0, invalid.host), 0)
  assert.deepEqual(invalid.calls, [['type', 'source']])
  assert.equal(
    api.startOriginalAttackWeaponEyeCandy('source', 'target', 0, { ...f.host, equippedWeapon: () => null }),
    0,
  )
  for (const component of [-1, 5])
    assert.throws(() => api.startOriginalAttackWeaponEyeCandy(null, null, component, f.host), /assertion/)
  assert.throws(
    () => api.startOriginalAttackWeaponEyeCandy('source', 'target', 3, { ...f.host, effect: () => 1 }),
    /secondary weapon impact/,
  )
  assert.throws(
    () =>
      api.startOriginalAttackWeaponEyeCandy('source', 'target', 0, {
        ...f.host,
        guard: async (body: () => unknown) => body(),
      }),
    /synchronously/,
  )
  assert.throws(
    () => api.startOriginalAttackWeaponEyeCandy('source', 'target', 0, { ...f.host, basicPrototype: () => NaN }),
    /integer operands/,
  )
  assert.throws(
    () => api.startOriginalAttackWeaponEyeCandy('source', 'target', 0, { ...f.host, effect: () => Promise.resolve(1) }),
    /synchronous native result/,
  )
})

test('native projectile speed parser preserves initializer zero decimal prefixes signs and unsigned wrapping', () => {
  for (const [text, expected] of [
    [null, 0],
    ['', 0],
    [' \t', 0],
    ['Proj Speed: 1', 1],
    ['\tProj Speed: -1', 0xffffffff],
    ['Proj Speed: +4294967295junk', 0xffffffff],
    ['Proj Speed: -2147483649', 0x7fffffff],
    ['Proj Speed: 4294967296', 0],
    ['Proj Speed: nope', 0],
    ['Proj Speed: 0x40', 0],
    ['Proj Speed: 7, Proj Speed: 8', 7],
  ])
    assert.equal(api.originalWeaponProjectileSpeed(text), expected, String(text))
  for (const text of ['Sound: 1, Proj Speed: 2', 'proj speed: 2', 'Proj Speed: \u00e9'])
    assert.throws(() => api.originalWeaponProjectileSpeed(text), /AnimFX|ASCII/)
})
test('projectile speed lookup uses the genuine captured table prefix and distinguishes missing index from initialized missing row', async t => {
  const f = await fixture(t, '{1}{}{3}{Proj Speed: 1}{11}{}'),
    owner = await f.load()
  f.capture.finish('owned')
  assert.equal(api.readOriginalWeaponProjectileSpeed(owner, 2), 1)
  assert.equal(api.readOriginalWeaponProjectileSpeed(owner, 7), 0)
  assert.equal(api.readOriginalWeaponProjectileSpeed(owner, 12), null)
  for (const key of [-3, 0, 3, 2.5, NaN])
    assert.throws(() => api.readOriginalWeaponProjectileSpeed(owner, key), /component key/)
  assert.throws(() => api.readOriginalWeaponProjectileSpeed({ ...owner }, 2), /unminted/)
  owner.dispose()
  assert.throws(() => api.readOriginalWeaponProjectileSpeed(owner, 2), /disposed/)
})

test('release4377C0 uses the combat weapon override and checks its type before AID and catalog access', () => {
  const f = effectFixture()
  f.host.objectType = (id: string) => {
    f.calls.push(['type', id])
    return id === 'source' ? 16 : 5
  }
  assert.equal(
    api.startOriginalAttackWeaponEyeCandy('source', 'source', 1, f.host, {
      flags: 0x50202,
      weaponId: 'context-weapon',
    }),
    0,
  )
  assert.deepEqual(f.calls, [
    ['type', 'source'],
    ['type', 'context-weapon'],
    ['aid', 'source'],
    ['prototype', 'context-weapon'],
    ['rotation', 0x2a101d28],
    ['effect', 'source', 31, 3, 1],
  ])
})
test('release4377C0 keeps null invalid and direct weapon context paths lazy', () => {
  const poison = new Proxy(
    {},
    {
      get() {
        throw Error('unreached context supplier')
      },
      getOwnPropertyDescriptor() {
        throw Error('unreached context supplier')
      },
    },
  )
  for (const [source, type] of [
    [null, 16],
    ['source', 7],
    ['source', 5],
  ] as const) {
    const f = effectFixture(type)
    assert.equal(api.startOriginalAttackWeaponEyeCandy(source, 'target', 1, f.host, poison), 0)
  }
  const absent = effectFixture()
  assert.equal(
    api.startOriginalAttackWeaponEyeCandy('source', 'target', 1, absent.host, { flags: 0x40000, weaponId: null }),
    0,
  )
  assert.deepEqual(absent.calls, [['type', 'source']])
  const invalid = effectFixture()
  assert.equal(
    api.startOriginalAttackWeaponEyeCandy('source', 'target', 1, invalid.host, {
      flags: 0x40000,
      weaponId: 'not-weapon',
    }),
    0,
  )
  assert.deepEqual(invalid.calls, [
    ['type', 'source'],
    ['type', 'not-weapon'],
  ])
  let reads = 0
  const unused = Object.defineProperty({ flags: 0 }, 'weaponId', {
      get() {
        reads++
        throw Error('unused weapon')
      },
    }),
    equipped = effectFixture()
  assert.equal(api.startOriginalAttackWeaponEyeCandy('source', 'target', 1, equipped.host, unused), 0)
  assert.equal(reads, 0)
  assert.ok(equipped.calls.some(row => row[0] === 'equipped'))
})
test('release4377C0 rejects reached context accessors proxies and asynchronous override types without invoking them', () => {
  let reads = 0
  for (const context of [
    new Proxy(
      {},
      {
        get() {
          reads++
          throw Error('proxy')
        },
        getOwnPropertyDescriptor() {
          reads++
          throw Error('proxy')
        },
      },
    ),
    Object.defineProperty({}, 'flags', {
      get() {
        reads++
        throw Error('flags getter')
      },
    }),
    Object.defineProperty({ flags: 0x40000 }, 'weaponId', {
      get() {
        reads++
        throw Error('weapon getter')
      },
    }),
    { flags: NaN, weaponId: null },
    { flags: 0x40000, weaponId: {} },
    { flags: 0x40000, weaponId: Promise.resolve('weapon') },
  ] as unknown[]) {
    const f = effectFixture()
    assert.throws(() => api.startOriginalAttackWeaponEyeCandy('source', 'target', 1, f.host, context), /combat|weapon/)
  }
  assert.equal(reads, 0)
  const f = effectFixture()
  f.host.objectType = (id: string) => (id === 'source' ? 16 : (Promise.resolve(5) as any))
  assert.throws(
    () => api.startOriginalAttackWeaponEyeCandy('source', 'target', 1, f.host, { flags: 0x40000, weaponId: 'weapon' }),
    /synchronous weapon type/,
  )
  assert.equal(f.calls.length, 0)
})
