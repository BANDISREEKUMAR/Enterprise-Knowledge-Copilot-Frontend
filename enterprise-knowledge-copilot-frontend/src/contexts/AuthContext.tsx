import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { AuthUser, LoginRequest, RegisterRequest } from '@/types/auth.types'
import { authApi } from '@/services/api'
import { authUserStorage, setUnauthorizedHandler, tokenStorage } from '@/services/api-client'

interface AuthContextValue {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  isInitializing: boolean
  isPlatformAdmin: boolean
  login: (payload: LoginRequest) => Promise<void>
  register: (payload: RegisterRequest) => Promise<void>
  logout: () => Promise<void>
  clearAuth: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => authUserStorage.get<AuthUser>())
  const [token, setToken] = useState<string | null>(() => tokenStorage.get())
  const [isInitializing, setIsInitializing] = useState(true)

  const clearAuth = useCallback(() => {
    tokenStorage.clear()
    authUserStorage.clear()
    setToken(null)
    setUser(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAuth()
      // navigation handled by route guards / location change; keep simple
      if (window.location.pathname !== '/login') {
        window.location.assign('/login')
      }
    })
    // Initialization: if token exists but no cached user, keep a safe generic user.
    // We do NOT fabricate profile claims from JWT.
    const storedToken = tokenStorage.get()
    const storedUser = authUserStorage.get<AuthUser>()
    if (storedToken && !storedUser) {
      const fallback: AuthUser = {
        userId: '',
        fullName: 'Authenticated User',
        email: '',
        roles: [],
      }
      setUser(fallback)
      authUserStorage.set(fallback)
      setToken(storedToken)
    } else {
      setToken(storedToken)
      setUser(storedUser)
    }
    setIsInitializing(false)
    return () => setUnauthorizedHandler(null)
  }, [clearAuth])

  const login = useCallback(async (payload: LoginRequest) => {
    const res = await authApi.login(payload)
    const authUser: AuthUser = {
      userId: res.userId,
      fullName: res.fullName,
      email: res.email,
      roles: res.roles || [],
    }
    tokenStorage.set(res.accessToken)
    authUserStorage.set(authUser)
    setToken(res.accessToken)
    setUser(authUser)
  }, [])

  const register = useCallback(async (payload: RegisterRequest) => {
    await authApi.register(payload)
  }, [])

  const logout = useCallback(async () => {
    try {
      if (tokenStorage.get()) {
        await authApi.logout()
      }
    } finally {
      clearAuth()
    }
  }, [clearAuth])

  const value = useMemo<AuthContextValue>(() => ({
    user,
    token,
    isAuthenticated: !!token,
    isInitializing,
    isPlatformAdmin: !!user?.roles?.includes('PLATFORM_ADMIN'),
    login,
    register,
    logout,
    clearAuth,
  }), [user, token, isInitializing, login, register, logout, clearAuth])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
