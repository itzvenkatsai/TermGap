import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  RefreshCw,
  RotateCcw,
  ScanSearch,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { ConceptItem, LearningSession, NavRoute, QuizAttempt } from '../types';
import { difficultyBadgeClasses, formatRelativeDate, uid } from '../lib/utils';
import { EmptyState } from '../components/EmptyState';
import { QuizSkeleton } from '../components/Skeleton';
import { ScoreRing } from '../components/ScoreRing';

interface QuizPageProps {
  activeSession: LearningSession | null;
  loading: boolean;
  error?: string | null;
  onGenerateQuiz: () => void;
  onSaveAttempt: (attempt: QuizAttempt) => void;
  onOpenConcept: (concept: ConceptItem) => void;
  onNavigate: (route: NavRoute) => void;
}

export const QuizPage: React.FC<QuizPageProps> = ({
  activeSession,
  loading,
  error,
  onGenerateQuiz,
  onSaveAttempt,
  onOpenConcept,
  onNavigate,
}) => {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);

  const questions = activeSession?.quizQuestions ?? [];
  const questionKey = questions.map((q) => q.id).join('|');

  useEffect(() => {
    setAnswers({});
    setSubmitted(false);
  }, [activeSession?.id, questionKey]);

  const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
  const allAnswered = questions.length > 0 && answeredCount === questions.length;

  const result = useMemo(() => {
    if (!submitted || questions.length === 0) return null;
    let score = 0;
    const weakSet = new Set<string>();
    for (const q of questions) {
      if (answers[q.id] === q.correct_index) {
        score += 1;
      } else {
        weakSet.add(q.concept_name);
      }
    }
    const percentage = Math.round((score / questions.length) * 100);
    return { score, total: questions.length, percentage, weakConcepts: Array.from(weakSet) };
  }, [submitted, questions, answers]);

  const handleSelect = (questionId: string, optionIndex: number) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleSubmit = () => {
    if (!allAnswered || submitted) return;
    let score = 0;
    const weakSet = new Set<string>();
    for (const q of questions) {
      if (answers[q.id] === q.correct_index) score += 1;
      else weakSet.add(q.concept_name);
    }
    const attempt: QuizAttempt = {
      id: uid('quiz'),
      takenAt: new Date().toISOString(),
      score,
      total: questions.length,
      percentage: Math.round((score / questions.length) * 100),
      weakConcepts: Array.from(weakSet),
      answers: { ...answers },
    };
    setSubmitted(true);
    onSaveAttempt(attempt);
  };

  const handleRetake = () => {
    setAnswers({});
    setSubmitted(false);
  };

  const handleRegenerate = () => {
    setAnswers({});
    setSubmitted(false);
    onGenerateQuiz();
  };

  const openConceptByName = (name: string) => {
    if (!activeSession) return;
    const found = activeSession.concepts.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    if (found) {
      onOpenConcept(found);
    } else {
      onOpenConcept({
        id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        name,
        category: 'Technical Term',
        domain: activeSession.detectedDomain,
        difficulty: 'Intermediate',
        short_summary: `Review ${name} from ${activeSession.title}.`,
        context_excerpt: '',
        prerequisites: [],
        related_concepts: [],
      });
    }
  };

  if (!activeSession) {
    return (
      <EmptyState
        icon={HelpCircle}
        title="No quiz available yet"
        description="Analyse technical content first so TermGap can generate 5 targeted multiple-choice questions based on your knowledge gaps."
        action={
          <button type="button" onClick={() => onNavigate('analyse')} className="btn-primary">
            <ScanSearch className="w-4 h-4" /> Go to Analyse
          </button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
            Quick Quiz
          </h2>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
            Five multiple-choice questions tailored to your knowledge gaps in{' '}
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              {activeSession.title}
            </span>
            .
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {questions.length > 0 && submitted && (
            <button type="button" onClick={handleRetake} className="btn-secondary text-xs">
              <RotateCcw className="w-3.5 h-3.5" /> Retake Quiz
            </button>
          )}
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={loading}
            className={questions.length > 0 ? 'btn-secondary text-xs' : 'btn-primary text-xs'}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {questions.length > 0 ? 'New Questions' : 'Generate Quiz'}
          </button>
        </div>
      </div>

      {loading ? (
        <QuizSkeleton />
      ) : error ? (
        <EmptyState
          variant="error"
          icon={HelpCircle}
          title="Could not generate quiz"
          description={error}
          action={
            <button type="button" onClick={handleRegenerate} className="btn-primary">
              Try again
            </button>
          }
        />
      ) : questions.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="Test your understanding"
          description="Generate 5 focused multiple-choice questions prioritizing the concepts you marked as unfamiliar or partially understood."
          action={
            <button type="button" onClick={handleRegenerate} className="btn-primary">
              <Sparkles className="w-4 h-4" /> Generate 5-Question Quiz
            </button>
          }
        />
      ) : (
        <>
          {/* Final Score Summary */}
          {result && (
            <div className="card-surface card-glow p-5 flex flex-col md:flex-row md:items-center gap-5">
              <ScoreRing score={result.percentage} size={92} label="Quiz" />

              <div className="flex-1 space-y-2">
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  You scored {result.score} out of {result.total} ({result.percentage}%)
                </h3>
                {result.weakConcepts.length === 0 ? (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">
                    Excellent work — you answered every question correctly.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 inline-flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                      Weak concepts identified (click to study):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {result.weakConcepts.map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => openConceptByName(name)}
                          className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/25 transition-colors"
                        >
                          <BookOpen className="w-3 h-3" /> {name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <button type="button" onClick={handleRetake} className="btn-primary text-xs shrink-0">
                <RotateCcw className="w-3.5 h-3.5" /> Retake Quiz
              </button>
            </div>
          )}

          {/* Questions List */}
          <div className="space-y-4">
            {questions.map((q, qIdx) => {
              const selected = answers[q.id];
              const isCorrect = submitted && selected === q.correct_index;
              const isWrong = submitted && selected !== q.correct_index;

              return (
                <div key={q.id} className="card-surface p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold tabular-nums text-amber-600 dark:text-yellow-300">
                          Question {qIdx + 1} of {questions.length}
                        </span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                          {q.concept_name}
                        </span>
                        <span
                          className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${difficultyBadgeClasses(
                            q.difficulty
                          )}`}
                        >
                          {q.difficulty}
                        </span>
                      </div>
                      <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed">
                        {q.question}
                      </h3>
                    </div>

                    {isCorrect && <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />}
                    {isWrong && <XCircle className="w-5 h-5 text-rose-500 shrink-0" />}
                  </div>

                  <div className="space-y-2">
                    {q.options.map((option, optIdx) => {
                      const picked = selected === optIdx;
                      const isRightOption = optIdx === q.correct_index;

                      let cls =
                        'border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#101012] hover:border-yellow-400/50 dark:hover:border-yellow-300/40 text-zinc-700 dark:text-zinc-300';
                      if (!submitted && picked) {
                        cls =
                          'border-yellow-400 bg-yellow-300/15 dark:bg-yellow-300/[0.12] text-zinc-950 dark:text-yellow-100';
                      } else if (submitted && isRightOption) {
                        cls =
                          'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-100';
                      } else if (submitted && picked && !isRightOption) {
                        cls =
                          'border-rose-400 bg-rose-50/70 dark:bg-rose-500/10 text-rose-900 dark:text-rose-100';
                      }

                      return (
                        <button
                          key={optIdx}
                          type="button"
                          disabled={submitted}
                          onClick={() => handleSelect(q.id, optIdx)}
                          className={`w-full text-left rounded-2xl border px-3.5 py-2.5 text-xs sm:text-sm flex items-start gap-3 transition-colors ${cls}`}
                        >
                          <span className="font-mono text-xs font-semibold opacity-70 mt-0.5 shrink-0">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          <span className="leading-relaxed">{option}</span>
                        </button>
                      );
                    })}
                  </div>

                  {submitted && (
                    <div className="rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-3.5 text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                      <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                        Explanation:{' '}
                      </span>
                      {q.explanation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Submit bar */}
          {!submitted && (
            <div className="flex items-center justify-between gap-4 card-surface px-4 py-3">
              <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {answeredCount} of {questions.length} answered
              </span>
              <button
                type="button"
                disabled={!allAnswered}
                onClick={handleSubmit}
                className="btn-primary text-xs"
              >
                Submit Quiz &amp; View Score
              </button>
            </div>
          )}

          {/* Previous Attempts */}
          {activeSession.quizAttempts.length > 0 && (
            <div className="card-surface p-4 space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Attempt History
              </h3>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {activeSession.quizAttempts.slice(0, 5).map((attempt) => (
                  <div
                    key={attempt.id}
                    className="py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {formatRelativeDate(attempt.takenAt)}
                    </span>
                    <span className="tabular-nums font-medium text-zinc-800 dark:text-zinc-200">
                      {attempt.score}/{attempt.total} ({attempt.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
