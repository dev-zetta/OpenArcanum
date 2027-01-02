// SPDX-License-Identifier: GPL-3.0-or-later
// Owned build fixtures only; these modules confer no game-world authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { execFile } = require('node:child_process') as typeof import('node:child_process')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { promisify } = require('node:util') as typeof import('node:util')
const { test } = require('node:test') as typeof import('node:test')

const run = promisify(execFile)
const root = path.resolve(__dirname, '../..')
const hash = (bytes: string | Uint8Array) => createHash('sha256').update(bytes).digest('hex')

test('script compilation validates a module collection within a bounded heap and preserves editable sources', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'script-build-memory-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const source = path.join(directory, 'source'),
    output = path.join(directory, 'output')
  await fs.mkdir(source)
  const count = 24,
    expected = new Map<string, string>(),
    payload = 'x'.repeat(2 * 1024 * 1024)
  for (let index = 0; index < count; index++) {
    const filename = `${String(index).padStart(2, '0')}.ts`
    const contents =
      `const payload = ${JSON.stringify(`${index}:${payload}`)};\n` +
      `export default {id:'owned:memory${index}',realm:'server',entryPoints:{0:()=>payload.length}};\n`
    expected.set(filename, hash(contents))
    await fs.writeFile(path.join(source, filename), contents)
  }
  const environment: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_OPTIONS: '--max-old-space-size=64 --max-semi-space-size=8',
    GOMEMLIMIT: '256MiB',
    GOMAXPROCS: '2',
  }
  delete environment.NODE_TEST_CONTEXT
  const { stdout } = await run(
    process.execPath,
    ['scripts/build/build-game-scripts.mts', '--source', source, '--output', output],
    {
      cwd: root,
      timeout: 45000,
      maxBuffer: 64 * 1024,
      env: environment,
    },
  )
  assert.equal(JSON.parse(stdout).scripts, count)
  const manifest = JSON.parse(await fs.readFile(path.join(output, 'manifest.json'), 'utf8')) as {
    scripts: { id: string; source: string; compiled: string; sourceSha256: string; sha256: string }[]
  }
  assert.equal(manifest.scripts.length, count)
  for (let index = 0; index < count; index++) {
    const filename = `${String(index).padStart(2, '0')}.ts`,
      entry = manifest.scripts.find(row => row.id === `owned:memory${index}`)!
    assert.ok(entry)
    assert.equal(
      hash(await fs.readFile(path.join(source, filename))),
      expected.get(filename),
      'editable source is unchanged',
    )
    assert.equal(entry.sourceSha256, expected.get(filename))
    assert.equal(hash(await fs.readFile(path.join(output, entry.source))), entry.sourceSha256)
    assert.equal(hash(await fs.readFile(path.join(output, entry.compiled))), entry.sha256)
  }

  const firstEntry = manifest.scripts.find(row => row.id === 'owned:memory0')!
  const firstCompiledPath = path.join(output, firstEntry.compiled)
  const firstSourcePath = path.join(output, firstEntry.source)
  const manifestPath = path.join(output, 'manifest.json')
  const beforeStats = await Promise.all([fs.stat(firstCompiledPath), fs.stat(firstSourcePath), fs.stat(manifestPath)])
  await new Promise(resolve => setTimeout(resolve, 25))
  await run(process.execPath, ['scripts/build/build-game-scripts.mts', '--source', source, '--output', output], {
    cwd: root,
    timeout: 45000,
    maxBuffer: 64 * 1024,
    env: environment,
  })
  const afterStats = await Promise.all([fs.stat(firstCompiledPath), fs.stat(firstSourcePath), fs.stat(manifestPath)])
  assert.deepEqual(
    afterStats.map(s => s.mtimeMs),
    beforeStats.map(s => s.mtimeMs),
    'idempotent rebuild skips rewriting unchanged outputs',
  )

  const updatedZero =
    `const payload = ${JSON.stringify(`updated:${payload}`)};\n` +
    `export default {id:'owned:memory0',realm:'server',entryPoints:{0:()=>payload.length}};\n`
  await fs.writeFile(path.join(source, '00.ts'), updatedZero)
  await run(process.execPath, ['scripts/build/build-game-scripts.mts', '--source', source, '--output', output], {
    cwd: root,
    timeout: 45000,
    maxBuffer: 64 * 1024,
    env: environment,
  })
  await assert.rejects(
    fs.access(firstCompiledPath),
    { code: 'ENOENT' },
    'superseded hashed module is pruned after manifest update',
  )
  await assert.rejects(
    fs.access(firstSourcePath),
    { code: 'ENOENT' },
    'superseded hashed source snapshot is pruned after manifest update',
  )
  const moduleFiles = await fs.readdir(path.join(output, 'modules'))
  assert.equal(moduleFiles.length, count, 'only current hashed modules remain on disk')
})
