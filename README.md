# TermGap

**Discover what you don't know.**

TermGap helps software engineers and students identify unfamiliar technical concepts from documentation, source code, technical articles, and GitHub README files, then generates personalized explanations, dependency-ordered learning roadmaps, and targeted quizzes.

## Stack
- **Frontend:** React + Vite + TypeScript + Tailwind CSS + Lucide Icons + LocalStorage
- **Backend:** Python FastAPI + Groq API + PyMuPDF (`pymupdf`)

## Quick Start

### 1. Backend (FastAPI)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Add your OPENAI_API_KEY or GROQ_API_KEY inside backend/.env (optional: runs in Demo Mode without either)
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

Open http://127.0.0.1:5173 in your browser.
