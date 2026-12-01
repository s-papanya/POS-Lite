import type { ComponentType } from 'react'

/** A bottom-navigation tab. Tabs are sorted by `order` (10, 20, …, leave gaps for new tabs). */
export interface PageNav {
  label: string
  /** SVG path data drawn in a 24×24 box. */
  icon: string
  order: number
  /** The raised round button in the middle (บันทึก). */
  primary?: boolean
}

/**
 * Each page folder has a `route.ts` whose default export is one of these. The app finds them
 * automatically (see pages.ts), so adding or changing a page never touches a shared file.
 */
export interface PageRoute {
  /** Path inside the app layout: '/' for the home page, otherwise e.g. 'record' or 'transactions/:id'. */
  path: string
  Component: ComponentType
  nav?: PageNav
}
