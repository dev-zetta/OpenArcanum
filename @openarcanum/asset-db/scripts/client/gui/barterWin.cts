import type { WidgetDefinition, WidgetInstance } from '../../WidgetTypes.cjs'

const definition = {
  type: `window`,
  sprite: `Barter`,
  position: `center`,
  style: { marginLeft: `calc(50% - 400px)`, marginRight: `auto` },
  visible: false,
  options: {
    title: `Merchant Barter`,
  },

  components: {
    merchantIcon: {
      type: `icon`,
      visible: true,
      position: [183, 33],
      size: [64, 64],
      sprite: `CoinsIcon`,
    },
    lens: {
      type: `image`,
      position: [16, 17],
      sprite: `LnsBart`,
      style: { pointerEvents: `none` },
    },
    offerBtn: {
      type: `button`,
      position: [38, 130],
      sprite: `lilaccept`,
      options: { tooltip: `Offer / Accept Trade` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:barterAccept`)
        },
      },
    },
    scrollUpBtn: {
      type: `button`,
      position: [329, 168],
      sprite: `scrllup`,
      options: { tooltip: `Scroll Merchant Stock Up` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:barterScroll`, -1)
        },
      },
    },
    scrollDownBtn: {
      type: `button`,
      position: [329, 374],
      sprite: `scrlldwn`,
      options: { tooltip: `Scroll Merchant Stock Down` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:barterScroll`, 1)
        },
      },
    },
  },
} satisfies WidgetDefinition

export = definition
