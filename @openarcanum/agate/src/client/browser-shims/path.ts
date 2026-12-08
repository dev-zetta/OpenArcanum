// SPDX-License-Identifier: GPL-3.0-or-later
export const sep = '/'

export function isAbsolute(value: string): boolean {
  return value.startsWith('/')
}

export function normalize(value: string): string {
  if (!value) return '.'
  const absolute = value.startsWith('/')
  const trailing = value.endsWith('/')
  const parts = value.replaceAll('\\', '/').split('/')
  const stack: string[] = []
  for (const part of parts) {
    if (!part || part === '.') continue
    if (part === '..') {
      if (stack.length && stack[stack.length - 1] !== '..') stack.pop()
      else if (!absolute) stack.push('..')
    } else {
      stack.push(part)
    }
  }
  const joined = stack.join('/')
  if (absolute) return `/${joined}${trailing && joined ? '/' : ''}`
  if (!joined) return trailing ? './' : '.'
  return `${joined}${trailing ? '/' : ''}`
}

export function join(...parts: string[]): string {
  const filtered = parts.filter(Boolean)
  if (!filtered.length) return '.'
  return normalize(filtered.join('/'))
}

export function resolve(...parts: string[]): string {
  let resolved = ''
  for (let i = parts.length - 1; i >= 0; i--) {
    const segment = parts[i]
    if (!segment) continue
    resolved = resolved ? `${segment}/${resolved}` : segment
    if (segment.startsWith('/')) break
  }
  const normalized = normalize(resolved || '/')
  return normalized.startsWith('/') ? normalized : `/${normalized}`
}

export function relative(from: string, to: string): string {
  const a = resolve(from).replace(/\/+$/, '').split('/').filter(Boolean)
  const b = resolve(to).replace(/\/+$/, '').split('/').filter(Boolean)
  let shared = 0
  while (shared < a.length && shared < b.length && a[shared] === b[shared]) shared++
  const up = new Array<string>(a.length - shared).fill('..')
  return [...up, ...b.slice(shared)].join('/')
}

export function dirname(value: string): string {
  const normalized = value.replaceAll('\\', '/').replace(/\/+$/, '')
  const index = normalized.lastIndexOf('/')
  if (index < 0) return '.'
  return index === 0 ? '/' : normalized.slice(0, index)
}

export function basename(value: string, ext?: string): string {
  const normalized = value.replaceAll('\\', '/').replace(/\/+$/, '')
  const base = normalized.slice(normalized.lastIndexOf('/') + 1)
  return ext && base.endsWith(ext) ? base.slice(0, base.length - ext.length) : base
}

export function extname(value: string): string {
  const base = basename(value)
  const dot = base.lastIndexOf('.')
  return dot <= 0 ? '' : base.slice(dot)
}

export default { sep, isAbsolute, normalize, join, resolve, relative, dirname, basename, extname }
