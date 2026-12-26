// SPDX-License-Identifier: GPL-3.0-or-later

export interface ArcanumDialogueRecord {
  readonly id: number
  readonly text: string
  readonly femaleText?: string
  /** Empty string for NPC lines; integer threshold (e.g. "4" normal PC, "-4" dumb-dialogue PC) for PC responses. */
  readonly iq?: string
  readonly conditions?: string
  readonly target: number
  readonly effects?: string
  readonly rawFields?: readonly string[]
}

export interface ArcanumDialogueDocument {
  readonly format: 'openarcanum-original-dialogue'
  readonly version: 1
  readonly id: number
  readonly sourceEntry?: string
  readonly sourceProfile?: string
  readonly encoding?: string
  readonly records: readonly ArcanumDialogueRecord[]
}

export interface DialogueGraphEdge {
  readonly fromId: number
  readonly toId: number
  readonly label: string
  readonly isDumbResponse: boolean
}

export interface DialogueValidationIssue {
  readonly severity: 'error' | 'warn'
  readonly recordId: number
  readonly message: string
}

export interface ArcanumQuestRecord {
  readonly questId: number
  readonly title: string
  readonly description: string
  readonly botchedDescription?: string
}

function normalizeRecord(raw: Record<string, unknown>, fallbackId: number): ArcanumDialogueRecord {
  const fields = Array.isArray(raw.rawFields) ? raw.rawFields.map(v => String(v ?? '')) : []
  const id =
    typeof raw.id === 'number' && Number.isInteger(raw.id) ? raw.id : Number.parseInt(fields[0] ?? '', 10) || fallbackId
  const text = typeof raw.text === 'string' ? raw.text : (fields[1] ?? '')
  const femaleText =
    typeof raw.femaleText === 'string' ? raw.femaleText : fields[2] && fields[2] !== text ? fields[2] : ''
  const iq = typeof raw.iq === 'string' ? raw.iq : (fields[3] ?? '')
  const conditions = typeof raw.conditions === 'string' ? raw.conditions : (fields[4] ?? '')
  const target =
    typeof raw.target === 'number' && Number.isInteger(raw.target)
      ? raw.target
      : Number.parseInt(fields[5] ?? '0', 10) || 0
  const effects = typeof raw.effects === 'string' ? raw.effects : (fields[6] ?? '')

  return {
    id,
    text,
    femaleText,
    iq,
    conditions,
    target,
    effects,
    rawFields: [String(id), text, femaleText || text, iq, conditions, String(target), effects],
  }
}

export function isNpcDialogueLine(rec: ArcanumDialogueRecord): boolean {
  const iqTrim = (rec.iq ?? rec.rawFields?.[3] ?? '').trim()
  return iqTrim === ''
}

export function parseArcanumDialogueDocument(raw: unknown, fallbackNumericId = 1000): ArcanumDialogueDocument {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createBlankDialogueDocument(fallbackNumericId, 'New NPC')
  }
  const obj = raw as Record<string, unknown>
  const id = typeof obj.id === 'number' && Number.isInteger(obj.id) ? obj.id : fallbackNumericId
  const rawRecords = Array.isArray(obj.records) ? obj.records : []
  const records = rawRecords
    .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
    .map((r, i) => normalizeRecord(r, i + 1))

  return {
    format: 'openarcanum-original-dialogue',
    version: 1,
    id,
    ...(typeof obj.sourceEntry === 'string' ? { sourceEntry: obj.sourceEntry } : {}),
    ...(typeof obj.sourceProfile === 'string' ? { sourceProfile: obj.sourceProfile } : {}),
    encoding: typeof obj.encoding === 'string' ? obj.encoding : 'utf-8',
    records,
  }
}

export function createBlankDialogueDocument(numericId: number, npcName = 'Villager'): ArcanumDialogueDocument {
  return {
    format: 'openarcanum-original-dialogue',
    version: 1,
    id: numericId,
    sourceEntry: `dlg/${String(numericId).padStart(5, '0')}_custom.dlg`,
    encoding: 'utf-8',
    records: [
      normalizeRecord(
        {
          id: 1,
          text: `Greetings, traveler. I am ${npcName}. What brings you here?`,
          iq: '',
          target: 0,
          conditions: '',
          effects: '',
        },
        1,
      ),
      normalizeRecord(
        {
          id: 2,
          text: 'Tell me about this place.',
          iq: '4',
          target: 10,
          conditions: '',
          effects: '',
        },
        2,
      ),
      normalizeRecord(
        {
          id: 3,
          text: 'Me passing through. Bye!',
          iq: '-4',
          target: 0,
          conditions: '',
          effects: '',
        },
        3,
      ),
      normalizeRecord(
        {
          id: 4,
          text: 'Farewell.',
          iq: '4',
          target: 0,
          conditions: '',
          effects: '',
        },
        4,
      ),
      normalizeRecord(
        {
          id: 10,
          text: 'These lands hold both ancient magick and modern steamworks. Watch your step.',
          iq: '',
          target: 0,
          conditions: '',
          effects: '',
        },
        10,
      ),
      normalizeRecord(
        {
          id: 11,
          text: 'Thank you for the warning. Goodbye.',
          iq: '4',
          target: 0,
          conditions: '',
          effects: '',
        },
        11,
      ),
    ],
  }
}

