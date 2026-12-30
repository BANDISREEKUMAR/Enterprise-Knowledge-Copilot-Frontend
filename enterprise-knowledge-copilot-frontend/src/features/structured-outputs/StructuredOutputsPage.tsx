import { useMemo, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { Boxes, Copy, Download, Loader2, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ProjectRequired } from '@/components/common/ProjectRequired'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useProjectContext } from '@/contexts/ProjectContext'
import { structuredOutputsApi } from '@/services/api'
import { getApiErrorMessage } from '@/services/api-client'
import { formatDateTime } from '@/lib/utils'
import { toast } from 'sonner'
import type { AssistantRole, ActionItemsOutput, ProjectReportOutput, ProjectSummaryOutput, StructuredOutputRequest, StructuredOutputResponse, TestScenarioOutput } from '@/types/rag.types'

const roles: { value: AssistantRole; label: string }[] = [
  { value: 'GENERAL', label: 'General' },
  { value: 'DEVELOPER', label: 'Developer' },
  { value: 'TESTER', label: 'Tester' },
  { value: 'BUSINESS_ANALYST', label: 'Business Analyst' },
  { value: 'PROJECT_MANAGER', label: 'Project Manager' },
]

type TabKey = 'test-scenarios' | 'summary' | 'action-items' | 'project-report'

