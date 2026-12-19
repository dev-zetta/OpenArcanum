import { AiValidationError, validateAiId, validateAiTime } from './Utility'

export type AiJson = null | boolean | number | string | AiJson[] | { [key: string]: AiJson }
export type BehaviorStatus = 'running' | 'success' | 'failure'
export interface BehaviorContext<Facts, Host> {
  readonly nowMs: number
  readonly facts: Facts
  readonly host: Host
  readonly nodeId: string
}
export interface BehaviorActionResult {
  readonly status: BehaviorStatus
  readonly state?: AiJson
}
interface NodeBase {
  readonly id: string
}
export type BehaviorNode<Facts, Host> =
  | (NodeBase & { readonly kind: 'sequence' | 'selector'; readonly children: readonly BehaviorNode<Facts, Host>[] })
  | (NodeBase & { readonly kind: 'condition'; readonly test: (context: BehaviorContext<Facts, Host>) => boolean })
  | (NodeBase & { readonly kind: 'wait'; readonly durationMs: number })
  | (NodeBase & {
      readonly kind: 'action'
      readonly tick: (context: BehaviorContext<Facts, Host>, state: AiJson) => BehaviorActionResult
      readonly abort?: (context: BehaviorContext<Facts, Host>, state: AiJson, reason: string) => void
    })
export type BehaviorNodeMemory =
  | { kind: 'sequence' | 'selector'; cursor: number }
  | { kind: 'wait'; startedAtMs: number }
  | { kind: 'action'; state: AiJson }
export interface BehaviorTreeMemory {
  version: 1
  active: Record<string, BehaviorNodeMemory>
}
export interface CompiledBehaviorTree<Facts, Host> {
  readonly root: BehaviorNode<Facts, Host>
  readonly nodes: ReadonlyMap<string, BehaviorNode<Facts, Host>>
  readonly parents: ReadonlyMap<string, { readonly nodeId: string; readonly childIndex: number }>
}
export interface BehaviorTickResult {
  readonly status: BehaviorStatus
  readonly nodesVisited: number
  readonly budgetExhausted: boolean
}
export type BehaviorTickContext<Facts, Host> = Omit<BehaviorContext<Facts, Host>, 'nodeId'>

function object(value: unknown, label: string): asserts value is Record<string, unknown> {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    throw new AiValidationError(`${label} must be a plain object`)
  for (const key of Reflect.ownKeys(value)) {
    if (
      typeof key !== 'string' ||
      !Object.getOwnPropertyDescriptor(value, key)?.enumerable ||
      !('value' in Object.getOwnPropertyDescriptor(value, key)!)
    )
      throw new AiValidationError(`${label} contains non-JSON properties`)
  }
}
function exactKeys(value: Record<string, unknown>, keys: readonly string[], label: string): void {
  if (Object.keys(value).length !== keys.length || Object.keys(value).some(key => !keys.includes(key)))
    throw new AiValidationError(`${label} contains missing or unknown fields`)
}
/** Validate and detach action state so callbacks cannot mutate saved state by retaining a reference. */
export function cloneAiJson(value: unknown): AiJson {
  let count = 0
  const seen = new Set<object>()
  function clone(input: unknown, depth: number): AiJson {
    if (++count > 4096 || depth > 32) throw new AiValidationError('Action state exceeds the JSON size/depth budget')
    if (input === null) return null
    if (typeof input === 'boolean') return input
    if (typeof input === 'number') {
      if (Number.isFinite(input)) return input
      throw new AiValidationError('Action state numbers must be finite')
    }
    if (typeof input === 'string') {
      if (input.length <= 65536) return input
      throw new AiValidationError('Action state string is too long')
    }
    if (typeof input !== 'object') throw new AiValidationError('Action state must be JSON-compatible')
    if (seen.has(input)) throw new AiValidationError('Action state contains a cycle')
    seen.add(input)
    let result: AiJson
    if (Array.isArray(input)) {
      if (input.length > 4096) throw new AiValidationError('Action state array exceeds the JSON size budget')
      if (Object.keys(input).length !== input.length || Reflect.ownKeys(input).length !== input.length + 1)
        throw new AiValidationError('Action state arrays cannot have holes or custom properties')
      result = Array.from({ length: input.length }, (_, index) => {
        const descriptor = Object.getOwnPropertyDescriptor(input, String(index))
        if (!descriptor || !('value' in descriptor))
          throw new AiValidationError('Action state arrays cannot have accessors')
        return clone(descriptor.value, depth + 1)
      })
    } else {
      object(input, 'Action state')
      if (Object.keys(input).length > 4096)
        throw new AiValidationError('Action state object exceeds the JSON size budget')
      result = {}
      for (const [key, item] of Object.entries(input))
        Object.defineProperty(result, key, {
          value: clone(item, depth + 1),
          enumerable: true,
          writable: true,
          configurable: true,
        })
    }
    seen.delete(input)
    return result
  }
  return clone(value, 0)
}

