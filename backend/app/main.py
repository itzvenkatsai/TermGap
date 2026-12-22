from __future__ import annotations

import logging
from typing import List

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.config import settings
from app.data.examples import EXAMPLES
from app.schemas import (
    AnalyseRequest,
    AnalyseResponse,
    ExampleItem,
    ExplainRequest,
    ExplanationResponse,
    ExtractFileResponse,
    HealthResponse,
    QuizRequest,
    QuizResponse,
    RoadmapRequest,
    RoadmapResponse,
)
from app.services.analyzer import analyse_content
from app.services.explainer import explain_concept
from app.services.groq_client import GroqServiceError
from app.services.pdf_extractor import FileExtractionError, extract_text_from_upload
from app.services.quiz import generate_quiz
from app.services.roadmap import build_roadmap

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Backend API for TermGap — Discover what you don't know.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root() -> dict:
    return {
        "app": settings.app_name,
        "tagline": "Discover what you don't know.",
        "status": "ok",
        "version": settings.app_version,
        "mode": settings.active_mode,
        "model": settings.active_model,
        "health": "/api/health",
        "docs": "/docs",
    }


@app.get("/api/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    return HealthResponse(
        status="ok",
        app=settings.app_name,
        version=settings.app_version,
        openai_configured=settings.openai_configured,
        groq_configured=settings.groq_configured,
        model=settings.active_model,
        mode=settings.active_mode,
        max_upload_mb=settings.max_upload_mb,
        max_input_chars=settings.max_input_chars,
    )


@app.get("/api/examples", response_model=List[ExampleItem])
async def list_examples() -> List[ExampleItem]:
    return EXAMPLES


@app.post("/api/extract-file", response_model=ExtractFileResponse)
async def extract_file(file: UploadFile = File(...)) -> ExtractFileResponse:
    try:
        raw_bytes = await file.read()
        text, file_type, page_count, truncated = extract_text_from_upload(
            filename=file.filename or "upload.txt",
            content_bytes=raw_bytes,
        )
        return ExtractFileResponse(
            filename=file.filename or "upload.txt",
            file_type=file_type,
            char_count=len(text),
            page_count=page_count,
            truncated=truncated,
            text=text,
        )
    except FileExtractionError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to extract file text: {exc}") from exc


@app.post("/api/analyse", response_model=AnalyseResponse)
async def analyse_endpoint(payload: AnalyseRequest) -> AnalyseResponse:
    try:
        return analyse_content(payload)
    except GroqServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Analysis failed: {exc}") from exc


@app.post("/api/explain", response_model=ExplanationResponse)
async def explain_endpoint(payload: ExplainRequest) -> ExplanationResponse:
    try:
        return explain_concept(payload)
    except GroqServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Explanation failed: {exc}") from exc


@app.post("/api/roadmap", response_model=RoadmapResponse)
async def roadmap_endpoint(payload: RoadmapRequest) -> RoadmapResponse:
    try:
        return build_roadmap(payload)
    except GroqServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Roadmap generation failed: {exc}") from exc


@app.post("/api/quiz", response_model=QuizResponse)
async def quiz_endpoint(payload: QuizRequest) -> QuizResponse:
    try:
        return generate_quiz(payload)
    except GroqServiceError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Quiz generation failed: {exc}") from exc
