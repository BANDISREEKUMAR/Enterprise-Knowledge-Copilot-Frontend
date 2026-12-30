import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Eye, FileText, Loader2, MoreHorizontal, Plus, RefreshCw, RotateCcw, Trash2, Upload } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ProjectRequired } from '@/components/common/ProjectRequired'
import { EmptyState } from '@/components/common/EmptyState'
import { LoadingScreen } from '@/components/common/LoadingScreen'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useProjectContext } from '@/contexts/ProjectContext'
import { useAuth } from '@/contexts/AuthContext'
import { documentsApi, projectsApi } from '@/services/api'
import { getApiErrorMessage } from '@/services/api-client'
import { formatBytes, formatDateTime } from '@/lib/utils'
import { toast } from 'sonner'
import type { DocumentResponse, DocumentVersionResponse } from '@/types/document.types'

const ACCEPT = '.pdf,.docx,.xlsx,.pptx,.txt,.csv,.json,.png,.jpg,.jpeg'
const MAX_SIZE = 25 * 1024 * 1024
const MAX_UPLOAD_FILES = 15
const MAX_CONCURRENT_UPLOADS = 2
const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.xlsx', '.pptx', '.txt', '.csv', '.json', '.png', '.jpg', '.jpeg']

type UploadStatus = 'waiting' | 'uploading' | 'uploaded' | 'failed'
interface UploadQueueItem {
  id: string
  file: File
  title: string
  description: string
  progress: number
  status: UploadStatus
  error?: string
}

function statusBadge(status?: string | null) {
  const s = (status || '').toUpperCase()
  if (s === 'COMPLETED') return <Badge variant="success">Completed</Badge>
  if (s === 'FAILED') return <Badge variant="destructive">Failed</Badge>
  if (s === 'PROCESSING') return <Badge variant="warning">Processing</Badge>
  if (s === 'PENDING') return <Badge variant="secondary">Pending</Badge>
  return <Badge variant="outline">{status || 'Unknown'}</Badge>
}

function defaultTitleFromFilename(name: string) {
  return name.replace(/\.[^.]+$/, '') || name
}

function validateUploadFile(file: File): string | null {
  const lower = file.name.toLowerCase()
  const ok = ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext))
  if (!ok) return 'Unsupported file type. Allowed: PDF, DOCX, XLSX, PPTX, TXT, CSV, JSON, PNG, JPEG.'
  if (file.size > MAX_SIZE) return 'File exceeds the 25 MB limit.'
  return null
}

