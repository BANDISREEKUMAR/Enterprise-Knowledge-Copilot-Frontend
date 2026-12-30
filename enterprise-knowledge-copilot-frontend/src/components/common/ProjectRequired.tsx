import { FolderKanban } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { EmptyState } from './EmptyState'

export function ProjectRequired({ message }: { message?: string }) {
  return (
    <EmptyState
      icon={FolderKanban}
      title="Select a project"
      description={message || 'Choose a project from the sidebar to view this workspace. Project context keeps knowledge, conversations, and AI actions scoped to the right team.'}
      action={<Button asChild><Link to="/projects">Go to Projects</Link></Button>}
    />
  )
}
