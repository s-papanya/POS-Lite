import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { pageRoutes } from './app/pages'
import { AuthProvider } from './features/auth/AuthProvider'
import { StoresProvider } from './features/stores/StoresProvider'
import { AppLayout } from './layouts/AppLayout'

// Pages register themselves in pages/<name>/route.ts; nothing here changes when a page is added.
function App() {
  return (
    <AuthProvider>
      <StoresProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              {pageRoutes.map(({ path, Component }) =>
                path === '/' ? (
                  <Route key={path} index element={<Component />} />
                ) : (
                  <Route key={path} path={path} element={<Component />} />
                ),
              )}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </StoresProvider>
    </AuthProvider>
  )
}

export default App
