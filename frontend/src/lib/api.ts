import type {
  AnalyseResponse,
  DifficultyLevel,
  ExampleItem,
  ExplanationResponse,
  ExtractFileResponse,
  HealthResponse,
  InputType,
  KnowledgeStatus,
  QuizResponse,
  RoadmapResponse,
} from '../types';

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const API_BASE = RAW_API_BASE ? `${RAW_API_BASE}/api` : '/api';

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = (await response.json()) as { detail?: string };
      if (data?.detail) {
        message = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      const text = await response.text().catch(() => '');
      if (text) message = text;
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export const api = {
  health: () => requestJson<HealthResponse>('/health'),

  examples: () => requestJson<ExampleItem[]>('/examples'),

  extractFile: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return requestJson<ExtractFileResponse>('/extract-file', {
      method: 'POST',
      body: formData,
    });
  },

  analyse: (payload: {
    content: string;
    input_type: InputType;
    title?: string;
    source_name?: string;
  }) =>
    requestJson<AnalyseResponse>('/analyse', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  explain: (payload: {
    concept_name: string;
    category: string;
    domain: string;
    difficulty: DifficultyLevel;
    level: DifficultyLevel;
    source_context: string;
    related_concepts: string[];
  }) =>
    requestJson<ExplanationResponse>('/explain', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  roadmap: (payload: {
    session_title: string;
    source_context: string;
    concepts: Array<{
      id: string;
      name: string;
      category: string;
      domain: string;
      difficulty: DifficultyLevel;
      short_summary: string;
      prerequisites: string[];
      status: KnowledgeStatus;
    }>;
  }) =>
    requestJson<RoadmapResponse>('/roadmap', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  quiz: (payload: {
    session_title: string;
    source_context: string;
    question_count?: number;
    concepts: Array<{
      id: string;
      name: string;
      domain: string;
      difficulty: DifficultyLevel;
      short_summary: string;
      status: KnowledgeStatus;
    }>;
  }) =>
    requestJson<QuizResponse>('/quiz', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
