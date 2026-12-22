import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Monitor,
  Moon,
  RefreshCw,
  Server,
  Sun,
  Trash2,
} from 'lucide-react';
import type {
  DifficultyLevel,
  HealthResponse,
  LearningSession,
  ThemeMode,
  UserPreferences,
} from '../types';

interface SettingsPageProps {
  preferences: UserPreferences;
  health: HealthResponse | null;
  sessions: LearningSession[];
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  onRefreshHealth: () => void;
  onClearAllData: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  preferences,
  health,
  sessions,
  onUpdatePreferences,
  onRefreshHealth,
  onClearAllData,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(sessions, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `termgap-history-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-100">
          Settings
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-0.5">
          Configure appearance, learning defaults, backend status, and local data.
        </p>
      </div>

      {/* Appearance */}
      <section className="card-surface p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Appearance</h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Choose between light, dark, or match your system preference.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2.5 max-w-md">
          {(
            [
              { id: 'light', label: 'Light', icon: Sun },
              { id: 'dark', label: 'Dark', icon: Moon },
              { id: 'system', label: 'System', icon: Monitor },
            ] as Array<{ id: ThemeMode; label: string; icon: React.ComponentType<{ className?: string }> }>
          ).map(({ id, label, icon: Icon }) => {
            const active = preferences.theme === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onUpdatePreferences({ theme: id })}
                className={`flex items-center justify-center gap-2 rounded-full border px-3 py-2.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-yellow-300 bg-yellow-300 text-zinc-950 font-semibold shadow-yellow-soft'
                    : 'border-zinc-200 dark:border-white/[0.08] text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-white/[0.05]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Learning Defaults */}
      <section className="card-surface p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Default Explanation Level
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Applied automatically when you open a concept in the Personalized Learning Workspace.
          </p>
        </div>
        <div className="inline-flex rounded-full p-1 bg-zinc-100 dark:bg-white/[0.06] border border-zinc-200 dark:border-white/[0.08]">
          {(['Beginner', 'Intermediate', 'Advanced'] as DifficultyLevel[]).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => onUpdatePreferences({ defaultLevel: lvl })}
              className={`px-4 py-1.5 text-xs font-medium rounded-full transition-colors ${
                preferences.defaultLevel === lvl
                  ? 'bg-yellow-300 text-zinc-950 font-semibold shadow-yellow-soft'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </section>

      {/* Backend & Groq API Status */}
      <section className="card-surface p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Server className="w-4 h-4 text-zinc-500 dark:text-zinc-400" />
            <div>
              <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                FastAPI &amp; AI Provider Connection
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                API keys stay securely inside <code className="font-mono">backend/.env</code>.
              </p>
            </div>
          </div>
          <button type="button" onClick={onRefreshHealth} className="btn-secondary text-xs py-1.5">
            <RefreshCw className="w-3.5 h-3.5" /> Check
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3 space-y-1">
            <span className="text-zinc-500 dark:text-zinc-400">Backend Status</span>
            <p className="font-medium text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
              {health ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Connected (v{health.version})
                </>
              ) : (
                <span className="text-rose-600 dark:text-rose-400">Unreachable (start FastAPI on :8000)</span>
              )}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3 space-y-1">
            <span className="text-zinc-500 dark:text-zinc-400">AI Mode &amp; Model</span>
            <p className="font-mono font-medium text-zinc-900 dark:text-zinc-100">
              {health
                ? `${
                    health.mode === 'openai'
                      ? 'Live OpenAI'
                      : health.mode === 'groq'
                        ? 'Live Groq'
                        : 'Demo Mode'
                  } (${health.model})`
                : '—'}
            </p>
          </div>
        </div>

        {health && health.mode === 'demo' && (
          <div className="rounded-lg border border-amber-200/80 dark:border-amber-500/20 bg-amber-50/60 dark:bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
            <p className="font-semibold">Enable Live AI</p>
            <p className="leading-relaxed">
              Copy <code className="font-mono">backend/.env.example</code> to{' '}
              <code className="font-mono">backend/.env</code>, add your{' '}
              <code className="font-mono">OPENAI_API_KEY</code> or{' '}
              <code className="font-mono">GROQ_API_KEY</code>, and restart the FastAPI server.
            </p>
          </div>
        )}
      </section>

      {/* Local Data Management */}
      <section className="card-surface p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            LocalStorage Data
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {sessions.length} saved session{sessions.length === 1 ? '' : 's'} stored privately on this device.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            disabled={sessions.length === 0}
            className="btn-secondary text-xs"
          >
            <Download className="w-3.5 h-3.5" /> Export History (JSON)
          </button>

          {!confirmClear ? (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={sessions.length === 0}
              className="btn-ghost text-xs text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear All History
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAllData();
                  setConfirmClear(false);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-700"
              >
                Confirm Delete All
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="btn-ghost text-xs"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
