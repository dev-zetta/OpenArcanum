import { setComponentTemplate } from '@ember/component'
import template from './layout.hbs'
import GuiWidget from '../gui-widget'
import type { GuiEntity } from '../../../types/widgets'

class GuiInventoryItem extends GuiWidget {
  classNames = ['gui-widget', 'gui-inventory-item', 'draggable-source']
  entity: GuiEntity | null = null
  applySprite(): void {
    super.applySprite()
  }
  setEntity(entity: GuiEntity): void {
    this.entity = entity
    const iconIdx = entity.iconIndex ?? entity.Item?.invArtIndex
    const icon = typeof iconIdx === 'number' ? this.getManager().getItemIcon?.(iconIdx) : undefined
    const url = entity.iconUrl ?? icon?.assetUrl
    if (url) {
      this.getElement().css({
        backgroundImage: `url("${url}")`,
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center',
      })
      if (icon) this.setSize(icon.width, icon.height)
      return
    }
    this.getClient().getGfxPath(entity.Item ? entity.Item.inventory : entity.Visual?.current)
  }
}
setComponentTemplate(template, GuiInventoryItem)
export default GuiInventoryItem
