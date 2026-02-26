'use client'

import React, { useState, useCallback, useEffect, useRef } from 'react'
import { callAIAgent, uploadFiles } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Checkbox } from '@/components/ui/checkbox'
import {
  FiHome, FiPlusCircle, FiCheckSquare, FiBarChart2, FiBell,
  FiFileText, FiClock, FiCheckCircle, FiXCircle, FiUpload,
  FiAlertTriangle, FiDollarSign, FiLoader, FiChevronDown,
  FiChevronUp, FiDownload, FiUser, FiShield, FiActivity,
  FiTrendingUp, FiTrendingDown, FiFilter, FiX,
  FiInfo, FiArrowRight, FiMenu
} from 'react-icons/fi'

// ========== AGENT IDS ==========
const EXPENSE_PROCESSING_AGENT = '69a06135c0991565d3320a90'
const APPROVAL_WORKFLOW_AGENT = '69a06135411026812e0bb467'
const SPENDING_SUMMARY_AGENT = '69a061366beee35ed2d09594'

// ========== TYPES ==========
interface ExpenseFlag {
  type: string
  severity: string
  explanation: string
}

interface Expense {
  id: string
  employeeName: string
  date: string
  category: string
  amount: number
  description: string
  status: string
  hasReceipt: boolean
  flags: ExpenseFlag[]
  submittedDate: string
}

interface ProcessingResult {
  expense_id?: string
  original_category?: string
  suggested_category?: string
  amount?: number
  status?: string
  flags?: ExpenseFlag[]
  policy_compliance?: { is_compliant?: boolean; violations_count?: number }
  summary?: string
  processed_date?: string
  approval_ready?: boolean
}

interface ApprovalResult {
  expense_id?: string
  recommendation?: string
  confidence?: number
  reasoning?: string
  policy_analysis?: {
    budget_check?: string
    receipt_check?: string
    category_check?: string
    description_check?: string
  }
  risk_level?: string
  risk_factors?: string[]
  suggested_action?: string
  reminder_flag?: boolean
  reminder_message?: string
  processed_decision?: string
  decision_notes?: string
}

interface CategoryBreakdown {
  category: string
  amount: number
  count: number
  percentage: number
}

interface DepartmentBreakdown {
  department: string
  amount: number
  count: number
}

interface TopSpender {
  employee: string
  amount: number
  count: number
}

interface ReportResult {
  report_id?: string
  report_title?: string
  date_range?: { start?: string; end?: string }
  total_expenses?: number
  total_approved?: number
  total_pending?: number
  total_rejected?: number
  category_breakdown?: CategoryBreakdown[]
  department_breakdown?: DepartmentBreakdown[]
  top_spenders?: TopSpender[]
  trend_analysis?: {
    vs_previous_period?: string
    trend_direction?: string
    key_insight?: string
  }
  payroll_summary?: {
    total_reimbursement?: number
    employee_count?: number
    average_per_employee?: number
  }
  recommendations?: string[]
  generated_at?: string
}

// ========== HELPERS ==========
const parseAgentResult = (result: any): any => {
  if (!result?.response?.result) return null
  const raw = result.response.result
  if (typeof raw === 'string') {
    try { return JSON.parse(raw) } catch { return null }
  }
  return raw
}

const formatCurrency = (val: number | undefined | null): string => {
  if (val == null || isNaN(val)) return '$0.00'
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val)
}

const getStatusColor = (status: string): string => {
  switch (status?.toLowerCase()) {
    case 'approved': return 'bg-emerald-100 text-emerald-800 border-emerald-200'
    case 'pending': return 'bg-amber-100 text-amber-800 border-amber-200'
    case 'rejected': return 'bg-red-100 text-red-800 border-red-200'
    case 'flagged': return 'bg-orange-100 text-orange-800 border-orange-200'
    case 'clean': return 'bg-emerald-100 text-emerald-800 border-emerald-200'
    default: return 'bg-muted text-muted-foreground'
  }
}

const getSeverityColor = (severity: string): string => {
  switch (severity?.toLowerCase()) {
    case 'high': return 'bg-red-100 text-red-800 border-red-200'
    case 'medium': return 'bg-amber-100 text-amber-800 border-amber-200'
    case 'low': return 'bg-blue-100 text-blue-800 border-blue-200'
    default: return 'bg-muted text-muted-foreground'
  }
}

const getRecommendationColor = (rec: string): string => {
  switch (rec?.toLowerCase()) {
    case 'approve': return 'bg-emerald-100 text-emerald-800 border-emerald-200'
    case 'review': return 'bg-amber-100 text-amber-800 border-amber-200'
    case 'reject': return 'bg-red-100 text-red-800 border-red-200'
    default: return 'bg-muted text-muted-foreground'
  }
}

