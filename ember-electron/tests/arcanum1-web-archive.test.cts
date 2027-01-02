// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')

const root = path.resolve(__dirname, '../..')
const archiveDir = path.join(root, 'data', 'arcanum1')
const bundlePath = path.join(archiveDir, 'site-bundle.json')
const { resolveProtocolFile, protocolMimeType } = require(path.join(root, 'dist-electron/protocol-files.cjs'))

interface CompiledBundle {
  format: string
  version: number
  defaultRoute: string
  originalDomain: string
  menus: Record<string, { width: number; html: string }>
  pages: Record<
    string,
    {
      route: string
      title: string
      category: string
      subcat: string
      lastEdited: string
      html: string
    }
  >
}

test('arcanum1 site-bundle contains all 125 pages and 6 category menus with zero PHP, jQuery, script tags, or external trackers', () => {
  assert.equal(fs.existsSync(bundlePath), true, 'data/arcanum1/site-bundle.json must exist')
  const bundle = JSON.parse(fs.readFileSync(bundlePath, 'utf8')) as CompiledBundle
  assert.equal(bundle.format, 'openarcanum-arcanum1-web-archive')
  assert.equal(bundle.version, 1)
  assert.equal(bundle.defaultRoute, 'news/overview')

  const menuKeys = Object.keys(bundle.menus).sort()
  assert.deepEqual(menuKeys, ['community', 'developers', 'game', 'media', 'support', 'world'])

  const pageKeys = Object.keys(bundle.pages)
  assert.equal(pageKeys.length, 125)
  assert.ok(bundle.pages['news/overview'])
  assert.ok(bundle.pages['news/sow-archive'])
  assert.ok(bundle.pages['world/tarantian'])
  assert.ok(bundle.pages['media/screenshots'])
  assert.ok(bundle.pages['media/movies'])
  assert.ok(bundle.pages['support/patches'])

  const fragments: Array<[string, string]> = [
    ...Object.entries(bundle.menus).map(([k, m]): [string, string] => [`menu:${k}`, m.html]),
    ...Object.entries(bundle.pages).map(([k, p]): [string, string] => [`page:${k}`, p.html]),
  ]

  for (const [label, html] of fragments) {
    assert.equal(/<\?(?:php|=)?/i.test(html), false, `${label} must not contain PHP tags`)
    assert.equal(/<(?:script|iframe|object|embed)\b/i.test(html), false, `${label} must not contain active tags`)
    assert.equal(/\bon[a-z]+\s*=/i.test(html), false, `${label} must not contain inline event handlers`)
    assert.equal(
      /jquery|fancybox|slickwrap|tinycounter/i.test(html),
      false,
      `${label} must not reference jQuery or trackers`,
    )
    assert.equal(/\{del\s+[^}]+\}/i.test(html), false, `${label} must expand all {del old|new} markers`)
  }
})

