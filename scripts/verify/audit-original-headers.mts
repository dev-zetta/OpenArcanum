// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

export const HEADER_NAMES = ['Art.h', 'Obj.h', 'proto.h', 'MultiPlayer.h', 'mp_packets.h'] as const
export interface Constant {
  name: string
  expression: string
  line: number
  value: number | null
  unresolved: string | null
}
export interface HeaderEnum {
  name: string
  line: number
  entries: Constant[]
}
export interface Header {
  filename: string
  sha256: string
  enums: HeaderEnum[]
  constants: Constant[]
  functionMacros: { name: string; line: number }[]
}
export interface HeaderCatalog {
  format: 'openarcanum-original-header-catalog'
  version: 1
  headers: Header[]
}

/** Preserve offsets/line numbers and quoted literals. Comments cannot become
 * enum members, including the stale numeric annotations in mp_packets.h. */
export function stripComments(source: string): string {
  let result = '',
    state: 'code' | 'line' | 'block' | 'string' | 'char' = 'code'
  for (let i = 0; i < source.length; i++) {
    const ch = source[i],
      next = source[i + 1]
    if (state === 'line') {
      result += ch === '\n' ? '\n' : ' '
      if (ch === '\n') state = 'code'
      continue
    }
    if (state === 'block') {
      if (ch === '*' && next === '/') {
        result += '  '
        i++
        state = 'code'
      } else result += ch === '\n' ? '\n' : ' '
      continue
    }
    if (state === 'string' || state === 'char') {
      result += ch
      if (ch === '\\' && next !== undefined) {
        result += next
        i++
      } else if (ch === (state === 'string' ? '"' : "'")) state = 'code'
      continue
    }
    if (ch === '/' && (next === '/' || next === '*')) {
      state = next === '/' ? 'line' : 'block'
      result += '  '
      i++
      continue
    }
    if (ch === '"') state = 'string'
    else if (ch === "'") state = 'char'
    result += ch
  }
  if (state === 'block') throw new Error('Unterminated header comment')
  return result
}

/** Small integer-expression reader, never eval/Function or a C preprocessor.
 * It intentionally leaves external/function/type-dependent macros unresolved. */
