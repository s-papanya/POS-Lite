import type { SettingsSection } from '../section'
import { StoresSettings } from '../../../features/settings/StoresSettings'

export default {
  Component: StoresSettings,
  adminOnly: true,
} satisfies SettingsSection
