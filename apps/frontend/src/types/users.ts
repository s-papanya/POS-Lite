import type { Role } from './common'

export interface User {
  id: number
  username: string
  displayName: string
  role: Role
}

export interface ManagedUser extends User {
  isActive: boolean
}
