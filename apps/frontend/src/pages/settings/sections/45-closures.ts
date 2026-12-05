import type { SettingsSection } from '../section'
import { ClosuresSettings } from '../../../features/settings/ClosuresSettings'

export default {
  Component: ClosuresSettings,
  adminOnly: true,
} satisfies SettingsSection
