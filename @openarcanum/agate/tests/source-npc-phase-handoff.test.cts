// SPDX-License-Identifier: GPL-3.0-or-later
// Owned filesystem/parser negatives only. No game checkpoint is loaded and no
// synthetic receipt grants Source actor, draft, binding or writer authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const root = path.resolve(__dirname, '../../..'),
  keys = [
    'OPENARCANUM_SOURCE_NPC_HANDOFF_INPUT',
    'OPENARCANUM_SOURCE_NPC_HANDOFF_INPUT_BYTES',
    'OPENARCANUM_SOURCE_NPC_HANDOFF_INPUT_SHA256',
    'OPENARCANUM_SOURCE_NPC_PRODUCER_RECEIPT',
    'OPENARCANUM_SOURCE_NPC_PRODUCER_RECEIPT_BYTES',
    'OPENARCANUM_SOURCE_NPC_PRODUCER_RECEIPT_SHA256',
  ]
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      entryPoints: [path.join(__dirname, 'fixtures/SourceNpcPhaseHandoff.cts')],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    compiled = new Module(__filename + '.helper.cjs', module) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
  compiled.filename = __filename + '.helper.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function fixture(t: any) {
  await fs.mkdir(path.join(root, 'local-tmp/tests'), { recursive: true })
  const directory = await fs.mkdtemp(path.join(root, 'local-tmp/tests/owned-npc-handoff-')),
    previous = keys.map(key => process.env[key])
  for (const key of keys) delete process.env[key]
  t.after(async () => {
    for (let i = 0; i < keys.length; i++) {
      if (previous[i] === undefined) delete process.env[keys[i]!]
      else process.env[keys[i]!] = previous[i]
    }
    await fs.rm(directory, { recursive: true, force: true })
  })
  const source = path.join(__dirname, 'fixtures/SourceNpcPhaseHandoff.cts'),
    sourcePin = await api.pinSourceNpcPhaseFile(source),
    cohort = {
      version: 1,
      fixture: sourcePin,
      originalFixture: sourcePin,
      helperSource: sourcePin,
      ownedParserFixture: true,
    },
    stage = { map: 'Owned', henchmen: ['owned-a', 'owned-b'], ownedParserFixture: true },
    options = {
      root,
      directory: path.join(directory, 'scenario'),
      mode: 'idle-producer',
      cohort,
      stage,
      maximumCheckpointBytes: 1024 * 1024,
    },
    session = await api.openSourceNpcPhaseHandoff(options)
  await fs.mkdir(path.join(session.dataPath, 'Owned'), { recursive: true })
  await fs.writeFile(path.join(session.dataPath, 'Owned/Map.json'), '{}\n')
  const raw = 'Owned parser transport bytes; NOT a valid game checkpoint.\n'
  await fs.writeFile(session.idleSave, raw)
  await fs.writeFile(session.checkpointPath, raw)
  const p = await api.pinSourceNpcPhaseFile(session.idleSave),
    content = { bytes: p.bytes, sha256: p.sha256 },
    snapshots = { idle: { agenda: { contentIdentity: 'owned-agenda' } }, idlePin: content },
    facts = { scriptContentIdentity: 'owned-script', agendaContentIdentity: 'owned-agenda' }
  const env = (prefix: string, pin: any) => {
    process.env[prefix] = pin.path
    process.env[prefix + '_BYTES'] = String(pin.bytes)
    process.env[prefix + '_SHA256'] = pin.sha256
  }
  return { directory, options, session, snapshots, facts, env }
}
test('phase transport refuses paths outside an exclusive ignored scenario directory', async () => {
  await assert.rejects(
    () =>
      api.openSourceNpcPhaseHandoff({
        root,
        directory: path.join(root, 'README.md'),
        mode: 'idle-producer',
        cohort: {},
        stage: {},
        maximumCheckpointBytes: 1024,
      }),
    /dedicated ignored phase scenario/,
  )
})
test('phase output requires the original stopping ordinal and rejects raw object graphs', async t => {
  const f = await fixture(t)
  await assert.rejects(() => f.session.publish('idle', f.snapshots, 0, f.facts), /original stopping guard/)
  await assert.rejects(
    () => f.session.publish('idle', { ...f.snapshots, raw: new Map() }, 1, f.facts),
    /plain detached phase objects/,
  )
  await assert.rejects(() => fs.access(path.join(f.options.directory, 'idle-handoff.json')), /ENOENT/)
})
test('phase consumer refuses altered handoff bytes before using any expected image', async t => {
  const f = await fixture(t),
    manifest = await f.session.publish('idle', f.snapshots, 1, f.facts)
  await fs.appendFile(manifest.path, ' ')
  f.env('OPENARCANUM_SOURCE_NPC_HANDOFF_INPUT', manifest)
  f.env('OPENARCANUM_SOURCE_NPC_PRODUCER_RECEIPT', {
    path: path.join(f.directory, 'not-a-receipt.json'),
    bytes: 1,
    sha256: '0'.repeat(64),
  })
  await assert.rejects(
    () => api.openSourceNpcPhaseHandoff({ ...f.options, mode: 'departure-producer' }),
    /phase provenance pin changed/,
  )
})
test('phase consumer refuses a closed failed producer even with a pinned output file', async t => {
  const f = await fixture(t),
    manifest = await f.session.publish('idle', f.snapshots, 1, f.facts),
    receipt = path.join(f.directory, 'failed-receipt.json')
  await fs.writeFile(
    receipt,
    JSON.stringify({ outcome: { code: 1, signal: null }, sourcesUnchanged: true, watchdog: null }),
  )
  f.env('OPENARCANUM_SOURCE_NPC_HANDOFF_INPUT', manifest)
  f.env('OPENARCANUM_SOURCE_NPC_PRODUCER_RECEIPT', await api.pinSourceNpcPhaseFile(receipt))
  await assert.rejects(
    () => api.openSourceNpcPhaseHandoff({ ...f.options, mode: 'departure-producer' }),
    /closed successful stable-input receipt/,
  )
})
test('phase consumer refuses a successful exit without a complete non-skipped producer TAP pass', async t => {
  const f = await fixture(t),
    manifest = await f.session.publish('idle', f.snapshots, 1, f.facts),
    log = path.join(f.directory, 'failed-tap.log'),
    receipt = path.join(f.directory, 'bad-tap-receipt.json')
  await fs.writeFile(log, '# tests 1\n# pass 0\n# fail 1\n# cancelled 0\n# skipped 0\n')
  await fs.writeFile(
    receipt,
    JSON.stringify({
      outcome: { code: 0, signal: null },
      sourcesUnchanged: true,
      watchdog: null,
      args: ['OPENARCANUM_SOURCE_NPC_AGENDA=1', 'OPENARCANUM_SOURCE_NPC_PHASE=idle-producer'],
      log: await api.pinSourceNpcPhaseFile(log),
    }),
  )
  f.env('OPENARCANUM_SOURCE_NPC_HANDOFF_INPUT', manifest)
  f.env('OPENARCANUM_SOURCE_NPC_PRODUCER_RECEIPT', await api.pinSourceNpcPhaseFile(receipt))
  await assert.rejects(
    () => api.openSourceNpcPhaseHandoff({ ...f.options, mode: 'departure-producer' }),
    /complete one non-skipped TAP case/,
  )
})
test('phase walking baseline parser refuses missing, duplicate, changed-roster and unsafe original scalar baselines', () => {
  const roster = ['owned-a', 'owned-b', 'owned-c'],
    valid = () => ({
      departure: roster.map((id, index) => ({ id, location: [index + 1, index + 2] })),
      beforeCallbacks: roster.map((id, index) => [id, index]),
    })
  assert.doesNotThrow(() => api.checkSourceNpcPhaseWalkingBaselines(valid(), roster))
  assert.throws(
    () => api.checkSourceNpcPhaseWalkingBaselines({}, roster),
    /original departure\/callback baselines required/,
  )
  {
    const value = valid()
    value.departure[1]!.id = 'owned-a'
    assert.throws(() => api.checkSourceNpcPhaseWalkingBaselines(value, roster), /departure baseline roster differs/)
  }
  {
    const value = valid()
    value.beforeCallbacks[1]![0] = 'another-actor'
    assert.throws(() => api.checkSourceNpcPhaseWalkingBaselines(value, roster), /callback baseline roster differs/)
  }
  {
    const value = valid()
    value.departure[0]!.location[0] = Infinity
    assert.throws(() => api.checkSourceNpcPhaseWalkingBaselines(value, roster), /safe original departure locations/)
  }
  {
    const value = valid()
    value.beforeCallbacks[0]![1] = Number.MAX_SAFE_INTEGER + 1
    assert.throws(() => api.checkSourceNpcPhaseWalkingBaselines(value, roster), /safe original callback baselines/)
  }
})
export type {}
