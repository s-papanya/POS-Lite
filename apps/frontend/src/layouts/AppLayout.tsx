import { NavLink, Outlet, type NavLinkRenderProps } from 'react-router'
import { navTabs } from '../app/pages'
import { StoreSelect } from '../features/stores/StoreSelect'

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
        <ul className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${navTabs.length}, minmax(0, 1fr))` }}>
          {navTabs.map(({ path, nav: tab }) => (
            <li key={path}>
              <NavLink
                to={path === '/' ? '/' : `/${path}`}
                end={path === '/'}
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
