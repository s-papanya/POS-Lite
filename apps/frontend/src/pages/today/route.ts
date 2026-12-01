import type { PageRoute } from '../../app/pageRoute'
import { TodayPage } from './TodayPage'

export default {
  path: '/',
  Component: TodayPage,
  nav: {
    label: 'วันนี้',
    icon: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
    order: 10,
  },
} satisfies PageRoute
