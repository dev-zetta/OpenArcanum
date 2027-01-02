// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Idempotent, CoW-reflink compiler & importer for the restored 2000–2002
 * `arcanum.sierra.com` website archive (`../arcanum1/sierra.com`) into
 * `data/arcanum1/`.
 *
 * Eliminates all PHP runtime dependencies and jQuery scripts by precompiling
 * all 125 content routes and 6 sub-navigation menus into `site-bundle.json`,
 * reflinking static images/media with `COPYFILE_FICLONE`, repairing missing
 * 1x1 spacer / 10x10 brass bullet GIFs, stripping dead external tracking
 * pixels, and transcoding `arcanum-trailer.wmv` to `arcanum-trailer.webm` once.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const projectRoot = path.resolve(import.meta.dirname, '../..')
const defaultSourceRoot = path.resolve(projectRoot, '..', 'arcanum1')
const outRoot = path.join(projectRoot, 'data', 'arcanum1')

export interface CompiledArchiveMenu {
  readonly width: number
  readonly html: string
}

export interface CompiledArchivePage {
  readonly route: string
  readonly title: string
  readonly category: string
  readonly subcat: string
  readonly lastEdited: string
  readonly html: string
}

export interface CompiledArchiveBundle {
  readonly format: 'openarcanum-arcanum1-web-archive'
  readonly version: 1
  readonly defaultRoute: string
  readonly originalDomain: string
  readonly menus: Record<string, CompiledArchiveMenu>
  readonly pages: Record<string, CompiledArchivePage>
}

// Minimal valid 10x10 transparent GIF with a 4x4 antique-brass diamond bullet in center.
const BRASS_BULLET_GIF_BASE64 = 'R0lGODlhCgAKAIABAJmZMP///yH5BAEAAAEALAAAAAAKAAoAAAISjI+py+0Bopy02ouz3rz7DxYFADs='

// Minimal valid 1x1 transparent spacer GIF fallback if #original is absent.
const SPACER_GIF_BASE64 = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

const SOW_ARCHIVE_IMAGES: readonly string[] = [
  'sow-april16.gif',
  'sow-april2.gif',
  'sow-april23.gif',
  'sow-april30.gif',
  'sow-april9.gif',
  'sow-aug13-2001.gif',
  'sow-aug20-2001.gif',
  'sow-aug6-2001.gif',
  'sow-dec11.gif',
  'sow-dec18.gif',
  'sow-dec25.gif',
  'sow-dec4.gif',
  'sow-feb12.gif',
  'sow-feb19.gif',
  'sow-feb26.gif',
  'sow-feb5.gif',
  'sow-jan1.gif',
  'sow-jan15.gif',
  'sow-jan22.gif',
  'sow-jan29.gif',
  'sow-jan8.gif',
  'sow-july16-2001.gif',
  'sow-july2-2001.gif',
  'sow-july23-2001.gif',
  'sow-july30-2001.gif',
  'sow-july9-2001.gif',
  'sow-jun11-2001.gif',
  'sow-jun18-2001.gif',
  'sow-jun25-2001.gif',
  'sow-jun4-2001.gif',
  'sow-march12.gif',
  'sow-march19.gif',
  'sow-march26.gif',
  'sow-march5.gif',
  'sow-may14-2001.gif',
  'sow-may21-2001.gif',
  'sow-may28-2001.gif',
  'sow-may7.gif',
  'sow-nov13.gif',
  'sow-nov20.gif',
  'sow-nov27.gif',
  'sow-nov6.gif',
  'sow-oct16.gif',
  'sow-oct2.gif',
  'sow-oct23.gif',
  'sow-oct30.gif',
  'sow-oct9.gif',
  'sow-sept11.gif',
  'sow-sept18.gif',
  'sow-sept25.gif',
  'sow-sept4.gif',
]

function writeIfChanged(filePath: string, nextBytes: Buffer): boolean {
  if (fs.existsSync(filePath)) {
    const prev = fs.readFileSync(filePath)
    if (Buffer.compare(prev, nextBytes) === 0) return false
  }
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  const tmpPath = `${filePath}.tmp-${process.pid}`
  fs.writeFileSync(tmpPath, nextBytes)
  fs.renameSync(tmpPath, filePath)
  return true
}

