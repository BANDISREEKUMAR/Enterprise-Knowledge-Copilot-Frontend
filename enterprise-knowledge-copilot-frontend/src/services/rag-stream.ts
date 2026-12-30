import { tokenStorage } from './api-client'
import type { RagQuestionRequest, RagStreamEvent } from '@/types/rag.types'
import { ApiError } from '@/types/api.types'

const baseURL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:8086'

export interface StreamHandlers {
  onEvent: (event: RagStreamEvent) => void
  onError?: (error: Error) => void
}

export interface RagStreamTarget {
  projectId?: string
  organizationWide?: boolean
}

export class RagStreamIncompleteError extends Error {
  constructor(message = 'The response stream ended before completion.') {
    super(message)
    this.name = 'RagStreamIncompleteError'
  }
}

export async function streamRagAnswer(
  target: RagStreamTarget,
  payload: RagQuestionRequest,
  handlers: StreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  const token = tokenStorage.get()
  const url = target.organizationWide
    ? `${baseURL}/api/v1/knowledge/ask/stream`
    : `${baseURL}/api/v1/projects/${target.projectId}/knowledge/ask/stream`

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
    signal,
  })

  if (!response.ok) {
    // Try to parse ApiErrorResponse
    let message = `Request failed (${response.status})`
    try {
      const data = await response.json()
      if (data && typeof data.message === 'string') message = data.message
      throw new ApiError({
        message,
        status: data?.status ?? response.status,
        error: data?.error ?? response.statusText,
        path: data?.path,
        correlationId: data?.correlationId,
        validationErrors: data?.validationErrors,
      })
    } catch (e) {
      if (e instanceof ApiError) throw e
      throw new ApiError({ message, status: response.status, error: response.statusText })
    }
  }

  if (!response.body) {
    throw new Error('Streaming is not supported in this browser/environment.')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let terminalEventReceived = false

  const flushBlock = (block: string) => {
    // SSE block can contain multiple lines: event:, data:, id:, retry:
    const lines = block.split(/\r?\n/)
    const dataLines: string[] = []
    for (const line of lines) {
      if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart())
      }
      // ignore event:/id:/retry: - backend sends JSON with type field
    }
    if (dataLines.length === 0) return
    const dataStr = dataLines.join('\n').trim()
    if (!dataStr || dataStr === '[DONE]') return
    try {
      const parsed = JSON.parse(dataStr) as RagStreamEvent
      if (parsed.type === 'done' || parsed.type === 'error') {
        terminalEventReceived = true
      }
      handlers.onEvent(parsed)
    } catch (e) {
      console.warn('Failed to parse SSE event', e, dataStr)
    }
  }

  try {
    while (true) {
      let readResult: ReadableStreamReadResult<Uint8Array>
      try {
        readResult = await reader.read()
      } catch (e) {
        // Some backends close the chunked HTTP response abruptly after sending the final SSE event.
        // If we already received a terminal event, treat this as a normal stream close.
        if (terminalEventReceived) {
          break
        }
        throw e
      }

      const { value, done } = readResult
      if (done) break
      buffer += decoder.decode(value, { stream: true })

      // SSE events separated by blank line
      let idx: number
      while ((idx = buffer.search(/\r?\n\r?\n/)) !== -1) {
        const block = buffer.slice(0, idx)
        // consume the delimiter (could be \n\n or \r\n\r\n)
        const delimMatch = buffer.slice(idx).match(/^(\r?\n\r?\n)/)
        const delimLen = delimMatch ? delimMatch[1].length : 2
        buffer = buffer.slice(idx + delimLen)
        if (block.trim()) flushBlock(block)
      }
    }

    // flush remainder
    const tail = buffer.trim()
    if (tail) {
      flushBlock(tail)
    }

    if (!terminalEventReceived) {
      throw new RagStreamIncompleteError()
    }
  } finally {
    try {
      reader.releaseLock()
    } catch {
      // no-op: reader may already be closed/released
    }
  }
}
