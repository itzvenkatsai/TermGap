import React from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  RefreshCw,
  Route,
  ScanSearch,
} from 'lucide-react';
import type { ConceptItem, LearningSession, NavRoute, RoadmapStep } from '../types';
import { difficultyBadgeClasses } from '../lib/utils';
import { EmptyState } from '../components/EmptyState';
import { RoadmapSkeleton } from '../components/Skeleton';

interface RoadmapPageProps {
  activeSession: LearningSession | null;
  loading: boolean;
  error?: string | null;
  onGenerate: () => void;
  onToggleComplete: (conceptId: string) => void;
  onOpenConcept: (concept: ConceptItem) => void;
  onNavigate: (route: NavRoute) => void;
}

const STAGE_STYLES: Record<RoadmapStep['stage'], string> = {
  Foundations: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  'Core Concepts': 'bg-yellow-300/15 text-amber-700 dark:text-yellow-300',
  'Applied & Advanced': 'bg-white/[0.08] text-zinc-700 dark:text-zinc-200',
};

export const RoadmapPage: React.FC<RoadmapPageProps> = ({
  activeSession,
  loading,
  error,
  onGenerate,
  onToggleComplete,
  onOpenConcept,
  onNavigate,
}) => {
  if (!activeSession) {
    return (
      <EmptyState
        icon={Route}
        title="No learning roadmap yet"
        description="Analyse technical content first and mark the concepts you don't know. TermGap will sequence them from fundamentals to advanced topics."
        action={
          <button type="button" onClick={() => onNavigate('analyse')} className="btn-primary">
            <ScanSearch className="w-4 h-4" /> Go to Analyse
          </button>
        }
      />
    );
  }

  const roadmap = activeSession.roadmap;
  const completedIds = new Set(activeSession.completedConceptIds);
  const doneCount = roadmap
    ? roadmap.steps.filter((s) => completedIds.has(s.concept_id)).length
    : 0;
  const progressPct = roadmap && roadmap.steps.length > 0
    ? Math.round((doneCount / roadmap.steps.length) * 100)
    : 0;

  const findConcept = (step: RoadmapStep): ConceptItem => {
    const existing = activeSession.concepts.find((c) => c.id === step.concept_id);
    if (existing) return existing;
    return {
      id: step.concept_id,
      name: step.name,
      category: step.category as ConceptItem['category'],
      domain: step.domain,
      difficulty: step.difficulty,
      short_summary: step.focus_reason,
      context_excerpt: '',
      prerequisites: step.prerequisites,
      related_concepts: [],
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Learning Roadmap
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Dependency-ordered study sequence prioritizing fundamentals before advanced concepts.
          </p>
        </div>

        <button
          type="button"
          onClick={onGenerate}
          disabled={loading}
          className={roadmap ? 'btn-secondary shrink-0' : 'btn-primary shrink-0'}
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {roadmap ? 'Rebuild Roadmap' : 'Generate Roadmap'}
        </button>
      </div>

      {loading ? (
        <RoadmapSkeleton />
      ) : error ? (
        <EmptyState
          variant="error"
          icon={Route}
          title="Could not generate roadmap"
          description={error}
          action={
            <button type="button" onClick={onGenerate} className="btn-primary">
              Try again
            </button>
          }
        />
      ) : !roadmap || roadmap.steps.length === 0 ? (
        <EmptyState
          icon={Route}
          title="Ready to sequence your knowledge gaps"
          description="Generate a personalized roadmap based on the concepts you marked as unfamiliar or partially understood."
          action={
            <button type="button" onClick={onGenerate} className="btn-primary">
              <Route className="w-4 h-4" /> Generate Roadmap
            </button>
          }
        />
      ) : (
        <>
          {/* Summary & Progress Header */}
          <div className="card-surface card-glow p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {roadmap.session_title}
                </h3>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-2xl">
                  {roadmap.summary}
                </p>
              </div>

              <div className="flex items-center gap-4 text-xs text-zinc-600 dark:text-zinc-400 shrink-0 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />~{roadmap.total_minutes} min
                </span>
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {doneCount}/{roadmap.steps.length} completed
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-yellow-300 shadow-yellow-soft transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                <span>Progress</span>
                <span>{progressPct}% complete</span>
              </div>
            </div>
          </div>

          {/* Connected Roadmap Steps */}
          <div className="relative pl-6 sm:pl-9 space-y-4">
            {/* Vertical connector line */}
            <div
              aria-hidden="true"
              className="absolute left-[11px] sm:left-[17px] top-6 bottom-6 w-px bg-zinc-200 dark:bg-white/[0.1]"
            />

            {roadmap.steps.map((step) => {
              const isDone = completedIds.has(step.concept_id);
              return (
                <div key={step.concept_id} className="relative">
                  {/* Connector Node */}
                  <button
                    type="button"
                    onClick={() => onToggleComplete(step.concept_id)}
                    aria-label={isDone ? `Mark ${step.name} incomplete` : `Mark ${step.name} completed`}
                    className={`absolute -left-6 sm:-left-9 top-5 w-6 h-6 sm:w-9 sm:h-9 rounded-full border-2 flex items-center justify-center text-xs font-semibold tabular-nums transition-colors ${
                      isDone
                        ? 'bg-emerald-500 border-emerald-500 text-zinc-950'
                        : 'bg-white dark:bg-[#151518] border-zinc-300 dark:border-white/[0.18] text-zinc-700 dark:text-yellow-300 hover:border-yellow-300'
                    }`}
                  >
                    {isDone ? <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : step.order}
                  </button>

                  {/* Card */}
                  <div
                    className={`card-surface p-4 transition-all ${
                      isDone
                        ? 'border-emerald-200/80 dark:border-emerald-500/25 bg-emerald-50/20 dark:bg-emerald-500/[0.03]'
                        : 'hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="min-w-0 space-y-1.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4
                            className={`text-sm font-semibold ${
                              isDone
                                ? 'text-zinc-500 dark:text-zinc-400 line-through'
                                : 'text-zinc-900 dark:text-zinc-100'
                            }`}
                          >
                            {step.name}
                          </h4>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${difficultyBadgeClasses(
                              step.difficulty
                            )}`}
                          >
                            {step.difficulty}
                          </span>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${STAGE_STYLES[step.stage]}`}
                          >
                            {step.stage}
                          </span>
                          <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                            ~{step.estimated_minutes} min
                          </span>
                        </div>

                        <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          {step.focus_reason}
                        </p>

                        <div className="flex items-center gap-2 flex-wrap text-[11px] text-zinc-500 dark:text-zinc-400">
                          <span className="font-medium text-zinc-600 dark:text-zinc-300">
                            {step.domain}
                          </span>
                          {step.prerequisites.length > 0 && (
                            <>
                              <span>·</span>
                              <span>
                                Prereqs:{' '}
                                <span className="font-mono text-zinc-700 dark:text-zinc-300">
                                  {step.prerequisites.join(', ')}
                                </span>
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenConcept(findConcept(step))}
                          className="btn-secondary text-xs py-1.5 px-3"
                        >
                          <BookOpen className="w-3.5 h-3.5" /> Study
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleComplete(step.concept_id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                            isDone
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                              : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50 dark:bg-zinc-900 dark:text-zinc-200 dark:border-zinc-700 dark:hover:bg-zinc-800'
                          }`}
                        >
                          {isDone ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                            </>
                          ) : (
                            <>
                              <Circle className="w-3.5 h-3.5" /> Mark as completed
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
