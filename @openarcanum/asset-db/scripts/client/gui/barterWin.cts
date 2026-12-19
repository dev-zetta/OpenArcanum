import type { WidgetDefinition } from '../../WidgetTypes.cjs'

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
      visible: false,
      position: [183, 33],
      sprite: `CoinsIcon`,
    },
    lens: {
      type: `image`,
      position: [16, 17],
      sprite: `LnsBart`,
      style: { pointerEvents: `none` },
    },
  },
} satisfies WidgetDefinition

export = definition
