import type { ComponentType } from 'react'

/**
 * One card (or group of cards) on the Settings page. Each lives in its own file in sections/,
 * named NN-name.ts; the number sets the order (leave gaps: 10, 20, …). Adding or editing a section
 * never touches SettingsPage.tsx or another section.
 */
export interface SettingsSection {
  Component: ComponentType
  /** Shown only to admins. */
  adminOnly?: boolean
}
