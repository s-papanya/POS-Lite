import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { AuthProvider } from './features/auth/AuthProvider'
import { StoresProvider } from './features/stores/StoresProvider'
import { AppLayout } from './layouts/AppLayout'
import { ActivityPage } from './pages/ActivityPage'
import { EditTransactionPage } from './pages/EditTransactionPage'
import { HistoryPage } from './pages/HistoryPage'
import { RecipesPage } from './pages/RecipesPage'
import { RecordPage } from './pages/RecordPage'
import { ReportsPage } from './pages/ReportsPage'
import { SettingsPage } from './pages/SettingsPage'
import { TodayPage } from './pages/TodayPage'

function App() {
  return (
    <AuthProvider>
      <StoresProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<TodayPage />} />
              <Route path="record" element={<RecordPage />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="transactions/:id" element={<EditTransactionPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="activity" element={<ActivityPage />} />
              <Route path="recipes" element={<RecipesPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </StoresProvider>
    </AuthProvider>
  )
}

export default App