function reflinkOrCopyIfChanged(srcPath: string, dstPath: string): boolean {
  const srcStat = fs.statSync(srcPath)
  if (fs.existsSync(dstPath)) {
    const dstStat = fs.statSync(dstPath)
    if (dstStat.size === srcStat.size) {
      if ((dstStat.mode & 0o777) !== 0o644) fs.chmodSync(dstPath, 0o644)
      return false
    }
  }
  fs.mkdirSync(path.dirname(dstPath), { recursive: true })
  try {
    fs.copyFileSync(srcPath, dstPath, fs.constants.COPYFILE_FICLONE)
  } catch {
    fs.copyFileSync(srcPath, dstPath)
  }
  fs.chmodSync(dstPath, 0o644)
  return true
}

function copyTreeReflink(
  srcDir: string,
  dstDir: string,
  filter?: (relPath: string) => boolean,
): {
  copied: number
  skipped: number
} {
  let copied = 0
  let skipped = 0
  const walk = (currentSrc: string) => {
    for (const entry of fs.readdirSync(currentSrc, { withFileTypes: true })) {
      const fullSrc = path.join(currentSrc, entry.name)
      const rel = path.relative(srcDir, fullSrc).split(path.sep).join('/')
      if (filter && !filter(rel)) continue
      if (entry.isDirectory()) {
        walk(fullSrc)
      } else if (entry.isFile()) {
        const fullDst = path.join(dstDir, ...rel.split('/'))
        if (reflinkOrCopyIfChanged(fullSrc, fullDst)) copied++
        else skipped++
      }
    }
  }
  walk(srcDir)
  return { copied, skipped }
}

