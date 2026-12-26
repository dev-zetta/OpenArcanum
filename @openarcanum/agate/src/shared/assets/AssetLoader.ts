/* global createImageBitmap */
//var liquidfun = requireNode('liquidfun')

import fs from 'node:fs'
import path from 'node:path'
import mime from 'mime-types'
import StreamZip from 'node-stream-zip'
import { OamodArchiveReader } from '../modules/OamodArchive'
import {
  RuntimeFlatBufferCache,
  SectorFlatBufferView,
  type AtlasStageFlatBufferView,
  type KeyValueBankFlatBufferView,
} from '../cache/RuntimeFlatBufferCache'
import { authorityProfile, rendererProfile } from '../profiler/runtime'
export interface AssetDescriptor {
  key: string
  type: string
  output?: string
  texture?: string
  data?: string
  image?: string | HTMLImageElement | ImageBitmap
  meta?: unknown
  fragment?: string
  vertex?: string
}
export interface AssetTarget {
  onResourceLoaded(descriptor: AssetDescriptor, firstTime?: boolean): unknown
}
interface QueueItem {
  descriptor: AssetDescriptor
  target?: AssetTarget | null
}
export type ArchiveEntry = StreamZip.ZipEntry & { zipId: number }
export interface ArchiveDirectory extends Map<string, ArchiveEntry | ArchiveDirectory> {}

import Utils from '../misc/Utils'

interface DesktopAssetBridge {
  readonly direct?: boolean
  initialize(): Promise<void>
  readFile(paths: string | readonly string[]): Promise<Uint8Array | null>
  readFiles?(paths: readonly string[]): Promise<readonly (Uint8Array | null)[]>
  loadSectorFlatBufferBytes?(sectorPath: string): Promise<Uint8Array | null>
  exists(path: string): Promise<boolean>
  listEntries(dir: string): Promise<{ readonly files: readonly string[]; readonly dirs: readonly string[] }>
}

const utf8JsonDecoder = new TextDecoder('utf-8', { ignoreBOM: true })

function getDesktopAssetBridge(): DesktopAssetBridge | null {
  const desktop = (globalThis as { openArcanumDesktop?: { assets?: DesktopAssetBridge } }).openArcanumDesktop
  return desktop?.assets && typeof desktop.assets.readFile === 'function' ? desktop.assets : null
}

const constructedAssetLoaders = new WeakSet<object>()
/** Constructor identity only; this grants no file/content permission. */
export function assertConstructedAssetLoader(value: unknown): asserts value is AssetLoader {
  if (!value || typeof value !== 'object' || !constructedAssetLoaders.has(value))
    throw new Error('Genuine constructed AssetLoader required')
}

export default class AssetLoader {
  declare pendingAssets: Map<string, Promise<AssetDescriptor>>

  declare loadedAssets: Map<string, AssetDescriptor>
  declare preloadAssets: QueueItem[]
  declare useBlobs: boolean
  declare archives: StreamZip[]
  declare oamodArchives: OamodArchiveReader[]
  declare archiveEntries: ArchiveDirectory
  declare fbCache: RuntimeFlatBufferCache | null
  declare queueRunning: boolean

  constructor() {
    //this.engine = engine
    this.loadedAssets = new Map()
    this.pendingAssets = new Map()
    this.preloadAssets = []

    this.useBlobs = false
    this.archives = []
    this.oamodArchives = []
    this.fbCache = null
    this.queueRunning = false
    constructedAssetLoaders.add(this)
  }

  /**
   *
   * @param key
   * @returns {boolean}
   */
  hasAsset(key: string): boolean {
    return this.loadedAssets.has(key)
  }

  /**
   *
   * @param key
   * @returns {boolean}
   */
  getCachedAsset(key: string): AssetDescriptor | undefined {
    return this.loadedAssets.get(key)
  }

  /**
   *
   * @param descriptor
   */
  addToQueue(descriptor: AssetDescriptor, target?: AssetTarget | null) {
    //if (this.loadedAssets.has(descriptor.key)) {
    //  this.notityTarget(descriptor, target)
    //  return
    //}

    /*(let entries = this.preloadAssets.get(descriptor.key)
    if (!entries) {
      entries = []
      this.preloadAssets.set(descriptor.key, entries)
    }*/

    this.preloadAssets.push({ descriptor, target })
    //this.loadedAssets.set(descriptor.key, null)
    this.startQueue()
  }

