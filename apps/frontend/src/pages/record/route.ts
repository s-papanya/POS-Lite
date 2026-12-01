import type { PageRoute } from '../../app/pageRoute'
import { RecordPage } from './RecordPage'

export default {
  path: 'record',
  Component: RecordPage,
  nav: {
    label: 'บันทึก',
    icon: 'M12 5v14M5 12h14',
    order: 30,
    primary: true,
  },
} satisfies PageRoute
