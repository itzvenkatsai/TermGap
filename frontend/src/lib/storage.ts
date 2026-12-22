import type { LearningSession, UserPreferences } from '../types';

const SESSIONS_KEY = 'termgap_sessions_v1';
const ACTIVE_SESSION_KEY = 'termgap_active_session_v1';
const PREFERENCES_KEY = 'termgap_preferences_v1';

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  defaultLevel: 'Beginner',
  sidebarCollapsed: false,
};

export function loadSessions(): LearningSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LearningSession[]) : [];
  } catch {
    return [];
  }
}

export function saveSessions(sessions: LearningSession[]): void {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function loadActiveSessionId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveActiveSessionId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_SESSION_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadPreferences(): UserPreferences {
  try {
    const raw = localStorage.getItem(PREFERENCES_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      theme: parsed.theme === 'light' || parsed.theme === 'system' ? parsed.theme : 'dark',
      defaultLevel:
        parsed.defaultLevel === 'Intermediate' || parsed.defaultLevel === 'Advanced'
          ? parsed.defaultLevel
          : 'Beginner',
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function savePreferences(prefs: UserPreferences): void {
  try {
    localStorage.setItem(PREFERENCES_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function clearAllTermGapData(): void {
  try {
    localStorage.removeItem(SESSIONS_KEY);
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}
