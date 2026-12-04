import type { SettingsSection } from '../section'
import { LineSettingsLink } from '../../line/LineSettingsLink'

export default {
  Component: LineSettingsLink,
  adminOnly: true,
} satisfies SettingsSection
