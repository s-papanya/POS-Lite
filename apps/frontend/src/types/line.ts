export type LineSummaryDay = 'today' | 'yesterday'

export interface LineRecipient {
  id: number
  lineId: string
  type: 'user' | 'group' | 'room'
  name: string | null
  isEnabled: boolean
  /** False after the person blocked the account or the bot left the group. */
  isConnected: boolean
  lastSentAt: string | null
  lastError: string | null
  createdAt: string
}

/** GET /line: never includes the channel secret or access token. */
export interface LineStatus {
  connected: boolean
  botName: string | null
  botBasicId: string | null
  addFriendUrl: string | null
  notifyPending: boolean
  dailySummary: boolean
  summaryHour: number
  summaryDay: LineSummaryDay
  summarySentOn: string | null
  /** "Forgot to record" reminder on opening days without sales. */
  reminder: boolean
  reminderHour: number
  schedulerSeenAt: string | null
  recipients: LineRecipient[]
}

export interface LineSendResult {
  sent: number
  failed: { name: string; error: string }[]
}
