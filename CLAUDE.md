# LLM-as-a-Judge: Implementation Guide

Based on: "A Survey on LLM-as-a-Judge" (arXiv:2411.15594v6, October 2025)

---

## Application Overview

This is a full-stack team tool for evaluating LLM training datasets using LLM-as-a-Judge methodology.
Teams upload instruction documents, configure rubrics/metrics, run AI-powered evaluations (including
live multi-model debates), and track data quality with ML metrics, human review workflows, and cost guardrails.

---

## Monorepo Structure

```
llm-as-a-judge/
├── apps/
│   ├── web/          # Next.js 15 (App Router) — frontend + API routes
│   └── worker/       # Fastify + BullMQ — background evaluation engine
├── packages/
│   ├── db/           # Shared Prisma schema + client singleton
│   └── shared/       # Shared Zod schemas, constants, types
├── docker-compose.yml
├── turbo.json
└── pnpm-workspace.yaml
```

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15 (App Router), React 19, TypeScript |
| UI | shadcn/ui, Tailwind CSS, Recharts |
| State | TanStack Query v5 (server), Zustand (client) |
| Auth | NextAuth v5 (Auth.js) with Prisma adapter |
| Background jobs | Fastify + BullMQ (Redis-backed queues) |
| Database | PostgreSQL 16 via Prisma ORM |
| Object storage | MinIO (S3-compatible) |
| Real-time | Server-Sent Events (SSE) for debate streaming |
| Monorepo | Turborepo + pnpm workspaces |
| Local infra | Docker Compose (Postgres, Redis, MinIO) |

---

## Environment Setup

### Prerequisites
- Docker Desktop
- Node.js 20+
- pnpm 9+

### Quick Start
```bash
# 1. Copy env
cp .env.example .env

# 2. Start infrastructure
docker compose up -d

# 3. Install dependencies
pnpm install

# 4. Generate Prisma client and run migrations
pnpm db:generate
pnpm db:migrate

# 5. Start development servers
pnpm dev
```

### Local Service URLs
| Service | URL |
|---------|-----|
| Web app | http://localhost:3000 |
| Worker API | http://localhost:3001 |
| MinIO console | http://localhost:9001 |
| PostgreSQL | localhost:5432 |
| Redis | localhost:6379 |

---

## Feature Modules

### 1. Instruction Document Management
- Upload PDF, DOCX, or TXT instruction documents
- AI-powered rubric/metric extraction using structured LLM output
- System prompt configuration per project

### 2. Rubrics & Metrics
- Hierarchical metric tree (parent metrics → sub-metrics)
- Per-metric judge prompts with AI-assisted prompt builder
- Scale types: binary, 1–3, 1–5, 1–10, pairwise
- Review checklist (cosmetic checks: naming, structure, formatting, conventions)

### 3. Model Configuration
- API key vault (encrypted at rest) per project per provider
- Supported providers: OpenAI, Anthropic, Google, Mistral, Cohere, Together, Groq
- Latest model catalog with pricing in `packages/shared/src/index.ts`
- Temperature, max_tokens, top_p configuration per model config

### 4. Evaluation Modes
| Mode | Description |
|------|-------------|
| `standard` | Single-model pointwise scoring per metric |
| `pairwise` | A/B comparison with optional position swap |
| `debate` | Multi-model live debate (SSE-streamed) + verdict |
| `batch` | High-volume async evaluation with BullMQ |

**Debate mode** streams token-by-token via SSE. Models take turns as `advocate_a`, `advocate_b`, with a `judge` synthesizing the final verdict.

**Position bias mitigation**: set `positionSwap: true` on a run to auto-evaluate (A,B) and (B,A), flagging inconsistent verdicts.

**Majority voting**: set `samplingN: 5` + `majorityVoting: true` for `majority@5` sampling (see paper findings below).

### 5. ML Metrics
- Configure TP/TN/FP/FN thresholds from LLM verdict/score output
- Compute: Precision, Recall, F1, ROC/AUC per metric
- Visualize: Confusion matrix, ROC curve, score distribution

### 6. Human Review
- Multi-round review queue assignment to team members
- Side-by-side LLM verdict vs. human verdict
- Task complexity labeling: trivial / easy / medium / hard / expert
- Inter-annotator agreement via Cohen's Kappa
- Immutable audit log on all verdict changes

### 7. Cost Tracking & Guardrails
- Token usage and USD cost tracked per LLM call (`cost_events` table)
- Budget configs per project (monthly limit + alert threshold)
- Auto-pause or auto-stop BullMQ jobs on budget breach
- Per-provider rate limiting via Redis sliding window

---

## Key Implementation Files

| File | Purpose |
|------|---------|
| `packages/db/prisma/schema.prisma` | Full data model — edit this first for any schema change |
| `packages/shared/src/index.ts` | Provider constants, model catalog, all Zod schemas |
| `apps/worker/src/providers/provider.interface.ts` | `ILLMProvider` contract all adapters must implement |
| `apps/worker/src/providers/registry.ts` | Dynamic provider instance factory |
| `apps/worker/src/jobs/queues.ts` | BullMQ queue definitions (extraction, evaluation, debate) |
| `apps/worker/src/server.ts` | Fastify entry point, health check, graceful shutdown |
| `apps/web/src/lib/auth.ts` | NextAuth v5 config with Prisma adapter |

---

## Database Models (27 tables)