  /**
   *
   */
  startQueue() {
    if (this.queueRunning || this.preloadAssets.length === 0) {
      return
    }

    this.queueRunning = true

    const length = this.preloadAssets.length
    //if (length > 1000) {
    //  length = 1000
    //}

    const queue = this.preloadAssets.splice(0, length)

    lll(`Starting queue`, length)

    const loadedAssets: Record<string, QueueItem[]> = {}
    const loadPromises: Promise<AssetDescriptor | null>[] = []
    for (const item of queue) {
      const { descriptor, target } = item

      const { key } = descriptor

      if (this.loadedAssets.has(key)) {
        // asset with key already loaded
        //lll('already loaded', key)
        this.notityTarget(descriptor, target)
        continue
      }

      if (!loadedAssets[key]) {
        loadedAssets[key] = []
        loadPromises.push(this.loadAssetDirect(descriptor))
      }

      loadedAssets[key].push(item)
    }

    Promise.all(loadPromises).then(assetsList => {
      //lll(`assets, `, assetsList)
      let total = 0
      for (const asset of assetsList) {
        if (!asset) continue
        const { key } = asset
        this.loadedAssets.set(key, asset)

        const items = loadedAssets[key]
        const item = items.shift()!
        this.notityTarget(item.descriptor, item.target, true)

        for (const item of items) {
          this.notityTarget(item.descriptor, item.target)
        }
        total++
      }

      lll(`Total resources loaded`, total)

      setTimeout(() => {
        this.queueRunning = false
        this.startQueue()
      }, 100)
    })
  }

  /**
   *
   * @param file
   * @param zipId
   * @returns {Promise<void>}
   */
  async processArchive(file: string, zipId: number): Promise<StreamZip> {
    return new Promise<StreamZip>((resolve, reject) => {
      lll(`Loading archive: ${file}`)

      const zip = new StreamZip({
        file: file,
        storeEntries: false,
        skipEntryNameValidation: true,
      })

      zip.on(`entry`, entry => {
        if (entry.isDirectory) {
          return
        }

        //console.log(`Read entry ${entry.name}`);

        const parts = entry.name.split(`/`)
        let parent = this.archiveEntries

        for (let i = 0; i < parts.length; i++) {
          const part = parts[i]

          if (i + 1 === parts.length) {
            if (parent.has(part)) {
              console.log(`Overriding file? ${entry.name}`)
            }

            parent.set(part, Object.assign(entry, { zipId }))
          } else {
            let child = parent.get(part)
            if (!child) {
              child = new Map()
              parent.set(part, child)
            }

            parent = child as ArchiveDirectory
          }
        }
      })

      zip.on(`error`, err => {
        reject(err)
      })

      zip.on(`ready`, () => {
        resolve(zip)
      })
    })
  }

  /**
   *
   * @returns {Promise<void>}
   */
  async initialize() {
    const bridge = getDesktopAssetBridge()
    if (bridge) {
      await bridge.initialize()
      return
    }
    if (this.archiveEntries) return
    const archivesDir = AGate.getAppPath(`archives/`)
    const appRoot = path.resolve(AGate.getAppPath(''))
    this.fbCache = new RuntimeFlatBufferCache({ cacheDirectory: path.join(appRoot, '.fbcache') })

    const oamodFiles = (await this.findFiles(archivesDir, `.oamod`)) as string[]
    for (const oamodFile of oamodFiles) {
      try {
        this.oamodArchives.push(OamodArchiveReader.openSync(oamodFile))
      } catch {
        // Fallback to StreamZip below if the file is a plain ZIP without fast-seek trailer
      }
    }

    const files = (await this.findFiles(archivesDir, `.zip`)) as string[]

    this.archiveEntries = new Map()

    for (let i = 0; i < files.length; i++) {
      const file = files[i]

      const zipId = this.archives.length
      const zip = await this.processArchive(file, zipId)
      this.archives.push(zip)
    }
  }

  /**
   *
   * @param list
   * @param onLoaded
   * @returns {Promise<boolean>}
   */
  async loadAssets(list: (AssetDescriptor | null)[], onLoaded: (descriptor: AssetDescriptor) => unknown) {
    /*if (!list) {
      list = this.preloadAssets
    }*/

    let loaded = 0
    for (let i = 0; i < list.length; i++) {
      const descriptor = list[i]

      if (descriptor == null) {
        continue
      }

      const result = await this.loadAsset(descriptor)
      if (result) {
        onLoaded(descriptor)
      }

      loaded += 1

      list[i] = null

      /*if (loaded === list.length) {
        this.preloadAssets = []
      }*/
    }

    return true
  }

