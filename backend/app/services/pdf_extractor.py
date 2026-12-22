from __future__ import annotations

from pathlib import Path
from typing import Tuple, Optional

import fitz  # PyMuPDF

from app.config import settings

ALLOWED_EXTENSIONS = {".pdf", ".txt", ".md", ".markdown"}


class FileExtractionError(ValueError):
    """Raised when an uploaded file cannot be parsed into text."""


def extract_text_from_upload(filename: str, content_bytes: bytes) -> Tuple[str, str, Optional[int], bool]:
    """
    Extract UTF-8 text from PDF, TXT, or Markdown uploads.
    Returns (text, file_type, page_count, truncated).
    """
    if not content_bytes:
        raise FileExtractionError("The uploaded file is empty.")

    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(content_bytes) > max_bytes:
        raise FileExtractionError(
            f"File exceeds the {settings.max_upload_mb} MB limit. Please upload a smaller file."
        )

    suffix = Path(filename or "document.txt").suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        raise FileExtractionError(
            "Unsupported file type. Please upload a PDF (.pdf), text (.txt), or Markdown (.md) file."
        )

    page_count: Optional[int] = None

    if suffix == ".pdf":
        try:
            doc = fitz.open(stream=content_bytes, filetype="pdf")
        except Exception as exc:
            raise FileExtractionError(f"Could not open PDF file: {exc}") from exc

        try:
            if doc.needs_pass:
                raise FileExtractionError("Password-protected PDFs are not supported.")
            page_count = doc.page_count
            pages_text = []
            for idx, page in enumerate(doc):
                page_txt = page.get_text("text").strip()
                if page_txt:
                    pages_text.append(page_txt)
                # Keep memory & processing light for large PDFs
                if sum(len(chunk) for chunk in pages_text) > settings.max_input_chars * 1.2:
                    break
            raw_text = "\n\n".join(pages_text)
        finally:
            doc.close()
        file_type = "pdf"
    else:
        try:
            raw_text = content_bytes.decode("utf-8")
        except UnicodeDecodeError:
            raw_text = content_bytes.decode("latin-1", errors="replace")
        file_type = "markdown" if suffix in {".md", ".markdown"} else "text"

    cleaned = raw_text.replace("\r\n", "\n").replace("\r", "\n").strip()
    if len(cleaned) < 20:
        raise FileExtractionError(
            "Not enough readable text was found in this file. Scanned image-only PDFs are not supported."
        )

    truncated = False
    if len(cleaned) > settings.max_input_chars:
        cleaned = cleaned[: settings.max_input_chars]
        truncated = True

    return cleaned, file_type, page_count, truncated
