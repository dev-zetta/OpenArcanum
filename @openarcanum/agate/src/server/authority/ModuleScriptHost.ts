// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'
import nodeModule from 'node:module'
import { OamodArchiveReader } from '../../shared/modules/OamodArchive'

export type ModuleScriptSourceKind = 'loose-ts' | 'oamod-ts' | 'compiled-cjs'

export interface ScriptFlowSignal {
  readonly kind: 'jump' | 'run-default' | 'skip-default' | 'yield'
  readonly target?: ((ctx: LiveScriptContext) => ScriptFlowSignal) | number
}

export interface LiveScriptDefinition {
  readonly apiVersion: number
  readonly id: string
  readonly name: string
  readonly realm: 'server' | 'client'
  readonly template?: { readonly flags?: number; readonly counters?: readonly number[] }
  readonly scriptFlags?: number
  readonly entryPoints: Record<number, (ctx: LiveScriptContext) => ScriptFlowSignal>
}

export interface LiveScriptEffect {
  readonly action: string
  readonly args: readonly unknown[]
}

export interface LiveScriptTraceEntry {
  readonly line: number
  readonly op: string
  readonly opcode: number
}

export interface LiveScriptExecutionResult {
  readonly ok: boolean
  readonly scriptId: string
  readonly name: string
  readonly sourceKind: ModuleScriptSourceKind
  readonly sourcePath: string
  readonly entryLine: number
  readonly flowResult: 'run-default' | 'skip-default' | 'yield' | 'step-limit'
  readonly stepsExecuted: number
  readonly trace: readonly LiveScriptTraceEntry[]
  readonly effects: readonly LiveScriptEffect[]
  readonly error?: string
}

export interface LiveScriptBridge {
  readonly actorId: string
  readonly mapId: string
  getGlobalFlag(flagId: number): boolean
  setGlobalFlag(flagId: number, value: boolean): void
  getGlobalVar(varId: number): number
  setGlobalVar(varId: number, value: number): void
  getGold(): number
  adjustGold(delta: number): void
  addExperience(amount: number): void
  getQuestState(questId: number): number
  setQuestState(questId: number, state: number): void
  getStoryState?(): number
  setStoryState?(state: number): void
  grantFatePoint?(): void
  getCurrentHour?(): number
  getCurrentMinute?(): number
  getFatiguePoints?(): number
  adjustFatiguePoints?(delta: number): void
  isRumorKnown(rumorId: number): boolean
  addRumor(rumorId: number): void
  addReputation(repId: number): void
  queueSlide(slideId: number): void
  floatLine(lineId: number): void
  isProwling(): boolean
  isDaytime(): boolean
  getHitPoints(): number
  adjustHitPoints(delta: number): void
}

export interface LiveScriptContext {
  readonly attachee: { readonly id: string; readonly name: string }
  readonly attachment: {
    counter(id: number): { readonly kind: 'number-reference'; value: number }
  }
  readonly triggerer: { readonly id: string; readonly name: string }
  readonly player: { readonly id: string; readonly name: string }
  readonly playerObject: { readonly id: string; readonly name: string }
  readonly extra: null
  readonly localFlags: Record<number, boolean>
  readonly counters: [number, number, number, number]
  readonly vars: Record<number, number>
  readonly shared: {
    flag(id: number): { readonly kind: 'number-reference'; value: number }
    variable(id: number): { readonly kind: 'number-reference'; value: number }
  }
  readonly local: {
    flag(id: number): { readonly kind: 'number-reference'; value: number }
    counter(id: number): { readonly kind: 'number-reference'; value: number }
    number(id: number): { readonly kind: 'number-reference'; value: number }
    object(id: number): { readonly kind: 'object-reference'; value: unknown }
  }
  localFlag(id: number): { readonly kind: 'number-reference'; value: number }
  localCounter(id: number): { readonly kind: 'number-reference'; value: number }
  localNumber(id: number): { readonly kind: 'number-reference'; value: number }
  localObject(id: number): { readonly kind: 'object-reference'; value: unknown }
  playerState(selector: number): {
    flag(id: number): { readonly kind: 'number-reference'; value: number }
    variable(id: number): { readonly kind: 'number-reference'; value: number }
  }
  number(ref: unknown): number
  object(ref: unknown): unknown
  at(line: number, op: string, opcode: number): void
  readonly game: {
    readonly conditions: Record<string, (...args: unknown[]) => boolean>
    readonly actions: Record<string, (...args: unknown[]) => unknown>
    select(selector: number): { readonly id: string; readonly name: string; readonly selector: number }
    loopFor(selectorThunk?: () => unknown): ScriptFlowSignal
    loopEnd(): ScriptFlowSignal
    loopBreak(): ScriptFlowSignal
  }
}

interface LoadedScriptCacheEntry {
  readonly sourceKind: ModuleScriptSourceKind
  readonly sourcePath: string
  readonly mtimeMs: number
  readonly size: number
  readonly definition: LiveScriptDefinition
}

export interface ModuleScriptHostOptions {
  readonly looseDirs?: readonly string[]
  readonly oamodPaths?: readonly string[]
  readonly compiledDirs?: readonly string[]
  readonly symbolsPaths?: readonly string[]
}

const MAX_SCRIPT_STEPS = 256

