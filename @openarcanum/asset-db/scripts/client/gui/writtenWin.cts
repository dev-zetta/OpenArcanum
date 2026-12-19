import type { WidgetDefinition, WidgetInstance } from '../../WidgetTypes.cjs'

// Authentic Arcanum.exe Written Book/Note/Newspaper/Telegram Reader (Ghidra written_ui_create 0x0056bcc0):
// `writensidebar` (132x400) + `bookbackground` / `notebackground` / `newsbackground` / `telebackground` (668x400) = 800x400.
const definition = {
  type: `window`,
  sprite: `bookbackground`,
  position: `center`,
  style: { marginLeft: `calc(50% - 268px)`, marginRight: `auto` },
  visible: false,
  options: {
    title: `Written Document`,
  },
  components: {
    sidebar: {
      type: `image`,
      sprite: `writensidebar`,
      position: [-132, 0],
    },
    pcLens: {
      type: `image`,
      sprite: `pcwincvr`,
      position: [-107, 24],
      style: { pointerEvents: `none` },
    },
    bookmarkBtn: {
      type: `button`,
      sprite: `bookmarkbutt`,
      position: [-102, 232],
      options: { tooltip: `Bookmark Page` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:writtenBookmark`)
        },
      },
    },
    prevPageBtn: {
      type: `button`,
      sprite: `wrtnbooklarro`,
      position: [28, 356],
      options: { tooltip: `Previous Page` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:writtenPage`, -1)
        },
      },
    },
    nextPageBtn: {
      type: `button`,
      sprite: `wrtnbookrarro`,
      position: [614, 356],
      options: { tooltip: `Next Page` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:writtenPage`, 1)
        },
      },
    },
    doneBtn: {
      type: `button`,
      sprite: `donebig`,
      position: [-68, 352],
      options: { tooltip: `Close Document (Esc)` },
      events: {
        click(this: WidgetInstance) {
          this.emitEvent(`oa:ui:closeWindows`)
        },
      },
    },
  },
} satisfies WidgetDefinition

export = definition
