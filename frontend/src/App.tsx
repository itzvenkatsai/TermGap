import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ConceptItem,
  DifficultyLevel,
  ExampleItem,
  HealthResponse,
  InputType,
  KnowledgeStatus,
  LearningSession,
  NavRoute,
  QuizAttempt,
  UserPreferences,
} from './types';
import { api } from './lib/api';
import {
  clearAllTermGapData,
  loadActiveSessionId,
  loadPreferences,
  loadSessions,
  saveActiveSessionId,
  savePreferences,
  saveSessions,
} from './lib/storage';
import { computeKnowledgeStats } from './lib/utils';
import { Layout } from './components/Layout';
import { ConceptDrawer } from './components/ConceptDrawer';
import { ToastProvider, useToast } from './components/Toast';
import { HomePage } from './pages/HomePage';
import { AnalysePage } from './pages/AnalysePage';
import { RoadmapPage } from './pages/RoadmapPage';
import { QuizPage } from './pages/QuizPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';

const FALLBACK_EXAMPLES: ExampleItem[] = [
  {
    id: 'k8s-microservices',
    title: 'Kubernetes Microservices Guide',
    subtitle: 'Ingress, mTLS, service mesh, HPA & OpenTelemetry',
    input_type: 'text',
    domain: 'Cloud & DevOps',
    content:
      'Modern backend platforms decompose monoliths into microservices on Kubernetes. Incoming traffic terminates TLS at an Ingress Controller, while a Service Mesh handles mTLS, retries, circuit breaking, and canary deployments with OpenTelemetry tracing.',
  },
];

