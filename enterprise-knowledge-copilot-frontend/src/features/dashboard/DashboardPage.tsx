import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Bot, FileText, FolderKanban, MessageSquareText, Plus, Sparkles, ClipboardList } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/common/EmptyState'
import { useAuth } from '@/contexts/AuthContext'
import { useProjectContext } from '@/contexts/ProjectContext'
import { conversationsApi, healthApi, projectsApi } from '@/services/api'
import { formatDateTime } from '@/lib/utils'

export function DashboardPage() {
  const { user } = useAuth()
  const { selectedProjectId, setSelectedProjectId } = useProjectContext()
  const navigate = useNavigate()

  const projectsQuery = useQuery({ queryKey: ['projects'], queryFn: projectsApi.list })
  const healthQuery = useQuery({ queryKey: ['health'], queryFn: healthApi.get, retry: 0, staleTime: 60_000 })
  const conversationsQuery = useQuery({
    queryKey: ['projects', selectedProjectId, 'conversations'],
    queryFn: () => conversationsApi.list(selectedProjectId!),
    enabled: !!selectedProjectId,
  })

  const projects = projectsQuery.data ?? []
  const recentProjects = projects.slice(0, 5)
  const recentConversations = (conversationsQuery.data ?? []).slice(0, 5)
  const selectedProject = projects.find((p) => p.id === selectedProjectId)

  const quickActions = [
    { title: 'Create Project', description: 'Set up a new knowledge workspace for your team.', icon: Plus, onClick: () => navigate('/projects?create=1'), tone: 'bg-blue-500/10 text-blue-600 dark:text-blue-400' },
    { title: 'Upload Knowledge Document', description: 'Add documents to a project for AI-grounded answers.', icon: FileText, onClick: () => navigate('/documents'), tone: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
    { title: 'Ask Enterprise Knowledge', description: 'Ask questions grounded in your project documents.', icon: Bot, onClick: () => navigate('/assistant'), tone: 'bg-violet-500/10 text-violet-600 dark:text-violet-400' },
    { title: 'Generate Project Summary', description: 'Turn project knowledge into a structured summary.', icon: Sparkles, onClick: () => navigate('/structured-outputs?tab=summary'), tone: 'bg-amber-500/10 text-amber-600 dark:text-amber-400' },
    { title: 'Generate Test Scenarios', description: 'Create test scenarios from project documentation.', icon: ClipboardList, onClick: () => navigate('/structured-outputs?tab=test-scenarios'), tone: 'bg-rose-500/10 text-rose-600 dark:text-rose-400' },
  ]

  return (
    <div>
      <PageHeader
        title="Your organization's knowledge, intelligently connected."
        description="Discover information, collaborate across projects, and turn enterprise documents into actionable intelligence."
        action={
          <div className="flex items-center gap-2">
            {healthQuery.isError ? (
              <Badge variant="warning">API Not Connected</Badge>
            ) : healthQuery.data ? (
              <Badge variant="success" className="gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> API Connected
              </Badge>
            ) : null}
          </div>
        }
      />

      <div className="space-y-6 p-6">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Signed in as</CardDescription>
              <CardTitle className="text-base">{user?.fullName || 'Authenticated user'}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground truncate">{user?.email || 'Session active'}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(user?.roles?.length ? user.roles : ['User']).map((r) => (
                  <Badge key={r} variant="secondary">{r.replace('_', ' ')}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Accessible projects</CardDescription>
              <CardTitle className="text-2xl">{projectsQuery.isLoading ? '—' : projects.length}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">Projects available to your account.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Selected project</CardDescription>
              <CardTitle className="text-base truncate">{selectedProject?.name || 'No project selected'}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground truncate">
                {selectedProject ? `Key: ${selectedProject.projectKey}` : 'Select a project to scope documents and AI.'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Recent conversations</CardDescription>
              <CardTitle className="text-2xl">
                {!selectedProjectId ? '—' : conversationsQuery.isLoading ? '—' : (conversationsQuery.data?.length ?? 0)}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {selectedProjectId ? 'Conversations in the selected project.' : 'Select a project to view conversations.'}
              </p>
            </CardContent>
          </Card>
        </div>

        <div>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold tracking-tight">Quick actions</h2>
              <p className="text-sm text-muted-foreground">Common workflows across your knowledge workspace.</p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            {quickActions.map((action) => {
              const Icon = action.icon
              return (
                <button
                  key={action.title}
                  onClick={action.onClick}
                  className="group rounded-xl border bg-card p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${action.tone}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 font-semibold text-foreground">{action.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{action.description}</p>
                  <div className="mt-4 inline-flex items-center text-sm font-medium text-primary">
                    Open <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid gap-6 xl:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div>
                <CardTitle>Projects</CardTitle>
                <CardDescription>Workspaces you can access.</CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild><Link to="/projects">View all</Link></Button>
            </CardHeader>
            <CardContent>
              {projectsQuery.isLoading ? (
                <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
              ) : projectsQuery.isError ? (
                <div className="rounded-md border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">Failed to load projects. Please refresh.</div>
              ) : recentProjects.length === 0 ? (
                <EmptyState icon={FolderKanban} title="No projects yet" description="Create a project to start organizing documents, conversations, and AI workflows." action={<Button asChild><Link to="/projects?create=1">Create project</Link></Button>} />
              ) : (
                <div className="space-y-2">
                  {recentProjects.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => { setSelectedProjectId(p.id, !!p.organizationDefault); navigate(`/projects/${p.id}`) }}
                      className="flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors hover:bg-accent/50"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate font-medium">{p.name}</p>
                          <Badge variant="outline" className="shrink-0">{p.projectKey}</Badge>
                        </div>
                        <p className="mt-0.5 truncate text-sm text-muted-foreground">{p.description || 'No description'}</p>
                      </div>
                      <Badge variant={p.status === 'ACTIVE' ? 'success' : 'secondary'} className="ml-3 shrink-0">{p.status}</Badge>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div>
                <CardTitle>Recent conversations</CardTitle>
                <CardDescription>
                  {selectedProject ? `Latest conversations in ${selectedProject.name}.` : 'Select a project to see recent conversations.'}
                </CardDescription>
              </div>
              <Button variant="outline" size="sm" asChild><Link to="/conversations">Open</Link></Button>
            </CardHeader>
            <CardContent>
              {!selectedProjectId ? (
                <EmptyState icon={MessageSquareText} title="No project selected" description="Select a project from the sidebar to load its recent conversations." action={<Button variant="outline" asChild><Link to="/projects">Choose a project</Link></Button>} />
              ) : conversationsQuery.isLoading ? (
                <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}</div>
              ) : conversationsQuery.isError ? (
                <div className="rounded-md border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">Failed to load conversations for this project.</div>
              ) : recentConversations.length === 0 ? (
                <EmptyState icon={MessageSquareText} title="No conversations yet" description="Start a conversation in the AI Knowledge Assistant to see it here." action={<Button asChild><Link to="/assistant">Open Assistant</Link></Button>} />
              ) : (
                <div className="space-y-2">
                  {recentConversations.map((c) => (
                    <button key={c.id} onClick={() => navigate(`/conversations?conversationId=${encodeURIComponent(c.id)}`)} className="flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors hover:bg-accent/50">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{c.title || 'Untitled conversation'}</p>
                        <p className="mt-0.5 text-sm text-muted-foreground">Updated {formatDateTime(c.updatedAt)}</p>
                      </div>
                      <Badge variant={c.status === 'ACTIVE' ? 'secondary' : 'outline'} className="ml-3">{c.status}</Badge>
                    </button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
