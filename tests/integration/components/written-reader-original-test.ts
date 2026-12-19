// Opt-in private original data; no retail text or artwork is bundled here.
import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render, click, settled } from '@ember/test-helpers'
import { hbs } from 'ember-cli-htmlbars'
import type { RenderingTestContext } from '@ember/test-helpers'
import type { WrittenReading } from '../../../@openarcanum/agate/src/client/WrittenReading'
import type { OriginalWrittenContent } from '../../../@openarcanum/agate/src/server/authority/OriginalWrittenContent'
import type { OriginalWrittenAssets } from '../../../@openarcanum/agate/src/shared/written/OriginalWrittenAssets'
import type { WrittenPages } from '../../../@openarcanum/agate/src/client/ClientWrittenBitmap'

type ReaderApi = {
  loadOriginalWrittenContent: typeof import('../../../@openarcanum/agate/src/server/authority/OriginalWrittenContent').loadOriginalWrittenContent
  loadOriginalWrittenAssets: typeof import('../../../@openarcanum/agate/src/shared/written/OriginalWrittenAssets').loadOriginalWrittenAssets
  prepareWrittenPages: (assets: OriginalWrittenAssets, value: unknown) => WrittenPages
}
const bridge = globalThis.requireNode
const env = bridge ? (bridge('node:process') as typeof import('node:process')).env : undefined
const data = env?.OPENARCANUM_UI_WRITTEN_DATA,
  apiPath = env?.OPENARCANUM_UI_WRITTEN_API
module('Integration | original written bitmap', function (hooks) {
  setupRenderingTest(hooks)
  const originalTest = data && apiPath && bridge ? test : test.skip
  originalTest(
    'original Eakins book survives canvas encoding, modal page changes and asset disposal',
    async function (this: RenderingTestContext, assert) {
      const fs = bridge!('node:fs') as typeof import('node:fs'),
        path = bridge!('node:path') as typeof import('node:path'),
        api = bridge!(apiPath!) as ReaderApi
      const readBytes = async (p: string) => fs.readFileSync(path.join(data!, p))
      const content = (await api.loadOriginalWrittenContent(
        JSON.parse(fs.readFileSync(path.join(data!, 'rules/OriginalWrittenContent.json'), 'utf8')),
        { readBytes },
      )) as OriginalWrittenContent
      const assets = (await api.loadOriginalWrittenAssets(
        JSON.parse(fs.readFileSync(path.join(data!, 'rules/OriginalWrittenAssets.json'), 'utf8')),
        { readBytes },
      )) as OriginalWrittenAssets
      try {
        const document = content.read('book', 1020),
          pages = api.prepareWrittenPages(assets, document)
        assert.strictEqual(pages.count, 3)
        const at = (page: number): WrittenReading => {
          const spread = pages.spread(page),
            canvas = globalThis.document.createElement('canvas')
          canvas.width = 668
          canvas.height = 400
          const context = canvas.getContext('2d')!,
            image = context.createImageData(668, 400)
          image.data.set(spread.bitmap.pixels)
          context.putImageData(image, 0, 0)
          return {
            itemId: 'original-book-presentation-fixture',
            scriptEpoch: 1,
            mapId: 'Owned',
            mapEpoch: 1,
            page,
            pages: pages.count,
            document,
            src: canvas.toDataURL('image/png'),
            text: spread.text,
          }
        }
        let current = 0
        this.set('reading', at(current))
        this.set('close', () => {})
        this.set('previous', () => this.set('reading', at(--current)))
        this.set('next', () => this.set('reading', at(++current)))
        await render(
          hbs`<WrittenReader @reading={{this.reading}} @onClose={{this.close}} @onPrevious={{this.previous}} @onNext={{this.next}} />`,
        )
        const image = this.element.querySelector<HTMLImageElement>('[data-written-bitmap]')!
        const checkPixels = async (page: number) => {
          await image.decode()
          assert.strictEqual(image.naturalWidth, 668)
          assert.strictEqual(image.naturalHeight, 400)
          const canvas = globalThis.document.createElement('canvas')
          canvas.width = 668
          canvas.height = 400
          const context = canvas.getContext('2d')!
          context.drawImage(image, 0, 0)
          const pixels = context.getImageData(0, 0, 668, 400).data,
            expected = pages.spread(page).bitmap.pixels
          assert.true(
            pixels.every((v, index) => v === expected[index]),
            'decoded original page pixels survive the browser PNG roundtrip',
          )
        }
        await checkPixels(0)
        const first = image.src
        await click('[data-action="written-next"]')
        await settled()
        assert.notStrictEqual(image.src, first)
        assert.dom('[data-written-page]').hasText('Pages 3–4 of 6')
        await checkPixels(1)
        await click('[data-action="written-next"]')
        await settled()
        assert.dom('[data-written-page]').hasText('Pages 5–6 of 6')
        assert.dom('[data-action="written-next"]').isDisabled()
        await checkPixels(2)
        await click('[data-action="written-previous"]')
        await settled()
        await checkPixels(1)
      } finally {
        assets.dispose()
      }
    },
  )
  originalTest(
    'all three script-selected original images preserve pixels through the native modal',
    async function (this: RenderingTestContext, assert) {
      const fs = bridge!('node:fs') as typeof import('node:fs'),
        path = bridge!('node:path') as typeof import('node:path'),
        api = bridge!(apiPath!) as ReaderApi
      const assets = (await api.loadOriginalWrittenAssets(
        JSON.parse(fs.readFileSync(path.join(data!, 'rules/OriginalWrittenAssets.json'), 'utf8')),
        { readBytes: async (p: string) => fs.readFileSync(path.join(data!, p)) },
      )) as OriginalWrittenAssets
      try {
        this.set('close', () => {})
        this.set('previous', () => {})
        this.set('next', () => {})
        for (const imageId of [788, 803, 816]) {
          const document = { profile: 'original-written-image-v1' as const, kind: 'image' as const, imageId },
            pages = api.prepareWrittenPages(assets, document),
            spread = pages.spread(0),
            canvas = globalThis.document.createElement('canvas')
          canvas.width = 668
          canvas.height = 400
          const context = canvas.getContext('2d')!,
            pixels = context.createImageData(668, 400)
          pixels.data.set(spread.bitmap.pixels)
          context.putImageData(pixels, 0, 0)
          this.set('reading', {
            itemId: null,
            scriptEpoch: 1,
            mapId: 'Owned',
            mapEpoch: 1,
            page: 0,
            pages: 1,
            document,
            src: canvas.toDataURL('image/png'),
            text: spread.text,
          } as WrittenReading)
          if (imageId === 788)
            await render(
              hbs`<WrittenReader @reading={{this.reading}} @onClose={{this.close}} @onPrevious={{this.previous}} @onNext={{this.next}} />`,
            )
          await settled()
          const image = this.element.querySelector<HTMLImageElement>('[data-written-bitmap]')!
          await image.decode()
          assert.strictEqual(image.naturalWidth, 668)
          assert.strictEqual(image.naturalHeight, 400)
          assert.dom('[data-written-page]').hasText('Illustration')
          context.clearRect(0, 0, 668, 400)
          context.drawImage(image, 0, 0)
          assert.true(
            context.getImageData(0, 0, 668, 400).data.every((v, i) => v === spread.bitmap.pixels[i]),
            'original illustration survives browser encoding and display',
          )
        }
      } finally {
        assets.dispose()
      }
    },
  )
})
