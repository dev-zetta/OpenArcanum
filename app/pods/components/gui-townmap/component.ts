import Component, { setComponentTemplate } from '@ember/component'
import { action, computed } from '@ember/object'
import { htmlSafe } from '@ember/template'
import type { TownmapState } from '../../../types/runtime'
import template from './layout.hbs'

class GuiTownmap extends Component {
  tagName = 'section'
  classNames = ['gui-townmap']
  attributeBindings = ['label:aria-label', 'dataTownmapPane:data-townmap-pane']
  label = 'Townmap'
  dataTownmapPane = true
  declare state: TownmapState | null
  declare onRefresh: (id?: number) => unknown
  declare onClose: () => unknown
  @computed('state.status') get busy() {
    return this.state?.status === 'pending'
  }
  @computed('state.view') get maps() {
    return (
      this.state?.view?.knownMaps.map(row => ({ ...row, selected: row.id === this.state?.view?.selected?.id })) ?? []
    )
  }
  @computed('state.view.selected') get canvasStyle() {
    const g = this.state?.view?.selected?.geometry
    return g ? htmlSafe(`width:${g.columns * g.tileWidth}px;height:${g.rows * g.tileHeight}px;`) : undefined
  }
  @computed('state.view.selected') get cells() {
    const selected = this.state?.view?.selected
    if (!selected) return []
    const g = selected.geometry
    return selected.cells.map(cell => ({
      ...cell,
      style: htmlSafe(
        `left:${(cell.index % g.columns) * g.tileWidth}px;top:${Math.floor(cell.index / g.columns) * g.tileHeight}px;width:${g.tileWidth}px;height:${g.tileHeight}px;`,
      ),
    }))
  }
  @computed('state.view.selected') get markerStyle() {
    const selected = this.state?.view?.selected,
      cell = selected?.currentCell
    if (!selected || cell === undefined) return undefined
    const g = selected.geometry
    return htmlSafe(
      `left:${((cell % g.columns) + 0.5) * g.tileWidth}px;top:${(Math.floor(cell / g.columns) + 0.5) * g.tileHeight}px;`,
    )
  }
  @computed('state.view.selected') get notes() {
    // Modern DOM layout anchors an icon at the source canvas point. It does
    // not turn a note into a visited-cell center or recreate native fonts.
    return (
      this.state?.view?.selected?.notes.map(note => ({
        ...note,
        style: htmlSafe(`left:${note.coords[0]}px;top:${note.coords[1]}px;`),
        frameStyle: htmlSafe(`width:${note.icon.frame.width}px;height:${note.icon.frame.height}px;`),
        imageStyle: htmlSafe(
          `width:${note.icon.imageWidth}px;height:${note.icon.imageHeight}px;left:${-note.icon.frame.x}px;top:${-note.icon.frame.y}px;`,
        ),
        labelStyle: htmlSafe(`left:${note.icon.frame.width / 2 + 4}px;top:${-note.icon.frame.height / 2}px;`),
      })) ?? []
    )
  }
  @action refresh() {
    return this.onRefresh?.()
  }
  @action select(event: Event) {
    const value = Number((event.target as HTMLSelectElement).value)
    return this.onRefresh?.(value)
  }
  @action close() {
    return this.onClose?.()
  }
}
setComponentTemplate(template, GuiTownmap)
export default GuiTownmap
