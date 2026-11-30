import { ErrorText, Loading, PageTitle } from '../components/ui'
import { useAuth } from '../features/auth/authContext'
import { useCategories } from '../features/categories/useCategories'
import { AccountSettings } from '../features/settings/AccountSettings'
import { CategoriesSettings } from '../features/settings/CategoriesSettings'
import { FixedCostsSettings } from '../features/settings/FixedCostsSettings'
import { StoresSettings } from '../features/settings/StoresSettings'
import { UsersSettings } from '../features/settings/UsersSettings'

function AdminSettings() {
  const { categories, error, reload } = useCategories()
  return (
    <>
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
      <UsersSettings />
    </>
  )
}

export function SettingsPage() {
  const { user } = useAuth()
  return (
    <>
      <PageTitle>ตั้งค่า</PageTitle>
      {user?.role === 'admin' && <AdminSettings />}
      <AccountSettings />
    </>
  )
}
