import { useNavigate, useParams } from 'react-router'
import { api } from '../services/api'
import { useApi } from '../hooks/useApi'
import type { Transaction } from '../types/api'
import { Button, Card, ErrorText, Loading, PageTitle } from '../components/ui'
import { useCategories } from '../features/categories/useCategories'
import { TransactionForm } from '../features/transactions/TransactionForm'

export function EditTransactionPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { categories, error: categoriesError } = useCategories()
  const { data, error } = useApi(`transaction:${id}`, () =>
    api.get<{ transaction: Transaction }>(`/transactions/${id}`),
  )
  const goBack = () => navigate(-1)

  return (
    <>
      <PageTitle action={<Button variant="ghost" onClick={goBack}>ย้อนกลับ</Button>}>แก้ไขรายการ</PageTitle>
      <ErrorText message={error ?? categoriesError} />
      <Card>
        {data && categories ? (
          <TransactionForm categories={categories} initial={data.transaction} onSaved={goBack} onDeleted={goBack} />
        ) : (
          !error && <Loading />
        )}
      </Card>
    </>
  )
}
