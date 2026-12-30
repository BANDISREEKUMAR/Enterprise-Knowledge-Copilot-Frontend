import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  Bot,
  Boxes,
  ChevronDown,
  FileText,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  Settings,
  Sun,
  Users,
  X,
  MessageSquareText,
  FolderKanban,
} from 'lucide-react'
import { cn, getInitials } from '@/lib/utils'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/contexts/ThemeContext'
import { useProjectContext } from '@/contexts/ProjectContext'
import { projectsApi } from '@/services/api'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { toast } from 'sonner'

type NavItem = { to: string; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean; end?: boolean }

const navItems: NavItem[] = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/documents', label: 'Knowledge Documents', icon: FileText },
  { to: '/assistant', label: 'AI Knowledge Assistant', icon: Bot },
  { to: '/conversations', label: 'Conversations', icon: MessageSquareText },
  { to: '/structured-outputs', label: 'Structured AI Outputs', icon: Boxes },
  { to: '/evaluations', label: 'RAG Evaluations', icon: FlaskConical },
  { to: '/admin/users', label: 'User Administration', icon: Users, adminOnly: true },
  { to: '/settings', label: 'Account & Settings', icon: Settings },
]

function usePageTitle() {
  const location = useLocation()
  return useMemo(() => {
    const path = location.pathname
    if (path === '/') return { title: 'Overview', crumb: 'Overview' }
    if (path.startsWith('/projects/')) return { title: 'Project Workspace', crumb: 'Projects / Workspace' }
    if (path === '/projects') return { title: 'Projects', crumb: 'Projects' }
    if (path === '/documents') return { title: 'Knowledge Documents', crumb: 'Knowledge Documents' }
    if (path === '/assistant') return { title: 'AI Knowledge Assistant', crumb: 'AI Knowledge Assistant' }
    if (path === '/conversations') return { title: 'Conversations', crumb: 'Conversations' }
    if (path === '/structured-outputs') return { title: 'Structured AI Outputs', crumb: 'Structured AI Outputs' }
    if (path === '/evaluations') return { title: 'RAG Evaluations', crumb: 'RAG Evaluations' }
    if (path === '/admin/users') return { title: 'User Administration', crumb: 'Administration / Users' }
    if (path === '/settings') return { title: 'Account & Settings', crumb: 'Account & Settings' }
    if (path.startsWith('/shared/conversations/')) return { title: 'Shared Conversation', crumb: 'Shared Conversation' }
    return { title: 'Enterprise Knowledge Copilot', crumb: 'Workspace' }
  }, [location.pathname])
}

