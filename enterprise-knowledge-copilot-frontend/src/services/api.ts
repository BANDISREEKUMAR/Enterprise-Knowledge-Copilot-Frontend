import { apiClient, extractFilename } from './api-client'
import type { LoginRequest, LoginResponse, LogoutResponse, RegisterRequest, UserResponse } from '@/types/auth.types'
import type { AddProjectMemberRequest, CreateProjectRequest, OrganizationDefaultProjectRequest, ProjectDeletionAcceptedResponse, ProjectMemberResponse, ProjectResponse, UpdateMembershipRequest } from '@/types/project.types'
import type { DocumentEmbeddingResponse, DocumentExtractionResponse, DocumentResponse, DocumentVersionResponse, EmbeddingRetryResponse } from '@/types/document.types'
import type { ChatModelOption, RagAnswerResponse, RagQuestionRequest, StructuredOutputRequest, StructuredOutputResponse, ActionItemsOutput, ProjectReportOutput, ProjectSummaryOutput, TestScenarioOutput } from '@/types/rag.types'
import type { ConversationDetailResponse, ConversationShareResponse, ConversationSummaryResponse, CreateConversationRequest, CreateConversationShareRequest } from '@/types/conversation.types'
import type { CreateRagEvaluationCaseRequest, RagEvaluationCaseResponse, RagEvaluationResultResponse } from '@/types/evaluation.types'

export const authApi = {
  async register(payload: RegisterRequest): Promise<UserResponse> {
    const { data } = await apiClient.post<UserResponse>('/api/v1/auth/register', payload)
    return data
  },
  async login(payload: LoginRequest): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>('/api/v1/auth/login', payload)
    return data
  },
  async logout(): Promise<LogoutResponse> {
    const { data } = await apiClient.post<LogoutResponse>('/api/v1/auth/logout')
    return data
  },
}

export const usersApi = {
  async list(): Promise<UserResponse[]> {
    const { data } = await apiClient.get<UserResponse[]>('/api/v1/users')
    return data
  },
  async get(userId: string): Promise<UserResponse> {
    const { data } = await apiClient.get<UserResponse>(`/api/v1/users/${userId}`)
    return data
  },
  async updateStatus(userId: string, active: boolean): Promise<UserResponse> {
    const { data } = await apiClient.patch<UserResponse>(`/api/v1/users/${userId}/status`, null, { params: { active } })
    return data
  },
}

export const projectsApi = {
  async create(payload: CreateProjectRequest): Promise<ProjectResponse> {
    const { data } = await apiClient.post<ProjectResponse>('/api/v1/projects', payload)
    return data
  },
  async list(): Promise<ProjectResponse[]> {
    const { data } = await apiClient.get<ProjectResponse[]>('/api/v1/projects')
    return data
  },
  async get(projectId: string): Promise<ProjectResponse> {
    const { data } = await apiClient.get<ProjectResponse>(`/api/v1/projects/${projectId}`)
    return data
  },
  async getOrganizationDefault(): Promise<ProjectResponse> {
    const { data } = await apiClient.get<ProjectResponse>('/api/v1/projects/organization-default')
    return data
  },
  async initializeOrganizationDefault(payload: OrganizationDefaultProjectRequest): Promise<ProjectResponse> {
    const { data } = await apiClient.post<ProjectResponse>('/api/v1/projects/organization-default', payload)
    return data
  },
  async updateOrganizationDefault(payload: OrganizationDefaultProjectRequest): Promise<ProjectResponse> {
    const { data } = await apiClient.patch<ProjectResponse>('/api/v1/projects/organization-default', payload)
    return data
  },
  async delete(projectId: string): Promise<ProjectDeletionAcceptedResponse> {
    const { data } = await apiClient.delete<ProjectDeletionAcceptedResponse>(`/api/v1/projects/${projectId}`)
    return data
  },
  async listMembers(projectId: string): Promise<ProjectMemberResponse[]> {
    const { data } = await apiClient.get<ProjectMemberResponse[]>(`/api/v1/projects/${projectId}/members`)
    return data
  },
  async addMember(projectId: string, payload: AddProjectMemberRequest): Promise<ProjectMemberResponse> {
    const { data } = await apiClient.post<ProjectMemberResponse>(`/api/v1/projects/${projectId}/members`, payload)
    return data
  },
  async updateMember(projectId: string, membershipId: string, payload: UpdateMembershipRequest): Promise<ProjectMemberResponse> {
    const { data } = await apiClient.patch<ProjectMemberResponse>(`/api/v1/projects/${projectId}/members/${membershipId}`, payload)
    return data
  },
  async removeMember(projectId: string, membershipId: string): Promise<void> {
    await apiClient.delete(`/api/v1/projects/${projectId}/members/${membershipId}`)
  },
}

