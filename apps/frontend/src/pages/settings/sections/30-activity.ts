import type { SettingsSection } from '../section'
import { ActivitySettingsLink } from '../../activity/ActivitySettingsLink'

export default {
  Component: ActivitySettingsLink,
  adminOnly: true,
} satisfies SettingsSection
