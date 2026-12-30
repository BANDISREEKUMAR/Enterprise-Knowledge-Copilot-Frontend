import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Copy, Link2, MessageSquareText, Plus, Share2, Trash2, XCircle } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ProjectRequired } from '@/components/common/ProjectRequired'
import { EmptyState } from '@/components/common/EmptyState'
import { LoadingScreen } from '@/components/common/LoadingScreen'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import { ScrollArea } from '@/components/ui/scroll-area'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { useProjectContext } from '@/contexts/ProjectContext'
import { conversationsApi } from '@/services/api'
import { getApiErrorMessage } from '@/services/api-client'
import { formatDateTime } from '@/lib/utils'
import { toast } from 'sonner'
import type { ConversationDetailResponse } from '@/types/conversation.types'

export function ConversationsPage() {
  const { selectedProjectId } = useProjectContext()
  const queryClient = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const selectedId = searchParams.get('conversationId')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [shareTarget, setShareTarget] = useState<string | null>(null)
  const [expiresInHours, setExpiresInHours] = useState('24')
  const [shareUrl, setShareUrl] = useState<string | null>(null)
  const [shareExpiresAt, setShareExpiresAt] = useState<string | null>(null)
  const [shareStatus, setShareStatus] = useState<'idle' | 'loading' | 'active' | 'revoked' | 'error'>('idle')
  const [shareError, setShareError] = useState<string | null>(null)
  const [confirmRevoke, setConfirmRevoke] = useState(false)

  const listQuery = useQuery({
    queryKey: ['projects', selectedProjectId, 'conversations'],
    queryFn: () => conversationsApi.list(selectedProjectId!),
    enabled: !!selectedProjectId,
  })

  const detailQuery = useQuery({
    queryKey: ['projects', selectedProjectId, 'conversations', selectedId],
    queryFn: () => conversationsApi.get(selectedProjectId!, selectedId!),
    enabled: !!selectedProjectId && !!selectedId,
  })

  useEffect(() => {
    // clear selection when project changes
    // keep if same project; simple approach: if selectedId not in list after load, clear
    if (!selectedProjectId) return
  }, [selectedProjectId])

  const createMutation = useMutation({
    mutationFn: () => conversationsApi.create(selectedProjectId!, {}),
    onSuccess: async (conv) => {
      await queryClient.invalidateQueries({ queryKey: ['projects', selectedProjectId, 'conversations'] })
      setSearchParams({ conversationId: conv.id })
      toast.success('Conversation created.')
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Failed to create conversation.')),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => conversationsApi.delete(selectedProjectId!, id),
    onSuccess: async (_, id) => {
      await queryClient.invalidateQueries({ queryKey: ['projects', selectedProjectId, 'conversations'] })
      if (selectedId === id) setSearchParams({})
      setDeleteId(null)
      toast.success('Conversation deleted.')
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Failed to delete conversation.')),
  })

  const shareMutation = useMutation({
    mutationFn: ({ conversationId, hours }: { conversationId: string; hours: number }) =>
      conversationsApi.createShare(selectedProjectId!, conversationId, { expiresInHours: hours }),
    onSuccess: (res) => {
      setShareUrl(res.shareUrl)
      setShareExpiresAt(res.expiresAt)
      setShareStatus('active')
      setShareError(null)
    },
    onError: (e) => {
      setShareStatus('error')
      setShareError(getApiErrorMessage(e, 'Failed to load share link.'))
      toast.error(getApiErrorMessage(e, 'Failed to load share link.'))
    },
  })

  const revokeMutation = useMutation({
    mutationFn: (id: string) => conversationsApi.revokeShare(selectedProjectId!, id),
    onSuccess: () => {
      toast.success('Share link revoked.')
      setShareUrl(null)
      setShareExpiresAt(null)
      setShareStatus('revoked')
      setShareError(null)
      setConfirmRevoke(false)
    },
    onError: (e) => {
      toast.error(getApiErrorMessage(e, 'Failed to revoke share link.'))
    },
  })

  const openShareDialog = (conversationId: string) => {
    if (shareMutation.isPending) return
    setShareTarget(conversationId)
    setShareUrl(null)
    setShareExpiresAt(null)
    setShareError(null)
    setShareStatus('loading')
    setConfirmRevoke(false)
    const hours = Number(expiresInHours)
    const safeHours = Number.isFinite(hours) && hours >= 1 && hours <= 720 ? hours : 24
    shareMutation.mutate({ conversationId, hours: safeHours })
  }

  const conversations = listQuery.data ?? []
  const detail = detailQuery.data

  const openConversation = (id: string) => setSearchParams({ conversationId: id })

  return (
    <div>
      <PageHeader
        title="Conversations"
        description="Review project conversations and manage sharing."
        action={selectedProjectId ? <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending}><Plus className="mr-2 h-4 w-4" />New conversation</Button> : undefined}
      />
      <div className="p-6">
        {!selectedProjectId ? (
          <ProjectRequired message="Select a project to view its conversations." />
        ) : (
          <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Project conversations</CardTitle>
                <CardDescription>{conversations.length} conversation{conversations.length === 1 ? '' : 's'}</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                {listQuery.isLoading ? (
                  <LoadingScreen label="Loading conversations..." className="min-h-[240px] py-8" />
                ) : listQuery.isError ? (
                  <div className="p-4 text-sm text-destructive">{getApiErrorMessage(listQuery.error, 'Failed to load conversations.')}</div>
                ) : conversations.length === 0 ? (
                  <div className="p-4"><EmptyState icon={MessageSquareText} title="No conversations" description="Create a conversation or start one from the AI Knowledge Assistant." /></div>
                ) : (
                  <ScrollArea className="h-[620px]">
                    <div className="space-y-1 p-3 pt-0">
                      {conversations.map((c) => (
                        <button key={c.id} onClick={() => openConversation(c.id)} className={`block w-full min-w-0 max-w-full overflow-hidden rounded-lg border p-3 text-left hover:bg-accent/50 ${selectedId === c.id ? 'bg-accent border-primary/30' : ''}`}>
                          <div className="flex min-w-0 items-start justify-between gap-2">
                            <p className="min-w-0 flex-1 truncate font-medium" title={c.title || 'Untitled conversation'}>{c.title || 'Untitled conversation'}</p>
                            <Badge variant={c.status === 'ACTIVE' ? 'secondary' : 'outline'} className="shrink-0">{c.status}</Badge>
                          </div>
                          <p className="mt-1 truncate text-xs text-muted-foreground">Updated {formatDateTime(c.updatedAt)}</p>
                        </button>
                      ))}
                    </div>
                  </ScrollArea>
                )}
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader className="border-b">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <CardTitle className="text-base">{detail?.title || 'Conversation details'}</CardTitle>
                    <CardDescription>
                      {detail ? `Created ${formatDateTime(detail.createdAt)} • Updated ${formatDateTime(detail.updatedAt)}` : 'Select a conversation to view messages.'}
                    </CardDescription>
                  </div>
                  {selectedId && (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => openShareDialog(selectedId)} disabled={shareMutation.isPending && shareTarget === selectedId}><Share2 className="mr-2 h-4 w-4" />Share</Button>
                      <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDeleteId(selectedId)}><Trash2 className="mr-2 h-4 w-4" />Delete</Button>
                    </div>
                  )}
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {!selectedId ? (
                  <div className="p-6"><EmptyState icon={MessageSquareText} title="No conversation selected" description="Choose a conversation from the list to view its messages." /></div>
                ) : detailQuery.isLoading ? (
                  <LoadingScreen label="Loading conversation..." className="min-h-[240px] py-8" />
                ) : detailQuery.isError ? (
                  <div className="p-6 text-sm text-destructive">{getApiErrorMessage(detailQuery.error, 'Failed to load conversation.')}</div>
                ) : detail ? (
                  <ConversationMessages detail={detail} />
                ) : null}
              </CardContent>
            </Card>
          </div>
        )}
      </div>

      <Dialog open={!!shareTarget} onOpenChange={(v) => { if (!v) { setShareTarget(null); setShareUrl(null); setShareExpiresAt(null); setShareStatus('idle'); setShareError(null); setConfirmRevoke(false) } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share conversation</DialogTitle>
            <DialogDescription>Manage a share link for this conversation. The backend currently requires authentication to access shared links.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {shareStatus === 'loading' && (
              <div className="rounded-md border bg-muted/30 p-4 text-sm text-muted-foreground">Loading share link...</div>
            )}

            {shareStatus === 'error' && (
              <div className="rounded-md border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
                {shareError || 'Could not load the share link.'}
              </div>
            )}

            {shareStatus === 'active' && shareUrl && (
              <div className="space-y-3 rounded-md border bg-muted/30 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium">Share link</p>
                  <Badge variant="success">Active</Badge>
                </div>
                <div className="flex gap-2">
                  <Input readOnly value={shareUrl} aria-label="Share link URL" />
                  <Button variant="outline" onClick={async () => { try { await navigator.clipboard.writeText(shareUrl); toast.success('Link copied.') } catch { toast.error('Could not copy the link.') } }}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
                {shareExpiresAt && <p className="text-xs text-muted-foreground">Expires: {formatDateTime(shareExpiresAt)}</p>}
                <p className="text-xs text-muted-foreground">This conversation can have one active share link at a time.</p>
              </div>
            )}

            {shareStatus === 'revoked' && (
              <div className="rounded-md border bg-muted/30 p-4 text-sm">
                <p className="font-medium">Share link revoked</p>
                <p className="mt-1 text-muted-foreground">The previous link is no longer active. You can create a new link if you need to share this conversation again.</p>
              </div>
            )}

            {(shareStatus === 'revoked' || shareStatus === 'error') && (
              <div className="space-y-2">
                <Label htmlFor="expires">Expires in (hours)</Label>
                <Input id="expires" type="number" min={1} max={720} value={expiresInHours} onChange={(e) => setExpiresInHours(e.target.value)} />
                <p className="text-xs text-muted-foreground">Allowed range: 1 to 720 hours.</p>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            {shareTarget && shareStatus === 'active' && (
              <Button variant="outline" onClick={() => setConfirmRevoke(true)} disabled={revokeMutation.isPending || shareMutation.isPending}>
                <XCircle className="mr-2 h-4 w-4" />{revokeMutation.isPending ? 'Revoking...' : 'Revoke link'}
              </Button>
            )}
            {(shareStatus === 'revoked' || shareStatus === 'error') && shareTarget && (
              <Button
                onClick={() => {
                  const n = Number(expiresInHours)
                  if (!Number.isFinite(n) || n < 1 || n > 720) { toast.error('Enter a value between 1 and 720.'); return }
                  setShareStatus('loading')
                  shareMutation.mutate({ conversationId: shareTarget, hours: n })
                }}
                disabled={shareMutation.isPending}
              >
                <Link2 className="mr-2 h-4 w-4" />{shareMutation.isPending ? 'Creating...' : 'Create share link'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmRevoke} onOpenChange={setConfirmRevoke}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke share link</AlertDialogTitle>
            <AlertDialogDescription>This will revoke the active share link for this conversation. Anyone with the link will no longer be able to access it.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revokeMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => shareTarget && revokeMutation.mutate(shareTarget)}
              disabled={revokeMutation.isPending || !shareTarget}
            >
              {revokeMutation.isPending ? 'Revoking...' : 'Revoke link'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!deleteId} onOpenChange={(v) => { if (!v) setDeleteId(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete conversation</AlertDialogTitle>
            <AlertDialogDescription>This will permanently delete the conversation and its messages.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleteId && deleteMutation.mutate(deleteId)} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function ConversationMessages({ detail }: { detail: ConversationDetailResponse }) {
  if (!detail.messages?.length) {
    return <div className="p-6"><EmptyState icon={MessageSquareText} title="No messages" description="This conversation has no messages yet." /></div>
  }
  return (
    <ScrollArea className="h-[620px]">
      <div className="space-y-4 p-6">
        {detail.messages.map((m) => (
          <div key={m.id} className={`flex ${m.senderType === 'USER' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${m.senderType === 'USER' ? 'bg-primary text-primary-foreground' : 'border bg-card'}`}>
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs opacity-80">
                <span className="font-medium">{m.senderType === 'USER' ? 'You' : 'Assistant'}</span>
                {m.modelName && <span>• {m.modelName}</span>}
                <span>• {formatDateTime(m.createdAt)}</span>
              </div>
              <div className="whitespace-pre-wrap text-sm leading-6">{m.content}</div>
              {m.senderType === 'ASSISTANT' && (() => {
                const hasAny = m.promptTokens != null || m.completionTokens != null || m.totalTokens != null
                const fmt = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString())
                return (
                  <p className="mt-2 text-[11px] opacity-70">
                    {hasAny
                      ? `Tokens: ${fmt(m.totalTokens)} | Prompt: ${fmt(m.promptTokens)} | Completion: ${fmt(m.completionTokens)}`
                      : 'Token usage unavailable'}
                  </p>
                )
              })()}
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  )
}