  /**
   *
   * @param str
   * @param contentType
   * @param sliceSize
   * @returns {Blob}
   */
  stringToBlob(str: string, contentType: string = ``, sliceSize: number = 512) {
    const byteCharacters = str
    const byteArrays = []

    for (let offset = 0; offset < byteCharacters.length; offset += sliceSize) {
      const slice = byteCharacters.slice(offset, offset + sliceSize)
      const byteNumbers = new Array(slice.length)

      for (let i = 0; i < slice.length; i++) {
        byteNumbers[i] = slice.charCodeAt(i)
      }

      const byteArray = new Uint8Array(byteNumbers)
      byteArrays.push(byteArray)
    }

    const blob = new Blob(byteArrays, { type: contentType })
    return blob
  }

  /**
   *
   * @param src
   * @param encoding
   * @returns {Promise}
   */
  async loadFileFromDisk(src: string, encoding: BufferEncoding | null): Promise<string | Buffer> {
    return new Promise<string | Buffer>((resolve, reject) => {
      fs.readFile(src, encoding || null, (err, data) => {
        if (err) return reject(err)
        resolve(data)
      })
    })
  }

  /**
   *
   * @param src
   * @returns {boolean}
   */
  isFileExists(src: string): boolean {
    if (getDesktopAssetBridge()) {
      throw new Error('Synchronous isFileExists is unavailable in the isolated renderer; use fileExists()')
    }
    return fs.existsSync(src)
  }

