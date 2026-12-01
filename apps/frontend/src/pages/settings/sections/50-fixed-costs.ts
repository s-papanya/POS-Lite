import type { SettingsSection } from '../section'
import { FixedCostsSettings } from '../../../features/settings/FixedCostsSettings'

export default {
  Component: FixedCostsSettings,
  adminOnly: true,
} satisfies SettingsSection
