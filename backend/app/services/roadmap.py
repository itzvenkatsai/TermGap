from __future__ import annotations

import logging
from typing import Dict, List, Set, Tuple

from app.config import settings
from app.schemas import RoadmapConceptInput, RoadmapRequest, RoadmapResponse, RoadmapStep
from app.services.groq_client import GroqServiceError, call_groq_json

logger = logging.getLogger("termgap.roadmap")

DIFFICULTY_WEIGHT: Dict[str, int] = {"Beginner": 1, "Intermediate": 2, "Advanced": 3}
STATUS_WEIGHT: Dict[str, int] = {"unknown": 0, "partial": 1, "known": 2}


def _estimate_minutes(difficulty: str, status: str) -> int:
    base = {"Beginner": 10, "Intermediate": 18, "Advanced": 25}.get(difficulty, 15)
    if status == "partial":
        return max(8, int(base * 0.7))
    return base


def _stage_for(difficulty: str, is_prereq: bool, index: int, total: int) -> str:
    if is_prereq or (difficulty == "Beginner" and index < max(3, int(total * 0.45))):
        return "Foundations"
    if difficulty == "Advanced" or (total >= 4 and index >= int(total * 0.68)):
        return "Applied & Advanced"
    return "Core Concepts"


def _topological_order(concepts: List[RoadmapConceptInput]) -> List[RoadmapConceptInput]:
    """
    Order concepts so prerequisites come before dependents,
    breaking ties by difficulty (fundamentals first) and knowledge gap priority.
    """
    name_to_id: Dict[str, str] = {c.name.strip().lower(): c.id for c in concepts}
    by_id: Dict[str, RoadmapConceptInput] = {c.id: c for c in concepts}

    # Build internal dependency edges
    deps: Dict[str, Set[str]] = {c.id: set() for c in concepts}
    for c in concepts:
        for prereq in c.prerequisites:
            p_key = prereq.strip().lower()
            target_id = name_to_id.get(p_key)
            if not target_id:
                # Fuzzy match substring (e.g., "mTLS" -> "mTLS (Mutual TLS)")
                for k, cid in name_to_id.items():
                    if cid != c.id and (p_key in k or k in p_key) and len(p_key) >= 3:
                        target_id = cid
                        break
            if target_id and target_id != c.id:
                deps[c.id].add(target_id)

    ordered: List[RoadmapConceptInput] = []
    remaining: Set[str] = set(by_id.keys())

    while remaining:
        ready = [
            by_id[cid]
            for cid in remaining
            if not (deps[cid] & remaining)
        ]
        if not ready:
            # Break cycle gracefully by picking easiest remaining concept
            ready = [by_id[cid] for cid in remaining]

        ready.sort(
            key=lambda c: (
                DIFFICULTY_WEIGHT.get(c.difficulty, 2),
                0 if c.category == "Prerequisite Concept" else 1,
                STATUS_WEIGHT.get(c.status, 1),
                c.name.lower(),
            )
        )
        chosen = ready[0]
        ordered.append(chosen)
        remaining.remove(chosen.id)

    return ordered


def _build_base_steps(req: RoadmapRequest) -> Tuple[List[RoadmapStep], int]:
    # Focus on unknown & partial concepts; if user marked all known, include all for review
    gaps = [c for c in req.concepts if c.status in {"unknown", "partial"}]
    target = gaps if gaps else list(req.concepts)
    ordered = _topological_order(target)

    steps: List[RoadmapStep] = []
    total_minutes = 0
    total = len(ordered)

    for idx, concept in enumerate(ordered, start=1):
        est = _estimate_minutes(concept.difficulty, concept.status)
        total_minutes += est
        if concept.status == "unknown":
            reason = f"Marked unfamiliar — essential {concept.difficulty.lower()} building block in {concept.domain}."
        elif concept.status == "partial":
            reason = f"Reinforce partial knowledge to solidify {concept.domain} fluency."
        else:
            reason = f"Quick refresher to keep your {concept.domain} foundation sharp."

        stage = _stage_for(
            concept.difficulty,
            concept.category == "Prerequisite Concept",
            idx - 1,
            total,
        )
        steps.append(
            RoadmapStep(
                order=idx,
                concept_id=concept.id,
                name=concept.name,
                domain=concept.domain,
                category=concept.category,
                difficulty=concept.difficulty,
                status=concept.status,
                prerequisites=concept.prerequisites[:4],
                focus_reason=reason,
                estimated_minutes=est,
                stage=stage,  # type: ignore[arg-type]
            )
        )

    return steps, total_minutes


def build_roadmap(req: RoadmapRequest) -> RoadmapResponse:
    if not req.concepts:
        return RoadmapResponse(
            session_title=req.session_title,
            total_steps=0,
            total_minutes=0,
            summary="No concepts provided yet. Analyse technical content first to generate a roadmap.",
            steps=[],
            mode=settings.active_mode,
        )

    steps, total_minutes = _build_base_steps(req)
    summary = (
        f"Sequenced {len(steps)} concepts from fundamentals to advanced topics "
        f"(~{total_minutes} min total study time)."
    )

    if not settings.ai_configured:
        return RoadmapResponse(
            session_title=req.session_title,
            total_steps=len(steps),
            total_minutes=total_minutes,
            summary=summary + " (Demo Mode — connect Groq in backend/.env for personalized AI coaching notes.)",
            steps=steps,
            mode="demo",
        )

    compact_steps = [
        {
            "concept_id": s.concept_id,
            "name": s.name,
            "difficulty": s.difficulty,
            "status": s.status,
            "prerequisites": s.prerequisites,
        }
        for s in steps
    ]
    system_prompt = (
        "You are TermGap's curriculum architect. Given a dependency-ordered list of concepts "
        "from a learner's knowledge gaps, write a motivating roadmap summary and a crisp, specific "
        "one-sentence learning focus note for each step. Return strictly valid JSON."
    )
    user_prompt = f"""Session: {req.session_title}
Ordered roadmap steps: {compact_steps}

Return JSON with this exact shape:
{{
  "summary": "2 concise sentences explaining why this order works best for closing the user's gaps.",
  "focus_notes": {{
    "<concept_id>": "One crisp sentence explaining what to focus on first for this concept (max 20 words)."
  }}
}}"""

    try:
        data = call_groq_json(system_prompt, user_prompt, temperature=0.25, max_tokens=1400)
        ai_summary = str(data.get("summary", "")).strip()
        if ai_summary:
            summary = ai_summary
        notes = data.get("focus_notes")
        if isinstance(notes, dict):
            for step in steps:
                note = notes.get(step.concept_id)
                if isinstance(note, str) and note.strip():
                    step.focus_reason = note.strip()
        return RoadmapResponse(
            session_title=req.session_title,
            total_steps=len(steps),
            total_minutes=total_minutes,
            summary=summary,
            steps=steps,
            mode=settings.active_mode,
        )
    except GroqServiceError as exc:
        logger.warning("Groq roadmap enrichment failed, falling back to deterministic order: %s", exc)
        return RoadmapResponse(
            session_title=req.session_title,
            total_steps=len(steps),
            total_minutes=total_minutes,
            summary=summary,
            steps=steps,
            mode="demo",
        )
