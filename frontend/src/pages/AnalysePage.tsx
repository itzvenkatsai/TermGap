import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Code2,
  FileText,
  Filter,
  HelpCircle,
  Loader2,
  Plus,
  Route,
  ScanSearch,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  ConceptItem,
  DifficultyLevel,
  ExampleItem,
  InputType,
  KnowledgeStatus,
  LearningSession,
} from '../types';
import { api } from '../lib/api';
import { computeKnowledgeStats } from '../lib/utils';
import { ConceptCard } from '../components/ConceptCard';
import { ScoreRing } from '../components/ScoreRing';
import { ConceptGridSkeleton } from '../components/Skeleton';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../components/Toast';

interface AnalysePageProps {
  activeSession: LearningSession | null;
  examples: ExampleItem[];
  draftContent: string;
  draftInputType: InputType;
  draftTitle: string;
  draftSourceName?: string;
  initialTabSignal?: number;
  initialConceptsTabSignal?: number;
  onConsumeInputTab?: () => void;
  onConsumeConceptsTab?: () => void;
  onDraftChange: (patch: {
    content?: string;
    inputType?: InputType;
    title?: string;
    sourceName?: string;
  }) => void;
  onSessionCreated: (session: LearningSession) => void;
  onRateConcept: (conceptId: string, status: KnowledgeStatus) => void;
  onBulkRate: (status: KnowledgeStatus) => void;
  onOpenConcept: (concept: ConceptItem) => void;
  onGenerateRoadmap: () => void;
  onStartQuiz: () => void;
}

