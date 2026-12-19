import type { WidgetDefinition } from '../../WidgetTypes.cjs'

// Ghidra sleep_ui_create (0x0057b4f0): docked at (573, 41) directly below IntTop's
// hourglass button, rendering 8 outdoor / 7 inn Rest options (18px pitch).
const definition = {
  type: `window`,
  sprite: `sleepbase`,
  position: [573, 41],
  style: { left: `calc(50% + 173px)` },
  visible: false,
  options: {
    title: `Rest & Pass Time`,
  },
  components: {},
} satisfies WidgetDefinition

export = definition
