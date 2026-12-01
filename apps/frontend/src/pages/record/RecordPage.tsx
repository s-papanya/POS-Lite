import { useState } from 'react'
import { Card, ErrorText, Loading, PageTitle, Segmented } from '../../components/ui'
import { useCategories } from '../../features/categories/useCategories'
import { QuickEntryForm } from '../../features/quickEntry/QuickEntryForm'
import { TransactionForm } from '../../features/transactions/TransactionForm'

type Mode = 'text' | 'form'
const MODE_KEY = 'pos-lite:record-mode'

function savedMode(): Mode {
  try {
    return localStorage.getItem(MODE_KEY) === 'form' ? 'form' : 'text'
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
          { value: 'form', label: 'กรอกทีละรายการ' },
        ]}
      />
      {mode === 'text' ? (
        <Card>
          <QuickEntryForm />
        </Card>
      ) : (
        <>
          <ErrorText message={error} />
          <Card>{categories ? <TransactionForm categories={categories} /> : <Loading />}</Card>
        </>
      )}
    </>
  )
}