const scriptFlowApi = Object.freeze({
  jump(target: ((ctx: LiveScriptContext) => ScriptFlowSignal) | number): ScriptFlowSignal {
    return { kind: 'jump', target }
  },
  jumpByLine(line: number): ScriptFlowSignal {
    return { kind: 'jump', target: Number.isFinite(Number(line)) ? Math.trunc(Number(line)) : 0 }
  },
  runDefault(): ScriptFlowSignal {
    return { kind: 'run-default' }
  },
  skipDefault(): ScriptFlowSignal {
    return { kind: 'skip-default' }
  },
  yield(): ScriptFlowSignal {
    return { kind: 'yield' }
  },
})

function defineScriptPassthrough(def: LiveScriptDefinition): LiveScriptDefinition {
  return def
}

function normalizeScriptKey(rawId: string | number): { readonly numeric: number | null; readonly padded: string | null; readonly raw: string } {
  const raw = String(rawId).trim()
  const match = raw.match(/^(?:arcanum:)?0*(\d+)(?:_.*)?$/i)
  if (match) {
    const numeric = Number(match[1])
    if (Number.isSafeInteger(numeric) && numeric >= 0) {
      return { numeric, padded: String(numeric).padStart(5, '0'), raw }
    }
  }
  return { numeric: null, padded: null, raw }
}

/**
 * Transforms converted Arcanum TypeScript scripts into CommonJS in memory using
 * Node 24's built-in TypeScript stripping so modders can edit `.ts` files live
 * without a separate build step.
 */
function transpileConvertedTsToCjs(tsSource: string): string {
  const strip = (nodeModule as unknown as {
    stripTypeScriptTypes?: (code: string, opts?: { mode?: 'strip' | 'transform' }) => string
  }).stripTypeScriptTypes
  const stripped = typeof strip === 'function' ? strip(tsSource, { mode: 'transform' }) : tsSource
  let cjs = stripped
  // import { a, b as c } from 'spec'
  cjs = cjs.replace(
    /^\s*import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]\s*;?/gm,
    (_m, names: string, spec: string) => {
      const destructured = names
        .split(',')
        .map(s => s.trim())
        .filter(Boolean)
        .map(s => s.replace(/\s+as\s+/g, ': '))
        .join(', ')
      return `const { ${destructured} } = require(${JSON.stringify(spec)});`
    },
  )
  // import def from 'spec'
  cjs = cjs.replace(
    /^\s*import\s+([A-Za-z_$][A-Za-z0-9_$]*)\s+from\s*['"]([^'"]+)['"]\s*;?/gm,
    (_m, name: string, spec: string) => `const ${name} = require(${JSON.stringify(spec)});`,
  )
  // export default ...
  cjs = cjs.replace(/^\s*export\s+default\s+/gm, 'module.exports.default = ')
  // export const/let/var/function ...
  cjs = cjs.replace(/^\s*export\s+(const|let|var)\s+([A-Za-z_$][A-Za-z0-9_$]*)\s*=/gm, '$1 $2 = exports.$2 =')
  cjs = cjs.replace(/^\s*export\s+function\s+([A-Za-z_$][A-Za-z0-9_$]*)/gm, 'exports.$1 = function $1')
  return cjs
}

/**
 * Live module script host for OpenArcanum's converted TypeScript scripts.
 *
 * Resolution precedence (per docs/MODDING_FORMAT.md):
 *   1. Loose `.ts` overrides on disk (`<moduleRoot>/scripts/src/*.ts`, hot-reloaded on mtime/size change)
 *   2. Packed `.oamod` script archives (`archives/arcanum-scripts.oamod`)
 *   3. Pre-compiled `.cjs` outputs (`local-data/scripts/arcanum/dist/scripts/*.cjs`)
 */
export class ModuleScriptHost {
  private readonly looseDirs: string[]
  private readonly compiledDirs: string[]
  private readonly oamodReaders: Array<{ readonly path: string; readonly reader: OamodArchiveReader }> = []
  private readonly oamodScriptIndex = new Map<string, { readonly reader: OamodArchiveReader; readonly entryPath: string; readonly archivePath: string }>()
  private readonly cache = new Map<string, LoadedScriptCacheEntry>()
  private readonly localFlagsByEntity = new Map<string, Record<number, boolean>>()
  private readonly countersByEntity = new Map<string, [number, number, number, number]>()
  private symbols: { readonly flags: Record<string, number>; readonly variables: Record<string, number> } = {
    flags: {},
    variables: {},
  }

  constructor(options: ModuleScriptHostOptions = {}) {
    this.looseDirs = (options.looseDirs ?? []).filter(d => {
      try {
        return fs.existsSync(d) && fs.statSync(d).isDirectory()
      } catch {
        return false
      }
    })
    this.compiledDirs = (options.compiledDirs ?? []).filter(d => {
      try {
        return fs.existsSync(d) && fs.statSync(d).isDirectory()
      } catch {
        return false
      }
    })
    for (const oamodPath of options.oamodPaths ?? []) {
      try {
        if (!fs.existsSync(oamodPath)) continue
        const reader = OamodArchiveReader.openSync(oamodPath)
        this.oamodReaders.push({ path: oamodPath, reader })
        for (const rec of reader.searchPrefix('scripts/src/')) {
          if (!rec.path.endsWith('.ts')) continue
          const base = path.basename(rec.path)
          const key = normalizeScriptKey(base)
          if (key.padded) {
            this.oamodScriptIndex.set(key.padded, { reader, entryPath: rec.path, archivePath: oamodPath })
          }
          this.oamodScriptIndex.set(base.toLowerCase(), { reader, entryPath: rec.path, archivePath: oamodPath })
        }
      } catch {
        /* ignore unreadable optional archive */
      }
    }
    this.loadSymbols(options.symbolsPaths ?? [])
  }

