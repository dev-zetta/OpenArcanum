// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric preliminary exclusions only; a true result grants no pickup effect.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalNpcAgendaPickup'",
          "export {parseOriginalObject} from '@openarcanum/original-formats/maps/OriginalObject'",
          "export {resolveOriginalEntityFields} from '@openarcanum/original-formats/maps/OriginalEntityProjection'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'native-agenda-pickup-tests.ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const item = (host: any) => api.originalNpcAgendaPickupItemPassesPreliminaryFilters(host),
  container = (id: any) => api.originalNpcAgendaPickupContainerPassesPreliminaryFilter(id)
const refused = (body: () => unknown, detail: RegExp) =>
  assert.throws(
    body,
    (error: any) =>
      error?.code === 'UNSUPPORTED_ORIGINAL_NPC_AGENDA_PICKUP' &&
      /^Original NPC agenda pickup:/.test(error.message) &&
      detail.test(error.message),
  )

test('native pickup item preliminary filters read flags before signed nonzero worth and stop at either excluded bit', () => {
  for (const flags of [0x10, 0x80000, 0x80010, 0xffffffff, -1]) {
    const calls: string[] = []
    assert.equal(
      item({
        itemFlags() {
          calls.push('flags')
          return flags
        },
        itemWorth() {
          calls.push('worth')
          throw Error('excluded flags must not read worth')
        },
      }),
      false,
    )
    assert.deepEqual(calls, ['flags'])
  }
  for (const worth of [0, -0, 1, -1, -0x80000000, 0x7fffffff]) {
    const calls: string[] = []
    assert.equal(
      item({
        itemFlags() {
          calls.push('flags')
          return 0x180
        },
        itemWorth() {
          calls.push('worth')
          return worth
        },
      }),
      worth !== 0,
    )
    assert.deepEqual(
      calls,
      ['flags', 'worth'],
      'CanUseBox and NeedsTarget do not exclude pickup; negative worth remains nonzero',
    )
  }
  assert.equal(
    item({ itemFlags: () => -0x80000000, itemWorth: () => 1 }),
    true,
    'a proper signed DWORD is normalized before testing only80010',
  )
})

test('native pickup preliminary reads are fresh and preserve exact synchronous port failures', () => {
  const calls: string[] = [],
    fault = Error('actual preliminary scalar port fault')
  let flags = 0x10,
    worth = 0
  const host = {
    itemFlags() {
      calls.push('flags')
      return flags
    },
    itemWorth() {
      calls.push('worth')
      return worth
    },
  }
  assert.equal(item(host), false)
  flags = 0
  assert.equal(item(host), false)
  worth = -7
  assert.equal(item(host), true)
  assert.deepEqual(calls, ['flags', 'flags', 'worth', 'flags', 'worth'])
  let later = 0
  assert.throws(
    () =>
      item({
        itemFlags() {
          throw fault
        },
        itemWorth() {
          later++
          return 1
        },
      }),
    (error: unknown) => error === fault,
  )
  assert.equal(later, 0)
  assert.throws(
    () =>
      item({
        itemFlags: () => 0,
        itemWorth() {
          throw fault
        },
      }),
    (error: unknown) => error === fault,
  )
})

test('native pickup container preliminary filter decodes the database prototype DWORD and subtracts20 exactly', () => {
  for (const [id, expected] of [
    [3043, true],
    [3045, false],
    [3023, false],
    [0, false],
    [20, false],
    [0x7fffffff, false],
    [0x80000000, false],
    [0xffffffff, false],
    [-1, false],
    [-0x80000000, false],
  ] as const)
    assert.equal(container(id), expected, 'prototype database ID ' + id)
  assert.equal(container(3043), true, 'normalized0BCF comes from database3043, not a copied description index3023')
})

