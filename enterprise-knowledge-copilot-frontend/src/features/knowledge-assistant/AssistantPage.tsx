import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { Bot, Copy, Loader2, Plus, Send, Square, RotateCcw, FileSearch, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ProjectRequired } from '@/components/common/ProjectRequired'
import { LoadingScreen } from '@/components/common/LoadingScreen'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useProjectContext } from '@/contexts/ProjectContext'
import { conversationsApi, modelsApi } from '@/services/api'
import { streamRagAnswer } from '@/services/rag-stream'
import { getApiErrorMessage } from '@/services/api-client'
import { formatDateTime } from '@/lib/utils'
import { toast } from 'sonner'
import type { AssistantRole, RagSourceReference, RagStreamEvent } from '@/types/rag.types'
import type { ChatMessageResponse, ConversationDetailResponse } from '@/types/conversation.types'

const ROLES: { value: AssistantRole; label: string }[] = [
  { value: 'GENERAL', label: 'General' },
  { value: 'DEVELOPER', label: 'Developer' },
  { value: 'TESTER', label: 'Tester' },
  { value: 'BUSINESS_ANALYST', label: 'Business Analyst' },
  { value: 'PROJECT_MANAGER', label: 'Project Manager' },
]

interface DisplayMessage {
  id: string
  senderType: 'USER' | 'ASSISTANT'
  content: string
  createdAt?: string
  modelName?: string | null
  assistantRole?: AssistantRole | null
  grounded?: boolean | null
  sources?: RagSourceReference[]
  retrievedChunkCount?: number | null
  streaming?: boolean
  error?: string | null
  promptTokens?: number | null
  completionTokens?: number | null
  totalTokens?: number | null
}

function mapApiMessage(m: ChatMessageResponse): DisplayMessage {
  return {
    id: m.id,
    senderType: (m.senderType === 'ASSISTANT' ? 'ASSISTANT' : 'USER'),
    content: m.content,
    createdAt: m.createdAt,
    modelName: m.modelName,
    promptTokens: m.promptTokens,
    completionTokens: m.completionTokens,
    totalTokens: m.totalTokens,
  }
}

function formatTokenUsage(message: DisplayMessage): string {
  const { promptTokens, completionTokens, totalTokens } = message
  const hasAny = promptTokens != null || completionTokens != null || totalTokens != null
  if (!hasAny) return 'Token usage unavailable'
  const fmt = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString())
  return `Tokens: ${fmt(totalTokens)} | Prompt: ${fmt(promptTokens)} | Completion: ${fmt(completionTokens)}`
}

function Markdown({ content }: { content: string }) {
  return (
    <div className="prose-chat text-sm">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || '')
            const code = String(children).replace(/\n$/, '')
            const inline = !match && !String(children).includes('\n')
            if (inline) {
              return <code className="rounded bg-muted px-1 py-0.5 text-[0.85em]" {...props}>{children}</code>
            }
            return (
              <SyntaxHighlighter style={oneDark} language={match?.[1] || 'text'} PreTag="div" customStyle={{ margin: 0, borderRadius: '0.5rem', fontSize: '0.8rem' }}>
                {code}
              </SyntaxHighlighter>
            )
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  )
}

