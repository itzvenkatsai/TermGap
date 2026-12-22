from __future__ import annotations

from typing import List, Literal, Optional

from pydantic import BaseModel, Field

DifficultyLevel = Literal["Beginner", "Intermediate", "Advanced"]
TermCategory = Literal[
    "Technical Term",
    "Programming Concept",
    "Framework / Library",
    "Architecture Pattern",
    "Abbreviation",
    "Prerequisite Concept",
]
KnowledgeStatus = Literal["known", "partial", "unknown"]
InputType = Literal["text", "code", "file"]
AnalysisMode = Literal["openai", "groq", "demo"]


class HealthResponse(BaseModel):
    status: str = "ok"
    app: str
    version: str
    openai_configured: bool = False
    groq_configured: bool = False
    model: str
    mode: AnalysisMode
    max_upload_mb: int
    max_input_chars: int


class ExampleItem(BaseModel):
    id: str
    title: str
    subtitle: str
    input_type: InputType
    domain: str
    content: str


class ExtractFileResponse(BaseModel):
    filename: str
    file_type: str
    char_count: int
    page_count: Optional[int] = None
    truncated: bool = False
    text: str


class ConceptItem(BaseModel):
    id: str
    name: str
    category: TermCategory
    domain: str
    difficulty: DifficultyLevel
    short_summary: str
    context_excerpt: str = ""
    prerequisites: List[str] = Field(default_factory=list)
    related_concepts: List[str] = Field(default_factory=list)
    is_prerequisite_only: bool = False


class AnalyseRequest(BaseModel):
    content: str = Field(..., min_length=20, max_length=60000)
    input_type: InputType = "text"
    title: Optional[str] = Field(default=None, max_length=120)
    source_name: Optional[str] = Field(default=None, max_length=160)


class AnalyseResponse(BaseModel):
    title: str
    summary: str
    detected_domain: str
    mode: AnalysisMode
    model: str
    concept_count: int
    concepts: List[ConceptItem]


class ExplainRequest(BaseModel):
    concept_name: str = Field(..., min_length=1, max_length=120)
    category: str = "Technical Term"
    domain: str = "Software Engineering"
    difficulty: DifficultyLevel = "Intermediate"
    level: DifficultyLevel = "Beginner"
    source_context: str = Field(default="", max_length=16000)
    related_concepts: List[str] = Field(default_factory=list)


class ExplanationResponse(BaseModel):
    concept_name: str
    level: DifficultyLevel
    simple_definition: str
    analogy: str
    context_explanation: str
    why_it_matters: str
    practical_example: str
    code_example: Optional[str] = None
    code_language: Optional[str] = None
    related_concepts: List[str] = Field(default_factory=list)
    mode: AnalysisMode


class RoadmapConceptInput(BaseModel):
    id: str
    name: str
    category: str
    domain: str
    difficulty: DifficultyLevel
    short_summary: str = ""
    prerequisites: List[str] = Field(default_factory=list)
    status: KnowledgeStatus = "unknown"


class RoadmapRequest(BaseModel):
    session_title: str = "Learning Roadmap"
    source_context: str = Field(default="", max_length=8000)
    concepts: List[RoadmapConceptInput]


class RoadmapStep(BaseModel):
    order: int
    concept_id: str
    name: str
    domain: str
    category: str
    difficulty: DifficultyLevel
    status: KnowledgeStatus
    prerequisites: List[str] = Field(default_factory=list)
    focus_reason: str
    estimated_minutes: int
    stage: Literal["Foundations", "Core Concepts", "Applied & Advanced"]


class RoadmapResponse(BaseModel):
    session_title: str
    total_steps: int
    total_minutes: int
    summary: str
    steps: List[RoadmapStep]
    mode: AnalysisMode


class QuizConceptInput(BaseModel):
    id: str
    name: str
    domain: str
    difficulty: DifficultyLevel
    short_summary: str = ""
    status: KnowledgeStatus = "unknown"


class QuizRequest(BaseModel):
    session_title: str = "TermGap Quiz"
    source_context: str = Field(default="", max_length=12000)
    concepts: List[QuizConceptInput]
    question_count: int = Field(default=5, ge=3, le=10)


class QuizQuestion(BaseModel):
    id: str
    concept_id: str
    concept_name: str
    difficulty: DifficultyLevel
    question: str
    options: List[str] = Field(..., min_length=4, max_length=4)
    correct_index: int = Field(..., ge=0, le=3)
    explanation: str


class QuizResponse(BaseModel):
    session_title: str
    questions: List[QuizQuestion]
    mode: AnalysisMode
