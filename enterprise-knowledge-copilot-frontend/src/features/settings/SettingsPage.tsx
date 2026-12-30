import { useQuery } from '@tanstack/react-query'
import { Moon, Sun, Wifi, WifiOff } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { healthApi } from '@/services/api'
import { formatDateTime } from '@/lib/utils'

export function SettingsPage() {
  const { user, isPlatformAdmin } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const healthQuery = useQuery({ queryKey: ['health'], queryFn: healthApi.get, retry: 0 })

  return (
    <div>
      <PageHeader title="Account & Settings" description="Manage your session preferences and view account information." />
      <div className="p-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Account</CardTitle>
            <CardDescription>Your account information from the current session.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-4">
              <div><p className="text-muted-foreground">Name</p><p className="font-medium">{user?.fullName || 'Authenticated user'}</p></div>
              <div><p className="text-muted-foreground">Email</p><p className="font-medium">{user?.email || '—'}</p></div>
              <div><p className="text-muted-foreground">User ID</p><p className="font-mono text-xs break-all">{user?.userId || '—'}</p></div>
              <div>
                <p className="text-muted-foreground">Roles</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {(user?.roles?.length ? user.roles : ['—']).map((r) => (
                    <Badge key={r} variant={r === 'PLATFORM_ADMIN' ? 'default' : 'secondary'}>{r.replace('_', ' ')}</Badge>
                  ))}
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Profile details are based on your login session. This application does not assume profile fields that are not returned by the backend.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Appearance</CardTitle>
            <CardDescription>Choose the interface theme.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <p className="font-medium text-sm">Theme</p>
                <p className="text-sm text-muted-foreground">Current: {theme === 'dark' ? 'Dark' : 'Light'}</p>
              </div>
              <Button variant="outline" onClick={toggleTheme}>
                {theme === 'dark' ? <><Sun className="mr-2 h-4 w-4" />Light mode</> : <><Moon className="mr-2 h-4 w-4" />Dark mode</>}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Backend connectivity</CardTitle>
            <CardDescription>Basic API health check.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {healthQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Checking API...</p>
            ) : healthQuery.isError ? (
              <div className="flex items-center gap-2 text-sm text-destructive"><WifiOff className="h-4 w-4" />Unable to reach API. Ensure the backend is running at the configured base URL.</div>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-emerald-600 dark:text-emerald-400"><Wifi className="h-4 w-4" />Connected</div>
                <div className="text-sm text-muted-foreground">
                  <p>Status: {healthQuery.data?.status}</p>
                  <p>Application: {healthQuery.data?.application}</p>
                  <p>Timestamp: {healthQuery.data?.timestamp ? formatDateTime(healthQuery.data.timestamp) : '—'}</p>
                </div>
              </div>
            )}
            <Button variant="outline" size="sm" onClick={() => healthQuery.refetch()}>Refresh</Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Access notes</CardTitle>
            <CardDescription>How permissions work in this application.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>• Global roles (e.g. Platform Administrator) control platform-level features like user administration.</p>
            <p>• Project roles (Owner, Admin, Member, Viewer) control project-level actions and are enforced by the backend.</p>
            <p>• The UI hides actions you are not expected to use, but the backend remains the source of truth for authorization.</p>
            {isPlatformAdmin && <p className="text-foreground">You are signed in as a Platform Administrator.</p>}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