**Auth**: User, Account, Session, VerificationToken
**Projects**: Project, ProjectMember, ApiKey
**Instructions**: InstructionDoc, SystemPrompt
**Rubrics**: RubricSet, Metric (self-referential), ReviewChecklist, ChecklistItem
**Models**: ModelConfig
**Data**: Dataset, DataSample
**Evaluation**: EvaluationRun, EvalResult, DebateSession, DebateTurn, PairwiseResult
**ML Metrics**: MlMetricConfig, MlMetricResult
**Review**: ReviewRound, HumanReview, AuditLog
**Cost**: BudgetConfig, CostEvent

---

## Implementation Phases

| Phase | Scope | Status |
|-------|-------|--------|
| 1 | Monorepo scaffold, Docker infra, Prisma schema, provider adapters | ✅ Done |
| 2 | Doc upload, AI rubric extraction, metric tree UI, prompt builder | 🔲 Next |
| 3 | Pairwise eval, debate mode (live SSE), majority@5, position swap | 🔲 Planned |
| 4 | ML metrics: F1, ROC/AUC, confusion matrix, threshold config | 🔲 Planned |
| 5 | Human review rounds, audit trail, Cohen's Kappa | 🔲 Planned |
| 6 | Budget guardrails, cost dashboard, rate limiting | 🔲 Planned |
| 7 | Harness integrations (Harbor, Inspect AI, LM-Eval), adversarial tests | 🔲 Planned |

---

## Research Paper Guidance (arXiv:2411.15594v6)

### Formal Definition
```
E ← P_LLM(x ⊕ C)
```
- `E` = evaluation output
- `P_LLM` = model probability function
- `x` = input data (response(s) to evaluate)
- `C` = context/prompt (criteria, instructions, examples)
- `⊕` = combination operator

Reliability: `R ← f_R(P_LLM, x, C)`

### Evaluation Methods
- **Pairwise > Pointwise** for reliability — avoids absolute scale calibration issues
- Prefer **3-option pairwise** (A / B / tie) as default
- Use **1–5 discrete scale** when pointwise is needed (best balance)

### Prompt Design Rules
- Always include **2–5 few-shot examples** in judge prompts
- **CRITICAL**: Generate reasoning and score in **SEPARATE steps** — simultaneous generation hurts accuracy
- Decompose complex criteria into atomic sub-criteria (BSM / HD-Eval patterns)
- Implementations: G-Eval, DHP, Chain-of-Thought (CoT)

### Reliability
```python
# majority@5 — the ONLY sampling strategy that reliably improves quality
scores = [judge(prompt) for _ in range(5)]
final = majority_vote(scores)
# mean@5 and best@5 do NOT improve reliability — do not use
```

### Model Selection
| Model | Notes |
|-------|-------|
| GPT-4-turbo | Best overall — highest alignment + lowest bias |
| Claude (Anthropic) | Strong alternative for nuanced evaluation |
| Qwen2.5-7B-Instruct | Best open-source; surpasses GPT-3.5 |
| o1 / DeepSeek-R1 | Competitive but NOT consistently better than GPT-4-turbo |

### Position Bias
- GPT-4 favors **first** position; ChatGPT favors **second**
- Mitigation: run (A,B) AND (B,A), mark conflicts as tie

### Bias Types to Audit
| Bias | Mitigation |
|------|-----------|
| Length/Verbosity | Penalize verbosity in rubric |
| Position | Content shuffling (swap A/B) |
| Style | Normalize style; rubric-grounded eval |
| Self-Enhancement | Diverse judge ensemble |
| Authority/Citation | Citation-blind mode |

### Post-Processing
- **Token extraction** (regex): fast, deterministic
- **Logit normalization**: `E[score] = Σ p_i × score_i` — best for ranking, requires logprob API access
- **Constrained decoding**: XGrammar, SGLang for guaranteed format compliance

### Validation Targets
| Metric | Target |
|--------|--------|
| Cohen's Kappa (vs. human) | ≥ 0.6 |
| Position consistency | > 85% |
| Conflict rate | < 15% |

### Do's and Don'ts
**Do:**
- Use pairwise over pointwise when possible
- Decompose criteria into atomic sub-dimensions
- Generate reasoning BEFORE score
- Use majority@5 for high-stakes evaluations
- Include few-shot examples in every judge prompt
- Swap positions and check consistency

**Don't:**
- Generate explanation and score simultaneously
- Use mean@5 or best@5
- Rely on self-validation as primary strategy
- Add weak models to a multi-LLM ensemble
- Use 0–100 scales without calibration examples

---

## Adding a New LLM Provider

1. Add provider name to `LLM_PROVIDERS` in `packages/shared/src/index.ts`
2. Add model entries to `LATEST_MODELS` with pricing
3. Add enum value to Prisma `Provider` enum in `packages/db/prisma/schema.prisma`
4. Create `apps/worker/src/providers/<name>.provider.ts` implementing `ILLMProvider`
5. Register in `apps/worker/src/providers/registry.ts`
6. Run `pnpm db:migrate` to apply schema change

---

## Quick Reference: Recommended Evaluation Stack

```
Judge Model:     GPT-4-turbo (or claude-sonnet-4-6)
Method:          Pairwise with 3-option (A / B / tie)
Prompt:          Few-shot (3–5 examples) + CoT step decomposition
Output:          Structured JSON — reasoning field SEPARATE from verdict field
Post-process:    Token extraction + logit normalization for ranking
Reliability:     majority@5 sampling (samplingN=5, majorityVoting=true)
Bias check:      positionSwap=true on every pairwise run
Validation:      Cohen's Kappa ≥ 0.6 vs. human labels on held-out set
```
