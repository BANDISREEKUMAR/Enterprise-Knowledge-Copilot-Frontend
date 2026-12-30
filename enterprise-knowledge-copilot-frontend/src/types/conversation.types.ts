export interface ChatMessageResponse {
  id: string
  senderType: 'USER' | 'ASSISTANT' | string
  content: string
  modelName?: string | null
  promptTokens?: number | null
  completionTokens?: number | null
  totalTokens?: number | null
  createdAt: string
}

export interface ConversationSummaryResponse {
  id: string
  projectId: string
  projectName: string
  title: string
  status: string
  createdAt: string
  updatedAt: string
}

export interface ConversationDetailResponse {
  id: string
  projectId: string
  projectName: string
  title: string
  status: string
  createdAt: string
  updatedAt: string
  messages: ChatMessageResponse[]
}

export interface CreateConversationRequest {
  title?: string
}

export interface CreateConversationShareRequest {
  expiresInHours: number
}

export interface ConversationShareResponse {
  conversationId: string
  shareUrl: string
  expiresAt: string
}
