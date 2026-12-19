import Component, { setComponentTemplate } from '@ember/component'
import { computed } from '@ember/object'
import { htmlSafe } from '@ember/template'
import type { SelectedObjectDetails } from '../../../../@openarcanum/agate/src/shared/render/SelectedObjectDetails'
import template from './layout.hbs'

class GuiObjectDetails extends Component {
  tagName = ''
  declare details: SelectedObjectDetails | null
  @computed('details') get unavailable() {
    return this.details?.status === 'unavailable'
  }
  @computed('details.icon') get iconFrameStyle() {
    const frame = this.details?.icon?.frame
    return frame ? htmlSafe(`width:${frame.width}px;height:${frame.height}px;`) : undefined
  }
  @computed('details.icon') get iconImageStyle() {
    const icon = this.details?.icon
    return icon
      ? htmlSafe(
          `width:${icon.imageWidth}px;height:${icon.imageHeight}px;left:${-icon.frame.x}px;top:${-icon.frame.y}px;`,
        )
      : undefined
  }
}
setComponentTemplate(template, GuiObjectDetails)
export default GuiObjectDetails
