from __future__ import annotations

import logging
import re
from typing import Dict, List, Optional, Set, Tuple

from app.config import settings
from app.schemas import AnalyseRequest, AnalyseResponse, ConceptItem, DifficultyLevel, TermCategory
from app.services.groq_client import GroqServiceError, call_groq_json

logger = logging.getLogger("termgap.analyzer")

VALID_CATEGORIES: Set[str] = {
    "Technical Term",
    "Programming Concept",
    "Framework / Library",
    "Architecture Pattern",
    "Abbreviation",
    "Prerequisite Concept",
}
VALID_DIFFICULTIES: Set[str] = {"Beginner", "Intermediate", "Advanced"}


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return slug or "concept"


def _normalize_category(value: str) -> TermCategory:
    text = (value or "").strip()
    if text in VALID_CATEGORIES:
        return text  # type: ignore[return-value]
    low = text.lower()
    if "abbr" in low or "acronym" in low:
        return "Abbreviation"
    if "framework" in low or "library" in low or "tool" in low:
        return "Framework / Library"
    if "arch" in low or "pattern" in low or "design" in low:
        return "Architecture Pattern"
    if "prereq" in low or "foundat" in low:
        return "Prerequisite Concept"
    if "prog" in low or "lang" in low or "concept" in low:
        return "Programming Concept"
    return "Technical Term"


def _normalize_difficulty(value: str) -> DifficultyLevel:
    low = (value or "").strip().lower()
    if "begin" in low or "easy" in low or "basic" in low:
        return "Beginner"
    if "adv" in low or "hard" in low or "expert" in low:
        return "Advanced"
    return "Intermediate"


def _deduplicate_concepts(raw_concepts: List[ConceptItem]) -> List[ConceptItem]:
    seen_keys: Set[str] = set()
    result: List[ConceptItem] = []
    for item in raw_concepts:
        norm = re.sub(r"[^a-z0-9]", "", item.name.lower())
        if not norm or norm in seen_keys:
            continue
        seen_keys.add(norm)
        # Deduplicate prerequisites & related concepts cleanly
        prereqs = list(dict.fromkeys([p.strip() for p in item.prerequisites if p.strip() and p.strip().lower() != item.name.lower()]))
        related = list(dict.fromkeys([r.strip() for r in item.related_concepts if r.strip() and r.strip().lower() != item.name.lower()]))
        item.id = _slugify(item.name)
        item.prerequisites = prereqs[:5]
        item.related_concepts = related[:5]
        result.append(item)
    return result


