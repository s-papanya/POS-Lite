import { Button, Card, ErrorText, Loading, PageTitle } from '../components/ui'
import { useAuth } from '../features/auth/authContext'
import { useCategories } from '../features/categories/useCategories'
import { CategoriesSettings } from '../features/settings/CategoriesSettings'
import { FixedCostsSettings } from '../features/settings/FixedCostsSettings'
import { StoresSettings } from '../features/settings/StoresSettings'

export function SettingsPage() {
  const { user, logout } = useAuth()
  const { categories, error, reload } = useCategories()

  return (
    <>
      <PageTitle>ตั้งค่า</PageTitle>
      <StoresSettings />
      <ErrorText message={error} />
      {categories ? (
        <>
          <FixedCostsSettings categories={categories} />
          <CategoriesSettings categories={categories} reload={reload} />
        </>
      ) : (
        !error && <Loading />
      )}
      <Card className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-sm text-stone-600">
          เข้าสู่ระบบเป็น <span className="font-medium text-stone-900">{user?.displayName}</span>
        </span>
        <Button variant="secondary" onClick={logout}>
          ออกจากระบบ
        </Button>
      </Card>
    </>
  )
}
