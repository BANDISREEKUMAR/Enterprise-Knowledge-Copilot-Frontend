import type { AssistantRole } from './rag.types'

export interface CreateRagEvaluationCaseRequest {
  name: string
  question: string
  expectedAnswer: string
  expectedDocumentVersionIds: string[]
  assistantRole?: AssistantRole
}

export interface RagEvaluationCaseResponse {
  id: string
  projectId: string
  name: string
  question: string
  expectedAnswer: string
  expectedDocumentVersionIds: string[]
  assistantRole?: AssistantRole | null
  active: boolean
  createdAt: string
}

export interface RagEvaluationResultResponse {
  id: string
  evaluationRunId: string
  evaluationCaseId: string
  projectId: string
  retrievedChunkCount: number
  expectedSourceCount: number
  retrievedExpectedSourceCount: number
  retrievalPrecision: number
  retrievalRecall: number
  retrievalF1: number
  answerRelevanceScore: number
  groundednessScore: number
  sourceCoverage: number
  invalidCitationCount: number
  unsupportedAnswer: boolean
  passed: boolean
  evaluatorFeedback?: string | null
  createdAt: string
}
