import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import Module, { createRequire } from 'node:module'
import * as api from './ScriptApi'
import { ScriptError, validateDefinition } from './ScriptEngine'
import { type ScriptDefinition, type ScriptRealm, type ScriptResolver, type ScriptSymbols } from './ScriptApi'

export interface ScriptManifestEntry {
  id: string
  realm: ScriptRealm
  source: string
  compiled: string
  sourceSha256: string
  sha256: string
  original?: Readonly<{ sourceEntry: string; sha256: string }>
}
export interface ScriptManifestFile {
  path: string
  sha256: string
}
export interface ScriptManifest {
  apiVersion: 1
  scripts: readonly ScriptManifestEntry[]
  symbols?: ScriptSymbols
  files?: readonly ScriptManifestFile[]
}
interface CompilableModule extends NodeModule {
  _compile(source: string, filename: string): void
}
interface VerifiedScriptFile {
  readonly filename: string
  readonly bytes: Buffer
}
const MAX_PRIVATE_REQUEST_BINDINGS = 1024,
  MAX_MODULE_REQUEST_BINDINGS = 128,
  MAX_CACHED_REQUEST_LENGTH = 1024
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)
const digest = (value: Buffer | string): string => createHash('sha256').update(value).digest('hex')

/** Trusted-local, lazy session-version CJS loader. New sessions verify every
 * declared file; first loads verify dependencies, source and exact compiled
 * bytes again. Loaded modules and bound private imports retain that version
 * until disposal: edits/builds require a new session. Unloaded modules and
 * unbound private requests must still match this session's manifest. This is
 * not an eager payload snapshot or a JavaScript sandbox/security boundary. */
