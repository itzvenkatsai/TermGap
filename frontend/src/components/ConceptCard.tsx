import React from 'react';
import { BookOpen, Check, CheckCircle2, HelpCircle, MinusCircle, XCircle } from 'lucide-react';
import type { ConceptItem, KnowledgeStatus } from '../types';
import { difficultyBadgeClasses } from '../lib/utils';

interface ConceptCardProps {
  concept: ConceptItem;
  status?: KnowledgeStatus;
  completed?: boolean;
  onRate: (status: KnowledgeStatus) => void;
  onLearn: () => void;
}

export const ConceptCard: React.FC<ConceptCardProps> = ({
  concept,
  status,
  completed = false,
  onRate,
  onLearn,
}) => {
  const borderClass =
    status === 'known'
      ? 'border-emerald-300/70 dark:border-emerald-500/35'
      : status === 'partial'
        ? 'border-yellow-400/70 dark:border-yellow-300/35'
        : status === 'unknown'
          ? 'border-rose-300/70 dark:border-rose-500/35'
          : 'border-zinc-200/90 dark:border-white/[0.07]';

  return (
    <div
      className={`group bg-white dark:bg-[#151518] rounded-[20px] border ${borderClass} p-4 flex flex-col gap-3 transition-all hover:border-yellow-400/50 dark:hover:border-yellow-300/30`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-white leading-snug">
              {concept.name}
            </h3>
            {completed && (
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                <Check className="w-3 h-3" /> Done
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap mt-2">
            <span
              className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${difficultyBadgeClasses(
                concept.difficulty
              )}`}
            >
              {concept.difficulty}
            </span>
            <span className="tag-pill text-[10px] py-0.5 px-2">
              #{concept.domain.toLowerCase().replace(/[^a-z0-9]+/g, '')}
            </span>
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {concept.category}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onLearn}
          className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-full border transition-all ${
            status === 'unknown' || status === 'partial'
              ? 'bg-yellow-300 text-zinc-950 border-yellow-300 hover:bg-yellow-200 shadow-yellow-soft'
              : 'bg-zinc-100 text-zinc-700 border-zinc-200 hover:bg-zinc-200 dark:bg-white/[0.06] dark:text-zinc-200 dark:border-white/[0.1] dark:hover:border-yellow-300/40 dark:hover:text-yellow-300'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5" />
          Learn
        </button>
      </div>

      <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
        {concept.short_summary}
      </p>

      {concept.prerequisites.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-zinc-500 dark:text-zinc-400">
          <HelpCircle className="w-3 h-3 shrink-0 text-yellow-500 dark:text-yellow-300" />
          <span>Prereq:</span>
          <span className="font-mono text-zinc-700 dark:text-zinc-300">
            {concept.prerequisites.join(', ')}
          </span>
        </div>
      )}

      {/* Three selectable knowledge assessment options */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-2.5 mt-auto border-t border-zinc-100 dark:border-white/[0.06]">
        <button
          type="button"
          onClick={() => onRate('known')}
          className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-full text-[11px] font-medium border transition-colors ${
            status === 'known'
              ? 'bg-emerald-500 text-zinc-950 border-emerald-500 font-semibold'
              : 'bg-zinc-50 dark:bg-[#101012] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08] hover:border-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-300'
          }`}
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          I know this
        </button>

        <button
          type="button"
          onClick={() => onRate('partial')}
          className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-full text-[11px] font-medium border transition-colors ${
            status === 'partial'
              ? 'bg-yellow-300 text-zinc-950 border-yellow-300 font-semibold shadow-yellow-soft'
              : 'bg-zinc-50 dark:bg-[#101012] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08] hover:border-yellow-400 hover:text-amber-600 dark:hover:text-yellow-300'
          }`}
        >
          <MinusCircle className="w-3.5 h-3.5 shrink-0" />
          Partially understand
        </button>

        <button
          type="button"
          onClick={() => onRate('unknown')}
          className={`inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-full text-[11px] font-medium border transition-colors ${
            status === 'unknown'
              ? 'bg-rose-500 text-white border-rose-500 font-semibold'
              : 'bg-zinc-50 dark:bg-[#101012] text-zinc-600 dark:text-zinc-400 border-zinc-200 dark:border-white/[0.08] hover:border-rose-400 hover:text-rose-600 dark:hover:text-rose-300'
          }`}
        >
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          I don&apos;t know this
        </button>
      </div>
    </div>
  );
};
