import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const KEY = 'ekc_selected_project_id'
const ORG_DEFAULT_KEY = 'ekc_selected_project_is_org_default'

interface ProjectContextValue {
  selectedProjectId: string | null
  selectedProjectIsOrgDefault: boolean
  setSelectedProjectId: (id: string | null, organizationDefault?: boolean) => void
}

const ProjectContext = createContext<ProjectContextValue | undefined>(undefined)

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const [selectedProjectId, setSelectedProjectIdState] = useState<string | null>(() => localStorage.getItem(KEY))
  const [selectedProjectIsOrgDefault, setSelectedProjectIsOrgDefault] = useState<boolean>(() => localStorage.getItem(ORG_DEFAULT_KEY) === 'true')

  const setSelectedProjectId = (id: string | null, organizationDefault = false) => {
    setSelectedProjectIdState(id)
    setSelectedProjectIsOrgDefault(!!id && organizationDefault)
    if (id) {
      localStorage.setItem(KEY, id)
      localStorage.setItem(ORG_DEFAULT_KEY, organizationDefault ? 'true' : 'false')
    } else {
      localStorage.removeItem(KEY)
      localStorage.removeItem(ORG_DEFAULT_KEY)
    }
  }

  useEffect(() => {
    // keep in sync across tabs
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setSelectedProjectIdState(e.newValue)
      if (e.key === ORG_DEFAULT_KEY) setSelectedProjectIsOrgDefault(e.newValue === 'true')
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const value = useMemo(() => ({ selectedProjectId, selectedProjectIsOrgDefault, setSelectedProjectId }), [selectedProjectId, selectedProjectIsOrgDefault])
  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
}

export function useProjectContext() {
  const ctx = useContext(ProjectContext)
  if (!ctx) throw new Error('useProjectContext must be used within ProjectProvider')
  return ctx
}