function formatTitle(route: string): string {
  const words = route
    .replace(/\//g, ' | ')
    .replace(/-/g, ' - ')
    .replace(/\b([a-z]+)\b/gi, w => w.charAt(0).toUpperCase() + w.slice(1))
  return words
    .replace(/\b([a-z]*?)([0-9]+[a-z]?)\b/gi, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
}

function formatArchiveDate(mtimeMs: number): string {
  const d = new Date(mtimeMs)
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function normalizeArchiveHtml(rawHtml: string, route: string): string {
  let html = rawHtml.replace(/\r\n/g, '\n')

  // Strip HTML comments (removes commented-out broken forms, Amazon buy button, etc.)
  html = html.replace(/<!--[\s\S]*?-->/g, '')

  // Expand {del old|new} restoration annotations from Crypton's purifier
  html = html.replace(/\{del\s+([^|}]*?)\|([^}]*?)\}/gi, '<span class="edit"><del>$1</del> <b>$2</b></span>')

  // Remove dead external tracking counter pixel from news/overview
  html = html.replace(
    /<a[^>]*href=["']http:\/\/www\.tinycounter\.com["'][^>]*>\s*<img[^>]*tinycounter\.com[^>]*>\s*<\/a>/gi,
    '',
  )

  // Fix legacy relative / mistyped links in news/archive and media/movies
  if (route === 'news/archive') {
    html = html
      .replace(
        /href=(["'])world\/the-honorable-franklin-payne\.mp-3\/?\1/gi,
        'href=$1%domain-url%files/the-honorable-franklin-payne.mp3$1',
      )
      .replace(/href=(["'])world\/index\/?\1/gi, 'href=$1%domain-url%world/tarantian/$1')
      .replace(/href=(["'])contest\/index\/?\1/gi, 'href=$1%domain-url%contest/main/$1')
      .replace(/href=(["'])contest\/key\/?\1/gi, 'href=$1%domain-url%contest/key/$1')
      .replace(/href=(["'])news\/submissions\/?\1/gi, 'href=$1%domain-url%news/submissions/$1')
      .replace(/href=(["'])rpgvault\.ign\.com\/([^"']+?)\/?\1/gi, 'href=$1http://rpgvault.ign.com/$2$1')
  } else if (route === 'media/movies') {
    html = html
      .replace(
        /<a\s+href=["']#["']>\s*(<img[^>]*movie2-thumb\.jpg[^>]*>)\s*<\/a>/gi,
        '<a class="video-thumb" href="%domain-url%files/arcanum-trailer.webm">$1</a>',
      )
      .replace(
        /href=(["'])%domain-url%files\/arcanum-trailer\.wmv\1/gi,
        'class="video-thumb" href=$1%domain-url%files/arcanum-trailer.webm$1',
      )
  }

  // Replace %domain-url% token with portable %base% token (resolved at runtime to `arcanum1/`)
  html = html.replace(/%domain-url%/g, '%base%')
  return html.trim()
}

function compileSowArchivePage(): string {
  const cards = SOW_ARCHIVE_IMAGES.map(
    image =>
      `\t<div style="float: left;">\n\t\t<a class="image-thumb" href="%domain-url%images/screenshot/of-the-week/${image}"><img class="sow" src="%domain-url%images/screenshot/of-the-week/thumb/${image}" alt="Click to Enlarge" style="width: 220px; height: 204px;" /></a>\n\t</div>`,
  ).join('\n')
  return [
    '<img class="header" src="%domain-url%images/header/header_sow-archive.gif" alt="Archived Screens of the Week" style="width: 260px; height: 30px;" /><br />',
    '<div style="margin-left: auto; margin-right: auto; padding: 5px; margin: 5px;">',
    cards,
    '\t<br style="clear: left;" />',
    '</div>',
    '<br />',
    '<div style="text-align: center;">',
    '\t<a style="font-weight: bold;" href="%domain-url%news/overview/">Return to Top News</a>',
    '</div>',
  ].join('\n')
}

function compileMenus(sierraRoot: string): Record<string, CompiledArchiveMenu> {
  const menuDir = path.join(sierraRoot, 'menu')
  const menus: Record<string, CompiledArchiveMenu> = {}
  for (const file of fs.readdirSync(menuDir).sort()) {
    if (!file.endsWith('.menu')) continue
    const rawKey = file.slice(0, -'.menu'.length)
    const key = rawKey.startsWith('_') ? rawKey.slice(1) : rawKey
    let html = fs.readFileSync(path.join(menuDir, file), 'utf8').replace(/\r\n/g, '\n')
    if (key === 'support') {
      // Repair `_support.menu` route targets and subnav element IDs
      html = html
        .replace('%domain-url%support/menu/', '%domain-url%support/main/')
        .replace('id="subnav-support"', 'id="subnav-main"')
        .replace('id="subnav-supportfaq"', 'id="subnav-faq"')
    }
    html = html.replace(/%domain-url%/g, '%base%').trim()
    const subnavCount = (html.match(/id="subnav-/g) ?? []).length
    const width = subnavCount > 4 ? 380 : 185
    menus[key] = { width, html }
  }
  return menus
}

function compilePages(sierraRoot: string): Record<string, CompiledArchivePage> {
  const contentDir = path.join(sierraRoot, 'content')
  const pages: Record<string, CompiledArchivePage> = {}

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(full)
        continue
      }
      if (!entry.isFile() || !entry.name.endsWith('.php')) continue
      if (entry.name === 'nav_menu.php' || entry.name === 'header.inc.php') continue

      const rel = path.relative(contentDir, full).split(path.sep).join('/')
      const route = rel.slice(0, -'.php'.length)
      const stat = fs.statSync(full)

      let raw = route === 'news/sow-archive' ? compileSowArchivePage() : fs.readFileSync(full, 'utf8')

      // Expand local PHP includes (`nav_menu.php`, `header.inc.php`)
      raw = raw.replace(/<\?php\s+include\(\s*["']([^"']+)["']\s*\);\s*\?>/gi, (_match, incFile: string) => {
        const incPath = path.join(path.dirname(full), incFile)
        return fs.existsSync(incPath) ? fs.readFileSync(incPath, 'utf8') : ''
      })

      if (/<\?(?:php|=)?/i.test(raw)) {
        throw new Error(`Unexpanded PHP tag remained in ${rel}`)
      }

      const segments = route.split('/')
      pages[route] = {
        route,
        title: formatTitle(route),
        category: segments[0] ?? 'news',
        subcat: segments[1] ?? '',
        lastEdited: formatArchiveDate(stat.mtimeMs),
        html: normalizeArchiveHtml(raw, route),
      }
    }
  }

  walk(contentDir)
  return pages
}

function transcodeTrailerIfNeeded(wmvSrc: string, webmDst: string): boolean {
  if (fs.existsSync(webmDst) && fs.statSync(webmDst).size > 10_000) return false
  fs.mkdirSync(path.dirname(webmDst), { recursive: true })
  const tmpWebm = `${webmDst}.tmp-${process.pid}.webm`
  try {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        wmvSrc,
        '-c:v',
        'libvpx-vp9',
        '-crf',
        '33',
        '-b:v',
        '0',
        '-c:a',
        'libopus',
        '-b:a',
        '64k',
        tmpWebm,
      ],
      { stdio: 'inherit' },
    )
    fs.renameSync(tmpWebm, webmDst)
    return true
  } finally {
    if (fs.existsSync(tmpWebm)) fs.rmSync(tmpWebm, { force: true })
  }
}

function main() {
  const sourceRoot = process.argv[2] ? path.resolve(process.argv[2]) : defaultSourceRoot
  const sierraRoot = path.join(sourceRoot, 'sierra.com')
  if (!fs.existsSync(sierraRoot)) {
    throw new Error(`arcanum1 archive not found at ${sierraRoot}`)
  }

  const menus = compileMenus(sierraRoot)
  const pages = compilePages(sierraRoot)

  const bundle: CompiledArchiveBundle = {
    format: 'openarcanum-arcanum1-web-archive',
    version: 1,
    defaultRoute: 'news/overview',
    originalDomain: 'http://arcanum.sierra.com/us',
    menus,
    pages,
  }

  const bundleUpdated = writeIfChanged(
    path.join(outRoot, 'site-bundle.json'),
    Buffer.from(`${JSON.stringify(bundle, null, 2)}\n`, 'utf8'),
  )

  // Copy images (excluding raw 12 KB scratch .bmp unused by the site)
  const imgStats = copyTreeReflink(
    path.join(sierraRoot, 'images'),
    path.join(outRoot, 'images'),
    rel => !rel.toLowerCase().endsWith('.bmp'),
  )

  // Supply spacer.gif from #original (or 1x1 fallback) and 10x10 antique brass bullet.gif
  const originalSpacer = path.join(sourceRoot, '#original', 'sierra.com', 'images', 'spacer.gif')
  if (fs.existsSync(originalSpacer)) {
    reflinkOrCopyIfChanged(originalSpacer, path.join(outRoot, 'images', 'spacer.gif'))
  } else {
    writeIfChanged(path.join(outRoot, 'images', 'spacer.gif'), Buffer.from(SPACER_GIF_BASE64, 'base64'))
  }
  writeIfChanged(path.join(outRoot, 'images', 'bullet.gif'), Buffer.from(BRASS_BULLET_GIF_BASE64, 'base64'))

  // Copy all static downloadable & playable files (wallpapers, Franklin Payne MP3, theme pack, Finale sheet music scores) excluding raw .wmv (transcoded to .webm below)
  const fileStats = copyTreeReflink(
    path.join(sierraRoot, 'files'),
    path.join(outRoot, 'files'),
    rel => !rel.toLowerCase().endsWith('.wmv'),
  )

  // Transcode 2001 WMV gameplay trailer to WebM for native Chromium playback
  const trailerWmv = path.join(sierraRoot, 'files', 'arcanum-trailer.wmv')
  const trailerTranscoded = fs.existsSync(trailerWmv)
    ? transcodeTrailerIfNeeded(trailerWmv, path.join(outRoot, 'files', 'arcanum-trailer.webm'))
    : false

  console.info(
    JSON.stringify(
      {
        outRoot,
        pageCount: Object.keys(pages).length,
        menuCount: Object.keys(menus).length,
        bundleUpdated,
        imagesCopied: imgStats.copied,
        imagesUnchanged: imgStats.skipped,
        mediaFilesCopied: fileStats.copied,
        mediaFilesUnchanged: fileStats.skipped,
        trailerTranscoded,
      },
      null,
      2,
    ),
  )
}

main()
