from __future__ import annotations

import os
from pathlib import Path
from typing import List, Literal

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_PATH = BACKEND_DIR / ".env"

# Load backend/.env if present
load_dotenv(dotenv_path=ENV_PATH, override=False)

ActiveMode = Literal["openai", "groq", "demo"]


class Settings:
    def __init__(self) -> None:
        self.app_name: str = "TermGap API"
        self.app_version: str = "1.0.0"

    @property
    def openai_api_key(self) -> str:
        raw = os.getenv("OPENAI_API_KEY", "").strip()
        if raw.lower() in {"", "your_openai_api_key_here", "replace_me"}:
            return ""
        return raw

    @property
    def openai_configured(self) -> bool:
        return bool(self.openai_api_key)

    @property
    def openai_model(self) -> str:
        return os.getenv("OPENAI_MODEL", "gpt-4o-mini").strip() or "gpt-4o-mini"

    @property
    def groq_api_key(self) -> str:
        raw = os.getenv("GROQ_API_KEY", "").strip()
        if raw.lower() in {"", "your_groq_api_key_here", "replace_me"}:
            return ""
        return raw

    @property
    def groq_configured(self) -> bool:
        return bool(self.groq_api_key)

    @property
    def groq_model(self) -> str:
        return os.getenv("GROQ_MODEL", "openai/gpt-oss-120b").strip() or "openai/gpt-oss-120b"

    @property
    def active_mode(self) -> ActiveMode:
        preferred = os.getenv("AI_PROVIDER", "auto").strip().lower()
        if preferred == "openai" and self.openai_configured:
            return "openai"
        if preferred == "groq" and self.groq_configured:
            return "groq"
        if self.openai_configured:
            return "openai"
        if self.groq_configured:
            return "groq"
        return "demo"

    @property
    def ai_configured(self) -> bool:
        return self.active_mode in {"openai", "groq"}

    @property
    def active_model(self) -> str:
        if self.active_mode == "openai":
            return self.openai_model
        if self.active_mode == "groq":
            return self.groq_model
        return "demo-local"

    @property
    def cors_origins(self) -> List[str]:
        raw = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
        return [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]

    @property
    def max_upload_mb(self) -> int:
        try:
            return max(1, min(50, int(os.getenv("MAX_UPLOAD_MB", "10"))))
        except ValueError:
            return 10

    @property
    def max_input_chars(self) -> int:
        try:
            return max(2000, min(60000, int(os.getenv("MAX_INPUT_CHARS", "24000"))))
        except ValueError:
            return 24000


settings = Settings()
