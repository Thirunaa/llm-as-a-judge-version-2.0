# LLM-as-a-Judge — Dataset Quality Evaluation Platform

A full-stack team tool for evaluating LLM training datasets using LLM-as-a-Judge methodology, based on the research paper [A Survey on LLM-as-a-Judge](https://arxiv.org/abs/2411.15594) (arXiv:2411.15594v6, October 2025).

---

## What It Does

Teams preparing datasets for LLM fine-tuning use this platform to:

1. **Upload instruction documents** from research labs and extract evaluation rubrics using AI
2. **Configure metrics and sub-metrics** with custom judge prompts (AI-assisted)
3. **Run evaluations** in multiple modes — single-model scoring, pairwise A/B, or live multi-model debate
4. **Watch debates in real time** as two models argue about data quality, then see a synthesized verdict
5. **Compute ML metrics** (Precision, Recall, F1, ROC/AUC) on top of LLM judge outputs
6. **Assign human review rounds** with audit trail and inter-annotator agreement
7. **Track LLM costs** and enforce budget guardrails per project

---

## Screenshots / Feature Map

```
┌─────────────────────────────────────────────────────────────────┐
│  Dashboard → Projects → [Project]                               │
│    ├── Documents      Upload instruction PDFs, extract rubrics  │
│    ├── Rubrics        Metric tree + checklist editor            │
│    ├── Models         API keys + model config per provider      │
│    ├── Datasets       Upload CSV/JSONL training data            │
│    ├── Evaluations    Run standard / pairwise / debate / batch  │
│    │   └── [Run]                                                │
│    │       ├── Results      Score table, reasoning              │
│    │       ├── Debate       Live SSE debate stream              │
│    │       ├── Pairwise     A/B comparison view                 │
│    │       └── Metrics      F1, ROC/AUC, confusion matrix       │
│    ├── Review         Human review queue + audit trail          │
│    └── Costs          Budget gauge + cost breakdown timeline    │
└─────────────────────────────────────────────────────────────────┘
```

---

## Quick Start

### Prerequisites

| Tool | Version |
|------|---------|
| Docker Desktop | Latest |
| Node.js | 20+ |
| pnpm | 9+ |

### 1. Clone and configure

```bash
git clone <repo>
cd llm-as-a-judge

cp .env.example .env
# Edit .env — at minimum set NEXTAUTH_SECRET and API_KEY_ENCRYPTION_SECRET
```

### 2. Start infrastructure

```bash
docker compose up -d
```

This starts:
- **PostgreSQL 16** on `localhost:5432`
- **Redis 7** on `localhost:6379`
- **MinIO** on `localhost:9000` (S3-compatible storage), console at `localhost:9001`
- **createbuckets** init service that creates the `llm-judge` bucket automatically

Verify everything is healthy:
```bash
docker compose ps
```

### 3. Install dependencies

```bash
pnpm install
```

### 4. Set up the database

```bash
pnpm db:generate    # Generate Prisma client
pnpm db:migrate     # Run all migrations
```

### 5. Start development

```bash
pnpm dev
```

| Service | URL |
|---------|-----|
| Web app | http://localhost:3000 |
| Worker API / health | http://localhost:3001/health |
| MinIO console | http://localhost:9001 (minioadmin / minioadmin) |

---

## Project Structure

```
llm-as-a-judge/
├── apps/
│   ├── web/                    # Next.js 15 frontend + API routes
│   │   ├── src/app/            # App Router pages and route handlers
│   │   ├── src/components/     # UI components (shadcn/ui based)
│   │   ├── src/lib/            # auth, db, storage, api-client
│   │   └── src/hooks/          # useSSE, useDebateStream, useBudgetGuard
│   └── worker/                 # Fastify background service
│       └── src/
│           ├── server.ts       # Fastify entry point
│           ├── jobs/           # BullMQ queues + workers
│           ├── providers/      # LLM provider adapters (OpenAI, Anthropic, ...)
│           ├── judges/         # Pointwise, pairwise, debate judge logic
│           ├── extraction/     # PDF/DOCX → rubric extraction
│           └── metrics/        # ML metrics, cost tracker
├── packages/
│   ├── db/                     # Prisma schema (27 models) + client singleton
│   └── shared/                 # Zod schemas, constants, provider/model catalog
├── docker-compose.yml
├── turbo.json
├── pnpm-workspace.yaml
└── CLAUDE.md                   # Architecture guide + research paper reference
```

---

## Evaluation Modes

### Standard (Pointwise)
Single model scores each data sample per metric using a judge prompt. Outputs a score (1–5 by default) with step-by-step reasoning generated **before** the score (per paper recommendations).

### Pairwise (A/B Comparison)
Two data samples compared head-to-head. Supports **position swap** — automatically runs (A,B) and (B,A) and flags inconsistencies (position bias mitigation per CLAUDE.md).

### Debate (Live Multi-Model)
Two or more models argue about data quality in alternating rounds. Stream the debate live via SSE in the browser. A synthesizer model produces the final verdict. Supports configurable number of rounds and participant models.

### Batch
High-volume async evaluation with BullMQ. Set `majority@5` (samplingN=5, majorityVoting=true) for reliability-critical evaluations.

---

## Supported LLM Providers

| Provider | Models |
|----------|--------|
| OpenAI | GPT-4o, GPT-4o Mini, GPT-4 Turbo, o1, o3-mini |
| Anthropic | Claude Opus 4.6, Claude Sonnet 4.6, Claude Haiku 4.5 |
| Google | Gemini 2.0 Flash, Gemini 1.5 Pro, Gemini 1.5 Flash |
| Mistral | Mistral Large, Mistral Small |
| Cohere | *(catalog expansion in progress)* |
| Together AI | *(catalog expansion in progress)* |
| Groq | *(catalog expansion in progress)* |

API keys are stored encrypted per project. Add yours under **Project → Models → API Keys**.

---

## Review Checklist

Beyond AI-scored metrics, the review checklist validates cosmetic/structural aspects of data samples:

| Category | Examples |
|----------|---------|
| `naming` | Variable names, function names follow conventions |
| `structure` | File structure matches expected layout |
| `formatting` | Indentation, whitespace, line length |
| `cosmetic` | Comments, docstrings, style consistency |
| `other` | Custom regex-based checks |

Each item has severity: `error` / `warning` / `info`.

---

## ML Metrics

Configure how LLM verdicts map to binary labels (TP/TN/FP/FN) and compute:

- **Precision** = TP / (TP + FP)
- **Recall** = TP / (TP + FN)
- **F1 Score** = 2 × (Precision × Recall) / (Precision + Recall)
- **ROC / AUC** — full curve visualization
- **Confusion Matrix** — interactive heatmap

---

## Human Review

1. Create a **Review Round** on any completed evaluation run
2. Assign to team members
3. Reviewers see LLM verdict + score alongside the data sample
4. Override score, add comment, label complexity (trivial → expert)
5. **Audit trail** records every change (immutable)
6. **Cohen's Kappa** computed across reviewers for inter-annotator agreement

---

## Cost Tracking

Every LLM call logs:
- Input + output tokens
- USD cost (calculated from per-token pricing in model catalog)
- Provider and model ID
- Associated evaluation run

**Budget guardrails**: set a monthly USD limit per project. At the configured alert threshold (default 80%), receive a webhook/email alert. At 100%, BullMQ jobs are auto-paused or auto-stopped.

---

## Adding a New LLM Provider

```bash
# 1. Add to packages/shared/src/index.ts
#    - LLM_PROVIDERS array
#    - LATEST_MODELS catalog with pricing

# 2. Add to packages/db/prisma/schema.prisma
#    - Provider enum value

# 3. Create adapter
touch apps/worker/src/providers/<name>.provider.ts
# Implement ILLMProvider: complete(), stream(), estimateCost()

# 4. Register in apps/worker/src/providers/registry.ts

# 5. Apply migration
pnpm db:migrate
```

---

## Docker Services

| Service | Image | Ports | Credentials |
|---------|-------|-------|-------------|
| postgres | postgres:16-alpine | 5432 | llmjudge / llmjudge |
| redis | redis:7-alpine | 6379 | — |
| minio | minio/minio:latest | 9000, 9001 | minioadmin / minioadmin |

```bash
# Start
docker compose up -d

# Stop
docker compose down

# Wipe data volumes (destructive)
docker compose down -v

# View logs
docker compose logs -f postgres
docker compose logs -f redis
```

---

## Environment Variables

See `.env.example` for all variables. Key ones:

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string |
| `S3_ENDPOINT` | MinIO / S3 endpoint |
| `NEXTAUTH_SECRET` | NextAuth signing secret (generate with `openssl rand -hex 32`) |
| `API_KEY_ENCRYPTION_SECRET` | 64-char hex key for encrypting stored API keys |
| `NEXT_PUBLIC_APP_URL` | Public URL of the web app |

---

## Development Commands

```bash
pnpm dev              # Start all apps in parallel (web + worker)
pnpm build            # Production build
pnpm typecheck        # TypeScript check across all packages
pnpm lint             # ESLint across all packages
pnpm db:generate      # Regenerate Prisma client after schema changes
pnpm db:migrate       # Run pending migrations
pnpm db:studio        # Open Prisma Studio (DB browser)
```

---

## Research Foundation

This platform implements best practices from:

> **"A Survey on LLM-as-a-Judge"**
> arXiv:2411.15594v6 — October 2025

Key findings implemented:
- `majority@5` voting (not mean or best) for reliability
- Reasoning generated **before** score (separate steps)
- Pairwise comparison preferred over pointwise
- Position swap for bias mitigation
- Few-shot examples in every judge prompt
- GPT-4-turbo recommended as primary judge

See [CLAUDE.md](./CLAUDE.md) for the full architectural guide and paper reference.

---

## License

MIT
