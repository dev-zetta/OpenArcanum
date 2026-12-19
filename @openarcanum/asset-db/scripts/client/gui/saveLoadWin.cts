import type { WidgetDefinition } from '../../WidgetTypes.cjs'

// Authentic 800x600 Save/Load screen (`charcreatetopbar` + `saveloadbackground` + `charcreatebottombar`,
// matching retail Wine capture 20261212T234005736761Z-parity-loadgame.png).
const definition = {
  type: `window`,
  position: `center`,
  size: [800, 600],
  visible: false,
  style: { zIndex: 1060 },
  options: {
    title: `Save & Load Game`,
  },
  components: {},
} satisfies WidgetDefinition

export = definition