test('every image, rollover sprite, internal route, and transcoded media asset in arcanum1 resolves locally', () => {
  const bundle = JSON.parse(fs.readFileSync(bundlePath, 'utf8')) as CompiledBundle

  // Core chrome and sidebar rollover pairs
  const coreImages = [
    'images/background.gif',
    'images/left-repeating.gif',
    'images/logo-left-ani.gif',
    'images/purplevial-ani.gif',
    'images/valvewheel-ani.gif',
    'images/mechanism2b.gif',
    'images/nav/nav-bottom.gif',
    'images/redvial-ani.gif',
    'images/valvewheel2-ani.gif',
    'images/top-repeater.jpg',
    'images/topbar-timestrip3.jpg',
    'images/logo-right.gif',
    'images/topbar-layer.png',
    'images/topbar-right.gif',
    'images/middle-repeater.gif',
    'images/middle-left.gif',
    'images/chains.gif',
    'files/arcanum-trailer.webm',
    'files/the-honorable-franklin-payne.mp3',
  ]
  for (const nav of ['news', 'world', 'game', 'media', 'community', 'developers', 'support', 'forums']) {
    coreImages.push(`images/nav/nav-${nav}-off.gif`, `images/nav/nav-${nav}-on.gif`)
  }
  for (const rel of coreImages) {
    const full = path.join(archiveDir, ...rel.split('/'))
    assert.equal(fs.existsSync(full) && fs.statSync(full).size > 0, true, `missing core archive asset ${rel}`)
  }

  const missingImages: string[] = []
  const brokenRoutes: string[] = []

  const checkHtml = (label: string, html: string) => {
    for (const match of html.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)) {
      const src = match[1] ?? ''
      assert.equal(/^https?:|^\/\//i.test(src), false, `${label} must not load external src ${src}`)
      assert.equal(src.startsWith('%base%'), true, `${label} src must use %base%: ${src}`)
      const rel = src.slice('%base%'.length)
      const full = path.join(archiveDir, ...rel.split('/'))
      if (!fs.existsSync(full)) missingImages.push(`${label} -> ${rel}`)
      if (rel.endsWith('-off.gif')) {
        const onRel = rel.replace(/-off\.gif$/, '-on.gif')
        const onFull = path.join(archiveDir, ...onRel.split('/'))
        if (!fs.existsSync(onFull)) missingImages.push(`${label} -> ${onRel}`)
      }
    }

    for (const match of html.matchAll(/url\(["']?([^"')]+)["']?\)/gi)) {
      const u = match[1] ?? ''
      if (!u.startsWith('%base%')) continue
      const rel = u.slice('%base%'.length)
      const full = path.join(archiveDir, ...rel.split('/'))
      if (!fs.existsSync(full)) missingImages.push(`${label} -> ${rel}`)
    }

    for (const match of html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["']/gi)) {
      const href = match[1] ?? ''
      if (!href.startsWith('%base%')) continue
      const withoutBase = (href.slice('%base%'.length).split('#')[0] ?? '').replace(/^\/+|\/+$/g, '')
      if (!withoutBase) continue
      const lastSeg = withoutBase.split('/').pop() ?? ''
      if (lastSeg.includes('.')) {
        // Legacy archived Windows patches / screensaver notices stay offline; media images/webm/mp3 must exist
        if (/\.(?:gif|jpe?g|png|webm|mp3)$/i.test(lastSeg)) {
          const full = path.join(archiveDir, ...withoutBase.split('/'))
          if (!fs.existsSync(full)) missingImages.push(`${label} -> ${withoutBase}`)
        }
      } else if (!bundle.pages[withoutBase]) {
        brokenRoutes.push(`${label} -> ${withoutBase}`)
      }
    }
  }

  for (const [k, menu] of Object.entries(bundle.menus)) checkHtml(`menu:${k}`, menu.html)
  for (const [k, page] of Object.entries(bundle.pages)) checkHtml(`page:${k}`, page.html)

  assert.deepEqual(missingImages, [], `missing local images/media: ${missingImages.join(', ')}`)
  assert.deepEqual(brokenRoutes, [], `broken internal archive routes: ${brokenRoutes.join(', ')}`)
})

test('Electron protocol resolver serves /arcanum1/ assets from data/ and rejects path traversal', () => {
  const dataRoot = path.join(root, 'data')
  const opts = { scheme: 'serve', host: 'app', index: false, caseInsensitive: true }

  assert.equal(
    resolveProtocolFile(dataRoot, 'serve://app/arcanum1/site-bundle.json', opts),
    path.join(archiveDir, 'site-bundle.json'),
  )
  assert.equal(
    resolveProtocolFile(dataRoot, 'serve://app/arcanum1/images/logo-left-ani.gif', opts),
    path.join(archiveDir, 'images', 'logo-left-ani.gif'),
  )
  assert.equal(resolveProtocolFile(dataRoot, 'serve://app/arcanum1/images/nonexistent.gif', opts), null)
  assert.throws(() => resolveProtocolFile(dataRoot, 'serve://app/arcanum1/%2f..%2f%2f..%2foutside.txt', opts))
  assert.equal(protocolMimeType('arcanum1/files/arcanum-trailer.webm'), 'video/webm')
  assert.equal(protocolMimeType('arcanum1/files/arcanum-themepack.zip'), 'application/zip')
})