# Curated knowledge base for deterministic Demo Mode when GROQ_API_KEY is not set
_DEMO_CATALOG: List[Tuple[List[str], str, TermCategory, str, DifficultyLevel, str, List[str], List[str]]] = [
    (["api", "rest", "http"], "REST / HTTP APIs", "Prerequisite Concept", "Networking", "Beginner", "Request-response web protocol and resource style underpinning modern web services.", [], ["Ingress Controller", "FastAPI", "JWT (JSON Web Token)"]),
    (["container", "docker", "containers", "pod", "pods"], "Containers", "Prerequisite Concept", "Cloud & DevOps", "Beginner", "Lightweight isolated runtime packages bundling code, runtime, and dependencies together.", [], ["Kubernetes", "Sidecar Pattern"]),
    (["python", "asyncio", "async def", "async/await"], "Python Asyncio", "Prerequisite Concept", "Python", "Beginner", "Single-threaded cooperative concurrency using async/await for non-blocking I/O.", [], ["FastAPI", "Async Context Manager", "Async Generator"]),
    (["sql", "postgresql", "postgres"], "SQL Basics", "Prerequisite Concept", "Databases", "Beginner", "Structured query language for modeling and querying relational database tables.", [], ["SQLAlchemy (Async ORM)", "ACID Transactions", "Connection Pooling"]),
    (["kubernetes", "k8s"], "Kubernetes", "Framework / Library", "Cloud & DevOps", "Intermediate", "Container orchestration platform that automates deployment, scaling, and management.", ["Containers", "Networking Basics"], ["Pods", "Ingress Controller", "Horizontal Pod Autoscaling"]),
    (["microservices", "microservice"], "Microservices", "Architecture Pattern", "Architecture", "Intermediate", "Architectural style decomposing an app into small, independently deployable services.", ["REST / HTTP APIs"], ["Service Mesh", "API Gateway", "Circuit Breaking"]),
    (["ingress controller", "ingress"], "Ingress Controller", "Architecture Pattern", "Cloud & DevOps", "Intermediate", "Reverse proxy that manages external HTTP/HTTPS routing into a Kubernetes cluster.", ["HTTP & TLS", "Kubernetes"], ["mTLS", "Reverse Proxy", "TLS Termination"]),
    (["tls termination", "terminates tls", "tls"], "TLS Termination", "Technical Term", "Security", "Intermediate", "Decrypting incoming HTTPS traffic at the edge proxy before forwarding internally.", ["HTTP & TLS"], ["mTLS", "Ingress Controller"]),
    (["mtls", "mutual tls"], "mTLS (Mutual TLS)", "Abbreviation", "Security", "Advanced", "Two-way TLS where both client and server verify each other's cryptographic certificates.", ["TLS Termination", "HTTP & TLS"], ["Service Mesh", "Zero Trust"]),
    (["service mesh", "istio", "linkerd"], "Service Mesh", "Architecture Pattern", "Cloud & DevOps", "Advanced", "Dedicated infrastructure layer managing service-to-service traffic, retries, and security.", ["Microservices", "Sidecar Pattern"], ["mTLS (Mutual TLS)", "Circuit Breaking", "Canary Deployment"]),
    (["sidecar", "sidecar proxies"], "Sidecar Pattern", "Architecture Pattern", "Architecture", "Intermediate", "Helper container deployed alongside an app container to handle cross-cutting concerns.", ["Containers", "Kubernetes"], ["Service Mesh", "OpenTelemetry"]),
    (["circuit breaking", "circuit breaker"], "Circuit Breaking", "Architecture Pattern", "Distributed Systems", "Intermediate", "Resilience pattern that stops calling a failing service to prevent cascading outages.", ["Microservices"], ["Retries & Backoff", "Graceful Degradation"]),
    (["canary deployment", "canary deployments"], "Canary Deployment", "Architecture Pattern", "Cloud & DevOps", "Intermediate", "Gradual rollout exposing a new release to a small fraction of traffic before full launch.", ["CI/CD", "Kubernetes"], ["Service Mesh", "SLI / SLO / Error Budget"]),
    (["readiness", "liveness probes", "liveness"], "Readiness & Liveness Probes", "Technical Term", "Cloud & DevOps", "Beginner", "Health checks telling Kubernetes when a container can serve traffic or should restart.", ["Containers", "Kubernetes"], ["Zero-Downtime Deployment"]),
    (["hpa", "horizontal pod autoscaling"], "Horizontal Pod Autoscaling (HPA)", "Abbreviation", "Cloud & DevOps", "Intermediate", "Automatically scales pod replicas up or down based on CPU, memory, or custom metrics.", ["Kubernetes", "Metrics & Monitoring"], ["Prometheus", "Autoscaling"]),
    (["prometheus"], "Prometheus", "Framework / Library", "Observability", "Intermediate", "Open-source time-series monitoring system for scraping and alerting on infrastructure metrics.", ["Metrics & Monitoring"], ["OpenTelemetry (OTel)", "Horizontal Pod Autoscaling (HPA)"]),
    (["idempotent", "idempotency"], "Idempotency", "Programming Concept", "Distributed Systems", "Intermediate", "Property where repeating the same operation produces the exact same result as running it once.", ["HTTP & TLS"], ["Kafka", "Retries & Backoff"]),
    (["kafka"], "Apache Kafka", "Framework / Library", "Distributed Systems", "Intermediate", "Distributed event streaming platform for high-throughput, durable publish-subscribe messaging.", ["Async Messaging"], ["Idempotency", "Event-Driven Architecture"]),
    (["opentelemetry", "otel"], "OpenTelemetry (OTel)", "Abbreviation", "Observability", "Intermediate", "Vendor-neutral standard for collecting logs, metrics, and distributed traces from applications.", ["Distributed Tracing", "Metrics & Monitoring"], ["Prometheus", "Latency"]),
    (["distributed traces", "distributed tracing"], "Distributed Tracing", "Technical Term", "Observability", "Intermediate", "Technique tracking a single request as it flows across multiple services and async boundaries.", ["Microservices"], ["OpenTelemetry (OTel)", "Latency"]),
    (["gitops", "argo cd"], "GitOps", "Architecture Pattern", "Cloud & DevOps", "Intermediate", "Operational model using Git as the single source of truth for declarative infrastructure.", ["Declarative Configuration", "Containers"], ["Kubernetes", "CI/CD"]),
    (["etcd"], "etcd", "Framework / Library", "Cloud & DevOps", "Advanced", "Strongly consistent distributed key-value store backing Kubernetes cluster state.", ["Key-Value Store", "Consensus Algorithm"], ["Kubernetes", "Raft Consensus"]),
    (["sli", "slo", "error budget"], "SLI / SLO / Error Budget", "Abbreviation", "Reliability", "Intermediate", "Reliability metrics measuring service health, target goals, and allowable downtime.", ["Metrics & Monitoring"], ["Observability", "Graceful Degradation"]),
    (["graceful degradation"], "Graceful Degradation", "Architecture Pattern", "Distributed Systems", "Intermediate", "Designing systems to keep core features running with reduced functionality during partial failures.", ["Microservices"], ["Circuit Breaking", "SLI / SLO / Error Budget"]),
    (["fastapi"], "FastAPI", "Framework / Library", "Backend", "Beginner", "Modern async Python web framework with automatic OpenAPI docs and Pydantic validation.", ["Python Asyncio", "REST / HTTP APIs"], ["Dependency Injection", "Pydantic"]),
    (["dependency injection", "depends("], "Dependency Injection (DI)", "Architecture Pattern", "Software Engineering", "Intermediate", "Design pattern passing required collaborators into functions rather than creating them inside.", ["Functions & Closures"], ["FastAPI", "Testability"]),
    (["pydantic", "basemodel"], "Pydantic", "Framework / Library", "Backend", "Beginner", "Data validation and parsing library leveraging Python type hints at runtime.", ["Python Type Hints"], ["FastAPI", "Schema Validation"]),
    (["asynccontextmanager", "lifespan"], "Async Context Manager", "Programming Concept", "Python", "Intermediate", "Object implementing __aenter__ and __aexit__ to safely acquire and clean up async resources.", ["Python Asyncio"], ["FastAPI", "Connection Pooling"]),
    (["asyncgenerator", "yield"], "Async Generator", "Programming Concept", "Python", "Intermediate", "Asynchronous function yielding values lazily over time using await and async for.", ["Python Asyncio"], ["Dependency Injection (DI)", "Async Context Manager"]),
    (["sqlalchemy", "asyncsession"], "SQLAlchemy (Async ORM)", "Framework / Library", "Databases", "Intermediate", "Python SQL toolkit and ORM supporting non-blocking database sessions and queries.", ["SQL Basics", "Python Asyncio"], ["Connection Pooling", "ACID Transactions"]),
    (["connection pooling", "pool_size"], "Connection Pooling", "Technical Term", "Databases", "Intermediate", "Reusing open database connections across requests to avoid costly TCP/TLS handshakes.", ["SQL Basics"], ["SQLAlchemy (Async ORM)", "ACID Transactions"]),
    (["acid transaction", "acid"], "ACID Transactions", "Abbreviation", "Databases", "Intermediate", "Database guarantees ensuring Atomicity, Consistency, Isolation, and Durability of writes.", ["SQL Basics"], ["Write-Ahead Log (WAL)", "Connection Pooling"]),
    (["redis"], "Redis", "Framework / Library", "Databases", "Beginner", "In-memory key-value data store widely used for low-latency caching and coordination.", ["Key-Value Store"], ["Idempotency", "Cache Stampede"]),
    (["jwt", "verify_jwt", "bearer"], "JWT (JSON Web Token)", "Abbreviation", "Security", "Intermediate", "Compact, digitally signed token format used to transmit verified identity claims over HTTP.", ["HTTP & TLS"], ["OAuth2", "CSRF Protection"]),
    (["react server components", "rsc"], "React Server Components (RSC)", "Framework / Library", "Frontend", "Intermediate", "React architecture rendering non-interactive components strictly on the server with zero client JS.", ["React Fundamentals", "Server-Side Rendering (SSR)"], ["Hydration", "Suspense Boundaries", "Server Actions"]),
    (["ssr", "server-side rendering"], "Server-Side Rendering (SSR)", "Abbreviation", "Frontend", "Intermediate", "Rendering web page HTML on the server per request before sending it to the browser.", ["HTTP & TLS", "React Fundamentals"], ["Hydration", "TTFB", "React Server Components (RSC)"]),
    (["hydration"], "Hydration", "Technical Term", "Frontend", "Intermediate", "Attaching event listeners and interactive client state to server-rendered HTML markup.", ["DOM Basics", "Server-Side Rendering (SSR)"], ["React Server Components (RSC)", "Code Splitting"]),
    (["flight payload", "react flight"], "React Flight Protocol", "Technical Term", "Frontend", "Advanced", "Streaming wire format React uses to serialize Server Component trees over HTTP.", ["Server-Side Rendering (SSR)", "React Server Components (RSC)"], ["Suspense Boundaries"]),
    (["suspense"], "Suspense Boundaries", "Programming Concept", "Frontend", "Intermediate", "Declarative React boundary showing fallback UI while nested async components load.", ["Promises & Async JS"], ["Streaming SSR", "LCP"]),
    (["ttfb", "time to first byte"], "TTFB (Time to First Byte)", "Abbreviation", "Performance", "Beginner", "Latency between a browser's HTTP request and receiving the very first byte of response.", ["HTTP & TLS"], ["LCP", "Server-Side Rendering (SSR)"]),
    (["lcp", "largest contentful paint"], "LCP (Largest Contentful Paint)", "Abbreviation", "Performance", "Beginner", "Core Web Vital measuring how quickly the largest visible element renders on screen.", ["DOM Basics"], ["TTFB (Time to First Byte)", "Code Splitting"]),
    (["memoization"], "Request Memoization", "Programming Concept", "Performance", "Intermediate", "Caching identical function or fetch results within a single render pass to prevent duplicates.", ["Promises & Async JS"], ["Waterfalls", "React Server Components (RSC)"]),
    (["code splitting"], "Code Splitting", "Technical Term", "Frontend", "Intermediate", "Breaking a JavaScript bundle into smaller chunks loaded on demand per route or feature.", ["JavaScript Modules"], ["Tree Shaking", "LCP"]),
    (["tree shaking"], "Tree Shaking", "Technical Term", "Frontend", "Intermediate", "Build-time dead-code elimination that removes unused exports from final JS bundles.", ["JavaScript Modules"], ["Code Splitting"]),
    (["optimistic ui"], "Optimistic UI", "Architecture Pattern", "Frontend", "Intermediate", "Updating the interface immediately before server confirmation, rolling back only on error.", ["Promises & Async JS"], ["Server Actions"]),
    (["server actions"], "Server Actions", "Programming Concept", "Frontend", "Intermediate", "Secure server-side mutation functions invoked directly from React components.", ["React Server Components (RSC)", "HTTP & TLS"], ["CSRF Protection", "Cache Revalidation"]),
    (["csrf"], "CSRF Protection", "Abbreviation", "Security", "Intermediate", "Defense stopping malicious sites from tricking authenticated browsers into sending unwanted requests.", ["HTTP & TLS", "Cookies & Sessions"], ["Server Actions", "JWT (JSON Web Token)"]),
    (["consistent hashing"], "Consistent Hashing", "Architecture Pattern", "Distributed Systems", "Advanced", "Hash ring technique minimizing key remapping when cache or storage nodes join or leave.", ["Hashing Basics", "Key-Value Store"], ["Virtual Nodes", "Distributed Systems"]),
    (["virtual nodes"], "Virtual Nodes", "Technical Term", "Distributed Systems", "Advanced", "Mapping each physical node to multiple ring positions to balance load evenly.", ["Consistent Hashing"], ["Distributed Systems"]),
    (["raft"], "Raft Consensus Algorithm", "Architecture Pattern", "Distributed Systems", "Advanced", "Understandable consensus protocol keeping replicated logs consistent across cluster nodes.", ["Consensus Algorithm", "Replication"], ["Split-Brain", "Write-Ahead Log (WAL)"]),
    (["split-brain", "split brain"], "Split-Brain", "Technical Term", "Distributed Systems", "Advanced", "Failure state where partitioned nodes independently believe they are the active leader.", ["Replication", "Consensus Algorithm"], ["Raft Consensus Algorithm", "Read Quorum"]),
    (["write-ahead log", "wal"], "Write-Ahead Log (WAL)", "Abbreviation", "Databases", "Intermediate", "Append-only disk log recording changes before applying them in memory for crash recovery.", ["Disk I/O & Durability"], ["LSM-Tree", "ACID Transactions"]),
    (["lsm-tree", "lsm tree"], "LSM-Tree", "Abbreviation", "Databases", "Advanced", "Log-Structured Merge-tree optimized for high write throughput using sequential appends and compaction.", ["Write-Ahead Log (WAL)"], ["Bloom Filter"]),
    (["cap theorem"], "CAP Theorem", "Architecture Pattern", "Distributed Systems", "Intermediate", "Trade-off stating distributed stores cannot simultaneously guarantee Consistency, Availability, and Partition tolerance.", ["Distributed Systems"], ["Linearizability", "Eventual Consistency", "Read Quorum"]),
    (["linearizability"], "Linearizability", "Technical Term", "Distributed Systems", "Advanced", "Strongest single-object consistency model making operations appear atomic in real time.", ["CAP Theorem"], ["Eventual Consistency", "Raft Consensus Algorithm"]),
    (["eventual consistency"], "Eventual Consistency", "Technical Term", "Distributed Systems", "Intermediate", "Weak consistency model ensuring all replicas converge once writes stop arriving.", ["CAP Theorem", "Replication"], ["Linearizability", "Read Quorum"]),
    (["bloom filter"], "Bloom Filter", "Programming Concept", "Data Structures", "Intermediate", "Space-efficient probabilistic structure that quickly rules out nonexistent keys with no false negatives.", ["Hashing Basics"], ["Cache Penetration", "LSM-Tree"]),
    (["cache stampede", "singleflight", "request coalescing"], "Cache Stampede & Singleflight", "Architecture Pattern", "Distributed Systems", "Intermediate", "Thundering-herd problem on key expiry solved by coalescing identical concurrent fetches into one.", ["Redis"], ["Bloom Filter", "Eviction Policies"]),
    (["tinylfu", "lru"], "TinyLFU / LRU Eviction", "Abbreviation", "Algorithms", "Advanced", "Cache eviction policies combining recency and frequency estimates to keep hot keys resident.", ["Hashing Basics"], ["Redis", "Cache Stampede & Singleflight"]),
    (["grpc"], "gRPC", "Abbreviation", "Networking", "Intermediate", "High-performance RPC framework using HTTP/2 and Protocol Buffers for typed service calls.", ["HTTP & TLS"], ["Backpressure", "Microservices"]),
    (["backpressure"], "Backpressure", "Technical Term", "Distributed Systems", "Intermediate", "Flow-control mechanism slowing fast producers so downstream consumers don't run out of memory.", ["Async Messaging"], ["gRPC", "OOM"]),
    (["zipfian"], "Zipfian Distribution", "Technical Term", "Systems & Math", "Advanced", "Skewed popularity distribution where a small subset of hot keys receives most traffic.", ["Probability Basics"], ["TinyLFU / LRU Eviction", "Cache Stampede & Singleflight"]),
    (["p99"], "p99 Tail Latency", "Technical Term", "Observability", "Intermediate", "99th-percentile response time capturing the worst experience of the slowest 1% of requests.", ["Metrics & Monitoring"], ["SLI / SLO / Error Budget", "Distributed Tracing"]),
]