  static discoverDefault(cwd = process.cwd()): ModuleScriptHost {
    const candidates = [cwd, path.resolve(cwd, '..'), path.resolve(cwd, 'OpenArcanum')]
    const looseDirs: string[] = []
    const oamodPaths: string[] = []
    const compiledDirs: string[] = []
    const symbolsPaths: string[] = []
    for (const base of candidates) {
      const modRoot = path.join(base, 'local-data', 'modules', 'arcanum-1074')
      const scrRoot = path.join(base, 'local-data', 'scripts', 'arcanum')
      const modLoose = path.join(modRoot, 'scripts', 'src')
      const scrLoose = path.join(scrRoot, 'src', 'scripts')
      const oamod = path.join(modRoot, 'archives', 'arcanum-scripts.oamod')
      const compiled = path.join(scrRoot, 'dist', 'scripts')
      const symJson = path.join(scrRoot, 'symbol-catalog.json')
      if (fs.existsSync(modLoose) && !looseDirs.includes(modLoose)) looseDirs.push(modLoose)
      if (fs.existsSync(scrLoose) && !looseDirs.includes(scrLoose)) looseDirs.push(scrLoose)
      if (fs.existsSync(oamod) && !oamodPaths.includes(oamod)) oamodPaths.push(oamod)
      if (fs.existsSync(compiled) && !compiledDirs.includes(compiled)) compiledDirs.push(compiled)
      if (fs.existsSync(symJson) && !symbolsPaths.includes(symJson)) symbolsPaths.push(symJson)
    }
    return new ModuleScriptHost({ looseDirs, oamodPaths, compiledDirs, symbolsPaths })
  }

  private loadSymbols(symbolsPaths: readonly string[]): void {
    const parseCatalogTs = (tsText: string): { flags: Record<string, number>; variables: Record<string, number> } | null => {
      try {
        const cjs = transpileConvertedTsToCjs(tsText)
        const exp: Record<string, unknown> = {}
        const modObj = { exports: exp }
        new Function('exports', 'module', cjs)(exp, modObj)
        const sym = (exp.symbols ?? (modObj.exports as Record<string, unknown>).symbols) as
          | { flags?: Record<string, number>; variables?: Record<string, number> }
          | undefined
        if (sym && typeof sym === 'object') {
          return { flags: sym.flags ?? {}, variables: sym.variables ?? {} }
        }
      } catch {
        /* ignore */
      }
      return null
    }
    const wrapFallback = (raw: { flags: Record<string, number>; variables: Record<string, number> }) => ({
      flags: new Proxy(raw.flags, {
        get(target, prop: string) {
          if (prop in target) return target[prop]
          const m = prop.match(/^globalFlag(\d+)$/)
          return m ? Number(m[1]) : undefined
        },
      }),
      variables: new Proxy(raw.variables, {
        get(target, prop: string) {
          if (prop in target) return target[prop]
          const m = prop.match(/^globalVar(?:iable)?(\d+)$/)
          return m ? Number(m[1]) : undefined
        },
      }),
    })
    const parseCatalogJson = (jsonText: string): { flags: Record<string, number>; variables: Record<string, number> } | null => {
      try {
        const raw = JSON.parse(jsonText) as {
          flags?: Record<string, number>
          variables?: Record<string, number>
          symbols?: { flags?: Record<string, number>; variables?: Record<string, number> }
        }
        const src = raw?.symbols ?? raw
        if (src && typeof src === 'object' && (src.flags || src.variables)) {
          return { flags: src.flags ?? {}, variables: src.variables ?? {} }
        }
      } catch {
        /* ignore */
      }
      return null
    }
    for (const symPath of symbolsPaths) {
      try {
        if (!fs.existsSync(symPath)) continue
        if (symPath.endsWith('.json')) {
          const parsed = parseCatalogJson(fs.readFileSync(symPath, 'utf8'))
          if (parsed) {
            this.symbols = wrapFallback(parsed)
            return
          }
        } else if (symPath.endsWith('.ts')) {
          const parsed = parseCatalogTs(fs.readFileSync(symPath, 'utf8'))
          if (parsed) {
            this.symbols = wrapFallback(parsed)
            return
          }
        }
      } catch {
        /* try next */
      }
    }
    for (const { reader } of this.oamodReaders) {
      try {
        const jsonBuf = reader.readBytesSync('scripts/symbol-catalog.json')
        if (jsonBuf) {
          const parsed = parseCatalogJson(jsonBuf.toString('utf8'))
          if (parsed) {
            this.symbols = wrapFallback(parsed)
            return
          }
        }
      } catch {
        /* try ts next */
      }
      try {
        const buf = reader.readBytesSync('scripts/symbols/SharedSymbolCatalog.ts')
        const parsed = parseCatalogTs(buf.toString('utf8'))
        if (parsed) {
          this.symbols = wrapFallback(parsed)
          return
        }
      } catch {
        /* ignore */
      }
    }
    this.symbols = wrapFallback({ flags: {}, variables: {} })
  }

  listAvailableSummary(): {
    readonly looseDirs: readonly string[]
    readonly oamodArchives: readonly string[]
    readonly oamodScriptCount: number
    readonly loadedCount: number
  } {
    return {
      looseDirs: [...this.looseDirs],
      oamodArchives: this.oamodReaders.map(r => r.path),
      oamodScriptCount: Math.floor(this.oamodScriptIndex.size / 2),
      loadedCount: this.cache.size,
    }
  }

