import type { SettingsSection } from '../section'
import { PendingSettingsLink } from '../../pending/PendingSettingsLink'

export default {
  Component: PendingSettingsLink,
  adminOnly: true,
} satisfies SettingsSection