export function AssistantPage() {
  const { selectedProjectId, selectedProjectIsOrgDefault } = useProjectContext()
  const queryClient = useQueryClient()
  const [conversationId, setConversationId] = useState<string | null>(null)
  const [messages, setMessages] = useState<DisplayMessage[]>([])
  const [question, setQuestion] = useState('')
  const [assistantRole, setAssistantRole] = useState<AssistantRole>('GENERAL')
  const [modelId, setModelId] = useState<string>('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [activeSources, setActiveSources] = useState<RagSourceReference[] | null>(null)
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  const modelsQuery = useQuery({ queryKey: ['ai-models'], queryFn: modelsApi.list, staleTime: 5 * 60_000 })
  const conversationsQuery = useQuery({
    queryKey: ['projects', selectedProjectId, 'conversations'],
    queryFn: () => conversationsApi.list(selectedProjectId!),
    enabled: !!selectedProjectId,
  })

  const selectedConversationQuery = useQuery({
    queryKey: ['projects', selectedProjectId, 'conversations', conversationId],
    queryFn: () => conversationsApi.get(selectedProjectId!, conversationId!),
    enabled: !!selectedProjectId && !!conversationId,
  })

  useEffect(() => {
    if (modelsQuery.data && !modelId) {
      const def = modelsQuery.data.find((m) => m.defaultModel) || modelsQuery.data[0]
      if (def) setModelId(def.id)
    }
  }, [modelsQuery.data, modelId])

  useEffect(() => {
    // reset when project changes
    setConversationId(null)
    setMessages([])
    setPendingQuestion(null)
  }, [selectedProjectId])

  useEffect(() => {
    if (selectedConversationQuery.data) {
      const detail: ConversationDetailResponse = selectedConversationQuery.data
      setMessages((detail.messages || []).map(mapApiMessage))
    }
  }, [selectedConversationQuery.data])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isStreaming])

  const startNewConversation = () => {
    if (isStreaming) return
    setConversationId(null)
    setMessages([])
    setPendingQuestion(null)
  }

  const createConversationMutation = useMutation({
    mutationFn: () => conversationsApi.create(selectedProjectId!, { title: undefined }),
    onSuccess: async (conv) => {
      await queryClient.invalidateQueries({ queryKey: ['projects', selectedProjectId, 'conversations'] })
      setConversationId(conv.id)
      setMessages([])
    },
  })

  const stopStreaming = () => {
    abortRef.current?.abort()
    abortRef.current = null
    setIsStreaming(false)
  }

  const sendQuestion = async (q?: string) => {
    const text = (q ?? question).trim()
    if (!text || !selectedProjectId || isStreaming) return
    if (text.length > 4000) { toast.error('Question cannot exceed 4000 characters.'); return }

    setQuestion('')
    setPendingQuestion(null)
    const userMsg: DisplayMessage = { id: `user-${Date.now()}`, senderType: 'USER', content: text, createdAt: new Date().toISOString() }
    const assistantId = `assistant-${Date.now()}`
    const assistantMsg: DisplayMessage = { id: assistantId, senderType: 'ASSISTANT', content: '', streaming: true, sources: [], grounded: null }
    setMessages((prev) => [...prev, userMsg, assistantMsg])
    setIsStreaming(true)

    const controller = new AbortController()
    abortRef.current = controller
    let terminalEvent: RagStreamEvent['type'] | null = null

    try {
      await streamRagAnswer(
        { projectId: selectedProjectId, organizationWide: selectedProjectIsOrgDefault },
        { question: text, assistantRole, conversationId, modelId: modelId || undefined },
        {
          onEvent: (event: RagStreamEvent) => {
            if (event.conversationId && !conversationId) {
              setConversationId(event.conversationId)
            }
            if (event.type === 'done' || event.type === 'error') {
              terminalEvent = event.type
            }
            setMessages((prev) => prev.map((m) => {
              if (m.id !== assistantId) return m
              if (event.type === 'metadata') {
                return { ...m, grounded: event.grounded ?? m.grounded, sources: event.sources ?? m.sources, retrievedChunkCount: event.retrievedChunkCount ?? m.retrievedChunkCount, modelName: event.selectedModelId ?? m.modelName, assistantRole: (event.selectedRole as AssistantRole | null) ?? m.assistantRole }
              }
              if (event.type === 'token') {
                return { ...m, content: m.content + (event.content || '') }
              }
              if (event.type === 'done') {
                return {
                  ...m,
                  streaming: false,
                  grounded: event.grounded ?? m.grounded,
                  sources: event.sources ?? m.sources,
                  retrievedChunkCount: event.retrievedChunkCount ?? m.retrievedChunkCount,
                  modelName: event.selectedModelId ?? m.modelName,
                  assistantRole: (event.selectedRole as AssistantRole | null) ?? m.assistantRole,
                  promptTokens: event.promptTokens !== undefined ? event.promptTokens : m.promptTokens,
                  completionTokens: event.completionTokens !== undefined ? event.completionTokens : m.completionTokens,
                  totalTokens: event.totalTokens !== undefined ? event.totalTokens : m.totalTokens,
                }
              }
              if (event.type === 'error') {
                return { ...m, streaming: false, error: event.error || 'The AI response could not be completed.', grounded: event.grounded ?? m.grounded, sources: event.sources ?? m.sources, retrievedChunkCount: event.retrievedChunkCount ?? m.retrievedChunkCount }
              }
              return m
            }))
            if (event.type === 'error') {
              toast.error(event.error || 'The AI response could not be completed.')
            }
            if (event.type === 'done' || event.type === 'error') {
              queryClient.invalidateQueries({ queryKey: ['projects', selectedProjectId, 'conversations'] })
              if (event.conversationId) {
                queryClient.invalidateQueries({ queryKey: ['projects', selectedProjectId, 'conversations', event.conversationId] })
              }
            }
          },
        },
        controller.signal,
      )
    } catch (e: unknown) {
      if (e instanceof DOMException && e.name === 'AbortError') {
        setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, streaming: false, error: m.content ? null : 'Generation stopped.' } : m))
      } else if (terminalEvent === 'done') {
        // The answer was already completed; ignore late transport close errors (e.g. incomplete chunked encoding).
        setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, streaming: false } : m))
      } else if (terminalEvent === 'error') {
        // The SSE error event was already surfaced to the user; avoid duplicate notifications.
        setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, streaming: false } : m))
      } else {
        const msg = getApiErrorMessage(e, 'Failed to get a response.')
        setMessages((prev) => prev.map((m) => m.id === assistantId ? { ...m, streaming: false, error: msg } : m))
        toast.error(msg)
      }
    } finally {
      setIsStreaming(false)
      abortRef.current = null
      setPendingQuestion(text)
    }
  }

  const copyMessage = async (content: string) => {
    try { await navigator.clipboard.writeText(content); toast.success('Copied to clipboard.') } catch { toast.error('Could not copy to clipboard.') }
  }

  const canSend = !!selectedProjectId && !isStreaming && question.trim().length > 0

  return (
    <div>
      <PageHeader
        title="AI Knowledge Assistant"
        description="Ask questions grounded in your project’s knowledge documents, with source transparency."
        action={
          selectedProjectId ? (
            <Button variant="outline" onClick={startNewConversation} disabled={isStreaming}><Plus className="mr-2 h-4 w-4" />New conversation</Button>
          ) : undefined
        }
      />

      <div className="p-6">
        {!selectedProjectId ? (
          <ProjectRequired message="Select a project to use the AI Knowledge Assistant. Answers are grounded in that project’s documents." />
        ) : (
          <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)] xl:items-stretch">
            <Card className="flex min-h-[720px] flex-col">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Conversations</CardTitle>
                <CardDescription>Project conversation history.</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 min-h-0 overflow-hidden p-0">
                <ScrollArea className="h-full">
                  <div className="min-w-0 space-y-1 overflow-x-hidden p-3 pt-0">
                    <button onClick={startNewConversation} className={cnBtn(!conversationId)} disabled={isStreaming}>
                      <div className="flex items-center gap-2"><Sparkles className="h-4 w-4" /><span className="font-medium">New conversation</span></div>
                      <p className="mt-1 text-xs text-muted-foreground">Start a fresh question</p>
                    </button>
                    {conversationsQuery.isLoading ? (
                      <LoadingScreen label="Loading conversations..." className="min-h-[180px] py-6" />
                    ) : (conversationsQuery.data ?? []).length === 0 ? (
                      <p className="px-2 py-3 text-sm text-muted-foreground">No conversations yet.</p>
                    ) : (
                      (conversationsQuery.data ?? []).map((c) => (
                        <button key={c.id} onClick={() => !isStreaming && setConversationId(c.id)} className={cnBtn(conversationId === c.id)} disabled={isStreaming}>
                          <p className="block truncate font-medium" title={c.title || 'Untitled conversation'}>{c.title || 'Untitled conversation'}</p>
                          <p className="mt-1 block truncate text-xs text-muted-foreground">{formatDateTime(c.updatedAt)}</p>
                        </button>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            <Card className="flex min-h-[720px] min-w-0 flex-col">
              <CardHeader className="border-b pb-4">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2"><Bot className="h-5 w-5 text-primary" />Assistant workspace</CardTitle>
                    <CardDescription>
                      {conversationId ? 'Continuing an existing conversation.' : 'New conversation. Your first question will create a conversation.'}
                    </CardDescription>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Assistant role</label>
                      <Select value={assistantRole} onValueChange={(v) => setAssistantRole(v as AssistantRole)} disabled={isStreaming}>
                        <SelectTrigger className="h-9 w-full sm:w-[180px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {ROLES.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Model</label>
                      <Select value={modelId} onValueChange={setModelId} disabled={isStreaming || modelsQuery.isLoading}>
                        <SelectTrigger className="h-9 w-full sm:w-[220px]"><SelectValue placeholder={modelsQuery.isLoading ? 'Loading models...' : 'Select model'} /></SelectTrigger>
                        <SelectContent>
                          {(modelsQuery.data ?? []).map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              <span>{m.displayName}{m.defaultModel ? ' (Default)' : ''}</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
                {modelsQuery.data?.find((m) => m.id === modelId)?.description && (
                  <p className="mt-2 text-xs text-muted-foreground">{modelsQuery.data.find((m) => m.id === modelId)?.description}</p>
                )}
              </CardHeader>

              <CardContent className="flex min-h-0 flex-1 flex-col p-0">
                <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
                  {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Bot className="h-7 w-7" /></div>
                      <h3 className="mt-4 text-lg font-semibold">Ask your project knowledge</h3>
                      <p className="mt-2 max-w-md text-sm text-muted-foreground">
                        Ask a question and the assistant will search authorized project documents to provide a grounded answer with source references.
                      </p>
                      <div className="mt-6 grid gap-2 sm:grid-cols-2 text-left w-full max-w-2xl">
                        {[
                          'Summarize the key architecture decisions in this project.',
                          'What authentication mechanism is described in the documents?',
                          'List the main risks and open questions mentioned.',
                          'Explain the deployment or setup process from the docs.',
                        ].map((s) => (
                          <button key={s} onClick={() => setQuestion(s)} className="rounded-lg border p-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground text-left">
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {messages.map((m) => (
                        <div key={m.id} className={m.senderType === 'USER' ? 'flex justify-end' : 'flex justify-start'}>
                          <div className={m.senderType === 'USER' ? 'max-w-[85%] rounded-2xl bg-primary px-4 py-3 text-primary-foreground' : 'max-w-[92%] w-full'}>
                            {m.senderType === 'USER' ? (
                              <p className="whitespace-pre-wrap text-sm">{m.content}</p>
                            ) : (
                              <div className="rounded-2xl border bg-card px-4 py-4 shadow-sm">
                                <div className="mb-3 flex flex-wrap items-center gap-2">
                                  <Badge variant="secondary" className="gap-1"><Bot className="h-3 w-3" />Assistant</Badge>
                                  {m.modelName && <Badge variant="outline">{m.modelName}</Badge>}
                                  {m.assistantRole && <Badge variant="outline">{m.assistantRole.replaceAll('_', ' ')}</Badge>}
                                  {m.grounded === true && <Badge variant="success">Grounded</Badge>}
                                  {m.grounded === false && <Badge variant="warning">Not grounded</Badge>}
                                  {typeof m.retrievedChunkCount === 'number' && <Badge variant="muted">{m.retrievedChunkCount} chunks</Badge>}
                                  {m.streaming && <Badge variant="secondary" className="gap-1"><Loader2 className="h-3 w-3 animate-spin" />Generating</Badge>}
                                </div>

                                {m.content ? <Markdown content={m.content} /> : m.streaming ? <LoadingScreen compact delayMs={150} label="Searching project knowledge..." className="min-h-0 py-2" /> : null}

                                {m.error && (
                                  <div className="mt-3 rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                                    {m.error}
                                  </div>
                                )}

                                {!m.streaming && (m.content || m.error) && (
                                  <div className="mt-4 border-t pt-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                      {m.content && <Button variant="ghost" size="sm" onClick={() => copyMessage(m.content)}><Copy className="mr-2 h-4 w-4" />Copy</Button>}
                                      {m.sources && m.sources.length > 0 && <Button variant="ghost" size="sm" onClick={() => setActiveSources(m.sources || [])}><FileSearch className="mr-2 h-4 w-4" />Sources ({m.sources.length})</Button>}
                                      {m.error && pendingQuestion && <Button variant="ghost" size="sm" onClick={() => sendQuestion(pendingQuestion)}><RotateCcw className="mr-2 h-4 w-4" />Retry</Button>}
                                    </div>
                                    <p className="mt-2 text-[11px] text-muted-foreground">{formatTokenUsage(m)}</p>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                      <div ref={bottomRef} />
                    </div>
                  )}
                </div>

                <div className="border-t p-4">
                  {modelsQuery.isError && <p className="mb-2 text-xs text-destructive">Could not load model catalog. You can still try sending with the default model.</p>}
                  <div className="flex items-end gap-2">
                    <Textarea
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="Ask a question about this project's knowledge..."
                      className="min-h-[88px] resize-y"
                      maxLength={4000}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault()
                          if (canSend) void sendQuestion()
                        }
                      }}
                      disabled={isStreaming}
                    />
                    <div className="flex flex-col gap-2">
                      {isStreaming ? (
                        <Button variant="outline" onClick={stopStreaming} title="Stop generating"><Square className="h-4 w-4" /></Button>
                      ) : (
                        <Button onClick={() => void sendQuestion()} disabled={!canSend} title="Send"><Send className="h-4 w-4" /></Button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span>Press Enter to send, Shift+Enter for a new line. Answers are based on authorized project documents.</span>
                    <span>{question.length}/4000</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      <Dialog open={!!activeSources} onOpenChange={(v) => { if (!v) setActiveSources(null) }}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Sources</DialogTitle>
            <DialogDescription>Document sources used to ground this answer.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {(activeSources ?? []).map((s, idx) => (
              <div key={`${s.sourceId}-${idx}`} className="rounded-lg border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary">{s.sourceId}</Badge>
                  <span className="font-medium">{s.documentTitle}</span>
                </div>
                <div className="mt-2 grid gap-1 text-sm text-muted-foreground sm:grid-cols-2">
                  <p><span className="text-foreground">File:</span> {s.originalFilename}</p>
                  <p><span className="text-foreground">Version:</span> {s.versionNumber}</p>
                  <p><span className="text-foreground">Document ID:</span> <span className="font-mono text-xs">{s.documentId}</span></p>
                  <p><span className="text-foreground">Version ID:</span> <span className="font-mono text-xs">{s.documentVersionId}</span></p>
                  <p><span className="text-foreground">Chunks:</span> {s.chunkIndexes?.length ? s.chunkIndexes.join(', ') : '—'}</p>
                  <p><span className="text-foreground">Relevance:</span> {typeof s.relevanceScore === 'number' ? s.relevanceScore.toFixed(3) : '—'}</p>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function cnBtn(active: boolean) {
  return `block w-full min-w-0 max-w-full overflow-hidden rounded-lg border px-3 py-3 text-left transition-colors ${active ? 'bg-accent border-primary/30' : 'hover:bg-accent/50'} disabled:opacity-60`
}