export default class NodeScriptLoader implements ScriptResolver {
  readonly contentIdentity: string
  readonly manifest: Readonly<ScriptManifest>
  readonly symbols: ScriptSymbols
  private readonly directory: string
  private readonly realm: ScriptRealm
  private readonly modules = new Map<string, CompilableModule>()
  private readonly scripts = new Map<string, ScriptDefinition>()
  private readonly loadedEntries = new Map<string, string>()
  private cachedRequestBindings = 0
  private readonly entries = new Map<string, ScriptManifestEntry>()
  private readonly files: ScriptManifestFile[] = []
  private disposed = false
  constructor(manifestPath: string, { realm }: { realm: ScriptRealm }) {
    if (!['server', 'client'].includes(realm)) throw new ScriptError('WRONG_REALM', 'Invalid loader realm')
    this.realm = realm
    const filename = fs.realpathSync(manifestPath)
    this.directory = fs.realpathSync(path.dirname(filename))
    const bytes = fs.readFileSync(filename)
    if (bytes.length > 4 * 1024 * 1024) throw new ScriptError('INVALID_MANIFEST', 'Script manifest is too large')
    const raw: unknown = JSON.parse(bytes.toString('utf8'))
    if (!object(raw) || raw.apiVersion !== api.API_VERSION || !Array.isArray(raw.scripts) || raw.scripts.length > 10000)
      throw new ScriptError('INVALID_MANIFEST', 'Invalid script manifest or API version')
    const scripts: ScriptManifestEntry[] = []
    for (const value of raw.scripts) {
      if (
        !object(value) ||
        typeof value.id !== 'string' ||
        !/^[a-z][a-z0-9_-]*:[a-zA-Z0-9_.-]+$/.test(value.id) ||
        !['server', 'client'].includes(String(value.realm)) ||
        typeof value.source !== 'string' ||
        typeof value.compiled !== 'string' ||
        typeof value.sourceSha256 !== 'string' ||
        !/^[a-f0-9]{64}$/.test(value.sourceSha256) ||
        typeof value.sha256 !== 'string' ||
        !/^[a-f0-9]{64}$/.test(value.sha256) ||
        this.entries.has(value.id)
      )
        throw new ScriptError('INVALID_MANIFEST', 'Invalid or duplicate script manifest entry')
      const entry: ScriptManifestEntry = {
        id: value.id,
        realm: value.realm as ScriptRealm,
        source: value.source,
        compiled: value.compiled,
        sourceSha256: value.sourceSha256,
        sha256: value.sha256,
      }
      if (value.original !== undefined) {
        const original = value.original
        if (
          !object(original) ||
          Reflect.ownKeys(original).length !== 2 ||
          !Object.hasOwn(original, 'sourceEntry') ||
          !Object.hasOwn(original, 'sha256') ||
          typeof original.sourceEntry !== 'string' ||
          original.sourceEntry.length > 1024 ||
          !/^(?:Module template\/)?scr\/[^/\\\x00-\x1f\x7f]+\.scr$/i.test(original.sourceEntry) ||
          typeof original.sha256 !== 'string' ||
          !/^[a-f0-9]{64}$/.test(original.sha256)
        )
          throw new ScriptError('INVALID_MANIFEST', 'Invalid original script provenance')
        entry.original = Object.freeze({ sourceEntry: original.sourceEntry, sha256: original.sha256 })
      }
      if (!entry.compiled.endsWith('.cjs') || !/\.(ts|cts)$/.test(entry.source))
        throw new ScriptError('INVALID_MANIFEST', 'Scripts require TS sources and compiled CJS output')
      this.verified(entry.source, entry.sourceSha256)
      this.verified(entry.compiled, entry.sha256)
      this.entries.set(entry.id, entry)
      scripts.push(entry)
    }
    if (raw.files !== undefined) {
      if (!Array.isArray(raw.files) || raw.files.length > 20000)
        throw new ScriptError('INVALID_MANIFEST', 'Invalid source dependency list')
      const seen = new Set<string>()
      for (const value of raw.files) {
        if (
          !object(value) ||
          typeof value.path !== 'string' ||
          typeof value.sha256 !== 'string' ||
          !/^[a-f0-9]{64}$/.test(value.sha256) ||
          seen.has(value.path)
        )
          throw new ScriptError('INVALID_MANIFEST', 'Invalid or duplicate source dependency')
        this.verified(value.path, value.sha256)
        seen.add(value.path)
        this.files.push({ path: value.path, sha256: value.sha256 })
      }
    }
    this.symbols = {}
    if (raw.symbols !== undefined) {
      if (!object(raw.symbols) || Object.keys(raw.symbols).some(name => !['variables', 'flags'].includes(name)))
        throw new ScriptError('INVALID_MANIFEST', 'Invalid script symbol table')
      for (const field of ['variables', 'flags'] as const) {
        const names = raw.symbols[field]
        if (names === undefined) continue
        if (!object(names)) throw new ScriptError('INVALID_MANIFEST', 'Invalid script symbol table')
        const output: Record<string, number> = {}
        for (const [name, id] of Object.entries(names)) {
          if (
            !/^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(name) ||
            ['__proto__', 'prototype', 'constructor'].includes(name) ||
            typeof id !== 'number' ||
            !Number.isSafeInteger(id) ||
            id < 0 ||
            id > 65535
          )
            throw new ScriptError('INVALID_MANIFEST', 'Invalid script symbol alias')
          output[name] = id
        }
        this.symbols[field] = Object.freeze(output)
      }
      Object.freeze(this.symbols)
    }
    this.manifest = Object.freeze({
      apiVersion: api.API_VERSION,
      scripts: Object.freeze(scripts.map(entry => Object.freeze({ ...entry }))),
      symbols: this.symbols,
      files: Object.freeze(this.files.map(file => Object.freeze({ ...file }))),
    })
    this.contentIdentity = digest(
      JSON.stringify({
        apiVersion: api.API_VERSION,
        scripts: [...scripts].sort((a, b) => a.id.localeCompare(b.id)),
        symbols: this.symbols,
        files: [...this.files].sort((a, b) => a.path.localeCompare(b.path)),
      }),
    )
  }
  private confined(relative: string): string {
    if (
      typeof relative !== 'string' ||
      !relative ||
      path.isAbsolute(relative) ||
      relative.includes('\\') ||
      relative.split('/').some(part => part === '..' || part === '' || part === '.')
    )
      throw new ScriptError('INVALID_PATH', 'Script path must stay inside its module directory')
    const filename = fs.realpathSync(path.join(this.directory, relative))
    if (filename !== this.directory && !filename.startsWith(`${this.directory}${path.sep}`))
      throw new ScriptError('INVALID_PATH', 'Script path escapes its module directory')
    if (!fs.statSync(filename).isFile()) throw new ScriptError('INVALID_PATH', 'Script path is not a regular file')
    return filename
  }
  private verified(relative: string, expected: string): VerifiedScriptFile {
    const filename = this.confined(relative),
      bytes = fs.readFileSync(filename)
    if (bytes.length > 8 * 1024 * 1024 || digest(bytes) !== expected)
      throw new ScriptError('CONTENT_MISMATCH', 'Script source/output content changed; rebuild its manifest')
    return { filename, bytes }
  }
  private verifiedEntry(entry: ScriptManifestEntry): VerifiedScriptFile {
    for (const file of this.files) this.verified(file.path, file.sha256)
    this.verified(entry.source, entry.sourceSha256)
    return this.verified(entry.compiled, entry.sha256)
  }
  // Build the retained require closure separately, so it cannot capture a
  // verified payload Buffer from load(). Only primitive request bindings stay.
  private moduleRequire(filename: string): CompilableModule['require'] {
    const nativeRequire = createRequire(filename),
      requests = new Map<string, string>()
    return (request: string): unknown => {
      if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script module session has ended')
      if (request === '@openarcanum/script-api' || request === '@openarcanum/agate/script-api') return api
      if (request.startsWith('.')) {
        const cached = requests.get(request),
          existing = cached === undefined ? undefined : this.modules.get(cached)
        if (existing) {
          const exports = existing.exports as unknown
          if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script module session has ended')
          return exports
        }
        // A circular import may have observed an in-progress module that later
        // failed. Its missing Module must never be reused through that binding.
        if (cached !== undefined) requests.delete(request)
        const resolved = nativeRequire.resolve(request)
        const relative = path.relative(this.directory, resolved).split(path.sep).join('/')
        const confined = this.confined(relative)
        // Private helper files require a declared compiled entry in this realm.
        // A new request verifies even if another request loaded that Module.
        const entry = [...this.entries.values()].find(value => this.confined(value.compiled) === confined)
        if (!entry || entry.realm !== this.realm)
          throw new ScriptError('INVALID_IMPORT', 'Private script dependency is not declared in this realm')
        const verified = this.verifiedEntry(entry)
        if (verified.filename !== confined)
          throw new ScriptError('INVALID_PATH', 'Private script dependency changed during verification')
        const exports = this.load(verified)
        if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script module session has ended')
        this.loadedEntries.set(entry.id, verified.filename)
        // Exact request strings preserve Node's resolution behavior. Bounds
        // limit aliases; beyond them retain the ordinary verified-load path.
        if (
          request.length <= MAX_CACHED_REQUEST_LENGTH &&
          requests.size < MAX_MODULE_REQUEST_BINDINGS &&
          this.cachedRequestBindings < MAX_PRIVATE_REQUEST_BINDINGS
        ) {
          requests.set(request, verified.filename)
          this.cachedRequestBindings++
        }
        return exports
      }
      // Authored modules remain trusted local code. Builtin/package requests
      // preserve ordinary Node behavior; only private relative imports bind.
      const exports = nativeRequire(request) as unknown
      if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script module session has ended')
      return exports
    }
  }
  private load(verified: VerifiedScriptFile): unknown {
    if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script module session has ended')
    const { filename, bytes } = verified,
      existing = this.modules.get(filename)
    if (existing) {
      const exports = existing.exports as unknown
      if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script module session has ended')
      return exports
    }
    const compiled = new Module(filename) as unknown as CompilableModule
    compiled.filename = filename
    compiled.paths = []
    compiled.require = this.moduleRequire(filename)
    this.modules.set(filename, compiled)
    try {
      // Never re-read the path: these are the exact bytes whose manifest hash
      // passed verified(), including when the file changes before compilation.
      compiled._compile(bytes.toString('utf8'), filename)
      if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script module session has ended')
      compiled.loaded = true
      return compiled.exports as unknown
    } catch (error) {
      this.modules.delete(filename)
      for (const [id, loaded] of this.loadedEntries)
        if (loaded === filename) {
          this.loadedEntries.delete(id)
          this.scripts.delete(id)
        }
      throw error
    }
  }
  resolve(id: string, realm: ScriptRealm): ScriptDefinition | undefined {
    if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script module session has ended')
    if (realm !== this.realm) throw new ScriptError('WRONG_REALM', 'Script loader realm mismatch')
    const entry = this.entries.get(id)
    if (!entry) return undefined
    if (entry.realm !== realm) throw new ScriptError('WRONG_REALM', 'Script manifest realm mismatch')
    const existing = this.scripts.get(id)
    if (existing) return existing
    const loaded = this.loadedEntries.get(id),
      module = loaded === undefined ? undefined : this.modules.get(loaded)
    let exports: unknown
    if (module) exports = module.exports as unknown
    else {
      if (loaded !== undefined) this.loadedEntries.delete(id)
      const verified = this.verifiedEntry(entry)
      exports = this.load(verified)
      if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script module session has ended')
      this.loadedEntries.set(id, verified.filename)
    }
    const definition = object(exports) && 'default' in exports ? exports.default : exports
    if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script module session has ended')
    if (!object(definition) || definition.id !== id)
      throw new ScriptError('INVALID_SCRIPT', 'Compiled script identity differs from its manifest')
    validateDefinition(definition as unknown as ScriptDefinition, realm)
    if (this.disposed) throw new ScriptError('SCRIPT_DISPOSED', 'Script module session has ended')
    const script = definition as unknown as ScriptDefinition
    this.scripts.set(id, script)
    return script
  }
  dispose(): void {
    this.disposed = true
    this.scripts.clear()
    this.modules.clear()
    this.loadedEntries.clear()
    this.cachedRequestBindings = 0
    this.entries.clear()
    this.files.length = 0
  }
}
