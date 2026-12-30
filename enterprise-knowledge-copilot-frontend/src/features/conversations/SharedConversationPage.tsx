import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { conversationsApi } from '@/services/api'
import { getApiErrorMessage } from '@/services/api-client'
import { formatDateTime } from '@/lib/utils'

export function SharedConversationPage() {
  const { token } = useParams<{ token: string }>()
  const query = useQuery({
    queryKey: ['shared-conversation', token],
    queryFn: () => conversationsApi.getShared(token!),
    enabled: !!token,
    retry: 0,
  })

  return (
    <div>
      <PageHeader
        title="Shared Conversation"
        description="Read-only view of a shared conversation."
        action={<Button variant="outline" asChild><Link to="/conversations"><ArrowLeft className="mr-2 h-4 w-4" />Back to conversations</Link></Button>}
      />
      <div className="p-6 space-y-4">
        <div className="rounded-md border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
          This shared link is accessed through the authenticated application. The backend currently requires authentication for shared conversation access.
        </div>

        {query.isLoading ? (
          <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : query.isError ? (
          <Card><CardContent className="p-6 text-sm text-destructive">{getApiErrorMessage(query.error, 'Could not load the shared conversation. The link may be invalid, expired, revoked, or you may not have access.')}</CardContent></Card>
        ) : query.data ? (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base">{query.data.title || 'Shared conversation'}</CardTitle>
                <Badge variant="secondary">{query.data.status}</Badge>
              </div>
              <CardDescription>
                Project: {query.data.projectName} • Created {formatDateTime(query.data.createdAt)} • Updated {formatDateTime(query.data.updatedAt)}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {!query.data.messages?.length ? (
                <p className="text-sm text-muted-foreground">No messages in this conversation.</p>
              ) : (
                <div className="space-y-4">
                  {query.data.messages.map((m) => (
                    <div key={m.id} className={`flex ${m.senderType === 'USER' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[85%] rounded-2xl px-4 py-3 ${m.senderType === 'USER' ? 'bg-primary text-primary-foreground' : 'border bg-card'}`}>
                        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs opacity-80">
                          <span className="font-medium">{m.senderType === 'USER' ? 'User' : 'Assistant'}</span>
                          {m.modelName && <span>• {m.modelName}</span>}
                          <span>• {formatDateTime(m.createdAt)}</span>
                        </div>
                        <div className="whitespace-pre-wrap text-sm leading-6">{m.content}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  )
}