export const AnalysePage: React.FC<AnalysePageProps> = ({
  activeSession,
  examples,
  draftContent,
  draftInputType,
  draftTitle,
  draftSourceName,
  initialTabSignal,
  initialConceptsTabSignal,
  onConsumeInputTab,
  onConsumeConceptsTab,
  onDraftChange,
  onSessionCreated,
  onRateConcept,
  onBulkRate,
  onOpenConcept,
  onGenerateRoadmap,
  onStartQuiz,
}) => {
  const { notify } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<'input' | 'concepts'>(
    initialConceptsTabSignal ? 'concepts' : 'input'
  );

  useEffect(() => {
    if (initialTabSignal) {
      setTab('input');
      onConsumeInputTab?.();
    }
  }, [initialTabSignal, onConsumeInputTab]);

  useEffect(() => {
    if (initialConceptsTabSignal) {
      setTab('concepts');
      onConsumeConceptsTab?.();
    }
  }, [initialConceptsTabSignal, onConsumeConceptsTab]);
  const [analysing, setAnalysing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters on concept list
  const [searchQuery, setSearchQuery] = useState('');
  const [domainFilter, setDomainFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState<'All' | DifficultyLevel>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'gaps' | 'unrated' | 'known'>('all');

  const stats = computeKnowledgeStats(activeSession);

  const domains = useMemo(() => {
    if (!activeSession) return ['All'];
    const unique = Array.from(new Set(activeSession.concepts.map((c) => c.domain))).sort();
    return ['All', ...unique];
  }, [activeSession]);

  const filteredConcepts = useMemo(() => {
    if (!activeSession) return [];
    const q = searchQuery.trim().toLowerCase();
    return activeSession.concepts.filter((c) => {
      if (domainFilter !== 'All' && c.domain !== domainFilter) return false;
      if (difficultyFilter !== 'All' && c.difficulty !== difficultyFilter) return false;
      const st = activeSession.ratings[c.id];
      if (statusFilter === 'gaps' && st !== 'unknown' && st !== 'partial') return false;
      if (statusFilter === 'unrated' && st !== undefined) return false;
      if (statusFilter === 'known' && st !== 'known') return false;
      if (q) {
        const hay = `${c.name} ${c.domain} ${c.category} ${c.short_summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeSession, searchQuery, domainFilter, difficultyFilter, statusFilter]);

  const handleFile = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const result = await api.extractFile(file);
      onDraftChange({
        content: result.text,
        inputType: 'file',
        title: result.filename.replace(/\.[^.]+$/, ''),
        sourceName: result.filename,
      });
      notify(`Extracted text from ${result.filename}`, {
        description: `${result.char_count.toLocaleString()} characters${
          result.page_count ? ` across ${result.page_count} page(s)` : ''
        }${result.truncated ? ' (trimmed to fit limit)' : ''}`,
        variant: 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to extract text from file.';
      setError(message);
      notify('Upload failed', { description: message, variant: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handleAnalyse = async () => {
    const trimmed = draftContent.trim();
    if (trimmed.length < 20) {
      setError('Please enter at least 20 characters of technical text, documentation, or code.');
      return;
    }

    setError(null);
    setAnalysing(true);
    setTab('concepts');

    try {
      const res = await api.analyse({
        content: trimmed,
        input_type: draftInputType,
        title: draftTitle.trim() || undefined,
        source_name: draftSourceName,
      });

      const now = new Date().toISOString();
      const session: LearningSession = {
        id: `sess-${Date.now().toString(36)}`,
        title: res.title,
        summary: res.summary,
        detectedDomain: res.detected_domain,
        inputType: draftInputType,
        sourceName: draftSourceName,
        content: trimmed,
        mode: res.mode,
        model: res.model,
        createdAt: now,
        updatedAt: now,
        concepts: res.concepts,
        ratings: {},
        explanations: {},
        completedConceptIds: [],
        quizAttempts: [],
      };

      onSessionCreated(session);
      setDomainFilter('All');
      setDifficultyFilter('All');
      setStatusFilter('all');
      setSearchQuery('');

      notify(`Detected ${res.concept_count} unique concepts`, {
        description:
          res.mode === 'openai'
            ? `Analysed via OpenAI (${res.model})`
            : res.mode === 'groq'
              ? `Analysed via Groq (${res.model})`
              : 'Analysed in Demo Mode — mark your knowledge level on each card.',
        variant: 'success',
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Analysis failed. Is the FastAPI backend running?';
      setError(message);
      setTab('input');
      notify('Analysis failed', { description: message, variant: 'error' });
    } finally {
      setAnalysing(false);
    }
  };

  const loadExample = (ex: ExampleItem) => {
    setError(null);
    onDraftChange({
      content: ex.content,
      inputType: ex.input_type,
      title: ex.title,
      sourceName: ex.title,
    });
    notify(`Loaded "${ex.title}"`, { description: 'Click Analyse to detect concepts.', variant: 'info' });
  };

  return (
    <div className="space-y-5">
      {/* Header + Sub-tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Smart Input &amp; Gap Detection
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Submit technical content to extract concepts and rate what you know.
          </p>
        </div>

        <div className="inline-flex rounded-full p-0.5 bg-zinc-200/70 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.08] self-start">
          <button
            type="button"
            onClick={() => setTab('input')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors ${
              tab === 'input'
                ? 'bg-yellow-300 text-zinc-950 font-semibold shadow-yellow-soft'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            1. Input Workspace
          </button>
          <button
            type="button"
            onClick={() => setTab('concepts')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors inline-flex items-center gap-1.5 ${
              tab === 'concepts'
                ? 'bg-yellow-300 text-zinc-950 font-semibold shadow-yellow-soft'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            2. Knowledge Gaps
            {activeSession && (
              <span className="text-[11px] tabular-nums px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200">
                {activeSession.concepts.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 px-4 py-3 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 mt-0.5 shrink-0" />
          <p className="text-sm text-rose-800 dark:text-rose-200">{error}</p>
        </div>
      )}

      {/* TAB 1: Smart Input Workspace */}
      {tab === 'input' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 card-surface p-5 space-y-4">
            {/* Input mode toggle */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-full border border-zinc-200 dark:border-white/[0.08] p-0.5 bg-zinc-100 dark:bg-[#101012]">
                {[
                  { id: 'text' as InputType, label: 'Docs / Article', icon: FileText },
                  { id: 'code' as InputType, label: 'Source Code', icon: Code2 },
                  { id: 'file' as InputType, label: 'File Upload', icon: Upload },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onDraftChange({ inputType: id })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
                      draftInputType === id
                        ? 'bg-white dark:bg-[#232328] text-zinc-900 dark:text-yellow-300 shadow-sm'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>

              <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 tabular-nums">
                {draftContent.length.toLocaleString()} chars
              </span>
            </div>

            {/* Session Title */}
            <div>
              <label htmlFor="session-title" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                Title (optional)
              </label>
              <input
                id="session-title"
                type="text"
                value={draftTitle}
                onChange={(e) => onDraftChange({ title: e.target.value })}
                placeholder="e.g., Kubernetes Ingress Notes, Auth Middleware Code..."
                className="input-field"
              />
            </div>

            {/* Drag-drop File Zone when File Upload selected */}
            {draftInputType === 'file' && (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file) void handleFile(file);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                  dragActive
                    ? 'border-yellow-400 bg-yellow-300/10'
                    : 'border-zinc-300 dark:border-white/[0.12] hover:border-yellow-300/50 bg-zinc-50/60 dark:bg-[#101012]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,.md,.markdown"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleFile(file);
                    e.target.value = '';
                  }}
                />
                {uploading ? (
                  <div className="flex flex-col items-center gap-2 text-zinc-600 dark:text-zinc-300">
                    <Loader2 className="w-6 h-6 animate-spin text-yellow-500 dark:text-yellow-300" />
                    <span className="text-sm font-medium">Extracting text with PyMuPDF...</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5">
                    <Upload className="w-6 h-6 text-zinc-400 mb-1" />
                    <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      Drop a PDF, TXT, or Markdown file here
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {draftSourceName
                        ? `Loaded: ${draftSourceName} — click to replace`
                        : 'or click to browse from your computer (max 10 MB)'}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Main Textarea */}
            <div>
              <label htmlFor="content-input" className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                {draftInputType === 'code'
                  ? 'Paste source code snippet'
                  : draftInputType === 'file'
                    ? 'Extracted content (editable before analysis)'
                    : 'Paste technical documentation, article, or GitHub README'}
              </label>
              <textarea
                id="content-input"
                value={draftContent}
                onChange={(e) => onDraftChange({ content: e.target.value })}
                rows={12}
                placeholder={
                  draftInputType === 'code'
                    ? 'Paste Python, TypeScript, Go, SQL, or configuration code here...'
                    : 'Paste technical text, documentation, architecture RFCs, or README markdown here...'
                }
                className={`input-field resize-y leading-relaxed ${
                  draftInputType === 'code' ? 'font-mono text-xs' : 'text-sm'
                }`}
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => onDraftChange({ content: '', title: '', sourceName: undefined })}
                disabled={!draftContent && !draftTitle}
                className="btn-ghost text-xs"
              >
                Clear input
              </button>

              <button
                type="button"
                onClick={handleAnalyse}
                disabled={analysing || uploading || draftContent.trim().length < 20}
                className="btn-primary"
              >
                {analysing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Analysing...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> Analyse Content
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Right column: Examples & tips */}
          <div className="space-y-4">
            <div className="card-surface p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Load Example Content
              </h3>
              <div className="space-y-2">
                {examples.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => loadExample(ex)}
                    className="w-full text-left rounded-2xl border border-zinc-200 dark:border-white/[0.07] bg-zinc-50/60 dark:bg-[#1B1B1F] hover:border-yellow-400/50 dark:hover:border-yellow-300/40 px-3.5 py-2.5 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {ex.title}
                      </span>
                      <span className="text-[10px] font-mono uppercase text-zinc-500 dark:text-zinc-400 shrink-0">
                        {ex.input_type}
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 line-clamp-2">
                      {ex.subtitle}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            <div className="card-surface p-4 space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
              <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">What TermGap detects</h3>
              <ul className="space-y-1.5 list-disc list-inside leading-relaxed">
                <li>Technical terms &amp; domain jargon</li>
                <li>Programming concepts &amp; patterns</li>
                <li>Frameworks, libraries &amp; tooling</li>
                <li>Abbreviations &amp; acronyms</li>
                <li>Implied prerequisite fundamentals</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Knowledge Gap Detection */}
      {tab === 'concepts' && (
        <div className="space-y-5">
          {analysing ? (
            <div className="space-y-4">
              <div className="card-surface px-4 py-3 flex items-center gap-3 text-sm text-zinc-600 dark:text-zinc-300">
                <Loader2 className="w-4 h-4 animate-spin text-yellow-500 dark:text-yellow-300" />
                Extracting, deduplicating, and categorizing technical concepts...
              </div>
              <ConceptGridSkeleton />
            </div>
          ) : !activeSession ? (
            <EmptyState
              icon={ScanSearch}
              title="No active analysis yet"
              description="Switch to the Input Workspace to paste documentation, code, or upload a PDF/Markdown file to detect concepts."
              action={
                <button type="button" onClick={() => setTab('input')} className="btn-primary">
                  <Plus className="w-4 h-4" /> Go to Input Workspace
                </button>
              }
            />
          ) : (
            <>
              {/* Score & Actions Summary Card */}
              <div className="card-surface card-glow p-5 flex flex-col lg:flex-row lg:items-center gap-5">
                <ScoreRing score={stats.score} size={92} label="Score" />

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                      {activeSession.title}
                    </h3>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                      {activeSession.detectedDomain}
                    </span>
                    {activeSession.mode === 'demo' && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20">
                        Demo Mode
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
                    {activeSession.summary}
                  </p>
                  <div className="flex items-center gap-4 pt-1 text-xs text-zinc-600 dark:text-zinc-400 flex-wrap tabular-nums">
                    <span>
                      <strong className="text-zinc-900 dark:text-zinc-100">{stats.rated}</strong> / {stats.total} rated
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                      {stats.known} known
                    </span>
                    <span className="text-amber-600 dark:text-amber-400 font-medium">
                      {stats.partial} partial
                    </span>
                    <span className="text-rose-600 dark:text-rose-400 font-medium">
                      {stats.unknown} don&apos;t know
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0">
                  <button type="button" onClick={onGenerateRoadmap} className="btn-primary text-xs">
                    <Route className="w-3.5 h-3.5" />
                    Generate Roadmap
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button type="button" onClick={onStartQuiz} className="btn-secondary text-xs">
                    <HelpCircle className="w-3.5 h-3.5" />
                    Take Quick Quiz
                  </button>
                </div>
              </div>

              {/* Filter & Bulk Action Toolbar */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative min-w-[200px] flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter concepts..."
                      className="input-field pl-9 py-1.5 text-xs"
                    />
                  </div>

                  <select
                    aria-label="Filter by domain"
                    value={domainFilter}
                    onChange={(e) => setDomainFilter(e.target.value)}
                    className="input-field w-auto py-1.5 text-xs"
                  >
                    {domains.map((d) => (
                      <option key={d} value={d}>
                        {d === 'All' ? 'All domains' : d}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter by difficulty"
                    value={difficultyFilter}
                    onChange={(e) => setDifficultyFilter(e.target.value as 'All' | DifficultyLevel)}
                    className="input-field w-auto py-1.5 text-xs"
                  >
                    <option value="All">All levels</option>
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>

                  <select
                    aria-label="Filter by knowledge status"
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'all' | 'gaps' | 'unrated' | 'known')
                    }
                    className="input-field w-auto py-1.5 text-xs"
                  >
                    <option value="all">All statuses</option>
                    <option value="gaps">Gaps &amp; partial</option>
                    <option value="unrated">Unrated only</option>
                    <option value="known">Known only</option>
                  </select>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] shrink-0">
                  <span className="text-zinc-400 hidden xl:inline mr-1">Mark unrated:</span>
                  <button
                    type="button"
                    onClick={() => onBulkRate('known')}
                    className="btn-ghost text-[11px] py-1 px-2 border border-zinc-200 dark:border-zinc-800"
                  >
                    All known
                  </button>
                  <button
                    type="button"
                    onClick={() => onBulkRate('unknown')}
                    className="btn-ghost text-[11px] py-1 px-2 border border-zinc-200 dark:border-zinc-800"
                  >
                    All gaps
                  </button>
                </div>
              </div>

              {/* Concept Cards Grid */}
              {filteredConcepts.length === 0 ? (
                <EmptyState
                  icon={Filter}
                  title="No concepts match your filters"
                  description="Try clearing your search or selecting a different domain, difficulty, or status filter."
                  action={
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setDomainFilter('All');
                        setDifficultyFilter('All');
                        setStatusFilter('all');
                      }}
                      className="btn-secondary text-xs"
                    >
                      Reset filters
                    </button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredConcepts.map((concept) => (
                    <ConceptCard
                      key={concept.id}
                      concept={concept}
                      status={activeSession.ratings[concept.id]}
                      completed={activeSession.completedConceptIds.includes(concept.id)}
                      onRate={(st) => onRateConcept(concept.id, st)}
                      onLearn={() => onOpenConcept(concept)}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
