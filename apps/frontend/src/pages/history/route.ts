import type { PageRoute } from '../../app/pageRoute'
import { HistoryPage } from './HistoryPage'

export default {
  path: 'history',
  Component: HistoryPage,
  nav: {
    label: 'ประวัติ',
    icon: 'M4 6h16M4 12h16M4 18h10',
    order: 20,
  },
} satisfies PageRoute
