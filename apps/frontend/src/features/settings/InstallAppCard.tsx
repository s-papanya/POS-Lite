import { useState, useSyncExternalStore } from 'react'
import { Button, Card } from '../../components/ui'
import { canPromptInstall, isIos, isStandalone, promptInstall, subscribeInstall } from '../../services/pwa'

/** Lets anyone add the app to the phone's home screen. Hidden once it is installed. */
export function InstallAppCard() {
  const canPrompt = useSyncExternalStore(subscribeInstall, canPromptInstall)
  const [installed, setInstalled] = useState(isStandalone)

  if (installed) return null

  return (
    <Card className="flex items-center gap-3">
      <img src="/icons/icon-192.png" alt="" className="size-12 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="font-semibold">ติดตั้งเป็นแอปบนมือถือ</p>
        {canPrompt ? (
          <p className="text-xs text-stone-500">มีไอคอนบนหน้าจอหลัก เปิดแบบเต็มจอเหมือนแอปทั่วไป</p>
        ) : isIos() ? (
          <p className="text-xs text-stone-500">
            ใน Safari แตะปุ่ม <span className="font-medium">แชร์</span> (สี่เหลี่ยมมีลูกศรขึ้น) แล้วเลือก{' '}
            <span className="font-medium">"เพิ่มไปยังหน้าจอโฮม"</span>
          </p>
        ) : (
          <p className="text-xs text-stone-500">
            ในเมนูของเบราว์เซอร์ (⋮) เลือก <span className="font-medium">"ติดตั้งแอป"</span> หรือ{' '}
            <span className="font-medium">"เพิ่มลงในหน้าจอหลัก"</span>
          </p>
        )}
      </div>
      {canPrompt && (
        <Button className="shrink-0" onClick={async () => setInstalled(await promptInstall())}>
          ติดตั้ง
        </Button>
      )}
    </Card>
  )
}
