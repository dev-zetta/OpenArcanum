import { createRequire } from 'node:module'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { parseArgs, promisify } from 'node:util'
import { build } from 'esbuild'

const sha256 = (bytes: import('node:crypto').BinaryLike) => createHash('sha256').update(bytes).digest('hex')
const runCompiler = promisify(execFile)
interface ManifestEntry {
  id: string
  realm: 'server' | 'client'
  source: string
  compiled: string
  sourceSha256: string
  sha256: string
  original?: { sourceEntry: string; sha256: string }
}
interface Manifest {
  apiVersion: 1
  scripts: ManifestEntry[]
  files: { path: string; sha256: string }[]
  symbols?: { flags?: Record<string, number>; variables?: Record<string, number> }
}
export interface BuildOptions {
  source: string
  output: string
  sdkTypes?: string
  sdkRuntime?: string
  tsc?: string
  portable?: boolean
}
/** Validation does not own a runtime session. A fresh require parent per entry
 * prevents its children list retaining every module after cache eviction.
 * Leave a caller's pre-existing cache entry alone. Bundled entry exports are
 * used only for this iteration; the manifest retains hashes and plain metadata. */
function loadForValidation(filename: string): unknown {
  const load = createRequire(filename),
    resolved = load.resolve(filename)
  const previouslyCached = load.cache[resolved] !== undefined
  try {
    return load(resolved)
  } finally {
    if (!previouslyCached) delete load.cache[resolved]
  }
}
async function listSources(directory: string): Promise<string[]> {
  const result: string[] = []
  for (const entry of await fs.readdir(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) throw new Error(`Script sources cannot contain symlinks: ${entry.name}`)
    const filename = path.join(directory, entry.name)
    if (entry.isDirectory()) result.push(...(await listSources(filename)))
    else if (entry.isFile() && /\.ts$/.test(entry.name) && !/\.d\.ts$/.test(entry.name)) result.push(filename)
  }
  return result.sort()
}
async function writeFileIfChanged(target: string, contents: Uint8Array, createdInRun?: Set<string>): Promise<void> {
  try {
    const info = await fs.stat(target)
    if (info.isFile() && info.size === contents.byteLength) {
      const existing = await fs.readFile(target)
      if (existing.equals(contents)) return
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.writeFile(target, contents)
    createdInRun?.add(target)
    return
  }
  await fs.writeFile(target, contents)
}
async function pruneUnreferencedOutputs(directory: string, retained: ReadonlySet<string>): Promise<boolean> {
  let entries: import('node:fs').Dirent[]
  try {
    entries = await fs.readdir(directory, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return true
    throw error
  }
  let empty = true
  for (const entry of entries) {
    const full = path.join(directory, entry.name)
    if (entry.isDirectory() && !entry.isSymbolicLink()) {
      const childEmpty = await pruneUnreferencedOutputs(full, retained)
      if (childEmpty)
        await fs.rmdir(full).catch(() => {
          empty = false
        })
      else empty = false
    } else if (!retained.has(full)) {
      await fs.rm(full, { force: true })
    } else {
      empty = false
    }
  }
  return empty
}
/** Builds only output files. Editable originals are never emitted over, including
 * SharedSymbolCatalog and authored helper modules imported by script entries. */
export async function buildGameScripts(options: BuildOptions): Promise<{ manifest: string; scripts: number }> {
  const workingDirectory = process.cwd()
  const source = path.resolve(options.source),
    output = path.resolve(options.output)
  if (source === output || source.startsWith(output + path.sep) || output.startsWith(source + path.sep))
    throw new Error('Source and compiled output directories must be separate')
  const sdkTypes = path.resolve(options.sdkTypes || '@openarcanum/agate/dist-types/shared/scripting/ScriptApi.d.ts')
  const sdkRuntime = path.resolve(options.sdkRuntime || '@openarcanum/agate/dist/script-api.cjs')
  await fs.access(sdkTypes)
  await fs.access(sdkRuntime)
  const inputs = await listSources(source)
  if (!inputs.length) throw new Error('No editable TypeScript scripts found')
  await fs.mkdir(output, { recursive: true })
  const configFile = path.join(output, '.typecheck.json')
  const config = {
    compilerOptions: {
      target: 'ES2023',
      module: 'Preserve',
      moduleResolution: 'Bundler',
      moduleDetection: 'force',
      strict: true,
      noEmit: true,
      skipLibCheck: false,
      types: ['node'],
      typeRoots: [path.resolve('node_modules/@types')],
      paths: { '@openarcanum/script-api': [sdkTypes], '@openarcanum/agate/script-api': [sdkTypes] },
    },
    files: inputs,
  }
  await writeFileIfChanged(configFile, Buffer.from(JSON.stringify(config, null, 2) + '\n'))
  try {
    if (options.tsc) {
      await runCompiler(path.resolve(options.tsc), ['-p', configFile], {
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
      })
    } else {
      await runCompiler(process.execPath, [path.resolve('node_modules/typescript/bin/tsc'), '-p', configFile], {
        encoding: 'utf8',
        maxBuffer: 32 * 1024 * 1024,
      })
    }
  } catch (error) {
    const failure = error as { code?: unknown; stdout?: string; stderr?: string }
    if (typeof failure.code === 'number')
      throw new Error(`Editable scripts failed TypeScript7 checking:\n${failure.stdout}${failure.stderr}`)
    throw error
  }
  const manifest: Manifest = { apiVersion: 1, scripts: [], files: [] },
    ids = new Set<string>()
  const createdInRun = new Set<string>(),
    retainedPaths = new Set<string>()
  // A complete candidate dist is prepared before its manifest becomes visible.
  // Content-addressed module filenames keep a previously valid manifest usable
  // if a later compile/definition validation fails.
  try {
    for (const filename of inputs) {
      // Keep the SDK's generated module name relative to this installation, even
      // if esbuild's shared service was started from different directory.
      const compiled = await build({
        absWorkingDir: workingDirectory,
        entryPoints: [filename],
        write: false,
        bundle: true,
        platform: 'node',
        target: 'node24',
        format: 'cjs',
        sourcemap: false,
        legalComments: 'none',
        minifyWhitespace: options.portable,
        alias: { '@openarcanum/script-api': sdkRuntime, '@openarcanum/agate/script-api': sdkRuntime },
      })
      const contents = compiled.outputFiles[0]?.contents
      if (!contents) throw new Error(`No compiled script output: ${filename}`)
      const hash = sha256(contents),
        relative = path.relative(source, filename).replaceAll(path.sep, '/')
      const compiledName = `modules/${relative.replace(/\.ts$/, '')}.${hash.slice(0, 16)}.cjs`
      const target = path.join(output, compiledName)
      await writeFileIfChanged(target, contents, createdInRun)
      const loaded = loadForValidation(target)
      const original = await fs.readFile(filename),
        originalHash = sha256(original)
      const sourceName = `source/${relative.replace(/\.ts$/, '')}.${originalHash.slice(0, 16)}.ts`
      const sourceTarget = path.join(output, sourceName)
      await writeFileIfChanged(sourceTarget, original, createdInRun)
      retainedPaths.add(target)
      retainedPaths.add(sourceTarget)
      if (relative.endsWith('SharedSymbolCatalog.ts') && loaded && typeof loaded === 'object' && 'symbols' in loaded) {
        const symbols: unknown = loaded.symbols
        if (!symbols || typeof symbols !== 'object') throw new Error('Invalid generated shared symbol catalog')
        manifest.symbols = symbols as NonNullable<Manifest['symbols']>
      }
      const hasDefinition = loaded && typeof loaded === 'object' && 'default' in loaded
      const definition: unknown = hasDefinition ? loaded.default : null
      if (!hasDefinition) {
        manifest.files.push({ path: sourceName, sha256: originalHash })
        continue // Typed helper/symbol modules are checked and hash-covered.
      }
      if (
        !definition ||
        typeof definition !== 'object' ||
        !('id' in definition) ||
        typeof definition.id !== 'string' ||
        !/^[a-z][a-z0-9_-]*:[a-zA-Z0-9_.-]+$/.test(definition.id) ||
        ('apiVersion' in definition && definition.apiVersion !== 1) ||
        !('realm' in definition) ||
        !['server', 'client'].includes(String(definition.realm)) ||
        !('entryPoints' in definition) ||
        !definition.entryPoints ||
        typeof definition.entryPoints !== 'object' ||
        Array.isArray(definition.entryPoints) ||
        !Object.keys(definition.entryPoints).length ||
        Object.entries(definition.entryPoints).some(
          ([line, handler]) => !/^(0|[1-9][0-9]*)$/.test(line) || typeof handler !== 'function',
        )
      ) {
        throw new Error(`Default export is not a script definition: ${filename}`)
      }
      if (ids.has(definition.id)) throw new Error(`Duplicate script definition ID${definition.id}`)
      ids.add(definition.id)
      // Import provenance survives ordinary TS editing. It identifies the input
      // binary, while sourceSha256 independently identifies today's editable
      // implementation; it does not certify that edits preserve its behavior.
      const imported = /^\/\/ Original: ([^\r\n;]+); SHA256:([a-f0-9]{64})\r?$/m.exec(
        original.subarray(0, 4096).toString('utf8'),
      )
      if (
        imported &&
        (imported[1]!.length > 1024 || !/^(?:Module template\/)?scr\/[^/\\\x00-\x1f\x7f]+\.scr$/i.test(imported[1]!))
      )
        throw new Error(`Invalid original SCR provenance in ${filename}`)
      manifest.scripts.push({
        id: definition.id,
        realm: definition.realm as 'server' | 'client',
        source: sourceName,
        compiled: compiledName,
        sourceSha256: originalHash,
        sha256: hash,
        ...(imported ? { original: { sourceEntry: imported[1]!, sha256: imported[2]! } } : {}),
      })
    }
    if (!manifest.scripts.length) throw new Error('No script definition exports found')
  } catch (error) {
    for (const candidate of createdInRun) await fs.rm(candidate, { force: true }).catch(() => {})
    throw error
  }
  manifest.scripts.sort((a, b) => a.id.localeCompare(b.id))
  const manifestFile = path.join(output, 'manifest.json'),
    temporary = path.join(output, '.manifest.candidate.json')
  const manifestBytes = Buffer.from(JSON.stringify(manifest, null, 2) + '\n')
  let manifestUnchanged = false
  try {
    const existing = await fs.readFile(manifestFile)
    manifestUnchanged = existing.equals(manifestBytes)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  if (!manifestUnchanged) {
    await fs.writeFile(temporary, manifestBytes)
    await fs.rename(temporary, manifestFile)
  }
  await pruneUnreferencedOutputs(path.join(output, 'modules'), retainedPaths)
  await pruneUnreferencedOutputs(path.join(output, 'source'), retainedPaths)
  return { manifest: manifestFile, scripts: manifest.scripts.length }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      source: { type: 'string', default: 'local-data/scripts/arcanum/src' },
      output: { type: 'string', default: 'local-data/scripts/arcanum/dist' },
      'sdk-types': { type: 'string' },
      'sdk-runtime': { type: 'string' },
      tsc: { type: 'string' },
      namespace: { type: 'string' },
      portable: { type: 'boolean', default: false },
    },
  })
  console.log(
    JSON.stringify(
      await buildGameScripts({
        source: values.source,
        output: values.output,
        sdkTypes: values['sdk-types'],
        sdkRuntime: values['sdk-runtime'],
        tsc: values.tsc,
        portable: values.portable,
      }),
      null,
      2,
    ),
  )
}
