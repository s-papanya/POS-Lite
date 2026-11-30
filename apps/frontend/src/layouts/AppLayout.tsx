import { NavLink, Outlet, type NavLinkRenderProps } from 'react-router'
import { StoreSelect } from '../features/stores/StoreSelect'

const icons = {
  today: 'M4 5h16v15H4zM4 10h16M9 3v4M15 3v4',
  record: 'M12 5v14M5 12h14',
  history: 'M4 6h16M4 12h16M4 18h10',
  reports: 'M5 20V10M12 20V4M19 20v-7',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
}

const tabs = [
  { to: '/', label: 'วันนี้', icon: icons.today },
  { to: '/history', label: 'ประวัติ', icon: icons.history },
  { to: '/record', label: 'บันทึก', icon: icons.record, primary: true },
  { to: '/reports', label: 'รายงาน', icon: icons.reports },
  { to: '/settings', label: 'ตั้งค่า', icon: icons.settings },
]

export function AppLayout() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-brand px-4 py-3 text-white shadow">
        <span className="text-lg font-bold">POS-Lite</span>
        <StoreSelect />
      </header>

      <main className="flex-1 space-y-4 px-4 pb-28 pt-4">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map((tab) => (
            <li key={tab.to}>
              <NavLink
                to={tab.to}
                end={tab.to === '/'}
                className={({ isActive }: NavLinkRenderProps) =>
                  `flex flex-col items-center gap-0.5 py-2 text-xs ${isActive ? 'font-semibold text-brand' : 'text-stone-500'}`
                }
              >
                <span
                  className={`flex items-center justify-center ${tab.primary ? 'size-10 -mt-1 rounded-full bg-brand text-white shadow' : 'size-6'}`}
                >
                  <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
                    <path d={tab.icon} strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
                {tab.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
