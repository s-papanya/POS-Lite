import type { PageRoute } from '../../app/pageRoute'
import { EditTransactionPage } from './EditTransactionPage'

export default {
  path: 'transactions/:id',
  Component: EditTransactionPage,
} satisfies PageRoute
