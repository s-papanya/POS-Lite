import { Card, ErrorText, Loading, PageTitle } from '../components/ui'
import { useCategories } from '../features/categories/useCategories'
import { TransactionForm } from '../features/transactions/TransactionForm'

export function RecordPage() {
  const { categories, error } = useCategories()
  return (
    <>
      <PageTitle>บันทึกรายการ</PageTitle>
      <ErrorText message={error} />
      <Card>{categories ? <TransactionForm categories={categories} /> : <Loading />}</Card>
    </>
  )
}