  private findLooseFile(dirs: readonly string[], key: ReturnType<typeof normalizeScriptKey>, ext: '.ts' | '.cjs'): string | null {
    for (const dir of dirs) {
      try {
        const entries = fs.readdirSync(dir)
        for (const name of entries) {
          if (!name.endsWith(ext)) continue
          const low = name.toLowerCase()
          if (key.padded && low.startsWith(`${key.padded}_`)) return path.join(dir, name)
          if (low === `${key.raw.toLowerCase()}${ext}` || low === key.raw.toLowerCase()) return path.join(dir, name)
        }
      } catch {
        /* ignore unreadable dir */
      }
    }
    return null
  }

  private evaluateCjsModule(cjsCode: string, filename: string): LiveScriptDefinition {
    const exportsObj: Record<string, unknown> = {}
    const moduleObj: { exports: Record<string, unknown> } = { exports: exportsObj }
    const customRequire = (spec: string): unknown => {
      if (spec === '@openarcanum/agate/script-api') {
        return { defineScript: defineScriptPassthrough, flow: scriptFlowApi }
      }
      if (spec.endsWith('SharedSymbolCatalog') || spec.endsWith('SharedSymbolCatalog.cjs') || spec.endsWith('SharedSymbolCatalog.ts')) {
        return { symbols: this.symbols }
      }
      throw new Error(`ModuleScriptHost blocked unsupported script import: ${spec}`)
    }
    const fn = new Function('require', 'exports', 'module', '__filename', '__dirname', cjsCode)
    fn(customRequire, exportsObj, moduleObj, filename, path.dirname(filename))
    const exported = (moduleObj.exports.default ?? moduleObj.exports) as LiveScriptDefinition | undefined
    if (!exported || typeof exported !== 'object' || !exported.entryPoints) {
      throw new Error(`Script ${filename} did not export a valid defineScript() definition`)
    }
    return exported
  }

  resolveScript(scriptId: string | number): LoadedScriptCacheEntry | null {
    const key = normalizeScriptKey(scriptId)
    const cacheKey = key.padded ?? key.raw.toLowerCase()

    // 1. Loose .ts override (highest precedence; hot-reloads on mtime/size change)
    const loosePath = this.findLooseFile(this.looseDirs, key, '.ts')
    if (loosePath) {
      const stat = fs.statSync(loosePath)
      const existing = this.cache.get(cacheKey)
      if (
        existing &&
        existing.sourceKind === 'loose-ts' &&
        existing.sourcePath === loosePath &&
        existing.mtimeMs === stat.mtimeMs &&
        existing.size === stat.size
      ) {
        return existing
      }
      const tsSource = fs.readFileSync(loosePath, 'utf8')
      const cjsCode = transpileConvertedTsToCjs(tsSource)
      const definition = this.evaluateCjsModule(cjsCode, loosePath)
      const loaded: LoadedScriptCacheEntry = {
        sourceKind: 'loose-ts',
        sourcePath: loosePath,
        mtimeMs: stat.mtimeMs,
        size: stat.size,
        definition,
      }
      this.cache.set(cacheKey, loaded)
      return loaded
    }

    // 2. Packed .oamod archive (.ts entries)
    const oamodHit =
      (key.padded ? this.oamodScriptIndex.get(key.padded) : undefined) ??
      this.oamodScriptIndex.get(key.raw.toLowerCase()) ??
      this.oamodScriptIndex.get(`${key.raw.toLowerCase()}.ts`)
    if (oamodHit) {
      const existing = this.cache.get(cacheKey)
      if (existing && existing.sourceKind === 'oamod-ts' && existing.sourcePath === `${oamodHit.archivePath}!${oamodHit.entryPath}`) {
        return existing
      }
      const buf = oamodHit.reader.readBytesSync(oamodHit.entryPath)
      if (buf) {
        const cjsCode = transpileConvertedTsToCjs(buf.toString('utf8'))
        const virtualPath = `${oamodHit.archivePath}!${oamodHit.entryPath}`
        const definition = this.evaluateCjsModule(cjsCode, virtualPath)
        const loaded: LoadedScriptCacheEntry = {
          sourceKind: 'oamod-ts',
          sourcePath: virtualPath,
          mtimeMs: 0,
          size: buf.length,
          definition,
        }
        this.cache.set(cacheKey, loaded)
        return loaded
      }
    }

    // 3. Pre-compiled .cjs fallback
    const compiledPath = this.findLooseFile(this.compiledDirs, key, '.cjs')
    if (compiledPath) {
      const stat = fs.statSync(compiledPath)
      const existing = this.cache.get(cacheKey)
      if (
        existing &&
        existing.sourceKind === 'compiled-cjs' &&
        existing.sourcePath === compiledPath &&
        existing.mtimeMs === stat.mtimeMs &&
        existing.size === stat.size
      ) {
        return existing
      }
      const cjsCode = fs.readFileSync(compiledPath, 'utf8')
      const definition = this.evaluateCjsModule(cjsCode, compiledPath)
      const loaded: LoadedScriptCacheEntry = {
        sourceKind: 'compiled-cjs',
        sourcePath: compiledPath,
        mtimeMs: stat.mtimeMs,
        size: stat.size,
        definition,
      }
      this.cache.set(cacheKey, loaded)
      return loaded
    }

    return null
  }

