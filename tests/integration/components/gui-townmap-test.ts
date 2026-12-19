// SPDX-License-Identifier: GPL-3.0-or-later
import type { RenderingTestContext } from '@ember/test-helpers'
import type { TownmapState } from '../../../app/types/runtime'
import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render, click, triggerEvent, settled } from '@ember/test-helpers'
import { hbs } from 'ember-cli-htmlbars'

// The UI receives an already validated private view. An owned inline image
// avoids filesystem/network loading in this component test; the wire codec's
// independent tests require safe asset:// BMP paths.
const image = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw=='
function note(id = 7, text = 'Owned note') {
  return {
    id,
    type: 3,
    text,
    coords: [91, 73] as const,
    icon: {
      index: 143,
      assetPath: image,
      imageWidth: 24,
      imageHeight: 40,
      frame: { x: 5, y: 12, width: 7, height: 5 },
    },
  }
}
function state(): TownmapState {
  return {
    open: true,
    status: 'ready',
    message: 'Owned place',
    revision: 5,
    view: {
      kind: 'townmap',
      supported: true,
      identity: 'a'.repeat(64),
      knownMaps: [
        { id: 38, label: 'Owned place' },
        { id: -2, label: 'Second place' },
      ],
      selected: {
        id: 38,
        label: 'Owned place',
        geometry: { width: 5120, height: 2560, columns: 20, rows: 20, tileWidth: 64, tileHeight: 32 },
        cells: [{ index: 188, assetPath: image }],
        notes: [],
        currentCell: 188,
      },
    },
  }
}
module('Integration | Component | gui-townmap', function (hooks) {
  setupRenderingTest(hooks)

  test('only disclosed cells create images and the canvas uses native raster cell dimensions', async function (this: RenderingTestContext, assert) {
    this.set('state', state())
    await render(hbs`<div class="game-render"><GuiTownmap @state={{this.state}} /></div>`)
    assert.dom('[data-townmap-pane]').hasAttribute('aria-label', 'Townmap')
    assert.strictEqual(
      getComputedStyle(this.element.querySelector('[data-townmap-pane]')!).pointerEvents,
      'auto',
      'pane accepts input inside the game surface',
    )
    assert.dom('[data-townmap-cell]').exists({ count: 1 })
    assert.dom('[data-townmap-cell="188"]').hasAttribute('src', image)
    assert.dom('[data-townmap-cell="189"]').doesNotExist('unknown cells have no image element or URL')
    const canvas = this.element.querySelector<HTMLElement>('[data-townmap-canvas]')!
    assert.strictEqual(canvas.style.width, '1280px')
    assert.strictEqual(canvas.style.height, '640px')
    const cell = this.element.querySelector<HTMLImageElement>('[data-townmap-cell="188"]')!
    assert.deepEqual(
      [cell.style.left, cell.style.top, cell.style.width, cell.style.height],
      ['512px', '288px', '64px', '32px'],
    )
    const marker = this.element.querySelector<HTMLElement>('[data-townmap-current]')!
    assert.deepEqual(
      [marker.style.left, marker.style.top],
      ['544px', '304px'],
      'marker is the cell center, not an invented exact position',
    )
  })

  test('known-map selection sends the signed ID and refresh and close use their private pane callbacks', async function (this: RenderingTestContext, assert) {
    const selections: (number | undefined)[] = []
    let closes = 0
    this.setProperties({
      state: state(),
      refresh: (id?: number) => selections.push(id),
      close: () => {
        closes++
      },
    })
    await render(hbs`<GuiTownmap @state={{this.state}} @onRefresh={{this.refresh}} @onClose={{this.close}} />`)
    const selector = this.element.querySelector<HTMLSelectElement>('[data-townmap-select]')!
    assert.strictEqual(selector.value, '38')
    selector.value = '-2'
    await triggerEvent(selector, 'change')
    await click('[data-action="refresh-townmap"]')
    await click('[data-action="close-townmap"]')
    assert.deepEqual(selections, [-2, undefined])
    assert.strictEqual(closes, 1)
  })

  test('a refreshed view removes stale images and an omitted current cell removes its marker', async function (this: RenderingTestContext, assert) {
    this.set('state', state())
    await render(hbs`<GuiTownmap @state={{this.state}} />`)
    const next = state(),
      selected = next.view!.selected!
    this.set('state', {
      ...next,
      view: {
        ...next.view!,
        selected: { id: selected.id, label: selected.label, geometry: selected.geometry, cells: [], notes: [] },
      },
    })
    await settled()
    assert.dom('[data-townmap-cell]').doesNotExist()
    assert.dom('[data-townmap-current]').doesNotExist()
    assert.dom('[data-townmap-canvas]').exists('missing bitmap does not fabricate a cell')
  })

  test('pending and unsupported states expose status without any private raster', async function (this: RenderingTestContext, assert) {
    this.set('state', { open: true, status: 'pending', message: 'Loading townmap…', view: null })
    await render(hbs`<GuiTownmap @state={{this.state}} />`)
    assert.dom('[data-action="refresh-townmap"]').isDisabled()
    assert.dom('[data-townmap-cell]').doesNotExist()
    assert.dom('[data-townmap-status]').hasText('Loading townmap…')
    this.set('state', {
      open: true,
      status: 'ready',
      message: 'Townmaps are unavailable in this world.',
      view: { kind: 'townmap', supported: false, identity: null, knownMaps: [], selected: null },
    })
    await settled()
    assert.dom('[data-action="refresh-townmap"]').isNotDisabled()
    assert.dom('[data-townmap-canvas]').doesNotExist()
    assert.dom('[data-townmap-select]').doesNotExist()
  })

  test('note-only maps render escaped labels at source pixels with the exact source icon crop', async function (this: RenderingTestContext, assert) {
    const base = state(),
      selected = base.view!.selected!,
      label = '<img src=x onerror="bad()"> & note\nsecond line'
    this.set('state', {
      ...base,
      view: { ...base.view!, selected: { ...selected, cells: [], notes: [note(-1, label)], currentCell: undefined } },
    })
    await render(hbs`<GuiTownmap @state={{this.state}} />`)
    assert.dom('[data-townmap-canvas]').exists()
    assert.dom('[data-townmap-cell]').doesNotExist()
    assert.dom('[data-townmap-current]').doesNotExist()
    assert.dom('[data-townmap-note="-1"]').exists()
    const marker = this.element.querySelector<HTMLElement>('[data-townmap-note="-1"]')!
    assert.deepEqual(
      [marker.style.left, marker.style.top],
      ['91px', '73px'],
      'source pixels are independent of the cell grid',
    )
    const icon = marker.querySelector<HTMLElement>('[data-townmap-note-icon="143"]')!,
      png = icon.querySelector<HTMLImageElement>('img')!
    assert.deepEqual([icon.style.width, icon.style.height], ['7px', '5px'])
    assert.deepEqual(
      [png.style.width, png.style.height, png.style.left, png.style.top],
      ['24px', '40px', '-5px', '-12px'],
    )
    assert.strictEqual(getComputedStyle(icon).overflow, 'hidden')
    assert.strictEqual(png.getAttribute('src'), image)
    const text = marker.querySelector('[data-townmap-note-text]')!
    assert.strictEqual(text.textContent, label)
    assert.dom('[data-townmap-note-text] img').doesNotExist('markup is text, not an executable element')
  })

  test('signed note IDs retain insertion order and a replacement view removes old annotations', async function (this: RenderingTestContext, assert) {
    const base = state(),
      selected = base.view!.selected!
    this.set('state', { ...base, view: { ...base.view!, selected: { ...selected, notes: [note(7), note(-2)] } } })
    await render(hbs`<GuiTownmap @state={{this.state}} />`)
    assert.deepEqual(
      [...this.element.querySelectorAll('[data-townmap-note]')].map(row => row.getAttribute('data-townmap-note')),
      ['7', '-2'],
    )
    this.set('state', { ...base, view: { ...base.view!, selected: { ...selected, notes: [] } } })
    await settled()
    assert.dom('[data-townmap-note]').doesNotExist()
    assert.dom('[data-townmap-notes]').doesNotExist()
    assert.dom('[data-townmap-cell="188"]').exists('removing notes does not remove an approved raster')
  })

  test('pending same-world views retain image and note DOM while a load reset removes both', async function (this: RenderingTestContext, assert) {
    const base = state(),
      selected = { ...base.view!.selected!, notes: [note()] }
    this.set('state', { ...base, view: { ...base.view!, selected } })
    await render(hbs`<GuiTownmap @state={{this.state}} />`)
    const cell = this.element.querySelector('[data-townmap-cell="188"]'),
      icon = this.element.querySelector('[data-townmap-note] img')
    this.set('state', {
      ...base,
      status: 'pending',
      view: { ...base.view!, selected: { ...selected, currentCell: undefined } },
    })
    await settled()
    assert.strictEqual(this.element.querySelector('[data-townmap-cell="188"]') === cell, true)
    assert.strictEqual(this.element.querySelector('[data-townmap-note] img') === icon, true)
    assert.dom('[data-townmap-current]').doesNotExist()
    this.set('state', { ...base, status: 'stale', view: null })
    await settled()
    assert.dom('[data-townmap-cell]').doesNotExist()
    assert.dom('[data-townmap-note]').doesNotExist()
  })
})