export function DocumentsPage() {
  const { selectedProjectId, selectedProjectIsOrgDefault } = useProjectContext()
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [uploadOpen, setUploadOpen] = useState(false)
  const [detailDoc, setDetailDoc] = useState<DocumentResponse | null>(null)
  const [deleteDoc, setDeleteDoc] = useState<DocumentResponse | null>(null)
  const [uploadQueue, setUploadQueue] = useState<UploadQueueItem[]>([])
  const [isUploading, setIsUploading] = useState(false)

  const membersQuery = useQuery({
    queryKey: ['projects', selectedProjectId, 'members'],
    queryFn: () => projectsApi.listMembers(selectedProjectId!),
    enabled: !!selectedProjectId,
    retry: false,
  })
  const currentMember = (membersQuery.data ?? []).find((m) => m.userId === user?.userId)
  const memberRole = currentMember?.projectRole
  const canMutateDocuments = memberRole
    ? (memberRole === 'OWNER' || memberRole === 'ADMIN' || memberRole === 'MEMBER')
    : membersQuery.isError || selectedProjectIsOrgDefault
      ? true // fallback: let backend enforce when role cannot be determined / org-wide access
      : false
  const canDeleteDocuments = canMutateDocuments

  const docsQuery = useQuery({
    queryKey: ['projects', selectedProjectId, 'documents'],
    queryFn: () => documentsApi.list(selectedProjectId!),
    enabled: !!selectedProjectId,
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => documentsApi.delete(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['projects', selectedProjectId, 'documents'] })
      toast.success('Document deleted.')
      setDeleteDoc(null)
      if (detailDoc?.id === deleteDoc?.id) setDetailDoc(null)
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Failed to delete document.')),
  })

  const updateQueueItem = (id: string, patch: Partial<UploadQueueItem>) => {
    setUploadQueue((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)))
  }

  const onFilesAdded = (files: FileList | null) => {
    if (!files || files.length === 0) return
    const selected = Array.from(files)
    setUploadQueue((prev) => {
      const next = [...prev]
      const errors: string[] = []
      for (const file of selected) {
        if (next.length >= MAX_UPLOAD_FILES) {
          errors.push(`You can upload up to ${MAX_UPLOAD_FILES} documents per session.`)
          break
        }
        const duplicate = next.some((item) => item.file.name === file.name && item.file.size === file.size && item.file.lastModified === file.lastModified)
        if (duplicate) {
          errors.push(`"${file.name}" is already in the queue.`)
          continue
        }
        const validationError = validateUploadFile(file)
        if (validationError) {
          errors.push(`"${file.name}": ${validationError}`)
          continue
        }
        next.push({
          id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2)}`,
          file,
          title: defaultTitleFromFilename(file.name),
          description: '',
          progress: 0,
          status: 'waiting',
        })
      }
      if (errors.length > 0) {
        toast.error(errors[0])
      }
      return next
    })
  }

  const removeQueueItem = (id: string) => {
    setUploadQueue((prev) => prev.filter((item) => item.id !== id || item.status === 'uploading'))
  }

  const retryQueueItem = (id: string) => {
    setUploadQueue((prev) => prev.map((item) => (item.id === id && item.status === 'failed' ? { ...item, status: 'waiting', progress: 0, error: undefined } : item)))
  }

  const uploadSingleItem = async (item: UploadQueueItem, projectId: string) => {
    updateQueueItem(item.id, { status: 'uploading', progress: 0, error: undefined })
    try {
      await documentsApi.upload(
        projectId,
        { title: item.title.trim() || defaultTitleFromFilename(item.file.name), description: item.description.trim() || undefined, file: item.file },
        (percent) => updateQueueItem(item.id, { progress: percent }),
      )
      updateQueueItem(item.id, { status: 'uploaded', progress: 100, error: undefined })
      await queryClient.invalidateQueries({ queryKey: ['projects', projectId, 'documents'] })
    } catch (e) {
      updateQueueItem(item.id, { status: 'failed', error: getApiErrorMessage(e, 'Upload failed.') })
    }
  }

  const runUploadQueue = async (retryOnlyId?: string) => {
    if (!selectedProjectId || isUploading) return
    const pending = uploadQueue.filter((item) => {
      if (item.status === 'uploading' || item.status === 'uploaded') return false
      if (retryOnlyId) return item.id === retryOnlyId && item.status === 'failed'
      return item.status === 'waiting' || item.status === 'failed'
    })
    if (pending.length === 0) {
      toast.error('No documents are ready to upload.')
      return
    }
    const invalid = pending.find((item) => !item.title.trim())
    if (invalid) {
      toast.error('Each document must have a title before upload.')
      return
    }

    setIsUploading(true)
    try {
      let index = 0
      const worker = async () => {
        while (index < pending.length) {
          const current = pending[index]
          index += 1
          // Skip if item was removed/changed meanwhile
          const latest = (await new Promise<UploadQueueItem | undefined>((resolve) => {
            setUploadQueue((prev) => {
              resolve(prev.find((x) => x.id === current.id))
              return prev
            })
          }))
          if (!latest || latest.status === 'uploaded' || latest.status === 'uploading') continue
          if (retryOnlyId && latest.id !== retryOnlyId) continue
          if (!latest.title.trim()) {
            updateQueueItem(latest.id, { status: 'failed', error: 'Title is required.' })
            continue
          }
          await uploadSingleItem(latest, selectedProjectId)
        }
      }
      const workers = Array.from({ length: Math.min(MAX_CONCURRENT_UPLOADS, pending.length) }, () => worker())
      await Promise.all(workers)
      await queryClient.invalidateQueries({ queryKey: ['projects', selectedProjectId, 'documents'] })
    } finally {
      setIsUploading(false)
    }
  }

  const docs = docsQuery.data ?? []
  const completedCount = uploadQueue.filter((i) => i.status === 'uploaded').length
  const failedCount = uploadQueue.filter((i) => i.status === 'failed').length
  const pendingCount = uploadQueue.filter((i) => i.status === 'waiting' || i.status === 'uploading').length
  const overallProgress = uploadQueue.length === 0 ? 0 : Math.round(uploadQueue.reduce((sum, item) => sum + (item.status === 'uploaded' ? 100 : item.progress), 0) / uploadQueue.length)
  const hasRetryable = uploadQueue.some((i) => i.status === 'failed')
  const hasPending = uploadQueue.some((i) => i.status === 'waiting' || i.status === 'failed')

  return (
    <div>
      <PageHeader
        title="Knowledge Documents"
        description="Upload, manage, and monitor project documents used for grounded AI responses."
        action={selectedProjectId && canMutateDocuments ? <Button onClick={() => setUploadOpen(true)}><Plus className="mr-2 h-4 w-4" />Upload document</Button> : undefined}
      />
      <div className="p-6 space-y-4">
        {!selectedProjectId ? (
          <ProjectRequired message="Choose a project to manage its knowledge documents." />
        ) : docsQuery.isLoading ? (
          <LoadingScreen label="Loading documents..." />
        ) : docsQuery.isError ? (
          <Card><CardContent className="p-6 text-sm text-destructive">{getApiErrorMessage(docsQuery.error, 'Failed to load documents.')}</CardContent></Card>
        ) : docs.length === 0 ? (
          <EmptyState icon={FileText} title="No documents yet" description="Upload project documents to make them available for extraction, embedding, and grounded AI answers." action={canMutateDocuments ? <Button onClick={() => setUploadOpen(true)}><Upload className="mr-2 h-4 w-4" />Upload document</Button> : undefined} />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Project documents</CardTitle>
              <CardDescription>{docs.length} document{docs.length === 1 ? '' : 's'} in this project.</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {docs.map((doc) => (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <button className="font-medium text-left hover:underline" onClick={() => setDetailDoc(doc)}>{doc.title}</button>
                      </TableCell>
                      <TableCell><Badge variant="outline">{doc.documentType}</Badge></TableCell>
                      <TableCell><Badge variant={doc.status === 'ACTIVE' ? 'success' : 'secondary'}>{doc.status}</Badge></TableCell>
                      <TableCell className="max-w-[320px] truncate text-muted-foreground">{doc.description || '—'}</TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setDetailDoc(doc)}><Eye className="mr-2 h-4 w-4" />View details</DropdownMenuItem>
                            <DropdownMenuItem onClick={async () => { try { await documentsApi.download(doc.id); } catch (e) { toast.error(getApiErrorMessage(e, 'Download failed.')) } }}><Download className="mr-2 h-4 w-4" />Download current version</DropdownMenuItem>
                            {canDeleteDocuments && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeleteDoc(doc)}><Trash2 className="mr-2 h-4 w-4" />Delete</DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Upload dialog */}
      <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Upload knowledge documents</DialogTitle>
            <DialogDescription>
              Upload up to {MAX_UPLOAD_FILES} documents in one session. Supported formats: PDF, DOCX, XLSX, PPTX, TXT, CSV, JSON, PNG, JPEG. Max 25 MB per file.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="docFiles">Files</Label>
              <Input
                id="docFiles"
                type="file"
                accept={ACCEPT}
                multiple
                onChange={(e) => { onFilesAdded(e.target.files); e.currentTarget.value = '' }}
                disabled={isUploading}
              />
              <p className="text-xs text-muted-foreground">
                You can add more files without losing the existing queue. Duplicate files are skipped.
              </p>
            </div>

            {uploadQueue.length > 0 && (
              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-sm font-medium">Upload queue</p>
                    <p className="text-xs text-muted-foreground">
                      {completedCount} completed • {pendingCount} pending • {failedCount} failed • {uploadQueue.length}/{MAX_UPLOAD_FILES} selected
                    </p>
                  </div>
                  <div className="min-w-[180px] space-y-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div className="h-full bg-primary transition-all" style={{ width: `${overallProgress}%` }} />
                    </div>
                    <p className="text-xs text-muted-foreground text-right">Overall: {overallProgress}%</p>
                  </div>
                </div>

                <div className="space-y-3">
                  {uploadQueue.map((item) => (
                    <div key={item.id} className="rounded-md border p-3">
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0 flex-1 space-y-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-medium">{item.file.name}</p>
                            <Badge variant="outline">{formatBytes(item.file.size)}</Badge>
                            <Badge variant={item.status === 'uploaded' ? 'success' : item.status === 'failed' ? 'destructive' : item.status === 'uploading' ? 'warning' : 'secondary'}>
                              {item.status === 'waiting' ? 'Waiting' : item.status === 'uploading' ? 'Uploading' : item.status === 'uploaded' ? 'Uploaded' : 'Failed'}
                            </Badge>
                          </div>

                          <div className="grid gap-3 md:grid-cols-2">
                            <div className="space-y-1">
                              <Label htmlFor={`title-${item.id}`} className="text-xs">Title</Label>
                              <Input
                                id={`title-${item.id}`}
                                value={item.title}
                                onChange={(e) => updateQueueItem(item.id, { title: e.target.value })}
                                disabled={item.status === 'uploading' || item.status === 'uploaded'}
                                placeholder="Document title"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label htmlFor={`desc-${item.id}`} className="text-xs">Description <span className="text-muted-foreground font-normal">(optional)</span></Label>
                              <Input
                                id={`desc-${item.id}`}
                                value={item.description}
                                onChange={(e) => updateQueueItem(item.id, { description: e.target.value })}
                                disabled={item.status === 'uploading' || item.status === 'uploaded'}
                                placeholder="Optional description"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                              <div className="h-full bg-primary transition-all" style={{ width: `${item.status === 'uploaded' ? 100 : item.progress}%` }} />
                            </div>
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>{item.status === 'uploaded' ? 'Upload complete' : item.status === 'uploading' ? 'Uploading...' : item.status === 'failed' ? 'Upload failed' : 'Ready to upload'}</span>
                              <span>{item.status === 'uploaded' ? 100 : item.progress}%</span>
                            </div>
                          </div>

                          {item.error && <p className="text-xs text-destructive">{item.error}</p>}
                        </div>

                        <div className="flex items-center gap-2">
                          {item.status === 'failed' && (
                            <Button variant="outline" size="sm" onClick={() => void runUploadQueue(item.id)} disabled={isUploading}>
                              <RotateCcw className="mr-2 h-4 w-4" />Retry
                            </Button>
                          )}
                          {(item.status === 'waiting' || item.status === 'failed') && (
                            <Button variant="ghost" size="sm" onClick={() => removeQueueItem(item.id)} disabled={isUploading}>
                              <Trash2 className="mr-2 h-4 w-4" />Remove
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            {uploadQueue.length > 0 && !isUploading && (
              <Button variant="outline" onClick={() => setUploadQueue([])} disabled={isUploading}>Clear queue</Button>
            )}
            <Button variant="outline" onClick={() => setUploadOpen(false)}>{isUploading ? 'Close (uploads continue)' : 'Close'}</Button>
            <Button onClick={() => void runUploadQueue()} disabled={isUploading || !hasPending || uploadQueue.length === 0}>
              {isUploading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Uploading...</> : hasRetryable && !uploadQueue.some((i) => i.status === 'waiting') ? 'Retry failed uploads' : 'Upload documents'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail dialog */}
      <Dialog open={!!detailDoc} onOpenChange={(v) => { if (!v) setDetailDoc(null) }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          {detailDoc && selectedProjectId && (
            <DocumentDetail
              doc={detailDoc}
              canMutate={canMutateDocuments}
              onClose={() => setDetailDoc(null)}
              onDeleted={() => { setDetailDoc(null); queryClient.invalidateQueries({ queryKey: ['projects', selectedProjectId, 'documents'] }) }}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <AlertDialog open={!!deleteDoc} onOpenChange={(v) => { if (!v) setDeleteDoc(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete document</AlertDialogTitle>
            <AlertDialogDescription>
              This will delete "{deleteDoc?.title}" and its versions from the project. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => deleteDoc && deleteMutation.mutate(deleteDoc.id)} disabled={deleteMutation.isPending}>
              {deleteMutation.isPending ? 'Deleting...' : 'Delete document'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function DocumentDetail({ doc, canMutate, onClose }: { doc: DocumentResponse; canMutate: boolean; onClose: () => void; onDeleted: () => void }) {
  const queryClient = useQueryClient()
  const [previewVersion, setPreviewVersion] = useState<number | null>(null)
  const [extractedText, setExtractedText] = useState<string | null>(null)
  const [loadingText, setLoadingText] = useState(false)
  const [versionFile, setVersionFile] = useState<File | null>(null)
  const [versionUploading, setVersionUploading] = useState(false)

  const versionsQuery = useQuery({
    queryKey: ['documents', doc.id, 'versions'],
    queryFn: () => documentsApi.listVersions(doc.id),
    refetchInterval: (query) => {
      const data = query.state.data as DocumentVersionResponse[] | undefined
      if (!data) return false
      const pending = data.some((v) => ['PENDING', 'PROCESSING'].includes((v.extractionStatus || '').toUpperCase()) || ['PENDING', 'PROCESSING'].includes((v.embeddingStatus || '').toUpperCase()))
      return pending ? 5000 : false
    },
  })

  const versions = useMemo(() => (versionsQuery.data ?? []).slice().sort((a, b) => b.versionNumber - a.versionNumber), [versionsQuery.data])

  useEffect(() => {
    if (previewVersion == null && versions.length > 0) setPreviewVersion(versions[0].versionNumber)
  }, [versions, previewVersion])

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['documents', doc.id, 'versions'] })

  const handleUploadVersion = async () => {
    if (!versionFile) return
    const name = versionFile.name.toLowerCase()
    const ok = ['.pdf','.docx','.xlsx','.pptx','.txt','.csv','.json','.png','.jpg','.jpeg'].some((ext) => name.endsWith(ext))
    if (!ok) { toast.error('Unsupported file type.'); return }
    if (versionFile.size > MAX_SIZE) { toast.error('File is too large (max 25 MB).'); return }
    setVersionUploading(true)
    try {
      await documentsApi.uploadVersion(doc.id, versionFile)
      toast.success('New version uploaded.')
      setVersionFile(null)
      refresh()
    } catch (e) {
      toast.error(getApiErrorMessage(e, 'Failed to upload new version.'))
    } finally {
      setVersionUploading(false)
    }
  }

  const loadExtractedText = async (versionNumber: number) => {
    setLoadingText(true)
    setExtractedText(null)
    try {
      const text = await documentsApi.getExtractedText(doc.id, versionNumber)
      setExtractedText(text)
      setPreviewVersion(versionNumber)
    } catch (e) {
      toast.error(getApiErrorMessage(e, 'Failed to load extracted text.'))
    } finally {
      setLoadingText(false)
    }
  }

  const doReprocess = async (versionNumber: number) => {
    try {
      await documentsApi.reprocessEmbedding(doc.id, versionNumber)
      toast.success('Embedding reprocess started.')
      refresh()
    } catch (e) { toast.error(getApiErrorMessage(e, 'Failed to reprocess embeddings.')) }
  }

  const doRetry = async (versionId: string) => {
    try {
      const res = await documentsApi.retryEmbedding(doc.id, versionId)
      toast.success(res.message || 'Embedding retry started.')
      refresh()
    } catch (e) { toast.error(getApiErrorMessage(e, 'Failed to retry embedding.')) }
  }

  return (
    <div className="space-y-5">
      <DialogHeader>
        <DialogTitle className="pr-8">{doc.title}</DialogTitle>
        <DialogDescription>{doc.description || 'No description provided.'}</DialogDescription>
      </DialogHeader>

      <div className="flex flex-wrap gap-2 text-sm">
        <Badge variant="outline">{doc.documentType}</Badge>
        <Badge variant={doc.status === 'ACTIVE' ? 'success' : 'secondary'}>{doc.status}</Badge>
        <span className="text-muted-foreground">Document ID: <span className="font-mono text-xs">{doc.id}</span></span>
      </div>

      {canMutate && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Upload new version</CardTitle>
            <CardDescription>Add a newer version of this document.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label htmlFor="versionFile">File</Label>
              <Input id="versionFile" type="file" accept={ACCEPT} onChange={(e) => setVersionFile(e.target.files?.[0] ?? null)} />
            </div>
            <Button onClick={handleUploadVersion} disabled={!versionFile || versionUploading}>
              {versionUploading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Uploading...</> : <><Upload className="mr-2 h-4 w-4" />Upload version</>}
            </Button>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Versions</CardTitle>
            <CardDescription>Extraction and embedding status are tracked separately per version.</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={refresh}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
        </CardHeader>
        <CardContent>
          {versionsQuery.isLoading ? (
            <div className="text-sm text-muted-foreground">Loading versions...</div>
          ) : versionsQuery.isError ? (
            <div className="text-sm text-destructive">{getApiErrorMessage(versionsQuery.error, 'Failed to load versions.')}</div>
          ) : versions.length === 0 ? (
            <div className="text-sm text-muted-foreground">No versions found.</div>
          ) : (
            <div className="space-y-3">
              {versions.map((v) => (
                <div key={v.id} className="rounded-lg border p-4">
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">Version {v.versionNumber}</span>
                        {v.current && <Badge variant="success">Current</Badge>}
                        <span className="text-sm text-muted-foreground truncate">{v.originalFilename}</span>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>{formatBytes(v.fileSize)}</span>
                        <span>{v.mimeType}</span>
                        <span>Uploaded {formatDateTime(v.createdAt)}</span>
                        {v.chunkCount != null && <span>{v.chunkCount} chunks</span>}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-xs text-muted-foreground">Extraction:</span>{statusBadge(v.extractionStatus)}
                        <span className="ml-2 text-xs text-muted-foreground">Embedding:</span>{statusBadge(v.embeddingStatus)}
                      </div>
                      {v.embeddingError && <p className="text-xs text-destructive mt-1">Embedding error: {v.embeddingError}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => loadExtractedText(v.versionNumber)}><Eye className="mr-2 h-4 w-4" />Preview text</Button>
                      <Button variant="outline" size="sm" onClick={async () => { try { await documentsApi.download(doc.id, v.versionNumber) } catch (e) { toast.error(getApiErrorMessage(e, 'Download failed.')) } }}><Download className="mr-2 h-4 w-4" />Download</Button>
                      {canMutate && <Button variant="outline" size="sm" onClick={() => doReprocess(v.versionNumber)}><RefreshCw className="mr-2 h-4 w-4" />Reprocess</Button>}
                      {canMutate && <Button variant="outline" size="sm" onClick={() => doRetry(v.id)}><RotateCcw className="mr-2 h-4 w-4" />Retry</Button>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Extracted text preview</CardTitle>
          <CardDescription>
            {previewVersion ? `Showing extracted text for version ${previewVersion}.` : 'Select a version to preview extracted text.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loadingText ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading extracted text...</div>
          ) : extractedText != null ? (
            <pre className="max-h-[360px] overflow-auto whitespace-pre-wrap rounded-md border bg-muted/30 p-4 text-sm leading-6">{extractedText || 'No extracted text available.'}</pre>
          ) : (
            <p className="text-sm text-muted-foreground">No preview loaded. Use “Preview text” on a version.</p>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button variant="outline" onClick={onClose}>Close</Button>
      </div>
    </div>
  )
}
