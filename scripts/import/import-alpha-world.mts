// SPDX-License-Identifier: GPL-3.0-or-later
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { parseArgs } from 'node:util'

const root = path.resolve(import.meta.dirname, '../..')
const hash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')
const sha256 = /^[a-f0-9]{64}$/
const within = (parent: string, child: string) => {
  const relative = path.relative(parent, child)
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

interface FileRecord {
  path: string
  bytes: number
  sha256: string
}

interface SourceManifest {
  format: string
  version: number
  profile: string
  executable: { path: string; sha256: string }
  archives: FileRecord[]
  files: FileRecord[]
}

interface WorldManifest {
  format: string
  version: number
  sourceProfile: string
  sourceManifestSha256: string
  regionManifestSha256: { town: string; temple: string }
  files: FileRecord[]
}

async function installedPackageLockSha256(): Promise<string | null> {
  let bytes: string
  try {
    bytes = await readFile(path.join(root, 'alpha-package.json'), 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
  const marker = JSON.parse(bytes) as { packageLockSha256?: unknown } | null
  if (typeof marker?.packageLockSha256 !== 'string' || !sha256.test(marker.packageLockSha256))
    throw new Error('Invalid installed OpenArcanum package identity')
  return marker.packageLockSha256
}

async function run(label: string, args: string[]): Promise<void> {
  console.info(label)
  await new Promise<void>((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd: root, stdio: 'inherit' })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      if (code === 0) resolve()
      else reject(new Error(`${label} failed (${signal ?? `exit ${code}`})`))
    })
  })
}

async function verifyPayload(world: string, files: FileRecord[]): Promise<number> {
  const expected = new Map<string, FileRecord>()
  for (const file of files) {
    if (
      !file ||
      typeof file.path !== 'string' ||
      file.path === 'alpha-world-manifest.json' ||
      expected.has(file.path) ||
      !Number.isSafeInteger(file.bytes) ||
      file.bytes < 0 ||
      typeof file.sha256 !== 'string' ||
      !sha256.test(file.sha256)
    ) {
      throw new Error('Invalid alpha world manifest entry')
    }
    expected.set(file.path, file)
  }

  let bytes = 0
  async function visit(directory: string, prefix: string): Promise<void> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name),
        key = prefix + entry.name
      if (entry.isDirectory()) {
        await visit(file, key + '/')
        continue
      }
      if (!entry.isFile()) throw new Error(`Unexpected alpha world entry ${key}`)
      if (key === 'alpha-world-manifest.json') continue
      const record = expected.get(key)
      if (!record) throw new Error(`Unlisted alpha world file ${key}`)
      const digest = createHash('sha256')
      let length = 0
      for await (const chunk of createReadStream(file)) {
        length += chunk.length
        if (length > record.bytes) throw new Error(`Alpha world size differs at ${key}`)
        digest.update(chunk)
      }
      if (length !== record.bytes || digest.digest('hex') !== record.sha256) {
        throw new Error(`Alpha world file differs at ${key}`)
      }
      bytes += length
      expected.delete(key)
    }
  }

  await visit(world, '')
  if (expected.size) throw new Error(`Missing alpha world file ${expected.keys().next().value}`)
  return bytes
}

