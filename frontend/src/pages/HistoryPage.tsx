import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  History,
  ScanSearch,
  Search,
  Trash2,
} from 'lucide-react';
import type { LearningSession, NavRoute } from '../types';
import { computeKnowledgeStats, formatRelativeDate } from '../lib/utils';
import { EmptyState } from '../components/EmptyState';

interface HistoryPageProps {
  sessions: LearningSession[];
  activeSessionId: string | null;
  onOpenSession: (id: string, target?: NavRoute) => void;
  onDeleteSession: (id: string) => void;
  onNavigate: (route: NavRoute) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({
  sessions,
  activeSessionId,
  onOpenSession,
  onDeleteSession,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.detectedDomain.toLowerCase().includes(q) ||
        s.concepts.some((c) => c.name.toLowerCase().includes(q))
    );
  }, [sessions, query]);

  if (sessions.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No saved history yet"
        description="Every analysis, knowledge rating, learning roadmap, completed concept, and quiz score is saved automatically in your browser's LocalStorage."
        action={
          <button type="button" onClick={() => onNavigate('analyse')} className="btn-primary">
            <ScanSearch className="w-4 h-4" /> Start Your First Analysis
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Learning History
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            {sessions.length} saved session{sessions.length === 1 ? '' : 's'} stored locally in this browser.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search sessions or concepts..."
            className="input-field pl-8 py-1.5 text-xs"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No matching sessions"
          description="Try a different keyword or clear your search filter."
          action={
            <button type="button" onClick={() => setQuery('')} className="btn-secondary text-xs">
              Clear search
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((sess) => {
            const st = computeKnowledgeStats(sess);
            const roadmapCount = sess.roadmap?.steps.length ?? 0;
            const completedCount = sess.roadmap
              ? sess.roadmap.steps.filter((step) =>
                  sess.completedConceptIds.includes(step.concept_id)
                ).length
              : sess.completedConceptIds.length;
            const bestQuiz =
              sess.quizAttempts.length > 0
                ? Math.max(...sess.quizAttempts.map((a) => a.percentage))
                : null;
            const isActive = sess.id === activeSessionId;

            return (
              <div
                key={sess.id}
                className={`card-surface p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                  isActive ? 'border-yellow-400/50 dark:border-yellow-300/40 card-glow' : ''
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {sess.title}
                    </h3>
                    {isActive && (
                      <span className="text-[10px] font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full bg-yellow-300 text-zinc-950">
                        Active
                      </span>
                    )}
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                      {sess.detectedDomain}
                    </span>
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      {formatRelativeDate(sess.updatedAt)}
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-zinc-600 dark:text-zinc-400 flex-wrap tabular-nums">
                    <span>
                      Score:{' '}
                      <strong className="text-zinc-900 dark:text-zinc-100">{st.score}%</strong>
                    </span>
                    <span>
                      Concepts: <strong className="text-zinc-900 dark:text-zinc-100">{st.total}</strong>
                    </span>
                    <span className="text-rose-600 dark:text-rose-400">{st.gapCount} gaps</span>
                    <span>
                      Completed:{' '}
                      <strong className="text-zinc-900 dark:text-zinc-100">
                        {roadmapCount > 0 ? `${completedCount}/${roadmapCount}` : completedCount}
                      </strong>
                    </span>
                    <span>
                      Best quiz:{' '}
                      <strong className="text-zinc-900 dark:text-zinc-100">
                        {bestQuiz !== null ? `${bestQuiz}%` : '—'}
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenSession(sess.id, 'analyse')}
                    className="btn-secondary text-xs py-1.5 px-3"
                  >
                    Reopen <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSession(sess.id)}
                    className="btn-ghost text-xs py-1.5 px-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
                    aria-label={`Delete ${sess.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
