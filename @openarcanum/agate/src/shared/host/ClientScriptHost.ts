// SPDX-License-Identifier: GPL-3.0-or-later
import {
  defineScript,
  type ClientScriptDefinition,
  type JsonObject,
  type ScriptPresentation,
} from '../scripting/ScriptApi'
import ClientScriptEngine from '../scripting/ClientScriptEngine'
import NodeScriptLoader from '../scripting/NodeScriptLoader'

const defaultPresentation = defineScript({
  apiVersion: 1,
  id: 'openarcanum:presentation',
  name: 'Private script messages',
  realm: 'client',
  entryPoints: {
    0(context) {
      if (context.event.type === 'message' && typeof context.event.text === 'string') {
        context.ui.message(
          context.event.text,
          typeof context.event.targetId === 'string' ? context.event.targetId : undefined,
        )
      }
    },
  },
})

export type ClientScriptInitReply =
  | { ok: true; scriptIds: readonly string[]; state: Record<string, JsonObject> }
  | { ok: false; code?: string; message: string }

export type ClientScriptRunReply =
  | { ok: true; effects: readonly ScriptPresentation[]; state: Record<string, JsonObject> }
  | { ok: false; message: string }

function errorCode(error: unknown): string | undefined {
  return error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
    ? error.code
    : undefined
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

/** Confined main-process host for realm:'client' presentation scripts.
 * Manifest path and module policy come exclusively from the main process's
 * resolved ProjectConfig — never from renderer-supplied filesystem paths. */
export class ClientScriptHost {
  private readonly scriptManifestPath: string | undefined
  private readonly moduleId: string | undefined
  private loader: NodeScriptLoader | undefined
  private runtime: ClientScriptEngine | undefined
  private programIds: string[] = []
  private activeEpoch: number | null = null
  private pendingEffects: ScriptPresentation[] = []

  constructor(options: { scriptManifestPath?: string; moduleId?: string }) {
    this.scriptManifestPath = options.scriptManifestPath
    this.moduleId = options.moduleId
  }

  initSession(epoch: unknown): ClientScriptInitReply {
    if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch < 0) {
      return { ok: false, message: 'Invalid client script epoch' }
    }
    this.dispose()
    const programs: ClientScriptDefinition[] = []
    if (typeof this.scriptManifestPath === 'string' && this.scriptManifestPath) {
      try {
        const loader = new NodeScriptLoader(this.scriptManifestPath, { realm: 'client' })
        this.loader = loader
        for (const entry of loader.manifest.scripts.filter(item => item.realm === 'client')) {
          const definition = loader.resolve(entry.id, 'client')
          if (!definition || definition.realm !== 'client') {
            throw new Error('Client presentation module has an invalid realm')
          }
          programs.push(definition)
        }
      } catch (error) {
        this.loader?.dispose()
        this.loader = undefined
        if (errorCode(error) !== 'ENOENT' || this.moduleId === 'inventory-workshop') {
          return { ok: false, ...(errorCode(error) ? { code: errorCode(error) } : {}), message: errorMessage(error) }
        }
      }
    }
    const activePrograms = programs.length ? programs : [defaultPresentation]
    this.programIds = activePrograms.map(program => program.id)
    this.activeEpoch = epoch
    this.runtime = new ClientScriptEngine({
      scripts: activePrograms,
      emitPresentation: effect => {
        if (effect.type !== 'message') throw new Error('Client scripts cannot emit authoritative sound requests')
        this.pendingEffects.push(effect)
      },
    })
    return { ok: true, scriptIds: [...this.programIds], state: this.runtime.snapshot() }
  }

  dispatch(epoch: unknown, event: unknown): ClientScriptRunReply {
    if (typeof epoch !== 'number' || !Number.isSafeInteger(epoch) || epoch < 0) {
      return { ok: false, message: 'Invalid client script epoch' }
    }
    if (!this.runtime || this.activeEpoch !== epoch) {
      return { ok: false, message: 'Client script session is not initialized for this epoch' }
    }
    if (!event || typeof event !== 'object' || Array.isArray(event)) {
      return { ok: false, message: 'Invalid client script presentation event' }
    }
    this.pendingEffects = []
    try {
      for (const id of this.programIds) {
        this.runtime.run(id, 0, { ...(event as JsonObject) })
      }
      const effects = this.pendingEffects
      this.pendingEffects = []
      return { ok: true, effects, state: this.runtime.snapshot() }
    } catch (error) {
      this.pendingEffects = []
      return { ok: false, message: errorMessage(error) }
    }
  }

  dispose(): void {
    const runtime = this.runtime
    const loader = this.loader
    this.runtime = undefined
    this.loader = undefined
    this.programIds = []
    this.activeEpoch = null
    this.pendingEffects = []
    runtime?.dispose()
    loader?.dispose()
  }
}
