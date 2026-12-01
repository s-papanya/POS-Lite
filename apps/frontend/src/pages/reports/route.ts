import type { PageRoute } from '../../app/pageRoute'
import { ReportsPage } from './ReportsPage'

export default {
  path: 'reports',
  Component: ReportsPage,
  nav: {
    label: 'รายงาน',
    icon: 'M5 20V10M12 20V4M19 20v-7',
    order: 40,
  },
} satisfies PageRoute
