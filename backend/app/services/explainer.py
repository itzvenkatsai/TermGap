from __future__ import annotations

import logging
from typing import Optional

from app.config import settings
from app.schemas import ExplainRequest, ExplanationResponse
from app.services.groq_client import GroqServiceError, call_groq_json

logger = logging.getLogger("termgap.explainer")


def _demo_explain(req: ExplainRequest) -> ExplanationResponse:
    name = req.concept_name
    level = req.level
    domain = req.domain

    if level == "Beginner":
        simple_def = (
            f"{name} is a foundational {req.category.lower()} in {domain} that solves a recurring "
            "engineering problem in a predictable, reusable way."
        )
        analogy = (
            f"Think of {name} like a labeled station in a busy restaurant kitchen: instead of every chef "
            "improvising the same step, one clear mechanism handles it reliably so the whole kitchen stays fast."
        )
        why = (
            f"Without understanding {name}, technical docs and architecture discussions in {domain} "
            "quickly feel opaque, making it harder to trace how components fit together."
        )
        practical = (
            f"Start by spotting where {name} sits in the request or data flow of your current snippet, "
            "then verify what input enters it and what guarantee it returns."
        )
        code = (
            f"# Minimal conceptual sketch for {name}\n"
            "def handle_request(payload):\n"
            f"    # Apply {name} responsibility cleanly in one place\n"
            "    validated = validate(payload)\n"
            "    return process(validated)\n"
        )
    elif level == "Intermediate":
        simple_def = (
            f"{name} acts as an explicit contract within {domain} architectures, balancing reliability, "
            "maintainability, and operational clarity across service or module boundaries."
        )
        analogy = (
            f"Imagine an air-traffic controller coordinating planes on shared runways: {name} enforces "
            "rules and timing so independent actors don't collide under load."
        )
        why = (
            f"Production systems lean on {name} to prevent subtle bugs, reduce coupling between teams, "
            "and keep failure modes localized and observable."
        )
        practical = (
            f"In a real service, inspect {name} configuration defaults—timeouts, retries, boundaries, or "
            "resource limits—and test how it behaves when a downstream dependency slows down."
        )
        code = (
            f"# Production-minded pattern illustrating {name}\n"
            "async def execute_with_guard(item, timeout_s=2.0):\n"
            f"    # Enforces clear boundaries typical of {name}\n"
            "    try:\n"
            "        return await run_step(item, timeout=timeout_s)\n"
            "    except TimeoutError:\n"
            "        return fallback_response(item)\n"
        )
    else:
        simple_def = (
            f"At an advanced systems level, {name} governs trade-offs between consistency, latency tail "
            f"(p99), fault isolation, and operational overhead within {domain}."
        )
        analogy = (
            f"{name} operates like a pressure-relief valve inside a hydraulic network: it dynamically "
            "absorbs bursts and shapes failure propagation before structural damage cascades."
        )
        why = (
            f"Under high concurrency or partial partitions, misconfigured {name} behavior is a frequent "
            "root cause of cascading outages, memory bloat, or silent data divergence."
        )
        practical = (
            f"Benchmark {name} under skewed traffic and fault injection. Measure saturation metrics, "
            "p99 latency shifts, and recovery time after abrupt node or network degradation."
        )
        code = (
            f"# Telemetry-instrumented boundary for {name}\n"
            "async def instrumented_op(ctx, payload, metrics):\n"
            "    with metrics.timer('op.latency_ms'):\n"
            f"        # Observe behavior and saturation around {name}\n"
            "        return await dispatch_with_backpressure(ctx, payload)\n"
        )

    snippet = req.source_context.strip()[:220].replace("\n", " ")
    ctx_exp = (
        f"In your submitted material, {name} appears alongside concepts in {domain}: \"{snippet}...\" "
        f"It directly supports the architecture described there."
        if snippet
        else f"Within {domain}, {name} connects your source document's core components and clarifies how responsibilities are separated."
    )

    return ExplanationResponse(
        concept_name=name,
        level=level,
        simple_definition=simple_def,
        analogy=analogy,
        context_explanation=ctx_exp,
        why_it_matters=why,
        practical_example=practical,
        code_example=code,
        code_language="python",
        related_concepts=req.related_concepts[:4],
        mode="demo",
    )


def explain_concept(req: ExplainRequest) -> ExplanationResponse:
    if not settings.ai_configured:
        return _demo_explain(req)

    level_guidance = {
        "Beginner": "Use plain everyday language, avoid unexplained jargon, and keep code examples short and intuitive.",
        "Intermediate": "Assume basic programming experience. Highlight practical trade-offs, integration patterns, and common pitfalls.",
        "Advanced": "Dive into internals, performance/latency characteristics, failure modes, edge cases, and production tuning.",
    }[req.level]

    system_prompt = (
        "You are TermGap's senior engineering mentor. Explain technical concepts clearly, accurately, "
        "and concisely tailored to the user's selected difficulty level and their exact source material. "
        "Return strictly valid JSON with NO markdown fences."
    )

    user_prompt = f"""Explain the concept "{req.concept_name}" ({req.category}, domain: {req.domain}, intrinsic difficulty: {req.difficulty}).
Target explanation level: {req.level}
Guidance: {level_guidance}

Source context where the user encountered it:
\"\"\"
{req.source_context[:6000]}
\"\"\"

Known related concepts: {", ".join(req.related_concepts[:6]) or "None provided"}

Return strictly valid JSON matching this schema:
{{
  "simple_definition": "Clear, crisp definition tailored to {req.level} (2-3 sentences max).",
  "analogy": "A memorable real-world analogy (2 sentences max).",
  "context_explanation": "How this concept specifically applies inside the user's source context above (2-3 sentences).",
  "why_it_matters": "Concrete engineering impact and what breaks or gets harder without it (2 sentences).",
  "practical_example": "A concrete real-world scenario showing it in action (2-3 sentences).",
  "code_example": "Short, idiomatic, runnable-looking code snippet if applicable, otherwise null.",
  "code_language": "python | typescript | bash | yaml | sql | null",
  "related_concepts": ["3 to 5 concise related concept names"]
}}"""

    try:
        data = call_groq_json(system_prompt, user_prompt, temperature=0.3, max_tokens=1800)
    except GroqServiceError as exc:
        logger.error("Groq explain failed: %s", exc)
        raise

    raw_code: Optional[str] = data.get("code_example")
    if isinstance(raw_code, str) and raw_code.strip().lower() in {"", "null", "none", "n/a"}:
        raw_code = None

    raw_lang: Optional[str] = data.get("code_language")
    if isinstance(raw_lang, str) and raw_lang.strip().lower() in {"", "null", "none"}:
        raw_lang = None

    related = (
        [str(x).strip() for x in data.get("related_concepts", []) if isinstance(x, str) and x.strip()][:5]
        if isinstance(data.get("related_concepts"), list)
        else req.related_concepts[:4]
    )

    return ExplanationResponse(
        concept_name=req.concept_name,
        level=req.level,
        simple_definition=str(data.get("simple_definition", "")).strip(),
        analogy=str(data.get("analogy", "")).strip(),
        context_explanation=str(data.get("context_explanation", "")).strip(),
        why_it_matters=str(data.get("why_it_matters", "")).strip(),
        practical_example=str(data.get("practical_example", "")).strip(),
        code_example=raw_code.strip() if isinstance(raw_code, str) else None,
        code_language=(raw_lang or "text") if raw_code else None,
        related_concepts=related,
        mode=settings.active_mode,
    )
