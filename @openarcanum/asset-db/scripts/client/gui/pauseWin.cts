import type { WidgetDefinition } from '../../WidgetTypes.cjs'

// Authentic Arcanum.exe In-Game Pause Menu (800x600 `mainmenuback`, matching Wine capture uiaudit4-inv.png):
// Save Game / Load Game / Options / Quit Game / Continue
const definition = {
  type: `window`,
  sprite: `mainmenuback`,
  position: `center`,
  visible: false,
  style: { zIndex: 1050 },
  options: {
    title: `Game Menu`,
  },
  components: {},
} satisfies WidgetDefinition

export = definition
