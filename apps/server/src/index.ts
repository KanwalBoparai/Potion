import { buildApp } from "./app";
import { startRapidFireWorker } from "./jobs/rapidfire.worker";

const start = async () => {
  const app = await buildApp();

  // Start BullMQ workers — they share the same prisma + io as the server
  const rfWorker = startRapidFireWorker(app.prisma, app.io);

  rfWorker.on("completed", (job) => {
    app.log.info({ jobId: job.id }, "Rapid-fire questions generated");
  });
  rfWorker.on("failed", (job, err) => {
    app.log.error({ jobId: job?.id, err }, "Rapid-fire job failed");
  });

  const host = process.env.HOST ?? "0.0.0.0";
  const port = parseInt(process.env.PORT ?? "3000", 10);

  try {
    await app.listen({ port, host });
    app.log.info(`Potion server running at http://${host}:${port}`);
  } catch (err) {
    app.log.error(err);
    rfWorker.close();
    process.exit(1);
  }

  // Graceful shutdown
  process.on("SIGTERM", async () => {
    await rfWorker.close();
    await app.close();
    process.exit(0);
  });
};

start();
