import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios'
import { ApiError, type ApiErrorResponse } from '@/types/api.types'

const TOKEN_KEY = 'ekc_access_token'
const AUTH_USER_KEY = 'ekc_auth_user'

export const tokenStorage = {
  get(): string | null {
    return localStorage.getItem(TOKEN_KEY)
  },
  set(token: string) {
    localStorage.setItem(TOKEN_KEY, token)
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY)
  },
}

export const authUserStorage = {
  get<T>(): T | null {
    const raw = localStorage.getItem(AUTH_USER_KEY)
    if (!raw) return null
    try {
      return JSON.parse(raw) as T
    } catch {
      return null
    }
  },
  set<T>(value: T) {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(value))
  },
  clear() {
    localStorage.removeItem(AUTH_USER_KEY)
  },
}

type UnauthorizedHandler = () => void
let unauthorizedHandler: UnauthorizedHandler | null = null

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler
}

const baseURL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:8086'

export const apiClient: AxiosInstance = axios.create({
  baseURL,
  timeout: 60000,
  headers: {
    Accept: 'application/json',
  },
})

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStorage.get()
  if (token) {
    config.headers = config.headers ?? {}
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

function normalizeError(error: unknown): ApiError {
  if (axios.isAxiosError(error)) {
    const err = error as AxiosError<ApiErrorResponse | string>
    if (!err.response) {
      return new ApiError({
        message: 'Unable to reach the server. Check your connection and ensure the backend is running.',
        status: 0,
        error: 'Network Error',
        isNetworkError: true,
      })
    }
    const data = err.response.data
    const status = err.response.status
    if (typeof data === 'string') {
      return new ApiError({
        message: data || err.message || 'Request failed.',
        status,
        error: err.response.statusText || 'Error',
      })
    }
    const payload = data as ApiErrorResponse | undefined
    return new ApiError({
      message: payload?.message || err.message || 'Request failed.',
      status: payload?.status ?? status,
      error: payload?.error || err.response.statusText || 'Error',
      path: payload?.path,
      correlationId: payload?.correlationId,
      validationErrors: payload?.validationErrors,
      isNetworkError: false,
    })
  }
  if (error instanceof Error) {
    return new ApiError({ message: error.message, status: 0, error: 'Error' })
  }
  return new ApiError({ message: 'An unexpected error occurred.', status: 0, error: 'Error' })
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const apiError = normalizeError(error)
    const originalUrl = (error as AxiosError)?.config?.url || ''
    const isAuthEndpoint = originalUrl.includes('/api/v1/auth/login') || originalUrl.includes('/api/v1/auth/register')
    if (apiError.status === 401 && !isAuthEndpoint) {
      // Token is invalid/expired/revoked.
      tokenStorage.clear()
      authUserStorage.clear()
      unauthorizedHandler?.()
    }
    return Promise.reject(apiError)
  },
)

export function getApiErrorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError) return error.message || fallback
  if (error instanceof Error) return error.message || fallback
  return fallback
}

export function getValidationErrors(error: unknown): Record<string, string> {
  if (error instanceof ApiError && error.validationErrors) return error.validationErrors
  return {}
}

export function extractFilename(contentDisposition?: string | null, fallback = 'download'): string {
  if (!contentDisposition) return fallback
  // filename*=UTF-8''...
  const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i)
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1])
    } catch {
      return utf8Match[1]
    }
  }
  const simple = contentDisposition.match(/filename="?([^";]+)"?/i)
  return simple?.[1] || fallback
}
