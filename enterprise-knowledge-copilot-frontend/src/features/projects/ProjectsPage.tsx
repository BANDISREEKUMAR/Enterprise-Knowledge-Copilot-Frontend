import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { FolderKanban, Plus, Search } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { projectsApi } from '@/services/api'
import { getApiErrorMessage, getValidationErrors } from '@/services/api-client'
import { useProjectContext } from '@/contexts/ProjectContext'
import { useAuth } from '@/contexts/AuthContext'
import { formatDateTime } from '@/lib/utils'
import { toast } from 'sonner'

const schema = z.object({
  name: z.string().min(1, 'Project name is required').max(150, 'Name must be at most 150 characters'),
  projectKey: z.string().min(1, 'Project key is required').max(50, 'Project key must be at most 50 characters'),
  description: z.string().optional(),
})
type FormValues = z.infer<typeof schema>

const orgDefaultSchema = z.object({
  name: z.string().min(1, 'Name is required').max(150, 'Name must be at most 150 characters'),
  description: z.string().optional(),
})
type OrgDefaultValues = z.infer<typeof orgDefaultSchema>

export function ProjectsPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { setSelectedProjectId } = useProjectContext()
  const { isPlatformAdmin } = useAuth()
  const [open, setOpen] = useState(searchParams.get('create') === '1')
  const [search, setSearch] = useState('')
  const [orgDefaultOpen, setOrgDefaultOpen] = useState(false)

  const { data, isLoading, isError, error } = useQuery({ queryKey: ['projects'], queryFn: projectsApi.list })
  const orgDefaultQuery = useQuery({
    queryKey: ['projects', 'organization-default'],
    queryFn: projectsApi.getOrganizationDefault,
    enabled: true,
    retry: false,
  })

  useEffect(() => {
    if (searchParams.get('create') === '1') setOpen(true)
  }, [searchParams])

  const form = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { name: '', projectKey: '', description: '' } })

  const createMutation = useMutation({
    mutationFn: projectsApi.create,
    onSuccess: async (project) => {
      await queryClient.invalidateQueries({ queryKey: ['projects'] })
      toast.success('Project created.')
      setOpen(false)
      form.reset()
      setSearchParams((p) => { p.delete('create'); return p }, { replace: true })
      setSelectedProjectId(project.id, !!project.organizationDefault)
      navigate(`/projects/${project.id}`)
    },
    onError: (e) => {
      const v = getValidationErrors(e)
      let mapped = false
      for (const [field, message] of Object.entries(v)) {
        if (field in form.getValues()) { form.setError(field as keyof FormValues, { type: 'server', message }); mapped = true }
      }
      toast.error(mapped ? 'Please correct the highlighted fields.' : getApiErrorMessage(e, 'Failed to create project.'))
    },
  })

  const orgDefaultForm = useForm<OrgDefaultValues>({
    resolver: zodResolver(orgDefaultSchema),
    defaultValues: { name: 'Organization Knowledge', description: '' },
  })

  const saveOrgDefaultMutation = useMutation({
    mutationFn: async (values: OrgDefaultValues) => {
      const payload = { name: values.name.trim(), description: values.description?.trim() || undefined }
      return orgDefaultQuery.data
        ? projectsApi.updateOrganizationDefault(payload)
        : projectsApi.initializeOrganizationDefault(payload)
    },
    onSuccess: async (project) => {
      await queryClient.invalidateQueries({ queryKey: ['projects'] })
      await queryClient.invalidateQueries({ queryKey: ['projects', 'organization-default'] })
      toast.success(orgDefaultQuery.data ? 'Organization default project updated.' : 'Organization default project initialized.')
      setOrgDefaultOpen(false)
      setSelectedProjectId(project.id, true)
    },
    onError: (e) => {
      const v = getValidationErrors(e)
      let mapped = false
      for (const [field, message] of Object.entries(v)) {
        if (field in orgDefaultForm.getValues()) { orgDefaultForm.setError(field as keyof OrgDefaultValues, { type: 'server', message }); mapped = true }
      }
      toast.error(mapped ? 'Please correct the highlighted fields.' : getApiErrorMessage(e, 'Failed to save organization default project.'))
    },
  })

  const projects = useMemo(() => {
    const list = data ?? []
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter((p) => [p.name, p.projectKey, p.description || '', p.status].some((v) => v.toLowerCase().includes(q)))
  }, [data, search])

  return (
    <div>
      <PageHeader
        title="Projects"
        description="Manage project workspaces, members, documents, and AI workflows."
        action={
          <div className="flex items-center gap-2">
            {isPlatformAdmin && (
              <Dialog open={orgDefaultOpen} onOpenChange={(v) => {
                setOrgDefaultOpen(v)
                if (v) {
                  const existing = orgDefaultQuery.data
                  orgDefaultForm.reset({ name: existing?.name || 'Organization Knowledge', description: existing?.description || '' })
                }
              }}>
                <DialogTrigger asChild>
                  <Button variant="outline">{orgDefaultQuery.data ? 'Organization default' : 'Initialize org default'}</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{orgDefaultQuery.data ? 'Update organization default project' : 'Initialize organization default project'}</DialogTitle>
                    <DialogDescription>
                      The organization-wide project is accessible to all authenticated employees. Only platform administrators can configure it.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={orgDefaultForm.handleSubmit((values) => saveOrgDefaultMutation.mutate(values))} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="orgDefaultName">Name</Label>
                      <Input id="orgDefaultName" {...orgDefaultForm.register('name')} />
                      {orgDefaultForm.formState.errors.name && <p className="text-xs text-destructive">{orgDefaultForm.formState.errors.name.message}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="orgDefaultDescription">Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
                      <Textarea id="orgDefaultDescription" {...orgDefaultForm.register('description')} />
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setOrgDefaultOpen(false)}>Cancel</Button>
                      <Button type="submit" disabled={saveOrgDefaultMutation.isPending}>
                        {saveOrgDefaultMutation.isPending ? 'Saving...' : orgDefaultQuery.data ? 'Save changes' : 'Initialize project'}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setSearchParams((p) => { p.delete('create'); return p }, { replace: true }) } }}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" />New project</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create project</DialogTitle>
                <DialogDescription>Create a new workspace for documents, conversations, and AI-powered knowledge.</DialogDescription>
              </DialogHeader>
              <form onSubmit={form.handleSubmit((values) => createMutation.mutate({ name: values.name.trim(), projectKey: values.projectKey.trim(), description: values.description?.trim() || undefined }))} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Project name</Label>
                  <Input id="name" placeholder="Enterprise Transformation" {...form.register('name')} />
                  {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="projectKey">Project key</Label>
                  <Input id="projectKey" placeholder="ENT-TRANS" {...form.register('projectKey')} />
                  {form.formState.errors.projectKey && <p className="text-xs text-destructive">{form.formState.errors.projectKey.message}</p>}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
                  <Textarea id="description" placeholder="What is this project workspace for?" {...form.register('description')} />
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit" disabled={createMutation.isPending}>{createMutation.isPending ? 'Creating...' : 'Create project'}</Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
          </div>
        }
      />

      <div className="p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-9" placeholder="Search projects..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <p className="text-sm text-muted-foreground">{projects.length} project{projects.length === 1 ? '' : 's'}</p>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-40 w-full rounded-xl" />)}</div>
        ) : isError ? (
          <Card><CardContent className="p-6 text-sm text-destructive">{getApiErrorMessage(error, 'Failed to load projects.')}</CardContent></Card>
        ) : projects.length === 0 ? (
          <EmptyState icon={FolderKanban} title={search ? 'No matching projects' : 'No projects yet'} description={search ? 'Try a different search term.' : 'Create your first project to organize documents, members, and AI-powered knowledge workflows.'} action={!search ? <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-2" />Create project</Button> : undefined} />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => (
              <Card key={project.id} className="group transition-shadow hover:shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="truncate text-base">{project.name}</CardTitle>
                      <CardDescription className="mt-1 flex items-center gap-2">
                        <span className="font-mono text-xs">{project.projectKey}</span>
                        {project.organizationDefault && <Badge variant="outline">Organization-wide</Badge>}
                      </CardDescription>
                    </div>
                    <Badge variant={project.status === 'ACTIVE' ? 'success' : 'secondary'}>{project.status}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-muted-foreground line-clamp-2 min-h-[2.5rem]">{project.description || 'No description provided.'}</p>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground">Created {formatDateTime(project.createdAt)}</span>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => { setSelectedProjectId(project.id, !!project.organizationDefault); navigate(`/projects/${project.id}`) }}>Open</Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
