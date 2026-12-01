import type { PageRoute } from './pageRoute'

// Every pages/<name>/route.ts, found at build time.
const modules = import.meta.glob<{ default: PageRoute }>('../pages/*/route.ts', { eager: true })

export const pageRoutes: PageRoute[] = Object.values(modules).map((m) => m.default)

export const navTabs = pageRoutes
  .filter((r): r is PageRoute & { nav: NonNullable<PageRoute['nav']> } => r.nav !== undefined)
  .sort((a, b) => a.nav.order - b.nav.order)