export function compileBehaviorTree<Facts, Host>(root: BehaviorNode<Facts, Host>): CompiledBehaviorTree<Facts, Host> {
  const nodes = new Map<string, BehaviorNode<Facts, Host>>(),
    parents = new Map<string, { nodeId: string; childIndex: number }>()
  function compile(node: BehaviorNode<Facts, Host>, depth: number): BehaviorNode<Facts, Host> {
    if (depth > 64 || nodes.size >= 4096) throw new AiValidationError('Behavior tree exceeds the node/depth budget')
    validateAiId(node.id, 'behavior node id')
    if (nodes.has(node.id)) throw new AiValidationError(`Duplicate behavior node ${node.id}`)
    // Reserve the ID before walking children, so cycles are rejected too.
    nodes.set(node.id, node)
    let compiled: BehaviorNode<Facts, Host>
    if (node.kind === 'sequence' || node.kind === 'selector') {
      if (!Array.isArray(node.children) || !node.children.length)
        throw new AiValidationError(`${node.id} needs children`)
      const children = node.children.map((child, index) => {
        const result = compile(child, depth + 1)
        parents.set(result.id, { nodeId: node.id, childIndex: index })
        return result
      })
      compiled = Object.freeze({ id: node.id, kind: node.kind, children: Object.freeze(children) })
    } else if (node.kind === 'wait') {
      validateAiTime(node.durationMs, `${node.id} durationMs`)
      compiled = Object.freeze({ id: node.id, kind: node.kind, durationMs: node.durationMs })
    } else if (node.kind === 'condition') {
      if (typeof node.test !== 'function') throw new AiValidationError(`${node.id} requires a condition callback`)
      compiled = Object.freeze({ id: node.id, kind: node.kind, test: node.test })
    } else if (node.kind === 'action') {
      if (typeof node.tick !== 'function' || (node.abort !== undefined && typeof node.abort !== 'function'))
        throw new AiValidationError(`${node.id} requires valid action callbacks`)
      compiled = Object.freeze({ id: node.id, kind: node.kind, tick: node.tick, abort: node.abort })
    } else throw new AiValidationError(`Unknown behavior node kind on ${node.id}`)
    nodes.set(node.id, compiled)
    return compiled
  }
  return { root: compile(root, 0), nodes, parents }
}
export function createTreeMemory(): BehaviorTreeMemory {
  return { version: 1, active: {} }
}

/** Return a detached validated snapshot; reject stale node identities and impossible active branches. */
export function validateTreeMemory<Facts, Host>(
  tree: CompiledBehaviorTree<Facts, Host>,
  value: unknown,
  nowMs?: number,
): BehaviorTreeMemory {
  object(value, 'Behavior memory')
  exactKeys(value, ['version', 'active'], 'Behavior memory')
  if (value.version !== 1) throw new AiValidationError('Unsupported behavior memory version')
  object(value.active, 'Active nodes')
  if (nowMs !== undefined) validateAiTime(nowMs, 'nowMs')
  const memory = createTreeMemory()
  for (const [id, row] of Object.entries(value.active)) {
    const node = tree.nodes.get(id)
    if (!node) throw new AiValidationError(`Saved behavior node ${id} no longer exists`)
    object(row, `Saved node ${id}`)
    if (row.kind !== node.kind) throw new AiValidationError(`Saved node ${id} kind does not match its definition`)
    if (node.kind === 'sequence' || node.kind === 'selector') {
      exactKeys(row, ['kind', 'cursor'], id)
      if (
        typeof row.cursor !== 'number' ||
        !Number.isInteger(row.cursor) ||
        row.cursor < 0 ||
        row.cursor >= node.children.length
      )
        throw new AiValidationError(`Saved node ${id} cursor is invalid`)
      memory.active[id] = { kind: node.kind, cursor: row.cursor }
    } else if (node.kind === 'wait') {
      exactKeys(row, ['kind', 'startedAtMs'], id)
      validateAiTime(row.startedAtMs, `${id} startedAtMs`)
      if (nowMs !== undefined && row.startedAtMs > nowMs)
        throw new AiValidationError(`Saved wait ${id} starts in the future`)
      memory.active[id] = { kind: 'wait', startedAtMs: row.startedAtMs }
    } else if (node.kind === 'action') {
      exactKeys(row, ['kind', 'state'], id)
      memory.active[id] = { kind: 'action', state: cloneAiJson(row.state) }
    } else throw new AiValidationError(`Condition node ${id} cannot have saved progress`)
  }
  for (const id of Object.keys(memory.active)) {
    const parent = tree.parents.get(id)
    if (!parent) continue
    const savedParent = memory.active[parent.nodeId]
    if (!savedParent || !('cursor' in savedParent) || savedParent.cursor !== parent.childIndex)
      throw new AiValidationError(`Saved node ${id} is outside the active execution branch`)
  }
  return memory
}

