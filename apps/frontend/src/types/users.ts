import type { Role } from './common'

export interface User {
  id: number
  username: string
  displayName: string
  role: Role
}

export interface ManagedUser extends User {
  isActive: boolean
  /** How many times this user caught up a reminded store's sales entry this month. */
  onTimeCount: number
}
