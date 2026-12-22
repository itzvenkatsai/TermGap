import React from 'react';
import {
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Clock,
  GraduationCap,
  ScanSearch,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';
import type { ConceptItem, ExampleItem, LearningSession, NavRoute } from '../types';
import { computeKnowledgeStats } from '../lib/utils';

interface HomePageProps {
  sessions: LearningSession[];
  activeSession: LearningSession | null;
  examples: ExampleItem[];
  onNavigate: (route: NavRoute) => void;
  onOpenSession: (id: string, target?: NavRoute) => void;
  onStartExample: (example: ExampleItem) => void;
  onOpenConcept: (concept: ConceptItem) => void;
}

const MiniRing: React.FC<{ value: number; size?: number }> = ({ value, size = 20 }) => {
  const stroke = 2.6;
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;
  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        className="stroke-zinc-200 dark:stroke-white/[0.12]"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        className="stroke-emerald-400 transition-all duration-500"
      />
    </svg>
  );
};

const toTag = (raw: string) =>
  `#${raw.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 14) || 'tech'}`;

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const COLS = 8;

function buildHeatmapGrid(sessions: LearningSession[]) {
  const counts: Record<string, number> = {};
  for (const s of sessions) {
    const dayKey = new Date(s.updatedAt || s.createdAt).toISOString().slice(0, 10);
    counts[dayKey] = (counts[dayKey] ?? 0) + 1 + Math.min(2, s.quizAttempts.length);
    for (const a of s.quizAttempts) {
      const qKey = new Date(a.takenAt).toISOString().slice(0, 10);
      counts[qKey] = (counts[qKey] ?? 0) + 2;
    }
  }

  const today = new Date();
  const totalDays = COLS * 7;
  const start = new Date(today);
  start.setDate(today.getDate() - (totalDays - 1));
  // Align start to Sunday
  start.setDate(start.getDate() - start.getDay());

  const grid: Array<Array<{ date: string; level: 0 | 1 | 2 | 3 }>> = Array.from(
    { length: 7 },
    () => []
  );

  for (let col = 0; col < COLS; col++) {
    for (let row = 0; row < 7; row++) {
      const d = new Date(start);
      d.setDate(start.getDate() + col * 7 + row);
      const iso = d.toISOString().slice(0, 10);
      const val = counts[iso] ?? 0;
      const level: 0 | 1 | 2 | 3 =
        val >= 4 ? 3 : val >= 2 ? 2 : val >= 1 ? 1 : 0;
      grid[row].push({ date: iso, level });
    }
  }

  const monthLabels: string[] = [];
  for (let col = 0; col < COLS; col += 3) {
    const d = new Date(start);
    d.setDate(start.getDate() + col * 7);
    monthLabels.push(d.toLocaleDateString(undefined, { month: 'short' }));
  }

  return { grid, monthLabels };
}

const HEAT_STYLES: Record<0 | 1 | 2 | 3, string> = {
  0: 'bg-zinc-200/80 dark:bg-[#232327]',
  1: 'bg-yellow-200 dark:bg-[#6E5C16]',
  2: 'bg-yellow-300 dark:bg-[#C7A313]',
  3: 'bg-yellow-400 dark:bg-[#FDE047] dark:shadow-[0_0_12px_rgba(253,224,71,0.5)]',
};