export const documentsApi = {
  async list(projectId: string): Promise<DocumentResponse[]> {
    const { data } = await apiClient.get<DocumentResponse[]>(`/api/v1/documents/projects/${projectId}`)
    return data
  },
  async get(documentId: string): Promise<DocumentResponse> {
    const { data } = await apiClient.get<DocumentResponse>(`/api/v1/documents/${documentId}`)
    return data
  },
  async upload(projectId: string, form: { title: string; description?: string; file: File }, onProgress?: (percent: number) => void): Promise<DocumentResponse> {
    const fd = new FormData()
    fd.append('title', form.title)
    if (form.description) fd.append('description', form.description)
    fd.append('file', form.file)
    const { data } = await apiClient.post<DocumentResponse>(`/api/v1/documents/projects/${projectId}`, fd, {
      headers: { 'Content-Type': undefined },
      onUploadProgress: (evt) => {
        if (!onProgress) return
        if (evt.total) onProgress(Math.round((evt.loaded * 100) / evt.total))
        else onProgress(0)
      },
    })
    return data
  },
  async uploadVersion(documentId: string, file: File, onProgress?: (percent: number) => void): Promise<DocumentVersionResponse> {
    const fd = new FormData()
    fd.append('file', file)
    const { data } = await apiClient.post<DocumentVersionResponse>(`/api/v1/documents/${documentId}/versions`, fd, {
      headers: { 'Content-Type': undefined },
      onUploadProgress: (evt) => {
        if (!onProgress) return
        if (evt.total) onProgress(Math.round((evt.loaded * 100) / evt.total))
      },
    })
    return data
  },
  async listVersions(documentId: string): Promise<DocumentVersionResponse[]> {
    const { data } = await apiClient.get<DocumentVersionResponse[]>(`/api/v1/documents/${documentId}/versions`)
    return data
  },
  async getExtraction(documentId: string, versionNumber: number): Promise<DocumentExtractionResponse> {
    const { data } = await apiClient.get<DocumentExtractionResponse>(`/api/v1/documents/${documentId}/versions/${versionNumber}/extraction`)
    return data
  },
  async getExtractedText(documentId: string, versionNumber: number): Promise<string> {
    const { data } = await apiClient.get<string>(`/api/v1/documents/${documentId}/versions/${versionNumber}/extracted-text`, {
      responseType: 'text',
      headers: { Accept: 'text/plain' },
      transformResponse: [(v) => v],
    })
    return typeof data === 'string' ? data : String(data ?? '')
  },
  async getEmbedding(documentId: string, versionNumber: number): Promise<DocumentEmbeddingResponse> {
    const { data } = await apiClient.get<DocumentEmbeddingResponse>(`/api/v1/documents/${documentId}/versions/${versionNumber}/embedding`)
    return data
  },
  async reprocessEmbedding(documentId: string, versionNumber: number): Promise<void> {
    await apiClient.post(`/api/v1/documents/${documentId}/versions/${versionNumber}/embedding/reprocess`)
  },
  async retryEmbedding(documentId: string, versionId: string): Promise<EmbeddingRetryResponse> {
    const { data } = await apiClient.post<EmbeddingRetryResponse>(`/api/v1/documents/${documentId}/versions/${versionId}/embedding/retry`)
    return data
  },
  async download(documentId: string, versionNumber?: number): Promise<void> {
    const url = versionNumber == null
      ? `/api/v1/documents/${documentId}/download`
      : `/api/v1/documents/${documentId}/versions/${versionNumber}/download`
    const response = await apiClient.get(url, { responseType: 'blob' })
    const filename = extractFilename(response.headers['content-disposition'] as string | undefined, versionNumber == null ? 'document' : `document-v${versionNumber}`)
    const blob = response.data as Blob
    const link = document.createElement('a')
    const href = window.URL.createObjectURL(blob)
    link.href = href
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(href)
  },
  async delete(documentId: string): Promise<void> {
    await apiClient.delete(`/api/v1/documents/${documentId}`)
  },
}

