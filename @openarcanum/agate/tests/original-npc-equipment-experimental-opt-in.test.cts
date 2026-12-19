// SPDX-License-Identifier: GPL-3.0-or-later
// Test-only lexical export of the defining module's captured process choice.
// This does not create an Equipment owner, Source role or diagnostic authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs') as typeof import('node:fs')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  target = path.join(root, '@openarcanum/agate/src/server/authority/AuthorityOriginalNpcEquipment.ts'),
  key = 'OPENARCANUM_EXPERIMENTAL_NPC_EQUIPMENT_PROJECTION'
let code: string
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {experimentalSelectionEnabledForTest} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcEquipment'",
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
      plugins: [
        {
          name: 'captured-equipment-config-test-export',
          setup(builder) {
            builder.onLoad({ filter: /AuthorityOriginalNpcEquipment\.ts$/ }, args =>
              args.path === target
                ? {
                    contents:
                      fs.readFileSync(args.path, 'utf8') +
                      '\nexport function experimentalSelectionEnabledForTest(){return experimentalEquipmentProjection}\n',
                    loader: 'ts',
                    resolveDir: path.dirname(args.path),
                  }
                : undefined,
            )
          },
        },
      ],
    })
  code = built.outputFiles[0]!.text
})
function withModule(value: string | undefined, body: (read: () => boolean) => void) {
  const previous = process.env[key]
  try {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
    const loaded = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
    loaded.filename = __filename + '.bundle.cjs'
    loaded.paths = Module._nodeModulePaths(root)
    loaded._compile(code, loaded.filename)
    const actual = loaded.exports as { experimentalSelectionEnabledForTest(): boolean }
    body(actual.experimentalSelectionEnabledForTest)
  } finally {
    if (previous === undefined) delete process.env[key]
    else process.env[key] = previous
  }
}

test('equipment projection defaults to legacy when its module loads without explicit opt-in', () => {
  withModule(undefined, read => {
    assert.equal(read(), false)
    process.env[key] = '1'
    assert.equal(read(), false, 'a later environment edit cannot enable an already loaded module')
  })
})

test('equipment projection treats an invalid development opt-in as immutable legacy selection', () => {
  withModule('true', read => {
    assert.equal(read(), false)
    process.env[key] = '1'
    assert.equal(read(), false, 'only the exact value at module evaluation is selected')
  })
})

test('equipment projection accepts exact module-load opt-in and ignores later environment removal', () => {
  withModule('1', read => {
    assert.equal(read(), true)
    delete process.env[key]
    assert.equal(read(), true)
    process.env[key] = '0'
    assert.equal(read(), true, 'world lifetime cannot toggle the captured development choice')
  })
})
