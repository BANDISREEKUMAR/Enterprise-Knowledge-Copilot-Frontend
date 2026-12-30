export type ProjectStatus = 'ACTIVE' | 'ARCHIVED' | string
export type ProjectRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER'
export type MembershipStatus = 'ACTIVE' | 'INACTIVE' | string

export interface ProjectResponse {
  id: string
  name: string
  projectKey: string
  description?: string | null
  status: ProjectStatus
  createdBy: string
  createdAt: string
  organizationDefault?: boolean
}

export interface ProjectDeletionAcceptedResponse {
  projectId: string
  deletionJobId: string
  status: string
  requestedAt: string
}

export interface OrganizationDefaultProjectRequest {
  name: string
  description?: string
}

export interface CreateProjectRequest {
  name: string
  projectKey: string
  description?: string
}

export interface AddProjectMemberRequest {
  email: string
  projectRole: ProjectRole
}

export interface UpdateMembershipRequest {
  projectRole: ProjectRole
  membershipStatus: MembershipStatus
}

export interface ProjectMemberResponse {
  membershipId: string
  userId: string
  fullName: string
  email: string
  projectRole: ProjectRole
  membershipStatus: MembershipStatus
  joinedAt: string
}
