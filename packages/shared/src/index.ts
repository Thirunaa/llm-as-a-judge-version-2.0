import { z } from "zod";

// ─── Provider & Model Constants ───────────────────────────────────────────────

export const LLM_PROVIDERS = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "cohere",
  "together",
  "groq",
] as const;

export type LLMProviderKey = (typeof LLM_PROVIDERS)[number];

export interface ModelMeta {
  id: string;
  name: string;
  contextWindow: number;
  inputPricePer1k: number;
  outputPricePer1k: number;
  releasedAt: string;
}

export const LATEST_MODELS: Record<LLMProviderKey, ModelMeta[]> = {
  openai: [
    {
      id: "gpt-4o",
      name: "GPT-4o",
      contextWindow: 128000,
      inputPricePer1k: 0.005,
      outputPricePer1k: 0.015,
      releasedAt: "2024-05-13",
    },
    {
      id: "gpt-4o-mini",
      name: "GPT-4o Mini",
      contextWindow: 128000,
      inputPricePer1k: 0.00015,
      outputPricePer1k: 0.0006,
      releasedAt: "2024-07-18",
    },
    {
      id: "gpt-4-turbo",
      name: "GPT-4 Turbo",
      contextWindow: 128000,
      inputPricePer1k: 0.01,
      outputPricePer1k: 0.03,
      releasedAt: "2024-04-09",
    },
    {
      id: "o1",
      name: "o1",
      contextWindow: 200000,
      inputPricePer1k: 0.015,
      outputPricePer1k: 0.06,
      releasedAt: "2024-12-05",
    },
    {
      id: "o3-mini",
      name: "o3-mini",
      contextWindow: 200000,
      inputPricePer1k: 0.0011,
      outputPricePer1k: 0.0044,
      releasedAt: "2025-01-31",
    },
  ],
  anthropic: [
    {
      id: "claude-opus-4-6",
      name: "Claude Opus 4.6",
      contextWindow: 200000,
      inputPricePer1k: 0.015,
      outputPricePer1k: 0.075,
      releasedAt: "2025-06-01",
    },
    {
      id: "claude-sonnet-4-6",
      name: "Claude Sonnet 4.6",
      contextWindow: 200000,
      inputPricePer1k: 0.003,
      outputPricePer1k: 0.015,
      releasedAt: "2025-06-01",
    },
    {
      id: "claude-haiku-4-5",
      name: "Claude Haiku 4.5",
      contextWindow: 200000,
      inputPricePer1k: 0.00025,
      outputPricePer1k: 0.00125,
      releasedAt: "2025-03-01",
    },
  ],
  google: [
    {
      id: "gemini-2.0-flash",
      name: "Gemini 2.0 Flash",
      contextWindow: 1048576,
      inputPricePer1k: 0.0001,
      outputPricePer1k: 0.0004,
      releasedAt: "2025-02-05",
    },
    {
      id: "gemini-1.5-pro",
      name: "Gemini 1.5 Pro",
      contextWindow: 2097152,
      inputPricePer1k: 0.00125,
      outputPricePer1k: 0.005,
      releasedAt: "2024-05-24",
    },
    {
      id: "gemini-1.5-flash",
      name: "Gemini 1.5 Flash",
      contextWindow: 1048576,
      inputPricePer1k: 0.000075,
      outputPricePer1k: 0.0003,
      releasedAt: "2024-05-24",
    },
  ],
  mistral: [
    {
      id: "mistral-large-latest",
      name: "Mistral Large",
      contextWindow: 131072,
      inputPricePer1k: 0.002,
      outputPricePer1k: 0.006,
      releasedAt: "2024-11-01",
    },
    {
      id: "mistral-small-latest",
      name: "Mistral Small",
      contextWindow: 131072,
      inputPricePer1k: 0.0002,
      outputPricePer1k: 0.0006,
      releasedAt: "2024-09-01",
    },
  ],
  cohere: [],
  together: [],
  groq: [],
};

