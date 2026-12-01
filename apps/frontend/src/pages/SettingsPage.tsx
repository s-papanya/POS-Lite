import { Link } from 'react-router'
import { Card, ErrorText, Loading, PageTitle } from '../components/ui'
import { useAuth } from '../features/auth/authContext'
import { useCategories } from '../features/categories/useCategories'
import { AccountSettings } from '../features/settings/AccountSettings'
import { CategoriesSettings } from '../features/settings/CategoriesSettings'
import { InstallAppCard } from '../features/settings/InstallAppCard'
import { FixedCostsSettings } from '../features/settings/FixedCostsSettings'
import { StoresSettings } from '../features/settings/StoresSettings'
import { UsersSettings } from '../features/settings/UsersSettings'

function AdminSettings() {
  const { categories, error, reload } = useCategories()
  return (
    <>
      <Link to="/activity" className="block">
        <Card className="flex items-center justify-between gap-3">
          <span>
            <span className="block font-semibold">บันทึกกิจกรรม</span>
            <span className="block text-xs text-stone-500">ดูว่าใครบันทึก แก้ไข หรือลบอะไร เมื่อไหร่</span>
          </span>
          <span className="text-brand">→</span>
        </Card>
      </Link>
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
      <InstallAppCard />
      <Link to="/recipes" className="block">
        <Card className="flex items-center justify-between gap-3">
          <span>
            <span className="block font-semibold">สูตรและต้นทุนขนม</span>
            <span className="block text-xs text-stone-500">ราคาวัตถุดิบ สูตร และต้นทุนต่อชิ้นของขนมแต่ละอย่าง</span>
          </span>
          <span className="text-brand">→</span>
        </Card>
      </Link>
      {user?.role === 'admin' && <AdminSettings />}
      <AccountSettings />
    </>
  )
}
