export type AssistantRole = 'GENERAL' | 'DEVELOPER' | 'TESTER' | 'BUSINESS_ANALYST' | 'PROJECT_MANAGER'

export interface RagQuestionRequest {
  question: string
  assistantRole?: AssistantRole
  conversationId?: string | null
  modelId?: string | null
}

export interface RagSourceReference {
  sourceId: string
  documentId: string
  documentVersionId: string
  documentTitle: string
  originalFilename: string
  versionNumber: number
  chunkIndexes: number[]
  relevanceScore?: number | null
}

export interface RagAnswerResponse {
  projectId: string
  conversationId: string
  question: string
  answer: string
  grounded: boolean
  retrievedChunkCount: number
  sources: RagSourceReference[]
  generatedAt: string
  modelName?: string | null
  assistantRole?: AssistantRole | null
}

export interface RagStreamEvent {
  type: 'metadata' | 'token' | 'done' | 'error' | string
  content?: string | null
  projectId?: string | null
  conversationId?: string | null
  question?: string | null
  grounded?: boolean | null
  retrievedChunkCount?: number | null
  sources?: RagSourceReference[] | null
  generatedAt?: string | null
  error?: string | null
  selectedModelId?: string | null
  selectedRole?: AssistantRole | null
  promptTokens?: number | null
  completionTokens?: number | null
  totalTokens?: number | null
}

export interface ChatModelOption {
  id: string
  displayName: string
  description?: string | null
  defaultModel: boolean
}

export interface StructuredOutputRequest {
  topic: string
  additionalInstructions?: string
  assistantRole?: AssistantRole
}

export interface StructuredOutputResponse<T> {
  projectId: string
  topic: string
  output: T
  retrievedChunkCount: number
  sources: RagSourceReference[]
  generatedAt: string
}

export interface TestStep {
  stepNumber: number
  action: string
  expectedOutcome: string
}

export interface TestScenario {
  scenarioId: string
  title: string
  scenarioType: string
  objective: string
  preconditions: string[]
  steps: TestStep[]
  expectedResult: string
  priority: string
  sourceIds: string[]
}

export interface TestScenarioOutput {
  scenarios: TestScenario[]
}

export interface ProjectSummaryOutput {
  title: string
  executiveSummary: string
  keyPoints: string[]
  decisions: string[]
  risks: string[]
  openQuestions: string[]
  sourceIds: string[]
}


export interface ActionItemsOutput {
  actionItems: ActionItem[]
}

export interface ActionItem {
  actionId: string
  description: string
  responsibleParty?: string | null
  priority?: string | null
  dueDate?: string | null
  dependencies?: string[] | null
  sourceIds?: string[] | null
}


export interface ProjectReportOutput {
  title: string
  reportingPeriod: string
  overallStatus: string
  executiveSummary: string
  accomplishments: string[]
  upcomingMilestones: string[]
  risks: string[]
  issues: string[]
  decisions: string[]
  actionItems: ActionItem[]
  openQuestions: string[]
  sourceIds: string[]
}
