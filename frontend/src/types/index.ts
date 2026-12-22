export type DifficultyLevel = 'Beginner' | 'Intermediate' | 'Advanced';

export type TermCategory =
  | 'Technical Term'
  | 'Programming Concept'
  | 'Framework / Library'
  | 'Architecture Pattern'
  | 'Abbreviation'
  | 'Prerequisite Concept';

export type KnowledgeStatus = 'known' | 'partial' | 'unknown';
export type InputType = 'text' | 'code' | 'file';
export type AnalysisMode = 'openai' | 'groq' | 'demo';
export type ThemeMode = 'light' | 'dark' | 'system';

export type NavRoute =
  | 'home'
  | 'analyse'
  | 'roadmap'
  | 'quiz'
  | 'history'
  | 'settings';

export interface HealthResponse {
  status: string;
  app: string;
  version: string;
  openai_configured?: boolean;
  groq_configured: boolean;
  model: string;
  mode: AnalysisMode;
  max_upload_mb: number;
  max_input_chars: number;
}

export interface ExampleItem {
  id: string;
  title: string;
  subtitle: string;
  input_type: InputType;
  domain: string;
  content: string;
}

export interface ExtractFileResponse {
  filename: string;
  file_type: string;
  char_count: number;
  page_count?: number | null;
  truncated: boolean;
  text: string;
}

export interface ConceptItem {
  id: string;
  name: string;
  category: TermCategory;
  domain: string;
  difficulty: DifficultyLevel;
  short_summary: string;
  context_excerpt: string;
  prerequisites: string[];
  related_concepts: string[];
  is_prerequisite_only?: boolean;
}

export interface AnalyseResponse {
  title: string;
  summary: string;
  detected_domain: string;
  mode: AnalysisMode;
  model: string;
  concept_count: number;
  concepts: ConceptItem[];
}

export interface ExplanationResponse {
  concept_name: string;
  level: DifficultyLevel;
  simple_definition: string;
  analogy: string;
  context_explanation: string;
  why_it_matters: string;
  practical_example: string;
  code_example?: string | null;
  code_language?: string | null;
  related_concepts: string[];
  mode: AnalysisMode;
}

export interface RoadmapStep {
  order: number;
  concept_id: string;
  name: string;
  domain: string;
  category: string;
  difficulty: DifficultyLevel;
  status: KnowledgeStatus;
  prerequisites: string[];
  focus_reason: string;
  estimated_minutes: number;
  stage: 'Foundations' | 'Core Concepts' | 'Applied & Advanced';
}

export interface RoadmapResponse {
  session_title: string;
  total_steps: number;
  total_minutes: number;
  summary: string;
  steps: RoadmapStep[];
  mode: AnalysisMode;
}

export interface QuizQuestion {
  id: string;
  concept_id: string;
  concept_name: string;
  difficulty: DifficultyLevel;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

export interface QuizResponse {
  session_title: string;
  questions: QuizQuestion[];
  mode: AnalysisMode;
}

export interface QuizAttempt {
  id: string;
  takenAt: string;
  score: number;
  total: number;
  percentage: number;
  weakConcepts: string[];
  answers: Record<string, number>;
}

export interface LearningSession {
  id: string;
  title: string;
  summary: string;
  detectedDomain: string;
  inputType: InputType;
  sourceName?: string;
  content: string;
  mode: AnalysisMode;
  model: string;
  createdAt: string;
  updatedAt: string;
  concepts: ConceptItem[];
  ratings: Record<string, KnowledgeStatus>;
  explanations: Record<string, ExplanationResponse>; // key: `${conceptId}:${level}`
  roadmap?: RoadmapResponse;
  completedConceptIds: string[];
  quizQuestions?: QuizQuestion[];
  quizAttempts: QuizAttempt[];
}

export interface UserPreferences {
  theme: ThemeMode;
  defaultLevel: DifficultyLevel;
  sidebarCollapsed: boolean;
}