const getRiskColor = (risk: string): string => {
  switch (risk?.toLowerCase()) {
    case 'low': return 'text-emerald-700'
    case 'medium': return 'text-amber-700'
    case 'high': return 'text-red-700'
    default: return 'text-muted-foreground'
  }
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// ========== INITIAL DATA ==========
const initialExpenses: Expense[] = [
  { id: 'EXP-001', employeeName: 'Sarah Chen', date: '2026-02-20', category: 'Travel', amount: 450.00, description: 'Client meeting flight to Chicago', status: 'pending', hasReceipt: true, flags: [], submittedDate: '2026-02-20' },
  { id: 'EXP-002', employeeName: 'James Wilson', date: '2026-02-18', category: 'Meals', amount: 89.50, description: 'Team dinner with visiting stakeholders', status: 'flagged', hasReceipt: true, flags: [{ type: 'over_budget', severity: 'medium', explanation: 'Exceeds $75 meal limit' }], submittedDate: '2026-02-18' },
  { id: 'EXP-003', employeeName: 'Maria Rodriguez', date: '2026-02-15', category: 'Software', amount: 199.99, description: 'Annual Figma Pro license renewal', status: 'approved', hasReceipt: true, flags: [], submittedDate: '2026-02-15' },
  { id: 'EXP-004', employeeName: 'David Park', date: '2026-02-22', category: 'Office', amount: 34.00, description: 'Printer paper and ink cartridges', status: 'approved', hasReceipt: false, flags: [], submittedDate: '2026-02-22' },
  { id: 'EXP-005', employeeName: 'Emily Johnson', date: '2026-02-24', category: 'Travel', amount: 620.00, description: 'Hotel', status: 'rejected', hasReceipt: true, flags: [{ type: 'over_budget', severity: 'high', explanation: 'Exceeds $500 travel limit' }, { type: 'vague_description', severity: 'low', explanation: 'Description is too brief' }], submittedDate: '2026-02-24' },
]

// ========== ERROR BOUNDARY ==========
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button onClick={() => this.setState({ hasError: false, error: '' })} className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm">Try again</button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ========== STAT CARD ==========
function StatCard({ icon, title, count, amount, color }: { icon: React.ReactNode; title: string; count: number; amount: number; color: string }) {
  return (
    <Card className="shadow-sm">
      <CardContent className="p-5">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">{title}</p>
            <p className="text-2xl font-serif font-bold tracking-wide">{count}</p>
            <p className="text-sm font-sans text-muted-foreground">{formatCurrency(amount)}</p>
          </div>
          <div className={`p-2.5 rounded-lg ${color}`}>
            {icon}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

// ========== INLINE NOTIFICATION ==========
function InlineNotification({ type, message, onDismiss }: { type: 'success' | 'error' | 'info'; message: string; onDismiss?: () => void }) {
  const colors: Record<string, string> = {
    success: 'bg-emerald-50 border-emerald-200 text-emerald-800',
    error: 'bg-red-50 border-red-200 text-red-800',
    info: 'bg-blue-50 border-blue-200 text-blue-800',
  }
  const icons: Record<string, React.ReactNode> = {
    success: <FiCheckCircle className="w-4 h-4 flex-shrink-0" />,
    error: <FiAlertTriangle className="w-4 h-4 flex-shrink-0" />,
    info: <FiInfo className="w-4 h-4 flex-shrink-0" />,
  }
  return (
    <div className={`flex items-center gap-2 p-3 rounded-lg border text-sm font-sans ${colors[type] ?? ''}`}>
      {icons[type]}
      <span className="flex-1">{message}</span>
      {onDismiss && (
        <button onClick={onDismiss} className="hover:opacity-70"><FiX className="w-4 h-4" /></button>
      )}
    </div>
  )
}

// ========== SIDEBAR NAV ITEM ==========
function NavItem({ icon, label, active, onClick, badge }: { icon: React.ReactNode; label: string; active: boolean; onClick: () => void; badge?: number }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-sans transition-all duration-200 ${active ? 'bg-primary text-primary-foreground shadow-sm' : 'text-foreground hover:bg-secondary'}`}
    >
      {icon}
      {label && <span className="flex-1 text-left">{label}</span>}
      {badge != null && badge > 0 && (
        <span className="min-w-[20px] h-5 flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-xs font-semibold">{badge}</span>
      )}
    </button>
  )
}

// ========== PROCESSING RESULT PANEL ==========
function ProcessingResultPanel({ data }: { data: ProcessingResult }) {
  const flags = Array.isArray(data?.flags) ? data.flags : []
  return (
    <Card className="shadow-sm border-l-4 border-l-primary mt-4">
      <CardHeader className="pb-3">
        <CardTitle className="text-base font-serif tracking-wide flex items-center gap-2">
          <FiShield className="w-4 h-4" /> Processing Result
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Expense ID</p>
            <p className="text-sm font-sans font-medium">{data?.expense_id ?? 'N/A'}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Status</p>
            <Badge variant="outline" className={`text-xs ${getStatusColor(data?.status ?? '')}`}>{data?.status ?? 'N/A'}</Badge>
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Original Category</p>
            <p className="text-sm font-sans">{data?.original_category ?? 'N/A'}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Suggested Category</p>
            <p className="text-sm font-sans font-medium">{data?.suggested_category ?? 'N/A'}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Amount</p>
            <p className="text-sm font-sans font-semibold">{formatCurrency(data?.amount)}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Processed Date</p>
            <p className="text-sm font-sans">{data?.processed_date ?? 'N/A'}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Compliance</p>
            <Badge variant="outline" className={`text-xs ${data?.policy_compliance?.is_compliant ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
              {data?.policy_compliance?.is_compliant ? 'Compliant' : `${data?.policy_compliance?.violations_count ?? 0} Violation(s)`}
            </Badge>
          </div>
          <div>
            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Approval Ready</p>
            <Badge variant="outline" className={`text-xs ${data?.approval_ready ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
              {data?.approval_ready ? 'Yes' : 'No'}
            </Badge>
          </div>
        </div>

        {flags.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider mb-2">Flags</p>
            <div className="space-y-2">
              {flags.map((flag, i) => (
                <div key={i} className="flex items-start gap-2 p-2 rounded-lg bg-muted/50">
                  <FiAlertTriangle className={`w-4 h-4 mt-0.5 flex-shrink-0 ${flag?.severity === 'high' ? 'text-red-600' : flag?.severity === 'medium' ? 'text-amber-600' : 'text-blue-600'}`} />
                  <div>
                    <Badge variant="outline" className={`text-xs mb-1 ${getSeverityColor(flag?.severity ?? '')}`}>{flag?.severity ?? 'unknown'}</Badge>
                    <p className="text-sm font-sans">{flag?.explanation ?? flag?.type ?? ''}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {data?.summary && (
          <div>
            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider mb-1">Summary</p>
            <div className="text-sm font-sans text-foreground/90">{renderMarkdown(data.summary)}</div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

// ========== APPROVAL RESULT PANEL ==========
function ApprovalResultPanel({ data }: { data: ApprovalResult }) {
  const riskFactors = Array.isArray(data?.risk_factors) ? data.risk_factors : []
  const confidence = typeof data?.confidence === 'number' ? data.confidence : 0
  const confidencePercent = confidence > 1 ? confidence : confidence * 100

  return (
    <div className="space-y-4 mt-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
          <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Recommendation</p>
          <Badge variant="outline" className={`text-xs mt-1 ${getRecommendationColor(data?.recommendation ?? '')}`}>
            {data?.recommendation ?? 'N/A'}
          </Badge>
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Confidence</p>
          <div className="flex items-center gap-2 mt-1">
            <Progress value={confidencePercent} className="h-2 flex-1" />
            <span className="text-sm font-sans font-medium">{Math.round(confidencePercent)}%</span>
          </div>
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Risk Level</p>
          <p className={`text-sm font-sans font-semibold mt-1 ${getRiskColor(data?.risk_level ?? '')}`}>
            {(data?.risk_level ?? 'N/A').toUpperCase()}
          </p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Suggested Action</p>
          <p className="text-sm font-sans mt-1">{data?.suggested_action ?? 'N/A'}</p>
        </div>
      </div>

      {data?.reasoning && (
        <div>
          <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider mb-1">Reasoning</p>
          <div className="p-3 rounded-lg bg-muted/50 text-sm font-sans">{renderMarkdown(data.reasoning)}</div>
        </div>
      )}

      {data?.policy_analysis && (
        <div>
          <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider mb-2">Policy Analysis</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {Object.entries(data.policy_analysis).map(([key, val]) => (
              <div key={key} className="flex items-start gap-2 p-2 rounded-lg bg-muted/30">
                <FiCheckSquare className="w-4 h-4 mt-0.5 text-primary flex-shrink-0" />
                <div>
                  <p className="text-xs font-sans font-medium capitalize">{key.replace(/_/g, ' ')}</p>
                  <p className="text-xs font-sans text-muted-foreground">{String(val ?? 'N/A')}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {riskFactors.length > 0 && (
        <div>
          <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider mb-2">Risk Factors</p>
          <div className="space-y-1">
            {riskFactors.map((rf, i) => (
              <div key={i} className="flex items-center gap-2 text-sm font-sans">
                <FiAlertTriangle className="w-3 h-3 text-amber-600 flex-shrink-0" />
                <span>{rf}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {data?.processed_decision && (
        <div>
          <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider mb-1">Processed Decision</p>
          <p className="text-sm font-sans">{data.processed_decision}</p>
        </div>
      )}

      {data?.decision_notes && (
        <div>
          <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider mb-1">Decision Notes</p>
          <p className="text-sm font-sans">{data.decision_notes}</p>
        </div>
      )}

      {data?.reminder_flag && data?.reminder_message && (
        <InlineNotification type="info" message={data.reminder_message} />
      )}
    </div>
  )
}

// ========== MAIN PAGE ==========
export default function Page() {
  // Navigation state
  const [activeScreen, setActiveScreen] = useState<'dashboard' | 'submit' | 'approval' | 'reports'>('dashboard')
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Global expense state
  const [expenses, setExpenses] = useState<Expense[]>(initialExpenses)

  // Active agent tracking
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  // Sample data toggle
  const [sampleDataOn, setSampleDataOn] = useState(false)

  // ---- Dashboard State ----
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  // ---- Submit Expense State ----
  const [submitForm, setSubmitForm] = useState({ amount: '', date: '', category: '', description: '' })
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [submitLoading, setSubmitLoading] = useState(false)
  const [submitResult, setSubmitResult] = useState<ProcessingResult | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ---- Approval State ----
  const [expandedExpense, setExpandedExpense] = useState<string | null>(null)
  const [approvalLoading, setApprovalLoading] = useState<string | null>(null)
  const [approvalResults, setApprovalResults] = useState<Record<string, ApprovalResult>>({})
  const [approvalNotes, setApprovalNotes] = useState<Record<string, string>>({})
  const [approvalError, setApprovalError] = useState<string | null>(null)
  const [approvalSuccess, setApprovalSuccess] = useState<string | null>(null)

  // ---- Reports State ----
  const [reportDateStart, setReportDateStart] = useState('2026-02-01')
  const [reportDateEnd, setReportDateEnd] = useState('2026-02-28')
  const [reportDepartment, setReportDepartment] = useState('all')
  const [reportCategories, setReportCategories] = useState<string[]>(['Travel', 'Meals', 'Software', 'Office', 'Other'])
  const [reportLoading, setReportLoading] = useState(false)
  const [reportResult, setReportResult] = useState<ReportResult | null>(null)
  const [reportFileUrl, setReportFileUrl] = useState<string | null>(null)
  const [reportError, setReportError] = useState<string | null>(null)

  // Auto-dismiss success messages
  useEffect(() => {
    if (submitSuccess) {
      const timer = setTimeout(() => setSubmitSuccess(null), 3000)
      return () => clearTimeout(timer)
    }
  }, [submitSuccess])

  useEffect(() => {
    if (approvalSuccess) {
      const timer = setTimeout(() => setApprovalSuccess(null), 3000)
      return () => clearTimeout(timer)
    }
  }, [approvalSuccess])

  // Sample data population
  useEffect(() => {
    if (sampleDataOn) {
      setSubmitForm({ amount: '275.00', date: '2026-02-25', category: 'Travel', description: 'Round-trip taxi to airport for client meeting in Denver' })
    } else {
      setSubmitForm({ amount: '', date: '', category: '', description: '' })
      setSubmitResult(null)
    }
  }, [sampleDataOn])

  // Computed stats
  const pendingExpenses = expenses.filter(e => e.status === 'pending' || e.status === 'flagged')
  const approvedExpenses = expenses.filter(e => e.status === 'approved')
  const rejectedExpenses = expenses.filter(e => e.status === 'rejected')

  const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0)
  const pendingAmount = pendingExpenses.reduce((sum, e) => sum + e.amount, 0)
  const approvedAmount = approvedExpenses.reduce((sum, e) => sum + e.amount, 0)
  const rejectedAmount = rejectedExpenses.reduce((sum, e) => sum + e.amount, 0)

  // Filtered expenses for dashboard
  const filteredExpenses = expenses.filter(e => {
    if (statusFilter !== 'all' && e.status !== statusFilter) return false
    if (categoryFilter !== 'all' && e.category !== categoryFilter) return false
    if (dateFrom && e.date < dateFrom) return false
    if (dateTo && e.date > dateTo) return false
    return true
  })

  // ---- SUBMIT EXPENSE ----
  const handleSubmitExpense = useCallback(async () => {
    if (!submitForm.amount || !submitForm.date || !submitForm.category || !submitForm.description) {
      setSubmitError('Please fill in all required fields.')
      return
    }
    setSubmitLoading(true)
    setSubmitError(null)
    setSubmitSuccess(null)
    setSubmitResult(null)
    setActiveAgentId(EXPENSE_PROCESSING_AGENT)

    try {
      let assetIds: string[] = []
      if (receiptFile) {
        const uploadResult = await uploadFiles(receiptFile)
        if (uploadResult?.success && Array.isArray(uploadResult?.asset_ids)) {
          assetIds = uploadResult.asset_ids
        }
      }

      const payload = {
        amount: parseFloat(submitForm.amount),
        date: submitForm.date,
        category: submitForm.category,
        description: submitForm.description,
        has_receipt: !!receiptFile,
      }

      const result = await callAIAgent(
        JSON.stringify(payload),
        EXPENSE_PROCESSING_AGENT,
        assetIds.length > 0 ? { assets: assetIds } : undefined
      )

      if (result?.success) {
        const parsed = parseAgentResult(result) as ProcessingResult | null
        if (parsed) {
          setSubmitResult(parsed)
          const newExpense: Expense = {
            id: parsed.expense_id ?? `EXP-${String(expenses.length + 1).padStart(3, '0')}`,
            employeeName: 'You',
            date: submitForm.date,
            category: parsed.suggested_category ?? submitForm.category,
            amount: parseFloat(submitForm.amount),
            description: submitForm.description,
            status: parsed.status ?? 'pending',
            hasReceipt: !!receiptFile,
            flags: Array.isArray(parsed.flags) ? parsed.flags : [],
            submittedDate: submitForm.date,
          }
          setExpenses(prev => [newExpense, ...prev])
          setSubmitSuccess('Expense submitted and processed successfully.')
        } else {
          setSubmitError('Could not parse agent response. Please try again.')
        }
      } else {
        setSubmitError(result?.error ?? 'Failed to process expense. Please try again.')
      }
    } catch {
      setSubmitError('An unexpected error occurred. Please try again.')
    } finally {
      setSubmitLoading(false)
      setActiveAgentId(null)
    }
  }, [submitForm, receiptFile, expenses.length])

  // ---- REVIEW EXPENSE ----
  const handleReviewExpense = useCallback(async (expense: Expense) => {
    setApprovalLoading(expense.id)
    setApprovalError(null)
    setActiveAgentId(APPROVAL_WORKFLOW_AGENT)

    try {
      const payload = {
        expense_id: expense.id,
        amount: expense.amount,
        category: expense.category,
        description: expense.description,
        has_receipt: expense.hasReceipt,
        employee_name: expense.employeeName,
        submitted_date: expense.submittedDate,
        flags: expense.flags,
      }

      const result = await callAIAgent(
        JSON.stringify(payload),
        APPROVAL_WORKFLOW_AGENT
      )

      if (result?.success) {
        const parsed = parseAgentResult(result) as ApprovalResult | null
        if (parsed) {
          setApprovalResults(prev => ({ ...prev, [expense.id]: parsed }))
        } else {
          setApprovalError('Could not parse approval response.')
        }
      } else {
        setApprovalError(result?.error ?? 'Failed to review expense.')
      }
    } catch {
      setApprovalError('An unexpected error occurred during review.')
    } finally {
      setApprovalLoading(null)
      setActiveAgentId(null)
    }
  }, [])

  // ---- APPROVE / REJECT ----
  const handleDecision = useCallback((expenseId: string, decision: 'approved' | 'rejected') => {
    setExpenses(prev => prev.map(e => e.id === expenseId ? { ...e, status: decision } : e))
    setExpandedExpense(null)
    setApprovalResults(prev => {
      const next = { ...prev }
      delete next[expenseId]
      return next
    })
    setApprovalSuccess(`Expense ${expenseId} has been ${decision}.`)
  }, [])

  // ---- GENERATE REPORT ----
  const handleGenerateReport = useCallback(async () => {
    setReportLoading(true)
    setReportError(null)
    setReportResult(null)
    setReportFileUrl(null)
    setActiveAgentId(SPENDING_SUMMARY_AGENT)

    try {
      const payload = {
        date_range: { start: reportDateStart, end: reportDateEnd },
        department: reportDepartment === 'all' ? undefined : reportDepartment,
        categories: reportCategories,
        expenses: approvedExpenses.map(e => ({
          id: e.id,
          amount: e.amount,
          category: e.category,
          employee: e.employeeName,
          date: e.date,
          description: e.description,
        })),
      }

      const result = await callAIAgent(
        JSON.stringify(payload),
        SPENDING_SUMMARY_AGENT
      )

      if (result?.success) {
        const parsed = parseAgentResult(result) as ReportResult | null
        if (parsed) {
          setReportResult(parsed)
        } else {
          setReportError('Could not parse report response.')
        }

        // Check module_outputs for PDF file
        const artifactFiles = Array.isArray(result?.module_outputs?.artifact_files)
          ? result.module_outputs.artifact_files
          : []
        if (artifactFiles.length > 0 && artifactFiles[0]?.file_url) {
          setReportFileUrl(artifactFiles[0].file_url)
        }
      } else {
        setReportError(result?.error ?? 'Failed to generate report.')
      }
    } catch {
      setReportError('An unexpected error occurred during report generation.')
    } finally {
      setReportLoading(false)
      setActiveAgentId(null)
    }
  }, [reportDateStart, reportDateEnd, reportDepartment, reportCategories, approvedExpenses])

  // Toggle report category
  const toggleReportCategory = (cat: string) => {
    setReportCategories(prev =>
      prev.includes(cat) ? prev.filter(c => c !== cat) : [...prev, cat]
    )
  }

  // ========== RENDER SCREENS ==========

  // SCREEN: My Expenses Dashboard
  function renderDashboard() {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-2xl font-serif font-bold tracking-wide">My Expenses</h2>
            <p className="text-sm font-sans text-muted-foreground mt-1">Track and manage your expense submissions</p>
          </div>
          <Button onClick={() => setActiveScreen('submit')} className="gap-2 self-start">
            <FiPlusCircle className="w-4 h-4" /> New Expense
          </Button>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard icon={<FiFileText className="w-5 h-5 text-primary" />} title="Total Submitted" count={expenses.length} amount={totalAmount} color="bg-primary/10" />
          <StatCard icon={<FiClock className="w-5 h-5 text-amber-700" />} title="Pending" count={pendingExpenses.length} amount={pendingAmount} color="bg-amber-100" />
          <StatCard icon={<FiCheckCircle className="w-5 h-5 text-emerald-700" />} title="Approved" count={approvedExpenses.length} amount={approvedAmount} color="bg-emerald-100" />
          <StatCard icon={<FiXCircle className="w-5 h-5 text-red-700" />} title="Rejected" count={rejectedExpenses.length} amount={rejectedAmount} color="bg-red-100" />
        </div>

        {/* Filter Bar */}
        <Card className="shadow-sm">
          <CardContent className="p-4">
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex items-center gap-2">
                <FiFilter className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm font-sans font-medium">Filters</span>
              </div>
              <div className="flex-1 min-w-[120px] max-w-[180px]">
                <Label className="text-xs font-sans text-muted-foreground">Status</Label>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Status</SelectItem>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                    <SelectItem value="flagged">Flagged</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex-1 min-w-[120px] max-w-[180px]">
                <Label className="text-xs font-sans text-muted-foreground">Category</Label>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    <SelectItem value="Travel">Travel</SelectItem>
                    <SelectItem value="Meals">Meals</SelectItem>
                    <SelectItem value="Software">Software</SelectItem>
                    <SelectItem value="Office">Office</SelectItem>
                    <SelectItem value="Other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-[130px]">
                <Label className="text-xs font-sans text-muted-foreground">From</Label>
                <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 text-sm" />
              </div>
              <div className="min-w-[130px]">
                <Label className="text-xs font-sans text-muted-foreground">To</Label>
                <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 text-sm" />
              </div>
              {(statusFilter !== 'all' || categoryFilter !== 'all' || dateFrom || dateTo) && (
                <Button variant="ghost" size="sm" onClick={() => { setStatusFilter('all'); setCategoryFilter('all'); setDateFrom(''); setDateTo('') }} className="gap-1 text-xs">
                  <FiX className="w-3 h-3" /> Clear
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Expense Table */}
        <Card className="shadow-sm">
          <CardContent className="p-0">
            {filteredExpenses.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <FiFileText className="w-10 h-10 text-muted-foreground/50 mb-3" />
                <p className="text-sm font-sans text-muted-foreground">No expenses match your filters</p>
                <p className="text-xs font-sans text-muted-foreground mt-1">Try adjusting your filter criteria or submit a new expense</p>
              </div>
            ) : (
              <ScrollArea className="w-full">
                <div className="min-w-[700px]">
                  <div className="grid grid-cols-[100px_1fr_100px_100px_120px_80px] gap-4 px-5 py-3 border-b bg-muted/30 text-xs font-sans uppercase tracking-wider text-muted-foreground">
                    <span>Date</span>
                    <span>Description</span>
                    <span>Category</span>
                    <span className="text-right">Amount</span>
                    <span>Status</span>
                    <span>Flags</span>
                  </div>
                  {filteredExpenses.map(exp => (
                    <div key={exp.id} className="grid grid-cols-[100px_1fr_100px_100px_120px_80px] gap-4 px-5 py-3 border-b last:border-b-0 items-center hover:bg-muted/20 transition-colors">
                      <span className="text-sm font-sans">{exp.date}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-sans font-medium truncate">{exp.description}</p>
                        <p className="text-xs font-sans text-muted-foreground">{exp.id} &middot; {exp.employeeName}</p>
                      </div>
                      <Badge variant="outline" className="text-xs justify-center">{exp.category}</Badge>
                      <span className="text-sm font-sans font-semibold text-right">{formatCurrency(exp.amount)}</span>
                      <Badge variant="outline" className={`text-xs justify-center ${getStatusColor(exp.status)}`}>{exp.status}</Badge>
                      <div className="flex items-center gap-1">
                        {Array.isArray(exp.flags) && exp.flags.length > 0 ? (
                          exp.flags.map((f, i) => (
                            <span key={i} title={f?.explanation ?? ''}>
                              <FiAlertTriangle className={`w-4 h-4 ${f?.severity === 'high' ? 'text-red-500' : f?.severity === 'medium' ? 'text-amber-500' : 'text-blue-500'}`} />
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-muted-foreground">--</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    )
  }

  // SCREEN: Submit Expense
  function renderSubmitExpense() {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div>
          <h2 className="text-2xl font-serif font-bold tracking-wide">Submit Expense</h2>
          <p className="text-sm font-sans text-muted-foreground mt-1">Fill in the details below and our AI will automatically categorize and validate your expense</p>
        </div>

        {submitSuccess && <InlineNotification type="success" message={submitSuccess} onDismiss={() => setSubmitSuccess(null)} />}
        {submitError && <InlineNotification type="error" message={submitError} onDismiss={() => setSubmitError(null)} />}

        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg font-serif tracking-wide">Expense Details</CardTitle>
            <CardDescription className="font-sans">All fields are required unless noted otherwise</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="exp-amount" className="text-sm font-sans">Amount *</Label>
                <div className="relative mt-1">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">$</span>
                  <Input
                    id="exp-amount"
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    className="pl-7"
                    value={submitForm.amount}
                    onChange={e => setSubmitForm(prev => ({ ...prev, amount: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="exp-date" className="text-sm font-sans">Date *</Label>
                <Input
                  id="exp-date"
                  type="date"
                  className="mt-1"
                  value={submitForm.date}
                  onChange={e => setSubmitForm(prev => ({ ...prev, date: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="exp-category" className="text-sm font-sans">Category *</Label>
              <Select value={submitForm.category} onValueChange={val => setSubmitForm(prev => ({ ...prev, category: val }))}>
                <SelectTrigger className="mt-1"><SelectValue placeholder="Select a category" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Travel">Travel</SelectItem>
                  <SelectItem value="Meals">Meals</SelectItem>
                  <SelectItem value="Software">Software</SelectItem>
                  <SelectItem value="Office">Office</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="exp-description" className="text-sm font-sans">Description *</Label>
              <Textarea
                id="exp-description"
                placeholder="Provide a detailed description of the expense..."
                rows={3}
                className="mt-1"
                value={submitForm.description}
                onChange={e => setSubmitForm(prev => ({ ...prev, description: e.target.value }))}
              />
            </div>

            <div>
              <Label className="text-sm font-sans">Receipt (optional)</Label>
              <div
                className="mt-1 border-2 border-dashed border-border rounded-lg p-6 flex flex-col items-center justify-center cursor-pointer hover:border-primary/50 hover:bg-muted/30 transition-all"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={e => { e.preventDefault(); e.stopPropagation() }}
                onDrop={e => {
                  e.preventDefault()
                  e.stopPropagation()
                  const file = e.dataTransfer?.files?.[0]
                  if (file) setReceiptFile(file)
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={e => {
                    const file = e.target?.files?.[0]
                    if (file) setReceiptFile(file)
                  }}
                />
                {receiptFile ? (
                  <div className="flex items-center gap-2">
                    <FiFileText className="w-5 h-5 text-primary" />
                    <span className="text-sm font-sans font-medium">{receiptFile.name}</span>
                    <button onClick={e => { e.stopPropagation(); setReceiptFile(null) }} className="text-muted-foreground hover:text-destructive">
                      <FiX className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <FiUpload className="w-8 h-8 text-muted-foreground/50 mb-2" />
                    <p className="text-sm font-sans text-muted-foreground">Drag and drop your receipt, or click to browse</p>
                    <p className="text-xs font-sans text-muted-foreground mt-1">Supports images and PDF files</p>
                  </>
                )}
              </div>
            </div>

            <Separator />

            <Button
              onClick={handleSubmitExpense}
              disabled={submitLoading || !submitForm.amount || !submitForm.date || !submitForm.category || !submitForm.description}
              className="w-full gap-2"
            >
              {submitLoading ? (
                <><FiLoader className="w-4 h-4 animate-spin" /> Analyzing expense...</>
              ) : (
                <><FiArrowRight className="w-4 h-4" /> Submit Expense</>
              )}
            </Button>
          </CardContent>
        </Card>

        {submitLoading && !submitResult && (
          <Card className="shadow-sm">
            <CardContent className="p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-sans text-muted-foreground">
                <FiLoader className="w-4 h-4 animate-spin" /> Processing your expense...
              </div>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-5/6" />
            </CardContent>
          </Card>
        )}

        {submitResult && <ProcessingResultPanel data={submitResult} />}
      </div>
    )
  }

  // SCREEN: Approval Queue
  function renderApprovalQueue() {
    const pendingItems = expenses.filter(e => e.status === 'pending' || e.status === 'flagged')

    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-serif font-bold tracking-wide">Approval Queue</h2>
          <p className="text-sm font-sans text-muted-foreground mt-1">Review and approve pending expense submissions</p>
        </div>

        {approvalSuccess && <InlineNotification type="success" message={approvalSuccess} onDismiss={() => setApprovalSuccess(null)} />}
        {approvalError && <InlineNotification type="error" message={approvalError} onDismiss={() => setApprovalError(null)} />}

        {pendingItems.length === 0 ? (
          <Card className="shadow-sm">
            <CardContent className="py-16 flex flex-col items-center text-center">
              <FiCheckSquare className="w-10 h-10 text-muted-foreground/50 mb-3" />
              <p className="text-sm font-sans text-muted-foreground">No pending approvals</p>
              <p className="text-xs font-sans text-muted-foreground mt-1">All expenses have been reviewed. Check back later for new submissions.</p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {/* Column Headers */}
            <div className="hidden md:grid grid-cols-[1fr_90px_90px_90px_60px_32px] gap-4 px-5 py-2 text-xs font-sans uppercase tracking-wider text-muted-foreground">
              <span>Employee / Description</span>
              <span>Date</span>
              <span>Category</span>
              <span className="text-right">Amount</span>
              <span className="text-center">Flags</span>
              <span></span>
            </div>

            {pendingItems.map(exp => {
              const isExpanded = expandedExpense === exp.id
              const isReviewing = approvalLoading === exp.id
              const reviewResult = approvalResults[exp.id]
              const daysSinceSubmission = Math.floor((new Date('2026-02-26').getTime() - new Date(exp.submittedDate).getTime()) / (1000 * 60 * 60 * 24))
              const isStale = daysSinceSubmission > 2

              return (
                <Card key={exp.id} className={`shadow-sm transition-all ${isExpanded ? 'ring-1 ring-primary/30' : ''}`}>
                  <CardContent className="p-0">
                    {/* Row */}
                    <button
                      className="w-full grid grid-cols-1 md:grid-cols-[1fr_90px_90px_90px_60px_32px] gap-2 md:gap-4 px-5 py-4 items-center text-left hover:bg-muted/20 transition-colors"
                      onClick={() => setExpandedExpense(isExpanded ? null : exp.id)}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-sans font-medium">{exp.employeeName}</p>
                          {isStale && (
                            <span title="Pending for over 48 hours" className="inline-flex items-center gap-1 text-xs text-amber-600">
                              <FiAlertTriangle className="w-3 h-3" /> Stale
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-sans text-muted-foreground truncate max-w-xs">{exp.description}</p>
                      </div>
                      <span className="text-sm font-sans">{exp.date}</span>
                      <Badge variant="outline" className="text-xs justify-center w-fit md:w-auto">{exp.category}</Badge>
                      <span className="text-sm font-sans font-semibold md:text-right">{formatCurrency(exp.amount)}</span>
                      <div className="flex items-center gap-1 md:justify-center">
                        {Array.isArray(exp.flags) && exp.flags.length > 0 ? (
                          exp.flags.map((f, i) => (
                            <FiAlertTriangle key={i} className={`w-4 h-4 ${f?.severity === 'high' ? 'text-red-500' : f?.severity === 'medium' ? 'text-amber-500' : 'text-blue-500'}`} title={f?.explanation ?? ''} />
                          ))
                        ) : (
                          <FiCheckCircle className="w-4 h-4 text-emerald-500" />
                        )}
                      </div>
                      <div className="hidden md:flex items-center justify-center">
                        {isExpanded ? <FiChevronUp className="w-4 h-4 text-muted-foreground" /> : <FiChevronDown className="w-4 h-4 text-muted-foreground" />}
                      </div>
                    </button>

                    {/* Expanded Detail */}
                    {isExpanded && (
                      <div className="px-5 pb-5 border-t space-y-4">
                        <div className="pt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
                          <div>
                            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Expense ID</p>
                            <p className="text-sm font-sans font-medium">{exp.id}</p>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Receipt</p>
                            <Badge variant="outline" className={`text-xs ${exp.hasReceipt ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                              {exp.hasReceipt ? 'Attached' : 'Missing'}
                            </Badge>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Status</p>
                            <Badge variant="outline" className={`text-xs ${getStatusColor(exp.status)}`}>{exp.status}</Badge>
                          </div>
                          <div>
                            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Submitted</p>
                            <p className="text-sm font-sans">{exp.submittedDate}</p>
                          </div>
                        </div>

                        <div>
                          <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider">Full Description</p>
                          <p className="text-sm font-sans mt-1">{exp.description}</p>
                        </div>

                        {Array.isArray(exp.flags) && exp.flags.length > 0 && (
                          <div>
                            <p className="text-xs text-muted-foreground font-sans uppercase tracking-wider mb-2">Flags</p>
                            {exp.flags.map((f, i) => (
                              <div key={i} className="flex items-start gap-2 p-2 rounded bg-muted/30 mb-1">
                                <FiAlertTriangle className={`w-4 h-4 mt-0.5 flex-shrink-0 ${f?.severity === 'high' ? 'text-red-600' : f?.severity === 'medium' ? 'text-amber-600' : 'text-blue-600'}`} />
                                <div>
                                  <Badge variant="outline" className={`text-xs mb-0.5 ${getSeverityColor(f?.severity ?? '')}`}>{f?.severity ?? 'unknown'}</Badge>
                                  <p className="text-sm font-sans">{f?.explanation ?? ''}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {!reviewResult && (
                          <Button
                            onClick={() => handleReviewExpense(exp)}
                            disabled={isReviewing}
                            className="gap-2"
                          >
                            {isReviewing ? (
                              <><FiLoader className="w-4 h-4 animate-spin" /> Reviewing against policy...</>
                            ) : (
                              <><FiShield className="w-4 h-4" /> Review &amp; Decide</>
                            )}
                          </Button>
                        )}

                        {isReviewing && !reviewResult && (
                          <div className="space-y-2 pt-2">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-4 w-1/2" />
                            <Skeleton className="h-4 w-5/6" />
                          </div>
                        )}

                        {reviewResult && <ApprovalResultPanel data={reviewResult} />}

                        {reviewResult && (
                          <div className="space-y-3 pt-2">
                            <div>
                              <Label className="text-sm font-sans">Decision Notes (optional)</Label>
                              <Textarea
                                placeholder="Add any notes about your decision..."
                                rows={2}
                                className="mt-1"
                                value={approvalNotes[exp.id] ?? ''}
                                onChange={e => setApprovalNotes(prev => ({ ...prev, [exp.id]: e.target.value }))}
                              />
                            </div>
                            <div className="flex gap-3">
                              <Button onClick={() => handleDecision(exp.id, 'approved')} className="gap-2 bg-emerald-700 hover:bg-emerald-800 text-white">
                                <FiCheckCircle className="w-4 h-4" /> Approve
                              </Button>
                              <Button onClick={() => handleDecision(exp.id, 'rejected')} variant="destructive" className="gap-2">
                                <FiXCircle className="w-4 h-4" /> Reject
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  // SCREEN: Reports
  function renderReports() {
    const catBreakdown = Array.isArray(reportResult?.category_breakdown) ? reportResult!.category_breakdown! : []
    const deptBreakdown = Array.isArray(reportResult?.department_breakdown) ? reportResult!.department_breakdown! : []
    const topSpenders = Array.isArray(reportResult?.top_spenders) ? reportResult!.top_spenders! : []
    const recs = Array.isArray(reportResult?.recommendations) ? reportResult!.recommendations! : []

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-2xl font-serif font-bold tracking-wide">Spending Reports</h2>
            <p className="text-sm font-sans text-muted-foreground mt-1">Generate AI-powered spending insights and downloadable reports</p>
          </div>
          {reportFileUrl && (
            <Button onClick={() => window.open(reportFileUrl, '_blank')} variant="outline" className="gap-2 self-start">
              <FiDownload className="w-4 h-4" /> Download PDF
            </Button>
          )}
        </div>

        {reportError && <InlineNotification type="error" message={reportError} onDismiss={() => setReportError(null)} />}

        {/* Filter Panel */}
        <Card className="shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-serif tracking-wide flex items-center gap-2">
              <FiFilter className="w-4 h-4" /> Report Parameters
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <Label className="text-sm font-sans">Start Date</Label>
                <Input type="date" className="mt-1" value={reportDateStart} onChange={e => setReportDateStart(e.target.value)} />
              </div>
              <div>
                <Label className="text-sm font-sans">End Date</Label>
                <Input type="date" className="mt-1" value={reportDateEnd} onChange={e => setReportDateEnd(e.target.value)} />
              </div>
              <div>
                <Label className="text-sm font-sans">Department</Label>
                <Select value={reportDepartment} onValueChange={setReportDepartment}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Departments</SelectItem>
                    <SelectItem value="Engineering">Engineering</SelectItem>
                    <SelectItem value="Marketing">Marketing</SelectItem>
                    <SelectItem value="Sales">Sales</SelectItem>
                    <SelectItem value="HR">HR</SelectItem>
                    <SelectItem value="Operations">Operations</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div>
              <Label className="text-sm font-sans mb-2 block">Categories</Label>
              <div className="flex flex-wrap gap-4">
                {['Travel', 'Meals', 'Software', 'Office', 'Other'].map(cat => (
                  <label key={cat} className="flex items-center gap-2 text-sm font-sans cursor-pointer">
                    <Checkbox
                      checked={reportCategories.includes(cat)}
                      onCheckedChange={() => toggleReportCategory(cat)}
                    />
                    {cat}
                  </label>
                ))}
              </div>
            </div>

            <Button onClick={handleGenerateReport} disabled={reportLoading} className="gap-2">
              {reportLoading ? (
                <><FiLoader className="w-4 h-4 animate-spin" /> Generating report...</>
              ) : (
                <><FiBarChart2 className="w-4 h-4" /> Generate Report</>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Loading Skeleton */}
        {reportLoading && !reportResult && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map(i => (
              <Card key={i} className="shadow-sm">
                <CardContent className="p-6 space-y-3">
                  <Skeleton className="h-5 w-1/3" />
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Report Results */}
        {reportResult && !reportLoading && (
          <div className="space-y-6">
            {/* Report Header */}
            <Card className="shadow-sm border-l-4 border-l-primary">
              <CardContent className="p-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-serif font-bold tracking-wide">{reportResult?.report_title ?? 'Spending Report'}</h3>
                    <p className="text-sm font-sans text-muted-foreground">
                      {reportResult?.date_range?.start ?? reportDateStart} to {reportResult?.date_range?.end ?? reportDateEnd}
                    </p>
                    {reportResult?.report_id && (
                      <p className="text-xs font-sans text-muted-foreground mt-1">Report ID: {reportResult.report_id}</p>
                    )}
                  </div>
                  {reportResult?.generated_at && (
                    <p className="text-xs font-sans text-muted-foreground">Generated: {reportResult.generated_at}</p>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="shadow-sm">
                <CardContent className="p-4 text-center">
                  <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Total Expenses</p>
                  <p className="text-xl font-serif font-bold mt-1">{formatCurrency(reportResult?.total_expenses)}</p>
                </CardContent>
              </Card>
              <Card className="shadow-sm">
                <CardContent className="p-4 text-center">
                  <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Approved</p>
                  <p className="text-xl font-serif font-bold mt-1 text-emerald-700">{formatCurrency(reportResult?.total_approved)}</p>
                </CardContent>
              </Card>
              <Card className="shadow-sm">
                <CardContent className="p-4 text-center">
                  <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Pending</p>
                  <p className="text-xl font-serif font-bold mt-1 text-amber-700">{formatCurrency(reportResult?.total_pending)}</p>
                </CardContent>
              </Card>
              <Card className="shadow-sm">
                <CardContent className="p-4 text-center">
                  <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Rejected</p>
                  <p className="text-xl font-serif font-bold mt-1 text-red-700">{formatCurrency(reportResult?.total_rejected)}</p>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Category Breakdown */}
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-serif tracking-wide">Category Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  {catBreakdown.length === 0 ? (
                    <p className="text-sm font-sans text-muted-foreground text-center py-4">No category data available</p>
                  ) : (
                    <div className="space-y-3">
                      {catBreakdown.map((cat, i) => (
                        <div key={i}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-sans font-medium">{cat?.category ?? 'Unknown'}</span>
                            <div className="flex items-center gap-3">
                              <span className="text-xs font-sans text-muted-foreground">{cat?.count ?? 0} items</span>
                              <span className="text-sm font-sans font-semibold">{formatCurrency(cat?.amount)}</span>
                            </div>
                          </div>
                          <Progress value={cat?.percentage ?? 0} className="h-2" />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Department Breakdown */}
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-serif tracking-wide">Department Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  {deptBreakdown.length === 0 ? (
                    <p className="text-sm font-sans text-muted-foreground text-center py-4">No department data available</p>
                  ) : (
                    <div className="space-y-2">
                      {deptBreakdown.map((dept, i) => (
                        <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-muted/30">
                          <div>
                            <p className="text-sm font-sans font-medium">{dept?.department ?? 'Unknown'}</p>
                            <p className="text-xs font-sans text-muted-foreground">{dept?.count ?? 0} expenses</p>
                          </div>
                          <span className="text-sm font-sans font-semibold">{formatCurrency(dept?.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Top Spenders */}
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-serif tracking-wide">Top Spenders</CardTitle>
                </CardHeader>
                <CardContent>
                  {topSpenders.length === 0 ? (
                    <p className="text-sm font-sans text-muted-foreground text-center py-4">No spender data available</p>
                  ) : (
                    <div className="space-y-2">
                      {topSpenders.map((sp, i) => (
                        <div key={i} className="flex items-center gap-3 p-3 rounded-lg bg-muted/30">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-sm font-semibold flex-shrink-0">
                            {i + 1}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-sans font-medium truncate">{sp?.employee ?? 'Unknown'}</p>
                            <p className="text-xs font-sans text-muted-foreground">{sp?.count ?? 0} expenses</p>
                          </div>
                          <span className="text-sm font-sans font-semibold">{formatCurrency(sp?.amount)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Trend Analysis */}
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-serif tracking-wide flex items-center gap-2">
                    <FiActivity className="w-4 h-4" /> Trend Analysis
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {reportResult?.trend_analysis ? (
                    <>
                      <div className="flex items-center gap-2">
                        {reportResult.trend_analysis.trend_direction?.toLowerCase() === 'up' ? (
                          <FiTrendingUp className="w-5 h-5 text-red-500" />
                        ) : reportResult.trend_analysis.trend_direction?.toLowerCase() === 'down' ? (
                          <FiTrendingDown className="w-5 h-5 text-emerald-500" />
                        ) : (
                          <FiActivity className="w-5 h-5 text-muted-foreground" />
                        )}
                        <span className="text-sm font-sans font-medium">{reportResult.trend_analysis.vs_previous_period ?? 'N/A'}</span>
                      </div>
                      {reportResult.trend_analysis.key_insight && (
                        <div className="p-3 rounded-lg bg-muted/30 text-sm font-sans">
                          {renderMarkdown(reportResult.trend_analysis.key_insight)}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-sm font-sans text-muted-foreground text-center py-4">No trend data available</p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Payroll Summary */}
            {reportResult?.payroll_summary && (
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-serif tracking-wide flex items-center gap-2">
                    <FiDollarSign className="w-4 h-4" /> Payroll Summary
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="text-center p-4 rounded-lg bg-muted/30">
                      <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Total Reimbursement</p>
                      <p className="text-xl font-serif font-bold mt-1">{formatCurrency(reportResult.payroll_summary?.total_reimbursement)}</p>
                    </div>
                    <div className="text-center p-4 rounded-lg bg-muted/30">
                      <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Employees</p>
                      <p className="text-xl font-serif font-bold mt-1">{reportResult.payroll_summary?.employee_count ?? 0}</p>
                    </div>
                    <div className="text-center p-4 rounded-lg bg-muted/30">
                      <p className="text-xs font-sans text-muted-foreground uppercase tracking-wider">Avg per Employee</p>
                      <p className="text-xl font-serif font-bold mt-1">{formatCurrency(reportResult.payroll_summary?.average_per_employee)}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Recommendations */}
            {recs.length > 0 && (
              <Card className="shadow-sm">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-serif tracking-wide flex items-center gap-2">
                    <FiInfo className="w-4 h-4" /> Recommendations
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {recs.map((rec, i) => (
                      <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-muted/30">
                        <span className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold flex-shrink-0">{i + 1}</span>
                        <p className="text-sm font-sans">{rec}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Download PDF */}
            <div className="flex justify-center">
              <Button
                onClick={() => { if (reportFileUrl) window.open(reportFileUrl, '_blank') }}
                disabled={!reportFileUrl}
                variant="outline"
                className="gap-2"
              >
                <FiDownload className="w-4 h-4" />
                {reportFileUrl ? 'Download Full PDF Report' : 'PDF not available yet'}
              </Button>
            </div>
          </div>
        )}

        {/* Empty State */}
        {!reportResult && !reportLoading && (
          <Card className="shadow-sm">
            <CardContent className="py-16 flex flex-col items-center text-center">
              <FiBarChart2 className="w-10 h-10 text-muted-foreground/50 mb-3" />
              <p className="text-sm font-sans text-muted-foreground">Generate a report to see spending insights</p>
              <p className="text-xs font-sans text-muted-foreground mt-1">Set your date range and filters above, then click Generate Report</p>
            </CardContent>
          </Card>
        )}
      </div>
    )
  }

  // ========== MAIN RENDER ==========
  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Sidebar */}
        <aside className={`${sidebarCollapsed ? 'w-16' : 'w-64'} bg-card border-r border-border flex flex-col transition-all duration-300 flex-shrink-0 h-screen sticky top-0`}>
          {/* Logo */}
          <div className="p-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center flex-shrink-0">
                <FiDollarSign className="w-5 h-5 text-primary-foreground" />
              </div>
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <h1 className="text-lg font-serif font-bold tracking-wide leading-tight">ExpenseFlow</h1>
                  <p className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest">Finance Suite</p>
                </div>
              )}
            </div>
          </div>

          {/* Nav */}
          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            {!sidebarCollapsed && <p className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest px-3 py-2">Employee</p>}
            <NavItem icon={<FiHome className="w-4 h-4 flex-shrink-0" />} label={sidebarCollapsed ? '' : 'My Expenses'} active={activeScreen === 'dashboard'} onClick={() => setActiveScreen('dashboard')} />
            <NavItem icon={<FiPlusCircle className="w-4 h-4 flex-shrink-0" />} label={sidebarCollapsed ? '' : 'Submit Expense'} active={activeScreen === 'submit'} onClick={() => setActiveScreen('submit')} />

            <div className="pt-3">
              {!sidebarCollapsed && <p className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest px-3 py-2">Manager</p>}
              <NavItem icon={<FiCheckSquare className="w-4 h-4 flex-shrink-0" />} label={sidebarCollapsed ? '' : 'Approval Queue'} active={activeScreen === 'approval'} onClick={() => setActiveScreen('approval')} badge={pendingExpenses.length} />
            </div>

            <div className="pt-3">
              {!sidebarCollapsed && <p className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest px-3 py-2">Finance</p>}
              <NavItem icon={<FiBarChart2 className="w-4 h-4 flex-shrink-0" />} label={sidebarCollapsed ? '' : 'Reports'} active={activeScreen === 'reports'} onClick={() => setActiveScreen('reports')} />
            </div>
          </nav>

          {/* Agent Status */}
          {!sidebarCollapsed && (
            <div className="p-3 border-t border-border">
              <p className="text-[10px] font-sans text-muted-foreground uppercase tracking-widest px-2 mb-2">AI Agents</p>
              <div className="space-y-1.5">
                {[
                  { id: EXPENSE_PROCESSING_AGENT, name: 'Expense Processing', purpose: 'Categorize & validate' },
                  { id: APPROVAL_WORKFLOW_AGENT, name: 'Approval Workflow', purpose: 'Policy analysis' },
                  { id: SPENDING_SUMMARY_AGENT, name: 'Spending Summary', purpose: 'Reports & insights' },
                ].map(agent => (
                  <div key={agent.id} className="flex items-center gap-2 px-2 py-1.5 rounded text-xs font-sans">
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${activeAgentId === agent.id ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground/30'}`} />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{agent.name}</p>
                      <p className="text-muted-foreground text-[10px] truncate">{agent.purpose}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Header */}
          <header className="h-14 border-b border-border bg-card flex items-center justify-between px-6 flex-shrink-0 sticky top-0 z-10">
            <div className="flex items-center gap-3">
              <button onClick={() => setSidebarCollapsed(!sidebarCollapsed)} className="text-muted-foreground hover:text-foreground transition-colors p-1">
                <FiMenu className="w-4 h-4" />
              </button>
              <span className="text-sm font-sans text-muted-foreground">
                {activeScreen === 'dashboard' && 'My Expenses'}
                {activeScreen === 'submit' && 'Submit Expense'}
                {activeScreen === 'approval' && 'Approval Queue'}
                {activeScreen === 'reports' && 'Reports'}
              </span>
            </div>
            <div className="flex items-center gap-4">
              {/* Sample Data Toggle */}
              <div className="flex items-center gap-2">
                <Label htmlFor="sample-toggle" className="text-xs font-sans text-muted-foreground cursor-pointer select-none">Sample Data</Label>
                <Switch id="sample-toggle" checked={sampleDataOn} onCheckedChange={setSampleDataOn} />
              </div>

              {/* Notification Bell */}
              <button className="relative text-muted-foreground hover:text-foreground transition-colors p-1">
                <FiBell className="w-5 h-5" />
                {pendingExpenses.length > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[16px] h-4 flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-semibold px-1">
                    {pendingExpenses.length}
                  </span>
                )}
              </button>

              {/* User Role Badge */}
              <Badge variant="outline" className="text-xs font-sans gap-1">
                <FiUser className="w-3 h-3" /> Admin
              </Badge>
            </div>
          </header>

          {/* Screen Content */}
          <main className="flex-1 overflow-y-auto">
            <div className="p-6 max-w-7xl mx-auto w-full">
              {activeScreen === 'dashboard' && renderDashboard()}
              {activeScreen === 'submit' && renderSubmitExpense()}
              {activeScreen === 'approval' && renderApprovalQueue()}
              {activeScreen === 'reports' && renderReports()}
            </div>
          </main>
        </div>
      </div>
    </ErrorBoundary>
  )
}
