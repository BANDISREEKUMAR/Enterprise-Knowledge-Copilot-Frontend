import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { UserCheck, UserX, Users } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState } from '@/components/common/EmptyState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { usersApi } from '@/services/api'
import { getApiErrorMessage } from '@/services/api-client'
import { formatDateTime } from '@/lib/utils'
import { toast } from 'sonner'
import type { UserResponse } from '@/types/auth.types'

export function UsersPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<UserResponse | null>(null)
  const [confirm, setConfirm] = useState<UserResponse | null>(null)

  const usersQuery = useQuery({ queryKey: ['users'], queryFn: usersApi.list })

  const statusMutation = useMutation({
    mutationFn: ({ userId, active }: { userId: string; active: boolean }) => usersApi.updateStatus(userId, active),
    onSuccess: async (updated) => {
      await queryClient.invalidateQueries({ queryKey: ['users'] })
      setSelected((prev) => (prev?.id === updated.id ? updated : prev))
      setConfirm(null)
      toast.success(`User ${updated.active ? 'activated' : 'deactivated'}.`)
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Failed to update user status.')),
  })

  const users = useMemo(() => {
    const list = usersQuery.data ?? []
    const q = search.trim().toLowerCase()
    if (!q) return list
    return list.filter((u) => [u.fullName, u.email, u.employeeCode, u.department || '', u.designation || '', ...(u.roles || [])].join(' ').toLowerCase().includes(q))
  }, [usersQuery.data, search])

  return (
    <div>
      <PageHeader title="User Administration" description="Manage platform users and account status. Available to platform administrators only." />
      <div className="p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Input className="max-w-sm" placeholder="Search users..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <p className="text-sm text-muted-foreground">{users.length} user{users.length === 1 ? '' : 's'}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><Users className="h-5 w-5" />Users</CardTitle>
            <CardDescription>View users and activate or deactivate accounts.</CardDescription>
          </CardHeader>
          <CardContent>
            {usersQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading users...</p>
            ) : usersQuery.isError ? (
              <div className="rounded-md border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">{getApiErrorMessage(usersQuery.error, 'Failed to load users. You may not have permission.')}</div>
            ) : users.length === 0 ? (
              <EmptyState icon={Users} title={search ? 'No matching users' : 'No users found'} description={search ? 'Try a different search term.' : 'Users will appear here once accounts exist.'} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Employee code</TableHead>
                    <TableHead>Roles</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-medium">{u.fullName}</TableCell>
                      <TableCell>{u.email}</TableCell>
                      <TableCell className="font-mono text-xs">{u.employeeCode}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">{(u.roles || []).map((r) => <Badge key={r} variant={r === 'PLATFORM_ADMIN' ? 'default' : 'secondary'}>{r.replace('_', ' ')}</Badge>)}</div>
                      </TableCell>
                      <TableCell><Badge variant={u.active ? 'success' : 'secondary'}>{u.active ? 'Active' : 'Inactive'}</Badge></TableCell>
                      <TableCell className="text-muted-foreground">{formatDateTime(u.createdAt)}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button variant="ghost" size="sm" onClick={() => setSelected(u)}>View</Button>
                          <Button variant="ghost" size="sm" onClick={() => setConfirm(u)}>{u.active ? 'Deactivate' : 'Activate'}</Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={!!selected} onOpenChange={(v) => { if (!v) setSelected(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>User details</DialogTitle>
            <DialogDescription>Account information for the selected user.</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><p className="text-muted-foreground">Full name</p><p className="font-medium">{selected.fullName}</p></div>
                <div><p className="text-muted-foreground">Employee code</p><p className="font-medium font-mono">{selected.employeeCode}</p></div>
                <div><p className="text-muted-foreground">Email</p><p className="font-medium">{selected.email}</p></div>
                <div><p className="text-muted-foreground">Status</p><Badge variant={selected.active ? 'success' : 'secondary'}>{selected.active ? 'Active' : 'Inactive'}</Badge></div>
                <div><p className="text-muted-foreground">Department</p><p className="font-medium">{selected.department || '—'}</p></div>
                <div><p className="text-muted-foreground">Designation</p><p className="font-medium">{selected.designation || '—'}</p></div>
              </div>
              <div>
                <p className="text-muted-foreground mb-1">Roles</p>
                <div className="flex flex-wrap gap-1">{(selected.roles || []).map((r) => <Badge key={r} variant={r === 'PLATFORM_ADMIN' ? 'default' : 'secondary'}>{r}</Badge>)}</div>
              </div>
              <div><p className="text-muted-foreground">Created</p><p className="font-medium">{formatDateTime(selected.createdAt)}</p></div>
              <div><p className="text-muted-foreground">User ID</p><p className="font-mono text-xs">{selected.id}</p></div>
            </div>
          )}
          <DialogFooter>
            {selected && (
              <Button variant={selected.active ? 'outline' : 'default'} onClick={() => { setConfirm(selected); }}>
                {selected.active ? <><UserX className="mr-2 h-4 w-4" />Deactivate</> : <><UserCheck className="mr-2 h-4 w-4" />Activate</>}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirm} onOpenChange={(v) => { if (!v) setConfirm(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{confirm?.active ? 'Deactivate user' : 'Activate user'}</DialogTitle>
            <DialogDescription>
              {confirm?.active
                ? `This will deactivate ${confirm.fullName}. They may lose access until reactivated.`
                : `This will reactivate ${confirm?.fullName}.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button>
            <Button variant={confirm?.active ? 'destructive' : 'default'} disabled={statusMutation.isPending} onClick={() => confirm && statusMutation.mutate({ userId: confirm.id, active: !confirm.active })}>
              {statusMutation.isPending ? 'Saving...' : confirm?.active ? 'Deactivate user' : 'Activate user'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
