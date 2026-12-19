import type { WidgetDefinition, WidgetInstance } from '../../WidgetTypes.cjs'

const definition = {
  type: `window`,
  sprite: `Inventor`,
  position: `center`,
  style: { marginLeft: `calc(50% - 42px)`, marginRight: `auto` },
  visible: false,
  options: {
    title: `Backpack Inventory`,
  },

  components: {
    sortBtn: {
      type: `button`,
      sprite: `InvenLilButt`,
      position: [405, 197],
      options: { tooltip: `Auto-Sort Inventory` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:inventorySort`)
        },
      },
    },
    takeBtn: {
      type: `button`,
      sprite: `UseBoxOFF`,
      position: [345, 290],
      options: {
        tooltip: `Use Item`,
        hoverSprite: `UseBoxON`,
        activeSprite: `UseBoxON`,
      },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:inventoryUse`)
        },
      },
    },
    dropBtn: {
      type: `button`,
      sprite: `DropOFF`,
      position: [345, 344],
      options: {
        tooltip: `Drop Item`,
        hoverSprite: `DropON`,
        activeSprite: `DropON`,
      },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:inventoryDrop`)
        },
      },
    },
  },
} satisfies WidgetDefinition

export = definition
