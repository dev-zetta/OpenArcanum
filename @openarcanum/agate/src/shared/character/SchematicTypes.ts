// SPDX-License-Identifier: GPL-3.0-or-later
export interface SchematicComponentView {
  readonly label: string
  readonly hasItem: boolean
  readonly discipline: number
  readonly requiredExpertise: number
  readonly expertise: number
  readonly hasExpertise: boolean
}
export interface SchematicRowView {
  readonly id: number
  readonly label: string
  readonly description: string
  readonly kind: 'learned' | 'found'
  readonly discipline: number
  readonly degree: number | null
  readonly supported: boolean
  readonly canCraft: boolean
  readonly reason?: string
  readonly components: readonly SchematicComponentView[]
  readonly product: string
  readonly quantity: number
}
export type SchematicsView =
  | { readonly kind: 'schematics'; readonly supported: false }
  | {
      readonly kind: 'schematics'
      readonly supported: true
      readonly rows: readonly SchematicRowView[]
    }