export function AppLayout() {
  const { user, logout, isPlatformAdmin } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const { selectedProjectId, setSelectedProjectId } = useProjectContext()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false)
  const page = usePageTitle()

  const projectsQuery = useQuery({
    queryKey: ['projects'],
    queryFn: projectsApi.list,
    staleTime: 30_000,
  })

  const orgDefaultQuery = useQuery({
    queryKey: ['projects', 'organization-default'],
    queryFn: projectsApi.getOrganizationDefault,
    staleTime: 60_000,
    retry: false,
  })

  const projects = useMemo(() => {
    const list = projectsQuery.data ?? []
    const org = orgDefaultQuery.data
    if (!org) return list
    if (list.some((p) => p.id === org.id)) return list.map((p) => (p.id === org.id ? { ...p, organizationDefault: true } : p))
    return [{ ...org, organizationDefault: true }, ...list]
  }, [projectsQuery.data, orgDefaultQuery.data])

  useEffect(() => {
    // If selected project no longer exists in accessible list, clear it.
    // Wait for the projects list; org-default is optional.
    if (!projectsQuery.isSuccess) return
    if (selectedProjectId && !projects.some((p) => p.id === selectedProjectId)) {
      // If org default is still loading, don't clear prematurely when the selected id matches it.
      if (orgDefaultQuery.isLoading && localStorage.getItem('ekc_selected_project_is_org_default') === 'true') return
      setSelectedProjectId(null)
    }
  }, [projectsQuery.isSuccess, projects, selectedProjectId, setSelectedProjectId, orgDefaultQuery.isLoading])

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  const onLogout = async () => {
    try {
      await logout()
      toast.success('Signed out.')
      navigate('/login', { replace: true })
    } catch {
      // logout() clears local state in finally; still navigate
      toast.error('Server logout could not be confirmed. Local session was cleared.')
      navigate('/login', { replace: true })
    }
  }

  const visibleNav = navItems.filter((n) => !n.adminOnly || isPlatformAdmin)

  const SidebarContent = ({ collapsed = false }: { collapsed?: boolean }) => (
    <div className="flex h-full flex-col">
      <div className={cn('flex h-16 items-center border-b', collapsed ? 'justify-center px-2' : 'gap-3 px-5')}>
        <button
          type="button"
          onClick={() => { if (collapsed) setDesktopSidebarCollapsed(false) }}
          className={cn('flex h-9 w-9 items-center justify-center rounded-lg', collapsed && 'cursor-pointer')}
          aria-label={collapsed ? 'Expand sidebar' : 'Enterprise Knowledge Copilot'}
          title={collapsed ? 'Expand sidebar' : undefined}
        >
          <img src="/assets/branding/favicon.png" alt="Enterprise Knowledge Copilot logo" className="h-9 w-9 rounded-lg object-contain" />
        </button>
        {!collapsed && (
          <>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold tracking-tight">Enterprise Knowledge</div>
              <div className="truncate text-xs text-muted-foreground">Copilot</div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="hidden h-8 w-8 shrink-0 lg:inline-flex"
              onClick={() => setDesktopSidebarCollapsed(true)}
              aria-label="Collapse sidebar"
              title="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </Button>
          </>
        )}
      </div>

      {!collapsed && (
        <div className="border-b px-4 py-4">
          <label className="mb-2 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Project context</label>
          <Select
            value={selectedProjectId ?? '__none__'}
            onValueChange={(v) => {
              if (v === '__none__') {
                setSelectedProjectId(null)
                return
              }
              const p = projects.find((x) => x.id === v)
              setSelectedProjectId(v, !!p?.organizationDefault)
            }}
          >
            <SelectTrigger className="h-9 bg-background">
              <SelectValue placeholder={projectsQuery.isLoading ? 'Loading projects...' : 'Select a project'} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none__">No project selected</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  <span className="truncate">{p.organizationDefault ? `${p.name} (Organization-wide)` : p.name}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {projectsQuery.isError ? (
            <p className="mt-2 text-xs text-destructive">Could not load projects at this time.</p>
          ) : null}
        </div>
      )}

      <ScrollArea className={cn('flex-1 py-4', collapsed ? 'px-3' : 'px-3')}>
        <nav className={cn(collapsed ? 'flex min-h-full flex-col justify-center space-y-2' : 'space-y-1')}>
          {visibleNav.map((item) => {
            const Icon = item.icon
            const link = (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center rounded-lg text-sm font-medium transition-colors',
                    collapsed ? 'mx-auto h-11 w-11 justify-center' : 'gap-3 px-3 py-2',
                    isActive
                      ? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-sidebar-accent/70 hover:text-foreground',
                  )
                }
              >
                <Icon className={cn('shrink-0', collapsed ? 'h-5 w-5' : 'h-4 w-4')} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            )

            if (!collapsed) return link

            return (
              <Tooltip key={item.to}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right" sideOffset={10} className="font-medium">
                  {item.label}
                </TooltipContent>
              </Tooltip>
            )
          })}
        </nav>
      </ScrollArea>

      <div className={cn('border-t', collapsed ? 'p-2' : 'p-4')}>
        <div className={cn('flex items-center rounded-lg border bg-card/50', collapsed ? 'justify-center p-2' : 'gap-3 p-3')}>
          <Avatar className="h-9 w-9">
            <AvatarFallback className="bg-primary/10 text-primary">{getInitials(user?.fullName)}</AvatarFallback>
          </Avatar>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{user?.fullName || 'Authenticated User'}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email || (isPlatformAdmin ? 'Platform Administrator' : 'Signed in')}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )

  return (
    <TooltipProvider delayDuration={200}>
      <div className="min-h-screen bg-background">
        {/* Desktop sidebar */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-30 hidden border-r bg-sidebar transition-[width] duration-200 ease-in-out lg:block',
            desktopSidebarCollapsed ? 'lg:w-[84px]' : 'lg:w-72',
          )}
        >
          <SidebarContent collapsed={desktopSidebarCollapsed} />
        </aside>

        {/* Mobile sidebar */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
            <aside className="absolute inset-y-0 left-0 w-80 max-w-[85vw] border-r bg-sidebar shadow-xl">
              <button className="absolute right-3 top-4 rounded-md p-1 text-muted-foreground hover:bg-accent" onClick={() => setMobileOpen(false)} aria-label="Close menu">
                <X className="h-5 w-5" />
              </button>
              <SidebarContent collapsed={false} />
            </aside>
          </div>
        )}

        <div className={cn('transition-[padding-left] duration-200 ease-in-out', desktopSidebarCollapsed ? 'lg:pl-[84px]' : 'lg:pl-72')}>
          <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/65 sm:px-6">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold text-foreground">{page.title}</div>
            </div>

          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Toggle theme" title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="gap-2 px-2">
                <Avatar className="h-8 w-8">
                  <AvatarFallback className="bg-primary/10 text-primary text-xs">{getInitials(user?.fullName)}</AvatarFallback>
                </Avatar>
                <span className="hidden max-w-[140px] truncate text-sm md:inline">{user?.fullName || 'Account'}</span>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">{user?.fullName || 'Authenticated User'}</p>
                  <p className="text-xs font-normal text-muted-foreground truncate">{user?.email || 'Session active'}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/settings')}>
                <Settings className="mr-2 h-4 w-4" /> Account & Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={onLogout} className="text-destructive focus:text-destructive">
                <LogOut className="mr-2 h-4 w-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        <main className="min-h-[calc(100vh-4rem)]">
          <Outlet />
        </main>
      </div>
      </div>
    </TooltipProvider>
  )
}