  async fileExists(src: string): Promise<boolean> {
    const bridge = getDesktopAssetBridge()
    if (bridge) return bridge.exists(src)
    if (fs.existsSync(src)) return true
    const fullDisk = AGate.getAppPath(src)
    if (this.mayExistOnLooseDisk(fullDisk) && fs.existsSync(fullDisk)) return true
    const appRoot = path.resolve(AGate.getAppPath(''))
    const relative = path.isAbsolute(src) ? path.relative(appRoot, src) : src
    if (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`)) {
      const virtualPath = relative.replaceAll('\\', '/').replace(/^\.\//, '')
      for (let i = this.oamodArchives.length - 1; i >= 0; i--) {
        if (this.oamodArchives[i]!.getRecord(virtualPath)) return true
      }
      if (this.findInArchives(virtualPath)) return true
    }
    return false
  }

  private looseTopDirsLower: Set<string> | null = null
  private looseTopDirsRoot: string | null = null

  private mayExistOnLooseDisk(filePath: string): boolean {
    const appRoot = path.resolve(AGate.getAppPath(''))
    const rel = path.isAbsolute(filePath) ? path.relative(appRoot, filePath) : filePath
    if (path.isAbsolute(rel) || rel === '..' || rel.startsWith(`..${path.sep}`)) return true
    const firstSep = rel.indexOf(path.sep)
    const firstSeg = (firstSep === -1 ? rel : rel.slice(0, firstSep)).toLowerCase()
    if (!firstSeg) return true
    if (this.looseTopDirsRoot !== appRoot || !this.looseTopDirsLower) {
      try {
        this.looseTopDirsLower = new Set(fs.readdirSync(appRoot).map(n => n.toLowerCase()))
        this.looseTopDirsRoot = appRoot
      } catch {
        this.looseTopDirsLower = null
        this.looseTopDirsRoot = null
        return true
      }
    }
    return this.looseTopDirsLower.has(firstSeg)
  }

  private toAssetProtocolUrl(src: string): string | null {
    const clean = src.replaceAll('\\', '/').replace(/^\/+/, '')
    if (!clean || clean.includes('..') || clean.includes(':')) return null
    const encoded = clean
      .split('/')
      .map(seg => encodeURIComponent(seg))
      .join('/')
    return `asset://${encoded}`
  }

  /**
   *
   * @param src
   * @param encoding
   */
  async loadFile(src: string | string[], encoding: BufferEncoding | null = null): Promise<string | Buffer | null> {
    const bridge = getDesktopAssetBridge()
    if (bridge) {
      if (bridge.direct === true) {
        const raw = await bridge.readFile(src)
        if (!raw) return null
        if (encoding === 'utf8' || encoding === 'utf-8') return utf8JsonDecoder.decode(raw)
        const buffer = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
        return encoding ? buffer.toString(encoding) : buffer
      }
      if (typeof fetch === 'function') {
        const candidates = Array.isArray(src) ? src : [src]
        for (const candidate of candidates) {
          const url = this.toAssetProtocolUrl(candidate)
          if (!url) continue
          try {
            const resp = await fetch(url)
            if (resp.ok) {
              if (encoding === 'utf8' || encoding === 'utf-8') return await resp.text()
              const buf = Buffer.from(await resp.arrayBuffer())
              return encoding ? buf.toString(encoding) : buf
            }
          } catch {
            // Fall through to bridge if protocol fetch is unavailable in a test harness.
          }
        }
      }
      const raw = await bridge.readFile(src)
      if (!raw) return null
      const buffer = Buffer.from(raw)
      return encoding ? buffer.toString(encoding) : buffer
    }
    // Does the file exists on disk?
    if (Array.isArray(src)) {
      for (let filePath of src) {
        filePath = AGate.getAppPath(filePath)
        if (this.mayExistOnLooseDisk(filePath) && this.isFileExists(filePath)) {
          return this.loadFileFromDisk(filePath, encoding)
        }
      }
    } else {
      const filePath = AGate.getAppPath(src)
      if (this.mayExistOnLooseDisk(filePath) && this.isFileExists(filePath)) {
        return this.loadFileFromDisk(filePath, encoding)
      }
    }

    // Enumeration can return absolute loose directories whose remaining
    // children still live in a ZIP. Resolve those paths back into the same
    // virtual namespace, without admitting paths outside this app's assets.
    const appRoot = path.resolve(AGate.getAppPath(''))
    for (const candidate of Array.isArray(src) ? src : [src]) {
      const relative = path.isAbsolute(candidate) ? path.relative(appRoot, candidate) : candidate
      if (path.isAbsolute(relative) || relative === '..' || relative.startsWith(`..${path.sep}`)) continue
      const virtualPath = relative.replaceAll('\\', '/')
      for (let i = this.oamodArchives.length - 1; i >= 0; i--) {
        const oamod = this.oamodArchives[i]!
        const rec = oamod.getRecord(virtualPath)
        if (rec) {
          const buf = oamod.readRecordBytesSync(rec.index)
          return encoding ? buf.toString(encoding) : buf
        }
      }
    }
    let result: ReturnType<AssetLoader['findInArchives']> = null
    for (const candidate of Array.isArray(src) ? src : [src]) {
      const relative = path.isAbsolute(candidate) ? path.relative(appRoot, candidate) : candidate
      if (path.isAbsolute(relative) || relative === '..' || relative.startsWith(`..${path.sep}`)) continue
      result = this.findInArchives(relative.replaceAll('\\', '/'))
      if (result && !(result instanceof Map)) break
    }

    if (result && !(result instanceof Map)) {
      //console.log(`Loaded file from zip: ${src}`);

      try {
        const entry = result //[0];
        const archive = this.archives[entry.zipId]

        const data = archive.entryDataSync(entry)

        return data
      } catch (err) {
        console.log(err)
      }

      return null
    }

    /*let root = AGate.getAppPath()

      fs.readFile(`${root}/${src}`, encoding, (err, data) => {
        if (err) {
          AGate.Utils.logError(`Unable to load file: ${src}`)
          resolve(null)
        } else {
          resolve(data)
        }
      })*/

    return null
  }

  /**
   *
   * @param src
   * @returns {Promise<*>}
   */
  async loadFileToBlob(src: string): Promise<Blob> {
    const bridge = getDesktopAssetBridge()
    if (bridge?.direct === true) {
      const raw = await bridge.readFile(src)
      if (!raw) throw new Error(`Missing image: ${src}`)
      const bytes = new Uint8Array(raw.byteLength)
      bytes.set(raw)
      return new Blob([bytes], {
        type: mime.lookup(src) || 'application/octet-stream',
      })
    }
    if (bridge && typeof fetch === 'function') {
      const url = this.toAssetProtocolUrl(src)
      if (url) {
        try {
          const resp = await fetch(url)
          if (resp.ok) {
            return await resp.blob()
          }
        } catch {
          // Fall through to desktop bridge readFile if protocol fetch is unavailable.
        }
      }
    }
    const data = await this.loadFile(src)
    if (!data) throw new Error(`Missing image: ${src}`)
    return new Blob([new Uint8Array(typeof data === 'string' ? Buffer.from(data) : data)], {
      type: mime.lookup(src) || 'application/octet-stream',
    })
  }

  /**
   *
   * @param src
   * @returns {Promise<string>}
   */
  async loadFileToBlobUrl(src: string): Promise<string> {
    //var data = fs.readFileSync(src).toString("base64")
    //return util.format("data:%s;base64,%s", mime.lookup(src), data)

    const blob = await this.loadFileToBlob(src)
    return URL.createObjectURL(blob)
  }

  /**
   *
   * @param src
   * @returns {Promise<void>}
   */
  async loadFileToDataUrl(src: string): Promise<string> {
    const data = await this.loadFile(src)
    if (!data) throw new Error(`Missing image: ${src}`)
    return `data:${mime.lookup(src) || 'application/octet-stream'};base64,${Buffer.from(data).toString('base64')}`
  }

  /**
   *
   * @param src
   * @param callback
   * @returns {Promise<*>}
   */
  async createAndLoadImage(
    src: string,
    callback: ((error: false, image: HTMLImageElement | ImageBitmap) => unknown) | null = null,
  ) {
    let image: HTMLImageElement | ImageBitmap
    if (typeof createImageBitmap === 'function') {
      image = await createImageBitmap(await this.loadFileToBlob(src))
    } else if (typeof Image === 'function' && typeof URL?.createObjectURL === 'function') {
      const url = await this.loadFileToBlobUrl(src)
      try {
        const img = new Image()
        img.src = url
        await img.decode()
        image = img
      } finally {
        URL.revokeObjectURL(url)
      }
    } else {
      const img = new Image()
      img.src = await this.loadFileToDataUrl(src)
      await img.decode()
      image = img
    }
    if (callback) callback(false, image)
    return image
  }

  /**
   *
   * @param path
   * @returns {Promise<void>}
   */
  async loadTextFile(filePath: string): Promise<string> {
    if (getDesktopAssetBridge()) {
      const data = await this.loadFile(filePath, 'utf8')
      return typeof data === 'string' ? data : data ? data.toString('utf8') : ''
    }
    return new Promise(resolve => {
      fs.readFile(filePath, `utf8`, (err, data) => {
        resolve(data)
      })
    })
  }

  /**
   *
   * @param path
   * @param data
   * @returns {Promise<void>}
   */
  async saveTextFile(filePath: string, data: string) {
    if (getDesktopAssetBridge()) {
      throw new Error('AssetLoader write operations are disabled in the isolated renderer')
    }
    return new Promise(resolve => {
      fs.writeFile(filePath, data, `utf8`, () => {
        resolve(undefined)
      })
    })
  }

  /**
   *
   * @param filePath
   * @returns {Promise<?string>}
   */
  async loadJsonFile(filePath: string): Promise<unknown> {
    const profiler = rendererProfile.recording ? rendererProfile : authorityProfile
    const load = profiler.startElapsed()
    try {
      const bridge = getDesktopAssetBridge()
      if (bridge?.direct === true) {
        const raw = await bridge.readFile(filePath)
        if (!raw) return null
        return JSON.parse(utf8JsonDecoder.decode(raw))
      }
      if (bridge && typeof fetch === 'function') {
        const url = this.toAssetProtocolUrl(filePath)
        if (url) {
          try {
            const resp = await fetch(url)
            if (resp.ok) {
              const text = await resp.text()
              return JSON.parse(text.replace(/^\uFEFF/, ''))
            }
          } catch {
            // Fall through to loadFile fallback.
          }
        }
      }
      const data = await this.loadFile(filePath)
      if (!data) {
        return null
      }

      if (typeof data !== 'string') {
        return JSON.parse(utf8JsonDecoder.decode(data))
      }
      return JSON.parse(data.replace(/^\uFEFF/, ''))
    } catch (err) {
      profiler.log('warn', 'Asset JSON load failed')
      lle(filePath, err)
      return null
    } finally {
      profiler.endElapsed(load, 'assets', 'Load JSON asset')
    }
  }

  /** Batched JSON loader using multi-worker bridge.readFiles (zero IPC) or direct .oamod batch decoding. */
  async loadJsonFiles(filePaths: readonly string[]): Promise<(unknown | null)[]> {
    if (filePaths.length === 0) return []
    const bridge = getDesktopAssetBridge()
    if (bridge && typeof bridge.readFiles === 'function') {
      const profiler = rendererProfile.recording ? rendererProfile : authorityProfile
      const load = profiler.startElapsed()
      try {
        const rawBuffers = await bridge.readFiles(filePaths)
        const results: (unknown | null)[] = new Array(filePaths.length)
        for (let i = 0; i < rawBuffers.length; i++) {
          const raw = rawBuffers[i]
          if (!raw) {
            results[i] = null
            continue
          }
          try {
            results[i] = JSON.parse(utf8JsonDecoder.decode(raw))
          } catch (err) {
            lle(filePaths[i], err)
            results[i] = null
          }
        }
        return results
      } finally {
        profiler.endElapsed(load, 'assets', 'Load JSON asset')
      }
    }
    if (bridge && typeof fetch === 'function') {
      const results: (unknown | null)[] = new Array(filePaths.length).fill(null)
      const CONCURRENCY = 64
      for (let start = 0; start < filePaths.length; start += CONCURRENCY) {
        const end = Math.min(filePaths.length, start + CONCURRENCY)
        const batch: Promise<void>[] = []
        for (let i = start; i < end; i++) {
          batch.push(
            this.loadJsonFile(filePaths[i]!).then(val => {
              results[i] = val
            }),
          )
        }
        await Promise.all(batch)
      }
      return results
    }
    if (!bridge && this.oamodArchives.length > 0) {
      const profiler = rendererProfile.recording ? rendererProfile : authorityProfile
      const load = profiler.startElapsed()
      try {
        const appRoot = path.resolve(AGate.getAppPath(''))
        const results: (unknown | null)[] = new Array(filePaths.length)
        const fallbacks: Promise<void>[] = []
        for (let idx = 0; idx < filePaths.length; idx++) {
          const src = filePaths[idx]!
          const fullDisk = AGate.getAppPath(src)
          if (this.mayExistOnLooseDisk(fullDisk) && this.isFileExists(fullDisk)) {
            fallbacks.push(
              this.loadJsonFile(src).then(val => {
                results[idx] = val
              }),
            )
            continue
          }
          const relative = path.isAbsolute(src) ? path.relative(appRoot, src) : src
          let matched: Buffer | null = null
          if (!path.isAbsolute(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`)) {
            const virtualPath = relative.replaceAll('\\', '/')
            for (let a = this.oamodArchives.length - 1; a >= 0; a--) {
              const oamod = this.oamodArchives[a]!
              const rec = oamod.getRecord(virtualPath)
              if (rec) {
                matched = oamod.readRecordBytesSync(rec.index)
                break
              }
            }
          }
          if (matched) {
            try {
              results[idx] = JSON.parse(utf8JsonDecoder.decode(matched))
            } catch (err) {
              lle(src, err)
              results[idx] = null
            }
          } else {
            fallbacks.push(
              this.loadJsonFile(src).then(val => {
                results[idx] = val
              }),
            )
          }
        }
        if (fallbacks.length > 0) await Promise.all(fallbacks)
        return results
      } finally {
        profiler.endElapsed(load, 'assets', 'Load JSON asset')
      }
    }
    return await Promise.all(filePaths.map(filePath => this.loadJsonFile(filePath)))
  }

  canLoadSectorFlatBuffer(): boolean {
    return Boolean(this.fbCache || getDesktopAssetBridge()?.loadSectorFlatBufferBytes)
  }

  /** Compiles/reads a Sector.json into the runtime FlatBuffers binary cache for O(1) tile walkability & struct seeks. */
  async loadSectorFlatBuffer(sectorJsonPath: string): Promise<SectorFlatBufferView | null> {
    const bridge = getDesktopAssetBridge()
    if (bridge) {
      if (typeof bridge.loadSectorFlatBufferBytes !== 'function') return null
      const bytes = await bridge.loadSectorFlatBufferBytes(sectorJsonPath).catch(() => null)
      return bytes ? new SectorFlatBufferView(bytes) : null
    }
    if (!this.fbCache) return null
    const raw = await this.loadFile(sectorJsonPath)
    if (!raw) return null
    const buf = typeof raw === 'string' ? Buffer.from(raw, 'utf8') : raw
    return this.fbCache.loadSector(buf)
  }

  /** Compiles/reads a Stage.json into the runtime FlatBuffers binary cache for O(1) frame rect/hotspot seeks. */
  async loadAtlasStageFlatBuffer(stageJsonPath: string): Promise<AtlasStageFlatBufferView | null> {
    if (!this.fbCache || getDesktopAssetBridge()) return null
    const raw = await this.loadFile(stageJsonPath)
    if (!raw) return null
    const buf = typeof raw === 'string' ? Buffer.from(raw, 'utf8') : raw
    return this.fbCache.loadAtlasStage(buf)
  }

  /** Compiles/reads a sorted key-value bank (Prototypes/Rules/Entities) into a FlatBuffer for O(log N) binary search. */
  async loadKeyValueBankFlatBuffer(bankJsonPath: string): Promise<KeyValueBankFlatBufferView | null> {
    if (!this.fbCache || getDesktopAssetBridge()) return null
    const raw = await this.loadFile(bankJsonPath)
    if (!raw) return null
    const buf = typeof raw === 'string' ? Buffer.from(raw, 'utf8') : raw
    return this.fbCache.loadKeyValueBank(buf)
  }

  /**
   *
   * @param filePath
   * @param object
   * @returns {Promise<*>}
   */
  async saveJsonFile(filePath: string, object: Record<string, unknown>) {
    if (getDesktopAssetBridge()) {
      throw new Error('AssetLoader write operations are disabled in the isolated renderer')
    }
    try {
      await fs.promises.mkdir(path.dirname(filePath), { recursive: true })
      await fs.promises.writeFile(filePath, `${JSON.stringify(object, null, 2)}\n`, 'utf8')
    } catch (err) {
      lle(err instanceof Error ? err.message : String(err))
      return null
    }
  }

  /**
   *
   * @param descriptor
   * @param target
   * @param firstTime
   */
  notityTarget(descriptor: AssetDescriptor, target?: AssetTarget | null, firstTime?: boolean) {
    if (target) {
      target.onResourceLoaded(descriptor, firstTime)
    }
  }

  /**
   *
   * @param descriptor
   * @param target
   * @returns {Promise<Object>}
   */
  async loadAsset(descriptor: AssetDescriptor, target?: AssetTarget | null): Promise<AssetDescriptor> {
    const cached = this.getCachedAsset(descriptor.key)
    if (cached != null) {
      Object.assign(descriptor, cached)

      this.notityTarget(descriptor, target)
      return descriptor
    }

    let isFirst = false
    let pending = this.pendingAssets.get(descriptor.key)
    if (!pending) {
      isFirst = true
      pending = this.loadAssetDirect(descriptor)
        .then(loaded => {
          if (!loaded) throw new Error(`Unable to load asset: ${descriptor.key}`)
          this.loadedAssets.set(descriptor.key, loaded)
          return loaded
        })
        .finally(() => this.pendingAssets.delete(descriptor.key))
      this.pendingAssets.set(descriptor.key, pending)
    }
    const loaded = await pending
    Object.assign(descriptor, loaded)
    this.notityTarget(descriptor, target, isFirst)
    return descriptor
  }

  /**
   *
   * @param descriptor
   * @returns {Promise<*>}
   */
  async loadAssetDirect(descriptor: AssetDescriptor): Promise<AssetDescriptor | null> {
    switch (descriptor.type) {
      case `atlas`: {
        const imagePromise =
          descriptor.output === `base64`
            ? this.loadFileToDataUrl(descriptor.texture!)
            : this.createAndLoadImage(descriptor.texture!)
        const [image, meta] = await Promise.all([imagePromise, this.loadJsonFile(descriptor.data!)])
        descriptor.image = image
        if (!descriptor.image) {
          Utils.logError(`Unable to load file: ${descriptor.texture}`)
          return null
        }

        descriptor.meta = meta
        if (!descriptor.meta) {
          Utils.logError(`Unable to load file: ${descriptor.data}`)
          return null
        }

        break
      }
      case `json`:
        descriptor.meta = await this.loadJsonFile(descriptor.data!)
        break
      case `shader`:
        console.log(`shader`, descriptor.fragment)

        descriptor.fragment = await this.loadTextFile(descriptor.fragment!)
        descriptor.vertex = await this.loadTextFile(descriptor.vertex!)
        break
    }

    return descriptor
  }

  /**
   *
   * @param dir
   * @param ext
   * @returns {Promise<void>}
   */
  async findFiles(dir: string, ext: string): Promise<string[] | ArchiveDirectory> {
    const suffix = '.' + ext.replace(/^\./, '').toLowerCase()
    return this.listAssetPaths(dir, false, name => name.toLowerCase().endsWith(suffix))
  }

  /** Loose overlays and archive-only entries share one discovered namespace.
   * Returning loadable paths avoids pretending a loose file is a ZIP record.
   * loadFile already gives loose content precedence for an identical path. */
  async findDirs(dir: string, pattern: RegExp | null = null): Promise<string[] | ArchiveDirectory> {
    const filter = pattern ?? /^[^.]+$/i
    return this.listAssetPaths(dir, true, name => {
      filter.lastIndex = 0
      return filter.test(name)
    })
  }

  private async listAssetPaths(
    dir: string,
    directories: boolean,
    matches: (name: string) => boolean,
  ): Promise<string[]> {
    const bridge = getDesktopAssetBridge()
    if (bridge) {
      const listing = await bridge.listEntries(dir)
      const entries = directories ? listing.dirs : listing.files
      return entries.filter(entry => {
        const name = entry.slice(entry.lastIndexOf('/') + 1)
        return matches(name)
      })
    }
    const diskRoot = path.resolve(AGate.getAppPath(dir)),
      appRoot = path.resolve(AGate.getAppPath(''))
    const relative = path.relative(appRoot, diskRoot)
    const virtual = path.isAbsolute(dir)
      ? relative.replaceAll(path.sep, '/')
      : dir.replaceAll('\\', '/').replace(/\/+$/, '')
    const archiveRoot =
      virtual === '..' || virtual.startsWith('../') || path.isAbsolute(virtual) ? null : this.findInArchives(virtual)
    const output = new Map<string, string>()
    if (archiveRoot instanceof Map) {
      // Archive discovery historically exposes immediate children. Recursive
      // callers enumerate each directory explicitly, as with loose content.
      for (const [name, entry] of archiveRoot)
        if (entry instanceof Map === directories && matches(name)) {
          const logical = `${virtual}/${name}`
          output.set(name, logical)
        }
    }
    for (const oamod of this.oamodArchives) {
      const listed = oamod.listDirectory(virtual)
      const items = directories ? listed.dirs : listed.files
      for (const item of items) {
        const base = item.slice(item.lastIndexOf('/') + 1)
        if (matches(base)) output.set(base, item)
      }
    }
    let disk: fs.Dirent[]
    try {
      disk = await fs.promises.readdir(diskRoot, { withFileTypes: true })
    } catch (error) {
      if (!['ENOENT', 'ENOTDIR'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error
      disk = []
    }
    for (const entry of disk)
      if ((directories ? entry.isDirectory() : entry.isFile()) && matches(entry.name))
        output.set(entry.name, path.join(diskRoot, entry.name))
    return [...output].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, value]) => value)
  }

  /**
   *
   * @param what
   * @param filter
   * @returns {*}
   */
  findInArchives(what: string, filter: RegExp): ArchiveDirectory | null
  findInArchives(what: string, filter?: null): ArchiveEntry | ArchiveDirectory | null
  findInArchives(what: string, filter: RegExp | null = null): ArchiveEntry | ArchiveDirectory | null {
    if (!this.archiveEntries) {
      return null
    }

    const parts = what.split(`/`) // split to folders and files

    let partsCount = parts.length
    if (what.endsWith(`/`)) {
      partsCount -= 1 // its a dir for sure
    }

    let parent = this.archiveEntries

    for (let i = 0; i < partsCount; i++) {
      const part = parts[i]

      const item = parent.get(part)
      if (!item) {
        // Missing archive members are normal with loose-file overlays. The
        // calling loader reports an error if every supplier is unavailable.
        return null
      }

      if (i + 1 === partsCount) {
        if (!filter) {
          return item
        }

        //console.log(what)
        const result = new Map()
        for (const [key, value] of item as ArchiveDirectory) {
          if (filter.exec(key)) {
            result.set(key, value)
          }
        }

        return result
      }

      parent = item as ArchiveDirectory
    }

    return null
  }
}
