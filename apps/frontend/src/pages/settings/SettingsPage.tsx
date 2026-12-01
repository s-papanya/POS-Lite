import { PageTitle } from '../../components/ui'
import { useAuth } from '../../features/auth/authContext'
import type { SettingsSection } from './section'

// Every sections/NN-name.ts, in file-name order.
const sections = Object.entries(import.meta.glob<{ default: SettingsSection }>('./sections/*.ts', { eager: true }))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([file, m]) => ({ key: file, ...m.default }))

export function SettingsPage() {
  const isAdmin = useAuth().user?.role === 'admin'
  return (
    <>
      <PageTitle>ตั้งค่า</PageTitle>
      {sections
        .filter((s) => isAdmin || !s.adminOnly)
        .map(({ key, Component }) => (
          <Component key={key} />
        ))}
    </>
  )
}