// ─── Zod Enums ────────────────────────────────────────────────────────────────

export const EvalMode = z.enum(["standard", "pairwise", "debate", "batch"]);
export type EvalMode = z.infer<typeof EvalMode>;

export const ScaleType = z.enum([
  "binary",
  "discrete_1_3",
  "discrete_1_5",
  "discrete_1_10",
  "pairwise",
]);
export type ScaleType = z.infer<typeof ScaleType>;

export const Provider = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "cohere",
  "together",
  "groq",
]);
export type Provider = z.infer<typeof Provider>;

export const ChecklistCategory = z.enum([
  "naming",
  "structure",
  "formatting",
  "cosmetic",
  "other",
]);
export type ChecklistCategory = z.infer<typeof ChecklistCategory>;

export const ChecklistSeverity = z.enum(["error", "warning", "info"]);
export type ChecklistSeverity = z.infer<typeof ChecklistSeverity>;

export const ComplexityLabel = z.enum([
  "trivial",
  "easy",
  "medium",
  "hard",
  "expert",
]);
export type ComplexityLabel = z.infer<typeof ComplexityLabel>;

export const EvalStatus = z.enum([
  "pending",
  "running",
  "completed",
  "failed",
  "cancelled",
]);
export type EvalStatus = z.infer<typeof EvalStatus>;

export const PairwiseVerdict = z.enum(["A", "B", "tie_good", "tie_bad"]);
export type PairwiseVerdict = z.infer<typeof PairwiseVerdict>;

// ─── API Request Schemas ──────────────────────────────────────────────────────

export const CreateProjectSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  slug: z
    .string()
    .min(1)
    .max(50)
    .regex(/^[a-z0-9-]+$/),
});
export type CreateProjectInput = z.infer<typeof CreateProjectSchema>;

export const CreateDatasetSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
});
export type CreateDatasetInput = z.infer<typeof CreateDatasetSchema>;

export const CreateEvaluationRunSchema = z.object({
  name: z.string().min(1).max(100),
  datasetId: z.string().cuid(),
  rubricSetId: z.string().cuid().optional(),
  modelConfigId: z.string().cuid().optional(),
  instructionDocId: z.string().cuid().optional(),
  systemPromptId: z.string().cuid().optional(),
  checklistId: z.string().cuid().optional(),
  mode: EvalMode.default("standard"),
  samplingN: z.number().int().min(1).max(10).default(1),
  majorityVoting: z.boolean().default(false),
  positionSwap: z.boolean().default(false),
});
export type CreateEvaluationRunInput = z.infer<typeof CreateEvaluationRunSchema>;

export const CreateModelConfigSchema = z.object({
  name: z.string().min(1).max(100),
  provider: Provider,
  modelId: z.string().min(1),
  temperature: z.number().min(0).max(2).default(0),
  maxTokens: z.number().int().min(1).max(32768).default(2048),
  topP: z.number().min(0).max(1).optional(),
  extraParams: z.record(z.unknown()).optional(),
  isDefault: z.boolean().default(false),
});
export type CreateModelConfigInput = z.infer<typeof CreateModelConfigSchema>;

export const CreateRubricSetSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  scaleType: ScaleType.default("discrete_1_5"),
});
export type CreateRubricSetInput = z.infer<typeof CreateRubricSetSchema>;

export const CreateMetricSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  weight: z.number().min(0).max(10).default(1),
  sortOrder: z.number().int().default(0),
  guidanceText: z.string().optional(),
  parentId: z.string().cuid().optional(),
});
export type CreateMetricInput = z.infer<typeof CreateMetricSchema>;

export const ApiKeySchema = z.object({
  provider: Provider,
  key: z.string().min(1),
  label: z.string().max(100).optional(),
});
export type ApiKeyInput = z.infer<typeof ApiKeySchema>;

// ─── Shared Utility Types ─────────────────────────────────────────────────────

export interface PaginationParams {
  page: number;
  pageSize: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: ApiError };
