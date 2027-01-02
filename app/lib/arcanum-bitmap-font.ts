// SPDX-License-Identifier: GPL-3.0-or-later
import { htmlSafe, type SafeString } from '@ember/template'
import type { GuiManager } from '../types/widgets'

export interface BitmapTextOptions {
  readonly color?: string
  readonly hoverColor?: string
  readonly align?: 'left' | 'center' | 'right'
  readonly letterSpacing?: number
  readonly className?: string
  readonly shadow?: boolean
}

export interface Utf8FontProfile {
  readonly role: 'display' | 'serif' | 'condensed' | 'sans'
  readonly fontFamily: string
  readonly fontSizePx: number
  readonly fontWeight: number
  readonly lineHeight: number
  readonly letterSpacingPx: number
  readonly smallCaps?: boolean
}

const UTF8_FONT_PROFILES: Readonly<Record<string, Utf8FontProfile>> = {
  casablancaantique30font: {
    role: 'display',
    fontFamily: "'OA Display', 'OA Serif', Georgia, 'Times New Roman', serif",
    fontSizePx: 25,
    fontWeight: 700,
    lineHeight: 1.05,
    letterSpacingPx: 0.6,
    smallCaps: true,
  },
  latinxcn30font: {
    role: 'condensed',
    fontFamily: "'OA Display', 'OA Serif', Georgia, serif",
    fontSizePx: 22,
    fontWeight: 700,
    lineHeight: 1.0,
    letterSpacingPx: 0.2,
  },
  cloister18font: {
    role: 'serif',
    fontFamily: "'OA Serif', Georgia, 'Times New Roman', serif",
    fontSizePx: 16,
    fontWeight: 700,
    lineHeight: 1.15,
    letterSpacingPx: 0.2,
  },
  morph15font: {
    role: 'serif',
    fontFamily: "'OA Serif', Georgia, 'Times New Roman', serif",
    fontSizePx: 14,
    fontWeight: 600,
    lineHeight: 1.15,
    letterSpacingPx: 0.1,
  },
  rollerfont: {
    role: 'condensed',
    fontFamily: "'OA Display', 'OA Serif', Georgia, serif",
    fontSizePx: 13,
    fontWeight: 700,
    lineHeight: 1.0,
    letterSpacingPx: 0.5,
  },
  arialb12font: {
    role: 'sans',
    fontFamily: "'OA Sans', 'Noto Sans', system-ui, sans-serif",
    fontSizePx: 12,
    fontWeight: 700,
    lineHeight: 1.2,
    letterSpacingPx: 0,
  },
  arial10font: {
    role: 'sans',
    fontFamily: "'OA Sans', 'Noto Sans', system-ui, sans-serif",
    fontSizePx: 11,
    fontWeight: 500,
    lineHeight: 1.2,
    letterSpacingPx: 0,
  },
  flare12font: {
    role: 'sans',
    fontFamily: "'OA Sans', 'Noto Sans', system-ui, sans-serif",
    fontSizePx: 12,
    fontWeight: 600,
    lineHeight: 1.2,
    letterSpacingPx: 0,
  },
}

const DEFAULT_UTF8_PROFILE: Utf8FontProfile = UTF8_FONT_PROFILES.morph15font!

export function resolveUtf8FontProfile(fontKey: string): Utf8FontProfile {
  return UTF8_FONT_PROFILES[fontKey.trim().toLowerCase()] ?? DEFAULT_UTF8_PROFILE
}

export function escapeBitmapHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

/**
 * Legacy sprite-font strip preloader retained as a zero-overhead no-op after
 * migrating UI typography to bundled pan-European UTF-8 webfonts.
 */
export function ensureBitmapFontStrip(
  _mgr: GuiManager | null | undefined,
  _fontKey: string,
  _color = '#ffffff',
): string | null {
  return null
}

/**
 * Legacy sprite-font batch preloader retained as a zero-overhead no-op.
 */
export function preloadStandardBitmapFonts(_mgr: GuiManager | null | undefined): void {
  // UTF-8 webfonts are loaded via CSS @font-face (app/styles/fonts.scss).
}

export function renderBitmapTextHtml(
  _mgr: GuiManager | null | undefined,
  fontKey: string,
  text: string,
  opts: BitmapTextOptions = {},
): string {
  const extraClass = opts.className ? ` ${escapeBitmapHtml(opts.className)}` : ''
  if (!text) {
    return `<span class="oa-bmp-fallback${extraClass}"></span>`
  }

  const profile = resolveUtf8FontProfile(fontKey)
  const normalizedFont = fontKey.trim().toLowerCase() || 'morph15font'
  const color = (opts.color ?? '#ffffff').trim() || '#ffffff'
  const hoverColor = opts.hoverColor?.trim()
  const alignClass = opts.align ? ` is-${opts.align}` : ''
  const shadowClass = opts.shadow !== false ? ' has-shadow' : ''
  const spacingPx = profile.letterSpacingPx + (opts.letterSpacing ?? 0)

  const styleParts: string[] = [
    `font-family:${profile.fontFamily}`,
    `font-size:${profile.fontSizePx}px`,
    `font-weight:${profile.fontWeight}`,
    `line-height:${profile.lineHeight}`,
    `--oa-bmp-color:${color}`,
  ]
  if (hoverColor) {
    styleParts.push(`--oa-bmp-hover-color:${hoverColor}`)
  }
  if (spacingPx !== 0) {
    styleParts.push(`letter-spacing:${spacingPx}px`)
  }
  if (profile.smallCaps) {
    styleParts.push('font-variant:small-caps')
  }

  const safeBody = escapeBitmapHtml(text).replaceAll('\n', '<br>')
  const hoverAttr = hoverColor ? ` data-bmp-hover-key="${escapeBitmapHtml(normalizedFont)}"` : ''

  return `<span class="oa-bmp-text is-utf8 is-ready${alignClass}${shadowClass}${extraClass}" data-bmp-font="${escapeBitmapHtml(normalizedFont)}"${hoverAttr} style="${styleParts.join(';')}">${safeBody}</span>`
}

export function renderBitmapTextSafe(
  mgr: GuiManager | null | undefined,
  fontKey: string,
  text: string,
  opts: BitmapTextOptions = {},
): SafeString {
  return htmlSafe(renderBitmapTextHtml(mgr, fontKey, text, opts))
}
