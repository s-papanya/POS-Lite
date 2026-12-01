import type { SettingsSection } from '../section'
import { UsersSettings } from '../../../features/settings/UsersSettings'

export default {
  Component: UsersSettings,
  adminOnly: true,
} satisfies SettingsSection
