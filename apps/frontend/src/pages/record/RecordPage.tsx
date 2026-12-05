import { useState } from 'react'
import { Card, ErrorText, Loading, PageTitle, Segmented } from '../../components/ui'
import { useCategories } from '../../features/categories/useCategories'
import { QuickEntryForm } from '../../features/quickEntry/QuickEntryForm'
import { BatchTransactionForm } from '../../features/transactions/BatchTransactionForm'
import { TransactionForm } from '../../features/transactions/TransactionForm'

type Mode = 'text' | 'form' | 'many'
const MODES: Mode[] = ['text', 'form', 'many']
const MODE_KEY = 'pos-lite:record-mode'

function savedMode(): Mode {
  try {
    const saved = localStorage.getItem(MODE_KEY)
    return MODES.find((m) => m === saved) ?? 'text'
  } catch {
    return 'text'
  }
}

export function RecordPage() {
  const { categories, error } = useCategories()
  const [mode, setMode] = useState<Mode>(savedMode)

  function changeMode(next: Mode) {
    setMode(next)
    try {
      localStorage.setItem(MODE_KEY, next)
    } catch {
      // Remembering the choice is only a convenience.
    }
  }

  return (
    <>
      <PageTitle>บันทึกรายการ</PageTitle>
      <Segmented
        value={mode}
        onChange={changeMode}
        options={[
          { value: 'text', label: 'พิมพ์ข้อความ' },
          { value: 'form', label: 'ทีละรายการ' },
          { value: 'many', label: 'หลายรายการ' },
        ]}
      />
      {mode === 'text' ? (
        <Card>
          <QuickEntryForm />
        </Card>
      ) : (
        <>
          <ErrorText message={error} />
          <Card>
            {!categories ? (
              <Loading />
            ) : mode === 'many' ? (
              <BatchTransactionForm categories={categories} />
            ) : (
              <TransactionForm categories={categories} />
            )}
          </Card>
        </>
      )}
    </>
  )
}