/**
 * Groups PC response lines that immediately follow each NPC prompt line (matching
 * Troika's `.dlg` sequential block convention) and returns graph edges + validation warnings.
 */
export function analyzeDialogueGraph(doc: ArcanumDialogueDocument): {
  readonly npcNodes: ReadonlyArray<{
    readonly npcLine: ArcanumDialogueRecord
    readonly responses: readonly ArcanumDialogueRecord[]
  }>
  readonly edges: readonly DialogueGraphEdge[]
  readonly issues: readonly DialogueValidationIssue[]
} {
  const byId = new Map<number, ArcanumDialogueRecord>()
  const issues: DialogueValidationIssue[] = []
  for (const r of doc.records) {
    if (byId.has(r.id)) {
      issues.push({ severity: 'error', recordId: r.id, message: `Duplicate dialogue line ID #${r.id}` })
    }
    byId.set(r.id, r)
  }

  const npcNodes: Array<{ npcLine: ArcanumDialogueRecord; responses: ArcanumDialogueRecord[] }> = []
  const edges: DialogueGraphEdge[] = []
  let currentBlock: { npcLine: ArcanumDialogueRecord; responses: ArcanumDialogueRecord[] } | null = null

  for (const rec of doc.records) {
    if (isNpcDialogueLine(rec)) {
      currentBlock = { npcLine: rec, responses: [] }
      npcNodes.push(currentBlock)
    } else {
      if (!currentBlock) {
        issues.push({
          severity: 'warn',
          recordId: rec.id,
          message: `PC response #${rec.id} precedes any NPC prompt line`,
        })
      } else {
        currentBlock.responses.push(rec)
        const iqNum = Number.parseInt(rec.iq ?? '4', 10)
        if (rec.target > 0) {
          edges.push({
            fromId: currentBlock.npcLine.id,
            toId: rec.target,
            label: rec.text.slice(0, 42),
            isDumbResponse: Number.isFinite(iqNum) && iqNum < 0,
          })
          const dst = byId.get(rec.target)
          if (!dst) {
            issues.push({
              severity: 'error',
              recordId: rec.id,
              message: `Response #${rec.id} jumps to missing target line #${rec.target}`,
            })
          } else if (!isNpcDialogueLine(dst)) {
            issues.push({
              severity: 'warn',
              recordId: rec.id,
              message: `Response #${rec.id} targets PC line #${rec.target} instead of an NPC prompt`,
            })
          }
        }
      }
    }
  }

  return { npcNodes, edges, issues }
}

/** Simulates a single step of an Arcanum dialogue node for in-editor previewing (supports Female & Dumb-Dialogue IN<=3 toggles). */
export function previewDialogueNode(
  doc: ArcanumDialogueDocument,
  npcLineId: number,
  options?: { readonly female?: boolean; readonly dumbDialogue?: boolean },
): {
  readonly npcLine: ArcanumDialogueRecord | null
  readonly npcDisplayText: string
  readonly availableResponses: ReadonlyArray<{ readonly record: ArcanumDialogueRecord; readonly displayText: string }>
} {
  const { npcNodes } = analyzeDialogueGraph(doc)
  const block = npcNodes.find(n => n.npcLine.id === npcLineId) ?? npcNodes[0] ?? null
  if (!block) {
    return { npcLine: null, npcDisplayText: '(Empty dialogue)', availableResponses: [] }
  }
  const female = options?.female === true
  const dumb = options?.dumbDialogue === true
  const npcDisplayText = female && block.npcLine.femaleText ? block.npcLine.femaleText : block.npcLine.text
  const availableResponses = block.responses
    .filter(r => {
      const iq = Number.parseInt(r.iq ?? '4', 10)
      if (!Number.isFinite(iq)) return true
      return dumb ? iq < 0 : iq >= 0
    })
    .map(r => ({
      record: r,
      displayText: female && r.femaleText ? r.femaleText : r.text,
    }))
  return { npcLine: block.npcLine, npcDisplayText, availableResponses }
}
