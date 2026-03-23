import Fastify from "fastify";
import cors from "@fastify/cors";
import { redisConnection, extractionQueue, evaluationQueue, debateQueue } from "./jobs/queues";

const server = Fastify({
  logger: {
    level: process.env.LOG_LEVEL ?? "info",
  },
});

async function bootstrap() {
  // Register plugins
  await server.register(cors, {
    origin:
      process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    credentials: true,
  });

  // Health route
  server.get("/health", async (_request, _reply) => {
    const redisStatus = await redisConnection
      .ping()
      .then(() => "ok")
      .catch(() => "error");

    return {
      status: "ok",
      timestamp: new Date().toISOString(),
      redis: redisStatus,
      queues: {
        extraction: extractionQueue.name,
        evaluation: evaluationQueue.name,
        debate: debateQueue.name,
      },
    };
  });

  // Queue stats route
  server.get("/queues/stats", async (_request, _reply) => {
    const [extractionCounts, evaluationCounts, debateCounts] =
      await Promise.all([
        extractionQueue.getJobCounts(),
        evaluationQueue.getJobCounts(),
        debateQueue.getJobCounts(),
      ]);

    return {
      extraction: extractionCounts,
      evaluation: evaluationCounts,
      debate: debateCounts,
    };
  });

  // Verify Redis connectivity
  try {
    await redisConnection.ping();
    server.log.info("Redis connection established");
  } catch (err) {
    server.log.error({ err }, "Failed to connect to Redis");
  }

  const port = parseInt(process.env.WORKER_PORT ?? "3002", 10);
  const host = process.env.HOST ?? "0.0.0.0";

  await server.listen({ port, host });
  server.log.info(`Worker server listening on ${host}:${port}`);
}

bootstrap().catch((err) => {
  console.error("Fatal error starting worker", err);
  process.exit(1);
});

// Graceful shutdown
const shutdown = async (signal: string) => {
  server.log.info(`Received ${signal}, shutting down gracefully`);
  await server.close();
  await redisConnection.quit();
  process.exit(0);
};

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