test('malformed or async item flags refuse before worth without reading object or Proxy properties', () => {
  let observed = 0,
    later = 0
  const thenable = Object.defineProperty({}, 'then', {
      get() {
        observed++
        throw Error('then must not be read')
      },
    }),
    proxy = new Proxy(
      {},
      {
        get() {
          observed++
          throw Error('numeric Proxy must not be read')
        },
      },
    ),
    revoked = Proxy.revocable({}, {})
  revoked.revoke()
  for (const value of [
    undefined,
    null,
    true,
    '0',
    1n,
    Symbol('flags'),
    new Number(0),
    NaN,
    Infinity,
    -Infinity,
    0.5,
    -0x80000001,
    0x100000000,
    thenable,
    proxy,
    revoked.proxy,
    Promise.resolve(0),
  ]) {
    refused(
      () =>
        item({
          itemFlags: () => value,
          itemWorth() {
            later++
            return 1
          },
        }),
      /native DWORD required/,
    )
  }
  refused(
    () =>
      item({
        async itemFlags() {
          return 0
        },
        itemWorth() {
          later++
          return 1
        },
      }),
    /native DWORD required/,
  )
  assert.equal(observed, 0)
  assert.equal(later, 0)
})

test('malformed or async worth refuses signed32 without coercion and rejected flags leave async worth unread', () => {
  let observed = 0,
    flags = 0,
    worth = 0
  const thenable = Object.defineProperty({}, 'then', {
      get() {
        observed++
        throw Error('then must not be read')
      },
    }),
    proxy = new Proxy(
      {},
      {
        get() {
          observed++
          throw Error('worth Proxy must not be read')
        },
      },
    )
  for (const value of [
    undefined,
    null,
    false,
    '1',
    1n,
    Symbol('worth'),
    new Number(1),
    NaN,
    Infinity,
    -Infinity,
    0.25,
    -0x80000001,
    0x80000000,
    0xffffffff,
    thenable,
    proxy,
    Promise.resolve(1),
  ]) {
    refused(
      () =>
        item({
          itemFlags() {
            flags++
            return 0
          },
          itemWorth() {
            worth++
            return value
          },
        }),
      /native signed32 ITEM_WORTH required/,
    )
  }
  assert.equal(flags, 17)
  assert.equal(worth, 17)
  refused(
    () =>
      item({
        itemFlags: () => 0,
        async itemWorth() {
          return 1
        },
      }),
    /native signed32 ITEM_WORTH required/,
  )
  let unreached = 0
  assert.equal(
    item({
      itemFlags: () => 0x10,
      async itemWorth() {
        unreached++
        return 1
      },
    }),
    false,
  )
  assert.equal(observed, 0)
  assert.equal(unreached, 0)
})

test('container preliminary numeric admission rejects malformed asynchronous and uncoerced prototype values', () => {
  let observed = 0
  const thenable = Object.defineProperty({}, 'then', {
      get() {
        observed++
        throw Error('then must not be read')
      },
    }),
    proxy = new Proxy(
      {},
      {
        get() {
          observed++
          throw Error('prototype Proxy must not be read')
        },
      },
    )
  for (const value of [
    undefined,
    null,
    true,
    '3043',
    3043n,
    Symbol('prototype'),
    new Number(3043),
    NaN,
    Infinity,
    -Infinity,
    3043.5,
    -0x80000001,
    0x100000be3,
    thenable,
    proxy,
    Promise.resolve(3043),
  ])
    refused(() => container(value), /native DWORD required/)
  assert.equal(observed, 0)
})