const TermGapApp: React.FC = () => {
  const { notify } = useToast();

  const [route, setRoute] = useState<NavRoute>('home');
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadPreferences());
  const [sessions, setSessions] = useState<LearningSession[]>(() => loadSessions());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(() => loadActiveSessionId());

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [examples, setExamples] = useState<ExampleItem[]>(FALLBACK_EXAMPLES);

  // Draft input preserved while switching tabs
  const [draftContent, setDraftContent] = useState('');
  const [draftInputType, setDraftInputType] = useState<InputType>('text');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftSourceName, setDraftSourceName] = useState<string | undefined>(undefined);
  const [inputTabSignal, setInputTabSignal] = useState(0);
  const [conceptsTabSignal, setConceptsTabSignal] = useState(0);

  // Async loading & error states for roadmap / quiz
  const [roadmapLoading, setRoadmapLoading] = useState(false);
  const [roadmapError, setRoadmapError] = useState<string | null>(null);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizError, setQuizError] = useState<string | null>(null);

  // Learning Workspace Drawer
  const [drawerConcept, setDrawerConcept] = useState<ConceptItem | null>(null);
  const [drawerLevel, setDrawerLevel] = useState<DifficultyLevel>(preferences.defaultLevel);
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainError, setExplainError] = useState<string | undefined>(undefined);

  // Apply theme to <html>
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const dark =
        preferences.theme === 'dark' ||
        (preferences.theme === 'system' &&
          window.matchMedia('(prefers-color-scheme: dark)').matches);
      root.classList.toggle('dark', dark);
    };
    apply();
    savePreferences(preferences);

    if (preferences.theme === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [preferences]);

  // Persist sessions & active ID
  useEffect(() => {
    saveSessions(sessions);
  }, [sessions]);

  useEffect(() => {
    saveActiveSessionId(activeSessionId);
  }, [activeSessionId]);

  const refreshHealth = useCallback(async () => {
    try {
      const data = await api.health();
      setHealth(data);
    } catch {
      setHealth(null);
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
    api
      .examples()
      .then((list) => {
        if (list.length > 0) setExamples(list);
      })
      .catch(() => {
        // Keep fallback example
      });
  }, [refreshHealth]);

  const activeSession = useMemo(() => {
    if (!sessions.length) return null;
    if (activeSessionId) {
      const found = sessions.find((s) => s.id === activeSessionId);
      if (found) return found;
    }
    return sessions[0];
  }, [sessions, activeSessionId]);

  const activeStats = computeKnowledgeStats(activeSession);

  const updateActiveSession = useCallback(
    (updater: (session: LearningSession) => LearningSession) => {
      const targetId = activeSession?.id;
      if (!targetId) return;
      setSessions((prev) =>
        prev.map((s) => (s.id === targetId ? updater({ ...s, updatedAt: new Date().toISOString() }) : s))
      );
    },
    [activeSession?.id]
  );

  // Fetch concept explanation (cached per session + concept + level)
  const fetchExplanation = useCallback(
    async (concept: ConceptItem, level: DifficultyLevel, force = false) => {
      if (!activeSession) return;
      const cacheKey = `${concept.id}:${level}`;
      if (!force && activeSession.explanations[cacheKey]) {
        setExplainError(undefined);
        return;
      }
      setExplainLoading(true);
      setExplainError(undefined);
      try {
        const exp = await api.explain({
          concept_name: concept.name,
          category: concept.category,
          domain: concept.domain,
          difficulty: concept.difficulty,
          level,
          source_context: activeSession.content,
          related_concepts: concept.related_concepts,
        });
        setSessions((prev) =>
          prev.map((s) =>
            s.id === activeSession.id
              ? {
                  ...s,
                  updatedAt: new Date().toISOString(),
                  explanations: { ...s.explanations, [cacheKey]: exp },
                }
              : s
          )
        );
      } catch (err) {
        setExplainError(err instanceof Error ? err.message : 'Failed to load explanation.');
      } finally {
        setExplainLoading(false);
      }
    },
    [activeSession]
  );

  const handleOpenConcept = useCallback(
    (concept: ConceptItem) => {
      setDrawerConcept(concept);
      setDrawerLevel(preferences.defaultLevel);
      void fetchExplanation(concept, preferences.defaultLevel);
    },
    [preferences.defaultLevel, fetchExplanation]
  );

  const handleDrawerLevelChange = (level: DifficultyLevel) => {
    setDrawerLevel(level);
    if (drawerConcept) {
      void fetchExplanation(drawerConcept, level);
    }
  };

  const handleSelectRelated = (name: string) => {
    if (!activeSession) return;
    const matched = activeSession.concepts.find(
      (c) => c.name.toLowerCase() === name.toLowerCase()
    );
    const nextConcept: ConceptItem = matched ?? {
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name,
      category: 'Technical Term',
      domain: activeSession.detectedDomain,
      difficulty: 'Intermediate',
      short_summary: `Related concept connected to ${drawerConcept?.name ?? activeSession.title}.`,
      context_excerpt: '',
      prerequisites: [],
      related_concepts: [],
    };
    setDrawerConcept(nextConcept);
    void fetchExplanation(nextConcept, drawerLevel);
  };

  const handleSessionCreated = (session: LearningSession) => {
    setSessions((prev) => [session, ...prev]);
    setActiveSessionId(session.id);
  };

  const handleRateConcept = (conceptId: string, status: KnowledgeStatus) => {
    updateActiveSession((s) => ({
      ...s,
      ratings: { ...s.ratings, [conceptId]: status },
    }));
  };

  const handleBulkRate = (status: KnowledgeStatus) => {
    if (!activeSession) return;
    const unrated = activeSession.concepts.filter((c) => !activeSession.ratings[c.id]);
    if (unrated.length === 0) {
      notify('All concepts are already rated.', { variant: 'info' });
      return;
    }
    updateActiveSession((s) => {
      const nextRatings = { ...s.ratings };
      for (const c of unrated) nextRatings[c.id] = status;
      return { ...s, ratings: nextRatings };
    });
    notify(`Marked ${unrated.length} unrated concept(s) as ${status === 'known' ? 'Known' : 'Gap'}`, {
      variant: 'success',
    });
  };

  const handleToggleComplete = (conceptId: string) => {
    updateActiveSession((s) => {
      const exists = s.completedConceptIds.includes(conceptId);
      const next = exists
        ? s.completedConceptIds.filter((id) => id !== conceptId)
        : [...s.completedConceptIds, conceptId];
      return { ...s, completedConceptIds: next };
    });
  };

  const handleGenerateRoadmap = async () => {
    if (!activeSession) return;
    setRoute('roadmap');
    setRoadmapLoading(true);
    setRoadmapError(null);
    try {
      const res = await api.roadmap({
        session_title: activeSession.title,
        source_context: activeSession.content.slice(0, 6000),
        concepts: activeSession.concepts.map((c) => ({
          id: c.id,
          name: c.name,
          category: c.category,
          domain: c.domain,
          difficulty: c.difficulty,
          short_summary: c.short_summary,
          prerequisites: c.prerequisites,
          status: activeSession.ratings[c.id] ?? 'unknown',
        })),
      });
      updateActiveSession((s) => ({ ...s, roadmap: res }));
      notify('Learning roadmap generated', {
        description: `${res.total_steps} sequenced step(s) (~${res.total_minutes} min)`,
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Roadmap generation failed.';
      setRoadmapError(msg);
      notify('Roadmap failed', { description: msg, variant: 'error' });
    } finally {
      setRoadmapLoading(false);
    }
  };

  const handleGenerateQuiz = async () => {
    if (!activeSession) return;
    setRoute('quiz');
    setQuizLoading(true);
    setQuizError(null);
    try {
      const res = await api.quiz({
        session_title: activeSession.title,
        source_context: activeSession.content.slice(0, 8000),
        question_count: 5,
        concepts: activeSession.concepts.map((c) => ({
          id: c.id,
          name: c.name,
          domain: c.domain,
          difficulty: c.difficulty,
          short_summary: c.short_summary,
          status: activeSession.ratings[c.id] ?? 'unknown',
        })),
      });
      updateActiveSession((s) => ({ ...s, quizQuestions: res.questions }));
      notify('Quick quiz ready', {
        description: `${res.questions.length} questions focused on your knowledge gaps.`,
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Quiz generation failed.';
      setQuizError(msg);
      notify('Quiz generation failed', { description: msg, variant: 'error' });
    } finally {
      setQuizLoading(false);
    }
  };

  const handleSaveQuizAttempt = (attempt: QuizAttempt) => {
    updateActiveSession((s) => ({
      ...s,
      quizAttempts: [attempt, ...s.quizAttempts],
    }));
    notify(`Quiz completed: ${attempt.score}/${attempt.total} (${attempt.percentage}%)`, {
      variant: attempt.percentage >= 70 ? 'success' : 'info',
    });
  };

  const handleOpenSession = (id: string, target: NavRoute = 'analyse') => {
    setActiveSessionId(id);
    if (target === 'analyse') {
      setConceptsTabSignal((n) => n + 1);
    }
    setRoute(target);
  };

  const handleDeleteSession = (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeSessionId === id) {
      setActiveSessionId(null);
    }
    notify('Session deleted', { variant: 'info' });
  };

  const handleStartExample = (example: ExampleItem) => {
    setDraftContent(example.content);
    setDraftInputType(example.input_type);
    setDraftTitle(example.title);
    setDraftSourceName(example.title);
    setInputTabSignal((n) => n + 1);
    setRoute('analyse');
    notify(`Loaded "${example.title}"`, { description: 'Click Analyse Content to begin.' });
  };

  const handleToggleTheme = () => {
    const isDarkNow = document.documentElement.classList.contains('dark');
    setPreferences((p) => ({ ...p, theme: isDarkNow ? 'light' : 'dark' }));
  };

  const handleClearAllData = () => {
    clearAllTermGapData();
    setSessions([]);
    setActiveSessionId(null);
    setDrawerConcept(null);
    notify('All saved history cleared', { variant: 'info' });
  };

  const drawerExplanation =
    drawerConcept && activeSession
      ? activeSession.explanations[`${drawerConcept.id}:${drawerLevel}`]
      : undefined;

  return (
    <Layout
      route={route}
      onNavigate={setRoute}
      collapsed={preferences.sidebarCollapsed}
      onToggleCollapse={() =>
        setPreferences((p) => ({ ...p, sidebarCollapsed: !p.sidebarCollapsed }))
      }
      theme={preferences.theme}
      onToggleTheme={handleToggleTheme}
      health={health}
      activeSessionTitle={activeSession?.title}
      gapCount={activeStats.gapCount}
      onExport={sessions.length > 0 ? () => {
        const blob = new Blob([JSON.stringify(sessions, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `termgap-report-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        notify('Exported learning report', { variant: 'success' });
      } : undefined}
    >
      {route === 'home' && (
        <HomePage
          sessions={sessions}
          activeSession={activeSession}
          examples={examples}
          onNavigate={setRoute}
          onOpenSession={handleOpenSession}
          onStartExample={handleStartExample}
          onOpenConcept={handleOpenConcept}
        />
      )}

      {route === 'analyse' && (
        <AnalysePage
          activeSession={activeSession}
          examples={examples}
          draftContent={draftContent}
          draftInputType={draftInputType}
          draftTitle={draftTitle}
          draftSourceName={draftSourceName}
          initialTabSignal={inputTabSignal}
          initialConceptsTabSignal={conceptsTabSignal}
          onConsumeInputTab={() => setInputTabSignal(0)}
          onConsumeConceptsTab={() => setConceptsTabSignal(0)}
          onDraftChange={(patch) => {
            if (patch.content !== undefined) setDraftContent(patch.content);
            if (patch.inputType !== undefined) setDraftInputType(patch.inputType);
            if (patch.title !== undefined) setDraftTitle(patch.title);
            if ('sourceName' in patch) setDraftSourceName(patch.sourceName);
          }}
          onSessionCreated={handleSessionCreated}
          onRateConcept={handleRateConcept}
          onBulkRate={handleBulkRate}
          onOpenConcept={handleOpenConcept}
          onGenerateRoadmap={() => void handleGenerateRoadmap()}
          onStartQuiz={() => void handleGenerateQuiz()}
        />
      )}

      {route === 'roadmap' && (
        <RoadmapPage
          activeSession={activeSession}
          loading={roadmapLoading}
          error={roadmapError}
          onGenerate={() => void handleGenerateRoadmap()}
          onToggleComplete={handleToggleComplete}
          onOpenConcept={handleOpenConcept}
          onNavigate={setRoute}
        />
      )}

      {route === 'quiz' && (
        <QuizPage
          activeSession={activeSession}
          loading={quizLoading}
          error={quizError}
          onGenerateQuiz={() => void handleGenerateQuiz()}
          onSaveAttempt={handleSaveQuizAttempt}
          onOpenConcept={handleOpenConcept}
          onNavigate={setRoute}
        />
      )}

      {route === 'history' && (
        <HistoryPage
          sessions={sessions}
          activeSessionId={activeSession?.id ?? null}
          onOpenSession={handleOpenSession}
          onDeleteSession={handleDeleteSession}
          onNavigate={setRoute}
        />
      )}

      {route === 'settings' && (
        <SettingsPage
          preferences={preferences}
          health={health}
          sessions={sessions}
          onUpdatePreferences={(patch) => setPreferences((p) => ({ ...p, ...patch }))}
          onRefreshHealth={() => void refreshHealth()}
          onClearAllData={handleClearAllData}
        />
      )}

      <ConceptDrawer
        concept={drawerConcept}
        level={drawerLevel}
        onLevelChange={handleDrawerLevelChange}
        explanation={drawerExplanation}
        loading={explainLoading}
        error={explainError}
        completed={
          drawerConcept && activeSession
            ? activeSession.completedConceptIds.includes(drawerConcept.id)
            : false
        }
        onToggleComplete={() => {
          if (drawerConcept) handleToggleComplete(drawerConcept.id);
        }}
        onRetry={() => {
          if (drawerConcept) void fetchExplanation(drawerConcept, drawerLevel, true);
        }}
        onSelectRelated={handleSelectRelated}
        onClose={() => setDrawerConcept(null)}
      />
    </Layout>
  );
};

export default function App() {
  return (
    <ToastProvider>
      <TermGapApp />
    </ToastProvider>
  );
}
