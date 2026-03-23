import { Queue } from "bullmq";
import IORedis from "ioredis";

const redisUrl = process.env.REDIS_URL ?? "redis://localhost:6379";

// Standalone Redis client for health checks / direct use
export const redisConnection = new IORedis(redisUrl, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

// BullMQ uses its own internal ioredis — pass plain connection options
// to avoid version-mismatch type errors between our ioredis and BullMQ's ioredis.
const url = new URL(redisUrl);
const bullConnection = {
  host: url.hostname,
  port: parseInt(url.port || "6379", 10),
  password: url.password || undefined,
  maxRetriesPerRequest: null as unknown as number,
  enableReadyCheck: false,
};

const defaultJobOptions = {
  attempts: 3,
  backoff: {
    type: "exponential" as const,
    delay: 2000,
  },
  removeOnComplete: { count: 100 },
  removeOnFail: { count: 500 },
};

export const extractionQueue = new Queue("extraction", {
  connection: bullConnection,
  defaultJobOptions,
});

export const evaluationQueue = new Queue("evaluation", {
  connection: bullConnection,
  defaultJobOptions,
});

export const debateQueue = new Queue("debate", {
  connection: bullConnection,
  defaultJobOptions,
});

export type ExtractionJobData = {
  datasetId: string;
  s3Key: string;
  mimeType: string;
  projectId: string;
};

export type EvaluationJobData = {
  evaluationRunId: string;
  dataSampleId: string;
  samplingIndex: number;
};

export type DebateJobData = {
  debateSessionId: string;
  evaluationRunId: string;
};