test('genuine Source Ginka Root and nearby barrel are preliminary negatives from their native MOB PRO and census projection', t => {
  const stage = path.join(root, 'local-data/workshops/source-npc-roster-attempt1'),
    reportPath = path.join(stage, 'staging-report.json')
  if (!fs.existsSync(reportPath)) {
    t.skip('requires the preserved original Source roster staging fixture')
    return
  }
  const hash = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex'),
    reportBytes = fs.readFileSync(reportPath)
  assert.equal(reportBytes.length, 5794622)
  assert.equal(hash(reportBytes), '55999ec0d325d32df06e750f7ecc39faf8e563b0b8c981a47461b5bc90236b4f')
  const report = JSON.parse(reportBytes.toString('utf8')),
    base = path.join(stage, 'data'),
    read = (name: string) => {
      const row = report.files.find((entry: any) => entry.path === name)
      assert.ok(row)
      const bytes = fs.readFileSync(path.join(base, name))
      assert.equal(bytes.length, row.bytes)
      assert.equal(hash(bytes), row.sha256)
      return bytes
    },
    descriptor = JSON.parse(read('rules/OriginalGroundSources.json').toString('utf8')).maps.find(
      (row: any) => row.mapId === 'Arcanum1-024-fixed',
    ),
    censusBytes = read(descriptor.census.path),
    census = JSON.parse(censusBytes.toString('utf8')),
    canonical = (value: any): any =>
      Array.isArray(value)
        ? value.map(canonical)
        : value && typeof value === 'object'
          ? Object.fromEntries(
              Object.keys(value)
                .sort()
                .map(key => [key, canonical(value[key])]),
            )
          : value,
    source = (relativePath: string, prototypeFile: string) => {
      const row = census.objects.find((entry: any) => entry.relativePath === relativePath)
      assert.ok(row)
      const mobile = descriptor.sources.find((entry: any) => entry.sourceEntry === row.sourceEntry),
        prototype = descriptor.sources.find(
          (entry: any) => entry.path === 'source/OriginalGround/proto/' + prototypeFile,
        )
      assert.ok(mobile)
      assert.ok(prototype)
      const mobBytes = read(mobile.path),
        proBytes = read(prototype.path)
      assert.equal(hash(mobBytes), mobile.sha256)
      assert.equal(hash(proBytes), prototype.sha256)
      const record = api.parseOriginalObject(mobBytes, { storage: 'mobile', sourceEntry: mobile.sourceEntry }),
        pro = api.parseOriginalObject(proBytes, { storage: 'prototype', sourceEntry: prototype.sourceEntry }),
        fields = api.resolveOriginalEntityFields(record, pro),
        projected = JSON.parse(read(relativePath).toString('utf8'))
      assert.equal(record.sourceSha256, row.sourceSha256)
      assert.equal(record.prototype, row.prototypeId)
      assert.equal(projected.Base.prototype, record.prototype)
      assert.equal(hash(JSON.stringify(canonical(projected))), row.projectedDocumentSha256)
      return { record, fields, projected }
    }
  assert.equal(hash(censusBytes), descriptor.census.sha256)
  const prefix = 'Arcanum1-024-fixed/Sector/1315/1407/',
    food = source(prefix + 'Food/C811837C-8A68-45E8-98F2-5F2999B0E111.json', '010081 - Food.pro'),
    barrel = source(prefix + 'Container/C48E8A1C-D15C-4416-9C10-0130910AC263.json', '003045 - Container.pro')
  assert.equal(food.record.typeId, 9)
  assert.equal(food.fields.ITEM_FLAGS, 0x180)
  assert.equal(food.fields.ITEM_WORTH, 0)
  assert.equal(food.projected.Item.worth, food.fields.ITEM_WORTH)
  assert.equal(food.projected.Item.parent, null)
  assert.equal(food.fields.FLAGS & 0x1003, 0)
  const calls: string[] = []
  assert.equal(
    item({
      itemFlags() {
        calls.push('flags')
        return food.fields.ITEM_FLAGS
      },
      itemWorth() {
        calls.push('worth')
        return food.fields.ITEM_WORTH
      },
    }),
    false,
  )
  assert.deepEqual(calls, ['flags', 'worth'])
  assert.deepEqual(food.projected.Base.location, [84183, 90100])
  assert.equal(barrel.record.typeId, 2)
  assert.equal(barrel.record.prototypeId.kind, 'prototype')
  assert.equal(barrel.record.prototypeId.id, 3045)
  assert.equal(container(barrel.record.prototypeId.id), false)
  assert.equal(((barrel.record.prototypeId.id >>> 0) - 20) | 0, 3025)
  assert.equal(barrel.projected.Base.descIndex, 3025)
  assert.deepEqual(barrel.projected.Base.location, [84184, 90104])
  // These are real preliminary exclusions, not an inventory/effect success.
})
export type {}
