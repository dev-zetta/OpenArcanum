import type { WidgetDefinition, WidgetInstance } from '../../WidgetTypes.cjs'

const definition = {
  type: `window`,
  sprite: `Loot`,
  position: `center`,
  style: { marginLeft: `calc(50% - 400px)`, marginRight: `auto` },
  visible: false,
  options: {
    title: `Container Loot`,
  },

  components: {
    lootIcon: {
      type: `icon`,
      visible: false,
      position: [183, 33],
      sprite: `ContainerIcon`,
    },
    lens: {
      type: `image`,
      position: [16, 17],
      sprite: `LnsLoot`,
      style: { pointerEvents: `none` },
    },
    takeAllBtn: {
      type: `button`,
      position: [278, 40],
      sprite: `TakeAllButt`,
      options: { tooltip: `Take All Items` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:lootTakeAll`)
        },
      },
    },
    scrollUpBtn: {
      type: `button`,
      position: [329, 136],
      sprite: `scrllup`,
      options: { tooltip: `Scroll Container Up` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:lootScroll`, -1)
        },
      },
    },
    scrollDownBtn: {
      type: `button`,
      position: [329, 374],
      sprite: `scrlldwn`,
      options: { tooltip: `Scroll Container Down` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:lootScroll`, 1)
        },
      },
    },
  },
} satisfies WidgetDefinition

export = definition