const ThumbBanner: React.FC<{ variant: number; label: string }> = ({ variant, label }) => (
  <div className="relative h-24 rounded-2xl overflow-hidden bg-gradient-to-br from-[#1C1C20] via-[#131316] to-[#0B0B0D] border border-white/[0.06] flex items-end p-3">
    <div
      aria-hidden="true"
      className="absolute inset-0 opacity-70"
      style={{
        backgroundImage:
          variant % 2 === 0
            ? 'radial-gradient(circle at 80% 25%, rgba(253,224,71,0.28), transparent 52%), linear-gradient(125deg, rgba(255,255,255,0.03) 0%, transparent 60%)'
            : 'radial-gradient(circle at 22% 20%, rgba(253,224,71,0.22), transparent 52%), linear-gradient(45deg, rgba(255,255,255,0.04) 0%, transparent 65%)',
      }}
    />
    {/* Crisp subtle schematic bars */}
    <svg
      aria-hidden="true"
      viewBox="0 0 220 70"
      className="absolute right-2 top-2 w-36 h-16 opacity-35 text-yellow-300"
      fill="none"
    >
      <path
        d={
          variant % 2 === 0
            ? 'M0 50 Q40 15 80 38 T160 20 T220 35'
            : 'M0 40 L45 25 L95 48 L150 18 L220 30'
        }
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx={variant % 2 === 0 ? 80 : 95} cy={variant % 2 === 0 ? 38 : 48} r="3.5" fill="currentColor" />
      <circle cx={variant % 2 === 0 ? 160 : 150} cy={variant % 2 === 0 ? 20 : 18} r="3.5" fill="currentColor" />
    </svg>
    <div className="relative z-10 flex items-center justify-between w-full">
      <div className="w-7 h-7 rounded-full bg-black/50 backdrop-blur border border-white/15 flex items-center justify-center">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M4 6h16M11 6v12" stroke="#FDE047" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="17" cy="16" r="3" stroke="#FDE047" strokeWidth="2" />
        </svg>
      </div>
      <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 bg-black/45 px-2 py-0.5 rounded-full border border-white/10">
        {label}
      </span>
    </div>
  </div>
);