export function integerExpression(source: string, symbols: ReadonlyMap<string, bigint>): bigint {
  const tokens: string[] = []
  const scan = /\s*(0[xX][0-9a-fA-F]+[uUlL]*|\d+[uUlL]*|[A-Za-z_]\w*|<<|>>|[()+\-*/%~&^|])/y
  let at = 0
  while (at < source.length) {
    if (!source.slice(at).trim()) break
    scan.lastIndex = at
    const match = scan.exec(source)
    if (!match) throw new Error(`Unsupported integer expression: ${source}`)
    tokens.push(match[1])
    at = scan.lastIndex
  }
  let cursor = 0
  const precedence: Record<string, number> = {
    '|': 1,
    '^': 2,
    '&': 3,
    '<<': 4,
    '>>': 4,
    '+': 5,
    '-': 5,
    '*': 6,
    '/': 6,
    '%': 6,
  }
  const primary = (): bigint => {
    const token = tokens[cursor++]
    if (token === '+' || token === '-' || token === '~') {
      const value = primary()
      return token === '-' ? -value : token === '~' ? ~value : value
    }
    if (token === '(') {
      const value = expression(1)
      if (tokens[cursor++] !== ')') throw new Error('Missing closing parenthesis')
      return value
    }
    if (token && /^(?:0[xX][0-9a-fA-F]+|\d+)[uUlL]*$/.test(token)) {
      const digits = token.replace(/[uUlL]+$/, '')
      // C leading-zero literals are octal, not decimal.
      return /^0[0-7]+$/.test(digits)
        ? BigInt(`0o${digits.slice(1)}`)
        : /^0\d+/.test(digits)
          ? (() => {
              throw new Error('Invalid octal literal')
            })()
          : BigInt(digits)
    }
    if (token && /^[A-Za-z_]\w*$/.test(token)) {
      const value = symbols.get(token)
      if (value === undefined) throw new Error(`Unresolved symbol ${token}`)
      return value
    }
    throw new Error('Missing integer operand')
  }
  const expression = (minimum: number): bigint => {
    let left = primary()
    while ((precedence[tokens[cursor]] ?? 0) >= minimum) {
      const operator = tokens[cursor++],
        right = expression(precedence[operator] + 1)
      if ((operator === '<<' || operator === '>>') && (right < 0n || right > 63n))
        throw new Error('Unsupported shift width')
      switch (operator) {
        case '|':
          left |= right
          break
        case '^':
          left ^= right
          break
        case '&':
          left &= right
          break
        case '<<':
          left <<= right
          break
        case '>>':
          left >>= right
          break
        case '+':
          left += right
          break
        case '-':
          left -= right
          break
        case '*':
          left *= right
          break
        case '/':
          left /= right
          break
        case '%':
          left %= right
          break
      }
    }
    return left
  }
  const value = expression(1)
  if (cursor !== tokens.length) throw new Error(`Unconsumed integer expression: ${source}`)
  return value
}
const lineAt = (source: string, index: number) => source.slice(0, index).split('\n').length
function constant(name: string, expression: string, line: number): Constant {
  return { name, expression, line, value: null, unresolved: null }
}
export function parseHeader(filename: string, bytes: Buffer): Header {
  const source = stripComments(bytes.toString('utf8').replaceAll('\r\n', '\n'))
  const enums: HeaderEnum[] = [],
    constants: Constant[] = [],
    functionMacros: Header['functionMacros'] = []
  for (const match of source.matchAll(/typedef\s+enum(?:\s+\w+)?\s*\{([^}]+)\}\s*(\w+)\s*;/g)) {
    const body = match[1],
      entries: Constant[] = []
    let previous: string | null = null
    const start = match.index + match[0].indexOf('{') + 1
    for (const member of body.matchAll(/([^,]+)(?:,|$)/g)) {
      if (!member[1].trim()) continue
      const parsed = /^\s*([A-Za-z_]\w*)\s*(?:=\s*([\s\S]+))?$/.exec(member[1])
      if (!parsed) throw new Error(`Unsupported enumerator in ${filename}: ${member[1].trim()}`)
      const expression = parsed[2]?.trim() ?? (previous ? `${previous} + 1` : '0')
      const line = lineAt(source, start + member.index + member[1].indexOf(parsed[1]))
      entries.push(constant(parsed[1], expression, line))
      previous = parsed[1]
    }
    enums.push({ name: match[2], line: lineAt(source, match.index), entries })
  }
  // Continuations consume physical lines without losing a directive's origin.
  const lines = source.split('\n')
  for (let i = 0; i < lines.length; i++) {
    const line = i + 1
    let logical = lines[i]
    while (/\\\s*$/.test(logical) && i + 1 < lines.length) logical = logical.replace(/\\\s*$/, ' ') + lines[++i]
    const match = /^\s*#\s*define\s+([A-Za-z_]\w*)(.*)$/.exec(logical)
    if (!match || !match[2].trim()) continue // include guards have no value
    if (match[2].startsWith('(')) {
      functionMacros.push({ name: match[1], line })
      continue
    }
    constants.push(constant(match[1], match[2].trim().replace(/\s+/g, ' '), line))
  }
  return { filename, sha256: createHash('sha256').update(bytes).digest('hex'), enums, constants, functionMacros }
}

