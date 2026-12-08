import type { Role } from './common'

export interface User {
  id: number
  username: string
  displayName: string
  role: Role
}

export interface ManagedUser extends User {
  isActive: boolean
  /** Points this month: +1 each time they record a store's sales after the LINE reminder. */
  monthlyPoints: number
}
