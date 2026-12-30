export interface ApiErrorResponse {
  timestamp: string
  status: number
  error: string
  message: string
  path: string
  correlationId?: string | null
  validationErrors?: Record<string, string>
}

export class ApiError extends Error {
  status: number
  error: string
  path?: string
  correlationId?: string | null
  validationErrors?: Record<string, string>
  isNetworkError: boolean

  constructor(init: {
    message: string
    status: number
    error: string
    path?: string
    correlationId?: string | null
    validationErrors?: Record<string, string>
    isNetworkError?: boolean
  }) {
    super(init.message)
    this.name = 'ApiError'
    this.status = init.status
    this.error = init.error
    this.path = init.path
    this.correlationId = init.correlationId
    this.validationErrors = init.validationErrors
    this.isNetworkError = init.isNetworkError ?? false
  }
}
