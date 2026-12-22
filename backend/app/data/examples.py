from __future__ import annotations

from typing import List

from app.schemas import ExampleItem

EXAMPLES: List[ExampleItem] = [
    ExampleItem(
        id="k8s-microservices",
        title="Kubernetes Microservices Guide",
        subtitle="Production deployment architecture, Ingress, mTLS & observability",
        input_type="text",
        domain="Cloud & DevOps",
        content="""# Zero-Downtime Microservices on Kubernetes

Modern backend platforms decompose monoliths into independently deployable microservices orchestrated by Kubernetes. Incoming HTTP traffic terminates TLS at an Ingress Controller (such as Envoy or NGINX), which routes requests to cluster-internal Services backed by ephemeral Pods.

To protect east-west traffic between services, teams deploy a Service Mesh like Istio or Linkerd that injects lightweight sidecar proxies to handle mutual TLS (mTLS), retries, circuit breaking, and traffic shifting for canary deployments.

State resilience relies on readiness and liveness probes, Horizontal Pod Autoscaling (HPA) driven by Prometheus metrics, and idempotent message consumers connected to Kafka. Logs, metrics, and distributed traces are exported using OpenTelemetry (OTel) to correlate latency spikes across async boundaries.

For configuration and secrets, GitOps controllers such as Argo CD reconcile declarative YAML manifests from Git, while External Secrets Operator pulls rotating credentials from HashiCorp Vault rather than storing plain base64 Secrets in etcd.

Key reliability targets are defined using SLIs, SLOs, and error budgets, allowing engineering teams to balance feature velocity with system stability and graceful degradation during partial outages.""",
    ),
    ExampleItem(
        id="fastapi-async-code",
        title="FastAPI Async & DI Pattern",
        subtitle="Python backend snippet with Dependency Injection, Pydantic & caching",
        input_type="code",
        domain="Backend Engineering",
        content="""from contextlib import asynccontextmanager
from typing import Annotated, AsyncGenerator

from fastapi import Depends, FastAPI, HTTPException, Header, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker
import redis.asyncio as redis

DATABASE_URL = "postgresql+asyncpg://user:pass@localhost:5432/app"
engine = create_async_engine(DATABASE_URL, pool_size=10, max_overflow=20)
SessionLocal = async_sessionmaker(engine, expire_on_commit=False)

@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.cache = redis.from_url("redis://localhost:6379", decode_responses=True)
    try:
        yield
    finally:
        await app.state.cache.aclose()
        await engine.dispose()

app = FastAPI(title="Orders Service", lifespan=lifespan)

async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with SessionLocal() as session:
        yield session

async def verify_jwt(authorization: Annotated[str, Header()]) -> dict:
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
    return {"sub": "user_42", "scope": "orders:write"}

class OrderCreate(BaseModel):
    sku: str = Field(min_length=3, max_length=32)
    quantity: int = Field(gt=0, le=100)
    idempotency_key: str

@app.post("/orders", status_code=status.HTTP_201_CREATED)
async def create_order(
    payload: OrderCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    claims: Annotated[dict, Depends(verify_jwt)],
):
    cache_key = f"idem:{payload.idempotency_key}"
    cached = await app.state.cache.get(cache_key)
    if cached:
        return {"status": "duplicate_ignored", "order_id": cached}
    # Persist inside an ACID transaction with connection pooling
    return {"status": "created", "owner": claims["sub"], "sku": payload.sku}""",
    ),
    ExampleItem(
        id="react-rsc",
        title="React Server Components & Hydration",
        subtitle="Frontend rendering architecture, streaming SSR & bundle splitting",
        input_type="text",
        domain="Frontend Engineering",
        content="""# Understanding React Server Components (RSC)

React Server Components shift data-fetching and heavy template logic to the server, shipping zero JavaScript to the client for server-only modules. Unlike traditional Server-Side Rendering (SSR) that generates HTML once and then requires full client-side hydration, RSC streams a serialized React Flight payload over HTTP so the browser can progressively mount interactive Client Components marked with "use client".

Using Suspense boundaries, slow database queries no longer block the Time to First Byte (TTFB) or Largest Contentful Paint (LCP). The server immediately flushes the shell and streams fallback replacements as promises resolve.

To avoid waterfalls and redundant fetches inside a single render pass, teams leverage request memoization alongside route-level code splitting and optimistic UI updates. Proper tree shaking ensures server secrets, ORMs, and Markdown parsers stay completely out of the client bundle.

Because state cannot live in Server Components, shared UI state is hoisted into small Client Component islands, while mutations execute via Server Actions with CSRF protection and cache revalidation.""",
    ),
    ExampleItem(
        id="distributed-cache-readme",
        title="Distributed Cache README",
        subtitle="GitHub README covering consistent hashing, CAP theorem & WAL",
        input_type="text",
        domain="Distributed Systems",
        content="""# FlashKV — Lightweight Distributed Cache

FlashKV is a fault-tolerant, in-memory key-value store designed for sub-millisecond reads at scale. Nodes form a ring using consistent hashing with virtual nodes so adding or removing capacity only remaps K/N keys.

## Architecture Highlights
- **Replication & Consensus:** Leader-follower replication uses the Raft consensus algorithm to survive minority node failures without split-brain writes.
- **Durability:** Mutations append sequentially to a Write-Ahead Log (WAL) with periodic LSM-tree snapshots for crash recovery.
- **Consistency Trade-offs:** Configurable read quorums let operators tune along the CAP theorem spectrum between strong linearizability and eventual consistency.
- **Cache Protection:** Built-in Bloom filters block cache penetration attacks for nonexistent keys, while request coalescing (singleflight) prevents cache stampedes under hot-key expiry.
- **Eviction & Backpressure:** Uses a TinyLFU + LRU hybrid eviction policy and gRPC streaming with flow control to guard against OOM crashes.

## Quick Benchmark
Under a Zipfian workload with 90% reads, FlashKV sustains 180k RPS per node at p99 latency under 1.8 ms.""",
    ),
]