def _infer_title(content: str, fallback: Optional[str]) -> str:
    if fallback and fallback.strip():
        return fallback.strip()
    for line in content.splitlines():
        stripped = line.strip().lstrip("#").strip()
        if 4 <= len(stripped) <= 72:
            return stripped
    return "Technical Analysis"


def _demo_analyse(req: AnalyseRequest) -> AnalyseResponse:
    text_lower = req.content.lower()
    matched: List[ConceptItem] = []
    matched_names: Set[str] = set()

    for keywords, name, category, domain, difficulty, summary, prereqs, related in _DEMO_CATALOG:
        matched_kw: Optional[str] = None
        for kw in keywords:
            if kw.isalpha() and len(kw) <= 4:
                if re.search(rf"\b{re.escape(kw)}\b", text_lower):
                    matched_kw = kw
                    break
            elif kw in text_lower:
                matched_kw = kw
                break
        if matched_kw:
            # Pull a brief context excerpt around first match
            pos = text_lower.find(matched_kw)
            excerpt = ""
            if pos != -1:
                start = max(0, pos - 40)
                end = min(len(req.content), pos + len(matched_kw) + 80)
                excerpt = req.content[start:end].replace("\n", " ").strip()
            matched.append(
                ConceptItem(
                    id=_slugify(name),
                    name=name,
                    category=category,
                    domain=domain,
                    difficulty=difficulty,
                    short_summary=summary,
                    context_excerpt=excerpt,
                    prerequisites=prereqs,
                    related_concepts=related,
                    is_prerequisite_only=(category == "Prerequisite Concept"),
                )
            )
            matched_names.add(name)

    # Generic fallback extraction for custom user text that doesn't overlap our demo catalog
    if len(matched) < 5:
        tokens = re.findall(r"\b(?:[A-Z]{2,6}|[A-Z][a-z]+[A-Z][A-Za-z]+|[a-z]+_[a-z]+)\b", req.content)
        stop = {"THE", "AND", "FOR", "WITH", "THIS", "THAT", "FROM", "HTTP", "HTML", "JSON", "README", "TRUE", "FALSE", "NONE"}
        for token in dict.fromkeys(tokens):
            if token.upper() in stop or token in matched_names:
                continue
            is_abbr = token.isupper() and 2 <= len(token) <= 6
            matched.append(
                ConceptItem(
                    id=_slugify(token),
                    name=token,
                    category="Abbreviation" if is_abbr else "Technical Term",
                    domain="Software Engineering",
                    difficulty="Intermediate",
                    short_summary=f"Technical concept referenced directly in the submitted {req.input_type} content.",
                    context_excerpt="",
                    prerequisites=["Core Programming Basics"],
                    related_concepts=[],
                )
            )
            matched_names.add(token)
            if len(matched) >= 12:
                break

    deduped = _deduplicate_concepts(matched)[:18]
    # Primary domain by frequency
    domain_counts: Dict[str, int] = {}
    for c in deduped:
        domain_counts[c.domain] = domain_counts.get(c.domain, 0) + 1
    detected_domain = max(domain_counts, key=domain_counts.get) if domain_counts else "Software Engineering"

    title = _infer_title(req.content, req.title or req.source_name)
    return AnalyseResponse(
        title=title,
        summary=(
            f"Identified {len(deduped)} unique technical concepts across "
            f"{len(domain_counts)} domains in {detected_domain}. "
            "(Running in Demo Mode — add GROQ_API_KEY in backend/.env for live AI extraction.)"
        ),
        detected_domain=detected_domain,
        mode="demo",
        model="demo-local",
        concept_count=len(deduped),
        concepts=deduped,
    )


