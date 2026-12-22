import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Lightbulb,
  Link2,
  RefreshCw,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import type { ConceptItem, DifficultyLevel, ExplanationResponse } from '../types';
import { difficultyBadgeClasses } from '../lib/utils';
import { ExplanationSkeleton } from './Skeleton';

const LEVELS: DifficultyLevel[] = ['Beginner', 'Intermediate', 'Advanced'];

interface ConceptDrawerProps {
  concept: ConceptItem | null;
  level: DifficultyLevel;
  onLevelChange: (level: DifficultyLevel) => void;
  explanation?: ExplanationResponse;
  loading: boolean;
  error?: string;
  completed: boolean;
  onToggleComplete: () => void;
  onRetry: () => void;
  onSelectRelated: (name: string) => void;
  onClose: () => void;
}

export const ConceptDrawer: React.FC<ConceptDrawerProps> = ({
  concept,
  level,
  onLevelChange,
  explanation,
  loading,
  error,
  completed,
  onToggleComplete,
  onRetry,
  onSelectRelated,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
  }, [concept?.id, level]);

  useEffect(() => {
    if (!concept) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [concept, onClose]);

  if (!concept) return null;

  const handleCopyCode = async () => {
    if (!explanation?.code_example) return;
    try {
      await navigator.clipboard.writeText(explanation.code_example);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Learn ${concept.name}`}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[3px]" onClick={onClose} />

      <aside className="relative z-10 w-full max-w-xl bg-white dark:bg-[#0E0E10] border-l border-zinc-200 dark:border-white/[0.08] h-full flex flex-col shadow-2xl animate-slide-in-right">
        {/* Sleek assistant-style header */}
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-white/[0.07] card-glow flex items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="yellow-icon-badge mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-semibold text-zinc-900 dark:text-white">
                  {concept.name}
                </h2>
                <span
                  className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${difficultyBadgeClasses(
                    concept.difficulty
                  )}`}
                >
                  {concept.difficulty}
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {concept.category} · {concept.domain}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="circle-icon-btn w-8 h-8"
            aria-label="Close learning workspace"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Level switcher pills + complete button */}
        <div className="px-5 py-3 border-b border-zinc-100 dark:border-white/[0.06] bg-zinc-50/70 dark:bg-[#131316] flex items-center justify-between gap-3 flex-wrap">
          <div className="inline-flex rounded-full p-0.5 bg-zinc-200/70 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.07]">
            {LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => onLevelChange(lvl)}
                className={`px-3 py-1 text-xs font-medium rounded-full transition-colors ${
                  level === lvl
                    ? 'bg-yellow-300 text-zinc-950 font-semibold shadow-yellow-soft'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleComplete}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full border transition-colors ${
              completed
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                : 'bg-white dark:bg-[#1B1B1F] text-zinc-700 dark:text-zinc-200 border-zinc-200 dark:border-white/[0.1] hover:border-yellow-300/40'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {completed ? 'Completed' : 'Mark as completed'}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {loading ? (
            <ExplanationSkeleton />
          ) : error ? (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-rose-200">Could not load explanation</p>
                  <p className="text-xs text-rose-300 mt-1">{error}</p>
                </div>
              </div>
              <button type="button" onClick={onRetry} className="btn-secondary text-xs py-1.5">
                <RefreshCw className="w-3.5 h-3.5" /> Retry
              </button>
            </div>
          ) : explanation ? (
            <>
              {explanation.mode === 'demo' && (
                <div className="text-[11px] text-amber-800 dark:text-yellow-200 bg-yellow-400/10 border border-yellow-400/25 rounded-2xl px-3.5 py-2.5">
                  Showing Demo Mode notes. Configure an API key in{' '}
                  <code className="font-mono">backend/.env</code> for tailored live explanations.
                </div>
              )}

              <section className="rounded-2xl bg-zinc-50 dark:bg-[#161619] border border-zinc-200/80 dark:border-white/[0.06] p-4 space-y-1.5">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Simple Definition
                </h3>
                <p className="text-sm text-zinc-800 dark:text-zinc-100 leading-relaxed">
                  {explanation.simple_definition}
                </p>
              </section>

              <section className="rounded-2xl border border-yellow-400/30 bg-yellow-300/[0.08] p-4 space-y-1.5">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-yellow-300">
                  <Lightbulb className="w-3.5 h-3.5" /> Real-World Analogy
                </h3>
                <p className="text-sm text-zinc-700 dark:text-zinc-200 leading-relaxed">
                  {explanation.analogy}
                </p>
              </section>

              <section className="space-y-1.5 px-1">
                <h3 className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <Sparkles className="w-3.5 h-3.5 text-yellow-500 dark:text-yellow-300" /> In Your Source Context
                </h3>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {explanation.context_explanation}
                </p>
              </section>

              <section className="space-y-1.5 px-1">
                <h3 className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  <Target className="w-3.5 h-3.5 text-yellow-500 dark:text-yellow-300" /> Why It Matters
                </h3>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {explanation.why_it_matters}
                </p>
              </section>

              <section className="space-y-1.5 px-1">
                <h3 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Practical Example
                </h3>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {explanation.practical_example}
                </p>
              </section>

              {explanation.code_example && (
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      <Code2 className="w-3.5 h-3.5 text-yellow-500 dark:text-yellow-300" /> Code Example
                      {explanation.code_language && (
                        <span className="font-mono normal-case text-[10px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-white/[0.06] text-zinc-600 dark:text-zinc-300">
                          {explanation.code_language}
                        </span>
                      )}
                    </h3>
                    <button type="button" onClick={handleCopyCode} className="btn-ghost text-xs py-1 px-2.5">
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" /> Copy
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="rounded-2xl bg-[#070709] text-zinc-100 border border-white/[0.08] p-4 text-xs leading-relaxed overflow-x-auto font-mono">
                    <code>{explanation.code_example}</code>
                  </pre>
                </section>
              )}

              {explanation.related_concepts.length > 0 && (
                <section className="space-y-2 pt-3 border-t border-zinc-200/70 dark:border-white/[0.06]">
                  <h3 className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    <Link2 className="w-3.5 h-3.5" /> Related Concepts
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {explanation.related_concepts.map((rel) => (
                      <button
                        key={rel}
                        type="button"
                        onClick={() => onSelectRelated(rel)}
                        className="text-xs font-medium px-3 py-1.5 rounded-full bg-zinc-100 dark:bg-[#1B1B1F] border border-zinc-200 dark:border-white/[0.08] text-zinc-700 dark:text-zinc-200 hover:border-yellow-400/50 hover:text-amber-700 dark:hover:text-yellow-300 transition-colors"
                      >
                        {rel}
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : null}
        </div>
      </aside>
    </div>
  );
};
