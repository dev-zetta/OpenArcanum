// SPDX-License-Identifier: GPL-3.0-or-later
import { autocompletion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete'
import { javascript } from '@codemirror/lang-javascript'
import { json } from '@codemirror/lang-json'
import { linter, type Diagnostic } from '@codemirror/lint'
import { EditorState } from '@codemirror/state'
import { oneDark } from '@codemirror/theme-one-dark'
import { EditorView, keymap } from '@codemirror/view'
import { basicSetup } from 'codemirror'
import { ARCANUM_SCRIPT_COMPLETIONS, type StudioScriptDiagnostic } from '@openarcanum/agate/browser'

export interface ScriptCodeMirrorHandle {
  readonly view: EditorView
  getValue(): string
  setValue(nextText: string): void
  setDiagnostics(diags: readonly StudioScriptDiagnostic[]): void
  destroy(): void
}

export function mountScriptCodeMirror(
  container: HTMLElement,
  options: {
    readonly initialValue: string
    readonly language?: 'typescript' | 'json'
    readonly extraSymbols?: readonly string[]
    readonly onChange?: (value: string) => void
    readonly onSaveShortcut?: (value: string) => void
  },
): ScriptCodeMirrorHandle {
  let externalDiags: readonly StudioScriptDiagnostic[] = []

  const arcanumCompletionSource = (context: CompletionContext): CompletionResult | null => {
    const word = context.matchBefore(/[A-Za-z0-9_.$]+/)
    if (!word || (word.from === word.to && !context.explicit)) return null
    const baseOptions = ARCANUM_SCRIPT_COMPLETIONS.map(item => ({
      label: item.label,
      type: item.kind,
      detail: item.detail,
      apply: item.apply ?? item.label,
    }))
    const symOptions = (options.extraSymbols ?? []).map(sym => ({
      label: sym,
      type: 'variable' as const,
      detail: 'Map / Symbol reference',
    }))
    return {
      from: word.from,
      options: [...baseOptions, ...symOptions],
    }
  }

  const externalLinter = linter(view => {
    const doc = view.state.doc
    const out: Diagnostic[] = []
    for (const d of externalDiags) {
      const lineNum = d.line && d.line >= 1 && d.line <= doc.lines ? d.line : 1
      const lineInfo = doc.line(lineNum)
      out.push({
        from: lineInfo.from,
        to: Math.max(lineInfo.from, lineInfo.to),
        severity: d.severity === 'error' ? 'error' : d.severity === 'warn' ? 'warning' : 'info',
        message: d.message,
      })
    }
    return out
  })

  const langExt = options.language === 'json' ? json() : javascript({ typescript: true })

  const saveKeymap = keymap.of([
    {
      key: 'Mod-s',
      run(view) {
        options.onSaveShortcut?.(view.state.doc.toString())
        return true
      },
    },
  ])

  const updateListener = EditorView.updateListener.of(update => {
    if (update.docChanged) {
      options.onChange?.(update.state.doc.toString())
    }
  })

  const state = EditorState.create({
    doc: options.initialValue,
    extensions: [
      basicSetup,
      oneDark,
      langExt,
      saveKeymap,
      autocompletion({
        override: options.language === 'json' ? undefined : [arcanumCompletionSource],
      }),
      externalLinter,
      updateListener,
      EditorView.theme({
        '&': { height: '100%', fontSize: '12.5px' },
        '.cm-scroller': { overflow: 'auto', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' },
      }),
    ],
  })

  const view = new EditorView({ state, parent: container })

  return {
    view,
    getValue: () => view.state.doc.toString(),
    setValue: (nextText: string) => {
      const current = view.state.doc.toString()
      if (current === nextText) return
      view.dispatch({
        changes: { from: 0, to: current.length, insert: nextText },
      })
    },
    setDiagnostics: (diags: readonly StudioScriptDiagnostic[]) => {
      externalDiags = diags
      // Nudge a no-op transaction so the linter re-evaluates immediately
      view.dispatch({ effects: [] })
    },
    destroy: () => view.destroy(),
  }
}
