export type DocumentStatus = 'ACTIVE' | 'DELETED' | string
export type ExtractionStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | string
export type EmbeddingStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | string

export interface DocumentResponse {
  id: string
  projectId: string
  title: string
  description?: string | null
  documentType: string
  status: DocumentStatus
  uploadedBy: string
}

export interface DocumentVersionResponse {
  id: string
  documentId: string
  versionNumber: number
  originalFilename: string
  mimeType: string
  fileSize: number
  checksumSha256: string
  current: boolean
  uploadedBy: string
  extractionStatus: ExtractionStatus
  extractedAt?: string | null
  embeddingStatus: EmbeddingStatus
  chunkCount?: number | null
  embeddedAt?: string | null
  embeddingError?: string | null
  createdAt: string
}

export interface DocumentExtractionResponse {
  documentVersionId: string
  versionNumber: number
  extractionStatus: ExtractionStatus
  extractedCharacterCount?: number | null
  extractedAt?: string | null
  extractionError?: string | null
}

export interface DocumentEmbeddingResponse {
  documentVersionId: string
  versionNumber: number
  embeddingStatus: EmbeddingStatus
  chunkCount?: number | null
  embeddedAt?: string | null
  embeddingError?: string | null
}

export interface EmbeddingRetryResponse {
  success: boolean
  message: string
  documentId: string
  versionId: string
}
