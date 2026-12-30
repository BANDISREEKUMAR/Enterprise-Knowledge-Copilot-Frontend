import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { AppLayout } from '@/components/layout/AppLayout'
import { LoginPage } from '@/features/auth/pages/LoginPage'
import { RegisterPage } from '@/features/auth/pages/RegisterPage'
import { DashboardPage } from '@/features/dashboard/DashboardPage'
import { ProjectsPage } from '@/features/projects/ProjectsPage'
import { ProjectDetailPage } from '@/features/projects/ProjectDetailPage'
import { DocumentsPage } from '@/features/documents/DocumentsPage'
import { AssistantPage } from '@/features/knowledge-assistant/AssistantPage'
import { ConversationsPage } from '@/features/conversations/ConversationsPage'
import { StructuredOutputsPage } from '@/features/structured-outputs/StructuredOutputsPage'
import { EvaluationsPage } from '@/features/rag-evaluations/EvaluationsPage'
import { UsersPage } from '@/features/users/UsersPage'
import { SettingsPage } from '@/features/settings/SettingsPage'
import { SharedConversationPage } from '@/features/conversations/SharedConversationPage'
import { NotFoundPage } from '@/components/common/NotFoundPage'
import { LoadingScreen } from '@/components/common/LoadingScreen'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isInitializing } = useAuth()
  if (isInitializing) return <LoadingScreen fullPage label="Loading workspace..." />
  if (!isAuthenticated) return <Navigate to="/login" replace />
  return <>{children}</>
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isInitializing } = useAuth()
  if (isInitializing) return <LoadingScreen fullPage label="Loading..." />
  if (isAuthenticated) return <Navigate to="/" replace />
  return <>{children}</>
}

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { isPlatformAdmin, isInitializing } = useAuth()
  if (isInitializing) return <LoadingScreen fullPage label="Loading..." />
  if (!isPlatformAdmin) return <Navigate to="/" replace />
  return <>{children}</>
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
      <Route path="/register" element={<PublicOnlyRoute><RegisterPage /></PublicOnlyRoute>} />

      <Route path="/" element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
        <Route index element={<DashboardPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:projectId" element={<ProjectDetailPage />} />
        <Route path="documents" element={<DocumentsPage />} />
        <Route path="assistant" element={<AssistantPage />} />
        <Route path="conversations" element={<ConversationsPage />} />
        <Route path="structured-outputs" element={<StructuredOutputsPage />} />
        <Route path="evaluations" element={<EvaluationsPage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="admin/users" element={<AdminRoute><UsersPage /></AdminRoute>} />
        <Route path="shared/conversations/:token" element={<SharedConversationPage />} />
        <Route path="shared/:token" element={<SharedConversationPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