async function importWorld(
  packageLockSha256: string | null,
  gamePath: string,
  outputPath: string,
  meleeContent?: string,
  daggerContent?: string,
): Promise<void> {
  const installed = packageLockSha256 !== null
  const game = await realpath(gamePath),
    parent = await realpath(path.dirname(outputPath))
  if (!(await stat(game)).isDirectory()) throw new Error('Choose the original game installation directory')
  const output = path.join(parent, path.basename(outputPath))
  const temporary = await realpath(tmpdir())
  if (installed) {
    const packageRoot = await realpath(root),
      scratch = process.env.TMPDIR
    if (
      !scratch ||
      !path.isAbsolute(scratch) ||
      temporary !== (await realpath(scratch)) ||
      within(packageRoot, temporary) ||
      within(packageRoot, output)
    )
      throw new Error(
        'Run the installed importer through the OpenArcanum launcher with scratch and output outside the application files',
      )
  } else if (temporary !== (await realpath(path.join(root, 'local-tmp', 'scratch')))) {
    throw new Error('Run the import through npm run import:alpha-world to use project-local scratch')
  }
  if (within(game, output) || within(game, temporary))
    throw new Error('Import output and scratch must be outside the original installation')
  const npm = process.env.npm_execpath
  if (!installed && !npm) throw new Error('Run the import through npm run import:alpha-world')
  const runTool = (label: string, name: string, args: string[]) =>
    run(label, [path.join(root, 'scripts', `${name}.${installed ? 'mjs' : 'mts'}`), ...args])

  await mkdir(output, { mode: 0o700 })
  let workspace: string | undefined
  try {
    workspace = await mkdtemp(path.join(temporary, 'alpha-import-'))
    const source = path.join(workspace, 'source'),
      town = path.join(workspace, 'town'),
      temple = path.join(workspace, 'temple')
    const editable = path.join(workspace, 'editable'),
      scripts = path.join(workspace, 'scripts'),
      world = path.join(output, 'world')
    if (!installed) await run('Build the import tools', [npm!, 'run', 'build:converter'])
    await runTool('Stage the supported original installation', 'stage-alpha-source', ['--game', game, '--out', source])
    await runTool('Convert the town region', 'convert-alpha-region', [
      '--source',
      source,
      '--map',
      'town',
      '--out',
      town,
    ])
    await runTool('Convert the temple region', 'convert-alpha-region', [
      '--source',
      source,
      '--map',
      'temple',
      '--out',
      temple,
    ])
    await runTool('Import the route scripts', 'import-alpha-scripts', ['--source', source, '--out', editable])
    if (!installed) {
      await run('Build scripting API types', [npm!, 'run', 'build:types'])
      await run('Build the engine and scripting API', [npm!, 'run', 'build:engine'])
    }
    await runTool('Compile the route scripts', 'build-game-scripts', [
      '--portable',
      '--source',
      path.join(editable, 'src'),
      '--output',
      scripts,
      ...(installed
        ? ['--tsc', path.join(root, 'node_modules', '@typescript', 'typescript-linux-x64', 'lib', 'tsc')]
        : []),
    ])
    await runTool('Assemble the world with scripts and audio', 'assemble-alpha-world', [
      '--town',
      town,
      '--temple',
      temple,
      '--scripts',
      scripts,
      '--audio-source',
      source,
      '--out',
      world,
    ])

    console.info('Verify the assembled world')
    const sourceBytes = await readFile(path.join(source, 'source-manifest.json'))
    const worldBytes = await readFile(path.join(world, 'alpha-world-manifest.json'))
    const sourceManifest = JSON.parse(sourceBytes.toString()) as SourceManifest
    const worldManifest = JSON.parse(worldBytes.toString()) as WorldManifest
    if (
      sourceManifest.format !== 'openarcanum-alpha-source' ||
      sourceManifest.version !== 1 ||
      worldManifest.format !== 'openarcanum-alpha-world' ||
      worldManifest.version !== 1 ||
      worldManifest.sourceProfile !== sourceManifest.profile ||
      worldManifest.sourceManifestSha256 !== hash(sourceBytes) ||
      worldManifest.regionManifestSha256.town !== hash(await readFile(path.join(town, 'conversion-manifest.json'))) ||
      worldManifest.regionManifestSha256.temple !== hash(await readFile(path.join(temple, 'conversion-manifest.json')))
    ) {
      throw new Error('The import manifests disagree on the selected inputs')
    }
    const payloadBytes = await verifyPayload(world, worldManifest.files)
    const receipt = {
      format: 'openarcanum-alpha-import',
      version: 1,
      profile: sourceManifest.profile,
      node: process.version,
      packageLockSha256: packageLockSha256 ?? hash(await readFile(path.join(root, 'package-lock.json'))),
      source: {
        manifest: 'source-manifest.json',
        sha256: worldManifest.sourceManifestSha256,
        files: sourceManifest.files.length,
        executable: sourceManifest.executable,
        archives: sourceManifest.archives,
      },
      regions: worldManifest.regionManifestSha256,
      world: {
        manifest: 'world/alpha-world-manifest.json',
        sha256: hash(worldBytes),
        files: worldManifest.files.length,
        bytes: payloadBytes,
      },
    }
    let meleeWorld: typeof receipt.world | undefined
    if (meleeContent) {
      const melee = path.join(output, 'melee-world')
      await runTool('Assemble the verified melee profile', 'assemble-alpha-melee', [
        '--base',
        world,
        '--source',
        source,
        '--content',
        meleeContent,
        '--out',
        melee,
        ...(daggerContent ? ['--dagger-content', daggerContent] : []),
      ])
      const file = await readFile(path.join(melee, 'alpha-world-manifest.json'))
      const linked = JSON.parse(file.toString()) as WorldManifest & { baseWorldSha256: string }
      if (linked.baseWorldSha256 !== receipt.world.sha256 || linked.sourceManifestSha256 !== receipt.source.sha256) {
        throw new Error('The melee profile differs from the fresh import')
      }
      meleeWorld = {
        manifest: 'melee-world/alpha-world-manifest.json',
        sha256: hash(file),
        files: linked.files.length,
        bytes: await verifyPayload(melee, linked.files),
      }
    }
    await writeFile(path.join(output, 'source-manifest.json'), sourceBytes, { flag: 'wx', mode: 0o600 })
    const receiptCandidate = path.join(output, '.import-receipt.partial')
    await writeFile(
      receiptCandidate,
      JSON.stringify({ ...receipt, ...(meleeWorld ? { meleeWorld } : {}) }, null, 2) + '\n',
      { flag: 'wx', mode: 0o600 },
    )
    await rename(receiptCandidate, path.join(output, 'import-receipt.json'))
    console.info(`Imported ${receipt.world.files} verified files to ${world}`)
  } catch (error) {
    await rm(output, { recursive: true, force: true })
    throw error
  } finally {
    if (workspace) await rm(workspace, { recursive: true, force: true })
  }
}

try {
  const { values } = parseArgs({
    options: {
      game: { type: 'string' },
      out: { type: 'string' },
      'melee-content': { type: 'string' },
      'dagger-content': { type: 'string' },
      help: { type: 'boolean' },
    },
  })
  const packageLockSha256 = await installedPackageLockSha256()
  const command = packageLockSha256 === null ? 'npm run import:alpha-world --' : 'openarcanum import'
  const out = packageLockSha256 === null ? '--out <new import directory>' : '[--out <new import directory>]'
  const usage = `Usage: ${command} --game <installation> ${out} [--melee-content <verified local melee data> [--dagger-content <verified local dagger data>]]`
  if (values.help) console.info(usage)
  else {
    if (!values.game || !values.out || (values['dagger-content'] && !values['melee-content'])) throw new Error(usage)
    await importWorld(
      packageLockSha256,
      path.resolve(values.game),
      path.resolve(values.out),
      values['melee-content'] && path.resolve(values['melee-content']),
      values['dagger-content'] && path.resolve(values['dagger-content']),
    )
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