export const HomePage: React.FC<HomePageProps> = ({
  sessions,
  activeSession,
  examples,
  onNavigate,
  onOpenSession,
  onStartExample,
  onOpenConcept,
}) => {
  const activeStats = computeKnowledgeStats(activeSession);
  const totalConcepts = sessions.reduce((acc, s) => acc + s.concepts.length, 0);
  const totalGaps = sessions.reduce((acc, s) => acc + computeKnowledgeStats(s).gapCount, 0);
  const totalCompleted = sessions.reduce((acc, s) => acc + s.completedConceptIds.length, 0);
  const allAttempts = sessions.flatMap((s) => s.quizAttempts);
  const avgQuiz =
    allAttempts.length > 0
      ? Math.round(allAttempts.reduce((sum, a) => sum + a.percentage, 0) / allAttempts.length)
      : null;

  const { grid, monthLabels } = buildHeatmapGrid(sessions);

  const roadmapSteps = activeSession?.roadmap?.steps ?? [];
  const trackItems =
    roadmapSteps.length > 0
      ? roadmapSteps.slice(0, 4).map((st, idx) => ({
          order: String(idx + 1).padStart(2, '0'),
          title: st.name,
          meta: `${st.estimated_minutes} min`,
          done: activeSession?.completedConceptIds.includes(st.concept_id) ?? false,
          onClick: () => {
            const matched = activeSession?.concepts.find((c) => c.id === st.concept_id);
            if (matched) onOpenConcept(matched);
            else onNavigate('roadmap');
          },
        }))
      : examples.slice(0, 4).map((ex, idx) => ({
          order: String(idx + 1).padStart(2, '0'),
          title: ex.title,
          meta: ex.domain,
          done: false,
          onClick: () => onStartExample(ex),
        }));

  const trackPct =
    activeSession && roadmapSteps.length > 0
      ? Math.round(
          (roadmapSteps.filter((st) => activeSession.completedConceptIds.includes(st.concept_id))
            .length /
            roadmapSteps.length) *
            100
        )
      : activeStats.score;

  const continueCards =
    sessions.length > 0
      ? sessions.slice(0, 2).map((sess, idx) => {
          const st = computeKnowledgeStats(sess);
          return {
            id: sess.id,
            title: sess.title,
            badge: sess.inputType,
            tags: [
              toTag(sess.detectedDomain),
              toTag(`${st.total}terms`),
              toTag(sess.mode === 'groq' ? 'groq' : sess.mode === 'openai' ? 'openai' : 'demo'),
            ],
            progress: st.score,
            variant: idx,
            onClick: () => onOpenSession(sess.id, 'analyse'),
          };
        })
      : examples.slice(0, 2).map((ex, idx) => ({
          id: ex.id,
          title: ex.title,
          badge: ex.input_type,
          tags: [toTag(ex.domain), '#sample', toTag(ex.input_type)],
          progress: 0,
          variant: idx,
          onClick: () => onStartExample(ex),
        }));

  return (
    <div className="space-y-6">
      {/* Greeting Hero Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-1">
        <div>
          <p className="text-2xl sm:text-[28px] font-light tracking-tight text-zinc-500 dark:text-zinc-400 leading-tight">
            Hi, <span className="text-zinc-900 dark:text-zinc-100 font-normal">Engineer!</span>
          </p>
          <h2 className="text-2xl sm:text-[30px] font-semibold tracking-tight text-zinc-900 dark:text-white leading-tight mt-0.5">
            Welcome back!
          </h2>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('quiz')}
            className="btn-secondary text-xs py-2.5 px-4"
          >
            <Sparkles className="w-3.5 h-3.5 text-yellow-500 dark:text-yellow-300" />
            Quick Quiz
          </button>
          <button
            type="button"
            onClick={() => onNavigate('analyse')}
            className="btn-primary text-xs py-2.5 px-5"
          >
            <ScanSearch className="w-3.5 h-3.5" />
            New Analysis
          </button>
        </div>
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* LEFT COLUMN — Continue Learning */}
        <section className="xl:col-span-4 card-surface card-glow p-5 flex flex-col gap-4">
          <div className="flex items-center gap-3">
            <div className="yellow-icon-badge">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                {sessions.length > 0 ? 'Continue learning' : 'Start analysing'}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {sessions.length > 0 ? 'Your latest sessions' : 'Load sample technical docs'}
              </p>
            </div>
          </div>

          <div className="space-y-3.5 flex-1">
            {continueCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={card.onClick}
                className="w-full text-left rounded-[18px] bg-zinc-50 dark:bg-[#1B1B1F] border border-zinc-200/80 dark:border-white/[0.06] hover:border-yellow-400/50 dark:hover:border-yellow-300/35 p-3 transition-all group flex flex-col gap-3"
              >
                <ThumbBanner variant={card.variant} label={card.badge} />

                <div className="flex items-center gap-1.5 flex-wrap px-0.5">
                  {card.tags.map((tag) => (
                    <span key={tag} className="tag-pill text-[10px] py-0.5 px-2">
                      {tag}
                    </span>
                  ))}
                </div>

                <h4 className="text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-snug px-0.5 line-clamp-2">
                  {card.title}
                </h4>

                <div className="flex items-center justify-between px-0.5 pt-1 border-t border-zinc-200/70 dark:border-white/[0.06]">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-zinc-500 dark:text-zinc-400">Progress:</span>
                    <MiniRing value={card.progress} />
                    <span className="font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {card.progress}%
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-yellow-500 dark:group-hover:text-yellow-300 transition-colors" />
                </div>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate(sessions.length > 0 ? 'history' : 'analyse')}
            className="text-xs font-medium text-amber-600 dark:text-yellow-300 hover:underline self-center pt-1"
          >
            View all
          </button>
        </section>

        {/* RIGHT SIDE — KPI Row + Engagement Heatmap + Track Card */}
        <div className="xl:col-span-8 flex flex-col gap-5">
          {/* Top KPI Pair */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Active Gaps KPI */}
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="card-surface card-glow p-5 text-left hover:border-yellow-400/45 dark:hover:border-yellow-300/35 transition-all flex flex-col justify-between gap-5"
            >
              <div className="flex items-center gap-3">
                <div className="yellow-icon-badge">
                  <Clock className="w-5 h-5" />
                </div>
                <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                  Knowledge gaps in progress
                </span>
              </div>

              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-[42px] font-light leading-none tabular-nums tracking-tight text-zinc-900 dark:text-white">
                    {totalGaps}
                  </div>
                  <div className="flex items-center gap-2 mt-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium">
                      <TrendingUp className="w-3 h-3" />
                      {totalConcepts} detected
                    </span>
                    <span>across {sessions.length} session(s)</span>
                  </div>
                </div>

                <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-[#232328] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center text-xs font-semibold text-zinc-700 dark:text-zinc-200 tabular-nums shrink-0">
                  +{activeStats.gapCount}
                </div>
              </div>
            </button>

            {/* Completed Concepts KPI */}
            <button
              type="button"
              onClick={() => onNavigate('history')}
              className="card-surface card-glow p-5 text-left hover:border-yellow-400/45 dark:hover:border-yellow-300/35 transition-all flex flex-col justify-between gap-5"
            >
              <div className="flex items-center gap-3">
                <div className="yellow-icon-badge">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
                  Completed concepts
                </span>
              </div>

              <div className="flex items-end justify-between gap-4">
                <div>
                  <div className="text-[42px] font-light leading-none tabular-nums tracking-tight text-zinc-900 dark:text-white">
                    {totalCompleted}
                  </div>
                  <div className="flex items-center gap-2 mt-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium">
                      <TrendingUp className="w-3 h-3" />
                      {avgQuiz !== null ? `${avgQuiz}% quiz avg` : 'Ready to quiz'}
                    </span>
                    <span>{allAttempts.length} attempt(s)</span>
                  </div>
                </div>

                <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-[#232328] border border-zinc-200 dark:border-white/[0.08] flex items-center justify-center shrink-0">
                  <MiniRing value={activeStats.score} size={32} />
                </div>
              </div>
            </button>
          </div>

          {/* Bottom Row: Heatmap + Study Track Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 flex-1">
            {/* Learning Engagement Heatmap */}
            <section className="lg:col-span-7 card-surface card-glow p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="yellow-icon-badge">
                    <Target className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Learning engagement
                  </h3>
                </div>

                <div className="flex items-center gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-zinc-300 dark:bg-[#2A2A30]" /> Low
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#6E5C16]" /> Med
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#C7A313]" /> High
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-yellow-300" /> Best
                  </span>
                </div>
              </div>

              <div className="flex-1 flex flex-col justify-center gap-2 overflow-x-auto">
                <div className="space-y-1.5 min-w-[260px]">
                  {grid.map((row, rIdx) => (
                    <div key={DAYS[rIdx]} className="flex items-center gap-2">
                      <span className="w-7 text-[10px] text-zinc-400 dark:text-zinc-500 shrink-0">
                        {DAYS[rIdx]}
                      </span>
                      <div className="grid grid-cols-8 gap-1.5 flex-1">
                        {row.map((cell) => (
                          <div
                            key={cell.date}
                            title={`${cell.date}`}
                            className={`h-6 rounded-md transition-colors ${HEAT_STYLES[cell.level]}`}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pl-9 pt-1 text-[10px] text-zinc-400 dark:text-zinc-500">
                    {monthLabels.map((m, i) => (
                      <span key={`${m}-${i}`}>{m}</span>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Floating Roadmap / Track Module Checklist */}
            <section className="lg:col-span-5 card-surface bg-white dark:bg-[#0E0E10] p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-zinc-200/80 dark:border-white/[0.07]">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {activeSession ? activeSession.title : 'Starter learning tracks'}
                </h3>
                <div className="flex items-center gap-1.5 shrink-0">
                  <MiniRing value={trackPct} size={18} />
                  <span className="text-[11px] font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">
                    {trackPct}%
                  </span>
                </div>
              </div>

              <div className="divide-y divide-zinc-200/70 dark:divide-white/[0.06] flex-1">
                {trackItems.map((item) => (
                  <button
                    key={`${item.order}-${item.title}`}
                    type="button"
                    onClick={item.onClick}
                    className="w-full py-2.5 flex items-center gap-3 text-left hover:bg-zinc-50 dark:hover:bg-white/[0.03] px-1.5 -mx-1.5 rounded-xl transition-colors group"
                  >
                    <span className="text-[11px] font-mono text-zinc-400 dark:text-zinc-500 w-5 shrink-0">
                      {item.order}
                    </span>
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border ${
                        item.done
                          ? 'bg-yellow-300/15 border-yellow-400/40 text-yellow-500 dark:text-yellow-300'
                          : 'bg-zinc-100 dark:bg-white/[0.04] border-zinc-200 dark:border-white/[0.08] text-zinc-400 group-hover:text-yellow-300'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-zinc-800 dark:text-zinc-100 truncate">
                        {item.title}
                      </p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-500 truncate">
                        {item.meta}
                      </p>
                    </div>
                    {item.done ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-500 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Done
                      </span>
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400 group-hover:text-yellow-300 shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
