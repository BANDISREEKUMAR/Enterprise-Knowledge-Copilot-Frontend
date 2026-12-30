import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { ArrowLeft, Bot, FileText, FlaskConical, MessageSquareText, Boxes, UserPlus, Users, Trash2 } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { LoadingScreen } from '@/components/common/LoadingScreen'
import { EmptyState } from '@/components/common/EmptyState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { projectsApi } from '@/services/api'
import { getApiErrorMessage, getValidationErrors } from '@/services/api-client'
import { useProjectContext } from '@/contexts/ProjectContext'
import { useAuth } from '@/contexts/AuthContext'
import { formatDateTime } from '@/lib/utils'
import { toast } from 'sonner'
import type { ProjectMemberResponse, ProjectRole, MembershipStatus } from '@/types/project.types'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'

const addSchema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
  projectRole: z.enum(['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']),
})
type AddValues = z.infer<typeof addSchema>

const roles: ProjectRole[] = ['OWNER', 'ADMIN', 'MEMBER', 'VIEWER']
const statuses: MembershipStatus[] = ['ACTIVE', 'INACTIVE']

export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { setSelectedProjectId } = useProjectContext()
  const { user } = useAuth()
  const [addOpen, setAddOpen] = useState(false)
  const [editMember, setEditMember] = useState<ProjectMemberResponse | null>(null)
  const [removeMemberTarget, setRemoveMemberTarget] = useState<ProjectMemberResponse | null>(null)
  const [deleteProjectOpen, setDeleteProjectOpen] = useState(false)

  const projectQuery = useQuery({ queryKey: ['projects', projectId], queryFn: () => projectsApi.get(projectId!), enabled: !!projectId })
  const membersQuery = useQuery({ queryKey: ['projects', projectId, 'members'], queryFn: () => projectsApi.listMembers(projectId!), enabled: !!projectId })

  // Keep global project context synchronized with the opened workspace route.
  useEffect(() => {
    if (projectQuery.data?.id) {
      setSelectedProjectId(projectQuery.data.id, !!projectQuery.data.organizationDefault)
    }
  }, [projectQuery.data?.id, projectQuery.data?.organizationDefault, setSelectedProjectId])

  const addForm = useForm<AddValues>({ resolver: zodResolver(addSchema), defaultValues: { email: '', projectRole: 'MEMBER' } })

  const addMutation = useMutation({
    mutationFn: (values: AddValues) => projectsApi.addMember(projectId!, values),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'members'] })
      toast.success('Member added.')
      addForm.reset({ email: '', projectRole: 'MEMBER' })
      setAddOpen(false)
    },
    onError: (e) => {
      const v = getValidationErrors(e)
      let mapped = false
      for (const [field, message] of Object.entries(v)) {
        if (field in addForm.getValues()) { addForm.setError(field as keyof AddValues, { type: 'server', message }); mapped = true }
      }
      toast.error(mapped ? 'Please correct the highlighted fields.' : getApiErrorMessage(e, 'Failed to add member.'))
    },
  })

  const updateMutation = useMutation({
    mutationFn: (payload: { membershipId: string; projectRole: ProjectRole; membershipStatus: MembershipStatus }) =>
      projectsApi.updateMember(projectId!, payload.membershipId, { projectRole: payload.projectRole, membershipStatus: payload.membershipStatus }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'members'] })
      toast.success('Membership updated.')
      setEditMember(null)
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Failed to update membership.')),
  })

  const removeMemberMutation = useMutation({
    mutationFn: (membershipId: string) => projectsApi.removeMember(projectId!, membershipId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'members'] })
      toast.success('Member removed.')
      setRemoveMemberTarget(null)
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Failed to remove member.')),
  })

  const deleteProjectMutation = useMutation({
    mutationFn: () => projectsApi.delete(projectId!),
    onSuccess: async (res) => {
      await queryClient.invalidateQueries({ queryKey: ['projects'] })
      await queryClient.invalidateQueries({ queryKey: ['projects', 'organization-default'] })
      toast.success('Project deletion accepted. Cleanup is in progress.')
      setDeleteProjectOpen(false)
      setSelectedProjectId(null)
      navigate('/projects')
      return res
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Failed to delete project.')),
  })

  if (!projectId) return <div className="p-6">Missing project ID.</div>
  if (projectQuery.isLoading) return <LoadingScreen label="Loading project..." />
  if (projectQuery.isError || !projectQuery.data) {
    return (
      <div className="p-6">
        <Card><CardContent className="p-6">
          <p className="text-sm text-destructive">{getApiErrorMessage(projectQuery.error, 'Project not found or you do not have access.')}</p>
          <Button variant="outline" className="mt-4" onClick={() => navigate('/projects')}><ArrowLeft className="mr-2 h-4 w-4" />Back to projects</Button>
        </CardContent></Card>
      </div>
    )
  }

  const project = projectQuery.data
  const members = membersQuery.data ?? []
  const currentMember = members.find((m) => m.userId === user?.userId)
  const canManageMembers = !project.organizationDefault && (currentMember?.projectRole === 'OWNER' || currentMember?.projectRole === 'ADMIN')
  const canDeleteProject = !project.organizationDefault && currentMember?.projectRole === 'OWNER'

  const workspaceLinks = [
    { label: 'Knowledge Documents', description: 'Upload and manage project documents.', icon: FileText, to: '/documents' },
    { label: 'AI Knowledge Assistant', description: 'Ask grounded questions from project knowledge.', icon: Bot, to: '/assistant' },
    { label: 'Conversations', description: 'Review and manage project conversations.', icon: MessageSquareText, to: '/conversations' },
    { label: 'Structured AI Outputs', description: 'Generate summaries, reports, and action items.', icon: Boxes, to: '/structured-outputs' },
    { label: 'RAG Evaluations', description: 'Evaluate retrieval and answer quality.', icon: FlaskConical, to: '/evaluations' },
  ]

  return (
    <div>
      <PageHeader
        title={project.name}
        description={project.description || 'Project workspace'}
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/projects')}><ArrowLeft className="mr-2 h-4 w-4" />Projects</Button>
            {canDeleteProject && (
              <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setDeleteProjectOpen(true)}>
                <Trash2 className="mr-2 h-4 w-4" />Delete project
              </Button>
            )}
            <Button onClick={() => { setSelectedProjectId(project.id, !!project.organizationDefault); navigate('/documents') }}>Open workspace</Button>
          </div>
        }
      />

      <div className="space-y-6 p-6">
        {project.organizationDefault && (
          <div className="flex items-center gap-2">
            <Badge variant="secondary">Organization-wide default project</Badge>
            <span className="text-sm text-muted-foreground">Accessible to all authenticated employees.</span>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader className="pb-2"><CardDescription>Project key</CardDescription><CardTitle className="font-mono text-base">{project.projectKey}</CardTitle></CardHeader>
            <CardContent><Badge variant={project.status === 'ACTIVE' ? 'success' : 'secondary'}>{project.status}</Badge></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardDescription>Created</CardDescription><CardTitle className="text-base">{formatDateTime(project.createdAt)}</CardTitle></CardHeader>
            <CardContent><p className="text-sm text-muted-foreground">Project ID: <span className="font-mono text-xs">{project.id}</span></p></CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardDescription>Members</CardDescription><CardTitle className="text-2xl">{membersQuery.isLoading ? '—' : members.length}</CardTitle></CardHeader>
            <CardContent><p className="text-sm text-muted-foreground">People with access to this project.</p></CardContent>
          </Card>
        </div>

        <div>
          <h2 className="text-lg font-semibold tracking-tight">Project workspaces</h2>
          <p className="text-sm text-muted-foreground">Use the selected project context to work across knowledge and AI features.</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            {workspaceLinks.map((item) => {
              const Icon = item.icon
              return (
                <button key={item.label} onClick={() => { setSelectedProjectId(project.id, !!project.organizationDefault); navigate(item.to) }} className="rounded-xl border bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-md">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-4 w-4" /></div>
                  <p className="mt-3 font-medium">{item.label}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{item.description}</p>
                </button>
              )
            })}
          </div>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2"><Users className="h-5 w-5" />Members</CardTitle>
              <CardDescription>
                {project.organizationDefault
                  ? 'The organization-wide default project is accessible to all authenticated employees without individual memberships.'
                  : 'Manage who can access this project and their role.'}
              </CardDescription>
            </div>
            {canManageMembers && (
              <Dialog open={addOpen} onOpenChange={setAddOpen}>
                <DialogTrigger asChild><Button size="sm"><UserPlus className="mr-2 h-4 w-4" />Add member</Button></DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add project member</DialogTitle>
                    <DialogDescription>Add an existing user to this project by email.</DialogDescription>
                  </DialogHeader>
                  <form onSubmit={addForm.handleSubmit((v) => addMutation.mutate(v))} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="memberEmail">Email</Label>
                      <Input id="memberEmail" type="email" placeholder="employee@company.com" {...addForm.register('email')} />
                      {addForm.formState.errors.email && <p className="text-xs text-destructive">{addForm.formState.errors.email.message}</p>}
                    </div>
                    <div className="space-y-2">
                      <Label>Project role</Label>
                      <Select value={addForm.watch('projectRole')} onValueChange={(v) => addForm.setValue('projectRole', v as ProjectRole)}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {roles.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
                      <Button type="submit" disabled={addMutation.isPending}>{addMutation.isPending ? 'Adding...' : 'Add member'}</Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            )}
          </CardHeader>
          <CardContent>
            {membersQuery.isLoading ? (
              <div className="text-sm text-muted-foreground">Loading members...</div>
            ) : membersQuery.isError ? (
              <div className="rounded-md border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
                {getApiErrorMessage(membersQuery.error, 'Could not load members. You may not have permission to view them.')}
              </div>
            ) : members.length === 0 ? (
              <EmptyState icon={Users} title="No members found" description="Members added to this project will appear here." />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Joined</TableHead>
                    {canManageMembers && <TableHead className="text-right">Action</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {members.map((m) => (
                    <TableRow key={m.membershipId}>
                      <TableCell className="font-medium">{m.fullName}</TableCell>
                      <TableCell>{m.email}</TableCell>
                      <TableCell><Badge variant="outline">{m.projectRole}</Badge></TableCell>
                      <TableCell><Badge variant={m.membershipStatus === 'ACTIVE' ? 'success' : 'secondary'}>{m.membershipStatus}</Badge></TableCell>
                      <TableCell className="text-muted-foreground">{formatDateTime(m.joinedAt)}</TableCell>
                      {canManageMembers && (
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="ghost" size="sm" onClick={() => setEditMember(m)}>Edit</Button>
                            <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => setRemoveMemberTarget(m)}>Remove</Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Dialog open={!!editMember} onOpenChange={(v) => { if (!v) setEditMember(null) }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Update membership</DialogTitle>
              <DialogDescription>Change the member’s project role or membership status.</DialogDescription>
            </DialogHeader>
            {editMember && (
              <EditMemberForm
                member={editMember}
                isPending={updateMutation.isPending}
                onSubmit={(values) => updateMutation.mutate({ membershipId: editMember.membershipId, ...values })}
                onCancel={() => setEditMember(null)}
              />
            )}
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!removeMemberTarget} onOpenChange={(v) => { if (!v) setRemoveMemberTarget(null) }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove member</AlertDialogTitle>
              <AlertDialogDescription>
                This will remove {removeMemberTarget?.fullName || 'this member'} from the project. They will lose access unless added again.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={removeMemberMutation.isPending}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => removeMemberTarget && removeMemberMutation.mutate(removeMemberTarget.membershipId)}
                disabled={removeMemberMutation.isPending}
              >
                {removeMemberMutation.isPending ? 'Removing...' : 'Remove member'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={deleteProjectOpen} onOpenChange={setDeleteProjectOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete project</AlertDialogTitle>
              <AlertDialogDescription>
                This will request deletion of "{project.name}". Project deletion is accepted asynchronously and cleanup runs in the background. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={deleteProjectMutation.isPending}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => deleteProjectMutation.mutate()}
                disabled={deleteProjectMutation.isPending}
              >
                {deleteProjectMutation.isPending ? 'Deleting...' : 'Delete project'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  )
}

function EditMemberForm({ member, isPending, onSubmit, onCancel }: { member: ProjectMemberResponse; isPending: boolean; onSubmit: (v: { projectRole: ProjectRole; membershipStatus: MembershipStatus }) => void; onCancel: () => void }) {
  const [projectRole, setProjectRole] = useState<ProjectRole>(member.projectRole)
  const [membershipStatus, setMembershipStatus] = useState<MembershipStatus>(member.membershipStatus)
  return (
    <div className="space-y-4">
      <div className="rounded-md border bg-muted/30 p-3 text-sm">
        <p className="font-medium">{member.fullName}</p>
        <p className="text-muted-foreground">{member.email}</p>
      </div>
      <div className="space-y-2">
        <Label>Project role</Label>
        <Select value={projectRole} onValueChange={(v) => setProjectRole(v as ProjectRole)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{roles.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label>Membership status</Label>
        <Select value={membershipStatus} onValueChange={(v) => setMembershipStatus(v as MembershipStatus)}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>{statuses.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
        <Button onClick={() => onSubmit({ projectRole, membershipStatus })} disabled={isPending}>{isPending ? 'Saving...' : 'Save changes'}</Button>
      </DialogFooter>
    </div>
  )
}
