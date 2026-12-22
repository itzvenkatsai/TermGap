from __future__ import annotations

import logging
from typing import List

from app.config import settings
from app.schemas import QuizConceptInput, QuizQuestion, QuizRequest, QuizResponse
from app.services.groq_client import GroqServiceError, call_groq_json

logger = logging.getLogger("termgap.quiz")


def _select_target_concepts(concepts: List[QuizConceptInput], count: int) -> List[QuizConceptInput]:
    prioritized = sorted(
        concepts,
        key=lambda c: (0 if c.status == "unknown" else 1 if c.status == "partial" else 2, c.difficulty),
    )
    if not prioritized:
        return []
    return prioritized[: max(count, 1)]


def _demo_quiz(req: QuizRequest) -> QuizResponse:
    targets = _select_target_concepts(req.concepts, req.question_count)
    if not targets:
        return QuizResponse(session_title=req.session_title, questions=[], mode="demo")

    questions: List[QuizQuestion] = []
    for i in range(req.question_count):
        concept = targets[i % len(targets)]
        correct_desc = concept.short_summary or f"A core concept used within {concept.domain}."
        # Pick 3 distractors from other concepts if available
        others = [c for c in req.concepts if c.id != concept.id]
        distractors: List[str] = []
        for other in others[i:] + others[:i]:
            text = other.short_summary or f"A separate concern focused on {other.domain}."
            if text != correct_desc and text not in distractors:
                distractors.append(text)
            if len(distractors) == 3:
                break

        fallback_distractors = [
            "A hardware-level CPU register instruction unrelated to application software.",
            "A CSS layout specification strictly for print media pagination.",
            "A manual spreadsheet backup technique used without version control.",
        ]
        while len(distractors) < 3:
            distractors.append(fallback_distractors[len(distractors)])

        # Rotate correct option position across questions so answers vary naturally
        correct_index = (i * 3 + 1) % 4
        options = distractors[:correct_index] + [correct_desc] + distractors[correct_index:]

        questions.append(
            QuizQuestion(
                id=f"q-{i + 1}-{concept.id}",
                concept_id=concept.id,
                concept_name=concept.name,
                difficulty=concept.difficulty,
                question=f"Which statement best describes {concept.name} in the context of {concept.domain}?",
                options=options,
                correct_index=correct_index,
                explanation=(
                    f"{concept.name}: {correct_desc} "
                    "Review this concept in the Learning Workspace for an analogy and code example."
                ),
            )
        )

    return QuizResponse(
        session_title=req.session_title,
        questions=questions,
        mode="demo",
    )


def generate_quiz(req: QuizRequest) -> QuizResponse:
    if not req.concepts:
        return QuizResponse(
            session_title=req.session_title,
            questions=[],
            mode=settings.active_mode,
        )

    if not settings.ai_configured:
        return _demo_quiz(req)

    targets = _select_target_concepts(req.concepts, min(len(req.concepts), 8))
    concept_lines = "\n".join(
        f"- id={c.id} | name={c.name} | domain={c.domain} | difficulty={c.difficulty} | status={c.status} | summary={c.short_summary}"
        for c in targets
    )

    system_prompt = (
        "You are TermGap's assessment engineer. Write clear, practical, scenario-based multiple-choice "
        "questions testing genuine understanding of the user's knowledge gaps (avoid trivial trivia). "
        "Return strictly valid JSON."
    )

    user_prompt = f"""Create exactly {req.question_count} multiple-choice questions targeting these concepts (prioritize status=unknown, then status=partial):
{concept_lines}

Optional source context:
\"\"\"
{req.source_context[:4500]}
\"\"\"

Rules:
1. Exactly 4 plausible options per question.
2. Only ONE option is clearly correct; vary correct_index across 0, 1, 2, 3.
3. Each explanation must teach why the correct answer is right AND briefly note what makes distractors wrong.
4. Set concept_id and concept_name strictly from the list above.

Return JSON with this exact shape:
{{
  "questions": [
    {{
      "concept_id": "exact-id-from-list",
      "concept_name": "Exact Concept Name",
      "difficulty": "Beginner | Intermediate | Advanced",
      "question": "Scenario or conceptual question?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correct_index": 1,
      "explanation": "Clear educational explanation."
    }}
  ]
}}"""

    try:
        data = call_groq_json(system_prompt, user_prompt, temperature=0.35, max_tokens=2400)
    except GroqServiceError as exc:
        logger.error("Groq quiz generation failed: %s", exc)
        raise

    raw_qs = data.get("questions") if isinstance(data.get("questions"), list) else []
    valid_ids = {c.id: c for c in targets}
    questions: List[QuizQuestion] = []

    for idx, q in enumerate(raw_qs[: req.question_count], start=1):
        if not isinstance(q, dict):
            continue
        options = q.get("options")
        if not isinstance(options, list) or len(options) != 4:
            continue
        cid = str(q.get("concept_id", "")).strip()
        fallback_c = targets[(idx - 1) % len(targets)]
        matched = valid_ids.get(cid, fallback_c)
        try:
            correct_idx = int(q.get("correct_index", 0))
            if correct_idx not in {0, 1, 2, 3}:
                correct_idx = 0
        except (TypeError, ValueError):
            correct_idx = 0

        diff = str(q.get("difficulty", matched.difficulty))
        if diff not in {"Beginner", "Intermediate", "Advanced"}:
            diff = matched.difficulty

        questions.append(
            QuizQuestion(
                id=f"q-{idx}-{matched.id}",
                concept_id=matched.id,
                concept_name=str(q.get("concept_name", matched.name)).strip() or matched.name,
                difficulty=diff,  # type: ignore[arg-type]
                question=str(q.get("question", "")).strip(),
                options=[str(o).strip() for o in options],
                correct_index=correct_idx,
                explanation=str(q.get("explanation", "")).strip(),
            )
        )

    if not questions:
        raise GroqServiceError("Groq did not return valid quiz questions. Please retry.")

    return QuizResponse(
        session_title=req.session_title,
        questions=questions,
        mode=settings.active_mode,
    )