export const conversationsApi = {
  async list(projectId: string): Promise<ConversationSummaryResponse[]> {
    const { data } = await apiClient.get<ConversationSummaryResponse[]>(`/api/v1/projects/${projectId}/conversations`)
    return data
  },
  async create(projectId: string, payload?: CreateConversationRequest): Promise<ConversationDetailResponse> {
    const { data } = await apiClient.post<ConversationDetailResponse>(`/api/v1/projects/${projectId}/conversations`, payload ?? {})
    return data
  },
  async get(projectId: string, conversationId: string): Promise<ConversationDetailResponse> {
    const { data } = await apiClient.get<ConversationDetailResponse>(`/api/v1/projects/${projectId}/conversations/${conversationId}`)
    return data
  },
  async delete(projectId: string, conversationId: string): Promise<void> {
    await apiClient.delete(`/api/v1/projects/${projectId}/conversations/${conversationId}`)
  },
  async createShare(projectId: string, conversationId: string, payload: CreateConversationShareRequest): Promise<ConversationShareResponse> {
    const { data } = await apiClient.post<ConversationShareResponse>(`/api/v1/projects/${projectId}/conversations/${conversationId}/share`, payload)
    return data
  },
  async revokeShare(projectId: string, conversationId: string): Promise<void> {
    await apiClient.delete(`/api/v1/projects/${projectId}/conversations/${conversationId}/share`)
  },
  async getShared(token: string): Promise<ConversationDetailResponse> {
    const { data } = await apiClient.get<ConversationDetailResponse>(`/api/v1/shared/conversations/${token}`)
    return data
  },
}

export const ragApi = {
  async ask(projectId: string, payload: RagQuestionRequest): Promise<RagAnswerResponse> {
    const { data } = await apiClient.post<RagAnswerResponse>(`/api/v1/projects/${projectId}/knowledge/ask`, payload)
    return data
  },
  async askOrganization(payload: RagQuestionRequest): Promise<RagAnswerResponse> {
    const { data } = await apiClient.post<RagAnswerResponse>('/api/v1/knowledge/ask', payload)
    return data
  },
}

export const modelsApi = {
  async list(): Promise<ChatModelOption[]> {
    const { data } = await apiClient.get<ChatModelOption[]>('/api/v1/ai/models')
    return data
  },
}

export const structuredOutputsApi = {
  async testScenarios(projectId: string, payload: StructuredOutputRequest): Promise<StructuredOutputResponse<TestScenarioOutput>> {
    const { data } = await apiClient.post<StructuredOutputResponse<TestScenarioOutput>>(`/api/v1/projects/${projectId}/structured-outputs/test-scenarios`, payload)
    return data
  },
  async summary(projectId: string, payload: StructuredOutputRequest): Promise<StructuredOutputResponse<ProjectSummaryOutput>> {
    const { data } = await apiClient.post<StructuredOutputResponse<ProjectSummaryOutput>>(`/api/v1/projects/${projectId}/structured-outputs/summary`, payload)
    return data
  },
  async actionItems(projectId: string, payload: StructuredOutputRequest): Promise<StructuredOutputResponse<ActionItemsOutput>> {
    const { data } = await apiClient.post<StructuredOutputResponse<ActionItemsOutput>>(`/api/v1/projects/${projectId}/structured-outputs/action-items`, payload)
    return data
  },
  async projectReport(projectId: string, payload: StructuredOutputRequest): Promise<StructuredOutputResponse<ProjectReportOutput>> {
    const { data } = await apiClient.post<StructuredOutputResponse<ProjectReportOutput>>(`/api/v1/projects/${projectId}/structured-outputs/project-report`, payload)
    return data
  },
}

export const evaluationsApi = {
  async createCase(projectId: string, payload: CreateRagEvaluationCaseRequest): Promise<RagEvaluationCaseResponse> {
    const { data } = await apiClient.post<RagEvaluationCaseResponse>(`/api/v1/projects/${projectId}/knowledge/evaluations/cases`, payload)
    return data
  },
  async listCases(projectId: string): Promise<RagEvaluationCaseResponse[]> {
    const { data } = await apiClient.get<RagEvaluationCaseResponse[]>(`/api/v1/projects/${projectId}/knowledge/evaluations/cases`)
    return data
  },
  async run(projectId: string): Promise<RagEvaluationResultResponse[]> {
    const { data } = await apiClient.post<RagEvaluationResultResponse[]>(`/api/v1/projects/${projectId}/knowledge/evaluations/runs`)
    return data
  },
  async getRun(projectId: string, runId: string): Promise<RagEvaluationResultResponse[]> {
    const { data } = await apiClient.get<RagEvaluationResultResponse[]>(`/api/v1/projects/${projectId}/knowledge/evaluations/runs/${runId}`)
    return data
  },
}

export const healthApi = {
  async get(): Promise<{ status: string; application: string; timestamp: string }> {
    const { data } = await apiClient.get('/api/v1/health')
    return data
  },
}
