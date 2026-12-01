import type { SettingsSection } from '../section'
import { CategoriesSettings } from '../../../features/settings/CategoriesSettings'

export default {
  Component: CategoriesSettings,
  adminOnly: true,
} satisfies SettingsSection
