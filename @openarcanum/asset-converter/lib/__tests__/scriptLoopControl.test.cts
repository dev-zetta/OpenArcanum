const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { parseScript } =
  require('../../dist/src/scripts/BinaryScript.cjs') as typeof import('../../dist/src/scripts/BinaryScript.cjs')
const { actionCatalog, conditionCatalog } =
  require('../../dist/src/scripts/OpcodeCatalog.cjs') as typeof import('../../dist/src/scripts/OpcodeCatalog.cjs')
const { createSharedSymbolCatalog } =
  require('../../dist/src/scripts/SharedSymbolCatalog.cjs') as typeof import('../../dist/src/scripts/SharedSymbolCatalog.cjs')
const { emitScript, GENERATOR_VERSION } =
  require('../../dist/src/scripts/TypeScriptGenerator.cjs') as typeof import('../../dist/src/scripts/TypeScriptGenerator.cjs')
const { importGameScripts } =
  require('../../dist/src/scripts/GameScriptImporter.cjs') as typeof import('../../dist/src/scripts/GameScriptImporter.cjs')
import type { ScriptArchive } from '../../dist/src/scripts/GameScriptImporter.cjs'
interface Op {
  code: number
  operands?: readonly { type: number; value: number }[]
}
function bytes(rows: readonly { condition: Op; action: Op; otherwise?: Op }[]): Buffer {
  const b = Buffer.alloc(64 + rows.length * 132, 0xcc)
  b.writeUInt32LE(0, 0)
  b.writeUInt32LE(0, 4)
  b.fill(0, 8, 48)
  b.writeUInt32LE(0, 48)
  b.writeInt32LE(rows.length, 52)
  b.writeInt32LE(rows.length, 56)
  const put = (offset: number, op: Op) => {
    b.writeInt32LE(op.code, offset)
    for (const [i, v] of (op.operands ?? []).entries()) {
      b[offset + 4 + i] = v.type
      b.writeInt32LE(v.value, offset + 12 + i * 4)
    }
  }
  rows.forEach((r, i) => {
    put(64 + i * 132, r.condition)
    put(108 + i * 132, r.action)
    put(152 + i * 132, r.otherwise ?? { code: 0 })
  })
  return b
}
const eq: Op = {
  code: 4,
  operands: [
    { type: 3, value: 1 },
    { type: 3, value: 1 },
  ],
}
const loop: Op = { code: 18, operands: [{ type: 8, value: 0 }] }
const src = () =>
  bytes([
    { condition: eq, action: loop, otherwise: { code: 20 } },
    { condition: eq, action: { code: 19 } },
    { condition: { code: 0 }, action: { code: 19 } },
  ])
const hash = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')
const mes = (c: typeof actionCatalog) =>
  Buffer.from(
    c
      .map(v => `{${v.code}}{${v.operands.map(k => (k.startsWith('number') ? '(num)' : '(obj)')).join(' ')}}`)
      .join('\n'),
  )
function archive(script: Buffer): ScriptArchive {
  const files: Record<string, Buffer> = {
    'semes/action.mes': mes(actionCatalog),
    'semes/condition.mes': mes(conditionCatalog),
    'scr/01000Loops.scr': script,
  }
  return {
    names: async () => Object.keys(files),
    read: async n => {
      assert.ok(Object.hasOwn(files, n))
      return files[n]!
    },
  }
}

test('parsed conditional loop actions emit lazy returned flow and full editable scanner opcode metadata', () => {
  const original = parseScript(src(), 'scr/01000Loops.scr'),
    symbols = createSharedSymbolCatalog([], [], [original])
  const text = emitScript(original, symbols).text
  assert.equal(GENERATOR_VERSION, 4)
  assert.equal(conditionCatalog.length, 53)
  assert.equal(conditionCatalog[52]!.code, 52)
  assert.equal(actionCatalog.length, 142)
  assert.equal(actionCatalog[141]!.code, 141)
  assert.match(text, /if \(ctx\.game\.conditions\.eq\(1, 1\)\)/)
  assert.match(text, /return ctx\.game\.loopFor\(\(\) => ctx\.game\.select\(8\)\)/)
  assert.match(text, /return ctx\.game\.loopBreak\(\)/)
  assert.equal((text.match(/return ctx\.game\.loopEnd\(\)/g) ?? []).length, 2)
  assert.match(
    text,
    /loopFlow: \{ version: 1, rows: \[\{"condition":4,"action":18,"otherwise":20\},\{"condition":4,"action":19,"otherwise":0\},\{"condition":0,"action":19,"otherwise":0\}\]/,
  )
  assert.doesNotMatch(text, /actions\.loop|executeOpcode|programCounter|readFile|\.scr['"]/)
  const ordinary = parseScript(bytes([{ condition: { code: 0 }, action: { code: 2 } }]), 'scr/01001Plain.scr')
  assert.doesNotMatch(emitScript(ordinary, createSharedSymbolCatalog([], [], [ordinary])).text, /loopFlow/)
})

test('v4 reimport stages a candidate and preserves a pre-existing human-edited v3-style source and import state', async t => {
  const output = await fs.mkdtemp(path.join(os.tmpdir(), 'arcanum-loop-v3-upgrade-'))
  t.after(() => fs.rm(output, { recursive: true, force: true }))
  const script = src(),
    filename = 'src/scripts/01000_loops.ts'
  // Owned historical-style TS, not a retail source. The previous generator's
  // source identity formula is recorded explicitly with generatorVersion3.
  const v3 = `// Owned v3-style source\nfunction body(ctx: any) { ctx.game.actions.loopFor(ctx.game.select(8)); }\n`
  const edited = v3 + '// human edit retained across generator upgrade\n'
  const sourceIdentity = hash(
    JSON.stringify({
      generatorVersion: 3,
      scripts: [['scr/01000Loops.scr', hash(script)]],
      dialogues: [],
      actionMes: hash(mes(actionCatalog)),
      conditionMes: hash(mes(conditionCatalog)),
      flags: hash(Buffer.alloc(0)),
      variables: hash(Buffer.alloc(0)),
      reviewed: {},
    }),
  )
  const state =
    JSON.stringify({
      version: 1,
      sourceIdentity,
      files: [{ path: filename, sha256: hash(v3) }],
      scripts: 1,
      dialogues: 0,
    }) + '\n'
  await fs.mkdir(path.dirname(path.join(output, filename)), { recursive: true })
  await fs.writeFile(path.join(output, filename), edited)
  await fs.writeFile(path.join(output, 'import-state.json'), state)
  const result = await importGameScripts({
    archive: archive(script),
    output,
    globalFlags: Buffer.alloc(0),
    globalVariables: Buffer.alloc(0),
  })
  assert.equal(result.status, 'candidate')
  assert.deepEqual(result.editedFiles, [filename])
  assert.ok(result.candidate)
  assert.equal(await fs.readFile(path.join(output, filename), 'utf8'), edited)
  assert.equal(await fs.readFile(path.join(output, 'import-state.json'), 'utf8'), state)
  const newText = await fs.readFile(path.join(result.candidate!, filename), 'utf8')
  assert.match(newText, /return ctx\.game\.loopFor\(\(\) => ctx\.game\.select\(8\)\)/)
  assert.match(newText, /loopFlow:/)
  const comparison = JSON.parse(await fs.readFile(path.join(result.candidate!, 'comparison.json'), 'utf8'))
  assert.deepEqual(comparison.editedFiles, [filename])
  assert.notEqual(result.sourceIdentity, sourceIdentity)
})