  execute(
    scriptId: string | number,
    entryLine: number,
    bridge: LiveScriptBridge,
    attacheeName = 'Object',
    depth = 0,
    options?: { readonly entityId?: string; readonly counters?: readonly number[] },
  ): LiveScriptExecutionResult {
    if (depth > 8) {
      return {
        ok: false,
        scriptId: String(scriptId),
        name: String(scriptId),
        sourceKind: 'loose-ts',
        sourcePath: '',
        entryLine,
        flowResult: 'step-limit',
        stepsExecuted: 0,
        trace: [],
        effects: [],
        error: 'Maximum nested callScript depth exceeded',
      }
    }
    let loaded: LoadedScriptCacheEntry | null = null
    try {
      loaded = this.resolveScript(scriptId)
    } catch (err) {
      return {
        ok: false,
        scriptId: String(scriptId),
        name: String(scriptId),
        sourceKind: 'loose-ts',
        sourcePath: '',
        entryLine,
        flowResult: 'run-default',
        stepsExecuted: 0,
        trace: [],
        effects: [],
        error: err instanceof Error ? err.message : String(err),
      }
    }
    if (!loaded) {
      return {
        ok: false,
        scriptId: String(scriptId),
        name: String(scriptId),
        sourceKind: 'loose-ts',
        sourcePath: '',
        entryLine,
        flowResult: 'run-default',
        stepsExecuted: 0,
        trace: [],
        effects: [],
        error: `Converted script not found: ${scriptId}`,
      }
    }

    const def = loaded.definition
    const startFn = def.entryPoints[entryLine] ?? def.entryPoints[0]
    if (typeof startFn !== 'function') {
      return {
        ok: false,
        scriptId: def.id,
        name: def.name,
        sourceKind: loaded.sourceKind,
        sourcePath: loaded.sourcePath,
        entryLine,
        flowResult: 'run-default',
        stepsExecuted: 0,
        trace: [],
        effects: [],
        error: `Entry line ${entryLine} not found in ${def.id}`,
      }
    }

    const entityKey = `${def.id}:${options?.entityId || attacheeName}`
    let localFlags = this.localFlagsByEntity.get(entityKey)
    if (!localFlags) {
      localFlags = {}
      this.localFlagsByEntity.set(entityKey, localFlags)
    }
    let counters = this.countersByEntity.get(entityKey)
    if (!counters) {
      const c = options?.counters && options.counters.length > 0 ? options.counters : (def.template?.counters ?? [0, 0, 0, 0])
      counters = [Number(c[0] ?? 0), Number(c[1] ?? 0), Number(c[2] ?? 0), Number(c[3] ?? 0)]
      this.countersByEntity.set(entityKey, counters)
    } else if (options?.counters && options.counters.length >= 4 && counters.every(v => v === 0)) {
      counters[0] = Number(options.counters[0] ?? 0)
      counters[1] = Number(options.counters[1] ?? 0)
      counters[2] = Number(options.counters[2] ?? 0)
      counters[3] = Number(options.counters[3] ?? 0)
    }

    const trace: LiveScriptTraceEntry[] = []
    const effects: LiveScriptEffect[] = []
    const vars: Record<number, number> = {}

    const record = (action: string, args: readonly unknown[]) => {
      effects.push({ action, args })
    }

    const unwrapNum = (v: unknown): number =>
      v && typeof v === 'object' && 'value' in v ? Number((v as { value: unknown }).value) : Number(v ?? 0)
    const unwrapObj = (v: unknown): unknown =>
      v && typeof v === 'object' && 'value' in v ? (v as { value: unknown }).value : v
    const writeNumTarget = (slotOrRef: unknown, nextVal: number): void => {
      const num = Number.isFinite(nextVal) ? Math.trunc(nextVal) : 0
      if (slotOrRef && typeof slotOrRef === 'object' && 'value' in slotOrRef) {
        ;(slotOrRef as { value: number }).value = num
      } else {
        vars[Number(slotOrRef ?? 0)] = num
      }
    }

    const conditions = new Proxy<Record<string, (...args: unknown[]) => boolean>>(
      {
        true: () => true,
        eq: (a, b) => unwrapNum(a) === unwrapNum(b),
        le: (a, b) => unwrapNum(a) <= unwrapNum(b),
        globalFlag: id => bridge.getGlobalFlag(unwrapNum(id)),
        localFlag: id => Boolean(localFlags![unwrapNum(id)]),
        hasGold: (_obj, amount) => bridge.getGold() >= unwrapNum(amount !== undefined ? amount : _obj),
        pcQuestState: (...args) => {
          const [a0, a1, a2] = args
          const questId = args.length >= 3 ? unwrapNum(a1) : unwrapNum(a0)
          const expected = args.length >= 3 ? unwrapNum(a2) : unwrapNum(a1)
          return bridge.getQuestState(questId) === expected
        },
        globalQuestState: (...args) => {
          const [a0, a1, a2] = args
          const questId = args.length >= 3 ? unwrapNum(a1) : unwrapNum(a0)
          const expected = args.length >= 3 ? unwrapNum(a2) : unwrapNum(a1)
          return bridge.getQuestState(questId) === expected
        },
        rumorKnown: rumorId => bridge.isRumorKnown(unwrapNum(rumorId)),
        rumorQuelled: () => false,
        daytime: () => bridge.isDaytime(),
        prowling: () => bridge.isProwling(),
        objIsDead: () => bridge.getHitPoints() <= 0,
        canOpenPortal: () => true,
      },
      {
        get(target, prop: string) {
          if (prop in target) return target[prop]
          return () => false
        },
      },
    )

    const actions = new Proxy<Record<string, (...args: unknown[]) => unknown>>(
      {
        setGlobalFlag: (id, val) => {
          const flagId = unwrapNum(id)
          const b = val === undefined ? true : Boolean(unwrapNum(val))
          bridge.setGlobalFlag(flagId, b)
          record('setGlobalFlag', [flagId, b])
        },
        clearGlobalFlag: id => {
          const flagId = unwrapNum(id)
          bridge.setGlobalFlag(flagId, false)
          record('clearGlobalFlag', [flagId])
        },
        setGlobalVar: (id, val) => {
          const varId = unwrapNum(id)
          const num = unwrapNum(val)
          bridge.setGlobalVar(varId, num)
          record('setGlobalVar', [varId, num])
        },
        setLocalFlag: (id, val) => {
          const flagId = unwrapNum(id)
          const b = val === undefined ? true : Boolean(unwrapNum(val))
          localFlags![flagId] = b
          record('setLocalFlag', [flagId, b])
        },
        clearLocalFlag: id => {
          const flagId = unwrapNum(id)
          localFlags![flagId] = false
          record('clearLocalFlag', [flagId])
        },
        adjustGold: (_obj, delta) => {
          const amt = unwrapNum(delta !== undefined ? delta : _obj)
          bridge.adjustGold(amt)
          record('adjustGold', [amt])
        },
        addExperience: (_obj, amt) => {
          const xp = unwrapNum(amt !== undefined ? amt : _obj)
          bridge.addExperience(xp)
          record('addExperience', [xp])
        },
        giveQuestXp: (_obj, levelOrAmt) => {
          const rawVal = unwrapNum(levelOrAmt !== undefined ? levelOrAmt : _obj)
          const xp = rawVal > 0 && rawVal <= 50 ? rawVal * 200 : Math.max(0, rawVal)
          if (xp > 0) bridge.addExperience(xp)
          record('giveQuestXp', [xp])
        },
        setQuestState: (...args) => {
          const questId = args.length >= 3 ? unwrapNum(args[1]) : unwrapNum(args[0])
          const state = args.length >= 3 ? unwrapNum(args[2]) : unwrapNum(args[1])
          bridge.setQuestState(questId, state)
          record('setQuestState', [questId, state])
        },
        setPcQuestState: (...args) => {
          const questId = args.length >= 3 ? unwrapNum(args[1]) : unwrapNum(args[0])
          const state = args.length >= 3 ? unwrapNum(args[2]) : unwrapNum(args[1])
          bridge.setQuestState(questId, state)
          record('setPcQuestState', [questId, state])
        },
        setQuestGlobalState: (questId, state) => {
          const qid = unwrapNum(questId)
          const st = unwrapNum(state)
          bridge.setQuestState(qid, st)
          record('setQuestGlobalState', [qid, st])
        },
        setStoryState: state => {
          const st = unwrapNum(state)
          bridge.setStoryState?.(st)
          record('setStoryState', [st])
        },
        getStoryState: outRef => {
          const cur = bridge.getStoryState?.() ?? 0
          writeNumTarget(outRef, cur)
          record('getStoryState', [cur])
        },
        addRumor: rumorId => {
          const rid = unwrapNum(rumorId)
          bridge.addRumor(rid)
          record('addRumor', [rid])
        },
        setRumor: (...args) => {
          const rid = unwrapNum(args[args.length - 1])
          bridge.addRumor(rid)
          record('setRumor', [rid])
        },
        quellRumor: (...args) => {
          const rid = unwrapNum(args[args.length - 1])
          record('quellRumor', [rid])
        },
        addReputation: (arg0, arg1) => {
          const repId = unwrapNum(arg1 !== undefined ? arg1 : arg0)
          bridge.addReputation(repId)
          record('addReputation', [repId])
        },
        grantOneFatePoint: () => {
          bridge.grantFatePoint?.()
          record('grantOneFatePoint', [1])
        },
        queueSlide: slideId => {
          const sid = unwrapNum(slideId)
          bridge.queueSlide(sid)
          record('queueSlide', [sid])
        },
        endGameAndPlaySlides: () => {
          record('endGameAndPlaySlides', [])
        },
        floatLine: (arg0, arg1) => {
          const firstNum = typeof arg0 === 'number' || (arg0 && typeof arg0 === 'object' && 'value' in arg0)
          const id = firstNum ? unwrapNum(arg0) : unwrapNum(arg1)
          bridge.floatLine(id)
          record('floatLine', [id, attacheeName])
        },
        dialog: nodeId => {
          const nid = unwrapNum(nodeId)
          record('dialog', [nid])
        },
        createItem: (protoId, _target) => {
          record('createItem', [unwrapNum(protoId)])
        },
        destroyItemNamed: (protoId, _target) => {
          record('destroyItemNamed', [unwrapNum(protoId)])
        },
        toggleOpenClosed: target => {
          record('toggleOpenClosed', [target])
        },
        setLockState: (target, lockState) => {
          record('setLockState', [target, unwrapNum(lockState)])
        },
        teleport: (_who, mapNum, tileX, tileY) => {
          record('teleport', [unwrapNum(mapNum), unwrapNum(tileX), unwrapNum(tileY)])
        },
        fadeAndTeleport: (fadeTime, soundId, movieId, _who, mapNum, tileX, tileY) => {
          record('fadeAndTeleport', [
            unwrapNum(mapNum),
            unwrapNum(tileX),
            unwrapNum(tileY),
            unwrapNum(movieId),
            unwrapNum(soundId),
            unwrapNum(fadeTime),
          ])
        },
        damage: (_obj, amount) => {
          const dmg = Math.abs(unwrapNum(amount !== undefined ? amount : _obj))
          bridge.adjustHitPoints(-dmg)
          record('damage', [dmg])
        },
        applyUnresistableDamage: (_obj, amount) => {
          const dmg = Math.abs(unwrapNum(amount !== undefined ? amount : _obj))
          bridge.adjustHitPoints(-dmg)
          record('applyUnresistableDamage', [dmg])
        },
        heal: (_obj, amount) => {
          const hp = Math.abs(unwrapNum(amount !== undefined ? amount : _obj))
          bridge.adjustHitPoints(hp)
          record('heal', [hp])
        },
        healHp: (_obj, amount) => {
          const hp = Math.abs(unwrapNum(amount !== undefined ? amount : _obj))
          bridge.adjustHitPoints(hp)
          record('healHp', [hp])
        },
        healFatigue: (_obj, amount) => {
          const ft = Math.abs(unwrapNum(amount !== undefined ? amount : _obj))
          bridge.adjustFatiguePoints?.(ft)
          record('healFatigue', [ft])
        },
        getHitPoints: (_obj, outRef) => {
          const hp = bridge.getHitPoints()
          if (outRef !== undefined) writeNumTarget(outRef, hp)
          return hp
        },
        getFatiguePoints: (_obj, outRef) => {
          const ft = bridge.getFatiguePoints?.() ?? 20
          if (outRef !== undefined) writeNumTarget(outRef, ft)
          return ft
        },
        getCurrentHour: outRef => {
          const h = bridge.getCurrentHour?.() ?? 12
          if (outRef !== undefined) writeNumTarget(outRef, h)
          return h
        },
        getCurrentMinute: outRef => {
          const m = bridge.getCurrentMinute?.() ?? 0
          if (outRef !== undefined) writeNumTarget(outRef, m)
          return m
        },
        assignNum: (slotOrRef, val) => {
          const num = unwrapNum(val)
          writeNumTarget(slotOrRef, num)
          record('assignNum', [num])
        },
        assignObj: (slotOrRef, obj) => {
          const val = unwrapObj(obj)
          if (slotOrRef && typeof slotOrRef === 'object' && 'value' in slotOrRef) {
            ;(slotOrRef as { value: unknown }).value = val
          }
        },
        add: (slotOrRef, a, bVal) => {
          const res =
            bVal === undefined ? unwrapNum(slotOrRef) + unwrapNum(a) : unwrapNum(a) + unwrapNum(bVal)
          writeNumTarget(slotOrRef, res)
        },
        subtract: (slotOrRef, a, bVal) => {
          const res =
            bVal === undefined ? unwrapNum(slotOrRef) - unwrapNum(a) : unwrapNum(a) - unwrapNum(bVal)
          writeNumTarget(slotOrRef, res)
        },
        multiply: (slotOrRef, a, bVal) => {
          const res =
            bVal === undefined
              ? Math.imul(unwrapNum(slotOrRef), unwrapNum(a))
              : Math.imul(unwrapNum(a), unwrapNum(bVal))
          writeNumTarget(slotOrRef, res)
        },
        divide: (slotOrRef, a, bVal) => {
          const lhs = bVal === undefined ? unwrapNum(slotOrRef) : unwrapNum(a)
          const denom = bVal === undefined ? unwrapNum(a) : unwrapNum(bVal)
          const res = denom !== 0 ? Math.trunc(lhs / denom) : 0
          writeNumTarget(slotOrRef, res)
        },
        random: (a0, a1, a2) => {
          const destIsThird = Boolean(a2 && typeof a2 === 'object' && 'value' in a2)
          const lo = destIsThird ? unwrapNum(a0) : a2 !== undefined ? unwrapNum(a1) : 1
          const hi = destIsThird ? Math.max(lo, unwrapNum(a1)) : a2 !== undefined ? unwrapNum(a2) : Math.max(1, unwrapNum(a1))
          const target = destIsThird ? a2 : a0
          const span = Math.max(1, hi - lo + 1)
          const val = lo + Math.floor(Math.random() * span)
          writeNumTarget(target, val)
        },
        callScript: (targetScriptId, targetLine = 0) => {
          const nested = this.execute(
            String(targetScriptId),
            unwrapNum(targetLine),
            bridge,
            attacheeName,
            depth + 1,
            options,
          )
          for (const eff of nested.effects) effects.push(eff)
          record('callScript', [targetScriptId, unwrapNum(targetLine), nested.ok])
          return nested
        },
        callScriptAt: (targetScriptId, targetLine = 0) => {
          const nested = this.execute(
            String(targetScriptId),
            unwrapNum(targetLine),
            bridge,
            attacheeName,
            depth + 1,
            options,
          )
          for (const eff of nested.effects) effects.push(eff)
          record('callScriptAt', [targetScriptId, unwrapNum(targetLine), nested.ok])
          return nested
        },
      },
      {
        get(target, prop: string) {
          if (prop in target) return target[prop]
          return (...args: unknown[]) => {
            record(prop, args)
          }
        },
      },
    )

    const localObjs: Record<number, unknown> = {}

    const sharedNs = {
      flag(id: number) {
        return {
          kind: 'number-reference' as const,
          get value() {
            return bridge.getGlobalFlag(id) ? 1 : 0
          },
          set value(v: number) {
            bridge.setGlobalFlag(id, Boolean(v))
          },
        }
      },
      variable(id: number) {
        return {
          kind: 'number-reference' as const,
          get value() {
            return bridge.getGlobalVar(id)
          },
          set value(v: number) {
            bridge.setGlobalVar(id, Number(v))
          },
        }
      },
    }
    const localNs = {
      flag(id: number) {
        return {
          kind: 'number-reference' as const,
          get value() {
            return localFlags![id] ? 1 : 0
          },
          set value(v: number) {
            localFlags![id] = Boolean(v)
          },
        }
      },
      counter(id: number) {
        const idx = Math.max(0, Math.min(3, Math.trunc(id))) as 0 | 1 | 2 | 3
        return {
          kind: 'number-reference' as const,
          get value() {
            return counters![idx]
          },
          set value(v: number) {
            counters![idx] = Number(v)
          },
        }
      },
      number(id: number) {
        return {
          kind: 'number-reference' as const,
          get value() {
            return vars[id] ?? 0
          },
          set value(v: number) {
            vars[id] = Number(v)
          },
        }
      },
      object(id: number) {
        return {
          kind: 'object-reference' as const,
          get value() {
            return localObjs[id] ?? null
          },
          set value(v: unknown) {
            localObjs[id] = v
          },
        }
      },
    }

    const playerRef = { id: bridge.actorId, name: 'Player' }
    let currentLineNum = entryLine
    let loopSkipDone = false
    const ctx: LiveScriptContext = {
      attachee: { id: entityKey, name: attacheeName },
      attachment: {
        counter: id => localNs.counter(id),
      },
      triggerer: playerRef,
      player: playerRef,
      playerObject: playerRef,
      extra: null,
      localFlags,
      counters,
      vars,
      shared: sharedNs,
      local: localNs,
      localFlag: id => localNs.flag(id),
      localCounter: id => localNs.counter(id),
      localNumber: id => localNs.number(id),
      localObject: id => localNs.object(id),
      playerState: () => sharedNs,
      number: unwrapNum,
      object: unwrapObj,
      at(line, op, opcode) {
        currentLineNum = line
        trace.push({ line, op, opcode })
      },
      game: {
        conditions,
        actions,
        select: selector => ({ id: `${entityKey}:sel:${selector}`, name: attacheeName, selector }),
        loopFor: () => {
          // Single-pass safe iteration over nearby selection; if already visited, skip past loopEnd
          const sortedLines = Object.keys(def.entryPoints)
            .map(Number)
            .filter(Number.isFinite)
            .sort((a, b) => a - b)
          if (!loopSkipDone) {
            loopSkipDone = true
            const nextLine = sortedLines.find(l => l > currentLineNum)
            if (nextLine !== undefined) return { kind: 'jump', target: nextLine }
          }
          return { kind: 'run-default' }
        },
        loopEnd: () => {
          const sortedLines = Object.keys(def.entryPoints)
            .map(Number)
            .filter(Number.isFinite)
            .sort((a, b) => a - b)
          const afterLoop = sortedLines.find(l => l > currentLineNum)
          return afterLoop !== undefined ? { kind: 'jump', target: afterLoop } : { kind: 'run-default' }
        },
        loopBreak: () => {
          const sortedLines = Object.keys(def.entryPoints)
            .map(Number)
            .filter(Number.isFinite)
            .sort((a, b) => a - b)
          const afterLoop = sortedLines.find(l => l > currentLineNum)
          return afterLoop !== undefined ? { kind: 'jump', target: afterLoop } : { kind: 'run-default' }
        },
      },
    }

    let currentFn: ((c: LiveScriptContext) => ScriptFlowSignal) | null = startFn
    let stepsExecuted = 0
    let flowResult: LiveScriptExecutionResult['flowResult'] = 'run-default'

    try {
      while (currentFn !== null && stepsExecuted < MAX_SCRIPT_STEPS) {
        stepsExecuted++
        const signal = currentFn(ctx)
        if (!signal || signal.kind === 'run-default') {
          flowResult = 'run-default'
          break
        }
        if (signal.kind === 'skip-default') {
          flowResult = 'skip-default'
          break
        }
        if (signal.kind === 'yield') {
          flowResult = 'yield'
          break
        }
        if (signal.kind === 'jump') {
          if (typeof signal.target === 'function') {
            currentFn = signal.target
          } else if (typeof signal.target === 'number') {
            currentFn = def.entryPoints[signal.target] ?? null
          } else {
            break
          }
        }
      }
      if (stepsExecuted >= MAX_SCRIPT_STEPS) {
        flowResult = 'step-limit'
      }
    } catch (err) {
      return {
        ok: false,
        scriptId: def.id,
        name: def.name,
        sourceKind: loaded.sourceKind,
        sourcePath: loaded.sourcePath,
        entryLine,
        flowResult,
        stepsExecuted,
        trace,
        effects,
        error: err instanceof Error ? err.message : String(err),
      }
    }

    return {
      ok: true,
      scriptId: def.id,
      name: def.name,
      sourceKind: loaded.sourceKind,
      sourcePath: loaded.sourcePath,
      entryLine,
      flowResult,
      stepsExecuted,
      trace,
      effects,
    }
  }

  dispose(): void {
    for (const { reader } of this.oamodReaders) {
      try {
        reader.close()
      } catch {
        /* ignore */
      }
    }
    this.oamodReaders.length = 0
    this.oamodScriptIndex.clear()
    this.cache.clear()
  }
}
