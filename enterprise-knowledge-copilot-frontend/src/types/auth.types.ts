export type GlobalRole = 'PLATFORM_ADMIN' | 'EMPLOYEE'

export interface RegisterRequest {
  fullName: string
  email: string
  password: string
  department?: string
  designation?: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  accessToken: string
  tokenType: string
  expiresIn: number
  userId: string
  fullName: string
  email: string
  roles: string[]
}

export interface LogoutResponse {
  message: string
}

export interface UserResponse {
  id: string
  employeeCode: string
  fullName: string
  email: string
  department?: string | null
  designation?: string | null
  active: boolean
  roles: string[]
  createdAt: string
}

export interface AuthUser {
  userId: string
  fullName: string
  email: string
  roles: string[]
}
