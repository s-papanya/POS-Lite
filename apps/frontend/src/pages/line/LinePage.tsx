import { useState } from 'react'
import { api } from '../../services/api'
import { useApi } from '../../hooks/useApi'
import type { LineStatus } from '../../types/api'
import { ErrorText, Loading, PageTitle } from '../../components/ui'
import { ConnectCard, NotificationSettingsCard, RecipientsCard, TestCard } from '../../features/line/LineCards'

/** Admin page: connect a LINE Official Account and choose who gets which notifications. */
export function LinePage() {
  const { data, error, loading, reload } = useApi('line-status', () => api.get<LineStatus>('/line'))
  // A save answers with the new status; it applies until the next reload brings fresher data.
  const [saved, setSaved] = useState<{ base: LineStatus | undefined; status: LineStatus } | null>(null)
  const current = saved && saved.base === data ? saved.status : data
  const setStatus = (status: LineStatus) => setSaved({ base: data, status })

  return (
    <>
      <PageTitle>แจ้งเตือน LINE</PageTitle>
      <p className="text-sm text-stone-600">
        ส่งแจ้งเตือนเข้า LINE ของเจ้าของร้านหรือกลุ่ม LINE ของร้าน ผ่านบัญชี LINE Official Account ของร้านเอง (แพ็กเกจฟรีส่งได้ตามโควตารายเดือน)
      </p>
      <ErrorText message={error} />
      {loading && !current && <Loading />}
      {current && (
        <>
          <ConnectCard status={current} onChange={setStatus} />
          {current.connected && (
            <>
              <RecipientsCard status={current} onChange={reload} />
              <NotificationSettingsCard key={JSON.stringify([current.notifyPending, current.dailySummary, current.summaryHour, current.summaryDay])} status={current} onChange={setStatus} />
              <TestCard status={current} />
            </>
          )}
        </>
      )}
    </>
  )
}
