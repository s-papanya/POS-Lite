export type AuditAction = 'create' | 'update' | 'delete'

export type AuditEntity = 'transaction' | 'fixed_cost' | 'store' | 'category' | 'user' | 'ingredient' | 'recipe' | 'line'

export interface AuditLog {
  id: string
  userId: number | null
  userName: string
  action: AuditAction
  entity: AuditEntity
  entityId: number
  storeId: number | null
  storeName: string | null
  summary: string
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  createdAt: string
}
