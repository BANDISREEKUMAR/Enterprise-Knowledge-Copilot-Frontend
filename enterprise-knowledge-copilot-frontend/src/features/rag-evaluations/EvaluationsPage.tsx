import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FlaskConical, Loader2, Play, Plus } from 'lucide-react'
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useProjectContext } from '@/contexts/ProjectContext'
import { documentsApi, evaluationsApi } from '@/services/api'
import { getApiErrorMessage } from '@/services/api-client'
import { formatDateTime } from '@/lib/utils'
import { toast } from 'sonner'
import type { AssistantRole } from '@/types/rag.types'
import type { RagEvaluationResultResponse } from '@/types/evaluation.types'

const roles: { value: AssistantRole; label: string }[] = [
  { value: 'GENERAL', label: 'General' },
  { value: 'DEVELOPER', label: 'Developer' },
  { value: 'TESTER', label: 'Tester' },
  { value: 'BUSINESS_ANALYST', label: 'Business Analyst' },
  { value: 'PROJECT_MANAGER', label: 'Project Manager' },
]

export function EvaluationsPage() {
  const { selectedProjectId } = useProjectContext()
  const queryClient = useQueryClient()
  const [createOpen, setCreateOpen] = useState(false)
  const [results, setResults] = useState<RagEvaluationResultResponse[] | null>(null)

  const casesQuery = useQuery({
    queryKey: ['projects', selectedProjectId, 'eval-cases'],
    queryFn: () => evaluationsApi.listCases(selectedProjectId!),
    enabled: !!selectedProjectId,
  })
  const docsQuery = useQuery({
    queryKey: ['projects', selectedProjectId, 'documents'],
    queryFn: () => documentsApi.list(selectedProjectId!),
    enabled: !!selectedProjectId && createOpen,
  })

  const [name, setName] = useState('')
  const [question, setQuestion] = useState('')
  const [expectedAnswer, setExpectedAnswer] = useState('')
  const [assistantRole, setAssistantRole] = useState<AssistantRole>('TESTER')
  const [selectedDocId, setSelectedDocId] = useState('')
  const [versionIdsText, setVersionIdsText] = useState('') // comma/line separated UUIDs
  const [availableVersions, setAvailableVersions] = useState<{ id: string; label: string }[]>([])
  const [selectedVersionIds, setSelectedVersionIds] = useState<string[]>([])

  const loadVersions = async (documentId: string) => {
    setSelectedDocId(documentId)
    setAvailableVersions([])
    if (!documentId) return
    try {
      const versions = await documentsApi.listVersions(documentId)
      setAvailableVersions(versions.map((v) => ({ id: v.id, label: `v${v.versionNumber} — ${v.originalFilename}${v.current ? ' (current)' : ''}` })))
    } catch (e) {
      toast.error(getApiErrorMessage(e, 'Failed to load document versions.'))
    }
  }

  const toggleVersion = (id: string) => {
    setSelectedVersionIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])
  }

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!selectedProjectId) throw new Error('No project selected')
      const manualIds = versionIdsText.split(/[\n,]/).map((s) => s.trim()).filter(Boolean)
      const allIds = Array.from(new Set([...selectedVersionIds, ...manualIds]))
      if (!name.trim()) throw new Error('Name is required')
      if (!question.trim()) throw new Error('Question is required')
      if (!expectedAnswer.trim()) throw new Error('Expected answer is required')
      if (allIds.length === 0) throw new Error('Select or enter at least one expected document version ID')
      return evaluationsApi.createCase(selectedProjectId, {
        name: name.trim(),
        question: question.trim(),
        expectedAnswer: expectedAnswer.trim(),
        expectedDocumentVersionIds: allIds,
        assistantRole,
      })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['projects', selectedProjectId, 'eval-cases'] })
      toast.success('Evaluation case created.')
      setCreateOpen(false)
      setName(''); setQuestion(''); setExpectedAnswer(''); setVersionIdsText(''); setSelectedVersionIds([]); setSelectedDocId(''); setAvailableVersions([])
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Failed to create evaluation case.')),
  })

  const runMutation = useMutation({
    mutationFn: () => evaluationsApi.run(selectedProjectId!),
    onSuccess: (data) => {
      setResults(data)
      toast.success(`Evaluation completed. ${data.length} result${data.length === 1 ? '' : 's'} returned.`)
    },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Failed to run evaluation.')),
  })

  const cases = casesQuery.data ?? []

  return (
    <div>
      <PageHeader
        title="RAG Evaluations"
        description="Evaluate retrieval and answer quality for project knowledge."
        action={selectedProjectId ? (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(true)}><Plus className="mr-2 h-4 w-4" />New case</Button>
            <Button onClick={() => runMutation.mutate()} disabled={runMutation.isPending || cases.length === 0}>
              {runMutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Running...</> : <><Play className="mr-2 h-4 w-4" />Run evaluation</>}
            </Button>
          </div>
        ) : undefined}
      />
      <div className="p-6 space-y-6">
        {!selectedProjectId ? (
          <ProjectRequired message="Select a project to manage RAG evaluation cases and run evaluations." />
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Evaluation cases</CardTitle>
                <CardDescription>Define expected answers and source document versions to measure RAG quality.</CardDescription>
              </CardHeader>
              <CardContent>
                {casesQuery.isLoading ? <LoadingScreen label="Loading evaluation cases..." className="min-h-[180px] py-6" /> :
                 casesQuery.isError ? <p className="text-sm text-destructive">{getApiErrorMessage(casesQuery.error, 'Failed to load evaluation cases.')}</p> :
                 cases.length === 0 ? <EmptyState icon={FlaskConical} title="No evaluation cases" description="Create an evaluation case to measure retrieval precision, groundedness, and answer relevance." action={<Button onClick={() => setCreateOpen(true)}><Plus className="mr-2 h-4 w-4" />Create case</Button>} /> : (
                  <Table>
                    <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Question</TableHead><TableHead>Role</TableHead><TableHead>Expected versions</TableHead><TableHead>Active</TableHead><TableHead>Created</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {cases.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell className="font-medium">{c.name}</TableCell>
                          <TableCell className="max-w-[320px] truncate">{c.question}</TableCell>
                          <TableCell><Badge variant="outline">{c.assistantRole || '—'}</Badge></TableCell>
                          <TableCell>{c.expectedDocumentVersionIds?.length ?? 0}</TableCell>
                          <TableCell><Badge variant={c.active ? 'success' : 'secondary'}>{c.active ? 'Active' : 'Inactive'}</Badge></TableCell>
                          <TableCell className="text-muted-foreground">{formatDateTime(c.createdAt)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                 )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Evaluation results</CardTitle>
                <CardDescription>{results ? `Showing ${results.length} result(s) from the latest run.` : 'Run an evaluation to see results here.'}</CardDescription>
              </CardHeader>
              <CardContent>
                {!results ? (
                  <p className="text-sm text-muted-foreground">No results yet.</p>
                ) : results.length === 0 ? (
                  <p className="text-sm text-muted-foreground">The evaluation run returned no results.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Case</TableHead>
                          <TableHead>Pass</TableHead>
                          <TableHead>Precision</TableHead>
                          <TableHead>Recall</TableHead>
                          <TableHead>F1</TableHead>
                          <TableHead>Groundedness</TableHead>
                          <TableHead>Answer relevance</TableHead>
                          <TableHead>Source coverage</TableHead>
                          <TableHead>Invalid citations</TableHead>
                          <TableHead>Unsupported</TableHead>
                          <TableHead>Feedback</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {results.map((r) => (
                          <TableRow key={r.id}>
                            <TableCell className="font-mono text-xs">{r.evaluationCaseId.slice(0, 8)}…</TableCell>
                            <TableCell>{r.passed ? <Badge variant="success">Pass</Badge> : <Badge variant="destructive">Fail</Badge>}</TableCell>
                            <TableCell>{r.retrievalPrecision.toFixed(3)}</TableCell>
                            <TableCell>{r.retrievalRecall.toFixed(3)}</TableCell>
                            <TableCell>{r.retrievalF1.toFixed(3)}</TableCell>
                            <TableCell>{r.groundednessScore.toFixed(3)}</TableCell>
                            <TableCell>{r.answerRelevanceScore.toFixed(3)}</TableCell>
                            <TableCell>{r.sourceCoverage.toFixed(3)}</TableCell>
                            <TableCell>{r.invalidCitationCount}</TableCell>
                            <TableCell>{r.unsupportedAnswer ? 'Yes' : 'No'}</TableCell>
                            <TableCell className="max-w-[280px] truncate text-muted-foreground" title={r.evaluatorFeedback || ''}>{r.evaluatorFeedback || '—'}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Create evaluation case</DialogTitle>
            <DialogDescription>Define a question, expected answer, and the document versions that should be retrieved.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Authentication retrieval test" /></div>
            <div className="space-y-2"><Label>Question</Label><Textarea value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What authentication mechanism is used?" /></div>
            <div className="space-y-2"><Label>Expected answer</Label><Textarea value={expectedAnswer} onChange={(e) => setExpectedAnswer(e.target.value)} placeholder="The application uses JWT authentication." /></div>
            <div className="space-y-2">
              <Label>Assistant role</Label>
              <Select value={assistantRole} onValueChange={(v) => setAssistantRole(v as AssistantRole)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{roles.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Expected document versions</Label>
              <p className="text-xs text-muted-foreground">Pick a document to load its versions, then select versions. You can also paste version IDs manually.</p>
              <Select value={selectedDocId} onValueChange={loadVersions}>
                <SelectTrigger><SelectValue placeholder={docsQuery.isLoading ? 'Loading documents...' : 'Select a document'} /></SelectTrigger>
                <SelectContent>
                  {(docsQuery.data ?? []).map((d) => <SelectItem key={d.id} value={d.id}>{d.title}</SelectItem>)}
                </SelectContent>
              </Select>
              {availableVersions.length > 0 && (
                <div className="rounded-md border p-3 space-y-2 max-h-40 overflow-auto">
                  {availableVersions.map((v) => (
                    <label key={v.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={selectedVersionIds.includes(v.id)} onChange={() => toggleVersion(v.id)} />
                      <span>{v.label}</span>
                      <span className="ml-auto font-mono text-[10px] text-muted-foreground">{v.id.slice(0, 8)}…</span>
                    </label>
                  ))}
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="manualIds" className="text-xs">Manual version IDs (optional, comma or line separated)</Label>
                <Textarea id="manualIds" value={versionIdsText} onChange={(e) => setVersionIdsText(e.target.value)} placeholder="UUID-1, UUID-2" className="min-h-[72px]" />
              </div>
              {selectedVersionIds.length > 0 && <p className="text-xs text-muted-foreground">Selected: {selectedVersionIds.length} version(s)</p>}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={() => createMutation.mutate()} disabled={createMutation.isPending}>{createMutation.isPending ? 'Creating...' : 'Create case'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
