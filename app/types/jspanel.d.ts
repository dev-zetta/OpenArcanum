declare module 'jspanel4' {
  export interface Panel extends HTMLElement {
    titlebar: HTMLElement
    status: string
    minimize(): void
    normalize(): void
    close(): void
    front(): void
  }
  export interface PanelOptions {
    theme?: string
    headerLogo?: string
    headerTitle?: string
    headerControls?: { maximize?: string; smallify?: string }
    position?: string | { left: string | number; top: string | number } | null
    contentSize?: { width: string | number; height: string | number } | null
    content: Element
    dragit?: { snap: boolean }
    resizeit?: boolean | { minWidth?: number; minHeight?: number }
    contentOverflow?: string
    callback?(panel: Panel): void
    onbeforeclose?(): boolean
  }
  export const jsPanel: { create(options: PanelOptions): Panel }
}
