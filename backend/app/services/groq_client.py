from __future__ import annotations

import json
import logging
import re
from typing import Any, Dict, List, Optional

import httpx
from groq import Groq

from app.config import settings

logger = logging.getLogger("termgap.llm")


class AIServiceError(RuntimeError):
    """Raised when a live LLM API call fails."""


# Backwards compatibility alias
GroqServiceError = AIServiceError


def _extract_json_block(text: str) -> Dict[str, Any]:
    """Parse JSON from a model response, tolerating markdown fences."""
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
        raise AIServiceError("Expected a JSON object from AI provider.")
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if match:
            try:
                parsed = json.loads(match.group(0))
                if isinstance(parsed, dict):
                    return parsed
            except json.JSONDecodeError:
                pass
        raise AIServiceError("AI provider returned invalid JSON. Please try again.")


def _call_openai_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float,
    max_tokens: int,
) -> Dict[str, Any]:
    url = "https://api.openai.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {settings.openai_api_key}",
        "Content-Type": "application/json",
    }
    payload: Dict[str, Any] = {
        "model": settings.openai_model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": temperature,
        "max_tokens": max_tokens,
        "response_format": {"type": "json_object"},
    }

    try:
        with httpx.Client(timeout=45.0) as client:
            resp = client.post(url, headers=headers, json=payload)
            if resp.status_code == 400 and "response_format" in resp.text:
                payload.pop("response_format", None)
                resp = client.post(url, headers=headers, json=payload)
    except httpx.HTTPError as exc:
        raise AIServiceError(f"OpenAI network error: {exc}") from exc

    if resp.status_code >= 400:
        detail = resp.text
        try:
            err_json = resp.json()
            detail = err_json.get("error", {}).get("message", resp.text)
        except Exception:
            pass
        logger.warning("OpenAI API returned %s: %s", resp.status_code, detail)
        raise AIServiceError(f"OpenAI API error ({resp.status_code}): {detail}")

    data = resp.json()
    choices = data.get("choices") or []
    content: Optional[str] = choices[0].get("message", {}).get("content") if choices else None
    if not content:
        raise AIServiceError("OpenAI returned an empty response.")
    return _extract_json_block(content)


def _call_groq_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float,
    max_tokens: int,
) -> Dict[str, Any]:
    client = Groq(api_key=settings.groq_api_key, timeout=60.0)
    messages: List[Dict[str, str]] = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]

    model_name = settings.groq_model
    effective_max_tokens = max(max_tokens, 6000) if "gpt-oss" in model_name.lower() else max_tokens
    extra_kwargs: Dict[str, Any] = {}
    if "gpt-oss" in model_name.lower():
        extra_kwargs["reasoning_effort"] = "low"

    try:
        completion = client.chat.completions.create(
            model=model_name,
            messages=messages,
            temperature=temperature,
            max_tokens=effective_max_tokens,
            response_format={"type": "json_object"},
            **extra_kwargs,
        )
    except Exception as exc:
        logger.warning("Groq JSON-mode call failed: %s", exc)
        try:
            completion = client.chat.completions.create(
                model=model_name,
                messages=messages,
                temperature=temperature,
                max_tokens=effective_max_tokens,
            )
        except Exception as retry_exc:
            raise AIServiceError(f"Groq API error: {retry_exc}") from retry_exc

    content: Optional[str] = (
        completion.choices[0].message.content if completion.choices else None
    )
    if not content:
        raise AIServiceError("Groq returned an empty response.")
    return _extract_json_block(content)


def call_llm_json(
    system_prompt: str,
    user_prompt: str,
    temperature: float = 0.2,
    max_tokens: int = 3200,
) -> Dict[str, Any]:
    """Invoke the active AI provider (OpenAI or Groq) and return parsed JSON."""
    mode = settings.active_mode
    if mode == "openai":
        return _call_openai_json(system_prompt, user_prompt, temperature, max_tokens)
    if mode == "groq":
        return _call_groq_json(system_prompt, user_prompt, temperature, max_tokens)
    raise AIServiceError("No AI API key is configured in backend/.env.")


# Backwards compatibility alias
call_groq_json = call_llm_json