export function resolveCatalog(headers: Header[]): HeaderCatalog {
  const symbols = new Map<string, bigint>(),
    entries = headers.flatMap(header => [...header.constants, ...header.enums.flatMap(value => value.entries)])
  const seen = new Set<string>()
  for (const entry of entries) {
    if (seen.has(entry.name)) throw new Error(`Duplicate constant ${entry.name}`)
    seen.add(entry.name)
  }
  // Forward aliases may cross headers. A missing external value propagates
  // explicitly; it never renumbers subsequent implicit members from zero.
  for (let round = 0; round <= entries.length; round++) {
    let changed = false
    for (const entry of entries) {
      if (symbols.has(entry.name)) continue
      try {
        const value = integerExpression(entry.expression, symbols),
          number = Number(value)
        if (!Number.isSafeInteger(number)) throw new Error('Integer exceeds JSON safe range')
        entry.value = number
        entry.unresolved = null
        symbols.set(entry.name, value)
        changed = true
      } catch (error) {
        entry.unresolved = error instanceof Error ? error.message : String(error)
      }
    }
    if (!changed) break
  }
  return { format: 'openarcanum-original-header-catalog', version: 1, headers }
}
export async function readCatalog(directory: string): Promise<HeaderCatalog> {
  const headers: Header[] = []
  for (const name of HEADER_NAMES) headers.push(parseHeader(name, await fs.readFile(path.join(directory, name))))
  return resolveCatalog(headers)
}
const cell = (value: string) => value.replaceAll('|', '\\|').replaceAll('\n', ' ')
export function catalogMarkdown(catalog: HeaderCatalog): string {
  const lines = [
    '# Original header enumeration reference',
    '',
    'Generated by `scripts/verify/audit-original-headers.mts` from the five supplied headers.',
    'This is a factual numeric catalog, including aliases, gaps and sentinels.',
    'It does not define file packing or claim that the headers match every retail build.',
    'Header declarations and runtime/serialization coverage are discussed in [the audit](../ORIGINAL_FORMATS.md).',
    '',
    'C enum members start at zero unless explicitly assigned. Subsequent members',
    'increment the previous value, including aliases. Numeric comments are ignored.',
    'External symbols and noninteger macros stay unresolved. No source code is executed.',
    '',
  ]
  for (const header of catalog.headers) {
    lines.push(`## ${header.filename}`, '', `Source SHA-256: \`${header.sha256}\`.`, '')
    for (const enumeration of header.enums) {
      lines.push(
        `### ${enumeration.name}`,
        '',
        '| Symbol | Decimal | Hex | Header line |',
        '| --- | ---: | --- | ---: |',
      )
      for (const entry of enumeration.entries)
        lines.push(
          `| \`${entry.name}\` | ${entry.value ?? 'unresolved'} | ${entry.value === null ? '—' : `\`${entry.value < 0 ? '-' : ''}0x${Math.abs(entry.value).toString(16).toUpperCase()}\``} | ${entry.line} |`,
        )
      lines.push('')
    }
    if (header.constants.length) {
      lines.push(
        '### Object-like macros',
        '',
        '| Symbol | Value | Expression / limitation | Header line |',
        '| --- | ---: | --- | ---: |',
      )
      for (const entry of header.constants)
        lines.push(
          `| \`${entry.name}\` | ${entry.value ?? 'unresolved'} | \`${cell(entry.expression)}\`${entry.unresolved ? `; ${cell(entry.unresolved)}` : ''} | ${entry.line} |`,
        )
      lines.push('')
    }
    if (header.functionMacros.length) {
      lines.push('### Function-like macros', '', 'Not evaluated without arguments or absent included definitions.', '')
      for (const macro of header.functionMacros) lines.push(`- \`${macro.name}\` — line ${macro.line}.`)
      lines.push('')
    }
  }
  return lines.join('\n') + '\n'
}
async function main() {
  const options: Record<string, string> = {},
    args = process.argv.slice(2)
  for (let i = 0; i < args.length; i += 2) {
    const name = args[i]?.replace(/^--/, '')
    if (!name || !['source', 'json', 'markdown'].includes(name) || !args[i + 1])
      throw new Error(
        'Usage: node scripts/verify/audit-original-headers.mts [--source DIRECTORY] [--json FILE] [--markdown FILE]',
      )
    options[name] = args[i + 1]
  }
  const catalog = await readCatalog(path.resolve(options.source || '../original_source'))
  for (const [filename, content] of [
    [options.json, JSON.stringify(catalog, null, 2) + '\n'],
    [options.markdown, catalogMarkdown(catalog)],
  ]) {
    if (filename) {
      await fs.mkdir(path.dirname(filename), { recursive: true })
      await fs.writeFile(filename, content)
    }
  }
  const members = catalog.headers.flatMap(header => header.enums.flatMap(value => value.entries)),
    macros = catalog.headers.flatMap(header => header.constants)
  console.log(
    JSON.stringify(
      {
        headers: catalog.headers.length,
        enumerations: catalog.headers.reduce((count, header) => count + header.enums.length, 0),
        enumMembers: members.length,
        numericEnumMembers: members.filter(entry => entry.value !== null).length,
        objectMacros: macros.length,
        unresolvedMacros: macros
          .filter(entry => entry.value === null)
          .map(entry => ({ name: entry.name, reason: entry.unresolved })),
        json: options.json || null,
        markdown: options.markdown || null,
      },
      null,
      2,
    ),
  )
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main()
