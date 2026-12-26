// SPDX-License-Identifier: GPL-3.0-or-later

export interface EditorCommand {
  readonly id: string
  readonly label: string
  readonly mergeKey?: string
  readonly dirtyPaths: readonly string[]
  execute(): void
  undo(): void
  merge?(next: EditorCommand): boolean
}

const DEFAULT_MAX_HISTORY = 200

/**
 * Reversible command stack for WorldEd operations with stroke coalescing
 * and per-resource dirty tracking so saves write only modified files.
 */
export class EditorCommandStack {
  private readonly undoStack: EditorCommand[] = []
  private readonly redoStack: EditorCommand[] = []
  private readonly dirty = new Set<string>()
  private readonly maxHistory: number

  constructor(maxHistory = DEFAULT_MAX_HISTORY) {
    this.maxHistory = Math.max(10, maxHistory)
  }

  execute(command: EditorCommand): void {
    command.execute()
    for (const p of command.dirtyPaths) this.dirty.add(p)
    this.redoStack.length = 0

    const top = this.undoStack[this.undoStack.length - 1]
    if (top && top.mergeKey && command.mergeKey && top.mergeKey === command.mergeKey && top.merge?.(command)) {
      return
    }

    this.undoStack.push(command)
    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift()
    }
  }

  undo(): EditorCommand | null {
    const cmd = this.undoStack.pop()
    if (!cmd) return null
    cmd.undo()
    this.redoStack.push(cmd)
    for (const p of cmd.dirtyPaths) this.dirty.add(p)
    return cmd
  }

  redo(): EditorCommand | null {
    const cmd = this.redoStack.pop()
    if (!cmd) return null
    cmd.execute()
    this.undoStack.push(cmd)
    for (const p of cmd.dirtyPaths) this.dirty.add(p)
    return cmd
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0
  }

  get undoLabel(): string | null {
    return this.undoStack[this.undoStack.length - 1]?.label ?? null
  }

  get redoLabel(): string | null {
    return this.redoStack[this.redoStack.length - 1]?.label ?? null
  }

  get dirtyCount(): number {
    return this.dirty.size
  }

  getDirtyPaths(): readonly string[] {
    return [...this.dirty].sort()
  }

  markDirty(path: string): void {
    if (path) this.dirty.add(path)
  }

  clearDirty(paths?: readonly string[]): void {
    if (!paths) {
      this.dirty.clear()
      return
    }
    for (const p of paths) this.dirty.delete(p)
  }

  clear(): void {
    this.undoStack.length = 0
    this.redoStack.length = 0
    this.dirty.clear()
  }
}
