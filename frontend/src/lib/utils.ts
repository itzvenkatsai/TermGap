import type { DifficultyLevel, KnowledgeStatus, LearningSession } from '../types';

export function computeKnowledgeStats(session: LearningSession | null) {
  if (!session || session.concepts.length === 0) {
    return {
      total: 0,
      known: 0,
      partial: 0,
      unknown: 0,
      rated: 0,
      score: 0,
      gapCount: 0,
    };
  }

  let known = 0;
  let partial = 0;
  let unknown = 0;
  let rated = 0;

  for (const concept of session.concepts) {
    const status: KnowledgeStatus | undefined = session.ratings[concept.id];
    if (status === 'known') {
      known += 1;
      rated += 1;
    } else if (status === 'partial') {
      partial += 1;
      rated += 1;
    } else if (status === 'unknown') {
      unknown += 1;
      rated += 1;
    }
  }

  const total = session.concepts.length;
  // Weighted mastery: known = 1.0, partial = 0.5, unknown/unrated = 0
  const score = total > 0 ? Math.round(((known + partial * 0.5) / total) * 100) : 0;

  return {
    total,
    known,
    partial,
    unknown,
    rated,
    score,
    gapCount: unknown + partial,
  };
}

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Recently';
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function difficultyBadgeClasses(difficulty: DifficultyLevel): string {
  switch (difficulty) {
    case 'Beginner':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/20';
    case 'Intermediate':
      return 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/20';
    case 'Advanced':
      return 'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/20';
  }
}

export function statusLabel(status?: KnowledgeStatus): string {
  if (status === 'known') return 'Known';
  if (status === 'partial') return 'Partial';
  if (status === 'unknown') return 'Gap';
  return 'Unrated';
}

export function uid(prefix = 'sess'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