def analyse_content(req: AnalyseRequest) -> AnalyseResponse:
    content = req.content[: settings.max_input_chars].strip()
    if not settings.ai_configured:
        return _demo_analyse(req)

    system_prompt = (
        "You are TermGap, an expert software engineering educator and technical analyzer. "
        "Your job is to extract the most important, distinct technical concepts from the given "
        "documentation, source code, article, or README so a learner can self-assess their knowledge gaps. "
        "Always return strictly valid JSON with NO markdown wrapper."
    )

    user_prompt = f"""Analyze the following {req.input_type} content and extract 10 to 18 UNIQUE technical concepts.

Cover a balanced mix of:
- Technical Term
- Programming Concept
- Framework / Library
- Architecture Pattern
- Abbreviation
- Prerequisite Concept (include 2-3 essential foundational concepts needed to understand the rest, even if only implied)

Rules:
1. Remove duplicates and merge aliases (e.g., do not emit both "k8s" and "Kubernetes").
2. Keep concept names crisp (1-4 words).
3. Categorize each concept by exact category from: ["Technical Term", "Programming Concept", "Framework / Library", "Architecture Pattern", "Abbreviation", "Prerequisite Concept"].
4. Set domain to a concise engineering domain (e.g. "Cloud & DevOps", "Backend", "Frontend", "Distributed Systems", "Databases", "Security", "Networking", "Observability", "Python", "Algorithms").
5. Set difficulty to one of: "Beginner", "Intermediate", "Advanced".
6. Provide prerequisites (0-3 concise names referencing fundamentals or other concepts in the list) and related_concepts (1-3 names).
7. short_summary must be ONE clear sentence (max 22 words).
8. context_excerpt should be a brief quote or snippet from the text where it appears (max 120 chars), or "" if implied prerequisite.

Return JSON with this exact shape:
{{
  "title": "Concise descriptive title (3-6 words)",
  "summary": "1-2 sentence overview of what this content covers and its technical focus.",
  "detected_domain": "Primary domain name",
  "concepts": [
    {{
      "name": "Concept Name",
      "category": "Technical Term",
      "domain": "Cloud & DevOps",
      "difficulty": "Intermediate",
      "short_summary": "Concise one-sentence summary.",
      "context_excerpt": "brief snippet from input",
      "prerequisites": ["Prerequisite A"],
      "related_concepts": ["Related Concept B"],
      "is_prerequisite_only": false
    }}
  ]
}}

CONTENT:
\"\"\"
{content}
\"\"\""""

    try:
        data = call_groq_json(system_prompt, user_prompt, temperature=0.15, max_tokens=3600)
    except GroqServiceError as exc:
        logger.error("Groq analysis failed: %s", exc)
        raise

    raw_list = data.get("concepts") if isinstance(data.get("concepts"), list) else []
    concepts: List[ConceptItem] = []
    for entry in raw_list:
        if not isinstance(entry, dict):
            continue
        name = str(entry.get("name", "")).strip()
        if not name:
            continue
        concepts.append(
            ConceptItem(
                id=_slugify(name),
                name=name,
                category=_normalize_category(str(entry.get("category", ""))),
                domain=str(entry.get("domain", "Software Engineering")).strip() or "Software Engineering",
                difficulty=_normalize_difficulty(str(entry.get("difficulty", "Intermediate"))),
                short_summary=str(entry.get("short_summary", "")).strip()
                or f"Core concept related to {name}.",
                context_excerpt=str(entry.get("context_excerpt", "")).strip()[:160],
                prerequisites=[str(x) for x in entry.get("prerequisites", []) if isinstance(x, str)]
                if isinstance(entry.get("prerequisites"), list)
                else [],
                related_concepts=[str(x) for x in entry.get("related_concepts", []) if isinstance(x, str)]
                if isinstance(entry.get("related_concepts"), list)
                else [],
                is_prerequisite_only=bool(entry.get("is_prerequisite_only", False)),
            )
        )

    deduped = _deduplicate_concepts(concepts)[:20]
    if not deduped:
        raise GroqServiceError("No technical concepts could be extracted from this input.")

    title = req.title or str(data.get("title", "")).strip() or _infer_title(content, req.source_name)
    return AnalyseResponse(
        title=title[:120],
        summary=str(data.get("summary", "")).strip()
        or f"Extracted {len(deduped)} unique technical concepts from your {req.input_type}.",
        detected_domain=str(data.get("detected_domain", "Software Engineering")).strip()
        or "Software Engineering",
        mode=settings.active_mode,
        model=settings.active_model,
        concept_count=len(deduped),
        concepts=deduped,
    )