/** Mutates only supplied working memory. The caller commits memory and staged host writes together. */
export function tickBehaviorTree<Facts, Host>(
  tree: CompiledBehaviorTree<Facts, Host>,
  memory: BehaviorTreeMemory,
  context: BehaviorTickContext<Facts, Host>,
  options: { readonly nodeBudget?: number } = {},
): BehaviorTickResult {
  validateAiTime(context.nowMs, 'nowMs')
  const valid = validateTreeMemory(tree, memory, context.nowMs)
  memory.active = valid.active
  const budget = options.nodeBudget ?? 128
  if (!Number.isSafeInteger(budget) || budget < 1 || budget > 65536)
    throw new AiValidationError('Node budget must be an integer in [1, 65536]')
  let nodesVisited = 0,
    budgetExhausted = false
  function tick(node: BehaviorNode<Facts, Host>): BehaviorStatus {
    if (nodesVisited >= budget) {
      budgetExhausted = true
      return 'running'
    }
    nodesVisited++
    const nodeContext = { ...context, nodeId: node.id }
    if (node.kind === 'condition') {
      const result = node.test(nodeContext)
      if (typeof result !== 'boolean') throw new AiValidationError(`${node.id} condition must return a boolean`)
      return result ? 'success' : 'failure'
    }
    if (node.kind === 'wait') {
      const existing = memory.active[node.id]
      const startedAtMs = existing?.kind === 'wait' ? existing.startedAtMs : context.nowMs
      if (context.nowMs - startedAtMs >= node.durationMs) {
        delete memory.active[node.id]
        return 'success'
      }
      memory.active[node.id] = { kind: 'wait', startedAtMs }
      return 'running'
    }
    if (node.kind === 'action') {
      const existing = memory.active[node.id]
      const state = existing?.kind === 'action' ? cloneAiJson(existing.state) : null
      const result = node.tick(nodeContext, state)
      if (!result || !['running', 'success', 'failure'].includes(result.status))
        throw new AiValidationError(`${node.id} action returned an invalid status`)
      const nextState = result.state === undefined ? state : cloneAiJson(result.state)
      if (result.status === 'running') memory.active[node.id] = { kind: 'action', state: nextState }
      else delete memory.active[node.id]
      return result.status
    }
    const existing = memory.active[node.id]
    let cursor = existing && 'cursor' in existing ? existing.cursor : 0
    memory.active[node.id] = { kind: node.kind, cursor }
    while (cursor < node.children.length) {
      const status = tick(node.children[cursor])
      if (status === 'running') return status
      if ((node.kind === 'sequence' && status === 'failure') || (node.kind === 'selector' && status === 'success')) {
        delete memory.active[node.id]
        return status
      }
      cursor++
      if (cursor < node.children.length) memory.active[node.id] = { kind: node.kind, cursor }
    }
    delete memory.active[node.id]
    return node.kind === 'sequence' ? 'success' : 'failure'
  }
  const status = tick(tree.root)
  if (status !== 'running') memory.active = {}
  return { status, nodesVisited, budgetExhausted }
}

/** Abort live tasks once and clear progress, including when a host cancellation callback fails. */
export function abortBehaviorTree<Facts, Host>(
  tree: CompiledBehaviorTree<Facts, Host>,
  memory: BehaviorTreeMemory,
  context: BehaviorTickContext<Facts, Host>,
  reason = 'cancelled',
): void {
  validateAiTime(context.nowMs, 'nowMs')
  const valid = validateTreeMemory(tree, memory, context.nowMs)
  memory.active = {}
  for (const [id, saved] of Object.entries(valid.active)) {
    const node = tree.nodes.get(id)!
    if (node.kind === 'action' && saved.kind === 'action' && node.abort) {
      node.abort({ ...context, nodeId: id }, cloneAiJson(saved.state), reason)
    }
  }
}
