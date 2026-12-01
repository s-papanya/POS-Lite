import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { Transaction } from '../../types/api'
import { Button, Card, ErrorText, Loading, PageTitle } from '../../components/ui'
import { useAuth } from '../../features/auth/authContext'
import { useCategories } from '../../features/categories/useCategories'
import { TransactionForm } from '../../features/transactions/TransactionForm'
import { formatDateTime } from '../../utils/format'

export function EditTransactionPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isAdmin = useAuth().user?.role === 'admin'
  const { categories, error: categoriesError } = useCategories()
  const { data, error } = useApi(`transaction:${id}`, () =>
    api.get<{ transaction: Transaction }>(`/transactions/${id}`),
  )
  const goBack = () => navigate(-1)
  const t = data?.transaction

  return (
    <>
      <PageTitle action={<Button variant="ghost" onClick={goBack}>ย้อนกลับ</Button>}>แก้ไขรายการ</PageTitle>
      <ErrorText message={error ?? categoriesError} />
      {t && (
        <Card className="space-y-1 text-sm text-stone-600">
          <p>
            บันทึกโดย <span className="font-medium text-stone-900">{t.createdByName ?? 'ไม่ทราบ'}</span> ·{' '}
            {formatDateTime(t.createdAt)} น.
          </p>
          {t.updatedAt && (
            <p>
              แก้ไขล่าสุดโดย <span className="font-medium text-stone-900">{t.updatedByName ?? 'ไม่ทราบ'}</span> ·{' '}
              {formatDateTime(t.updatedAt)} น.
            </p>
          )}
          {isAdmin && (
            <Link to={`/activity?entity=transaction&entityId=${t.id}`} className="inline-block font-medium text-brand">
              ดูประวัติการแก้ไขทั้งหมด →
            </Link>
          )}
        </Card>
      )}
      <Card>
        {t && categories ? (
          <TransactionForm categories={categories} initial={t} onSaved={goBack} onDeleted={goBack} />
        ) : (
          !error && <Loading />
        )}
      </Card>
    </>
  )
}