export function StructuredOutputsPage() {
  const { selectedProjectId } = useProjectContext()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = (searchParams.get('tab') as TabKey) || 'test-scenarios'
  const [topic, setTopic] = useState('')
  const [additionalInstructions, setAdditionalInstructions] = useState('')
  const [assistantRole, setAssistantRole] = useState<AssistantRole>('GENERAL')
  const [result, setResult] = useState<StructuredOutputResponse<unknown> | null>(null)

  const setTab = (t: string) => { setSearchParams({ tab: t }); setResult(null) }

  const mutation = useMutation({
    mutationFn: async () => {
      if (!selectedProjectId) throw new Error('No project selected')
      const payload: StructuredOutputRequest = {
        topic: topic.trim(),
        additionalInstructions: additionalInstructions.trim() || undefined,
        assistantRole,
      }
      if (!payload.topic) throw new Error('Topic is required')
      if (tab === 'test-scenarios') return structuredOutputsApi.testScenarios(selectedProjectId, payload)
      if (tab === 'summary') return structuredOutputsApi.summary(selectedProjectId, payload)
      if (tab === 'action-items') return structuredOutputsApi.actionItems(selectedProjectId, payload)
      return structuredOutputsApi.projectReport(selectedProjectId, payload)
    },
    onSuccess: (data) => { setResult(data as StructuredOutputResponse<unknown>); toast.success('Structured output generated.') },
    onError: (e) => toast.error(getApiErrorMessage(e, 'Failed to generate output.')),
  })

  const copyJson = async () => {
    if (!result) return
    try { await navigator.clipboard.writeText(JSON.stringify(result, null, 2)); toast.success('JSON copied.') } catch { toast.error('Copy failed.') }
  }
  const downloadJson = () => {
    if (!result) return
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${tab}-${selectedProjectId || 'project'}.json`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const title = useMemo(() => {
    switch (tab) {
      case 'test-scenarios': return 'Test Scenarios'
      case 'summary': return 'Project Summary'
      case 'action-items': return 'Action Items'
      case 'project-report': return 'Project Report'
      default: return 'Structured Output'
    }
  }, [tab])

  return (
    <div>
      <PageHeader title="Structured AI Outputs" description="Generate structured deliverables from your project knowledge." />
      <div className="p-6 space-y-6">
        {!selectedProjectId ? (
          <ProjectRequired message="Select a project to generate structured outputs from its knowledge documents." />
        ) : (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2"><Boxes className="h-5 w-5 text-primary" />Generate output</CardTitle>
                <CardDescription>Choose an output type, provide a topic, and generate a grounded structured result.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Tabs value={tab} onValueChange={setTab}>
                  <TabsList className="flex flex-wrap h-auto gap-1">
                    <TabsTrigger value="test-scenarios">Test Scenarios</TabsTrigger>
                    <TabsTrigger value="summary">Project Summary</TabsTrigger>
                    <TabsTrigger value="action-items">Action Items</TabsTrigger>
                    <TabsTrigger value="project-report">Project Report</TabsTrigger>
                  </TabsList>
                </Tabs>

                <div className="grid gap-4 lg:grid-cols-[1fr_220px]">
                  <div className="space-y-2">
                    <Label htmlFor="topic">Topic *</Label>
                    <Input id="topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={tab === 'test-scenarios' ? 'e.g. Authentication module' : tab === 'summary' ? 'e.g. Authentication architecture' : tab === 'action-items' ? 'e.g. Sprint planning follow-ups' : 'e.g. Q4 delivery status'} maxLength={2000} />
                  </div>
                  <div className="space-y-2">
                    <Label>Assistant role</Label>
                    <Select value={assistantRole} onValueChange={(v) => setAssistantRole(v as AssistantRole)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>{roles.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="instructions">Additional instructions <span className="text-muted-foreground font-normal">(optional)</span></Label>
                  <Textarea id="instructions" value={additionalInstructions} onChange={(e) => setAdditionalInstructions(e.target.value)} placeholder="Focus on security and edge cases..." maxLength={2000} />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-muted-foreground">The result is generated from retrieved project knowledge. Review before use.</p>
                  <Button onClick={() => mutation.mutate()} disabled={mutation.isPending || !topic.trim()}>
                    {mutation.isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Generating...</> : <><Sparkles className="mr-2 h-4 w-4" />Generate {title}</>}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {result && (
              <Card>
                <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <CardTitle className="text-base">{title} result</CardTitle>
                    <CardDescription>
                      Topic: {result.topic} • Retrieved chunks: {result.retrievedChunkCount} • Generated {formatDateTime(result.generatedAt)}
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" onClick={copyJson}><Copy className="mr-2 h-4 w-4" />Copy JSON</Button>
                    <Button variant="outline" size="sm" onClick={downloadJson}><Download className="mr-2 h-4 w-4" />Download JSON</Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {tab === 'test-scenarios' && <TestScenariosView data={(result as StructuredOutputResponse<TestScenarioOutput>).output} />}
                  {tab === 'summary' && <SummaryView data={(result as StructuredOutputResponse<ProjectSummaryOutput>).output} />}
                  {tab === 'action-items' && <ActionItemsView data={(result as StructuredOutputResponse<ActionItemsOutput>).output} />}
                  {tab === 'project-report' && <ProjectReportView data={(result as StructuredOutputResponse<ProjectReportOutput>).output} />}

                  <div>
                    <h4 className="text-sm font-semibold mb-2">Sources</h4>
                    {result.sources?.length ? (
                      <div className="grid gap-2 md:grid-cols-2">
                        {result.sources.map((s, i) => (
                          <div key={`${s.sourceId}-${i}`} className="rounded-md border p-3 text-sm">
                            <div className="flex items-center gap-2"><Badge variant="secondary">{s.sourceId}</Badge><span className="font-medium truncate">{s.documentTitle}</span></div>
                            <p className="mt-1 text-muted-foreground text-xs">{s.originalFilename} • v{s.versionNumber} • relevance {typeof s.relevanceScore === 'number' ? s.relevanceScore.toFixed(3) : '—'}</p>
                          </div>
                        ))}
                      </div>
                    ) : <p className="text-sm text-muted-foreground">No sources returned.</p>}
                  </div>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  )
}

function TestScenariosView({ data }: { data: TestScenarioOutput }) {
  const scenarios = data?.scenarios ?? []
  if (!scenarios.length) return <p className="text-sm text-muted-foreground">No test scenarios were returned.</p>
  return (
    <div className="space-y-4">
      {scenarios.map((s) => (
        <div key={s.scenarioId} className="rounded-lg border p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">{s.scenarioId}</Badge>
            <h4 className="font-semibold">{s.title}</h4>
            <Badge variant="secondary">{s.scenarioType}</Badge>
            <Badge variant={s.priority === 'CRITICAL' || s.priority === 'HIGH' ? 'destructive' : s.priority === 'MEDIUM' ? 'warning' : 'muted'}>{s.priority}</Badge>
          </div>
          <p className="mt-2 text-sm"><span className="font-medium">Objective:</span> {s.objective}</p>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Preconditions</p>
              {s.preconditions?.length ? <ul className="list-disc pl-5 text-sm space-y-1">{s.preconditions.map((p, i) => <li key={i}>{p}</li>)}</ul> : <p className="text-sm text-muted-foreground">None</p>}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Expected result</p>
              <p className="text-sm">{s.expectedResult}</p>
            </div>
          </div>
          <div className="mt-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Steps</p>
            <Table>
              <TableHeader><TableRow><TableHead className="w-16">#</TableHead><TableHead>Action</TableHead><TableHead>Expected outcome</TableHead></TableRow></TableHeader>
              <TableBody>
                {(s.steps || []).map((step) => (
                  <TableRow key={step.stepNumber}><TableCell>{step.stepNumber}</TableCell><TableCell>{step.action}</TableCell><TableCell>{step.expectedOutcome}</TableCell></TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Sources: {s.sourceIds?.join(', ') || '—'}</p>
        </div>
      ))}
    </div>
  )
}

function ListBlock({ title, items }: { title: string; items?: string[] }) {
  return (
    <div>
      <h4 className="text-sm font-semibold mb-2">{title}</h4>
      {items?.length ? <ul className="list-disc pl-5 text-sm space-y-1">{items.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="text-sm text-muted-foreground">None.</p>}
    </div>
  )
}

function SummaryView({ data }: { data: ProjectSummaryOutput }) {
  if (!data) return null
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">{data.title}</h3>
        <p className="mt-2 text-sm leading-7 text-muted-foreground whitespace-pre-wrap">{data.executiveSummary}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <ListBlock title="Key points" items={data.keyPoints} />
        <ListBlock title="Decisions" items={data.decisions} />
        <ListBlock title="Risks" items={data.risks} />
        <ListBlock title="Open questions" items={data.openQuestions} />
      </div>
      <p className="text-xs text-muted-foreground">Sources: {data.sourceIds?.join(', ') || '—'}</p>
    </div>
  )
}

function ActionItemsView({ data }: { data: ActionItemsOutput }) {
  const items = data?.actionItems ?? []

  if (!items.length) {
    return (
      <p className="text-sm text-muted-foreground">
        No action items were identified in the retrieved project documents.
      </p>
    )
  }

  // Normalize missing, null, empty and whitespace-only values.
  const getValue = (
    value: string | null | undefined,
    fallback = 'UNSPECIFIED'
  ): string => {
    const normalized = value?.trim()
    return normalized ? normalized : fallback
  }

  const getPriorityVariant = (
    priority: string
  ): 'destructive' | 'warning' | 'muted' => {
    switch (priority.toUpperCase()) {
      case 'CRITICAL':
      case 'HIGH':
        return 'destructive'
      case 'MEDIUM':
        return 'warning'
      default:
        return 'muted'
    }
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ID</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Responsible Party</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Due Date</TableHead>
            <TableHead>Dependencies</TableHead>
            <TableHead>Sources</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {items.map((a, index) => {
            const responsibleParty = getValue(
              a.responsibleParty,
              'UNASSIGNED'
            )

            const priority = getValue(a.priority)

            const dueDate = getValue(a.dueDate)

            const dependencies = (a.dependencies ?? [])
              .filter((item) => typeof item === 'string' && item.trim())
              .map((item) => item.trim())

            const sourceIds = (a.sourceIds ?? [])
              .filter((item) => typeof item === 'string' && item.trim())
              .map((item) => item.trim())

            return (
              <TableRow key={a.actionId || `action-${index}`}>
                <TableCell className="font-medium">
                  {getValue(a.actionId, `AI-${String(index + 1).padStart(3, '0')}`)}
                </TableCell>

                <TableCell className="min-w-[240px] whitespace-normal">
                  {getValue(a.description, 'Description not provided')}
                </TableCell>

                <TableCell>
                  <Badge variant="outline">
                    {responsibleParty}
                  </Badge>
                </TableCell>

                <TableCell>
                  <Badge variant={getPriorityVariant(priority)}>
                    {priority}
                  </Badge>
                </TableCell>

                <TableCell>{dueDate}</TableCell>

                <TableCell className="text-muted-foreground">
                  {dependencies.length
                    ? dependencies.join(', ')
                    : '—'}
                </TableCell>

                <TableCell className="text-muted-foreground">
                  {sourceIds.length
                    ? sourceIds.join(', ')
                    : '—'}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

function ProjectReportView({ data }: { data: ProjectReportOutput }) {
  if (!data) return null
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-semibold">{data.title}</h3>
        <Badge variant="outline">{data.overallStatus}</Badge>
        <Badge variant="secondary">Period: {data.reportingPeriod}</Badge>
      </div>
      <p className="text-sm leading-7 text-muted-foreground whitespace-pre-wrap">{data.executiveSummary}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <ListBlock title="Accomplishments" items={data.accomplishments} />
        <ListBlock title="Upcoming milestones" items={data.upcomingMilestones} />
        <ListBlock title="Risks" items={data.risks} />
        <ListBlock title="Issues" items={data.issues} />
        <ListBlock title="Decisions" items={data.decisions} />
        <ListBlock title="Open questions" items={data.openQuestions} />
      </div>
      <div>
        <h4 className="text-sm font-semibold mb-2">Action items</h4>
        <ActionItemsView data={{ actionItems: data.actionItems || [] }} />
      </div>
      <p className="text-xs text-muted-foreground">Sources: {data.sourceIds?.join(', ') || '—'}</p>
    </div>
  )
}
